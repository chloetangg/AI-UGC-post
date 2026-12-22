type Timing = {
  /** No reply after this long: send the same request once more, and take whichever reply comes first. */
  backupAfterMs: number;
  /** No reply at all after this long: stop waiting, so the page can offer a retry. */
  giveUpAfterMs: number;
};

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
    const finish = (done: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(backup);
      clearTimeout(limit);
      done();
      controllers.forEach((controller) => controller.abort());
    };
    const attempt = () => {
      waiting += 1;
      send().then(
        (response) => finish(() => resolve(response)),
        (error) => {
          waiting -= 1;
          if (waiting === 0) finish(() => reject(error));
        },
      );
    };
    const backup = setTimeout(attempt, timing.backupAfterMs);
    const limit = setTimeout(() => finish(() => reject(new Error(CONNECTION_LOST))), timing.giveUpAfterMs);
    attempt();
  });
}
