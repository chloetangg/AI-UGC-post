/**
 * /b brand pages: the post rules and what reaches MongoDB. Runs the real /api/b/[brandId]/generate and events routes
 * against an in-memory MongoDB and a mocked ModelArk reply, the same way scripts/validate-funnel-events.ts tests
 * Baan Ying. No real database, model or network request.
 * Run: npx tsx scripts/validate-brand-submissions.ts
 */
import * as nodeModule from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { MongoServerError } from "mongodb";

const BRAND = "fatt-chicken";
const DB = `${BRAND}-dev`;

process.env.BRAND_ID = BRAND;
process.env.MONGODB_DB_NAME = DB;
process.env.MONGODB_URI = "mongodb://fake";
process.env.AI_PROVIDER = "modelark";
process.env.MODELARK_API_KEY = "validate-brand-submissions-placeholder";

type Doc = Record<string, unknown>;
type Check = { name: string; ok: boolean; detail?: string };
type ResolveHook = (specifier: string, context: unknown, next: (specifier: string, context: unknown) => unknown) => unknown;

function valueAt(doc: Doc, path: string): unknown {
  return path.split(".").reduce<unknown>((value, key) => {
    if (Array.isArray(value)) return value.map((item) => (item as Doc)?.[key]);
    return value && typeof value === "object" ? (value as Doc)[key] : undefined;
  }, doc);
}

/** Equality on dotted paths; a path through an array matches when one item does. */
function matches(doc: Doc, filter: Doc) {
  return Object.entries(filter).every(([path, want]) => {
    const have = valueAt(doc, path);
    return Array.isArray(have) ? have.includes(want) : have === want;
  });
}

const UNIQUE: Record<string, string> = {
  submissions: "submissionId",
  generations: "generationId",
  analytics_events: "eventId",
};

class FakeMongo {
  readonly dbs = new Map<string, Map<string, Doc[]>>();
  down = false;

  rows(db: string, name: string) {
    const collections = this.dbs.get(db) ?? new Map<string, Doc[]>();
    this.dbs.set(db, collections);
    const rows = collections.get(name) ?? [];
    collections.set(name, rows);
    return rows;
  }

  client() {
    return { db: (db: string) => ({ databaseName: db, collection: (name: string) => this.collection(db, name) }) };
  }

  private collection(db: string, name: string) {
    const rows = () => {
      if (this.down) throw new Error("bad auth : Authentication failed.");
      return this.rows(db, name);
    };
    const insert = (doc: Doc) => {
      const key = UNIQUE[name];
      if (key && rows().some((row) => row[key] === doc[key])) {
        throw new MongoServerError({ message: "E11000 duplicate key", code: 11000 });
      }
      rows().push(structuredClone(doc));
    };
    return {
      createIndex: async () => "ok",
      insertOne: async (doc: Doc) => insert(doc),
      findOne: async (filter: Doc) => rows().find((row) => matches(row, filter)) ?? null,
      updateOne: async (filter: Doc, update: Doc, options: { upsert?: boolean } = {}) => {
        const found = rows().find((row) => matches(row, filter));
        // Positional updates ("generations.$") only replace a row already in the monthly archive.
        const set = Object.entries((update.$set ?? {}) as Doc).filter(([key]) => !key.includes("$"));
        if (found) Object.assign(found, structuredClone(Object.fromEntries(set)));
        else if (options.upsert) {
          insert({ ...filter, ...(update.$setOnInsert as Doc), ...Object.fromEntries(set), ...(update.$inc as Doc) });
        }
        return { matchedCount: found ? 1 : 0 };
      },
    };
  }
}

