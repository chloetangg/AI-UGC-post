type Timing = {
  /** No reply after this long: send the same request once more, and take whichever reply comes first. */
  backupAfterMs: number;
  /** No reply at all after this long: stop waiting, so the page can offer a retry. */
  giveUpAfterMs: number;
  /** The connection dropped outright: pause this long, then send again. One entry per extra try. */
  resendPausesMs?: number[];
};

const RESEND_PAUSES_MS = [700, 2_500];

export const CONNECTION_LOST = "The connection was interrupted. Please try again.";

/**
 * A phone network, VPN, or proxy can drop a connection without telling the browser. The server finishes, the reply
 * never arrives, and a plain fetch waits forever. The body is read here too, because it can be lost the same way.
 */
export async function fetchWithBackup(url: string, init: RequestInit, timing: Timing): Promise<Response> {
  const controllers: AbortController[] = [];
  const send = async () => {
    const controller = new AbortController();
    controllers.push(controller);
    const response = await fetch(url, { ...init, signal: controller.signal });
    const body = await response.arrayBuffer();
    return new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers });
  };

  return new Promise<Response>((resolve, reject) => {
    let waiting = 0;
    let settled = false;
    let resend: ReturnType<typeof setTimeout> | undefined;
    const pauses = [...(timing.resendPausesMs ?? RESEND_PAUSES_MS)];
    const finish = (done: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(backup);
      clearTimeout(limit);
      clearTimeout(resend);
      done();
      controllers.forEach((controller) => controller.abort());
    };
    const attempt = () => {
      clearTimeout(resend);
      waiting += 1;
      send().then(
        (response) => finish(() => resolve(response)),
        (error) => {
          waiting -= 1;
          if (settled || waiting > 0) return;
          const pause = pauses.shift();
          if (pause === undefined) finish(() => reject(error));
          else resend = setTimeout(attempt, pause);
        },
      );
    };
    const backup = setTimeout(attempt, timing.backupAfterMs);
    const limit = setTimeout(() => finish(() => reject(new Error(CONNECTION_LOST))), timing.giveUpAfterMs);
    attempt();
  });
}
