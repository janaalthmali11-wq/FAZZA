// Dashboard integration test with a simulated Firebase HTTP response. No remote data.
import assert from "node:assert/strict";
const fields=new Map();
const element=()=>({textContent:"",innerHTML:"",hidden:false,classList:{toggle(){}},reset(){},querySelector(){return {disabled:false}}});
globalThis.document={getElementById(id){if(!fields.has(id))fields.set(id,element());return fields.get(id)}};
const el=id=>document.getElementById(id);
globalThis.FormData=class{get(n){return n==="email"?"monitor@example.invalid":"example-only"}};
let denied=false, calls=[];
globalThis.fetch=async (url,options)=>{
 calls.push([url,options]);
 if(url==="cloud-config.json")return {ok:true,json:async()=>({projectId:"test-project",apiKey:"test-key"})};
 if(url.includes("signInWithPassword")) return {ok:true,json:async()=>({idToken:"fixture-token"})};
 if(url.includes("documents:runQuery")){
  if(denied)return {ok:false,status:403};
  const row=(kind,screen,value)=>({document:{fields:{kind:{stringValue:kind},screen:{stringValue:screen},attempt:{stringValue:"attempt"},value:{integerValue:String(value)}}}});
  assert.equal(options.headers.Authorization,"Bearer fixture-token");
  return {ok:true,json:async()=>[row("start","needs",0),row("view","needs",0),row("complete","reviewNeed",35)]};
 }
 throw Error("Unexpected URL");
};
await import("../public/dashboard.js");
assert.equal(el("completion").textContent,"90%");
el("live").onclick(); assert.equal(el("completion").textContent,"—"); assert.equal(el("auth").hidden,false);
await el("login").onsubmit({preventDefault(){},target:el("login")});
assert.equal(el("completion").textContent,"100%");assert.equal(el("time").textContent,"35 s");assert.equal(el("auth").hidden,true);
assert.match(el("notice").textContent,/Live Firebase/);
el("mock").onclick();assert.equal(el("completion").textContent,"90%");
denied=true;el("live").onclick();
await el("login").onsubmit({preventDefault(){},target:el("login")});
assert.equal(el("completion").textContent,"—");assert.match(el("notice").textContent,/Access denied/);
console.log("PASS: dashboard mocked Firebase sign-in and query, access-denied handling, and strict mock/live separation.");
