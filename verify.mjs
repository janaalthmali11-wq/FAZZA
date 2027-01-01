import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import worker from "./worker/index.js";
const db = new DatabaseSync(":memory:");
for (const f of ["0000_storage", "0001_campus","0002_help","0003_charger"])
  db.exec(readFileSync("./drizzle/" + f + ".sql", "utf8"));
const DB = {
  prepare(sql) {
    const st = db.prepare(sql);
    return {
      bind(...a) {
        return {
          first: () => st.get(...a),
          all: () => ({ results: st.all(...a) }),
          run: () => ({ meta: st.run(...a) }),
        };
      },
    };
  },
};
const origin = "https://test.invalid";
async function user() {
  const token = crypto.randomUUID();
  async function request(path, obj, code = 200) {
    const res = await worker.fetch(
      new Request(origin + "/api/" + path, {
        headers: { "X-Fazza-Session":token, origin, "content-type": "application/json" },
        method: obj ? "POST" : "GET",
        body: obj ? JSON.stringify(obj) : undefined,
      }),
      { DB },
    );
    assert.equal(res.status, code, path);
    if(code!==200)return;
    if (path.startsWith("photo")) return res.headers.get("content-type");
    return res.json();
  }
  await request("profile");
  return request;
}
const a = await user(),
  b = await user(),
  c = await user();
const offer = {
  title: "Umbrella",
  details: "Blue",
  place: "B",
  duration: "1 hour",
  photo: "",
};
const { id } = await a("market", offer);
assert.equal((await b("market")).listings[0].title, "Umbrella");
await a("request", { id }, 409);
const row = await b("request", { id });
await b("request", { id }, 409);
const rival = await c("request", { id });
const chat = "chat?id=" + row.id;
await b("chat", { ...row, body: "متى الاستلام؟" });
await a("chat", { ...row, body: "At noon" });
assert.deepEqual(
  (await b(chat)).messages.map((m) => m.mine),
  [1, 0],
);
assert.equal((await a(chat + "&after=1")).messages[0].body, "At noon");
await c(chat, null, 404);
await c("chat", { ...row, body: "Blocked" }, 404);
await b("decision", { ...row, status: "Accepted" }, 403);
await a("decision", { ...row, status: "Accepted" });
await a("decision", { ...rival, status: "Accepted" }, 409);
assert.equal((await c("market")).loans[0].status, "Unavailable");
await a("close", { id }, 409);
await a("decision", { ...row, status: "Returned" });
assert.equal((await b(chat)).status, "Returned");
await b("chat", { ...row, body: "Closed" }, 400);
const l = await a("market", {
  ...offer,
  title: "Calculator",
  photo: "data:image/jpeg;base64,/9j/AA==",
});
assert.equal(await b("photo?id=" + l.id), "image/jpeg");
const r = await c("request", l);
await a("decision", { ...r, status: "Declined" });
assert.equal((await b("market")).listings[0].status, "Available");
await a("close", l);
assert.equal((await b("market")).listings.length, 0);
console.log(
  "PASS: listings, chat, authorization, conflicts, returns, declines, withdrawals",
);
const help=async (who,action,rev,args={})=>who("help",{id:post.id,action,rev,...args})
const post=await a("help",{action:"post",item:0,spot:0})
await help(a,"edit",0,{item:0,spot:1})
await help(b,"offer",1,{contact:"Chat"})
await help(a,"accept",2)
await help(b,"message",3,{body:"Hello"})
assert.equal((await a("help?id="+post.id)).notes.length,1)
assert.equal((await c("help?id="+post.id)).notes.length,0)
await help(b,"arrive",3)
await help(b,"undo",4)
await help(b,"arrive",5)
for(const [who,rev] of [[b,6],[c,6]])await who("help",{id:post.id,rev,action:"receive"},400).catch(e=>{if(e instanceof SyntaxError)return;throw e})
await help(a,"receive",6)
await a("help",{id:post.id,rev:6,action:"receive"},400).catch(e=>{if(!(e instanceof SyntaxError))throw e})
await help(b,"return",7)
assert.equal((await b("help")).rows.filter(x=>x.helping&&x.due).length,1)
const second=await a("help",{action:"post",item:1,spot:0})
for(const [rev,action] of ["offer","decline","offer","withdraw","cancel"].entries())await (["offer","withdraw"].includes(action)?b:a)("help",{id:second.id,action,rev,contact:"Masked demo"})
console.log("PASS: edit, offer, accept, private messages, arrival, undo, single receipt, return, decline, withdrawal, cancellation")
const charge=await a('help',{action:'post',item:0,spot:2,durationMinutes:30,chargerType:'USB-C'})
const flow=(u,action,rev,extra={})=>u('help',{id:charge.id,action,rev,...extra})
await flow(a,'edit',0,{item:0,spot:1,chargerType:'Lightning',durationMinutes:120})
const changed=(await a('help')).rows.find(x=>x.id===charge.id)
assert.equal(changed.chargerType,'Lightning')
assert.equal(changed.durationMinutes,120)
await flow(b,'offer',1,{contact:'Masked demo'})
await flow(a,'accept',2)
await flow(b,'arrive',3)
await flow(b,'handoff',4)
await flow(a,'receive',5)
await flow(b,'return',6)
assert.equal((await b('help')).rows.find(x=>x.id===charge.id).phase,'Returned')
console.log('PASS: charger type, edited duration, handoff and return (local)')
