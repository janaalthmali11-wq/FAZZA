export const labels = {needs:"Choose item",location:"Meeting point",reviewNeed:"Review request",lend:"Offer an item"};
export function summarize(events) {
  const attempts = new Map(), views = {}, exits = {};
  let repeat=0, hesitate=0, errors=0, auto=0, manual=0;
  const feedback=[0,0,0], sus=[];
  for (const e of events) {
    if (e.kind === "view") views[e.screen]=(views[e.screen]||0)+1;
    if (e.kind === "abandon") exits[e.screen]=(exits[e.screen]||0)+1;
    if (["start","complete","abandon"].includes(e.kind)) {
      const a=attempts.get(e.attempt)||{};
      if(e.kind==="start") a.start=true;
      if(e.kind==="complete") a.complete=e.value;
      if(e.kind==="abandon") a.abandon=true;
      attempts.set(e.attempt,a);
    }
    if (e.kind==="repeat") repeat++;
    if (e.kind==="error") errors++;
    if (e.kind==="hesitate") hesitate++;
    if (e.kind==="autoContrast") auto++;
    if (e.kind==="manualContrast") manual++;
    if (e.kind==="feedback" && [-1,0,1].includes(e.value)) feedback[e.value+1]++;
    if (e.kind==="sus" && e.value>=0 && e.value<=100) sus.push(e.value);
  }
  const started=[...attempts.values()].filter(a=>a.start), completed=started.filter(a=>a.complete!==undefined), resolved=started.filter(a=>a.complete!==undefined||a.abandon);
  const drop=Object.entries(labels).map(([key,label])=>({label, views:views[key]||0, exits:exits[key]||0, rate:views[key]?Math.min(100,100*(exits[key]||0)/views[key]):null})).sort((a,b)=>(b.rate??-1)-(a.rate??-1));
  return {started:started.length, resolved:resolved.length, complete:completed.length, rate:resolved.length?100*completed.length/resolved.length:null, seconds:completed.length?completed.reduce((s,a)=>s+a.complete,0)/completed.length:null, drop, repeat, hesitate, errors, auto, manual, feedback, sus: sus.length?sus.reduce((s,v)=>s+v,0)/sus.length:null, susCount:sus.length};
}
export function mockEvents() {
  const out=[];
  for(let i=0;i<50;i++){
    const attempt="mock-"+i, screens=i%5===0?["lend"]:["needs","location","reviewNeed"];
    out.push({kind:"start",screen:screens[0],attempt,value:0});
    const abandon=i<5;
    for(const screen of (abandon&&screens.length>1?screens.slice(0,2):screens)) out.push({kind:"view",screen,attempt,value:0});
    out.push({kind:abandon?"abandon":"complete",screen:abandon&&screens.length>1?"location":screens.at(-1),attempt,value:abandon?0:28+i});
    if(i<17) out.push({kind:"hesitate",screen:screens[0],attempt,value:1});
    if(i<9) out.push({kind:"repeat",screen:screens[0],attempt,value:1});
    if(i<12) out.push({kind:"error",screen:screens[0],attempt,value:1});
    if(i<4) out.push({kind:"autoContrast",screen:screens[0],attempt,value:1});
    if(i<6) out.push({kind:"manualContrast",screen:screens[0],attempt,value:1});
    if(i<20) out.push({kind:"feedback",screen:"feedback",attempt,value:i<16?1:i<19?0:-1});
    if(i<5) out.push({kind:"sus",screen:"feedback",attempt,value:[80,85,87.5,90,85][i]});
  }
  return out;
}
