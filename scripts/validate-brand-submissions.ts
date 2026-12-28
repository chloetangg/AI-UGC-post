/**
 * /b brand pages: what reaches MongoDB. Runs the real /api/b/[brandId]/generate and staff routes against an in-memory
 * MongoDB and a mocked ModelArk reply, the same way scripts/validate-funnel-events.ts tests Baan Ying.
 * No real database, model or network request.
 * Run: npx tsx scripts/validate-brand-submissions.ts
 */
import { MongoServerError } from "mongodb";

const BRAND = "fatt-chicken";
const DB = `${BRAND}-dev`;
const PIN = "validate-brand-submissions-placeholder";

process.env.BRAND_ID = BRAND;
process.env.MONGODB_DB_NAME = DB;
process.env.MONGODB_URI = "mongodb://fake";
process.env.AI_PROVIDER = "modelark";
process.env.MODELARK_API_KEY = "validate-brand-submissions-placeholder";
process.env.BRAND_STAFF_PIN = PIN;

type Doc = Record<string, unknown>;
type Check = { name: string; ok: boolean; detail?: string };

function valueAt(doc: Doc, path: string): unknown {
  return path.split(".").reduce<unknown>((value, key) => {
    if (Array.isArray(value)) return value.map((item) => (item as Doc)?.[key]);
    return value && typeof value === "object" ? (value as Doc)[key] : undefined;
  }, doc);
}

function matches(doc: Doc, filter: Doc) {
  return Object.entries(filter).every(([path, want]) => {
    const have = valueAt(doc, path);
    if (want && typeof want === "object" && !Array.isArray(want) && !(want instanceof Date)) {
      const ops = want as Doc;
      if ("$ne" in ops) return Array.isArray(have) ? !have.includes(ops.$ne) : have !== ops.$ne;
      if ("$gte" in ops) return typeof have === "number" && have >= (ops.$gte as number);
      throw new Error(`fake Mongo: unsupported operator ${Object.keys(ops).join(",")}`);
    }
    return have === want;
  });
}

const duplicate = () => new MongoServerError({ message: "E11000 duplicate key", code: 11000 });

const UNIQUE: Record<string, string[][]> = {
  brand_submissions: [["_id"], ["brandId", "redeemCode"]],
  brand_photos: [["_id"]],
  brand_redemptions: [["_id"], ["submissionId"]],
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
    const rows = () => this.rows(db, name);
    const guard = () => {
      if (this.down) throw new Error("bad auth : Authentication failed.");
    };
    const assertUnique = (doc: Doc, ignore?: Doc) => {
      for (const keys of UNIQUE[name] ?? []) {
        if (rows().some((row) => row !== ignore && keys.every((key) => row[key] === doc[key]))) throw duplicate();
      }
    };
    const apply = (doc: Doc, update: Doc, inserting: boolean) => {
      if (inserting) Object.assign(doc, structuredClone(update.$setOnInsert ?? {}));
      Object.assign(doc, structuredClone(update.$set ?? {}));
      for (const [key, value] of Object.entries((update.$push ?? {}) as Doc)) {
        doc[key] = [...((doc[key] as unknown[]) ?? []), structuredClone(value)];
      }
    };
    return {
      createIndex: async () => "ok",
      insertOne: async (doc: Doc) => {
        guard();
        assertUnique(doc);
        rows().push(structuredClone(doc));
        return { acknowledged: true, insertedId: doc._id };
      },
      findOne: async (filter: Doc) => {
        guard();
        return rows().find((row) => matches(row, filter)) ?? null;
      },
      findOneAndUpdate: async (filter: Doc, update: Doc, options: { upsert?: boolean }) => {
        guard();
        const found = rows().find((row) => matches(row, filter));
        if (found) {
          apply(found, update, false);
          return found;
        }
        if (!options.upsert) return null;
        const doc: Doc = { ...filter };
        apply(doc, update, true);
        assertUnique(doc);
        rows().push(doc);
        return doc;
      },
      updateOne: async (filter: Doc, update: Doc) => {
        guard();
        const found = rows().find((row) => matches(row, filter));
        if (found) apply(found, update, false);
        return { acknowledged: true, matchedCount: found ? 1 : 0 };
      },
      bulkWrite: async (ops: { replaceOne: { filter: Doc; replacement: Doc } }[]) => {
        guard();
        for (const { replaceOne } of ops) {
          const index = rows().findIndex((row) => matches(row, replaceOne.filter));
          if (index >= 0) rows()[index] = structuredClone(replaceOne.replacement);
          else rows().push(structuredClone(replaceOne.replacement));
        }
        return { ok: 1 };
      },
      deleteMany: async (filter: Doc) => {
        guard();
        const keep = rows().filter((row) => !matches(row, filter));
        rows().splice(0, rows().length, ...keep);
        return { deletedCount: 0 };
      },
    };
  }
}

