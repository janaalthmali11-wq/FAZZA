import assert from 'node:assert/strict';
const storage=new Map(),events=[],classes=new Set(),listeners=new Map();
let time=0,next=0;const timers=new Map();
globalThis.setTimeout=(fn,ms)=>{const id=++next;timers.set(id,{fn,due:time+ms});return id};
globalThis.clearTimeout=id=>timers.delete(id);
function step(ms){const end=time+ms;while(true){const pending=[...timers].filter(([,v])=>v.due<=end).sort((a,b)=>a[1].due-b[1].due)[0];if(!pending)break;const [id,v]=pending;time=v.due;timers.delete(id);v.fn();}time=end;}
globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
globalThis.document={hidden:false,body:{classList:{add:k=>classes.add(k),contains:k=>classes.has(k)}},addEventListener:(k,fn)=>listeners.set(k,fn),removeEventListener:(k,fn)=>{if(listeners.get(k)===fn)listeners.delete(k)}};
const {renderFlow,stopFlow,resetFlow}=await import('../public/flow-ui.js');
let current;
function draw(page){
 stopFlow();
 const hint={hidden:true,textContent:''};let html='';
 const root={get innerHTML(){return html},set innerHTML(v){html=v;hint.hidden=/<p id="dwell-hint"[^>]* hidden>/.test(v);hint.textContent=''},querySelector:s=>s==='#dwell-hint'?hint:null};
 const heading={textContent:''},shell={dataset:{},classList:{add(){}}};
 const view={innerHTML:'',querySelector:s=>({'#flow-content':root,'.flow-screen':shell,'#f-title':heading}[s])};
 current={root,shell,hint};
 renderFlow(page,view,{state:{name:'QA'},draw,contrast(on,why){if(on)classes.add('hc');else classes.delete('hc');events.push([why,+on]);},log:(kind,value=1)=>events.push([kind,value]),announce(){},logout(){},openRequest(){},updateProfile(){}});
}
const act=f=>current.shell.onclick({target:{closest:()=>({dataset:{f}})}});
function begin(){resetFlow();draw('meeting');act('duration:30');}
begin();step(11999);assert.equal(current.hint.hidden,true);assert.equal(events.length,0);
step(1);assert.equal(current.hint.hidden,false);assert.equal(current.hint.textContent,'Choose a meeting point to continue.');assert.deepEqual(events,[['hesitation',12]]);
step(24000);assert.equal(events.length,1);
act('spot:0');assert.equal(current.hint.hidden,true);step(12000);assert.equal(events.length,1);
console.log('PASS: hint after exactly 12 seconds; hesitation=12 once per attempt; missing input identified; selection clears hint.');
begin();step(11000);act('duration:60');step(11000);assert.equal(events.length,1);step(1000);assert.equal(events.length,2);
console.log('PASS: selecting a field restarts the dwell timer.');
begin();step(11000);draw('home');step(12000);assert.equal(events.length,2);assert.equal(listeners.size,0);
console.log('PASS: navigating away cancels pending log and listener.');
begin();step(6000);document.hidden=true;listeners.get('visibilitychange')();step(30000);assert.equal(events.length,2);document.hidden=false;listeners.get('visibilitychange')();step(11999);assert.equal(events.length,2);step(1);assert.equal(events.length,3);
console.log('PASS: hidden tab does not log hesitation; visible tab starts a fresh interval.');
begin();act('spot:0');step(12000);assert.equal(events.length,3);stopFlow();
console.log('PASS: no hint when all fields are complete.');
