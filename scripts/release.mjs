#!/usr/bin/env node
/**
 * Release one or more stores: move live/<store> to a tested commit on main, then wait for Vercel.
 *
 *   npm run release -- centralworld siam-center      # release main's newest commit
 *   npm run release -- terminal-21 --sha 0051ec0      # release a specific commit from main
 *   npm run release -- --status                       # what every store is running now
 *
 * Store names: centralworld, siam-center, terminal-21, one-bangkok (with or without "baan-ying-").
 * Stops at the first error. Waits at most 6 minutes per release.
 */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const TEAM = process.env.VERCEL_TEAM || "chloe-20b3";
const STORES = ["baan-ying-centralworld", "baan-ying-siam-center", "baan-ying-terminal-21", "baan-ying-one-bangkok"];
const WAIT_MS = 6 * 60 * 1000;
const POLL_MS = 10 * 1000;

function fail(message) {
  console.error(`\n✗ ${message}`);
  process.exit(1);
}

function run(cmd, args, options = {}) {
  return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...options }).trim();
}

function vercelBin() {
  const candidates = [
    join(homedir(), ".local/vercel-cli/node_modules/.bin/vercel"),
    join(process.cwd(), "node_modules/.bin/vercel"),
  ];
  const found = candidates.find((path) => existsSync(path));
  if (found) return found;
  try {
    return run("which", ["vercel"]);
  } catch {
    fail(`Vercel CLI not found. Install it once with:\n  npm install --prefix ~/.local/vercel-cli vercel@latest\nthen log in with: ~/.local/vercel-cli/node_modules/.bin/vercel login`);
  }
}

const VERCEL = vercelBin();

/** One Vercel API call. Throws on any failure instead of retrying silently. */
function vercelApi(path) {
  let out;
  try {
    out = run(VERCEL, ["api", `${path}${path.includes("?") ? "&" : "?"}slug=${TEAM}`, "--raw"]);
  } catch (error) {
    fail(`Vercel API call failed (${path}): ${String(error.stderr || error.message).split("\n").slice(-3).join(" ")}`);
  }
  const start = out.indexOf("{");
  if (start < 0) fail(`Vercel API gave no JSON for ${path}: ${out.slice(0, 200)}`);
  const data = JSON.parse(out.slice(start));
  if (data.error) fail(`Vercel API error for ${path}: ${data.error.message || JSON.stringify(data.error)}`);
  return data;
}

/** The newest production build of this commit, if Vercel has started one. */
function buildFor(store, projectId, sha) {
  const { deployments = [] } = vercelApi(`/v6/deployments?projectId=${projectId}&limit=10`);
  return deployments.find((d) => d.target === "production" && d.meta?.githubCommitSha === sha);
}

function liveState(store) {
  const project = vercelApi(`/v9/projects/${store}`);
  const target = project.targets?.production ?? {};
  return {
    projectId: project.id,
    sha: target.meta?.githubCommitSha ?? "",
    ref: target.meta?.githubCommitRef ?? "",
    state: target.readyState ?? "none",
    branch: project.link?.productionBranch ?? "",
  };
}

function gitPush(sha, branch) {
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      run("git", ["push", "origin", `${sha}:refs/heads/${branch}`]);
      return;
    } catch (error) {
      const message = String(error.stderr || error.message);
      // GitHub's proxy sometimes drops the connection; anything else is a real problem.
      if (!/503|CONNECT tunnel|Could not resolve|timed out|Connection reset/i.test(message) || attempt === 4) {
        fail(`git push to ${branch} failed: ${message.split("\n").slice(-3).join(" ")}`);
      }
      execFileSync("sleep", ["4"]);
    }
  }
}

function normaliseStore(name) {
  const id = name.startsWith("baan-ying-") ? name : `baan-ying-${name}`;
  if (!STORES.includes(id)) fail(`Unknown store "${name}". Use one of: ${STORES.map((s) => s.replace("baan-ying-", "")).join(", ")}`);
  return id;
}

const args = process.argv.slice(2);

if (args.includes("--status")) {
  run("git", ["fetch", "-q", "origin"]);
  const main = run("git", ["rev-parse", "--short", "origin/main"]);
  console.log(`main is at ${main}\n`);
  for (const store of STORES) {
    const live = liveState(store);
    const behind = live.sha ? run("git", ["rev-list", "--count", `${live.sha}..origin/main`]) : "?";
    console.log(`${store.padEnd(24)} live ${live.sha.slice(0, 7) || "-------"} ${live.state.padEnd(8)} from ${live.ref || "-"}  (${behind} commit(s) behind main)`);
  }
  process.exit(0);
}

const shaIndex = args.indexOf("--sha");
const requestedSha = shaIndex >= 0 ? args[shaIndex + 1] : "";
const stores = args.filter((arg, i) => !arg.startsWith("--") && !(shaIndex >= 0 && i === shaIndex + 1)).map(normaliseStore);
if (!stores.length) fail("Name at least one store, e.g. npm run release -- centralworld");

run("git", ["fetch", "-q", "origin"]);
const sha = run("git", ["rev-parse", requestedSha || "origin/main"]);
try {
  run("git", ["merge-base", "--is-ancestor", sha, "origin/main"]);
} catch {
  fail(`${sha.slice(0, 7)} is not on main. Only commits already on main can be released.`);
}
console.log(`Releasing ${sha.slice(0, 7)} (${run("git", ["log", "-1", "--format=%s", sha])})\n`);

const pending = [];
for (const store of stores) {
  const branch = `live/${store}`;
  const remote = run("git", ["ls-remote", "origin", `refs/heads/${branch}`]).split(/\s+/)[0];
  if (!remote) fail(`${branch} does not exist on GitHub.`);
  if (remote === sha) {
    console.log(`• ${store}: ${branch} is already at ${sha.slice(0, 7)}`);
  } else {
    try {
      run("git", ["merge-base", "--is-ancestor", remote, sha]);
    } catch {
      fail(`${branch} (${remote.slice(0, 7)}) is not behind ${sha.slice(0, 7)}; refusing to move it backwards or sideways.`);
    }
    gitPush(sha, branch);
    console.log(`• ${store}: ${branch} ${remote.slice(0, 7)} → ${sha.slice(0, 7)}`);
  }
  pending.push(store);
}

console.log(`\nWaiting for Vercel (max ${WAIT_MS / 60000} min)…`);
const started = Date.now();
const done = new Map();
while (done.size < pending.length) {
  for (const store of pending) {
    if (done.has(store)) continue;
    const live = liveState(store);
    if (live.sha === sha && live.state === "READY") {
      done.set(store, "READY");
      console.log(`✓ ${store} is live on ${sha.slice(0, 7)}`);
      continue;
    }
    const build = buildFor(store, live.projectId, sha);
    if (build && /ERROR|CANCELED/.test(build.state)) fail(`${store} build ${build.state}. The live site still serves the previous version; check the Vercel dashboard.`);
  }
  if (done.size === pending.length) break;
  if (Date.now() - started > WAIT_MS) {
    fail(`Still waiting after ${WAIT_MS / 60000} min for: ${pending.filter((s) => !done.has(s)).join(", ")}. The push is done; check the Vercel dashboard.`);
  }
  execFileSync("sleep", [String(POLL_MS / 1000)]);
}
console.log(`\nDone in ${Math.round((Date.now() - started) / 1000)}s.`);
