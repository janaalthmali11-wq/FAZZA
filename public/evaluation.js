import {submitUxEvaluation} from './firestore.js?v=28';
const qs=['I think that I would like to use this system frequently.','I found the system unnecessarily complex.','I thought the system was easy to use.','I think that I would need the support of a technical person to be able to use this system.','I found the various functions in this system were well integrated.','I thought there was too much inconsistency in this system.','I would imagine that most people would learn to use this system very quickly.','I found the system very cumbersome to use.','I felt very confident using the system.','I needed to learn a lot of things before I could get going with this system.'];
const $=id=>document.getElementById(id);
for(const [i,q] of qs.entries()){
 const group=document.createElement('fieldset');group.className='question';const legend=document.createElement('legend');legend.textContent=(i+1)+'. '+q;group.append(legend);
 const scale=document.createElement('div');scale.className='scale';
 for(let v=1;v<=5;v++){const label=document.createElement('label');const input=document.createElement('input');input.type='radio';input.name='q'+i;input.value=v;input.required=true;label.append(input,String(v));scale.append(label)}
 group.append(scale);$('questions').append(group)
}
$('evaluation').onsubmit=async e=>{
 e.preventDefault();if(!$('consent').checked)return;
 $('submit').disabled=true;$('error').textContent='';
 try{const cfg=await(await fetch('./cloud-config.json',{cache:'no-store'})).json();const data=new FormData(e.target);const answers=qs.map((q,i)=>Number(data.get('q'+i)));const score=await submitUxEvaluation(cfg,answers,Number(data.get('rating')));$('evaluation').hidden=true;$('result').hidden=false;$('result').textContent='Evaluation saved to Firebase. Thank you! SUS score: '+score.toFixed(1)+' / 100.'}
 catch(err){$('error').textContent='Could not confirm the evaluation was saved. Check Firebase permissions or your connection before retrying.';$('submit').disabled=false}
};
