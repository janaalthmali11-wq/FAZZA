import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import worker from "./worker/index.js";
const db = new DatabaseSync(":memory:");
db.exec(readFileSync("./drizzle/0000_storage.sql", "utf8"));
db.exec(readFileSync("./drizzle/0001_campus.sql", "utf8"));
db.exec(readFileSync("./drizzle/0002_help.sql","utf8"));
db.exec(readFileSync("./drizzle/0003_charger.sql","utf8"));
const DB = {
  prepare(sql) {
    const st = db.prepare(sql);
    return {
      bind(...args) {
        return {
          first: () => st.get(...args),
          all: () => ({ results: st.all(...args) }),
          run: () => ({meta:st.run(...args)}),
        };
      },
    };
  },
};
createServer(async (req, res) => {
  try {
    const headers = new Headers(req.headers);
    if (headers.has("cookie"))
      headers.set(
        "cookie",
        headers.get("cookie").replace("local-fazza=", "__Host-fazza="),
      );
    const r = await worker.fetch(
      new Request((headers.get("origin") || "http://127.0.0.1:8765") + req.url, {
        method: req.method,
        headers,
        ...(req.method === "POST" ? { body: req, duplex: "half" } : {}),
      }),
      { DB },
    );
    r.headers.forEach((v, k) =>
      res.setHeader(
        k,
        k === "set-cookie"
          ? v.replace("__Host-fazza", "local-fazza").replace("; Secure", "")
          : v,
      ),
    );
    res.writeHead(r.status);
    res.end(Buffer.from(await r.arrayBuffer()));
  } catch {
    res.writeHead(500);
    res.end();
  }
}).listen(Number(process.argv.includes("--port") ? process.argv[process.argv.indexOf("--port")+1] : process.env.PORT || 8765), process.env.PORT ? "0.0.0.0":"127.0.0.1");