async function main() {
  const mongo = new FakeMongo();
  (globalThis as { _brandMongoClientPromise?: unknown })._brandMongoClientPromise = Promise.resolve(mongo.client());
  const submissions = () => mongo.rows(DB, "brand_submissions");
  const photos = () => mongo.rows(DB, "brand_photos");

  let modelCalls = 0;
  let lastPrompt = "";
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const target = typeof url === "string" ? url : url instanceof URL ? url.href : url.url;
    if (!target.includes("/responses")) throw new Error(`unexpected fetch ${target}`);
    modelCalls += 1;
    lastPrompt = String(init?.body ?? "");
    const text = JSON.stringify({
      title: "暹罗百丽宫必吃海南鸡饭🍗",
      bodyParagraphs: ["逛完暹罗百丽宫来四楼吃福鸡饭。", "海南白切鸡饭鸡肉很嫩，鸡饭很香。"],
      cover: ["海南鸡饭", "鸡肉超嫩"],
    });
    return new Response(
      JSON.stringify({
        status: "completed",
        model: "mock-model",
        output: [{ type: "message", content: [{ type: "output_text", text }] }],
        usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;

  const { POST: generateRoute } = await import("../app/api/b/[brandId]/generate/route");
  const staffRoute = await import("../app/api/b/[brandId]/staff/route");
  const params = { params: Promise.resolve({ brandId: BRAND }) };

  const answers = {
    uiLanguage: "zh",
    postLanguage: "zh",
    q4: "RedNote",
    q5: "SG",
    q6: "฿1,000–1,200",
    q1: ["Tender Hainanese chicken"],
    q2: ["Hainanese Poached Chicken Rice"],
    q3: "鸡肉很嫩，鸡饭很香，蘸酱也很好吃",
    q8: "Ann",
  };
  const photo = (byte: number) => new File([new Uint8Array([0xff, 0xd8, byte, 0xff, 0xd9])], "p.jpg", { type: "image/jpeg" });
  const generate = async (body: Doc, photoCount = 1) => {
    const form = new FormData();
    form.set("payload", JSON.stringify({ answers, ...body }));
    for (let i = 0; i < photoCount; i += 1) form.append("photos", photo(i));
    const response = await generateRoute(
      new Request(`http://localhost/api/b/${BRAND}/generate`, { method: "POST", body: form }),
      params,
    );
    return { status: response.status, body: (await response.json()) as { post?: Doc; redeemCode?: string | null; error?: string } };
  };
  const staff = async (method: "GET" | "POST", code: string, body?: Doc) => {
    const url = method === "GET" ? `http://localhost/api/b/${BRAND}/staff?code=${code}` : `http://localhost/api/b/${BRAND}/staff`;
    const response = await staffRoute[method](
      new Request(url, {
        method,
        headers: { "x-staff-pin": PIN, "content-type": "application/json" },
        body: body ? JSON.stringify({ code, ...body }) : undefined,
      }),
      params,
    );
    return { status: response.status, body: (await response.json()) as Doc };
  };

  const checks: Check[] = [];
  const check = (name: string, ok: boolean, detail?: unknown) =>
    checks.push({ name, ok, detail: ok ? undefined : JSON.stringify(detail) });

  const guest = "11111111-0000-4000-8000-000000000001";
  const tap1 = "22222222-0000-4000-8000-000000000001";
  const tap2 = "22222222-0000-4000-8000-000000000002";

  // 1. First post: the reply carries the post and a code; answers, photo and post are saved after the reply.
  const first = await generate({ submissionId: guest, requestId: tap1 });
  const code = first.body.redeemCode ?? "";
  check("1. reply has the post and a 6-character code", first.status === 200 && !!first.body.post && /^[2-9A-Z]{6}$/.test(code), first);
  const saved = submissions()[0] ?? {};
  check(
    "1. one guest saved with answers, reward, one post and one photo",
    submissions().length === 1 &&
      saved._id === guest &&
      saved.brandId === BRAND &&
      saved.redeemCode === code &&
      valueAt(saved, "answers.q8") === "Ann" &&
      valueAt(saved, "reward.discountPercent") === 10 &&
      (saved.posts as Doc[]).length === 1 &&
      valueAt(saved, "latestPost.requestId") === tap1 &&
      (saved.photoIds as string[]).join() === `${guest}:0` &&
      photos().length === 1,
    { saved, photos: photos().length },
  );
  check("1. hashtags come from the brand, not the model", (valueAt(saved, "latestPost.hashtags") as string[]).includes("#福鸡饭"), saved.latestPost);

  const reasons = valueAt(saved, "latestPost.dishReasons") as { dish: string; reason: string }[];
  const { FATT_CHICKEN } = await import("../lib/brands/fatt-chicken");
  const allowed = FATT_CHICKEN.q2.find((option) => option.en === answers.q2[0])?.reasonsZh ?? [];
  check("1. one approved reason per picked dish, sent to the model and saved", reasons.length === 1 && reasons[0].dish === answers.q2[0] && allowed.includes(reasons[0].reason) && lastPrompt.includes(reasons[0].reason), { reasons, lastPrompt });

  // 2. The backup copy of the same request (fetchWithBackup): same code, nothing saved twice.
  const backup = await generate({ submissionId: guest, requestId: tap1 });
  check("2. backup copy gets the same code", backup.body.redeemCode === code, backup.body);
  check("2. still one guest, one post, one photo", submissions().length === 1 && (submissions()[0].posts as Doc[]).length === 1 && photos().length === 1, { posts: submissions()[0].posts, photos: photos().length });

  // 3. Regenerate with two photos: same code, second post, photos replaced.
  const again = await generate({ submissionId: guest, requestId: tap2 }, 2);
  check("3. regenerate keeps the code", again.body.redeemCode === code, again.body);
  check(
    "3. two posts, latest is the regenerate, two photos",
    (submissions()[0].posts as Doc[]).length === 2 && valueAt(submissions()[0], "latestPost.requestId") === tap2 && photos().length === 2 && (submissions()[0].photoIds as string[]).length === 2,
    { posts: (submissions()[0].posts as Doc[]).length, photos: photos().length },
  );
  const fewer = await generate({ submissionId: guest, requestId: "22222222-0000-4000-8000-000000000003" }, 1);
  check("3. regenerate with fewer photos removes the extra one", fewer.status === 200 && photos().length === 1 && (submissions()[0].photoIds as string[]).length === 1, { photos: photos().length });

  // 4. Another guest gets another code.
  const other = await generate({ submissionId: "11111111-0000-4000-8000-000000000002", requestId: "22222222-0000-4000-8000-000000000004" });
  check("4. a second guest gets a different code", !!other.body.redeemCode && other.body.redeemCode !== code && submissions().length === 2, other.body);

  // 5. Missing ids or bad answers are refused before the model is called.
  const callsBefore = modelCalls;
  const noIds = await generate({});
  const badIds = await generate({ submissionId: "x", requestId: tap1 });
  check("5. missing or malformed ids: 400, no model call", noIds.status === 400 && badIds.status === 400 && modelCalls === callsBefore, { noIds, badIds });

  // 6. Database down: the guest still gets the post, with no code.
  mongo.down = true;
  const down = await generate({ submissionId: "11111111-0000-4000-8000-000000000003", requestId: "22222222-0000-4000-8000-000000000005" });
  mongo.down = false;
  check("6. database down: 200 with the post and redeemCode null", down.status === 200 && !!down.body.post && down.body.redeemCode === null, down);

  // 7. Staff: look up, redeem once, second redeem refused.
  const lookUp = await staff("GET", code.toLowerCase());
  const found = lookUp.body.submission as Doc | undefined;
  check("7. staff find the guest by code (any case) with post and photo count", lookUp.status === 200 && valueAt(found ?? {}, "post.title") === "暹罗百丽宫必吃海南鸡饭🍗" && found?.photoCount === 1, lookUp);
  const redeem = await staff("POST", code, { staffName: "Mint" });
  const redeemAgain = await staff("POST", code, { staffName: "Mint" });
  check("7. first redeem ok, second is 409", redeem.status === 200 && redeemAgain.status === 409, { redeem, redeemAgain });
  check("7. guest marked redeemed, one redemption row", submissions()[0].redeemed === true && mongo.rows(DB, "brand_redemptions").length === 1);

  // 8. A code whose post never reached the database: staff see post null, not an error.
  submissions().push({ _id: "11111111-0000-4000-8000-000000000009", brandId: BRAND, redeemCode: "ZZZZZZ", createdAt: new Date(), updatedAt: new Date(), answers, reward: {}, photoIds: [], posts: [], redeemed: false });
  const empty = await staff("GET", "ZZZZZZ");
  check("8. code without a saved post: 200 and post null", empty.status === 200 && valueAt(empty.body, "submission.post") === null, empty);

  // 9. Everything was written to the brand's own database only.
  check("9. only the fatt-chicken-dev database was written", [...mongo.dbs.keys()].join() === DB, [...mongo.dbs.keys()]);

  // 10. Rules for every post: 5 hashtags with the brand's own, area in title and cover, name + place + emoji in the body.
  const { listBrandIds, getBrandConfig } = await import("../lib/brands/registry");
  const { enforcePostRules, pickSourceMention } = await import("../lib/brands/post-rules");
  const { pickBrandHashtags } = await import("../lib/brands/prompt");
  check("10. the reply has the outlines of the cover characters", !!valueAt(first.body as Doc, "coverFont.glyphs.鸡"), first.body);
  for (const id of listBrandIds()) {
    const brand = getBrandConfig(id)!;
    const { titleWords, nameWords, placeWords } = brand.postRules;
    const has = (text: string, words: string[]) => words.some((word) => text.toLowerCase().includes(word.toLowerCase()));
    const tagSets = Array.from({ length: 200 }, () => pickBrandHashtags(brand));
    check(`10. ${id}: always 5 different hashtags with the brand hashtag`, tagSets.every((tags) => tags.length === 5 && new Set(tags).size === 5 && tags.includes(brand.hashtags.fixed[0])));
    for (const language of ["zh", "en", "th"] as const) {
      const bare = enforcePostRules(brand, language, { title: "真的好吃", body: "很好吃。", cover: ["真的好吃", "还会再来"] });
      check(
        `10. ${id} ${language}: a post without area, name or emoji gets them`,
        has(bare.title, titleWords) && has(bare.cover[0], titleWords) && has(bare.body, nameWords) && has(bare.body, placeWords) && bare.body.startsWith("很好吃。") && bare.cover[1] === "还会再来",
        bare,
      );
    }
    const good = { title: `曼谷${nameWords[0]}`, body: `在${placeWords[0]}吃${nameWords[0]}😋`, cover: ["曼谷这家好吃", "还会再来"] };
    check(`10. ${id}: a post that follows the rules is not changed`, JSON.stringify(enforcePostRules(brand, "zh", good)) === JSON.stringify(good));
  }
  check("10. the source is mentioned below 1/3 only, and never for walk-ins", !!pickSourceMention("RedNote", "zh", () => 0.33) && pickSourceMention("RedNote", "zh", () => 0.34) === null && pickSourceMention("Walk in", "zh", () => 0) === null);
  check("10. Chinese wording has no platform name", !["RedNote", "Dianping", "Google Maps", "Douyin"].some((source) => /小红书|大众点评|谷歌|抖音/.test(pickSourceMention(source, "zh", () => 0) ?? "")));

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
