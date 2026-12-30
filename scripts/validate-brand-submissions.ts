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
  const { COVER_FOOD_WORDS } = await import("../lib/cover/search-title");
  const { brandDishNames, enforcePostRules, MAX_SENTENCES, planPost } = await import("../lib/brands/post-rules");
  const { buildBrandPrompt, pickBrandHashtags } = await import("../lib/brands/prompt");
  const { autoMatchTemplate, isCoverTemplateId, coverTemplatesForPhotos } = await import("../lib/cover/post-layout");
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
    rule("a place word in every title and on the cover, one title names the area", ({ post, plan }) => post.titles.every((title) => has(title, [...titleWords, plan.titlePlace || area])) && post.titles.some((title) => has(title, placeWords)) && has(post.coverTitle + post.coverSubtitle, titleWords));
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
      const stationDraws = new Set(Array.from({ length: 3000 }, () => planPost(brand, { source: "", note: "", previous: nothingBefore }).addressText));
      const missing = [
        ...shownIn(names.list, ({ post }) => post.caption),
        ...shownIn(address.filter((text) => !onlyStation.test(text)), ({ post }) => post.caption),
        // One post in 60 has a given station spelling, too few for the posts above. The next rule says that the drawn address is in the post.
        ...station.list.filter((word) => !stationDraws.has(word)),
      ];
      check(`7. ${brandId}: every given spelling of the name, address and station comes up`, missing.length === 0, missing);
      rule("name, address and hours are the drawn ones", ({ post, plan }) => post.caption.includes(plan.captionName) && post.caption.includes(plan.addressText) && (!post.caption.includes("⏰") || post.caption.includes(plan.hoursText)));
    }
    const { coverSearch } = brand.postRules;
    if (coverSearch) {
      const places = [...coverSearch.places.flat(), ...(coverSearch.even ? [] : brand.spellings?.station.list ?? [])];
      const foods = [...COVER_FOOD_WORDS, ...coverSearch.foods];
      rule("the cover's main line is 曼谷 + place + food word", ({ post }) => places.some((place) => foods.some((food) => post.coverTitle.toLowerCase() === `曼谷${place}${food}`.toLowerCase())));
      rule("the cover's second line is the guest's own point", ({ post }) => post.coverSubtitle === "店员很热情很周到");
      const drawn = new Set(posts.map(({ post }) => post.coverTitle));
      check(`7. ${brandId}: many different main lines on the cover, with every food word`, drawn.size >= 20 && foods.every((food) => [...drawn].some((title) => title.endsWith(food))), [...drawn]);
      const next = (note: string, cover: string) => Array.from({ length: 200 }, () => planPost(brand, { source: "", note, previous: { caption: "", cover } }).coverSearchTitle);
      check(`7. ${brandId}: a new version has another main line`, !next("", "曼谷通罗美食 / 很下饭").includes("曼谷通罗美食"));
      if (coverSearch.even) {
        const placeOf = (title: string) => places.find((place) => foods.some((food) => title === `曼谷${place}${food}`)) ?? title;
        const draws = 24_000;
        const count = new Map<string, number>();
        for (let i = 0; i < draws; i += 1) {
          const place = placeOf(planPost(brand, { source: "", note: "", previous: { caption: "", cover: "" } }).coverSearchTitle);
          count.set(place, (count.get(place) ?? 0) + 1);
        }
        const share = draws / places.length;
        check(`7. ${brandId}: every place spelling comes up equally often on the cover, and no other`, count.size === places.length && places.every((place) => Math.abs((count.get(place) ?? 0) - share) < share * 0.15), Object.fromEntries(count));
        check(`7. ${brandId}: a new version has another place spelling`, places.every((place) => next("", `曼谷${place}美食 / 很下饭`).every((title) => placeOf(title) !== place)));
      }
      if (brand.postRules.titlePlace) {
        const longest = (title: string) => places.filter((place) => title.includes(place)).sort((a, b) => b.length - a.length)[0] ?? "";
        const written = [`${area}这家${dish}很香`, `Thong Lo这家${dish}很香`, `BTS ${area}附近的${dish}很香`, `素坤逸47巷这家店的${dish}真的特别香又好吃`, `${dish}很香`, `Sukhumvit${dish}很香`, "有点贵"];
        const count = new Map<string, number>();
        let bad: unknown;
        for (let i = 0; i < 6_000; i += 1) {
          const plan = planPost(brand, { source: "", note: answers.q3, previous: nothingBefore });
          const { titles } = enforcePostRules(brand, plan, { ...posts[0].post, titles: [written[i % written.length], "曼谷这家店员很热情", "这家泰餐很舒服"] }, answers.q3);
          const named = [...new Set(titles.map(longest).filter(Boolean))];
          if (named.length !== 1 || named[0] !== plan.titlePlace || titles.some((title) => new RegExp(brand.postRules.titlePlace!, "iu").test(title.replaceAll(plan.titlePlace, "")) || title.includes(`${plan.titlePlace}${dish}`))) bad ??= { place: plan.titlePlace, titles };
          count.set(named[0], (count.get(named[0]) ?? 0) + 1);
        }
        const share = 6_000 / places.length;
        check(`7. ${brandId}: one title names the drawn place, exactly as listed`, !bad, bad);
        check(`7. ${brandId}: every place spelling comes up equally often in the titles`, places.every((place) => Math.abs((count.get(place) ?? 0) - share) < share * 0.25), Object.fromEntries(count));
        check(`7. ${brandId}: a new version names another place in the titles`, places.every((place) => Array.from({ length: 60 }, () => planPost(brand, { source: "", note: "", previous: { ...nothingBefore, titles: [`在${place}吃的这顿泰餐`] } }).titlePlace).every((next) => next !== place)));
      }
      check(`7. ${brandId}: no praise of the food on the cover when the guest did not like it`, next("菜有点咸", "").every((title) => !/好吃|必吃|推荐/.test(title)));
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
    // A cover or title place with a spelling list of its own does not follow the rest of the post.
    const sameCase = (post: object) => JSON.stringify({ ...post, ...(coverSearch?.even ? { coverTitle: "" } : {}), ...(brand.postRules.titlePlace ? { titles: [] } : {}) });
    rule("an English name is written one way within a post", ({ post }) => english.every((word) => new Set(spellings(word, sameCase(post))).size <= 1));
    const shown = (brand.spellings ? nameWords : english).map((word) => new Set(Array.from({ length: 80 }, () => enforcePostRules(brand, planPost(brand, { source: "", note: "", previous: nothingBefore }), { ...posts[0].post, titles: [`在${word}吃的泰餐`, "曼谷A", "泰餐B"] }, answers.q3).titles[0])).size);
    check(`7. ${brandId}: English names are written in different ways between posts`, shown.every((ways) => ways >= 2), shown);
    const strolled = enforcePostRules(brand, plans[0], { ...posts[0].post, titles: [`${area}咖喱香到连吃两碗饭`, "曼谷A", "泰餐B"], caption: `今天逛到${name}坐下吃了。菜很好吃。` }, answers.q3);
    check(`7. ${brandId}: no second helping or shopping the guest never mentioned`, !JSON.stringify(strolled).match(/两碗|逛/), strolled);
    const prompt = buildBrandPrompt({ brand, answers: { ...answers, q1: [brand.q1[0].en], q2: [brand.q2[0].en] }, plan: plans[0], photoCount: 1 });
    check(`7. ${brandId}: the model gets the place words and the length rule`, prompt.includes(`泰餐 / 曼谷 / ${plans[0].titlePlace || area}`) && prompt.includes("60 to 120 Chinese characters") && !prompt.includes("Baan Ying"));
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

  // 9. The Baan Ying covers, or the other six pages of the Canva file.
  for (const brandId of listBrandIds()) {
    const set = getBrandConfig(brandId)!.coverSet;
    const covers = (count: number) => coverTemplatesForPhotos(count, set).map((item) => item.id);
    check(`9. ${brandId}: 3, 5 and 7 covers for 1, 2 and 4 photos`, [1, 2, 4].map((n) => covers(n).length).join() === "3,5,7" && covers(4).every(isCoverTemplateId));
    const shared = coverTemplatesForPhotos(4).map((item) => item.id).filter((id) => covers(4).includes(id));
    check(`9. ${brandId}: ${set === "alt" ? "only the wordless cover is also a Baan Ying one" : "the Baan Ying covers"}`, set === "alt" ? shared.join() === "photo-only" : shared.length === 7, shared.join());
    const drawn = new Set(Array.from({ length: 300 }, () => autoMatchTemplate({ photoCount: 4, set })));
    check(`9. ${brandId}: a post draws its cover from its own set`, drawn.size === 7 && [...drawn].every((id) => covers(4).includes(id)), [...drawn].join());
  }
  const { brandPostSchema, parseBrandPost } = await import("../lib/brands/prompt");
  for (const brandId of listBrandIds()) {
    const item = getBrandConfig(brandId)!;
    const asked = buildBrandPrompt({ brand: item, answers, plan: planPost(item, { source: "Rednote", note: answers.q3, previous: nothingBefore }), photoCount: 2 }).includes("foodCentred");
    const required = (brandPostSchema(item).schema.required as readonly string[]).includes("foodCentred");
    check(`9. ${brandId}: ${item.coverSet === "alt" ? "asks" : "does not ask"} whether the food is in the middle`, asked === (item.coverSet === "alt") && required === asked);
  }
  const centred = (foodCentred: unknown, coverPhotoOrder: number[]) => parseBrandPost({ ...goodReply, coverPhotoOrder, foodCentred }, 2).foodCentred;
  check("9. food in the middle only when the model says so about the photo used", centred(true, [1, 0]) === true && !centred(false, [1, 0]) && !centred(undefined, [1, 0]) && !centred("true", [1, 0]) && !centred(true, [7, 0]));
  check("9. KIN NUA has its own covers", getBrandConfig("kinnua")?.coverSet === "alt");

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
