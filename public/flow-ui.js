import {sessionFetch} from './cloud.js?v=28';
const items=['Phone charger','Calculator','Pencils','Pens','Umbrella','Textbook','Notebook','Power bank'];
const catalogIds=[2,1,0,7,6,4];
const filterIds=[0,1,2,3,4,6,7];
const glyphs=['🔌','🧮','✏️','🖊️','☂️','📚','📓','🔋'];
const spots=[['📚','Central Library','Ground floor · Gate 2','Beside the returns desk'],['🏫','Computing Building 3','First floor · East wing','Outside Lab 104'],['🏛️','Student Center','Ground floor · North entrance','Next to the information desk']];
const defaults=[60,120,30,60,30,1440,60,60];
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const dur=m=>({30:'30 min',60:'1 hour',120:'2 hours',1440:'1 day'}[m]||m+' min');
const title=r=>r.item===0&&r.chargerType?r.chargerType+' charger':items[r.item];
const time=r=>dur(r.durationMinutes||defaults[r.item]);
const other=r=>r.mine?'Your helper':'The requester';
const sampleNumberField=()=>'<label>Sample mobile number<input id="demo-number" type="text" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="0500000000" aria-label="Sample mobile number" aria-describedby="demo-number-note demo-number-error"></label><p id="demo-number-note">Demo only · Use a test number, not your real number. Nothing you type is saved or shared.</p><p id="demo-number-error" class="f-error" role="alert"></p>';
const validSampleNumber=value=>/^05[0-9]{8}$/.test(value);
const btn=(label,act,cls='pink')=>'<button type="button" class="f-btn '+cls+'" data-f="'+act+'">'+label+'</button>';
const ico=(i)=>i===1?'<img src="assets/figma/db87436c57257b74.svg" alt="">':glyphs[i];
let selectedId='', timer, dwellTimer, dwellCleanup, serial=0, tab='Active', role='mine', form={}, filters={spot:'',item:''}, detailBack='mineNeeds', pointBack='detail', accessBack='home', pointsBefore=0, lastAward=0, latest=[];
export const setFlowRequest=id=>{selectedId=id;};
export function selectHelpOffers(){role="help";tab="Active";}
export function resetFlow(){stopFlow();latest=[];selectedId="";form={};filters={spot:"",item:""};tab="Active";role="mine";pointsBefore=0;lastAward=0;}
export function stopFlow(){clearTimeout(timer);clearTimeout(dwellTimer);dwellCleanup?.();dwellCleanup=undefined;serial++;}
const pages=new Set(['home','items','penChoice','choice','meeting','profile','editProfile','access','board','filters','mineNeeds','detail','cancelNeed','consent','talk','score','threads','point','receipt','offerChoice','editFlow','pickupThanks','helperThanks']);
const isDone=r=>['On loan','Returned'].includes(r.phase);
const status=r=>({Open:'Pending',Offered:'Offer sent',Accepted:'Accepted',Arrived:'Arrived',Handoff:'Arrived','On loan':'Completed',Returned:'Returned',Cancelled:'Cancelled'}[r.phase]||r.phase);
const card=(r,arrow=true)=>'<button class="f-card item-card" data-f="open:'+esc(r.id)+'"><span class="f-glyph">'+ico(r.item)+'</span><span><strong>'+esc(title(r))+'</strong><small>📍 '+spots[r.spot][1]+'</small><small>🕒 '+time(r)+'</small><span class="status '+(isDone(r)?'complete':r.phase==='Cancelled'?'cancelled':'')+'">'+status(r)+'</span></span>'+(arrow?'<span class="chev">›</span>':'')+'</button>';
// The Track, Finished and Removed frames have one status tab row and the
// badge beneath the item information, never alongside it.
const trackingCard=r=>{
 const arrived=['Arrived','Handoff'].includes(r.phase),done=isDone(r),cancelled=r.phase==='Cancelled';
 const badge=done?'✅ Completed':cancelled?'❌ Cancelled':arrived?'📍 Arrived':status(r);
 return '<button class="f-card tracking-card" data-f="open:'+esc(r.id)+'"><span class="f-glyph">'+ico(r.item)+'</span><span class="tracking-info"><strong>'+esc(title(r))+'</strong><small>📍 '+spots[r.spot][1]+'</small><small>🕒 '+time(r)+'</small></span>'+(!done&&!cancelled?'<span class="chev" aria-hidden="true">›</span>':'')+'<span class="status '+(done?'complete':cancelled?'cancelled':arrived?'arrived':'')+'">'+badge+'</span></button>';
};
const itemCard=r=>'<div class="f-card item-card"><span class="f-glyph">'+ico(r.item)+'</span><span><strong>'+esc(title(r))+'</strong><small>🕒 '+time(r)+'</small><span class="status '+(isDone(r)?'complete':'')+'">'+status(r)+'</span></span></div>';
const locationCard=(r,label='📍 Pickup')=>'<button class="f-card blue location-card" data-f="point"><strong>'+label+' <span class="chev">›</span></strong><h2>'+spots[r.spot][1]+'</h2><p>'+spots[r.spot][2]+'</p><p>'+spots[r.spot][3]+'</p></button>';
const hero=(icon,h,sub='')=>'<section class="f-hero"><div class="f-hero-icon">'+icon+'</div><h2>'+h+'</h2>'+(sub?'<p>'+sub+'</p>':'')+'</section>';
const badgeNames=['Bronze','Silver','Gold'],thresholds=[50,100,150],medals=['🥉','🥈','🥇'];
const scoreMessages=['💗 You made someone’s day!','🌟 You’re making a difference!','🦸 You’re a campus hero!','👑 You’re a kindness legend!'];
const unlockMessages=['Your kindness is making a difference!','You’re a campus hero!','You’re a kindness legend!'];
// Coordinates and palette are taken from the original Thanks50/100/150 Figma frames.
// The rings and confetti are editable CSS shapes, not a flattened screenshot.
const confetti=[[75,201,11,11,'#ca6180',6],[125,134,11,11,'#9ed3dc',6],[282,154,11,11,'#fcb7c7',6],[305,212,11,11,'#ca6180',6],[62,269,11,11,'#9ed3dc',6],[311,279,11,11,'#fcb7c7',6],[112,315,11,11,'#ca6180',6],[267,321,11,11,'#9ed3dc',6],[37,170,10,5,'#ca6180',2],[60,129,5,11,'#9ed3dc',2],[175,120,10,5,'#fcb7c7',2],[221,131,5,11,'#76304f',2],[314,132,10,5,'#ffdf78',2],[347,199,5,11,'#9ed3dc',2],[45,243,10,5,'#fcb7c7',2],[331,273,5,11,'#76304f',2],[72,310,10,5,'#ca6180',2],[95,285,5,11,'#9ed3dc',2],[266,301,10,5,'#fcb7c7',2],[322,315,5,11,'#76304f',2],[27,286,10,5,'#ca6180',2],[356,241,5,11,'#9ed3dc',2]];
const sparkles=[[78,151,39,'#ca6180'],[263,259,39,'#ca6180'],[223,148,23,'#fff'],[108,259,21,'#fff']];
const artPosition=(x,y,w,h)=>'left:'+((x-20)/350*100)+'%;top:'+(y-113)+'px;width:'+w+'px;height:'+h+'px;';
function badgeArt(i){
 return '<div class="badge-art badge-art-'+i+'" aria-hidden="true"><div class="badge-ring"><span>'+medals[i]+'</span></div>'+sparkles.map(([x,y,size,color])=>'<i class="badge-spark" style="'+artPosition(x,y,size,size)+'background:'+color+'"></i>').join('')+confetti.map(([x,y,w,h,color,radius])=>'<i class="badge-confetti" style="'+artPosition(x,y,w,h)+'background:'+color+';border-radius:'+radius+'px"></i>').join('')+'</div>';
}
function scoreMarkup(pts){
 const level=thresholds.filter(n=>pts>=n).length,next=thresholds[level]||150,remaining=level===3?'Gold unlocked! 🎉':(next-pts)+' points to '+badgeNames[level];
 return '<div class="f-card blue score-card"><div class="score-trophy" aria-hidden="true">🏆</div><h2>'+pts+' points</h2><strong class="score-message">'+scoreMessages[level]+'</strong><progress aria-label="Progress towards '+(level===3?'Gold':badgeNames[level])+'" max="'+next+'" value="'+Math.min(pts,next)+'"></progress><strong class="score-next">'+remaining+'</strong></div><h2 class="score-badges-title">Badges</h2><div class="score-badge-list">'+badgeNames.map((x,i)=>'<div class="f-badge badge-'+i+'"><span class="score-medal" aria-hidden="true">'+medals[i]+'</span><strong>'+x+'</strong><span class="badge-state">'+(pts>=thresholds[i]?'✅ Unlocked':'🔒 '+thresholds[i]+' points')+'</span></div>').join('')+'</div><p class="score-note">+10 points when a student confirms receipt</p>';
}
function badgeMarkup(i,pts){
 return badgeArt(i)+'<h2 class="badge-title">'+badgeNames[i]+' unlocked! 🎉</h2><p class="badge-message">'+unlockMessages[i]+'</p><div class="f-card gold badge-award"><h2>🏆 +10 points</h2><strong>Total: '+pts+' points</strong></div><div class="badge-score-action">'+btn('My score 🏆','go:score')+'</div>';
}
function score(){return 10*latest.filter(r=>r.helping&&r.due&&isDone(r)).length}
function toggleMode(mode,on){document.body.classList.toggle(mode,on);localStorage.setItem('fazza-access-'+mode,on?'1':'0');}
for(const mode of ['large','hc','still']) if(localStorage.getItem('fazza-access-'+mode)==='1')document.body.classList.add(mode);
export function renderFlow(page,view,{state,draw,contrast,log,announce,logout,openRequest,updateProfile}) {
 if(!pages.has(page))return false;
 const stamp=serial,alive=()=>stamp===serial;
 let validationErrors=0,dwellHint='',dwellLogged=false, busy=false,old='',r=latest.find(x=>x.id===selectedId),modal=false,sampleShown=false,chatNotes=[],chatNotesError=false;
 const active=page==='helperThanks'&&lastAward&&thresholds.some(x=>pointsBefore<x&&score()>=x)?'home':['items','penChoice','choice','meeting'].includes(page)?'items':['profile','editProfile','mineNeeds','threads','talk','score','receipt','editFlow','pickupThanks','helperThanks'].includes(page)||(['detail','point','talk','cancelNeed'].includes(page)&&(r?.mine||(r?.helping&&detailBack==='mineNeeds')))?'profile':'home';
 const labels={home:'Fazza',items:'Items',penChoice:'Pens & Pencils',choice:items[form.item]||'Item',meeting:items[form.item]||'Item',editFlow:'Edit request',profile:'My profile',editProfile:'Edit photo',access:'Accessibility',board:'I can help 🤝',filters:'I can help 🤝',mineNeeds:'My requests',detail:'My request',cancelNeed:'Cancel request?',consent:'Share number',talk:'Chat 💬',score:'My score',threads:'Messages',point:'Meeting point',receipt:'Confirm pickup',offerChoice:'Offer help',pickupThanks:'Pickup complete',helperThanks:'Pickup complete'};
 const nav=['home','items','profile'].map((p,i)=>'<button class="'+(active===p?'active':'')+'"'+(active===p?' aria-current="page"':'')+' data-f="go:'+p+'"><span aria-hidden="true">'+['🏠','🎒','👤'][i]+'</span>'+['Home','Items','My profile'][i]+'</button>').join('');
 const brand=['home','profile','items','choice','penChoice'].includes(page);
 view.innerHTML='<section data-page="'+page+'" class="flow-screen'+(page==='profile'?' profile-screen':'')+'"><div class="f-status" aria-hidden="true"><span>9:41</span><img src="assets/figma/status.svg" alt=""></div><header class="f-header">'+(brand?'<h1><img class="brand-heart" src="assets/figma/525a46fb455047ce.svg" alt=""> Fazza</h1>':page==='board'||page==='filters'?'<button class="f-filter" data-f="go:filters" aria-label="Filters"><svg width="25" height="25" viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"><path d="M3 4h20l-8 10v7l-4 2v-9z"/></svg>'+((+!!filters.spot + +!!filters.item)?'<i>'+ (+!!filters.spot + +!!filters.item)+'</i>':'')+'</button>':'<button class="f-back" data-f="back" aria-label="Back">‹</button>')+(!brand?'<h1 id="f-title">'+labels[page]+'</h1>':'')+'<button class="f-access" data-f="access" aria-label="Accessibility"><img src="assets/figma/1b55a713bd0d72dd.svg" alt=""></button></header><div class="f-content" id="flow-content"></div><nav class="f-nav" aria-label="Main navigation">'+nav+'</nav></section>';
 const root=view.querySelector('#flow-content'),shell=view.querySelector('.flow-screen');
 const name=esc(state.name||'Student');
 const initial=esc((state.name||'Student')[0].toUpperCase());
 const safeAvatar=src=>typeof src==='string'&&src.length<=120000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(src)?src:'';
 let profilePhoto=safeAvatar(state.avatar),photoLoading=false;
 const avatarMarkup=(src)=>src?'<img class="avatar-photo" src="'+esc(src)+'" alt="Profile avatar">':initial;
 const back=()=>draw(({penChoice:'choice',choice:'items',meeting:form.grouped?'penChoice':'choice',editFlow:'detail',board:'home',filters:'board',detail:detailBack,point:pointBack,receipt:'detail',cancelNeed:'detail',consent:'offerChoice',talk:'detail',offerChoice:'detail',score:'profile',mineNeeds:'profile',threads:'profile',editProfile:'profile',pickupThanks:'mineNeeds',helperThanks:'score',access:accessBack})[page]||'home');
 function dialog(type){
  if(shell.querySelector('.f-overlay'))return;
  modal=true;clearDwell();
  const el=document.createElement('div');el.className='f-overlay';el.dataset.dialog=type;el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');
  if(type==='access')el.innerHTML='<section class="f-modal"><h2>Accessibility</h2>'+['Larger text','High contrast','Reduce motion'].map((x,i)=>'<button class="f-toggle" data-f="mode:'+['large','hc','still'][i]+'" aria-pressed="'+document.body.classList.contains(['large','hc','still'][i])+'"><span>'+['🔠','◐','🎞️'][i]+' '+x+'</span><i></i></button>').join('')+btn('Done','closeModal')+'</section>';
  else if(type==='number')el.innerHTML='<section class="f-modal chat-number-modal"><h2>📱 Share with '+(r?.mine?'your helper':'the requester')+'?</h2><label>Mobile number<input id="demo-number" type="text" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="05X XXX XXXX" aria-label="Sample mobile number" aria-describedby="demo-number-note demo-number-error"></label><p id="demo-number-note">Demo only · Use a sample number</p><p id="demo-number-error" class="f-error" role="alert"></p>'+btn('Share number','sampleMsg')+btn('Cancel','closeModal','chat-cancel')+'</section>';
  else el.innerHTML='<section class="f-modal"><h2>Filters <button class="f-x" data-f="go:board" aria-label="Close filters">×</button></h2><label>📍 Location<select id="filter-spot"><option value="">All locations</option>'+spots.map((s,i)=>'<option value="'+i+'" '+(filters.spot===String(i)?'selected':'')+'>'+s[1]+'</option>').join('')+'</select></label><label>🎒 Item<select id="filter-item"><option value="">All items</option>'+filterIds.map(i=>'<option value="'+i+'" '+(filters.item===String(i)?'selected':'')+'>'+items[i]+'</option>').join('')+'</select></label>'+btn('Apply filters','apply','blue')+btn('Clear all','clear','soft')+'</section>';
  shell.append(el);for(const el of shell.querySelectorAll('.f-header,.f-content,.f-nav'))el.inert=true;el.querySelector('button,input,select')?.focus();
 }
 function set(markup){if(old!==markup){root.innerHTML=markup;old=markup;}}
 const dwellPage=page==='meeting'||page==='editFlow';
 function nextHint(){
  if(form.item===0&&!form.chargerType)return 'Choose the charger type to continue.';
  if(form.spot===undefined)return 'Choose a meeting point to continue.';
  if(!form.durationMinutes)return 'Choose how long you need the item.';
  return '';
 }
 function clearDwell(){clearTimeout(dwellTimer);}
 function armDwell(){
  clearDwell();
  if(!dwellPage||dwellLogged||busy||modal||document.hidden||!nextHint())return;
  dwellTimer=setTimeout(()=>{
   if(!alive()||busy||modal||document.hidden||dwellLogged)return;
   const msg=nextHint();if(!msg)return;
   dwellLogged=true;dwellHint=msg;
   const hint=root.querySelector('#dwell-hint');
   if(hint){hint.hidden=false;hint.textContent=msg;}
   log('hesitation',12);
  },12000);
 }
 if(dwellPage&&document.addEventListener){
  document.addEventListener('visibilitychange',armDwell);
  dwellCleanup=()=>document.removeEventListener('visibilitychange',armDwell);
 }
 function formMarkup(){
  return (form.item===0?'<h2>Charger type</h2><div class="f-options">'+['USB-C','Lightning'].map(t=>btn(t,'type:'+t,form.chargerType===t?'selected':'white')).join('')+'</div>':'')+'<h2>Meeting point</h2><div class="f-place-list">'+spots.map((s,i)=>'<button class="f-place-option '+(form.spot===i?'selected':'white')+'" data-f="spot:'+i+'"><span>'+s[0]+'</span><span><strong>'+s[1]+'</strong><small>'+s[2]+'</small></span></button>').join('')+'</div><h2>Duration</h2><div class="f-options">'+[30,60,120].map(m=>btn(dur(m),'duration:'+m,form.durationMinutes===m?'selected':'white')).join('')+'</div><p class="f-error" role="alert">'+esc(form.error||'')+'</p><p id="dwell-hint" class="f-dwell-hint" role="status"'+(dwellHint?'':' hidden')+'>'+esc(dwellHint)+'</p><div class="f-bottom">'+btn(page==='editFlow'?'Save changes':'Request','submit')+'</div>';
 }
 function render(){
  r=latest.find(x=>x.id===selectedId);
  const pts=score();
  if(page==='home')return set('<h2 class="greeting">Hi, '+name+' 👋</h2>'+btn('<span class="home-glyph">📦</span>I need an item','go:items','blue home-action')+btn('<span class="home-glyph">🤝</span>I can help','go:board','pink home-action')+'<h2>Suggested for you ✨</h2><div class="f-grid">'+[0,7].map(i=>btn('<span class="grid-glyph">'+ico(i)+'</span>'+ (i===0?'Charger':items[i]),'item:'+i,'white')).join('')+'</div>');
  if(['items','choice','penChoice'].includes(page)){
   set('<h2 class="catalog-heading">Items</h2><input type="search" id="item-search" placeholder="🔍  Search items" aria-label="Search items"><h2 class="catalog-label">All items</h2><div class="f-grid" id="item-grid">'+catalogIds.map(i=>btn('<span class="grid-glyph">'+(i===2?'🖊️ ✏️':ico(i))+'</span>'+(i===2?'Pens & Pencils':i===0?'Charger':items[i]),'item:'+i,'white')).join('')+'</div>'+btn('Browse offered items','go:borrow','blue catalog-extra'));
   if(page!=='items'&&!shell.querySelector('.f-overlay')){
    const el=document.createElement('div');el.className='f-overlay';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');
    el.innerHTML=page==='choice'?'<section class="f-modal choice-modal"><button class="f-x" data-f="go:items" aria-label="Close">×</button><div class="choice-glyph">'+(form.grouped?'🖊️ ✏️':ico(form.item))+'</div><h2>'+esc(form.grouped?'Pens & Pencils':items[form.item])+'</h2>'+btn('📦 I need it','chooseNeed','blue')+btn('🤝 I can help','helpItem')+'</section>':'<section class="f-modal writing-modal"><h2>What do you need?</h2>'+[3,2].map(i=>btn(ico(i)+' '+items[i],'subtype:'+i,'blue')).join('')+btn('Cancel','go:items')+'</section>';
    shell.append(el);for(const el of shell.querySelectorAll('.f-header,.f-content,.f-nav'))el.inert=true;el.querySelector('button')?.focus();
   }return;
  }
  if(page==='meeting'||page==='editFlow')return set(formMarkup());
  if(page==='profile')return set('<h2 class="greeting">My profile</h2><div class="f-card profile-card"><span class="profile-details"><strong>'+name+'</strong><span class="profile-email">'+esc(state.email||'')+'</span></span><button type="button" class="profile-avatar" data-f="go:editProfile" aria-label="Change profile photo"><span class="round">'+avatarMarkup(profilePhoto)+'</span><span class="profile-camera" aria-hidden="true"><span class="camera-icon"></span></span></button></div><div class="profile-menu">'+btn('📋 My requests <span aria-hidden="true">›</span>','requests','blue profile-row')+btn('🏆 My score <span aria-hidden="true">›</span>','go:score','blue profile-row')+btn('⚙️ Accessibility <span aria-hidden="true">›</span>','access','blue profile-row')+'</div>'+btn('Sign out','logout','pink profile-signout'));
  if(page==='editProfile')return set('<form id="profile-form" class="profile-form"><div class="profile-avatar-editor"><span class="round pink" id="avatar-preview">'+avatarMarkup(profilePhoto)+'</span><label class="avatar-picker">Change photo<input type="file" accept="image/jpeg,image/png,image/webp" id="avatar-file" aria-label="Change profile photo"></label>'+btn('Remove photo','removeAvatar','white')+'</div><p id="profile-error" class="f-error" role="alert"></p><button type="submit" class="f-btn pink" id="profile-save">Save changes</button>'+btn('Cancel','go:profile','white')+'</form>');
  if(page==='access'){set('');dialog('access');return;}
  if(page==='score')return set(scoreMarkup(pts));
  if(page==='board'||page==='filters'){
   const list=latest.filter(x=>!x.mine&&x.phase==='Open'&&(filters.spot===''||x.spot===+filters.spot)&&(filters.item===''||x.item===+filters.item));
   set((list.map(x=>'<button class="f-card item-card board-card" data-f="open:'+esc(x.id)+'"><span class="f-glyph">'+ico(x.item)+'</span><span><strong>'+esc(title(x))+'</strong><small>🕒 '+time(x)+'</small><small>📍 '+spots[x.spot][1]+'</small></span><span class="chev">›</span></button>').join('')||'<p>No matching requests'+(filters.item!==''?' for '+items[+filters.item].toLowerCase():'')+' yet.</p>'+btn('View all requests','clear','blue'))+btn('Offer an item directly','go:lend','soft board-extra'));
   if(page==='filters')dialog('filters');return;
  }
  if(page==='mineNeeds'||page==='threads'){
   const rows=latest.filter(x=>page==='threads'?(x.mine||x.helping)&&['Accepted','Arrived','Handoff','On loan'].includes(x.phase):role==='mine'?(x.mine||x.helping):x.helping);
   const shown=page==='threads'?rows:rows.filter(x=>tab==='Completed'?isDone(x):tab==='Cancelled'?x.phase==='Cancelled':!isDone(x)&&x.phase!=='Cancelled');
   if(page==='mineNeeds')view.querySelector('#f-title').textContent=role==='mine'?'My requests':'My offers';
   if(page==='mineNeeds'&&role==='mine'){
    shell.classList.add('request-track');
    return set('<div class="f-tabs tracking-tabs" aria-label="Request status">'+['Active','Completed','Cancelled'].map(x=>btn(x,'tab:'+x,tab===x?'selected':'white')).join('')+'</div><div class="tracking-list">'+(shown.map(trackingCard).join('')||'<p class="f-center">No '+tab.toLowerCase()+' requests yet.</p>')+'</div><div class="f-bottom">'+btn('＋ New request','go:items')+'</div>');
   }
   return set('<div class="f-tabs profile-work-tabs" aria-label="Your activity sections">'+btn('My requests','requests',page==='mineNeeds'&&role==='mine'?'selected':'white')+btn('My offers','offers',page==='mineNeeds'&&role==='help'?'selected':'white')+btn('Messages','go:threads',page==='threads'?'selected':'white')+'</div>'+(page==='mineNeeds'&&role==='help'?'<div class="f-tabs offers-switch" aria-label="Offer type">'+btn('Help offers','offers','selected')+btn('Listed items','go:mine','white')+'</div>':'')+(page==='mineNeeds'?'<div class="f-tabs">'+['Active','Completed','Cancelled'].map(x=>btn(x,'tab:'+x,tab===x?'selected':'white')).join('')+'</div>':'')+(shown.map(x=>card(x)).join('')||'<p class="f-center">No '+(page==='threads'?'messages':tab.toLowerCase()+' requests')+' yet.</p>')+'<div class="f-bottom">'+btn(page==='threads'?'Direct listing messages':role==='mine'?'+ New request':'Browse requests',page==='threads'?'go:inbox':role==='mine'?'go:items':'go:board')+(page==='mineNeeds'&&role==='mine'?btn('Direct listing requests','go:track','white'):'')+'</div>');
  }
  if(page==='pickupThanks'||page==='helperThanks'){
   const award=page==='helperThanks',earned=award&&lastAward,idx=thresholds.findIndex(x=>pointsBefore<x&&pts>=x),badge=earned&&idx>=0;
   if(badge){view.querySelector('#f-title').textContent='New badge ✨';shell.classList.add('badge-unlock');return set(badgeMarkup(idx,pts));}
   return set('<div class="celebrate"><span>'+ (badge?medals[idx]:'♥')+'</span></div><h2 class="f-center">'+(badge?badgeNames[idx]+' unlocked! 🎉':award?'Thank you, '+name+'! 🎉':'Pickup confirmed! ✅')+'</h2><p class="f-center">'+(award?'You make the world better 💗':'Your helper has been notified.')+'</p>'+(earned?'<div class="f-card gold f-center"><h2>🏆 +10 points</h2><b>Total: '+pts+' points</b></div>':'')+'<div class="f-bottom">'+btn(award?'My score 🏆':'My requests',award?'go:score':'requests')+'</div>');
  }
  if(!r)return set('<p>Request not available.</p>'+btn('My requests','requests'));
  if(page==='point')return set(hero('<span class="round pink">'+spots[r.spot][0]+'</span>',spots[r.spot][1],spots[r.spot][2])+'<div class="f-card blue f-center"><div class="f-hero-icon">📍</div><h2>'+spots[r.spot][3]+'</h2></div>'+(!r.mine&&r.helping&&r.phase==='Accepted'?'<div class="f-bottom">'+btn('📍 I’m here','send:arrive')+'</div>':''));
  if(page==='receipt')return set(hero('📦','Did you get the item?','From your helper')+'<div class="f-card blue f-center"><h2>'+esc(title(r))+'</h2><strong>📍 '+spots[r.spot][1]+'</strong><p>'+spots[r.spot][2]+'</p></div><div class="f-bottom">'+btn('✅ Yes, received','send:receive')+btn('Not yet','go:detail','white')+'</div>');
  if(page==='cancelNeed')return set(hero('❌','Cancel this request?')+itemCard(r)+btn('Yes, cancel request','send:cancel')+btn('Keep request','go:detail','white'));
  if(page==='offerChoice')return set(hero('🤝','How would you like to help?')+itemCard(r)+locationCard(r)+btn('💬 Chat','send:offer','blue')+btn('📱 Number (demo)','go:consent'));
  if(page==='consent')return set(hero('<span class="round blue">📱</span>','Share with the requester?','🔒 Only if the requester accepts')+sampleNumberField()+btn('🤝 Send offer','send:masked'));
  if(page==='talk'){
   if(!['Accepted','Arrived','Handoff','On loan'].includes(r.phase))return set('<p>Chat is available after an offer is accepted.</p>'+btn('Go back','go:detail'));
   view.querySelector('#f-title').textContent=(r.mine?'Your helper':'The requester')+' 💬';
   if(!root.querySelector('#new-message')){root.innerHTML='<button type="button" class="f-card blue chat-summary" data-f="point"><strong>'+esc(title(r))+' · '+time(r)+'</strong><p>📍 '+spots[r.spot][1]+'</p><small>'+spots[r.spot][2]+'</small></button><div id="history" role="log"></div><div class="chat-actions"><div class="f-options">'+btn('On my way 👋','quick:On my way!','white')+btn('Thank you 💗','quick:Thank you!','white')+'</div><div class="f-options">'+btn('📍 I’m here','quick:I’m here!','blue')+btn('📱 Share number','number')+'</div><form class="f-composer"><input id="new-message" placeholder="Message…" maxlength="500" required aria-label="Message"><button aria-label="Send message">➤</button></form></div>';old='';renderChatHistory();}
   return;
  }
  if(page==='detail'){
   const own=r.mine,help=r.helping,ph=r.phase;shell.dataset.phase=ph;shell.dataset.owner=own?'yes':'no';
   view.querySelector('#f-title').textContent=own?'My request':({Offered:'Offer sent',Accepted:'Offer accepted',Arrived:'Arrived',Handoff:'Handoff','On loan':'Pickup complete',Returned:'Returned'}[ph]||'Request details');
   if(own){
    let heading=({Open:'Posted ✅',Offered:'🤝 New offer',Accepted:'🤝 Accepted',Arrived:'📍 Arrived',Handoff:'📍 Arrived','On loan':'✅ Received',Returned:'✅ Returned',Cancelled:'❌ Cancelled'}[ph]);
    let actions=ph==='Open'?btn('✏️ Edit','edit')+btn('❌ Cancel','go:cancelNeed','white'):ph==='Offered'?btn('Accept offer','send:accept')+btn('Decline offer','send:decline','white'):ph==='Accepted'?btn('💬 Chat','go:talk')+btn('❌ Cancel','go:cancelNeed','white'):['Arrived','Handoff'].includes(ph)?btn('💬 Chat','go:talk')+btn('✅ Received','go:receipt','blue')+btn('❌ Cancel','go:cancelNeed','white'):ph==='On loan'?'<p>Return by '+esc(new Date(r.due).toLocaleString())+'</p>'+btn('💬 Chat','go:talk'):btn('+ New request','go:items');
    return set('<h2 class="f-center state-title">'+heading+'</h2>'+itemCard(r)+locationCard(r)+'<div class="f-bottom">'+actions+'</div>');
   }
   if(!help&&ph==='Open')return set(itemCard(r)+locationCard(r)+'<p class="f-center">🏆 +10 points after confirmed pickup</p><div class="f-bottom">'+btn('🤝 I can help','go:offerChoice')+'</div>');
   if(ph==='Offered')return set(hero('💌','Waiting for the requester')+locationCard(r,esc(title(r))+' · '+time(r))+btn('Withdraw offer','send:withdraw','white'));
   if(ph==='Accepted')return set(hero('🤝','Meet the requester',esc(title(r))+' · '+time(r))+locationCard(r,'📍 Meeting point')+'<div class="f-bottom">'+btn('📍 I’m here','send:arrive')+btn('💬 Chat','go:talk','white')+'</div>');
   if(ph==='Arrived')return set(hero('📍','Requester notified ✅',esc(title(r)))+locationCard(r)+'<div class="f-bottom">'+btn('🤝 Handed over','send:handoff')+btn('Go back','send:undo','white')+'</div>');
   if(ph==='Handoff')return set(hero('📦','Waiting for the requester',esc(title(r)))+locationCard(r)+'<h2 class="f-center">⌛ Pending confirmation</h2>'+btn('💬 Chat','go:talk','white'));
   if(isDone(r))return set(hero('💗',ph==='Returned'?'Returned ✅':'Pickup complete ✅',esc(title(r)))+'<div class="f-card gold f-center"><h2>🏆 +10 points</h2><b>Total: '+pts+' points</b></div>'+ (ph==='On loan'?'<p>Return by '+esc(new Date(r.due).toLocaleString())+'</p>'+btn('Confirm return','send:return'):'')+btn('My score 🏆','go:score','blue'));
   return set('<h2>Request unavailable</h2>'+btn('Back to requests','go:board'));
  }
 }
 function renderChatHistory(){
  const h=root.querySelector('#history');if(!h)return;
  const messages=chatNotesError?'<p class="chat-notice">Chat is temporarily unavailable. Your request status is not affected.</p>':chatNotes.map(m=>'<div class="bubble '+(m.own?'own':'')+'">'+esc(m.body)+'</div>').join('');
  const demo=sampleShown?'<div class="bubble own demo-bubble">📱 05X XXX XXXX<small>Demo only · Not sent</small></div>':'';
  const html=messages+demo||'<p class="chat-notice">No messages yet.</p>';
  if(h.innerHTML!==html){h.innerHTML=html;h.scrollTop=h.scrollHeight;}
 }
 async function refresh(){
  try{const res=await sessionFetch('/api/help?id='+encodeURIComponent(selectedId)+'&notes='+(page==='talk'?'1':'0'),{cache:'no-store'});if(!res.ok)throw Error();const data=await res.json();if(!alive()||busy)return;
   const prior=latest.find(x=>x.id===selectedId);pointsBefore=score();latest=data.rows.map(row=>{const cached=latest.find(x=>x.id===row.id);return cached&&cached.rev>row.rev?cached:row;});const now=latest.find(x=>x.id===selectedId);
   if(page==='detail'&&prior?.helping&&!prior.due&&now?.due){lastAward=10;draw('helperThanks');return;}
   render();
   if(page==='talk'){chatNotes=data.notes||[];chatNotesError=!!data.notesError;renderChatHistory();}
  }catch{if(alive()&&!old)root.textContent='Connection interrupted. Retrying…';}
  finally{if(alive())timer=setTimeout(refresh,2500);}
 }
 async function send(action,extra={}){
  if(busy)return;busy=true;const body={id:selectedId,rev:r?.rev,action,...extra};if(action==='post')delete body.id;
  try{const res=await sessionFetch('/api/help',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});if(!res.ok)throw Error();const result=await res.json();if(!alive())return;log(action);
   if(action==='message'){const input=root.querySelector('#new-message');if(input)input.value='';return;}
   selectedId=result.id||selectedId;openRequest(selectedId);
   if(['accept','decline','return'].includes(action)&&r&&r.id===selectedId){
    const phase=action==='accept'?'Accepted':action==='return'?'Returned':'Open';
    latest=latest.map(x=>x.id===selectedId?{...x,phase,rev:result.rev??r.rev+1,...(action==='decline'?{helper:null,helping:false,contact:null}:{})}:x);
   }
   if(action==='receive'){tab='Completed';role='mine';draw('pickupThanks');}
   else if(action==='withdraw')draw('board');
   else if(action==='cancel'){tab='Cancelled';draw('mineNeeds');}
   else {if(action==='post'||action==='edit'){detailBack='mineNeeds';role='mine';tab='Active';}draw('detail');if(action==='decline')announce('Offer declined. Your request is open for other offers.');if(action==='accept')announce('Offer accepted.');}
  }catch(err){if(alive()){
   const msg=err?.code==='permission-denied'?'Firestore denied the update. Check the request permissions.':err?.message?.includes('record changed')?'The request status changed. Refreshing it now.':'Could not save. Check your connection and retry.';
   announce(msg);
  }}
  finally{busy=false;if(alive()){clearTimeout(timer);refresh();}}
 }
 function checkSampleNumber(){
  const input=shell.querySelector('#demo-number'),error=shell.querySelector('#demo-number-error');
  if(!input||!error)return false;
  if(!validSampleNumber(input.value)){error.textContent='Enter a 10-digit test number starting with 05, for example 0500000000.';input.setAttribute('aria-invalid','true');input.focus();return false;}
  error.textContent='';input.removeAttribute('aria-invalid');return true;
 }
 shell.onclick=e=>{const b=e.target.closest('[data-f]');if(!b||busy)return;const [a,...parts]=b.dataset.f.split(':'),v=parts.join(':');
  if(a==='go'){if(v==='items')form={};if(v==='meeting'&&form.item===undefined)form={item:0};draw(v);return;}
  if(a==='back')return back();
  if(a==='access')return dialog('access');
  if(a==='closeModal'){if(page==='access')return draw(state.email?'profile':'signin');shell.querySelector('.f-overlay')?.remove();for(const el of shell.querySelectorAll('.f-header,.f-content,.f-nav'))el.inert=false;modal=false;armDwell();return;}
  if(a==='mode'){const on=!document.body.classList.contains(v);toggleMode(v,on);if(v==='hc')contrast(on,'manual contrast');b.setAttribute('aria-pressed',on);return;}
  if(a==='removeAvatar'){if(photoLoading)return;profilePhoto='';root.querySelector('#avatar-preview').innerHTML=initial;root.querySelector('#avatar-file').value='';return;}
  if(a==='logout'){logout().then(()=>draw('welcome')).catch(e=>announce(e.message));return;}
  if(a==='item'){form={item:+v,grouped:+v===2};draw('choice');return;}
  if(a==='chooseNeed'){form.helpMode=false;draw(form.grouped?'penChoice':'meeting');return;}
  if(a==='subtype'){form.item=+v;if(form.helpMode){filters={spot:'',item:String(form.item)};draw('board');}else draw('meeting');return;}
  if(a==='helpItem'){if(form.grouped){form.helpMode=true;draw('penChoice');return;}filters={spot:'',item:String(form.item)};draw('board');return;}
  if(a==='requests'||a==='offers'){role=a==='requests'?'mine':'help';tab='Active';draw('mineNeeds');return;}
  if(a==='tab'){tab=v;render();root.querySelector('[data-f="tab:'+v+'"]')?.focus({preventScroll:true});return;}
  if(a==='open'){selectedId=v;openRequest(v);detailBack=page==='board'||page==='filters'?'board':page==='threads'?'threads':'mineNeeds';draw('detail');return;}
  if(a==='point'){pointBack=page;draw('point');return;}
  if(a==='apply'){filters={spot:shell.querySelector('#filter-spot').value,item:shell.querySelector('#filter-item').value};draw('board');return;}
  if(a==='clear'){filters={spot:'',item:''};draw('board');return;}
  if(a==='edit'){form={item:r.item,spot:r.spot,durationMinutes:r.durationMinutes||defaults[r.item],chargerType:r.chargerType};draw('editFlow');return;}
  if(['type','spot','duration'].includes(a)){form[{type:'chargerType',spot:'spot',duration:'durationMinutes'}[a]]=a==='type'?v:+v;form.error='';dwellHint='';render();armDwell();return;}
  if(a==='submit'){clearDwell();dwellHint='';form.error=form.item===0&&!form.chargerType?'Choose a charger type.':form.spot===undefined?'Choose a meeting point.':!form.durationMinutes?'Choose a duration.':'';if(form.error){validationErrors++;log(validationErrors===1?'invalid':'repeated error',validationErrors);if(validationErrors===3&&!document.body.classList.contains('hc'))contrast(true,'auto contrast');render();armDwell();return;}validationErrors=0;const {item,spot,durationMinutes,chargerType}=form;send(page==='editFlow'?'edit':'post',{item,spot,durationMinutes,...(chargerType?{chargerType}:{})});return;}
  if(a==='send'){if(v==='masked'&&!checkSampleNumber())return;send(v==='masked'?'offer':v,v==='masked'?{contact:'Masked demo'}:v==='offer'?{contact:'Chat'}:{});return;}
  if(a==='number')return dialog('number');
  if(a==='sampleMsg'){if(!checkSampleNumber())return;shell.querySelector('.f-overlay')?.remove();for(const el of shell.querySelectorAll('.f-header,.f-content,.f-nav'))el.inert=false;modal=false;sampleShown=true;renderChatHistory();announce('Demo complete. No number was sent or saved.');root.querySelector('[data-f=number]')?.focus({preventScroll:true});return;}
  if(a==='quick')send('message',{body:v});
 };
 shell.onsubmit=async e=>{e.preventDefault();
  if(e.target.id==='profile-form'){
   if(busy||photoLoading)return;
   const error=root.querySelector('#profile-error'),saveButton=root.querySelector('#profile-save');
   busy=true;saveButton.disabled=true;error.textContent='';
   try{await updateProfile({avatar:profilePhoto});if(alive()){draw('profile');announce('Profile photo updated.');}}
   catch{if(alive())error.textContent='Could not save your profile. Please try again.';}
   finally{busy=false;saveButton.disabled=false;}
   return;
  }
  const input=root.querySelector('#new-message');if(input?.value.trim())send('message',{body:input.value.trim()});
 };
 shell.onchange=async e=>{
  if(e.target.id!=='avatar-file'||!e.target.files[0]||photoLoading||busy)return;
  const error=root.querySelector('#profile-error'),saveButton=root.querySelector('#profile-save'),file=e.target.files[0];
  photoLoading=true;saveButton.disabled=true;e.target.disabled=true;error.textContent='';
  try{
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10000000)throw Error('Choose a JPG, PNG or WebP image under 10 MB.');
   const image=await createImageBitmap(file);
   const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
   const side=Math.min(image.width,image.height),ctx=canvas.getContext('2d');ctx.fillStyle='#fcb7c7';ctx.fillRect(0,0,256,256);ctx.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,256,256);image.close();
   const src=canvas.toDataURL('image/jpeg',0.8);if(!safeAvatar(src))throw Error('Choose a smaller image.');
   if(alive()){profilePhoto=src;root.querySelector('#avatar-preview').innerHTML=avatarMarkup(src);}
  }catch(err){if(alive())error.textContent=err.message||'Unable to open image.';}
  finally{photoLoading=false;e.target.disabled=false;saveButton.disabled=false;}
 };
 shell.oninput=e=>{if(e.target.id==='demo-number'){e.target.value=e.target.value.replace(/[^0-9]/g,'').slice(0,10);e.target.removeAttribute('aria-invalid');shell.querySelector('#demo-number-error').textContent='';}if(e.target.id==='item-search')for(const el of root.querySelectorAll('#item-grid button'))el.hidden=!el.textContent.toLowerCase().includes(e.target.value.toLowerCase());};
 const staticPage=['home','items','penChoice','choice','meeting','profile','editProfile','access','editFlow','pickupThanks','helperThanks'].includes(page);
 if(staticPage||latest.length)render();else root.textContent='Loading…';
 if(!staticPage)refresh();
 if(dwellPage)armDwell();
 return true;
}
