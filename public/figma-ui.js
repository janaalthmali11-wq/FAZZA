import { frames } from './figma-frames.js?v=28';
import { sessionFetch } from './cloud.js?v=28';

const nodeFor = { welcome: '1:2', signin: '1:36', signup: '1:165', home: '1:339', items: '1:432', choice: '1:531', profile: '1:5544', access: '1:5702', meeting: '1:5808', board:'1:1093', filters:'1:1470' };
const catalog = [ ['Phone charger','Charger','🔌',0], ['Calculator','Calculator','',1], ['Pencils','Pens & Pencils','🖊️ ✏️',2], ['Pens','Pens','🖊️',3], ['Umbrella','Umbrella','☂️',4], ['Notebook','Notebook','📓',6], ['Power bank','Power bank','🔋',7] ];
const top = (element, value) => { element.style.top = `${value}px`; };
const byId = (root, id) => root.querySelector(`[data-node-id="${id}"]`);
let chosen = 0;
let selectedPlace = 0;
let selectedDuration = 1;
let previousPage = 'profile';
let filters={spot:'',item:''};
const places=['Central Library','Computing Building 3','Student Center'];
const names=['Phone charger','Calculator','Pencils','Pens','Umbrella','Textbook','Notebook','Power bank'];
const symbols=['🔌','','✏️','🖊️','☂️','📚','📓','🔋'];
const durationText=m=>m===60?'1 hour':m===120?'2 hours':m===1440?'1 day':m+' min';
let authDraft = {name:'', email:''};
const getName = state => state.name || 'Student';
const setText = (root,id,value) => {const el=byId(root,id);if(el)el.textContent=value;};
const to = { Welcome:'welcome', Email:'signin', Email0:'signin', JoinEmail:'signup', Home11:'home', Items:'items', Profile:'profile', Browse:'board', Track:'mineNeeds', Score:'score' };
function hit(root, target, callback, label, occurrence = 0) {
  const el = [...root.querySelectorAll('.figma-hit')].filter(el => el.dataset.name === 'Tap / '+target)[occurrence];
  if(el){el.setAttribute('aria-label',label||target);el.onclick=callback;}
}
function buttonAt(root,label,x,y,w,h,callback){
  const el=document.createElement('button');el.className='figma-hit';el.type='button';el.setAttribute('aria-label',label);Object.assign(el.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});el.onclick=callback; root.append(el);return el;
}
function makeInput(root, placeholder, type, name, y, value='') {
  const text = [...root.querySelectorAll('p')].find(p=>p.textContent.trim()===placeholder);
  text?.remove();
  const input=document.createElement('input');input.className='figma-input';input.type=type;input.name=name;input.placeholder=placeholder;input.setAttribute('aria-label',name==='email'?'Email address':name==='password'?'Password':'Name');input.autocomplete=name==='password'?'current-password':name;input.value=value;top(input,y);root.append(input);return input;
}
function fit(view){
  const scene=view.querySelector('.figma-scene');if(!scene)return;
  scene.style.zoom=Math.min(1,view.clientWidth/390);
}
window.addEventListener('resize',()=>{const view=document.querySelector('#view');if(view)fit(view);});

