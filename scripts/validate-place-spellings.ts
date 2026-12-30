/**
 * Every place name in a post is one of the client's spellings, and titles and caption use one spelling. The cover draws from
 * its own list. The whole /api/generate
 * route runs with a stand-in model reply, so there is no model request and no database.
 * Run: npx tsx scripts/validate-place-spellings.ts
 */
import { spawnSync } from "node:child_process";
import * as nodeModule from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

/** The client's lists of 30 Dec 2026, typed again here on purpose. */
const STORES: Record<string, { malls: string[]; areas: string[]; cover: string[]; any: RegExp }> = {
  "baan-ying-siam-center": {
    malls: ["siam center", "siamcenter", "Siam center", "Siam Center", "Siamcenter"],
    areas: [],
    cover: ["Siam Center", "siam center", "siamcenter", "暹罗中心", "暹罗商圈", "siam区", "暹罗区"],
    any: /siam\s*center|暹罗中心/gi,
  },
  "baan-ying-terminal-21": {
    malls: ["Terminal21", "Terminal 21", "terminal21", "terminal 21"],
    areas: ["Asok", "asok"],
    cover: ["terminal 21", "terminal21", "Terminal 21", "Terminal21", "Asok", "asok", "asok区"],
    any: /terminal\s*21/gi,
  },
  "baan-ying-one-bangkok": {
    malls: ["Onebangkok", "One Bangkok", "one Bangkok", "One bangkok", "onebangkok"],
    areas: [],
    cover: ["one bangkok", "onebangkok", "Onebangkok", "One bangkok", "One Bangkok", "壹曼谷"],
    any: /one\s*bangkok/gi,
  },
};
const ROUNDS = 80;

