import {randomUUID,randomBytes,scryptSync,timingSafeEqual,createHash} from "node:crypto";
import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import worker from "./worker/index.js";
const db = new DatabaseSync(":memory:");
db.exec(readFileSync("./drizzle/0000_storage.sql", "utf8"));
db.exec(readFileSync("./drizzle/0001_campus.sql", "utf8"));
db.exec(readFileSync("./drizzle/0002_help.sql","utf8"));
db.exec("CREATE TABLE private_contacts (kind TEXT,id TEXT,uid TEXT,phone TEXT,PRIMARY KEY(kind,id,uid))");
const accounts=new Map(), sessions=new Map();
const json=(res,status,data)=>{res.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store"});res.end(JSON.stringify(data));};
async function body(req){let chunks=[],size=0;for await(const c of req){size+=c.length;if(size>4096)throw Error("Body too large");chunks.push(c);}return JSON.parse(Buffer.concat(chunks).toString());}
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
    const url=new URL(req.url,"http://127.0.0.1:8765"), token=headers.get("X-Fazza-Session");
    if(url.pathname==="/api/auth"){
      if(req.method!=="POST")return json(res,405,{});
      const {email,password,register}=await body(req), address=String(email).trim().toLowerCase();
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)||address.length>254||typeof password!=="string"||password.length<6||password.length>128)return json(res,400,{});
      let account=accounts.get(address);
      if(register){
        if(account)return json(res,409,{});
        const salt=randomBytes(16);account={salt,hash:scryptSync(password,salt,32),id:randomUUID()};accounts.set(address,account);
      }else if(!account||!timingSafeEqual(account.hash,scryptSync(password,account.salt,32)))return json(res,403,{});
      const session=randomUUID();sessions.set(session,account.id);return json(res,200,{token:session});
    }
    if(url.pathname.startsWith("/api/")){
      const account=sessions.get(token);if(!account)return json(res,401,{});
      if(url.pathname==="/api/logout"){sessions.delete(token);return json(res,200,{ok:true});}
      // Legacy worker receives only validated account identity, not caller-controlled token.
      headers.set("X-Fazza-Session",account);
      if(url.pathname==="/api/chat")return json(res,403,{});
      if(url.pathname==="/api/handoff"){
        if(req.method!=="POST")return json(res,405,{});
        const {id,action}=await body(req), uid="live-"+createHash("sha256").update(account).digest("hex");
        const r=db.prepare("SELECT l.owner,r.borrower,r.status,r.arrived,r.received FROM loans r JOIN listings l ON r.listing=l.id WHERE r.id=?").get(id);
        if(!r||r.status!=="Accepted"||r.received)return json(res,403,{});
        if(action==="arrive"&&r.owner===uid&&!r.arrived)db.prepare("UPDATE loans SET arrived=1 WHERE id=?").run(id);
        else if(action==="receive"&&r.borrower===uid&&r.arrived)db.prepare("UPDATE loans SET received=1 WHERE id=?").run(id);
        else return json(res,403,{});
        return json(res,200,{id});
      }
      if(url.pathname==="/api/contact"){
        const d=req.method==="POST"?await body(req):Object.fromEntries(url.searchParams), {group,id}=d;
        const uid="live-"+createHash("sha256").update(account).digest("hex");
        let r;
        if(group==="help")r=db.prepare("SELECT owner,helper AS other,phase AS state FROM help WHERE id=?").get(id);
        else if(group==="loan")r=db.prepare("SELECT l.owner,r.borrower AS other,r.status AS state,r.received FROM loans r JOIN listings l ON r.listing=l.id WHERE r.id=?").get(id);
        if(!r||![r.owner,r.other].includes(uid)||!r.other||!(group==="help"?["Accepted","Arrived"].includes(r.state):r.state==="Accepted"&&!r.received))return json(res,403,{});
        const counterpart=r.owner===uid?r.other:r.owner;
        if(req.method==="POST"){
          if(typeof d.phone!=="string"||!(d.phone===""||/^\+?[0-9]{8,15}$/.test(d.phone)))return json(res,400,{});
          db.prepare("INSERT INTO private_contacts VALUES(?,?,?,?) ON CONFLICT(kind,id,uid) DO UPDATE SET phone=excluded.phone").run(group,id,uid,d.phone);
          return json(res,200,{ok:true});
        }
        const own=db.prepare("SELECT phone FROM private_contacts WHERE kind=? AND id=? AND uid=?").get(group,id,uid)?.phone||"";
        const other=own?db.prepare("SELECT phone FROM private_contacts WHERE kind=? AND id=? AND uid=?").get(group,id,counterpart)?.phone||"":"";
        return json(res,200,{own:!!own,otherPhone:other});
      }
    }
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
