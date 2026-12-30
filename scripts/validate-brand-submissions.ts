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
    coverPhotoOrder: [7, 0],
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
  const { brandDishNames, enforcePostRules, MAX_SENTENCES, planPost } = await import("../lib/brands/post-rules");
  const { buildBrandPrompt, pickBrandHashtags } = await import("../lib/brands/prompt");
  const { isCoverTemplateId, coverTemplatesForPhotos } = await import("../lib/cover/post-layout");
  const params = { params: Promise.resolve({ brandId: BRAND }) };

  const answers = {
    uiLanguage: "zh" as const,
    q4: "Rednote" as const,
    q4Other: "",
    q5: "SG",
    q6: "฿1,000–1,200",
    q6Amount: null,
    q1: ["Tender Hainanese chicken"],
    q2: ["Hainanese Chicken Rice"],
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
  check("2. cover photo order only has photos the guest sent", JSON.stringify(post.coverPhotoIndexes) === "[0]", post);
  const submission = rows("submissions")[0] ?? {};
  check("2. answers saved once in submissions", rows("submissions").length === 1 && submission.servedBy === "Ann" && submission.origin === "SG" && submission.discoverySource === "Rednote" && typeof submission.mealExpenseThb === "number", submission);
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

  // 4. A reply without 3 titles is asked for once more, then spare titles fill in.
  reply = { ...goodReply, titles: ["只有一个"] };
  const incomplete = await generate({ submissionId: id(12), actionId: id(23) });
  check("4. fewer than 3 titles: one retry, then 3 different titles with spare ones", incomplete.status === 200 && modelCalls === before + 2 && new Set(incomplete.body.post?.titles as string[]).size === 3, { incomplete, calls: modelCalls - before });
  reply = { ...goodReply, titles: [] };
  const untitled = await generate({ submissionId: id(28), actionId: id(29) });
  check("4. no title at all: one retry, then 502", untitled.status === 502 && modelCalls === before + 4, { untitled, calls: modelCalls - before });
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

  // 7. Post rules, for every brand, over many random plans.
  const { sentenceSpans } = await import("../lib/caption-story");
  const { countCoverUnits } = await import("../lib/cover/cover-rules");
  const { countEmojis } = await import("../lib/caption-emoji");
  const { stripGeneratedLocationTime } = await import("../lib/locations");
  const has = (text: string, words: string[]) => words.some((word) => text.toLowerCase().includes(word.toLowerCase()));
  const nothingBefore = { caption: "", cover: "" };
  for (const brandId of listBrandIds()) {
    const brand = getBrandConfig(brandId)!;
    const { area, titleWords, nameWords, placeWords, name, hours } = brand.postRules;
    const dish = brand.q2[0].promptZh!;
    const second = brand.q2[1].promptZh!;
    const tagSets = Array.from({ length: 200 }, () => pickBrandHashtags(brand));
    check(`7. ${brandId}: always 5 different hashtags with the brand hashtag, not always first`, tagSets.every((tags) => tags.length === 5 && new Set(tags).size === 5 && tags.includes(brand.hashtags.fixed[0])) && tagSets.some((tags) => tags[0] !== brand.hashtags.fixed[0]));

    const plans = Array.from({ length: 300 }, () => planPost(brand, { source: "Rednote", note: answers.q3, previous: nothingBefore }));
    const long = `${dish}很香。${second}也很好吃。店员很热情。环境很舒服。点菜很方便。上菜很快。味道很正宗。位置很好找。价格也合适。整体很满意。`;
    const posts = plans.map((plan) => ({
      plan,
      post: enforcePostRules(brand, plan, {
        titles: [`${area}${dish}很香`, "店员很热情", "有点贵"],
        caption: long,
        coverTitle: dish,
        coverSubtitle: "店员很热情很周到",
        coverPhotoIndexes: [0],
      }, answers.q3),
    }));
    const broken = (test: (item: (typeof posts)[number]) => boolean) => posts.find((item) => !test(item));
    const rule = (label: string, test: (item: (typeof posts)[number]) => boolean) => check(`7. ${brandId}: ${label}`, !broken(test), broken(test));
    rule("a place word in every title and on the cover, one title names the area", ({ post }) => post.titles.every((title) => has(title, titleWords)) && post.titles.some((title) => has(title, placeWords)) && has(post.coverTitle, titleWords));
    const cityWords = ["曼谷", ...titleWords.filter((word) => word !== "泰餐"), ...placeWords];
    const covers = [
      ["店员真的很贴心", "曼谷这家海南鸡饭很香"], ["这顿吃得很满足", `在${area}吃的这顿泰餐`], ["坐着很放松", "曼谷的泰餐很开胃"], ["很有家的感觉", `${area}这家店员很热情`],
      ["泰餐也能很清爽", "上菜很快不用等"], ["这次吃得很开心", "酱汁很香很下饭"], ["一个人来吃也很自在的店", "曼谷这顿很值得"], ["曼谷这家很好逛", "菜单有中文很方便"], ["", ""], ["曼谷泰餐推荐", `${area}泰餐`],
    ].flatMap(([coverTitle, coverSubtitle]) => plans.slice(0, 30).map((plan) => ({ raw: `${coverTitle} / ${coverSubtitle}`, post: enforcePostRules(brand, plan, { ...posts[0].post, coverTitle, coverSubtitle }, answers.q3) })));
    if (process.env.SHOW_COVERS) console.log([...new Set(covers.map(({ raw, post }) => `${raw}  →  ${post.coverTitle} / ${post.coverSubtitle}`))].join("\n"));
    const misplaced = covers.find(({ post }) => !has(post.coverTitle, cityWords) || has(post.coverSubtitle, cityWords) || !post.coverSubtitle || countCoverUnits(post.coverTitle) > 10 || countCoverUnits(post.coverSubtitle) > 15);
    check(`7. ${brandId}: the cover names the place in the main line, not in the second line`, !misplaced, misplaced);
    for (const [word, by] of Object.entries(brand.replaceWords ?? {})) {
      const texts = plans.map((plan) => {
        const post = enforcePostRules(brand, plan, { titles: [`${word}这家很香`, `曼谷${word}的泰餐`, "店员很热情"], caption: `这次来${name}吃，离BTS${word}很近。${word}站旁边很好找。菜很好吃。`, coverTitle: `${word}这家店员很贴心`, coverSubtitle: `${word}这家上菜很快`, coverPhotoIndexes: [0] }, answers.q3);
        return JSON.stringify([post, plan]);
      });
      const left = [...texts, JSON.stringify(brand.spellings)].find((text) => text.includes(word));
      check(`7. ${brandId}: ${word} is always written ${by}`, !left && texts.every((text) => text.toLowerCase().includes(by.toLowerCase())), left);
    }
    if (brand.coverVariety) {
      const { places, lines } = brand.coverVariety;
      const known = [...brand.q1, ...brand.q2].map((option) => option.en);
      const stray = Object.keys(lines).filter((key) => !known.includes(key));
      const tooLong = Object.values(lines).flat().filter((line) => !line.includes("{place}") || countCoverUnits(line.replace("{place}", "曼谷")) > 10);
      check(`7. ${brandId}: every cover line belongs to an answer and fits`, !stray.length && !tooLong.length, { stray, tooLong });
      // The guest who got 这餐吃得很舒服 three times: few answers, and a model that always writes the same.
      const guest = [brand.q1[0].en, brand.q1[4].en, brand.q2[0].en];
      const write = (cover: string, coverTitle = "Asok这餐吃得很舒服") => {
        const plan = planPost(brand, { source: "", note: "", answers: guest, previous: { caption: "", cover } });
        const post = enforcePostRules(brand, plan, { ...posts[0].post, coverTitle, coverSubtitle: "上菜很快不用等" }, answers.q3);
        return { title: post.coverTitle, second: post.coverSubtitle };
      };
      const fresh = Array.from({ length: 400 }, () => write(""));
      if (process.env.SHOW_COVERS) console.log([...new Set(fresh.map(({ title }) => title))].join("\n"));
      const bad = fresh.find(({ title, second }) => /吃得很舒服/.test(title) || !has(title, places) || countCoverUnits(title) > 10 || has(second, cityWords));
      check(`7. ${brandId}: a general cover line is replaced, with a place and within the limit`, !bad, bad);
      check(`7. ${brandId}: covers of new posts differ`, new Set(fresh.map(({ title }) => title)).size >= 20, new Set(fresh.map(({ title }) => title)).size);
      const pairs = Array.from({ length: 400 }, () => {
        const before = write("");
        return [before.title, write(`${before.title} / ${before.second}`, before.title).title];
      });
      const same = pairs.find(([before, after]) => before.toLowerCase() === after.toLowerCase());
      check(`7. ${brandId}: another version never has the same cover line`, !same, same);
      const own = Array.from({ length: 100 }, () => write("", "曼谷这家菜单有中文").title);
      check(`7. ${brandId}: a concrete line of the model stays`, own.every((title) => title.endsWith("这家菜单有中文")) && new Set(own.map((title) => title.toLowerCase())).size === places.length, own);
    }
    rule("no title runs a place into a dish name, or complains", ({ post }) => !post.titles.some((title) => title.includes(`${area}${dish}`) || title.includes("贵")));
    rule("a title with an emoji and one without", ({ post }) => post.titles.some((title) => countEmojis(title) > 0) && post.titles.some((title) => countEmojis(title) === 0));
    rule("the cover's main line is not a dish name, and both lines fit", ({ post }) => !has(post.coverTitle, brandDishNames(brand)) && countCoverUnits(post.coverTitle) <= 10 && countCoverUnits(post.coverSubtitle) <= 15);
    rule(`at most ${MAX_SENTENCES} sentences, no emoji before punctuation`, ({ post }) => sentenceSpans(stripGeneratedLocationTime(post.caption.replace(new RegExp(`(?:${nameWords.join("|")})\\n📍`, "i"), "📍").replace("这家店就在", "这家分店就在").replace("🍠", "红薯"))).length <= MAX_SENTENCES && !/\p{Extended_Pictographic}\uFE0F?[。，！]/u.test(post.caption));
    rule("name and place are in every caption, with 📍 when it goes at the end", ({ post, plan }) => has(post.caption, brand.spellings?.name.list ?? nameWords) && has(post.caption, [...placeWords, plan.addressText]) && (plan.placement === "inline" || post.caption.includes("📍")) && !post.caption.includes("Baan Ying"));
    rule("小🍠 instead of 小红书", ({ post }) => !JSON.stringify(post).includes("小红书"));
    check(`7. ${brandId}: both places for the address and both ways to write the hours come up`, new Set(plans.map((plan) => plan.placement)).size === 2 && (brand.spellings ? brand.spellings.hours.every((text) => posts.some(({ post }) => post.caption.includes(text))) : posts.some(({ post }) => post.caption.includes(hours)) && posts.some(({ post }) => /\d(?:am|pm)/.test(post.caption))));
    if (brand.spellings) {
      const { name: names, address, station } = brand.spellings;
      const onlyStation = new RegExp(`^(?:${station.words})$`, "iu");
      const shownIn = (list: string[], text: (item: (typeof posts)[number]) => string) => list.filter((word) => !posts.some((item) => text(item).includes(word)));
      const nearby = Array.from({ length: 400 }, () => {
        const plan = planPost(brand, { source: "", note: "", previous: nothingBefore });
        const caption = enforcePostRules(brand, { ...plan, layout: "one-block" }, { ...posts[0].post, caption: `这次来${name}吃。菜很好吃，离${station.list[0]}很近。${plan.placement === "inline" ? `店在${plan.addressText}。` : ""}店员很贴心。` }, answers.q3).caption;
        return { plan, caption };
      });
      const missing = [
        ...shownIn(names.list, ({ post }) => post.caption),
        ...shownIn(address.filter((text) => !onlyStation.test(text)), ({ post }) => post.caption),
        ...station.list.filter((word) => !nearby.some(({ caption }) => caption.includes(word))),
      ];
      check(`7. ${brandId}: every given spelling of the name, address and station comes up`, missing.length === 0, missing);
      const twice = nearby.filter(({ plan }) => !onlyStation.test(plan.addressText)).find(({ caption }) => (caption.match(/BTS|(?:暹罗|Siam|Asok)站/gi) ?? []).length > 1);
      check(`7. ${brandId}: the station is told once`, !twice, twice);
      rule("name, address and hours are the drawn ones", ({ post, plan }) => post.caption.includes(plan.captionName) && post.caption.includes(plan.addressText) && (!post.caption.includes("⏰") || post.caption.includes(plan.hoursText)));
    }
    const atEnd = posts.find(({ plan }) => plan.placement === "standalone")!.post.caption;
    const inStory = `${name}在${placeWords[0]}，很好找。`;
    check(`7. ${brandId}: the next version puts the address in the other place`, planPost(brand, { source: "", note: "", previous: { caption: atEnd, cover: "" } }).placement === "inline" && planPost(brand, { source: "", note: "", previous: { caption: inStory, cover: "" } }).placement === "standalone");
    check(`7. ${brandId}: no second address when the story has it`, !enforcePostRules(brand, { ...plans[0], placement: "inline" }, { ...posts[0].post, caption: `${inStory}菜很好吃。` }).caption.includes("📍"));
    check(`7. ${brandId}: after a cover with a dish, the next one is not about a dish`, Array.from({ length: 60 }, () => planPost(brand, { source: "", note: "", previous: { caption: "", cover: `${dish}很香` } })).every((plan) => plan.coverFocus !== "dish"));
    const messy = enforcePostRules(brand, { ...plans[0], casing: {}, captionName: name, addressText: brand.postRules.address, layout: "one-block", placement: "inline", discoveryMention: "" }, { ...posts[0].post, coverTitle: "曼谷泰餐推荐", coverSubtitle: "坐着很放松", caption: `菜很好吃。🍗 ${dish} 做得很香。店是${name}，在${placeWords[0]}。随附的两张照片一张很暗。` }, answers.q3);
    check(`7. ${brandId}: no photo talk, dish labels, 店是 or empty cover line`, !/照片| 做得|店是/.test(messy.caption) && messy.caption.includes(`${dish}，做得很香`) && messy.caption.includes(`这家店叫${name}`) && messy.coverTitle !== "曼谷泰餐推荐", messy);
    const told = (placement: "standalone" | "inline", caption: string) => enforcePostRules(brand, { ...plans[0], casing: {}, captionName: name, addressText: brand.postRules.address, layout: "one-block", placement, discoveryMention: "" }, { ...posts[0].post, caption }, answers.q3).caption;
    const spot = placeWords.find((word) => brand.postRules.address.includes(word))!;
    const count = (text: string) => text.split(spot).length - 1;
    const once = told("standalone", `这次来${name}吃。菜很好吃，服务很周到，靠近${spot}吃饭很方便。位置就在${spot}。`);
    const inside = told("inline", `这次来${name}吃，在${brand.postRules.address}。菜很好吃，店就在${spot}附近。`);
    check(`7. ${brandId}: the place is told once`, count(once) === 1 && once.includes("服务很周到，吃饭很方便") && count(inside) === 1 && inside.includes(brand.postRules.address.slice(0, 5)), { once, inside });
    rule("one title in three opens with 🇹🇭, and every title fits", ({ post }) => post.titles.filter((title) => title.startsWith("🇹🇭")).length === 1 && post.titles.every((title) => [...title].reduce((sum, char) => sum + (char.charCodeAt(0) < 128 ? 0.5 : 1), 0) <= 20));
    check(`7. ${brandId}: every way to write the restaurant's name comes up`, nameWords.every((word) => posts.some(({ post }) => post.caption.toLowerCase().includes(word.toLowerCase()))));
    const twice = told("standalone", `这次来${name}吃，很喜欢${dish}🍲 ${dish}真的做得很香。服务员很贴心。`);
    check(`7. ${brandId}: a dish is not named again right after`, twice.split(dish).length === 2 && twice.includes("真的做得很香"), twice);
    const muddled = enforcePostRules(brand, plans[0], { ...posts[0].post, titles: [`泰餐换口味可以喝${dish}`, "曼谷A", "泰餐B"] }, answers.q3).titles;
    check(`7. ${brandId}: no title about eating something other than Thai food`, !muddled.join().includes("换口味"), muddled);
    const english = [...nameWords, ...placeWords].filter((word) => /^[a-z ]+$/i.test(word));
    const spellings = (word: string, text: string) => text.match(new RegExp(word, "gi")) ?? [];
    rule("an English name is written one way within a post", ({ post }) => english.every((word) => new Set(spellings(word, JSON.stringify(post))).size <= 1));
    const shown = (brand.spellings ? nameWords : english).map((word) => new Set(Array.from({ length: 80 }, () => enforcePostRules(brand, planPost(brand, { source: "", note: "", previous: nothingBefore }), { ...posts[0].post, titles: [`在${word}吃的泰餐`, "曼谷A", "泰餐B"] }, answers.q3).titles[0])).size);
    check(`7. ${brandId}: English names are written in different ways between posts`, shown.every((ways) => ways >= 2), shown);
    const strolled = enforcePostRules(brand, plans[0], { ...posts[0].post, titles: [`${area}咖喱香到连吃两碗饭`, "曼谷A", "泰餐B"], caption: `今天逛到${name}坐下吃了。菜很好吃。` }, answers.q3);
    check(`7. ${brandId}: no second helping or shopping the guest never mentioned`, !JSON.stringify(strolled).match(/两碗|逛/), strolled);
    const prompt = buildBrandPrompt({ brand, answers: { ...answers, q1: [brand.q1[0].en], q2: [brand.q2[0].en] }, plan: plans[0], photoCount: 1 });
    check(`7. ${brandId}: the model gets the place words and the length rule`, prompt.includes(`泰餐 / 曼谷 / ${area}`) && prompt.includes("60 to 120 Chinese characters") && !prompt.includes("Baan Ying"));
  }

  // 8. How the guest came: the Baan Ying rule and words.
  const brand = getBrandConfig(BRAND)!;
  const mention = (source: string, random: number, caption = "") =>
    planPost(brand, { source, note: answers.q3, previous: { caption, cover: "" } }, () => random).discoveryMention;
  check("8. words per source", mention("Rednote", 0) === "小红薯推荐" && mention("Google Maps", 0) === "网上评价很高分" && mention("Dianping", 0) === "网上评价很高分" && mention("Friend recommendation", 0) === "朋友推荐" && mention("Walk-in", 0) === "路过进店");
  check("8. nothing for Others, or above one in three", mention("Others", 0) === "" && mention("Rednote", 0.34) === "");
  check("8. never two in a row", mention("Rednote", 0, "看到小🍠推荐来的。") === "");
  const plan = planPost(brand, { source: "Rednote", note: answers.q3, previous: nothingBefore }, () => 0);
  const mentioned = enforcePostRules(brand, plan, { titles: ["曼谷A", "泰餐B", "暹罗百丽宫C"], caption: "福鸡饭在暹罗百丽宫。鸡肉很嫩。", coverTitle: "曼谷这顿很舒服", coverSubtitle: "很好吃的一顿", coverPhotoIndexes: [0] });
  check("8. 小🍠推荐 reaches the caption", mentioned.caption.includes("小🍠推荐"), mentioned.caption);

  // 9. The Baan Ying covers.
  check("9. 3, 5 and 7 covers for 1, 2 and 4 photos", [1, 2, 4].map((n) => coverTemplatesForPhotos(n).length).join() === "3,5,7" && isCoverTemplateId("photo-only"));

  // 10. The bare address and the Baan Ying addresses open the brand's own page. A Baan Ying site keeps its own.
  const { default: Home } = await load("app/page.tsx");
  const { default: CampaignLayout } = await load("app/c/[campaignId]/layout.tsx");
  const target = async (open: () => unknown) => {
    try {
      await open();
      return "";
    } catch (error) {
      return String((error as { digest?: string }).digest ?? error).split(";")[2] ?? "";
    }
  };
  const campaign = () => CampaignLayout({ children: null, params: Promise.resolve({ campaignId: "baan-ying-centralworld" }) });
  const brandEnv = process.env.BRAND_ID;
  for (const brandId of listBrandIds()) {
    process.env.BRAND_ID = brandId;
    const opened = [await target(Home), await target(campaign)];
    check(`10. ${brandId}: / and /c open /b/${brandId}`, opened.every((path) => path === `/b/${brandId}`), opened.join());
  }
  delete process.env.BRAND_ID;
  const baanYing = [await target(Home), await target(campaign)];
  check("10. a Baan Ying site opens its own pages", baanYing[0].startsWith("/c/baan-ying-centralworld/rating") && baanYing[1] === "", baanYing.join());
  process.env.BRAND_ID = brandEnv;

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
