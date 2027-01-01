import {monitorConnection} from './firestore.js?v=28';
import {summarizeMetrics} from './ux-metrics.js?v=28';
const $=id=>document.getElementById(id);
let connection,unsub,session=0;
const set=(id,val)=>{$(id).textContent=val};
const names={needs:'Item choice',location:'Meeting point',reviewNeed:'Review',lend:'Offer form'};
const fmt=(value,suffix='')=>value===null?'—':value.toFixed(1)+suffix;
function setStatus(s,type=''){set('status',s);$('status').className='tag '+type}
function evaluate(id,value,normal,normalText,reviewText){
 const card=$(id+'-card'),state=$(id+'-state');card.classList.toggle('alert',value!==null&&!normal);
 state.className='stat '+(value===null?'':normal?'good':'bad');state.textContent=value===null?'No data yet':normal?normalText:reviewText
}
function render(records,cached){
 const m=summarizeMetrics(records),best=m.exits.filter(x=>x.rate!==null).sort((a,b)=>b.rate-a.rate)[0];
 setStatus(cached?'Cached · awaiting server':'LIVE · Cloud Firestore',cached?'':'live');
 set('sample',m.documents+' event documents · '+m.started+' started forms · '+m.active+' unfinished / active · '+(cached?'Cached snapshot':'Updated '+new Date().toLocaleTimeString()));
 set('completion',fmt(m.completion,'%'));set('completion-detail',m.completed+' completed / '+(m.completed+m.abandoned)+' resolved forms');evaluate('completion',m.completion,m.completion>90,'Normal >90%','Review ≤90%');
 set('mean',fmt(m.mean,'s'));set('mean-detail',m.completed+' completed forms');evaluate('mean',m.mean,m.mean<=120,'Normal ≤120s','Review >120s');
 set('drop',fmt(best?.rate??null,'%'));set('drop-detail',best?names[best.screen]+' · '+best.drop+'/'+best.settled+' settled visits':'No resolved screen visits');evaluate('drop',best?.rate??null,best?.rate<10,'Normal <10%','Review ≥10%');
 set('sus',fmt(m.rollingSus));set('sus-detail',m.susN+' latest distinct evaluations (max 10)');evaluate('sus',m.rollingSus,m.rollingSus>=80,'Normal ≥80','Review <80');
 $('exits').replaceChildren();for(const e of [...m.exits].sort((a,b)=>(b.rate??-1)-(a.rate??-1))){
  const row=document.createElement('div');row.className='row';
  const name=document.createElement('span');name.textContent=names[e.screen];
  const track=document.createElement('div');track.className='track';const bar=document.createElement('div');bar.className='bar'+(e.rate>=10?' alert':'');bar.style.width=(e.rate??0)+'%';track.append(bar);
  const val=document.createElement('span');val.className='num';val.textContent=fmt(e.rate,'%');val.title=e.drop+' exits / '+e.settled+' settled visits';row.append(name,track,val);$('exits').append(row)
 }
 for(const k of ['repeat','hesitate','autoContrast','manualContrast'])set(k,m[k]);
 for(const [i,id] of ['pos','neutral','neg'].entries())$(id).style.width=(m.ratingN?100*m.ratingCounts[i]/m.ratingN:0)+'%';
 set('feedback',m.ratingN?'Positive '+m.ratingCounts[0]+' · Neutral '+m.ratingCounts[1]+' · Negative '+m.ratingCounts[2]+' · '+m.ratingN+' ratings':'No optional feedback received yet.');
 const alerts=[];if(m.completion!==null&&m.completion<=90)alerts.push('Completion at or below the 90% target.');if(m.mean!==null&&m.mean>120)alerts.push('Mean time exceeds 120 seconds.');if(best?.rate>=10)alerts.push('Investigate exits at '+names[best.screen]+'.');if(m.rollingSus!==null&&m.rollingSus<80)alerts.push('Rolling SUS below proposed benchmark of 80.');if(m.threeInvalid)alerts.push(m.threeInvalid+' attempt(s) with at least 3 invalid submissions.');if(m.hesitate)alerts.push('Review 12-second hesitation signals.');if(m.repeatedAuto)alerts.push('Repeated auto contrast within '+m.repeatedAuto+' attempt(s).');if(m.ratingN&&m.ratingCounts[2]/m.ratingN>=.2)alerts.push('Negative feedback at or above 20%.');
 $('priorities').replaceChildren();for(const msg of alerts.length?alerts:[m.documents?'No threshold alerts in the current sample.':'Waiting for consented testing events.']){const p=document.createElement('p');p.className='muted';p.textContent=msg;$('priorities').append(p)}
}
async function reset(msg=''){
 ++session;unsub?.();unsub=undefined;
 $('dashboard').hidden=true;$('logout').hidden=true;
 await connection?.logout().catch(()=>{});
 $('signin').hidden=false;setStatus(msg?'Access unavailable':'Monitor sign-in required',msg?'fail':'');set('login-error',msg);$('password').value='';$('login-button').disabled=false
}
$('logout').onclick=()=>reset();
$('login').onsubmit=async e=>{
 e.preventDefault();$('login-button').disabled=true;set('login-error','');setStatus('Connecting…');
 try{
  if(!connection){const result=await fetch('./cloud-config.json',{cache:'no-store'});if(!result.ok)throw Error();const config=await result.json();connection=await monitorConnection(config)}
  await connection.login($('email').value.trim(),$('password').value);$('password').value='';
  const token=++session;
  unsub=connection.listen(({records,cached})=>{
   if(token!==session)return;
   // Do not reveal cached data before the server confirms access.
   if(cached&&$('dashboard').hidden){setStatus('Authorizing monitor…');return}
   $('signin').hidden=true;$('dashboard').hidden=false;$('logout').hidden=false;render(records,cached)
  },err=>{if(token===session)reset(err.code==='permission-denied'?'This account is not an authorized monitor. Ask the Firebase project owner to add its UID to the monitors collection.':'Could not read Firestore metrics. Check connectivity and rules.')});
 }catch(e){await reset('Sign-in failed. Check your monitor email and password.')}
};