async function main() {
  const stub = pathToFileURL(fileURLToPath(new URL("./stubs/next-headers.cjs", import.meta.url))).href;
  (nodeModule as unknown as { registerHooks: (hooks: { resolve: ResolveHook }) => void }).registerHooks({
    resolve: (specifier, context, next) =>
      specifier === "next/headers" ? { url: stub, shortCircuit: true, format: "commonjs" } : next(specifier, context),
  });

  const mongo = new FakeMongo();
  (globalThis as { _mongoClient?: unknown })._mongoClient = mongo.client();
  const rows = (name: string) => mongo.rows(DB, name);
  const events = (type: string) => rows("analytics_events").filter((row) => row.eventType === type);

  let modelCalls = 0;
  let lastPrompt = "";
  let reply: Doc = {};
  const goodReply = {
    titles: ["暹罗百丽宫这家鸡饭太香了", "曼谷吃到很嫩的海南鸡", "这家泰餐的店员很贴心"],
    captionParagraphs: ["来福鸡饭吃了一顿。", "海南白切鸡饭鸡肉很嫩，鸡饭很香。", "就在暹罗百丽宫四楼，下次还来。"],
    mainTitle: "百丽宫海南鸡饭",
    subTitle: "鸡肉很嫩米饭很香",
  };
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const target = typeof url === "string" ? url : url instanceof URL ? url.href : url.url;
    if (!target.includes("/responses")) throw new Error(`unexpected fetch ${target}`);
    modelCalls += 1;
    lastPrompt = String(init?.body ?? "");
    return new Response(
      JSON.stringify({
        status: "completed",
        model: "mock-model",
        output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(reply) }] }],
        usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;

  const load = (path: string) => import(pathToFileURL(`${process.cwd()}/${path}`).href);
  const { POST: generateRoute } = await load("app/api/b/[brandId]/generate/route.ts");
  const { POST: eventsRoute } = await load("app/api/b/[brandId]/events/route.ts");
  const { listBrandIds, getBrandConfig } = await import("../lib/brands/registry");
  const { enforcePostRules, pickBrandDiscoveryMention } = await import("../lib/brands/post-rules");
  const { buildBrandPrompt, pickBrandHashtags } = await import("../lib/brands/prompt");
  const { isCoverTemplateId, coverTemplatesForPhotos } = await import("../lib/cover/post-layout");
  const params = { params: Promise.resolve({ brandId: BRAND }) };

  const answers = {
    uiLanguage: "zh" as const,
    postLanguage: "zh" as const,
    q4: "RedNote",
    q4Other: "",
    q5: "SG",
    q6: "฿1,000–1,200",
    q6Amount: null,
    q1: ["Tender Hainanese chicken"],
    q2: ["Hainanese Poached Chicken Rice"],
    q2Other: "",
    q3: "鸡肉很嫩，鸡饭很香，蘸酱也很好吃",
    q8: "Ann",
  };
  const generate = async (body: Doc, own: Doc = {}) => {
    const form = new FormData();
    form.set("payload", JSON.stringify({ answers: { ...answers, ...own }, actionType: "initial", ...body }));
    form.append("photos", new File([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], "p.jpg", { type: "image/jpeg" }));
    const response = (await generateRoute(new Request("http://localhost/x", { method: "POST", body: form }), params)) as Response;
    return { status: response.status, body: (await response.json()) as { post?: Doc; error?: string } };
  };
  const event = async (eventType: string, metadata: Doc) => {
    const response = (await eventsRoute(
      new Request("http://localhost/x", { method: "POST", body: JSON.stringify({ eventType, metadata, sessionId: "sid-1" }) }),
      params,
    )) as Response;
    return response.status;
  };

  const checks: Check[] = [];
  const check = (name: string, ok: boolean, detail?: unknown) =>
    checks.push({ name, ok, detail: ok ? undefined : JSON.stringify(detail) });
  const id = (n: number) => `11111111-0000-4000-8000-${String(n).padStart(12, "0")}`;

  // 1. Star rating.
  check("1. 5 stars: rating and form start saved in one request", (await event("rating_submitted", { rating: "5", reviewId: id(1), openForm: "1" })) === 200 && events("rating_submitted").length === 1 && events("form_submit").length === 1, rows("analytics_events"));
  check("1. sent again: nothing saved twice", (await event("rating_submitted", { rating: "5", reviewId: id(1), openForm: "1" })) === 200 && events("rating_submitted").length === 1 && events("form_submit").length === 1);
  check("1. 2 stars without a comment is refused", (await event("rating_submitted", { rating: "2", reviewId: id(2) })) === 400);
  check("1. 2 stars with a comment is saved, no form start", (await event("rating_submitted", { rating: "2", reviewId: id(2), feedback: "太咸", openForm: "1" })) === 200 && valueAt(events("rating_submitted")[1], "metadata.feedback") === "太咸" && events("form_submit").length === 1);
  check("1. a form start needs a 3–5 star rating", (await event("form_submit", { reviewId: id(2) })) === 409);
  check("1. every event is the brand's own", rows("analytics_events").every((row) => row.brandId === BRAND));

  // 2. A post.
  reply = goodReply;
  const first = await generate({ submissionId: id(10), actionId: id(20), reviewId: id(1) });
  const post = first.body.post ?? {};
  check("2. the reply has 3 titles, a caption, cover words and 5 hashtags", first.status === 200 && (post.titles as string[]).length === 3 && !!post.caption && !!post.coverTitle && (post.hashtags as string[]).length === 5, first);
  const submission = rows("submissions")[0] ?? {};
  check("2. answers saved once in submissions", rows("submissions").length === 1 && submission.servedBy === "Ann" && submission.origin === "SG" && submission.discoverySource === "RedNote" && typeof submission.mealExpenseThb === "number", submission);
  const generation = rows("generations")[0] ?? {};
  const reasons = (generation.recommendTo ?? []) as string[];
  const allowed = getBrandConfig(BRAND)!.q2.find((option) => option.en === answers.q2[0])?.reasonsZh ?? [];
  check("2. post saved in generations with one approved reason per dish, which the model got", rows("generations").length === 1 && reasons.length === 1 && allowed.includes(reasons[0]) && lastPrompt.includes(reasons[0]), generation);
  check("2. generation_complete saved", events("generation_complete").length === 1 && valueAt(events("generation_complete")[0], "metadata.reviewId") === id(1));
  await generate({ submissionId: id(10), actionId: id(20), reviewId: id(1) });
  check("2. the backup copy of a request is saved once", rows("generations").length === 1 && events("generation_complete").length === 1);
  await generate({ submissionId: id(10), actionId: id(21), actionType: "regenerate", previous: { titles: ["旧标题"], caption: "旧正文", cover: "旧封面" } });
  check("2. regenerate: second post, same guest, the model sees the last version", rows("generations").length === 2 && rows("submissions").length === 1 && lastPrompt.includes("旧正文"));
  check("2. no photos in the database", !JSON.stringify([...mongo.dbs.get(DB)!]).includes("base64") && ![...mongo.dbs.get(DB)!.keys()].some((name) => /photo|redemption/.test(name)), [...mongo.dbs.get(DB)!.keys()]);

  // 3. Refused before the model is called.
  const before = modelCalls;
  const refused = [
    await generate({}),
    await generate({ submissionId: id(11), actionId: id(22) }, { q2: ["Others"], q2Other: " " }),
    await generate({ submissionId: id(11), actionId: id(22) }, { q4: "Others" }),
    await generate({ submissionId: id(11), actionId: id(22) }, { q6: "฿2,000+" }),
  ];
  check("3. missing ids, Others without text, ฿2,000+ without an amount: 400, no model call", refused.every((item) => item.status === 400) && modelCalls === before, refused);

  // 4. A reply without 3 titles is asked for once more, then fails.
  reply = { ...goodReply, titles: ["只有一个"] };
  const incomplete = await generate({ submissionId: id(12), actionId: id(23) });
  check("4. fewer than 3 titles: one retry, then 502", incomplete.status === 502 && modelCalls === before + 2, { incomplete, calls: modelCalls - before });
  reply = goodReply;

  // 5. Database down: the guest still gets the post.
  mongo.down = true;
  const down = await generate({ submissionId: id(13), actionId: id(24) });
  const downEvent = await event("generate", { actionId: id(25), actionType: "initial" });
  mongo.down = false;
  check("5. database down: 200 with the post, the event reports 503", down.status === 200 && !!down.body.post && downEvent === 503, { down, downEvent });

  // 6. Only the brand's own database.
  check("6. only the fatt-chicken-dev database was written", [...mongo.dbs.keys()].join() === DB, [...mongo.dbs.keys()]);
  process.env.MONGODB_DB_NAME = "baan-ying-centralworld";
  const wrong = await event("generate", { actionId: id(26), actionType: "initial" });
  delete process.env.MONGODB_DB_NAME;
  const none = await event("generate", { actionId: id(27), actionType: "initial" });
  process.env.MONGODB_DB_NAME = DB;
  check("6. a Baan Ying database name, or none, is refused", wrong === 503 && none === 503 && [...mongo.dbs.keys()].join() === DB, { wrong, none });

  // 7. Post rules, for every brand.
  const has = (text: string, words: string[]) => words.some((word) => text.toLowerCase().includes(word.toLowerCase()));
  for (const brandId of listBrandIds()) {
    const brand = getBrandConfig(brandId)!;
    const { area, titleWords, nameWords, placeWords, locationLine } = brand.postRules;
    const tagSets = Array.from({ length: 200 }, () => pickBrandHashtags(brand));
    check(`7. ${brandId}: always 5 different hashtags with the brand hashtag, not always first`, tagSets.every((tags) => tags.length === 5 && new Set(tags).size === 5 && tags.includes(brand.hashtags.fixed[0])) && tagSets.some((tags) => tags[0] !== brand.hashtags.fixed[0]));
    const bare = enforcePostRules(brand, "zh", {
      titles: ["鸡肉真的很嫩", "店员很热情", "下次还来"],
      caption: "菜很好吃，米饭很香。\n\n店员很热情。",
      coverTitle: "鸡肉真的很嫩",
      coverSubtitle: "米饭也很香",
    });
    check(`7. ${brandId}: place words in all titles and the cover, one title names ${area}`, bare.titles.every((title) => has(title, titleWords)) && bare.titles.some((title) => has(title, placeWords)) && has(bare.coverTitle + bare.coverSubtitle, titleWords) && !JSON.stringify(bare.titles).includes("｜"), bare);
    check(`7. ${brandId}: emoji and location line added`, /\p{Extended_Pictographic}/u.test(bare.caption.split("📍")[0]) && bare.caption.endsWith(locationLine.zh), bare);
    const complete = `在${placeWords[0]}吃${nameWords[0]}。菜很好吃。`;
    check(`7. ${brandId}: no second location line when the caption has name and place`, !enforcePostRules(brand, "zh", { ...bare, caption: complete }).caption.includes("📍"));
    for (const postLanguage of ["en", "th"] as const) {
      const other = enforcePostRules(brand, postLanguage, { titles: ["A", "B", "C"], caption: "Good food.", coverTitle: "Good", coverSubtitle: "Food" });
      check(`7. ${brandId} ${postLanguage}: no Chinese added`, other.titles.join() === "A,B,C" && other.caption === `Good food.\n\n${locationLine[postLanguage]}`, other);
    }
    check(`7. ${brandId}: the model is told the three place words`, buildBrandPrompt({ brand, answers: { ...answers, q2: [brand.q2[0].en] }, photoCount: 1 }).includes(`泰餐 / 曼谷 / ${area}`));
  }

  // 8. How the guest came: the Baan Ying rule and words.
  const brand = getBrandConfig(BRAND)!;
  const mention = (source: string, random: number, previousCaption = "", language: "zh" | "en" = "zh") =>
    pickBrandDiscoveryMention({ source, note: answers.q3, previousCaption, language }, () => random);
  check("8. words per source", mention("RedNote", 0) === "小红薯推荐" && mention("Google Maps", 0) === "网上评价很高分" && mention("Dianping", 0) === "网上评价很高分" && mention("Friend recommendation", 0) === "朋友推荐" && mention("Walk in", 0) === "路过进店");
  check("8. nothing for the other sources, English posts, or above one in three", ["Instagram", "Facebook", "TikTok", "Douyin", "Others"].every((source) => mention(source, 0) === "") && mention("RedNote", 0, "", "en") === "" && mention("RedNote", 0.34) === "");
  check("8. never two in a row", mention("RedNote", 0, "看到小🍠推荐来的。") === "");
  const mentioned = enforcePostRules(brand, "zh", { titles: ["曼谷A", "泰餐B", "暹罗百丽宫C"], caption: "福鸡饭在暹罗百丽宫。鸡肉很嫩。", coverTitle: "曼谷鸡饭", coverSubtitle: "很好吃的一顿" }, { discoveryMention: "小红薯推荐" });
  check("8. 小🍠推荐 reaches the caption", mentioned.caption.includes("小🍠推荐"), mentioned.caption);

  // 9. The Baan Ying covers.
  check("9. 3, 5 and 7 covers for 1, 2 and 4 photos", [1, 2, 4].map((n) => coverTemplatesForPhotos(n).length).join() === "3,5,7" && isCoverTemplateId("photo-only"));

  const failures = checks.filter((item) => !item.ok);
  console.log(`${BRAND}: ${checks.length - failures.length}/${checks.length} checks passed`);
  for (const item of failures) console.log(`  FAIL ${item.name}${item.detail ? ` — ${item.detail}` : ""}`);
  if (failures.length) process.exit(1);
  console.log("validate-brand-submissions: ok");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
