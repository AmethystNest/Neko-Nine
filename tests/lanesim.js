// Headless runner for the two-lane stages (preview, ?lanes).
// script steps: {r,l,j,p,ln,until|t}; ln changes lane once at the start of the step (+1 back, -1 front)
require('../js/engine.js');
require('../js/stages.js');
const {World,G}=globalThis.NEKO_ENGINE;
function run(def,script,opts={}){
  const w=new World(def,opts.spawn?{spawn:opts.spawn}:undefined);
  const inp={left:false,right:false,jump:false,press:false,lane:0};
  const dt=process.env.DT?1/+process.env.DT:1/120;
  let si=0,st=0,T=0;
  const LAG=+process.env.LAG||0, lagN=Math.round(LAG/dt), q=[];
  while(T<(opts.maxT||40)){
    const c=script[Math.min(si,script.length-1)];
    inp.left=!!c.l; inp.right=!!c.r; inp.jump=!!c.j; inp.press=false; inp.lane=0;
    if(c.p&&st===0) inp.press=true;
    if(c.ln&&st===0) inp.lane=c.ln;
    if(c.fn) c.fn(w,inp,st);
    // LAG=seconds: the inputs reach the world that much later (a player's reaction time), to see how much slack a route has
    if(LAG){ q.push(Object.assign({},inp)); w.step(dt,q.length>lagN?q.shift():{left:false,right:false,jump:false,press:false,lane:0}); }
    else w.step(dt,inp);
    w.events.length=0;
    st+=dt; T+=dt;
    if(w.P.dead) return {res:'dead',cause:w.P.cause,by:w.killer,x:+w.P.x.toFixed(1),lane:w.P.lane,step:si};
    if(w.cleared) return {res:'clear',t:+T.toFixed(2)};
    const done=c.until?c.until(w):(st>=(c.t||0));
    if(done&&si<script.length-1){ si++; st=0; }
  }
  return {res:'timeout',x:+w.P.x.toFixed(1),y:+w.P.y.toFixed(1),lane:w.P.lane,step:si};
}
const X=v=>w=>w.P.x>=v, XL=v=>w=>w.P.x<=v, GR=w=>w.P.ground;
const walk=u=>({r:1,until:u}), jumpR=t=>[{r:1,j:1,p:1,t},{r:1,until:GR}], wait=t=>({t});
function check(def,cases){
  let bad=0;
  for(const [name,want,script,opts] of cases){
    const r=run(def,script,opts), ok=r.res===want&&(!opts||opts.by===undefined||r.by===opts.by);
    if(!ok) bad++;
    console.log((ok?'ok   ':'FAIL ')+name+' -> '+JSON.stringify(r));
  }
  return bad;
}
module.exports={run,check,X,XL,GR,walk,jumpR,wait,World,G};
