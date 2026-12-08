import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { createBoard, type BoardPatch } from "./broadcast.ts";

const port = Number(process.env.EDGE_PORT ?? 4173);
const root = resolve(import.meta.dirname, "../public");
const board = createBoard();
const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};

const server = createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  if (url.pathname === "/api/board") {
    void handleBoard(request, response);
    return;
  }
  void serveStatic(url.pathname, response);
});

server.listen(port, "0.0.0.0", () => {
  console.log(`Lane board at http://127.0.0.1:${port}`);
});

async function handleBoard(request: IncomingMessage, response: ServerResponse): Promise<void> {
  try {
    if (request.method === "POST") {
      const patch = JSON.parse(await readBody(request)) as BoardPatch;
      board.apply(patch);
    } else if (request.method !== "GET") {
      sendJson(response, 405, { error: "Use GET or POST" });
      return;
    }
    board.advance(Date.now());
    sendJson(response, 200, board.view());
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update the board";
    sendJson(response, 400, { error: message });
  }
}

async function serveStatic(pathname: string, response: ServerResponse): Promise<void> {
  const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const file = resolve(root, relative);
  if (file !== root && !file.startsWith(root + sep)) {
    response.writeHead(404).end("Not found");
    return;
  }
  try {
    const body = await readFile(file);
    const extension = file.slice(file.lastIndexOf("."));
    response.writeHead(200, {
      "content-type": types[extension] ?? "application/octet-stream",
      "cache-control": "no-store",
    });
    response.end(body);
  } catch {
    response.writeHead(404).end("Not found");
  }
}

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolveBody, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    request.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > 100_000) {
        reject(new Error("Request is too large"));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => resolveBody(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  response.end(JSON.stringify(body));
}
