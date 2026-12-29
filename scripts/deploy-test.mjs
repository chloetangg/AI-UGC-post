#!/usr/bin/env node
/**
 * Update test sites. A push to main or brand/* deploys nothing by itself (see "git" in vercel.json), because every push
 * used to build all 7 projects of this repo and the free Vercel plan allows 100 deployments a day.
 *
 *   npm run deploy:test -- baan-ying                  # the 4 Baan Ying stores, newest commit on main
 *   npm run deploy:test -- siam-center                # one store
 *   npm run deploy:test -- oranuch                    # one brand, newest commit on brand/oranuch
 *   npm run deploy:test -- baan-ying --dry-run        # show what would be deployed, deploy nothing
 *
 * Never touches a live site: a build that comes back as production is cancelled and reported. Waits at most 9 minutes.
 */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const TEAM = process.env.VERCEL_TEAM || "chloe-20b3";
const STORES = ["baan-ying-centralworld", "baan-ying-siam-center", "baan-ying-terminal-21", "baan-ying-one-bangkok"];
/** Vercel project → the branch its test site shows. */
const SITES = {
  ...Object.fromEntries(STORES.map((store) => [store, "main"])),
  oranuch: "brand/oranuch",
  "fatt-chicken": "brand/fatt-chicken",
  kinnua: "brand/kinnua",
};
const WAIT_MS = 9 * 60 * 1000;
const VERCEL = join(homedir(), ".local/vercel-cli/node_modules/.bin/vercel");

function fail(message) {
  console.error(`\n✗ ${message}`);
  process.exit(1);
}

if (!existsSync(VERCEL)) fail("Vercel CLI not found. Install it once with:\n  npm install --prefix ~/.local/vercel-cli vercel@latest");

function vercelApi(path, method = "GET", body) {
  const args = ["api", `${path}${path.includes("?") ? "&" : "?"}slug=${TEAM}`, "--raw", "-X", method, ...(body ? ["--input", "-"] : [])];
  let out = "";
  try {
    out = execFileSync(VERCEL, args, { encoding: "utf8", input: body ? JSON.stringify(body) : "", stdio: ["pipe", "pipe", "pipe"] });
  } catch (error) {
    out = `${error.stdout || ""}${error.stderr || error.message}`;
    if (/rate.?limit|api-deployments-free-per-day/i.test(out)) fail("Vercel's daily deployment limit is used up. Try again when 24 hours have passed.");
    fail(`Vercel API call failed (${method} ${path}): ${out.trim().split("\n").slice(-3).join(" ")}`);
  }
  const start = out.indexOf("{");
  if (start < 0) fail(`Vercel API gave no JSON for ${path}`);
  const data = JSON.parse(out.slice(start));
  if (data.error) fail(`Vercel API error for ${path}: ${data.error.message || data.error.code}`);
  return data;
}

function projectsFor(name) {
  if (name === "baan-ying") return STORES;
  const id = name in SITES ? name : `baan-ying-${name}`;
  if (!(id in SITES)) fail(`Unknown site "${name}". Use: baan-ying, ${Object.keys(SITES).map((site) => site.replace("baan-ying-", "")).join(", ")}`);
  return [id];
}

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const projects = [...new Set(args.filter((arg) => !arg.startsWith("--")).flatMap(projectsFor))];
if (!projects.length) fail("Name at least one site, e.g. npm run deploy:test -- baan-ying");

const plans = projects.map((name) => {
  const ref = SITES[name];
  const sha = execFileSync("git", ["ls-remote", "origin", `refs/heads/${ref}`], { encoding: "utf8" }).split(/\s+/)[0];
  if (!sha) fail(`${ref} was not found on GitHub.`);
  const { link } = vercelApi(`/v9/projects/${name}`);
  if (link?.type !== "github" || link.repo !== "AI-UGC-post") fail(`${name} is not connected to this repository.`);
  if (link.productionBranch === ref) fail(`${ref} is the live branch of ${name}. Use npm run release for live sites.`);
  return { name, ref, sha, repoId: link.repoId };
});
for (const { name, ref, sha } of plans) console.log(`• ${name}: ${ref} ${sha.slice(0, 7)}`);
if (dryRun) {
  console.log("\nDry run: nothing was deployed.");
  process.exit(0);
}

const waiting = new Map();
for (const { name, ref, sha, repoId } of plans) {
  const made = vercelApi("/v13/deployments?forceNew=1", "POST", { name, project: name, gitSource: { type: "github", repoId, ref, sha } });
  if (made.target === "production") {
    vercelApi(`/v12/deployments/${made.id}/cancel`, "PATCH");
    fail(`${name} was about to build as production, so it was cancelled.`);
  }
  waiting.set(name, made.id);
}

console.log("\nBuilding, one after another…");
const started = Date.now();
while (waiting.size > 0) {
  for (const [name, id] of waiting) {
    const { readyState } = vercelApi(`/v13/deployments/${id}`);
    if (/ERROR|CANCELED/.test(readyState)) fail(`${name} build ${readyState}. Its test site still shows the previous version.`);
    if (readyState !== "READY") continue;
    waiting.delete(name);
    console.log(`✓ ${name} test site updated`);
  }
  if (waiting.size === 0) break;
  if (Date.now() - started > WAIT_MS) fail(`Still building: ${[...waiting.keys()].join(", ")}. Check the Vercel dashboard.`);
  execFileSync("sleep", ["10"]);
}
console.log(`\nDone in ${Math.round((Date.now() - started) / 1000)}s.`);
