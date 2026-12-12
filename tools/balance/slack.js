// How much timing slack does each winning route in the two-lane tests have?
// node tools/balance/slack.js [test file...]
// For every 'clear' case it replays the route on a fixed schedule (each step starts when it did in a normal run),
// then moves one step's start earlier or later and sees whether the stage still clears. The smallest window
// (early + late, in seconds) is the tightest moment of that route: under about 0.1 s is hard on a phone.
const path=require('path');
const sim=require('../../tests/lanesim.js');
const {World}=sim;
const DT=1/120, D=[0.01,0.02,0.03,0.05,0.07,0.1,0.15,0.2];
function inputsOf(c){ return {left:!!c.l,right:!!c.r,jump:!!c.j,press:false,lane:0}; }
// normal run, noting every frame's input and when each step starts
function base(def,script,opts={}){
  const w=new World(def,opts.spawn?{spawn:opts.spawn}:undefined);
  let si=0,st=0,T=0; const starts=[0], trace=[];
  while(T<(opts.maxT||40)){
    const c=script[Math.min(si,script.length-1)], inp=inputsOf(c);
    if(c.p&&st===0) inp.press=true;
    if(c.ln&&st===0) inp.lane=c.ln;
    if(c.fn) c.fn(w,inp,st);
    trace.push(Object.assign({},inp));
    w.step(DT,inp); w.events.length=0; st+=DT; T+=DT;
    if(w.P.dead) return null;
    if(w.cleared) return {starts,trace,T};
    const done=c.until?c.until(w):(st>=(c.t||0));
    if(done&&si<script.length-1){ si++; st=0; starts.push(trace.length); }
  }
  return null;
}
function replay(def,trace,opts={}){
  const w=new World(def,opts.spawn?{spawn:opts.spawn}:undefined);
  const idle={left:false,right:false,jump:false,press:false,lane:0};
  for(let f=0;f<trace.length+120*3;f++){
    w.step(DT,Object.assign({},trace[f]||idle)); w.events.length=0;
    if(w.P.dead) return {res:'dead'};
    if(w.cleared) return {res:'clear'};
  }
  return {res:'timeout'};
}
// move the start of step k by f frames (late > 0): the frames in between keep the other step's held keys
function shifted(b,k,f){
  const t=b.trace.map(o=>Object.assign({},o)), s=b.starts[k], ev=t[s];
  const hold=o=>({left:o.left,right:o.right,jump:o.jump,press:false,lane:0});
  if(f>0){
    const prev=hold(b.trace[s-1]), end=Math.min(b.starts[k+1]??t.length,s+f);
    if(s+f>=(b.starts[k+1]??t.length)) return null;
    for(let i=s;i<s+f;i++) t[i]=Object.assign({},prev);
    t[s+f]=Object.assign({},b.trace[s+f],{press:ev.press||b.trace[s+f].press,lane:ev.lane||b.trace[s+f].lane});
  }else{
    const g=-f; if(s-g<=b.starts[k-1]) return null;
    const nxt=hold(ev);
    for(let i=s-g;i<s;i++) t[i]=Object.assign({},nxt);
    t[s-g]=Object.assign({},t[s-g],{press:ev.press,lane:ev.lane});
    t[s]=Object.assign({},t[s],{press:false,lane:0});
  }
  return t;
}
// play the route again, the way a player who reacts would: every step still waits for its own moment,
// except step k, which starts f frames early or late (one slip). Steps after it react to what happens.
function slip(def,script,b,k,f,opts={}){
  const w=new World(def,opts.spawn?{spawn:opts.spawn}:undefined), at=b.starts[k]+f;
  if(at<=b.starts[k-1]) return null;
  let si=0,st=0,fr=0;
  while(fr<120*45){
    const c=script[Math.min(si,script.length-1)], inp=inputsOf(c);
    if(c.p&&st===0) inp.press=true;
    if(c.ln&&st===0) inp.lane=c.ln;
    if(c.fn) c.fn(w,inp,st);
    w.step(DT,inp); w.events.length=0; st+=DT; fr++;
    if(w.P.dead) return {res:'dead',cause:w.P.cause,by:w.killer,x:Math.round(w.P.x)};
    if(w.cleared) return {res:'clear'};
    if(si===k-1){ if(fr>=at){ si++; st=0; } continue; }
    const done=c.until?c.until(w):(st>=(c.t||0));
    if(done&&si<script.length-1){ si++; st=0; }
  }
  return {res:'timeout'};
}
function windowOf(def,b,k,opts,script){
  const side=sg=>{ let ok=0;
    for(const d of D){ const r=slip(def,script,b,k,Math.round(d/DT)*sg,opts); if(!r){ if(!ok) ok=D[D.length-1]; break; }
      if(r.res!=='clear') break; ok=d; }
    return ok; };
  return {early:side(-1),late:side(1)};
}
module.exports={base,replay,shifted,slip,DT,sim};
if(require.main===module){
const files=process.argv.slice(2).length?process.argv.slice(2):['lanes2','lanes3','lanes4','lanes5','lanes6','lanes7','lanes8','lanes9','lanes10','dawn','extra'].map(n=>'tests/'+n+'.test.js');
const rows=[];
for(const f of files){
  let stageName=path.basename(f,'.test.js');
  sim.check=(def,cases)=>{
    for(const [name,want,script,opts] of cases){
      if(want!=='clear') continue;
      const b=base(def,script,opts||{});
      if(!b){ rows.push({f:stageName,name,note:'not replayed'}); continue; }
      if(replay(def,b.trace,opts||{}).res!=='clear'){ rows.push({f:stageName,name,note:'replay differs'}); continue; }
      let worst=null;
      for(let k=1;k<b.starts.length;k++){
        const wdw=windowOf(def,b,k,opts||{},script), tot=wdw.early+wdw.late;
        if(process.env.ALL) console.error(`   ${stageName} | ${name} | step ${k} @${(b.starts[k]*DT).toFixed(2)}s ${JSON.stringify(script[k],(kk,v)=>typeof v==='function'?'fn':v)} -${wdw.early} +${wdw.late}`);
        if(!worst||tot<worst.tot) worst={k,tot,...wdw};
      }
      const st=script[worst.k], desc=['r','l','j','p'].filter(x=>st[x]).join('')+(st.ln?' ln'+st.ln:'')+(st.t?' t'+st.t:'')+(st.until?' until':'')+(st.fn?' fn':'');
      const prv=script[worst.k-1], pdesc=['r','l','j','p'].filter(x=>prv[x]).join('')+(prv.ln?' ln'+prv.ln:'')+(prv.t?' t'+prv.t:'')+(prv.until?' until':'')+(prv.fn?' fn':'');
      rows.push({f:stageName,name,...worst,t:+b.T.toFixed(1),at:(b.starts[worst.k]*DT).toFixed(2),desc:'['+pdesc+'] -> ['+desc+']'});
    }
    return 0;
  };
  const log=console.log; console.log=(...a)=>{ if(/^-- /.test(a[0])) stageName=path.basename(f,'.test.js')+' '+a[0].slice(3); };
  delete require.cache[require.resolve(path.resolve(f))];
  require(path.resolve(f));
  console.log=log;
}
rows.sort((a,b)=>(a.tot??9)-(b.tot??9));
for(const r of rows) console.log(r.note?`  -    ${r.f} | ${r.name} (${r.note})`:`${r.tot.toFixed(2)}  ${r.f} | ${r.name} | step ${r.k} @${r.at}s ${r.desc} (-${r.early} +${r.late})`);
}