export function renderFigma(page,view,{state,draw,contrast,log,authenticate,logout,announce,postNeed,openRequest}) {
  const frame=nodeFor[page]; if(!frame)return false;
  view.innerHTML=`<div class="figma-scene">${frames[frame]}</div>`;
  const root=view.querySelector('.figma-scene > div');
  fit(view);
  for(const el of root.querySelectorAll('.figma-hit')){
    const name=el.dataset.name.slice(6);
    if(to[name])el.onclick=()=>draw(to[name]);
    else if(name==='Access')el.onclick=()=>{previousPage=page;draw('access');};
  }
  if(page==='signin'||page==='signup'){
    const join=page==='signup';
    const inputName=makeInput(root,'Enter your name','text','name',227,authDraft.name);
    const email=makeInput(root,'Enter email','email','email',341,authDraft.email);
    const password=makeInput(root,'Enter password','password','password',455);
    password.autocomplete=join?'new-password':'current-password';
    inputName.addEventListener('input',()=>authDraft.name=inputName.value);
    email.addEventListener('input',()=>authDraft.email=email.value);
    const error=document.createElement('p');error.className='figma-auth-error';error.setAttribute('role','alert');root.append(error);
    const toggle=buttonAt(root,'Show password',317,455,50,58,()=>{password.type=password.type==='password'?'text':'password';toggle.setAttribute('aria-label',password.type==='password'?'Show password':'Hide password');});
    const submit=async()=>{
      const name=inputName.value.trim(),address=email.value.trim();
      error.textContent='';
      if(!name){error.textContent='Enter your name.';inputName.focus();log('invalid');return;}
      if(!address||!email.checkValidity()){error.textContent='Enter a valid email address.';email.focus();log('invalid');return;}
      if(!password.value){error.textContent='Enter your password.';password.focus();log('invalid');return;}
      if(join&&password.value.length<6){error.textContent='Use at least 6 characters.';password.focus();log('invalid');return;}
      try{submitButton.disabled=true;await authenticate(join,{name,email:address,password:password.value});authDraft={name:'',email:''};draw('home');}catch(e){error.textContent=e.message||'Unable to connect. Try again.';log('invalid');}finally{submitButton.disabled=false;}
    };
    const target=join?'JoinEmailFilled':'EmailFilled';
    for(const h of [...root.querySelectorAll('.figma-hit')].filter(e=>e.dataset.name==='Tap / '+target))h.remove();
    const submitButton=buttonAt(root,join?'Create account ✨':'Sign in',20,565,350,54,submit);
    for(const input of [inputName,email,password])input.onkeydown=e=>{if(e.key==='Enter')submit();};
    if(join)hit(root,'Email',()=>draw('signin'),'Back to sign in',0),hit(root,'Email',()=>draw('signin'),'Already a member? Sign in',1);
  }
  if(page==='home'){
    setText(root,'1:358',`Hi, ${getName(state)} 👋`);
    hit(root,'Spot0001',()=>{chosen=0;draw('meeting');},'Charger');
    hit(root,'Spot6001',()=>{chosen=6;draw('meeting');},'Power bank');
  }
  if(page==='items'){
    const map={Choice7:2,Choice1:1,Choice0:0,Choice6:6,Choice4:5,Choice5:4};
    for(const [key,index] of Object.entries(map))hit(root,key,()=>{chosen=index;draw('choice');},catalog[index][1]);
    const search=root.querySelector('[data-name="Tap / Search"]');
    const input=document.createElement('input');input.className='figma-search';input.placeholder='🔍  Search items';input.type='search';input.setAttribute('aria-label','Search items');root.append(input);search?.remove();
    input.oninput=()=>{
      for(const [key,index] of Object.entries(map)){
        const el=root.querySelector(`[data-name="Tap / ${key}"]`);if(!el)continue;
        const show=catalog[index][1].toLowerCase().includes(input.value.toLowerCase());
        el.disabled=!show;el.style.backgroundColor=show?'transparent':'#f7ffe0e8';el.style.opacity=show?'1':'.92';
      }
    };
  }
  if(page==='choice'){
    const item=catalog[chosen];setText(root,'1:584',item[2]);setText(root,'1:585',item[1]);
    const title=byId(root,'1:585');title.style.left='25px';title.style.width='340px';title.style.textAlign='center';
    const icon=byId(root,'1:584');icon.style.left='157px';icon.style.width='76px';icon.style.textAlign='center';
    if(chosen===1){icon.innerHTML='<img src="assets/figma/db87436c57257b74.svg" alt="" style="width:auto;height:42px">';}
    hit(root,'Spot0001',()=>draw('meeting'),'📦 I need it');
    hit(root,'Browse0',()=>draw('board'),'🤝 I can help');
  }
  if(page==='profile'||page==='access'){
    const [n,e,i]=page==='profile'?['1:5556','1:5557','1:5579']:['1:5714','1:5715','1:5737'];
    setText(root,n,getName(state));setText(root,e,state.email||'');setText(root,i,getName(state)[0].toUpperCase());
    if(page==='profile'){
      hit(root,'Welcome',async()=>{try{await logout();draw('welcome');}catch(e){announce(e.message);}},'Sign out');
      hit(root,'Photo',()=>{const f=document.createElement('input');f.type='file';f.accept='image/*';f.onchange=()=>{if(f.files[0]){const image=document.createElement('img');image.src=URL.createObjectURL(f.files[0]);Object.assign(image.style,{position:'absolute',left:'276px',top:'220px',width:'79px',height:'79px',borderRadius:'50%',objectFit:'cover'});root.append(image);}};f.click();},'Profile photo');
    }else{
      const modes=['large','hc','still'];
      for(let i=0;i<modes.length;i++){
        const control=['Access1','Access2','Access4'][i];const track=['1:5752','1:6365','1:6370'][i];const knob=['1:5753','1:6366','1:6371'][i];
        const update=()=>{const active=document.body.classList.contains(modes[i]);byId(root,track).style.backgroundColor=active?'#76304f':'#a399a0';byId(root,knob).style.left=active?'306px':'290px';};
        update();hit(root,control,()=>{const on=!document.body.classList.contains(modes[i]);if(i===1)contrast(on,'manual contrast');else document.body.classList.toggle(modes[i],on);update();},['Larger text','High contrast','Reduce motion'][i]);
      }
      hit(root,'BACK',()=>draw(previousPage),'Done');
    }
  }
  if(page==='board'||page==='filters'){
    const board=page==='board';
    const start=board?1113:1490,end=board?1144:1521;
    for(let n=start;n<=end;n++)byId(root,'1:'+n)?.remove();
    for(const el of root.querySelectorAll('.figma-hit'))if(el.dataset.name.startsWith('Tap / Help'))el.remove();
    const rows=document.createElement('div');rows.className='figma-board-rows';root.insertBefore(rows,board?root.querySelector('[data-node-id="1:1145"]'):root.querySelector('[data-node-id="1:1526"]'));
    rows.textContent='Loading…';
    let old='';
    const refresh=async()=>{
      if(!root.isConnected)return;
      try{
        const response=await sessionFetch('/api/help');if(!response.ok)throw Error();
        const result=await response.json();if(!root.isConnected)return;
        const list=result.rows.filter(r=>!r.mine&&r.phase==='Open'&&(filters.spot===''||r.spot===Number(filters.spot))&&(filters.item===''||r.item===Number(filters.item)));
        const key=JSON.stringify(list);
        if(key!==old){
          old=key;rows.replaceChildren();
          for(const r of list){
            const b=document.createElement('button');b.className='figma-request-card';
            const glyph=document.createElement('span');glyph.className='figma-request-glyph';glyph.textContent=symbols[r.item]||'';
            if(r.item===1){const pic=document.createElement('img');pic.src='assets/figma/db87436c57257b74.svg';pic.alt='';glyph.append(pic);}
            const info=document.createElement('span'),title=document.createElement('b'),meta=document.createElement('small'),place=document.createElement('small'),arrow=document.createElement('span');
            title.textContent=names[r.item];meta.textContent='🕒 '+durationText(r.durationMinutes||[60,120,30,60,30,1440,60,60][r.item]);place.textContent='📍 '+places[r.spot];arrow.textContent='›';arrow.className='figma-request-arrow';
            info.append(title,meta,place);b.append(glyph,info,arrow);b.onclick=()=>{openRequest(r.id);draw('detail');};rows.append(b);
          }
          if(!list.length){const p=document.createElement('p');p.textContent='No open requests.';p.className='figma-board-empty';rows.append(p);}
          if(board){const button=document.createElement('button');button.className='figma-board-offer';button.textContent='Offer an item';button.onclick=()=>draw('lend');rows.append(button);}
        }
      }catch{if(root.isConnected&&!old)rows.textContent='Connection interrupted. Retrying…';}
      if(root.isConnected&&board)setTimeout(refresh,3500);
    };
    refresh();
    if(board)hit(root,'Filters00',()=>draw('filters'),'Filters');
    else{
      const createSelect=(key,id,y,options,empty)=>{
        byId(root,id)?.remove();const select=document.createElement('select');select.className='figma-filter-select';select.style.top=y+'px';select.setAttribute('aria-label',key==='spot'?'Location':'Item');
        for(const [value,label] of [['',empty],...options.map((v,i)=>[String(i),v])]){const o=document.createElement('option');o.value=value;o.textContent=label;select.append(o);}
        select.value=filters[key];root.append(select);return select;
      };
      root.querySelector('[data-name="Tap / Filters10"]')?.remove();root.querySelector('[data-name="Tap / Filters01"]')?.remove();
      const loc=createSelect('spot','1:1532',311,places,'All locations'),item=createSelect('item','1:1535',403,names,'All items');
      hit(root,'Result00',()=>{filters={spot:loc.value,item:item.value};draw('board');},'Apply filters');
      hit(root,'Browse',()=>{filters={spot:'',item:''};draw('board');},'Clear all',1);
    }
  }
  if(page==='meeting'){
    const item=catalog[chosen];setText(root,'1:21568',item[0]);const title=byId(root,'1:21568');title.style.left='50px';title.style.width='270px';title.style.textAlign='center';
    selectedPlace=0;selectedDuration=1;
    const placeIds=['1:21580','1:21584','1:21588'];const durationIds=['1:21593','1:21595','1:21597'];
    for(const x of ['1:21605','1:21606'])byId(root,x)?.remove();
    const update=()=>{for(let i=0;i<3;i++){for(const [ids,selected] of [[placeIds,selectedPlace],[durationIds,selectedDuration]]){const el=byId(root,ids[i]);el.style.backgroundColor=i===selected?'#9ed3dc':'#fff';el.style.borderColor=i===selected?'#76304f':'#ac8197';}}};
    for(let i=0;i<3;i++){
      buttonAt(root,['Central Library','Computing Building 3','Student Center'][i],19.5,148.1+78*i,351,70.2,()=>{selectedPlace=i;update();});
      buttonAt(root,['30 min','1 hour','2 hours'][i],19.5+119.6*i,466.1,111.8,49.1,()=>{selectedDuration=i;update();});
    }
    hit(root,'Pending1001',async()=>{try{await postNeed(item[3],selectedPlace,[30,60,120][selectedDuration]);}catch(e){announce(e.message);}},'Request');
    update();
  }
  return true;
}
