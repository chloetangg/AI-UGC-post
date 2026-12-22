import { after } from "next/server";

/** Runs bookkeeping once the reply is on its way. Outside a request (scripts, tests) it runs right away. */
export async function runAfterResponse(task: () => Promise<void>) {
  try {
    after(task);
  } catch {
    await task();
  }
}
