import { get } from "node:https";

export interface Answer {
  status: number;
  body: string;
}

/**
 * A GET on a connection of its own. A host that hands each connection to one
 * of several servers can have some of them failing, and `fetch` keeps its
 * connections: asking again through it reaches the same server and gets the
 * same answer. Each call here is a new draw.
 */
export const getOnNewConnection = (url: string, timeoutMs: number): Promise<Answer> =>
  new Promise((resolve, reject) => {
    const request = get(url, { agent: false, timeout: timeoutMs }, (response) => {
      let body = "";
      response.setEncoding("utf8");
      response.on("data", (chunk: string) => {
        body += chunk;
      });
      response.on("end", () => resolve({ status: response.statusCode ?? 0, body }));
      response.on("error", reject);
    });
    request.on("timeout", () => request.destroy(new Error(`No answer in ${timeoutMs}ms`)));
    request.on("error", reject);
  });
