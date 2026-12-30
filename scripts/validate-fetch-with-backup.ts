/** A lost reply must never leave the page waiting forever. Run: npx tsx scripts/validate-fetch-with-backup.ts */
import { readFileSync } from "node:fs";
import { CONNECTION_LOST, fetchWithBackup } from "../lib/fetch-with-backup";

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

type Reply = { after: number; status?: number; body?: string; fail?: string } | "lost";
let calls = 0;
let cookies: string[] = [];
function script(replies: Reply[]) {
  calls = 0;
  cookies = [];
  globalThis.fetch = ((_url: string, init?: RequestInit) => {
    const reply = replies[calls] ?? "lost";
    calls += 1;
    cookies.push(init?.credentials ?? "default");
    return new Promise<Response>((resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      if (reply === "lost") return;
      setTimeout(
        () => (reply.fail ? reject(new Error(reply.fail)) : resolve(new Response(reply.body ?? "", { status: reply.status ?? 200 }))),
        reply.after,
      );
    });
  }) as typeof fetch;
}
const run = () => fetchWithBackup("/x", { method: "POST" }, { backupAfterMs: 60, giveUpAfterMs: 200, resendPausesMs: [10, 20] });
const message = (promise: Promise<unknown>) => promise.then(() => "resolved", (error: Error) => error.message);

async function main() {
  script([{ after: 10, body: "one" }]);
  assert((await (await run()).text()) === "one" && calls === 1, "a normal reply sent a second request");
  script(["lost", { after: 10, body: "two" }]);
  assert((await (await run()).text()) === "two" && calls === 2, "a lost reply was not replaced");
  script([{ after: 90, body: "slow" }, "lost"]);
  assert((await (await run()).text()) === "slow", "a slow first reply was thrown away");
  script(["lost", { after: 5, fail: "network" }]);
  assert((await message(run())) === CONNECTION_LOST && calls === 2, "waited forever");
  script([{ after: 5, fail: "dropped" }, { after: 5, body: "again" }]);
  assert((await (await run()).text()) === "again" && calls === 2, "a dropped connection was not tried again");
  script([{ after: 5, fail: "offline" }, { after: 5, fail: "offline" }, { after: 5, fail: "offline" }]);
  assert((await message(run())) === "offline" && calls === 3, "a connection that keeps failing was not reported");
  await new Promise((resolve) => setTimeout(resolve, 80));
  assert(calls === 3, "a request was sent after the failure was reported");
  script([{ after: 5, status: 502, body: "{}" }]);
  assert((await run()).status === 502, "the server's error status was lost");
  // A stuck connection also holds up a second request on it, so the second try goes over another one.
  const cover = () => fetchWithBackup("/x", { method: "POST" }, { backupAfterMs: 40, secondBackupAfterMs: 90, backupOnNewConnection: true, giveUpAfterMs: 200 });
  script(["lost", { after: 10, body: "apart" }]);
  assert((await (await cover()).text()) === "apart" && cookies.join() === "default,omit", "the second try used the stuck connection");
  script(["lost", "lost", { after: 10, body: "third" }]);
  assert((await (await cover()).text()) === "third" && cookies.join() === "default,omit,default", "there was no third try");
  script([{ after: 10, body: "one" }]);
  await cover();
  await new Promise((resolve) => setTimeout(resolve, 120));
  assert(calls === 1, "a cover that arrived was asked for again");
  for (const file of ["components/providers/campaign-flow-provider.tsx", "lib/compose-cover-client.ts", "lib/save-submission-client.ts"]) {
    const code = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    assert(!/\bawait fetch\("\/api\//.test(code), `${file} has a request with no time limit`);
  }
  console.log("validate-fetch-with-backup: ok");
}
main().catch((error) => {
  console.error(error);
  process.exit(1);
});