async function runStore(id: string) {
  const store = STORES[id];
  const stub = pathToFileURL(fileURLToPath(new URL("./stubs/next-headers.cjs", import.meta.url))).href;
  type Next = (specifier: string, context: unknown) => unknown;
  const { registerHooks } = nodeModule as unknown as {
    registerHooks: (hooks: { resolve: (specifier: string, context: unknown, next: Next) => unknown }) => void;
  };
  registerHooks({
    resolve: (specifier, context, next) =>
      specifier === "next/headers" ? { url: stub, shortCircuit: true, format: "commonjs" } : next(specifier, context),
  });
  const written = [...store.malls, ...(id.includes("siam") ? ["暹罗中心", "暹罗中心（Siam Center）"] : [])];
  let round = 0;
  globalThis.fetch = (async () => {
    const mall = written[round % written.length];
    const post = {
      titles: [`${mall}这家的冬阴功很开胃`, "曼谷这道咖喱蟹肉太下饭了", id.includes("terminal") ? "asok这家泰餐店员很热情" : "这家泰餐的店员很热情"],
      captionParagraphs: [`咖喱蟹肉很下饭，在${mall}的Baan Ying吃的。`, "冬阴功也很开胃😋", "店员很热情。"],
      hashtags: ["#曼谷美食", "#泰国菜"],
      mainTitle: "咖喱蟹肉很下饭",
      subTitle: "冬阴功很开胃",
      selectedPhotoIndex: 0,
    };
    const text = JSON.stringify(post);
    return new Response(
      JSON.stringify({ id: "r", status: "completed", model: "stand-in", output: [{ type: "message", content: [{ type: "output_text", text }] }], usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 } }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;
  const { POST } = await import("../app/api/generate/route");
  const { getBranch } = await import("../lib/branches/registry");
  const { finalizeGeneratedHashtags } = await import("../lib/hashtags");
  const branch = getBranch(id)!;
  const print = console.log;
  // The route also says that there is no database here.
  console.log = console.info = console.warn = console.error = () => {};
  const failures: string[] = [];
  const seen = { malls: new Set<string>(), areas: new Set<string>(), covers: new Set<string>() };
  let previous: Record<string, unknown> = {};
  for (; round < ROUNDS; round += 1) {
    const form = new FormData();
    form.append("payload", JSON.stringify({
      branch: branch.surveyValue, campaignId: id, customerType: "", visitFrequency: "", enjoyMost: ["店员服务热情周到"],
      recommendedDishes: ["Crab Meat Curry", "River Prawn Tom Yum"], recommendedDishOther: "", recommendTo: [],
      diningExperienceNote: "咖喱蟹肉很下饭，冬阴功很开胃，店员很热情", photoCount: 1, contentType: "restaurant-recommendation",
      productName: "Baan Ying", variantIndex: 0, contentLanguage: "zh-CN", brandName: "Baan Ying", ...previous,
    }));
    const response = await POST(new Request("http://localhost/api/generate", { method: "POST", body: form }));
    const post = (await response.json()) as { titles: string[]; caption: string; coverTitle: string; coverSubtitle: string; hashtags: string[]; error?: string };
    if (response.status !== 200) {
      failures.push(`round ${round}: status ${response.status} ${post.error}`);
      continue;
    }
    const text = [...post.titles, post.caption, post.coverSubtitle].join("\n");
    const malls = [...new Set(text.match(store.any) ?? [])];
    if (malls.length !== 1 || !store.malls.includes(malls[0])) failures.push(`round ${round}: mall written as ${malls.join(" + ") || "nothing"}\n${text}`);
    const areas = [...new Set(text.match(/asok/gi) ?? [])];
    if (areas.length > 1 || areas.some((area) => !store.areas.includes(area))) failures.push(`round ${round}: area written as ${areas.join(" + ")}`);
    if (/尚泰|暹罗中心/.test(text)) failures.push(`round ${round}: a Chinese mall name\n${text}`);
    if (!store.cover.some((place) => ["美食", "泰餐", "好吃的泰餐", "泰餐推荐", "必吃泰餐"].some((food) => post.coverTitle === `曼谷${place}${food}`))) failures.push(`round ${round}: cover ${post.coverTitle}`);
    if (post.hashtags.some((tag) => /\s/.test(tag))) failures.push(`round ${round}: a space in ${post.hashtags.join(" | ")}`);
    // The result page runs the tags through this once more.
    const shown = finalizeGeneratedHashtags(post.caption, post.hashtags, []);
    if ([...shown.hashtags].sort().join() !== [...post.hashtags].sort().join()) failures.push(`round ${round}: the page changes the tags ${post.hashtags.join(" ")} -> ${shown.hashtags.join(" ")}`);
    if (shown.caption !== post.caption) failures.push(`round ${round}: the page changes the caption\n${post.caption}\n->\n${shown.caption}`);
    if (previous.previousCoverTitle && previous.previousCoverTitle === post.coverTitle) failures.push(`round ${round}: the same cover twice: ${post.coverTitle}`);
    malls.forEach((mall) => seen.malls.add(mall));
    areas.forEach((area) => seen.areas.add(area));
    seen.covers.add(post.coverTitle);
    previous = { previousCaption: post.caption, previousTitles: post.titles, previousCoverTitle: post.coverTitle };
  }
  for (const mall of store.malls) if (!seen.malls.has(mall)) failures.push(`${mall} never came up`);
  for (const area of store.areas) if (!seen.areas.has(area)) failures.push(`${area} never came up`);
  print(`${id}: ${ROUNDS} posts, ${seen.covers.size} different covers, e.g. ${[...seen.covers].slice(0, 6).join(" / ")}`);
  for (const failure of failures.slice(0, 6)) print(`  FAIL ${failure}`);
  process.exit(failures.length ? 1 : 0);
}

if (process.env.PLACE_SPELLINGS_STORE) {
  void runStore(process.env.PLACE_SPELLINGS_STORE);
} else {
  const failed = Object.keys(STORES).filter(
    (id) =>
      spawnSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url)], {
        stdio: "inherit",
        env: { ...process.env, PLACE_SPELLINGS_STORE: id, DEPLOYMENT_ID: id, NEXT_PUBLIC_DEPLOYMENT_ID: id, AI_PROVIDER: "modelark", MODELARK_API_KEY: "stand-in", MODELARK_MODEL: "stand-in", MONGODB_URI: "", DATABASE_URL: "" },
      }).status !== 0,
  );
  console.log(failed.length ? `validate-place-spellings: FAILED ${failed.join(", ")}` : "validate-place-spellings: ok");
  process.exitCode = failed.length ? 1 : 0;
}
