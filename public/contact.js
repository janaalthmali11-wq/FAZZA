import {sessionFetch} from "./cloud.js";
const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
export async function mountContact(root,group,id){
 if(!root||root.dataset.ready==="1")return;
 root.dataset.ready="1";
 root.innerHTML='<section class="panel contact-panel"><h2>Choose contact method</h2><p>Meet at the agreed campus pickup point, or optionally share your phone number. The other student can see it only after both share.</p><button type="button" data-method="meeting">Meet at pickup point</button><button type="button" data-method="phone">Share phone number</button><form hidden><label>Your phone number<input name="phone" type="tel" autocomplete="tel" placeholder="05XXXXXXXX" required maxlength="16"></label><label class="analytics-consent"><input type="checkbox" required> I agree to share my number with this matched student only.</label><button class="primary">Share number</button></form><p role="status" class="contact-status">Checking contact preferences…</p></section>';
 const form=root.querySelector("form"),status=root.querySelector(".contact-status");
 let version=0, busy=false;
 const url="/api/contact?group="+group+"&id="+encodeURIComponent(id);
 async function update(){
  const v=++version;
  try{const r=await sessionFetch(url);if(!r.ok)throw Error();const d=await r.json();if(!root.isConnected||v!==version)return;
   status.innerHTML=d.own?(d.otherPhone?"Both agreed. Student's number: <b>"+esc(d.otherPhone)+"</b>":"Your consent is saved. Waiting for the other student."):"Meeting point only. No number shared.";
  }catch{if(root.isConnected&&v===version)status.textContent="Contact preferences unavailable.";}
 }
 async function write(phone){
  if(busy)return;busy=true;version++;
  try{const r=await sessionFetch("/api/contact",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({group,id,phone})});if(!r.ok)throw Error();form.reset();form.hidden=true;await update();}
  catch{status.textContent="Could not save. Try again.";}finally{busy=false;}
 }
 root.querySelector('[data-method="meeting"]').onclick=()=>write("");
 root.querySelector('[data-method="phone"]').onclick=()=>{form.hidden=false;form.elements.phone.focus();};
 form.onsubmit=e=>{e.preventDefault();const phone=form.elements.phone.value.replaceAll(" ","").trim();if(!/^\+?[0-9]{8,15}$/.test(phone)){status.textContent="Enter a valid phone number (8–15 digits).";return;}write(phone);};
 await update();
 const tick=()=>{if(root.isConnected&&!root.hidden&&root.dataset.ready==="1"){if(!busy)update();setTimeout(tick,4000);}};setTimeout(tick,4000);
}
