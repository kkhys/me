import { get } from "node:https";
import { text } from "node:stream/consumers";

/**
 * A GET on a connection of its own. A host that hands each connection to one
 * of several servers can have some of them failing, and `fetch` keeps its
 * connections: asking again through it reaches the same server and gets the
 * same answer. Each call here is a new draw.
 */
export const getOnNewConnection = async (
  url: string,
  timeoutMs: number,
): Promise<{ status: number; body: string }> =>
  new Promise((resolve, reject) => {
    get(url, { agent: false, signal: AbortSignal.timeout(timeoutMs) }, (response) => {
      text(response)
        .then((body) => {
          resolve({ status: response.statusCode ?? 0, body });
        })
        .catch(reject);
    }).on("error", reject);
  });
