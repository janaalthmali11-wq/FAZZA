import assert from 'node:assert/strict';
const data=new Map();
globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
globalThis.document={body:{classList:{add(){}}}};
const {renderFlow,stopFlow,resetFlow}=await import('../public/flow-ui.js');
const base={item:3,spot:0,durationMinutes:30,rev:3};
const rows=[
 {...base,id:'owner-open',mine:true,helping:false,phase:'Open'},
 {...base,id:'helper-accepted',mine:false,helping:true,phase:'Accepted'},
 {...base,id:'helper-offered',mine:false,helping:true,phase:'Offered'},
 {...base,id:'helper-returned',mine:false,helping:true,phase:'Returned',due:100},
 {...base,id:'helper-cancelled',mine:false,helping:true,phase:'Cancelled'},
 {...base,id:'stranger-open',mine:false,helping:false,phase:'Open'}
];
globalThis.fetch=async()=>new Response(JSON.stringify({rows,notes:[]}),{status:200});
let current;
function draw(page){
 stopFlow();
 const root={innerHTML:'',textContent:'',querySelector:()=>({focus(){}})}, heading={textContent:''};
 const shell={dataset:{},classList:{add(){}}};
 const view={innerHTML:'',querySelector:s=>({'#flow-content':root,'.flow-screen':shell,'#f-title':heading}[s])};
 current={root,heading,shell,view};
 renderFlow(page,view,{state:{name:'QA Helper'},draw,contrast(){},log(){},announce(){},logout(){},openRequest(){},updateProfile(){}});
}
const act=value=>current.shell.onclick({target:{closest:()=>({dataset:{f:value}})}});
resetFlow();draw('mineNeeds');await new Promise(resolve=>setImmediate(resolve));await new Promise(resolve=>setImmediate(resolve));
assert.equal(current.heading.textContent,'My requests');
for(const id of ['owner-open','helper-accepted','helper-offered'])assert.match(current.root.innerHTML,new RegExp('open:'+id));
for(const id of ['helper-returned','helper-cancelled','stranger-open'])assert.doesNotMatch(current.root.innerHTML,new RegExp('open:'+id));
assert.doesNotMatch(current.root.innerHTML,/My offers|Direct listing requests|Messages/);
act('tab:Completed');assert.match(current.root.innerHTML,/open:helper-returned/);assert.doesNotMatch(current.root.innerHTML,/open:helper-accepted/);
act('tab:Cancelled');assert.match(current.root.innerHTML,/open:helper-cancelled/);assert.doesNotMatch(current.root.innerHTML,/open:helper-accepted/);
act('tab:Active');act('open:helper-accepted');assert.equal(current.heading.textContent,'Offer accepted');assert.match(current.root.innerHTML,/data-f="go:talk"/);assert.match(current.root.innerHTML,/data-f="send:arrive"/);
assert.equal(current.view.innerHTML.match(/class="active"[^>]*data-f="go:(\w+)"/)?.[1],'profile');
resetFlow();console.log('PASS: own requests and assigned offers remain accessible in the original Figma status tabs after a fresh session.');
