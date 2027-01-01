const screens={items:'needs',choice:'needs',penChoice:'needs',needs:'needs',meeting:'location',location:'location',reviewNeed:'reviewNeed',lend:'lend'};
const forms=new Set(['location','reviewNeed','lend']);
export function createUxTracker({emit,enabled=()=>true,now=()=>Date.now(),uuid=()=>crypto.randomUUID()}){
 let a=null;
 const write=(screen,kind,value=0)=>{if(a)emit({id:uuid(),attempt:a.id,screen,kind,value})};
 function stop(abandon=true){if(a&&abandon)write(a.screen,'abandon');a=null}
 function navigate(page){
  if(!enabled()){a=null;return}
  const screen=screens[page];
  if(!screen){stop();return}
  // Sending a new offer is a different form from borrowing.
  if(a&&a.screen!==screen&&(screen==='lend'||a.screen==='lend'))stop();
  if(!a)a={id:uuid(),screen,seen:new Set(),started:null};
  a.screen=screen;
  if(!a.seen.has(screen)){a.seen.add(screen);write(screen,'view')}
  if(forms.has(screen)&&a.started===null){a.started=now();write(screen,'start')}
 }
 function log(kind,value=1){
  if(!enabled()||!a)return;
  const screen=a.screen;
  if((kind==='post'||kind==='published')&&a.started!==null){
   write(screen,'complete',Math.max(0,Math.min(86400,(now()-a.started)/1000)));stop(false);return
  }
  const mapped={'invalid':'error','repeated error':'repeat','hesitation':'hesitate','auto contrast':'autoContrast','manual contrast':'manualContrast'}[kind];
  if(mapped&&(!mapped.endsWith('Contrast')||value===1))write(screen,mapped,1);
 }
 return {navigate,log,stop};
}
const flowScreens=['needs','location','reviewNeed','lend'];
const validKinds=new Set(['start','view','abandon','complete','repeat','error','hesitate','autoContrast','manualContrast']);
export function summarizeMetrics(records){
 const unique=new Map();
 for(const r of records)if(r&&typeof r.id==='string'&&typeof r.attempt==='string'&&Number.isFinite(r.value)&&!unique.has(r.id))unique.set(r.id,r);
 const attempts=new Map(),ratings=new Map(),sus=new Map();
 const count={repeat:0,error:0,hesitate:0,autoContrast:0,manualContrast:0};
 for(const r of unique.values()){
  if(r.screen==='feedback'){
   if(r.kind==='feedback'&&[-1,0,1].includes(r.value)&&!ratings.has(r.attempt))ratings.set(r.attempt,r.value);
   if(r.kind==='sus'&&r.value>=0&&r.value<=100&&!sus.has(r.attempt))sus.set(r.attempt,r.value);
   continue
  }
  if(!flowScreens.includes(r.screen)||!validKinds.has(r.kind))continue;
  if(!attempts.has(r.attempt))attempts.set(r.attempt,{seen:new Set(),start:false,complete:null,abandon:null,invalid:0,auto:0});
  const a=attempts.get(r.attempt);
  if(r.kind==='view')a.seen.add(r.screen);
  if(r.kind==='start')a.start=true;
  if(r.kind==='complete'&&r.value>=0&&r.value<=86400&&a.complete===null)a.complete=r.value;
  if(r.kind==='abandon'&&a.abandon===null)a.abandon=r.screen;
  if(Object.hasOwn(count,r.kind))count[r.kind]++;
  if(r.kind==='repeat'||r.kind==='error')a.invalid++;
  if(r.kind==='autoContrast')a.auto++;
 }
 const started=[...attempts.values()].filter(a=>a.start);
 const completed=started.filter(a=>a.complete!==null);
 const abandoned=started.filter(a=>a.complete===null&&a.abandon!==null);
 const active=started.length-completed.length-abandoned.length;
 const eligible=completed.length+abandoned.length;
 const exits=flowScreens.map(screen=>{
  const visits=[...attempts.values()].filter(a=>a.seen.has(screen));
  const settled=visits.filter(a=>a.complete!==null||a.abandon!==null);
  const drop=settled.filter(a=>a.complete===null&&a.abandon===screen).length;
  return {screen,visits:visits.length,settled:settled.length,drop,rate:settled.length?100*drop/settled.length:null}
 });
 const ratingCounts=[1,0,-1].map(v=>[...ratings.values()].filter(x=>x===v).length);
 const scores=[...sus.values()].slice(0,10);
 return {documents:unique.size,started:started.length,completed:completed.length,abandoned:abandoned.length,active,
  completion:eligible?100*completed.length/eligible:null,mean:completed.length?completed.reduce((s,a)=>s+a.complete,0)/completed.length:null,exits,...count,
  threeInvalid:[...attempts.values()].filter(a=>a.invalid>=3).length,repeatedAuto:[...attempts.values()].filter(a=>a.auto>=2).length,ratingCounts,ratingN:ratings.size,susN:scores.length,rollingSus:scores.length?scores.reduce((a,b)=>a+b,0)/scores.length:null};
}
