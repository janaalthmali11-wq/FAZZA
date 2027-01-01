import assert from 'node:assert/strict';
const values=new Map(), classes=new Set(), events=[];
globalThis.localStorage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
globalThis.document={body:{classList:{add:k=>classes.add(k),contains:k=>classes.has(k)}}};
const {renderFlow,stopFlow,resetFlow}=await import('../public/flow-ui.js');
let current;
function draw(page){
 stopFlow();
 const root={innerHTML:'',textContent:'',querySelector:()=>null}, heading={textContent:''};
 const shell={dataset:{},classList:{add(){}}};
 const view={innerHTML:'',querySelector:s=>({'#flow-content':root,'.flow-screen':shell,'#f-title':heading}[s])};
 current={root,heading,shell,view};
 renderFlow(page,view,{state:{name:'QA'},draw,contrast(on,why){if(on)classes.add('hc');else classes.delete('hc');events.push([why,+on]);},log:(kind,value=1)=>events.push([kind,value]),announce(){},logout(){},openRequest(){},updateProfile(){}});
}
const act=f=>current.shell.onclick({target:{closest:()=>({dataset:{f}})}});
resetFlow();draw('meeting');act('duration:30');
act('submit');assert(!classes.has('hc'));
act('submit');assert(!classes.has('hc'));
act('submit');assert(classes.has('hc'));
assert.deepEqual(events,[['invalid',1],['repeated error',2],['repeated error',3],['auto contrast',1]]);
act('submit');assert.equal(events.filter(e=>e[0]==='auto contrast').length,1);
classes.delete('hc');draw('meeting');act('submit');assert(!classes.has('hc'));assert.deepEqual(events.at(-1),['invalid',1]);
stopFlow();console.log('PASS: third invalid request submission activates high contrast once; new screen resets count.');
// Successful return response should immediately retire the return control, even
// while a subscription temporarily sends its previous snapshot.
const {setFlowRequest}=await import('../public/flow-ui.js');
const row={id:'test-return',item:7,spot:2,durationMinutes:30,phase:'On loan',rev:5,mine:false,helping:true,due:Date.now()+1800000};
globalThis.fetch=async (_url,options)=>new Response(JSON.stringify(options?.method==='POST'?{id:row.id,phase:'Returned',rev:6}:{rows:[row]}),{status:200});
resetFlow();setFlowRequest(row.id);draw('detail');
const settle=()=>new Promise(r=>setImmediate(r));
await settle();await settle();
assert.match(current.root.innerHTML,/Confirm return/);
act('send:return');await settle();await settle();
assert.equal(current.heading.textContent,'Returned');
assert.doesNotMatch(current.root.innerHTML,/Confirm return/);
assert.match(current.root.innerHTML,/Returned ✅/);
stopFlow();console.log('PASS: acknowledged return immediately displays Returned; stale snapshot cannot revive action.');
