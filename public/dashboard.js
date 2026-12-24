import {summarize,mockEvents} from "./dashboard-metrics.js";
const $=id=>document.getElementById(id), fmt=(v,suffix="")=>v==null?"—":Math.round(v*10)/10+suffix;
let mode="mock", token=null, timer=null, epoch=0, loading=false;
function render(events){
 const x=summarize(events);
 $("completion").textContent=fmt(x.rate,"%"); $("time").textContent=fmt(x.seconds," s"); $("sus").textContent=fmt(x.sus);
 $("attempts").textContent=x.complete+" / "+x.resolved+" resolved · "+x.started+" started";
 $("sus-count").textContent=x.susCount+" responses · out of 100";
 for(const k of ["repeat","hesitate","auto","manual"]) $(k).textContent=x[k];
 $("errors").textContent=x.errors+" first errors";
 $("drop").innerHTML=x.drop.map(d=>'<div class="drop-row"><span>'+d.label+' <small>('+d.exits+'/'+d.views+')</small></span><strong>'+fmt(d.rate,"%")+'</strong><div class="track"><b style="width:'+(d.rate||0)+'%"></b></div></div>').join("");
 const total=x.feedback.reduce((a,b)=>a+b,0), colors=["#21836a","#d7a742","#b45245"], names=["Positive","Neutral","Negative"], counts=[...x.feedback].reverse();
 $("sentiment-bar").innerHTML=counts.map((n,i)=>'<span style="background:'+colors[i]+';width:'+(total?n/total*100:0)+'%"></span>').join("");
 $("sentiment-legend").innerHTML=counts.map((n,i)=>'<div><span><i class="dot" style="background:'+colors[i]+'"></i>'+names[i]+'</span><strong>'+n+'</strong></div>').join("");
 $("feedback-count").textContent=total+" submitted ratings";
}
function select(next){epoch++;clearTimeout(timer);token=null;mode=next;$("mock").classList.toggle("active",next==="mock");$("live").classList.toggle("active",next==="live");$("auth").hidden=next==="mock";$("login").reset();render(next==="mock"?mockEvents():[]);$("scope").textContent=next==="mock"?"Illustrative sample data · not actual student results":"Firebase · opt-in Phase 4 events · last 30 days";$("notice").textContent=next==="mock"?"Demo mode · All numbers below are simulated.":"Sign in to view real data. No mock numbers are shown."; $("updated").textContent=next==="mock"?"Sample dataset":"Not connected";}
async function config(){const r=await fetch("cloud-config.json",{cache:"no-store"});if(!r.ok)throw Error("Configuration unavailable");return r.json();}
async function refresh(stamp){
 if(stamp!==epoch||!token)return;
 try {
  const c=await config(), since=new Date(Date.now()-30*864e5).toISOString();
  const endpoint="https://firestore.googleapis.com/v1/projects/"+encodeURIComponent(c.projectId)+"/databases/(default)/documents:runQuery";
  const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({structuredQuery:{from:[{collectionId:"fzUxMetrics"}],where:{fieldFilter:{field:{fieldPath:"at"},op:"GREATER_THAN_OR_EQUAL",value:{timestampValue:since}}},orderBy:[{field:{fieldPath:"at"},direction:"DESCENDING"}],limit:5000}})});
  if(stamp!==epoch)return;
  if(!r.ok)throw Error(r.status===403?"Access denied: check monitor allowlist and Phase 4 rules.":r.status===401?"Sign-in expired. Sign in again.":"Firebase query failed.");
  const docs=(await r.json()).filter(x=>x.document).map(x=>x.document.fields);
  if(stamp!==epoch)return;
  render(docs.map(f=>({kind:f.kind?.stringValue,screen:f.screen?.stringValue,attempt:f.attempt?.stringValue,value:Number(f.value?.integerValue??f.value?.doubleValue)})));
  $("notice").textContent=docs.length===5000?"Live Firebase · latest 5,000 events only (sample capped).":docs.length?"Live Firebase · "+docs.length+" events · refreshes every 15 seconds.":"Live Firebase connected · no opt-in events yet. Run a test after enabling analytics.";
  $("updated").textContent="Updated "+new Date().toLocaleTimeString(); $("auth").hidden=true;
  timer=setTimeout(()=>refresh(stamp),15000);
 }catch(e){if(stamp!==epoch)return;token=null;render([]);$("notice").textContent=e.message;$("auth").hidden=false;$("updated").textContent="Disconnected";}
}
$("mock").onclick=()=>select("mock");$("live").onclick=()=>select("live");
$("login").onsubmit=async e=>{
 e.preventDefault(); if(loading)return; loading=true;const stamp=epoch; const form=e.target, d=new FormData(form), btn=form.querySelector("button");btn.disabled=true;$("notice").textContent="Connecting…";
 try{
  const c=await config(), r=await fetch("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key="+encodeURIComponent(c.apiKey),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:d.get("email"),password:d.get("password"),returnSecureToken:true})});
  if(stamp!==epoch)return;
  if(!r.ok)throw Error("Sign-in failed. Check the monitor account and Email/Password provider.");
  const result=await r.json(); if(stamp!==epoch)return; token=result.idToken; form.reset(); await refresh(stamp);
 }catch(e){if(stamp===epoch){token=null;$("notice").textContent=e.message;}}finally{loading=false;btn.disabled=false;}
};
select("mock");
