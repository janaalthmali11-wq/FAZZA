import assert from 'node:assert/strict';
const store=new Map();
globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
globalThis.document={body:{classList:{add(){}}}};
const {renderFlow,stopFlow,resetFlow,setFlowRequest}=await import('../public/flow-ui.js');
const makeView=()=>{
 const root={innerHTML:'',textContent:''},heading={textContent:''};
 const classes=new Set();
 const shell={dataset:{},classList:{add:x=>classes.add(x)}};
 const view={innerHTML:'',querySelector:s=>({'#flow-content':root,'.flow-screen':shell,'#f-title':heading}[s])};
 return {view,root,heading,classes,shell};
};
const base={helping:true,mine:false,item:0,spot:1,chargerType:'USB-C',durationMinutes:30,phase:'On loan',due:Date.now()+60000,rev:2};
const completed=n=>Array.from({length:n},(_,i)=>({...base,id:'completed-'+i}));
const settle=()=>new Promise(resolve=>setImmediate(resolve));
let rows=[];
globalThis.fetch=async()=>new Response(JSON.stringify({rows}),{status:200});
let current;
function draw(page){
 stopFlow();
 current=makeView();
 renderFlow(page,current.view,{state:{name:'Test user'},draw,contrast(){},log(){},announce(){},logout(){},openRequest(){},updateProfile(){}});
}
for(const [points,msg,target,unlocked] of [[40,'💗 You made someone’s day!','10 points to Bronze',0],[50,'🌟 You’re making a difference!','50 points to Silver',1],[100,'🦸 You’re a campus hero!','50 points to Gold',2],[150,'👑 You’re a kindness legend!','Gold unlocked! 🎉',3]]){
 resetFlow();rows=completed(points/10);draw('score');await settle();await settle();
 assert.ok(current.root.innerHTML.includes(points+' points'));
 assert.ok(current.root.innerHTML.includes(msg));
 assert.ok(current.root.innerHTML.includes(target));
 assert.equal((current.root.innerHTML.match(/✅ Unlocked/g)||[]).length,unlocked);
 assert.ok(current.root.innerHTML.includes('+10 points when a student confirms receipt'));
 assert.equal(current.view.innerHTML.match(/class="active"[^>]*data-f="go:(\w+)"/)?.[1],'profile');
 stopFlow();
 console.log('PASS Score'+points);
}
for(const [points,name,msg] of [[50,'Bronze','Your kindness is making a difference!'],[100,'Silver','You’re a campus hero!'],[150,'Gold','You’re a kindness legend!']]){
 resetFlow();const pending={...base,id:'selected',phase:'Handoff',due:null,rev:1};
 rows=[...completed(points/10-1),pending];draw('score');await settle();await settle();
 setFlowRequest('selected');rows=[...completed(points/10-1),{...pending,phase:'On loan',due:Date.now()+60000,rev:2}];draw('detail');await settle();await settle();
 assert.equal(current.heading.textContent,'New badge ✨');
 assert.ok(current.classes.has('badge-unlock'));
 assert.ok(current.root.innerHTML.includes(name+' unlocked! 🎉'));
 assert.ok(current.root.innerHTML.includes(msg));
 assert.ok(current.root.innerHTML.includes('🏆 +10 points'));
 assert.ok(current.root.innerHTML.includes('Total: '+points+' points'));
 assert.ok(current.root.innerHTML.includes('My score 🏆'));
 assert.equal(current.view.innerHTML.match(/class="active"[^>]*data-f="go:(\w+)"/)?.[1],'home');
 stopFlow();console.log('PASS Thanks'+points);
}
resetFlow();
