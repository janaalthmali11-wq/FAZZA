import assert from "node:assert/strict";
import {spawn} from "node:child_process";
const port=18765, base="http://127.0.0.1:"+port;
const server=spawn(process.execPath,["local.mjs","--port",String(port)],{stdio:"ignore"});
try {
 for(let i=0;i<30;i++){try{if((await fetch(base)).ok)break;}catch{} await new Promise(r=>setTimeout(r,100));}
 async function req(path,{token,body,status=200}={}){
  const res=await fetch(base+"/api/"+path,{method:body?"POST":"GET",headers:{...(token?{"X-Fazza-Session":token}:{}),...(body?{"Content-Type":"application/json",Origin:base}:{})},...(body?{body:JSON.stringify(body)}:{})});
  assert.equal(res.status,status,path);return status===200?res.json():null;
 }
 const account=async(email,register=true,password="test-only-123",status=200)=>req("auth",{body:{email,password,register},status});
 await req("help",{status:401});
 const a=(await account("a@example.invalid")).token,b=(await account("b@example.invalid")).token,c=(await account("c@example.invalid")).token;
 await account("a@example.invalid",false,"wrong-password",403);
 await account("a@example.invalid",true,"test-only-123",409);
 const send=(token,path,body,status=200)=>req(path,{token,body,status});
 const {id}=await send(a,"help",{action:"post",item:0,spot:0});
 assert.equal((await req("help",{token:b})).rows[0].mine,0);
 await send(b,"help",{id,action:"offer",contact:"Meeting",rev:0});
 await send(a,"help",{id,action:"accept",rev:1});
 const save=(token,phone,status)=>send(token,"contact",{group:"help",id,phone},status);
 const read=(token,status)=>req("contact?group=help&id="+id,{token,status});
 await save(c,"000000003",403);
 await save(a,"000000001");assert.deepEqual(await read(b),{own:false,otherPhone:""});
 await save(b,"000000002");assert.equal((await read(a)).otherPhone,"000000002");
 await save(b,"");assert.equal((await read(a)).otherPhone,"");
 await send(b,"help",{id,action:"arrive",rev:2});
 await send(a,"help",{id,action:"receive",rev:3});
 await read(a,403);
 const listing=await send(a,"market",{title:"Test pen",details:"Local only",place:"Library",duration:"1 hour",photo:""});
 const loan=await send(b,"request",listing);
 await send(a,"decision",{...loan,status:"Accepted"});
 await send(b,"handoff",{...loan,action:"arrive"},403);
 await send(a,"handoff",{...loan,action:"arrive"});
 await send(b,"handoff",{...loan,action:"receive"});
 await send(b,"handoff",{...loan,action:"receive"},403);
 await send(a,"logout",{});await req("market",{token:a,status:401});
 const again=(await account("a@example.invalid",false)).token;
 assert.equal((await req("help",{token:again})).rows.find(x=>x.id===id).mine,1);
 console.log("PASS: local HTTP sign-up, password verification, account isolation, logout, mutual consent, revocation, contact expiry, arrival and receipt for two flows.");
}finally{server.kill();}
