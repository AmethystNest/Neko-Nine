// Neko Nine engine: physics, collision and trap logic.
// No DOM access here, so the same code runs in the browser and in the headless stage tests.
(function(root){
'use strict';

const G=420;          // floor top
const WH=560;         // world height
const VIEW_W=1000;    // visible world width

// Player physics: the approved Stage1-5 values.
const CFG={
  speed:255, airSpeed:230, accel:1260, airAccel:720, friction:1380, airFriction:300,
  gravity:1450, jump:740, maxFall:800, cutGravity:1.4,
  halfW:9, bodyH:46,
  hurtHalfW:6.5, hurtHead:13, hurtTop:40, hurtBottom:3,
  coyote:0.08, jumpBuffer:0.11, laneBuffer:0.12,
  glideFall:95,
  walkFPS:10
};
const HW=CFG.halfW, BH=CFG.bodyH;

const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const approach=(v,t,d)=>v<t?Math.min(v+d,t):v>t?Math.max(v-d,t):t;

function ovPlayer(P,s){
  return P.x-HW<s.x+s.w && P.x+HW>s.x && P.y-BH<s.y+s.h && P.y>s.y;
}
function hurtHit(P,h){
  // The head sticks out in front of the body, so the hurtbox reaches a bit further forward.
  const f=P.facing>=0?1:-1;
  const l=f>0?P.x-CFG.hurtHalfW:P.x-CFG.hurtHead, r=f>0?P.x+CFG.hurtHead:P.x+CFG.hurtHalfW, t=P.y-CFG.hurtTop, b=P.y-CFG.hurtBottom;
  if(h.r!==undefined){
    const cx=clamp(h.x,l,r), cy=clamp(h.y,t,b);
    const dx=h.x-cx, dy=h.y-cy;
    return dx*dx+dy*dy<h.r*h.r;
  }
  return l<h.x+h.w && r>h.x && t<h.y+h.h && b>h.y;
}

// ---------------------------------------------------------------------------
// World
// ---------------------------------------------------------------------------
class World{
  constructor(def,opts){
    this.def=def;
    this.opts=opts||{};
    this.events=[];
    this.reset();
  }
  reset(){
    const d=this.def;
    this.W=d.width||1000;
    this.H=WH;
    this.G=G;
    this.t=0;
    this.cleared=false;
    this.clearT=0;
    this.flags={};
    const sp=this.opts.spawn||d.spawn||{x:110,y:G};
    this.P={x:sp.x,y:sp.y,vx:0,vy:0,facing:1,ground:true,ref:null,
      dead:false,deadT:0,cause:'',frame:0,anim:0,land:0,
      jumpT:0,jumpX:sp.x,coyote:0,jbuf:0,lbuf:0,air:0,squash:0,
      doubleJumpUsed:false,invuln:0,lane:sp.lane||0,laneT:sp.lane||0};
    // 救済措置: 各ステージで2回目のゲームオーバー後のリトライから、そのステージをクリアするまで羽の力を借りる。
    this.wingMode=!!this.opts.wingMode;
    this.shieldUsed=false;
    this.statics=[];
    // two-lane stages (preview): floors is the front lane, floorsBack the back lane
    const lanes=!!d.lanes;
    for(const [list,lane] of [[d.floors,lanes?0:undefined],[lanes?d.floorsBack:null,1]]){
      for(const f of list||[]){
        const top=f[2]===undefined?G:f[2];
        const s={x:f[0],y:top,w:f[1]-f[0],h:WH+400-top,kind:'floor',style:f[3]||'floor'};
        if(lane!==undefined) s.lane=lane;
        this.statics.push(s);
      }
    }
    this.ents=d.ents?d.ents(F,this):[];
    this.ents.forEach((e,i)=>{ e.idx=i; e.init && e.init(this); for(const s of e.solids){ s.owner=e; if(lanes&&e.lane!==undefined&&s.lane===undefined) s.lane=e.lane; } });
    this.S=this.collect();
    this.SP=this.laneSet();
    for(const s of this.S){ s.px=s.x; s.py=s.y; s.dx=0; s.dy=0; }
    this.goal=d.goal?Object.assign({w:42,h:82},d.goal):null;
    // Settle the spawn onto the ground.
    this.probe();
  }
  // the solids the cat can touch: in a two-lane stage, only those in its lane (or in both)
  laneSet(){
    if(!this.def.lanes) return this.S;
    const L=this.P.lane;
    return this.S.filter(s=>s.lane===undefined||s.lane===L);
  }
  // two lanes: a thing with follow (seconds) changes to your lane that long after you change lanes.
  // laneT slides between the lanes for drawing; its solids and hazards move at once.
  laneFollow(dt){
    const P=this.P;
    for(const e of this.ents){
      if(e.follow===undefined||e.lane===undefined||e.st==='idle') continue;
      if(e.laneT===undefined) e.laneT=e.lane;
      if(!P.dead&&e.lane!==P.lane){
        e.fa=(e.fa||0)+dt;
        if(e.fa>=e.follow){ e.lane=P.lane; e.fa=0; for(const s of e.solids) s.lane=e.lane; this.se('slide'); }
      }else e.fa=0;
      e.laneT+=Math.sign(e.lane-e.laneT)*Math.min(Math.abs(e.lane-e.laneT),dt/0.25);
    }
  }
  // step to the other lane (d: +1 back, -1 front, 2 the other one); refused if something is in the way there
  switchLane(d,quiet){
    const P=this.P;
    const to=d===2?1-P.lane:clamp(P.lane+(d>0?1:-1),0,1);
    if(to===P.lane||P.dead) return false;
    const from=P.lane;
    P.lane=to; this.SP=this.laneSet();
    if(this.anyOverlap(null,0.5)){
      P.lane=from; this.SP=this.laneSet();
      // blocked: keep the wish for a moment (like the jump buffer) and try again each frame, so a tap a
      // little before the way clears still counts; only if it never clears does it bump
      if(!quiet){ P.lbuf=CFG.laneBuffer; P.lbufD=d; }
      return false;
    }
    P.lbuf=0;
    this.se(to>from?'laneback':'lanefront'); this.emit('lane',{x:P.x,y:P.y,from,to});
    if(P.ground && !this.probe()){ P.ground=false; P.ref=null; P.coyote=CFG.coyote; }
    return true;
  }
  emit(type,data){ this.events.push(Object.assign({type},data||{})); }
  se(name){ this.emit('se',this.seLane===undefined?{name}:{name,lane:this.seLane}); }
  shake(a){ this.emit('shake',{a}); }
  collect(){
    const out=this.statics.slice();
    for(const e of this.ents){
      if(!e.solids) continue;
      for(const s of e.solids){ s.owner=e; if(s.on!==false) out.push(s); }
    }
    return out;
  }
  kill(cause,killer){
    const P=this.P;
    if(P.dead||this.cleared||P.invuln>0) return;
    // test mode only: traps do nothing, but a fall still costs a life so you can't get stuck below the floor
    if(this.opts.god && cause!=='fall') return;
    if(this.wingMode && !this.shieldUsed){
      this.shieldUsed=true;
      P.invuln=0.9;
      P.vy=-380; P.vx=(P.facing>=0?-1:1)*220; P.ground=false; P.ref=null;
      this.se('checkpoint');
      this.emit('shield',{x:P.x,y:P.y,cause});
      return;
    }
    if(!killer && cause==='fall' && P.lastRef && P.lastRef.owner) killer=P.lastRef.owner;
    this.killer=killer&&killer.idx!==undefined?killer.idx:-1;
    P.dead=true; P.deadT=0; P.cause=cause||'trap';
    P.vx=0; P.vy=0; P.ground=false; P.ref=null;
    this.se('death');
    this.emit('death',{cause:P.cause,x:P.x,y:P.y,killer:this.killer});
  }
  probe(){
    const P=this.P;
    let best=null;
    for(const s of this.SP||this.S){
      if(s.hidden) continue;
      if(Math.abs(s.y-P.y)<=2 && P.x+HW>s.x && P.x-HW<s.x+s.w){
        if(!best || s.kin) best=s;
      }
    }
    if(best){ P.y=best.y; P.ground=true; P.ref=best; P.vy=0; return true; }
    return false;
  }
  anyOverlap(except,shrink){
    const P=this.P;
    const r={x:P.x-HW+shrink,y:P.y-BH+shrink,w:HW*2-shrink*2,h:BH-shrink*2};
    for(const s of this.SP||this.S){
      if(s===except||s.hidden) continue;
      if(r.x<s.x+s.w && r.x+r.w>s.x && r.y<s.y+s.h && r.y+r.h>s.y) return s;
    }
    return null;
  }

  step(dt,inp){
    const P=this.P;
    this.t+=dt;

    if(this.cleared){
      this.clearT+=dt;
      for(const e of this.ents) e.update && e.alwaysUpdate && e.update(this,dt);
      this.animate(dt,0);
      return;
    }

    // --- entities (traps) update; solids record their motion this frame ---
    for(const s of this.S){ s.px=s.x; s.py=s.y; }
    // any trap guarding the exit may lock the door this frame
    if(this.goal) this.goal.locked=false;
    // some things in the clock tower only move while you do
    this.flags.rate=this.timeRate();
    this.stime=(this.stime||0)+dt*this.flags.rate;
    // a sound made while a trap updates is tagged with that trap's lane (none when it fills both),
    // so the game can play the other lane's sounds a little quieter
    for(const e of this.ents){ if(!e.update) continue; this.seLane=(e.lane===undefined||e.both)?undefined:e.lane; e.update(this,e.superhot?dt*this.flags.rate:dt); }
    this.seLane=undefined;
    if(this.def.lanes) this.laneFollow(dt);
    this.S=this.collect();
    for(const s of this.S){
      if(s.px===undefined){ s.px=s.x; s.py=s.y; }
      s.dx=s.x-s.px; s.dy=s.y-s.py;
    }
    this.SP=this.laneSet();

    if(P.dead){
      P.deadT+=dt;
      return;
    }

    // --- carry: standing on a moving (kinematic) solid ---
    if(P.ground && P.ref && P.ref.kin && P.ref.on!==false && this.SP.includes(P.ref)){
      P.x+=P.ref.dx; P.y+=P.ref.dy;
    }

    // --- push: moving solids shove the cat; being squeezed is death ---
    for(const s of this.SP){
      if(!s.kin || s.hidden || (!s.dx && !s.dy)) continue;
      if(!ovPlayer(P,s)) continue;
      let vert=false;
      const ox=Math.min(P.x+HW,s.x+s.w)-Math.max(P.x-HW,s.x);
      if(s.dy<0 && P.y<=s.py+1.5+Math.abs(s.dx)){
        P.y=s.y; P.vy=Math.min(P.vy,0); if(!P.ground){ P.ground=true; } P.ref=s; P.vy=0;
      }else if(s.dy>0 && P.y-BH>=s.py+s.h-1.5-Math.abs(s.dx) && ox>8){
        P.y=s.y+s.h+BH; if(P.vy<0) P.vy=0; vert=true;
        if(P.ground && P.ref && !P.ref.kin){ /* pinned to floor: crush check below */ }
      }else if(s.dx>0 && (P.x-HW>=s.px+s.w-1.5 || s.dy>0)){
        P.x=s.x+s.w+HW; if(P.vx<0) P.vx=0;
      }else if(s.dx<0 && (P.x+HW<=s.px+1.5 || s.dy>0)){
        P.x=s.x-HW; if(P.vx>0) P.vx=0;
      }else if(s.dy>0){
        // Small sideways overlap with a descending press: slide out instead of dying.
        if(P.x<s.x+s.w/2) P.x=s.x-HW; else P.x=s.x+s.w+HW;
      }else{
        const l=(P.x+HW)-s.x, r=(s.x+s.w)-(P.x-HW);
        if(l<r) P.x-=l; else P.x+=r;
      }
      // A press coming down is lethal as soon as the cat is pinned, even by a sliver.
      const other=this.anyOverlap(s,vert?0.05:1.2);
      if(other){ this.kill('crush',s.owner); this.emit('squash',{}); this.shake(9); return; }
    }

    // --- input ---
    let dir=0;
    if(inp.left&&!inp.right) dir=-1;
    if(inp.right&&!inp.left) dir=1;
    // dizziness: left and right trade places
    if(this.flags.dizzy) dir=-dir;
    if(inp.press){ P.jbuf=CFG.jumpBuffer; }
    inp.press=false;
    if(inp.lane){ if(this.def.lanes) this.switchLane(inp.lane); inp.lane=0; }
    else if(P.lbuf>0&&!P.dead){
      P.lbuf-=dt;
      if(!this.switchLane(P.lbufD,true) && P.lbuf<=0){ P.lbuf=0; this.se('bonk'); this.emit('laneBlock',{x:P.x,y:P.y}); }
    }

    const turned=dir!==0 && dir!==P.facing;
    if(dir!==0){
      if(turned) P.anim=0;
      P.facing=dir;
      P.vx=approach(P.vx,dir*(P.ground?CFG.speed:CFG.airSpeed),(P.ground?CFG.accel:CFG.airAccel)*dt);
    }else{
      P.vx=approach(P.vx,0,(P.ground?CFG.friction:CFG.airFriction)*dt);
    }

    if(P.ground) P.doubleJumpUsed=false;
    const canDouble=this.wingMode && !P.ground && P.coyote<=0 && !P.doubleJumpUsed;
    if(P.jbuf>0 && (P.ground || P.coyote>0 || canDouble)){
      if(canDouble) P.doubleJumpUsed=true;
      P.vy=-(this.def.jump||CFG.jump); P.ground=false; P.ref=null; P.coyote=0; P.jbuf=0;
      P.jumpX=P.x; P.jumpT=0; P.land=0;
      this.se('jump');
      this.emit('jump',{x:P.x,y:P.y,double:canDouble});
    }
    P.jbuf=Math.max(0,P.jbuf-dt);
    P.coyote=Math.max(0,P.coyote-dt);
    P.invuln=Math.max(0,P.invuln-dt);

    if(!P.ground){
      if(P.vy>=0) P.boost=false;
      if(!inp.jump && !P.boost && P.vy<-180) P.vy+=CFG.gravity*CFG.cutGravity*dt;
      P.vy=Math.min(P.glide?CFG.glideFall:CFG.maxFall,P.vy+CFG.gravity*dt);
      P.jumpT+=dt; P.air+=dt;
    }else{
      P.air=0;
    }

    // --- external drift (wind, conveyors) ---
    let drift=0;
    for(const e of this.ents) if(e.drift) drift+=e.drift(this)||0;
    this.flags.drift=drift;

    // --- move X ---
    const ox=P.x;
    P.x+=(P.vx+drift)*dt;
    for(const s of this.SP){
      if(s.hidden || !ovPlayer(P,s)) continue;
      // Step up onto low ledges (springs, kerbs) instead of being stopped by them.
      if(P.ground && s.y>=P.y-16 && s.y<P.y){
        const oy0=P.y; P.y=s.y;
        if(!this.anyOverlap(null,0.5)){ P.ref=s; continue; }
        P.y=oy0;
      }
      if(P.x>=ox && ox+HW<=s.x+0.5+Math.max(0,-s.dx)){ P.x=s.x-HW; if(P.vx>0)P.vx=0; }
      else if(P.x<=ox && ox-HW>=s.x+s.w-0.5-Math.max(0,s.dx)){ P.x=s.x+s.w+HW; if(P.vx<0)P.vx=0; }
    }
    P.x=clamp(P.x,12,this.W-12);

    // --- move Y ---
    const oy=P.y;
    const wasGround=P.ground;
    P.y+=P.vy*dt;
    let landedOn=null;
    for(const s of this.SP){
      if(s.hidden){
        if(P.vy<0 && oy-BH>=s.y+s.h-0.5 && ovPlayer(P,s)){
          s.hidden=false; s.revealed=true;
          P.y=s.y+s.h+BH; P.vy=0;
          this.se('bonk'); this.emit('bonk',{x:P.x,y:s.y+s.h}); this.shake(3);
        }
        continue;
      }
      if(!ovPlayer(P,s)) continue;
      if(P.vy>=0 && oy<=s.y+0.02+Math.max(0,-s.dy)){
        P.y=s.y; P.vy=0; landedOn=s;
      }else if(P.vy<0 && oy-BH>=s.y+s.h-0.5-Math.max(0,s.dy)){
        P.y=s.y+s.h+BH; P.vy=0; this.emit('bonk',{x:P.x,y:s.y+s.h});
      }else{
        const l=(P.x+HW)-s.x, r=(s.x+s.w)-(P.x-HW);
        if(l<r) P.x-=l; else P.x+=r;
      }
    }
    if(landedOn){
      if(!wasGround){
        P.land=.08; this.se('land'); this.emit('land',{x:P.x,y:P.y,v:P.air});
      }
      P.ground=true; P.ref=landedOn;
    }else if(P.ground){
      if(!this.probe()){ P.ground=false; P.ref=null; P.coyote=CFG.coyote; }
    }

    // --- hazards ---
    for(const e of this.ents){
      if(!e.hazards) continue;
      const hs=e.hazards(this);
      if(!hs) continue;
      for(const h of hs){
        const hl=h.lane!==undefined?h.lane:e.lane;
        if(this.def.lanes && hl!==undefined && hl!==P.lane) continue;
        if(hurtHit(P,h)){ this.kill(e.cause||e.kind||'trap',e); if(e.onKill) e.onKill(this); return; }
      }
    }

    if(P.ground && P.ref) P.lastRef=P.ref;
    if(P.y>WH+30){ this.kill('fall'); return; }

    // --- goal ---
    if(this.goal && P.ground && !this.goal.locked && Math.abs(P.x-this.goal.x)<=12 && (this.goal.lane===undefined||this.goal.lane===P.lane)){
      P.x=this.goal.x; P.vx=0; P.frame=0; P.anim=0;
      this.cleared=true; this.clearT=0;
      this.se('goal');
      this.emit('clear',{});
    }

    this.animate(dt,dir);
  }

  // how fast time runs for things marked superhot: it follows how fast you walk, and stops when you do
  timeRate(){
    const P=this.P;
    if(P.dead) return 1;
    return clamp(Math.abs(P.vx)/CFG.speed,0,1);
  }
  animate(dt,dir){
    const P=this.P;
    P.land=Math.max(0,P.land-dt);
    P.laneT=approach(P.laneT,P.lane,dt/0.16);
    const turned=false;
    if(P.ground&&(dir!==0||Math.abs(P.vx)>8)&&P.land<=0){
      P.anim+=dt;
      const ft=1/CFG.walkFPS;
      while(P.anim>=ft){ P.anim-=ft; P.frame=(P.frame+1)%4; }
    }else{
      P.anim=0;
      if(P.ground&&Math.abs(P.vx)<=8) P.frame=0;
    }
  }
}

// ---------------------------------------------------------------------------
// Trap kinds. Each one owns its solids / hazards. Drawing is added in render.js.
// ---------------------------------------------------------------------------
class Ent{
  constructor(o){
    this.solids=[];
    this.st='idle';
    this.tm=0;
    Object.assign(this,o);
  }
  triggered(w){
    const P=w.P;
    if(P.dead) return false;
    if(this.armed && !this.armed(w,this)) return false;
    if(this.when) return this.when(w,this);
    if(this.tx!==undefined) return P.x>=this.tx;
    return false;
  }
}

// Static solid platform / obstacle.
class Block extends Ent{
  init(){ this.kind='block'; this.solids=[{x:this.x,y:this.y,w:this.w,h:this.h,style:this.style||'block'}]; }
}

// Floor section that opens. dir 'lr': hole spreads left->right. 'rl': right->left.
// trigger: 'stand' (default) or pass x (tx) or custom when().
class TrapFloor extends Ent{
  init(w){
    this.kind='trapdoor';
    this.y=this.y===undefined?G:this.y;
    this.open=0;
    this.dir=this.dir||'lr';
    this.delay=this.delay===undefined?0.1:this.delay;
    this.speed=this.speed||720;
    this.inset=this.inset===undefined?10:this.inset;
    this.s={x:this.x,y:this.y,w:this.w,h:WH+400-this.y,kind:'floor',style:this.style||'floor'};
    this.solids=[this.s];
  }
  update(w,dt){
    const P=w.P;
    if(this.st==='idle'){
      let go=false;
      if(this.when||this.tx!==undefined) go=this.triggered(w);
      else go=!P.dead && P.ground && P.ref===this.s && P.x>this.x+this.inset && P.x<this.x+this.w-this.inset && (!this.armed||this.armed(w,this));
      if(go){ this.st='wait'; this.tm=0; }
    }
    if(this.st==='wait'){
      this.tm+=dt;
      if(this.tm>=this.delay){ this.st='opening'; w.se(this.se||'trapdoor'); w.emit('trapfloor',{x:this.x,w:this.w,y:this.y,style:this.style}); }
    }
    if(this.st==='opening'){
      this.open=Math.min(this.w,this.open+this.speed*dt);
      if(this.open>=this.w) this.st='open';
    }
    const rem=this.w-this.open;
    if(rem<=0.5){ this.s.on=false; }
    else if(this.dir==='lr'){ this.s.x=this.x+this.open; this.s.w=rem; }
    else if(this.dir==='rl'){ this.s.x=this.x; this.s.w=rem; }
    else { // 'mid': splits from the centre (drawn as two leaves; collision uses the smaller of both sides)
      this.s.x=this.x; this.s.w=rem; this.s.on=this.open<4;
    }
  }
}

// Stage 1: a visible pit that slides to where you are about to land.
class ShiftPit extends Ent{
  init(){
    this.kind='pit';
    this.p0=this.px;
    this.target=this.px;
    this.done=false;
    this.speed=this.speed||760;
    this.L={x:this.x0,y:G,w:this.px-this.x0,h:WH+400-G,kind:'floor'};
    this.R={x:this.px+this.pw,y:G,w:this.x1-(this.px+this.pw),h:WH+400-G,kind:'floor'};
    this.solids=[this.L,this.R];
  }
  update(w,dt){
    const P=w.P;
    // two lanes: only the gap in the lane you jumped from moves (for that jump)
    if(P.ground) this.skip=false;
    let go=!this.done && !P.dead && !P.ground && P.vx>0 &&
       P.jumpX>=this.p0-this.look && P.jumpX<=this.p0+16 &&
       P.x>=this.p0+(this.trigIn||10);
    if(go && w.def.lanes && this.lane!==undefined){ if(this.skip) go=false; else if(this.lane!==P.lane){ this.skip=true; go=false; } }
    if(go){
      const g=CFG.gravity, vy=P.vy, dy=G-P.y;
      const t=(-vy+Math.sqrt(Math.max(0,vy*vy+2*g*dy)))/g;
      const land=P.x+P.vx*t;
      this.target=clamp(land-this.pw/2,this.p0+this.minShift,this.p0+this.maxShift);
      this.done=true;
      w.se('pitshift');
    }
    if(this.px!==this.target){
      this.px=this.px<this.target?Math.min(this.target,this.px+this.speed*dt):Math.max(this.target,this.px-this.speed*dt);
    }
    this.L.w=this.px-this.x0;
    this.R.x=this.px+this.pw; this.R.w=this.x1-this.R.x;
  }
}

// Floor slab that drops away (optionally cracks first).
class DropFloor extends Ent{
  init(){
    this.kind='dropfloor';
    this.y0=this.y===undefined?G:this.y;
    this.y=this.y0;
    this.vy=0;
    this.delay=this.delay===undefined?0.14:this.delay;
    this.thick=this.thick||(this.y0===G?WH+400-G:22);
    this.s={x:this.x,y:this.y0,w:this.w,h:this.thick,kind:'floor',style:this.style||'floor'};
    this.solids=[this.s];
    this.inset=this.inset===undefined?10:this.inset;
  }
  update(w,dt){
    const P=w.P;
    if(this.st==='idle'){
      const go=(this.when||this.tx!==undefined)?this.triggered(w):
        (!P.dead && P.ground && P.ref===this.s && P.x>this.x+this.inset && P.x<this.x+this.w-this.inset);
      if(go){ this.st='wait'; this.tm=0; if(this.crack) w.se(this.crackSE||'crack'); }
    }
    if(this.st==='wait'){
      this.tm+=dt;
      if(this.tm>=this.delay){
        this.st='fall';
        this.s.kin=true;
        this.s.h=22;
        w.se(this.se||'dropfloor');
        w.emit('crumble',{x:this.x,w:this.w,y:this.y0,style:this.style});
        w.shake(this.crack?4:2);
      }
    }
    if(this.st==='fall'){
      if(this.gravity){ this.vy=Math.min(900,this.vy+this.gravity*dt); }
      else this.vy=this.speed||520;
      this.y+=this.vy*dt;
      this.s.y=this.y;
      if(this.y>WH+60){ this.st='gone'; this.s.on=false; }
    }
  }
}

// Ceiling press. cycles: number of drops (Infinity = periodic).
class Crusher extends Ent{
  init(){
    this.kind='crusher';
    this.ceil=this.ceil===undefined?90:this.ceil;
    this.floor=this.floor===undefined?G:this.floor;
    this.restY=this.ceil-this.h;
    this.y=this.restY;
    this.fallSpeed=this.fallSpeed||920;
    this.riseSpeed=this.riseSpeed||430;
    this.hold=this.hold===undefined?0.55:this.hold;
    this.delay=this.delay===undefined?0.22:this.delay;
    this.cycles=this.cycles||1;
    this.count=0;
    this.s={x:this.x,y:this.y,w:this.w,h:this.h,kin:true,kind:'crusher',on:false};
    this.solids=[this.s];
    if(this.period){ this.st='cycle'; this.tm=-(this.phase||0); }
  }
  update(w,dt){
    if(this.st==='idle'){ if(this.triggered(w)){ this.st='wait'; this.tm=0; } }
    else if(this.st==='cycle'){
      this.tm+=dt;
      if(this.tm>=0){ this.st='fall'; }
    }
    if(this.st==='wait'){ this.tm+=dt; if(this.tm>=this.delay){ this.st='fall'; if(this.warnSE) w.se(this.warnSE); } }
    else if(this.st==='fall'){
      this.y=Math.min(this.floor-this.h,this.y+this.fallSpeed*dt);
      if(this.y>=this.floor-this.h){ this.st='hold'; this.tm=0; w.se(this.se||'crusher'); w.shake(this.big?10:6); w.emit('impact',{x:this.x+this.w/2,y:this.floor,w:this.w}); }
    }else if(this.st==='hold'){
      this.tm+=dt; if(this.tm>=this.hold) this.st='rise';
    }else if(this.st==='rise'){
      this.y=Math.max(this.restY,this.y-this.riseSpeed*dt);
      if(this.y<=this.restY){
        this.count++;
        if(this.period){ this.st='cycle'; this.tm=-(this.period-(this.fallDur()+this.hold+this.riseDur())); }
        else this.st=this.count<this.cycles?'idle':'done';
      }
    }
    this.s.y=this.y;
    this.s.on=this.y+this.h>this.ceil+0.5;
    // a press guarding the exit keeps the door shut until it has come down
    if(this.lockGoal && w.goal && (this.st==='wait'||this.st==='fall')) w.goal.locked=true;
  }
  fallDur(){ return (this.floor-this.h-this.restY)/this.fallSpeed; }
  riseDur(){ return (this.floor-this.h-this.restY)/this.riseSpeed; }
}

// Object that falls from above. solid: becomes a platform after landing; else shatters.
class FallBlock extends Ent{
  init(){
    this.kind='fallblock';
    this.y=this.y0;
    this.vy=0;
    this.delay=this.delay===undefined?0.18:this.delay;
    this.landY=this.landY===undefined?G:this.landY;
    if(this.solid){
      this.s={x:this.x,y:this.y,w:this.w,h:this.h,kin:true,kind:'block',on:!this.hidden};
      this.solids=[this.s];
    }
  }
  update(w,dt){
    if(this.st==='idle'){ if(this.triggered(w)){ this.st='wait'; this.tm=0; if(this.warnSE) w.se(this.warnSE); } }
    if(this.st==='wait'){ this.tm+=dt; if(this.tm>=this.delay){ this.st='fall'; if(this.s) this.s.on=true; } }
    else if(this.st==='fall'){
      if(this.speed) this.vy=this.speed; else this.vy=Math.min(1400,this.vy+(this.gravity||2600)*dt);
      this.y+=this.vy*dt;
      if(this.y+this.h>=this.landY){
        this.y=this.landY-this.h;
        this.st='landed';
        w.se(this.landSE||'blockfall');
        w.shake(this.solid?7:3);
        w.emit('impact',{x:this.x+this.w/2,y:this.landY,w:this.w,style:this.style});
        if(!this.solid) this.st='broken';
      }
    }
    if(this.s) this.s.y=this.y;
  }
  hazards(){
    if(this.st==='fall' && !this.solid) return [{x:this.x,y:this.y,w:this.w,h:this.h}];
    return null;
  }
}

// Spikes rising out of the floor (or down from a ceiling).
class Spikes extends Ent{
  init(){
    this.kind='spike';
    this.h=this.always?this.maxH:0;
    this.y=this.y===undefined?G:this.y;
    this.dirn=this.dirn||'up';
    this.delay=this.delay===undefined?0.12:this.delay;
    this.riseSpeed=this.riseSpeed||300;
    this.fallSpeed=this.fallSpeed||220;
    if(this.always) this.st='active';
  }
  update(w,dt){
    if(this.st==='idle'){ if(this.triggered(w)){ this.st='wait'; this.tm=0; } }
    if(this.st==='wait'){ this.tm+=dt; if(this.tm>=this.delay){ this.st='rise'; w.se(this.se||'spike'); w.shake(2); } }
    else if(this.st==='rise'){
      this.h=Math.min(this.maxH,this.h+this.riseSpeed*dt);
      if(this.h>=this.maxH){ this.st=this.permanent?'active':'hold'; this.tm=0; }
    }else if(this.st==='hold'){
      this.tm+=dt; if(this.tm>=(this.hold===undefined?0.48:this.hold)) this.st='lower';
    }else if(this.st==='lower'){
      this.h=Math.max(0,this.h-this.fallSpeed*dt); if(this.h<=0){ this.st=this.repeat?(this.offT?'rest':'idle'):'done'; this.tm=0; }
    }else if(this.st==='rest'){
      // a steady rhythm: off for offT, then it waits for its trigger again
      this.tm+=dt; if(this.tm>=this.offT) this.st='idle';
    }
  }
  hazards(){
    if(this.h<8) return null;
    const inset=this.w>30?4:2;
    if(this.dirn==='up') return [{x:this.x+inset,y:this.y-this.h+6,w:this.w-inset*2,h:this.h-6}];
    return [{x:this.x+inset,y:this.y,w:this.w-inset*2,h:this.h-6}];
  }
}

// Projectile crossing the screen horizontally (arrow, sliding block, crow...).
class Shot extends Ent{
  init(w){
    this.kind='shot';
    this.from=this.from||'left';
    this.delay=this.delay===undefined?0.12:this.delay;
    this.x=this.from==='left'?(this.x0===undefined?-80:this.x0):(this.x0===undefined?w.W+80:this.x0);
    this.vyAmp=this.vyAmp||0;
  }
  update(w,dt){
    if(this.st==='idle'){ if(this.triggered(w)){ this.st='wait'; this.tm=0; if(this.warnSE) w.se(this.warnSE); } }
    if(this.st==='wait'){ this.tm+=dt; if(this.tm>=this.delay){ this.st='fly'; this.ft=0; w.se(this.se||'arrow'); } }
    else if(this.st==='fly'){
      this.ft+=dt;
      this.x+=(this.from==='left'?1:-1)*this.speed*dt;
      if(this.x<-300||this.x>w.W+300) this.st='done';
    }
    // a shot guarding the exit keeps the door shut until it has passed the cat
    if(this.lockGoal && w.goal){
      const ahead=this.from==='left'?this.x-this.w/2<w.P.x+CFG.hurtHead:this.x+this.w/2>w.P.x-CFG.hurtHead;
      if(this.st==='wait'||(this.st==='fly'&&ahead)) w.goal.locked=true;
    }
  }
  cy(){ return this.y+(this.dive?Math.max(0,this.dive*Math.sin(Math.min(Math.PI,this.ft*this.diveRate))):0); }
  hazards(){
    if(this.st!=='fly') return null;
    const y=this.cy();
    return [{x:this.x-this.w/2,y:y-this.h/2,w:this.w,h:this.h}];
  }
}

// Vertical laser fence with charge-up.
class Laser extends Ent{
  init(){
    this.kind='laser';
    this.on=false;
    this.warm=this.warm===undefined?0.28:this.warm;
    this.onT=this.onT||0.72;
    this.offT=this.offT||0.62;
    this.width=this.width||10;
    if(this.always){ this.st='cycle'; this.tm=this.phase||0; }
  }
  update(w,dt){
    if(this.st==='idle'){ if(this.triggered(w)){ this.st='warm'; this.tm=0; w.se('lasercharge'); } }
    else if(this.st==='warm'){ this.tm+=dt; if(this.tm>=this.warm){ this.st='cycle'; this.tm=0; } }
    else if(this.st==='cycle'){
      this.tm+=dt;
      const was=this.on;
      let ph, on=this.onT, off=this.offT;
      if(this.seq){
        // a rhythm that changes: [[on,off],...], the last pair repeats
        this.ci=this.ci||0; this.ct=(this.ct||0)+dt;
        for(;;){ const c=this.seq[Math.min(this.ci,this.seq.length-1)]; if(this.ct<c[0]+c[1]) { on=c[0]; off=c[1]; break; } this.ct-=c[0]+c[1]; this.ci++; }
        ph=this.ct;
      } else ph=this.tm%(on+off);
      this.on=ph<on;
      this.charging=!this.on && ph>on+off-0.25;
      if(this.on&&!was && this.near(w)) w.se('laser');
    }
  }
  near(w){ return Math.abs(w.P.x-this.x)<420; }
  hazards(){
    if(!this.on) return null;
    return [{x:this.x-this.width/2,y:this.y0,w:this.width,h:this.y1-this.y0}];
  }
}

// Floor plate that lifts the cat into the ceiling.
class Lift extends Ent{
  init(){
    this.kind='lift';
    this.y=G;
    this.delay=this.delay||0;
    this.s={x:this.x,y:G,w:this.w,h:14,kin:true,kind:'lift'};
    this.solids=[this.s];
  }
  update(w,dt){
    const P=w.P;
    if(this.st==='idle'){
      if(!P.dead && P.ground && P.x+HW>this.x+2 && P.x-HW<this.x+this.w-2 && Math.abs(P.y-G)<2){ this.st='wait'; this.tm=0; w.se('hydraulic'); }
    }
    if(this.st==='wait'){ this.tm+=dt; if(this.tm>=this.delay) this.st='rise'; }
    else if(this.st==='rise'){
      this.y=Math.max(G-this.rise,this.y-this.speed*dt);
      if(this.y<=G-this.rise) this.st='up';
    }
    this.s.y=this.y;
  }
}

// Electric column erupting from the floor.
class Arc extends Ent{
  init(){ this.kind='electric'; this.h=0; this.delay=this.delay===undefined?0.32:this.delay; }
  update(w,dt){
    if(this.st==='idle'){ if(this.triggered(w)){ this.st='wait'; this.tm=0; } }
    if(this.st==='wait'){ this.tm+=dt; if(this.tm>=this.delay){ this.st='rise'; w.se('electric'); w.shake(3); } }
    else if(this.st==='rise'){ this.h=Math.min(this.maxH,this.h+this.riseSpeed*dt); if(this.h>=this.maxH){ this.st='active'; this.tm=0; } }
    else if(this.st==='active'){ this.tm+=dt; if(this.tm>=this.hold){ this.st='done'; this.h=0; } }
  }
  hazards(){ return this.h>8?[{x:this.x-this.w/2,y:G-this.h,w:this.w,h:this.h}]:null; }
}

// Heavy gate dropping from the ceiling; reopens partially.
class Shutter extends Ent{
  init(){
    this.kind='shutter';
    this.top=this.top===undefined?90:this.top;
    this.gh=G-this.top;
    this.bottom=this.top;
    this.s={x:this.x,y:this.top-this.gh,w:this.w,h:this.gh,kin:true,kind:'shutter',on:false};
    this.solids=[this.s];
  }
  update(w,dt){
    if(this.st==='idle'){ if(this.triggered(w)){ this.st='wait'; this.tm=0; } }
    if(this.st==='wait'){ this.tm+=dt; if(this.tm>=this.delay){ this.st='drop'; w.se('shutter'); } }
    else if(this.st==='drop'){
      this.bottom=Math.min(G,this.bottom+this.dropSpeed*dt);
      if(this.bottom>=G){ this.st='closed'; this.tm=0; w.se('crusher'); w.shake(6); w.emit('impact',{x:this.x+this.w/2,y:G,w:this.w}); }
    }else if(this.st==='closed'){ this.tm+=dt; if(this.tm>=this.holdClosed){ this.st='open'; w.se('shutter'); } }
    else if(this.st==='open'){ this.bottom=Math.max(G-this.gap,this.bottom-this.riseSpeed*dt); if(this.bottom<=G-this.gap) this.st='done'; }
    this.s.on=this.bottom>this.top+1;
    this.s.y=this.bottom-this.gh;
  }
}

// Wall that rises from the floor and charges at the cat.
class ChaseWall extends Ent{
  init(){
    this.kind='wall';
    this.x=this.startX; this.rise=0;
    this.s={x:this.x,y:G,w:this.w,h:this.h+60,kin:true,kind:'wall',on:false};
    this.solids=[this.s];
  }
  update(w,dt){
    if(this.st==='idle'){ if(this.triggered(w)){ this.st='rise'; w.se('wallmove'); w.shake(3); } }
    else if(this.st==='rise'){ this.rise=Math.min(this.h,this.rise+this.riseSpeed*dt); if(this.rise>=this.h) this.st='move'; }
    else if(this.st==='move'){
      this.x=Math.max(this.minX,this.x-this.speed*dt);
      if(this.x<=this.minX){ this.st='stop'; w.se('crusher'); w.shake(5); w.flags[this.flag||'wallDone']=true; }
    }
    this.s.on=this.rise>0;
    this.s.x=this.x; this.s.y=G-this.rise;
  }
}

// Lightning strike aimed at the cat.
class Lightning extends Ent{
  init(){ this.kind='lightning'; this.tx0=0; this.shots=0; this.strikeT=-1; }
  update(w,dt){
    const P=w.P;
    if(this.st==='idle'){ if(this.triggered(w)){ this.st='aim'; this.tm=-(this.phase||0); if(!this.period){ w.emit('flash',{a:.35}); w.se('warn'); } } }
    else if(this.st==='aim'){
      this.tm+=dt;
      if(this.targets){ this.target=this.targets[Math.min(this.shots,this.targets.length-1)]; } // fixed spots
      else if(this.tm<this.lock){ this.target=P.x+(this.predict?(P.vx+(this.withDrift?(w.flags.drift||0):0))*(this.strike-this.tm):0); }
      if(this.tm>=this.strike){ this.st='strike'; this.tm=0; w.se('thunder'); w.emit('flash',{a:.9}); w.shake(8); w.emit('impact',{x:this.target,y:G,w:30,style:'spark'}); }
    }else if(this.st==='strike'){
      this.tm+=dt;
      if(this.tm>=Math.max(0.2,(this.hold||0.14)+0.06)){
        this.shots++;
        if(this.period){ this.st='rest'; this.tm=0; }
        else if(this.shots<(this.count||1)){ this.st='aim'; this.tm=this.lock-(this.interval||0.6); }
        else this.st='done';
      }
    }else if(this.st==='rest'){
      // a steady rhythm on a fixed spot: warn, strike, rest, again
      this.tm+=dt; if(this.tm>=this.period-this.strike-Math.max(0.2,(this.hold||0.14)+0.06)){ this.st='aim'; this.tm=0; if(Math.abs(P.x-this.target)<600) w.se('warn'); }
    }
  }
  hazards(){
    if(this.st==='strike' && this.tm<(this.hold||0.14)) return [{x:this.target-this.width/2,y:0,w:this.width,h:G}];
    return null;
  }
}

// Wind gusts that push the cat.
class Wind extends Ent{
  init(){ this.kind='wind'; this.active=false; this.tm=this.phase||0; this.alwaysUpdate=true; }
  update(w,dt){
    this.tm+=dt;
    const ph=this.tm%(this.onT+this.offT);
    const was=this.active;
    this.active=ph<this.onT;
    this.level=this.active?Math.min(1,ph/0.15):Math.max(0,1-(ph-this.onT)/0.25);
    if(this.active&&!was){ w.emit('gust',{}); if(this.follow&&w.def.lanes) this.lane=w.P.lane; }
    // two lanes: a gust blows down one lane, and the rain only leans in it
    const here=!w.def.lanes||this.lane===undefined||this.lane===w.P.lane;
    w.flags.wind=here?this.level*Math.sign(this.v):0;
  }
  // is the wind blowing where the cat is (its lane, in the two-lane stages)
  blowing(w){ return this.active&&(!w.def.lanes||this.lane===undefined||this.lane===w.P.lane); }
  drift(w){
    const P=w.P;
    if(w.def.lanes && this.lane!==undefined && this.lane!==P.lane) return 0;
    if(P.x<this.x0||P.x>this.x1) return 0;
    return this.v*this.level*(P.ground?0.35:1);
  }
}

// Moving walkway. Optionally reverses when the cat reaches rx.
class Conveyor extends Ent{
  init(){ this.kind='conveyor'; this.cur=this.v; this.off=0; this.alwaysUpdate=true; }
  update(w,dt){
    const mine=!w.def.lanes||this.lane===undefined||this.lane===w.P.lane;
    if(this.rx!==undefined && !this.reversed && !w.P.dead && w.P.x>=this.rx && w.P.ground && mine){ this.reversed=true; w.se('gearshift'); w.shake(2); }
    // two walkways side by side: this one turns round with the other
    if(this.pair && !this.reversed && this.pair.reversed) this.reversed=true;
    const tgt=this.reversed?this.rv:this.v;
    this.cur=approach(this.cur,tgt,900*dt);
    this.off+=this.cur*dt;
  }
  drift(w){
    const P=w.P;
    if(w.def.lanes && this.lane!==undefined && this.lane!==P.lane) return 0;
    if(P.vy<0 || Math.abs(P.y-(this.y===undefined?G:this.y))>6) return 0;
    if(P.x+HW+3<=this.x||P.x-HW-3>=this.x+this.w) return 0;
    return this.cur;
  }
}

// Invisible block, solid only when hit from below (then revealed).
class Bonk extends Ent{
  init(){ this.kind='bonk'; this.s={x:this.x,y:this.y,w:this.w,h:this.h,hidden:true,kind:'bonk',style:this.style||'brick'}; this.solids=[this.s]; }
}

// Spring pad.
class Spring extends Ent{
  init(){ this.kind='spring'; this.s={x:this.x,y:G-14,w:this.w,h:14+400,kind:'spring'}; this.solids=[this.s]; this.squash=0; }
  update(w,dt){
    const P=w.P;
    this.squash=Math.max(0,this.squash-dt*4);
    if(!P.dead && P.ground && P.ref===this.s){
      P.vy=-this.power; P.boost=true; P.ground=false; P.ref=null; P.jumpX=P.x; P.jumpT=0;
      this.squash=1; w.se('jump'); w.se('spring'); this.used=true;
    }
  }
}

// Swinging blade.
class Pendulum extends Ent{
  init(){ this.kind='pendulum'; this.alwaysUpdate=true; this.ang=0; this.tm=this.phase||0; }
  update(w,dt){
    this.tm+=dt;
    const prev=this.ang;
    this.ang=this.amp*Math.sin(this.tm*Math.PI*2/this.period);
    if(Math.sign(prev)!==Math.sign(this.ang) && Math.abs(w.P.x-this.px)<300) w.emit('whoosh',{});
  }
  bx(){ return this.px+Math.sin(this.ang)*this.len; }
  by(){ return this.py+Math.cos(this.ang)*this.len; }
  hazards(){ return [{x:this.bx(),y:this.by(),r:this.r}]; }
}

// Railway crossing: trains pass through the zone (perpendicular to the screen).
class Crossing extends Ent{
  init(){ this.kind='train'; this.trainIdx=-1; this.active=false; this.pass=0; this.gk=0; this.alwaysUpdate=true; this.bellsDyn=[]; }
  update(w,dt){
    this.gk+=((this.bellOn&&this.st!=='done'?1:0)-this.gk)*Math.min(1,dt*5);
    if(this.st==='idle'){ if(this.triggered(w)){ this.st='bell'; this.tm=0; w.se('crossing'); } }
    if(this.st!=='idle' && this.st!=='done'){
      this.tm+=dt;
      this.active=false;
      this.trainIdx=-1;
      const P=w.P, onTracks=!P.dead && P.x>=this.x0 && P.x<=this.x1;
      let waiting=false;
      for(let i=0;i<this.trains.length;i++){
        const tr=this.trains[i];
        // a train with 'enter' waits for the cat to step onto the tracks (after 'enter' seconds);
        // the bell rings again the moment it does
        if(tr.enter!==undefined && tr.at===undefined){
          if(onTracks && this.tm>=tr.enter){ tr.at=this.tm+(tr.delay||0); this.bellsDyn.push([this.tm,tr.at+tr.dur+0.3]); w.se('crossing'); }
          else { waiting=true; continue; }
        }
        if(this.tm>=tr.at && this.tm<tr.at+tr.dur){ this.active=true; this.trainIdx=i; this.pass=(this.tm-tr.at)/tr.dur; if(!tr.fired){ tr.fired=true; w.se('train'); w.shake(6);} }
      }
      const bells=(this.bells||[[0,this.gateUp]]).concat(this.bellsDyn);
      this.bellOn=bells.some(b=>this.tm>=b[0]&&this.tm<b[1]);
      if(Math.floor(this.tm*2.6)!==this.ring && this.bellOn && Math.abs(w.P.x-(this.x0+this.x1)/2)<500){ this.ring=Math.floor(this.tm*2.6); w.se('crossing'); }
      const end=Math.max(...bells.map(b=>b[1]),...this.trains.filter(t=>t.at!==undefined).map(t=>t.at+t.dur));
      if(!waiting && this.tm>=end && !this.active) this.st='done';
    }
  }
  hazards(){
    if(!this.active) return null;
    return [{x:this.x0,y:G-150,w:this.x1-this.x0,h:150}];
  }
}

// Darkness chasing from the left.
class DarkChase extends Ent{
  init(){ this.kind='dark'; this.x=this.startX; this.v=this.speed; this.alwaysUpdate=false; this.right=this.side==='right'; }
  update(w,dt){
    if(this.st==='idle'){ if(this.triggered(w)){ this.st='chase'; w.se('darkrise'); w.shake(3); } }
    if(this.st==='chase'){
      // close behind you, you can hear it
      const gap=this.right?this.x-w.P.x:w.P.x-this.x;
      this.pt=(this.pt||0)+dt;
      if(!w.P.dead && gap<260 && this.pt>1.1 && !(this.right&&this.x<=this.minX)){ this.pt=0; w.se('darkpulse'); }
    }
    if(this.st==='chase' && this.right){
      // darkness closing in from the far side; it stops at minX
      this.x=Math.max(this.minX,this.x-this.speed*dt);
    }
    else if(this.st==='chase'){
      this.v=Math.min(this.maxSpeed,this.v+this.accel*dt);
      if(this.boostX!==undefined && w.P.x>=this.boostX) this.v=Math.max(this.v,this.boostSpeed);
      // never fall absurdly far behind
      this.x=Math.max(this.x+this.v*dt,w.P.x-this.leash);
    }
  }
  hazards(){ if(this.st!=='chase') return null; return this.right?[{x:this.x,y:-100,w:2000,h:800}]:[{x:this.x-2000,y:-100,w:2000,h:800}]; }
}

// Sinusoidal moving platform.
class Mover extends Ent{
  init(){
    this.kind='mover';
    this.bx=this.x; this.by=this.y; this.tm=this.phase||0;
    this.s={x:this.x,y:this.y,w:this.w,h:this.h||16,kin:true,kind:'mover',style:this.style||'plank'};
    this.solids=[this.s];
    this.alwaysUpdate=true;
  }
  update(w,dt){
    this.tm+=dt;
    const k=(1-Math.cos(this.tm*Math.PI*2/this.period))/2;
    if(this.ax==='y') this.s.y=this.by+this.range*k; else this.s.x=this.bx+this.range*k;
  }
}

// Static hazard spikes (always visible).
class SpikeRow extends Ent{
  init(){ this.kind='spike'; }
  hazards(){
    if(this.dirn==='down') return [{x:this.x+3,y:this.y,w:this.w-6,h:this.h-6}];
    return [{x:this.x+3,y:this.y-this.h+6,w:this.w-6,h:this.h-6}];
  }
}

// Decorative object (drawn only).
class Deco extends Ent{ init(){ this.kind='deco'; } }

// Goal-looking door that is actually a trigger.
class FakeDoor extends Ent{ init(){ this.kind='fakedoor'; } }

// A lamp / light source (for dark stages) - decoration with a light radius.
class Light extends Ent{ init(){ this.kind='light'; } }


// ---------------------------------------------------------------------------
// Second-lap kinds
// ---------------------------------------------------------------------------
// Alarm clock hopping along the floor toward the cat. It answers a jump with a
// jump of its own, so leaping over it is the one thing that never works.
class AlarmClock extends Ent{
  init(w){
    this.kind='clock';
    this.dir=this.from==='left'?1:-1;
    this.x=this.x0!==undefined?this.x0:(this.dir<0?w.W+40:-40);
    this.y=this.drop?-40:G; this.ph=0; this.H=this.hopH||110; this.T=this.hopT||0.8; this.big=false;
  }
  update(w,dt){
    const P=w.P;
    if(this.st==='idle'){ if(this.triggered(w)){ this.st=this.drop?'drop':'run'; this.tm=0; w.se('alarm'); } return; }
    if(this.st==='drop'){ this.y=Math.min(G,this.y+900*dt); if(this.y>=G){ this.st='run'; w.se('clockhop'); w.shake(2); } return; }
    if(this.st!=='run') return;
    this.tm+=dt; this.ring=(this.tm*14|0)%2;
    // the cat takes off nearby: the clock takes off with it
    if(!this.big && !P.dead && !P.ground && P.jumpT<0.06 && P.vy<-400 && Math.abs(P.x-this.x)<240){ this.big=true; this.ph=0; w.se('alarm'); }
    const H=this.big?190:this.H, T=this.big?1.0:this.T;
    this.ph+=dt;
    if(this.ph>=T){ this.ph-=T; if(this.big){ this.big=false; this.ph=0; } w.se('clockhop'); }
    this.y=G-H*Math.abs(Math.sin(Math.PI*this.ph/T));
    this.x+=this.dir*this.speed*dt;
    if(this.x<-120||this.x>w.W+120) this.st='done';
  }
  hazards(){ return this.st==='run'||this.st==='drop'?[{x:this.x,y:this.y-15,r:13}]:null; }
}

// Notification banners: little platforms that pop in one after another over a gap
// and vanish when their time is up. The fake one gives way the moment you land.
class Banners extends Ent{
  init(){
    this.kind='banners'; this.clock=-1;
    this.items=this.items.map(b=>Object.assign({w:92,h:14,life:3,fake:false},b));
    this.solids=this.items.map(b=>{ const s={x:b.x,y:b.y,w:b.w,h:b.h,kin:true,kind:'banner',on:false}; if(b.lane!==undefined) s.lane=b.lane; return s; });
    // two lanes: an item with rel 'yours' / 'other' takes your lane (or the other one) when it shows up
    this.split=this.items.some(b=>b.lane!==undefined||b.rel||b.opp!==undefined);
  }
  update(w,dt){
    if(this.clock<0){ if(this.triggered(w)){ this.clock=0; } else return; }
    this.clock+=dt;
    const P=w.P;
    this.items.forEach((b,i)=>{
      const s=this.solids[i];
      if(b.gone){ s.on=false; return; }
      // when it shows up: at a set time, the moment you land on another banner (onLand),
      // or once you've stood still on one for a while (afterStill:[k,seconds])
      if(b.shownAt===undefined){
        if(b.at!==undefined && this.clock>=b.at) b.shownAt=b.at;
        const on=k=>!P.dead&&P.ground&&P.ref===this.solids[k];
        if(b.onLand!==undefined && on(b.onLand)) b.shownAt=this.clock;
        if(b.afterStill){ const [k,t]=b.afterStill; b.st=on(k)&&Math.abs(P.vx)<20?(b.st||0)+dt:0; if(b.st>=t) b.shownAt=this.clock; }
      }
      if(b.shownAt===undefined){ s.on=false; return; }
      const age=this.clock-b.shownAt;
      if(!b.shown){ b.shown=true; w.se('notify'); if(w.def.lanes&&(b.rel||b.opp!==undefined)){ s.lane=b.opp!==undefined?1-(this.items[b.opp].lane||0):b.rel==='yours'?P.lane:1-P.lane; b.lane=s.lane; } }
      if(b.fake && P.ground && P.ref===s && !b.trip){ b.trip=this.clock; w.se('swipe'); }
      if(b.trip!==undefined) b.fall=(b.fall||0)+dt; // read: it drops the instant you land
      if(!b.fake && age>=b.life){ b.gone=true; s.on=false; return; }
      if(b.fall!==undefined){
        // it drops out from under you: no longer something to stand on, just a thing falling
        b.vy=(b.vy||0)+2200*dt; s.y+=b.vy*dt; s.on=false; b.falling=true;
        if(s.y>600){ b.gone=true; } return; }
      else { s.y=b.y-Math.max(0,1-age/0.14)*26; if(b.vx) s.x=b.x+b.vx*age; }
      s.on=true;
    });
  }
  // how far a banner is into its last blinking moments (0..1), for drawing
  blink(i){ const b=this.items[i], age=this.clock-(b.shownAt||0); return b.fake||b.shownAt===undefined?0:Math.max(0,(age-(b.life-0.6))/0.6); }
}

// Dizziness: inside the zone left and right are swapped (the screen sways with it).
class Dizzy extends Ent{
  init(){ this.kind='dizzy'; this.alwaysUpdate=true; this.k=0; }
  update(w,dt){
    const P=w.P;
    // once you're past the last press, your head clears for good
    if(this.off!==undefined && !P.dead && P.x>=this.off) this.over=true;
    const inside=!this.over && !P.dead && P.x>=this.x0 && P.x<=this.x1;
    this.k+=((inside?1:0)-this.k)*Math.min(1,dt*4);
    w.flags.dizzy=inside;
    w.flags.sway=this.k;
  }
}

// Floors that exist only while their lamp is lit. Lamps flicker before going out.
class LightFloor extends Ent{
  init(){
    this.kind='lightfloor'; this.alwaysUpdate=true; this.tm=this.phase||0; this.lit=true;
    this.s={x:this.x,y:G,w:this.w,h:40,kind:'lightfloor',on:true}; this.solids=[this.s];
  }
  update(w,dt){
    this.tm+=dt;
    const was=this.lit;
    if(this.seq){
      // a failing tube: an irregular rhythm [[on,off],...] that repeats
      const tot=this.seq.reduce((a,c)=>a+c[0]+c[1],0); let p=this.tm%tot, on=false, left=0;
      for(const [a,b] of this.seq){ if(p<a){ on=true; left=a-p; break; } p-=a; if(p<b){ on=false; break; } p-=b; }
      this.lit=on; this.flicker=on&&left<0.4?((this.tm*16|0)%2===0):false;
    }else{
      const ph=this.tm%(this.onT+this.offT);
      this.lit=ph<this.onT;
      this.flicker=this.lit&&ph>this.onT-0.55?((ph*16|0)%2===0):false;
    }
    this.s.on=this.lit;
    if(was!==this.lit && Math.abs(w.P.x-(this.x+this.w/2))<500) w.se('lamp');
  }
}

// An umbrella leaning against the parapet. Pick it up and you fall slowly,
// and the wind carries you much further.
class Umbrella extends Ent{
  init(){ this.kind='umbrella'; this.held=false; }
  update(w,dt){
    const P=w.P;
    if(this.st==='blown'){ this.bt+=dt; return; }
    if(!this.held && !P.dead && Math.abs(P.x-this.x)<18 && P.y>=this.y-4){ this.held=true; P.glide=true; w.se('umbrella'); }
    if(P.dead) P.glide=false;
    // once you're down on the far side the wind tears it out of your mouth and carries it off
    if(this.held && this.until!==undefined && P.ground && P.x>=this.until){
      this.held=false; P.glide=false; this.st='blown'; this.bt=0; this.bx=P.x; this.by=P.y-30; w.se('swoosh');
    }
  }
  drift(w){ const P=w.P; return this.held&&!P.ground?(w.flags.wind||0)*this.boost:0; }
}

// Rush hour: silhouettes walking toward you in a stream. They shove you back;
// you can jump over them, or ride a head for a while.
class Crowd extends Ent{
  init(){
    this.kind='crowd'; this.people=[]; this.next=0; this.n=0;
    this.solids=[]; this.split=!!this.lanes;
  }
  update(w,dt){
    if(this.st==='idle'){ if(this.triggered(w)){ this.st='walk'; this.next=0; } else return; }
    this.next-=dt;
    if(this.next<=0 && this.n<this.count){
      const h=this.heights[this.n%this.heights.length];
      const s={x:this.spawnX,y:G-h,w:this.pw||26,h,kin:true,kind:'person',on:true};
      // two lanes: lanes lists each person's lane in turn ('yours' / 'other' are taken as they set off)
      if(this.lanes&&w.def.lanes){ const l=this.lanes[this.n%this.lanes.length]; s.lane=l==='yours'?w.P.lane:l==='other'?1-w.P.lane:l; }
      this.people.push({s,h,bob:this.n*1.7}); this.solids.push(s); this.n++;
      this.next=this.gaps[(this.n-1)%this.gaps.length];
    }
    const d=this.dir||-1;
    for(const p of this.people){ if(p.s.on) p.s.x+=d*this.speed*dt; if(d<0?p.s.x<this.endX:p.s.x+p.s.w>this.endX){ p.s.on=false; } }
  }
}

// Your own shadow, walking the path you walked a moment ago. Stand still and it
// catches up with you.
class Shadow extends Ent{
  init(w){ this.kind='shadow'; this.path=[]; this.clock=0; this.pos=null; }
  update(w,dt){
    const P=w.P;
    if(this.st==='idle'){ if(this.triggered(w)){ this.st='follow'; this.clock=0; w.se('shadow'); } else return; }
    this.clock+=dt;
    if(this.pos && !P.dead){ this.mt=(this.mt||0)+dt; if(Math.abs(this.pos[1]-P.x)<90 && this.mt>1.6){ this.mt=0; w.se('shadowmew'); } }
    if(!P.dead) this.path.push([this.clock,P.x,P.y,P.facing,P.frame,P.ground,P.lane]);
    const t=this.clock-this.delay;
    while(this.path.length>1 && this.path[1][0]<=t) this.path.shift();
    this.pos=t>=0&&this.path.length?this.path[0]:null;
    // two lanes: it changes lanes where you did
    if(w.def.lanes&&this.pos) this.lane=this.pos[6]||0;
  }
  hazards(){
    if(!this.pos) return null;
    const [ ,x,y]=this.pos;
    return [{x:x-5,y:y-30,w:10,h:24}];
  }
}

// A check-up scan: a beam sweeps across the room. While it passes over you,
// hold still ("please don't move"); moving or jumping inside it gives a shock.
class Scanner extends Ent{
  init(){ this.kind='scan'; this.alwaysUpdate=false; this.tm=this.phase||0; this.bx=null; this.x0=this.x0||0; this.x1=this.x1||1000; }
  update(w,dt){
    if(this.st==='idle'){ if(this.triggered(w)){ this.st='cycle'; } else return; }
    this.tm+=dt;
    const cyc=this.warn+this.sweep+this.rest, ph=this.tm%cyc;
    const was=this.phase_;
    // two lanes (alt): each pass checks one lane, taking turns, starting with yours (the warning shows which)
    if(this.alt&&w.def.lanes){ const k=Math.floor(this.tm/cyc); if(this.passK!==k){ this.passK=k; if(this.lane0===undefined) this.lane0=w.P.lane; this.lane=(this.lane0+k)%2; } }
    if(ph<this.warn){ this.phase_='warn'; this.bx=null; }
    else if(ph<this.warn+this.sweep){
      this.phase_='sweep'; const k=(ph-this.warn)/this.sweep;
      // alternate: every other pass runs back from the right
      this.rev=this.both&&Math.floor(this.tm/cyc)%2===1;
      this.bx=this.rev?this.x1-(this.x1-this.x0)*k:this.x0+(this.x1-this.x0)*k; }
    else { this.phase_='rest'; this.bx=null; }
    if(was!==this.phase_ && this.phase_==='warn' && Math.abs(w.P.x-(this.x0+this.x1)/2)<700) w.se('warn');
    if(was!==this.phase_ && this.phase_==='sweep') w.se('lasercharge');
  }
  // mid-step between the lanes counts as moving too
  moving(w){ const P=w.P; return !P.ground || Math.abs(P.vx)>20 || Math.abs(P.laneT-P.lane)>0.05; }
  hazards(w){
    if(this.bx===null || !this.moving(w)) return null;
    return [{x:this.bx-this.bw/2,y:0,w:this.bw,h:G}];
  }
}

// A delivery truck backing down the alley. Its body is two solids (cargo box and cab)
// that match what you see: it shoves you, and its roof is somewhere to stand.
class Truck extends Ent{
  init(w){
    this.kind='truck'; this.x=this.startX;
    this.bw=this.bw||200; this.bh=this.bh||150; this.cw=this.cw||72; this.ch=this.ch||112;
    this.box={x:this.x,y:G-this.bh,w:this.bw,h:this.bh,kin:true,kind:'truck',on:false};
    this.cab={x:this.x+this.bw,y:G-this.ch,w:this.cw,h:this.ch,kin:true,kind:'truck',on:false};
    this.solids=[this.box,this.cab];
  }
  update(w,dt){
    if(this.st==='idle'){ if(this.triggered(w)){ this.st='move'; w.se('warn'); } }
    else if(this.st==='move'){
      this.x=Math.max(this.minX,this.x-this.speed*dt);
      if(Math.floor(w.t*3)!==this.beep){ this.beep=Math.floor(w.t*3); w.se('warn'); }
      if(this.x<=this.minX){ this.st='stop'; w.se('crusher'); w.shake(5); w.flags[this.flag||'wallDone']=true; }
    }
    const on=this.st!=='idle';
    this.box.on=on; this.cab.on=on;
    this.box.x=this.x; this.cab.x=this.x+this.bw;
  }
}

// The floor gives way behind you, tile by tile, all the way to the door.
class Collapse extends Ent{
  init(){
    this.kind='collapse'; this.front=this.x0; this.tw=this.tw||40;
    this.tiles=[];
    for(let x=this.x0;x<this.x1;x+=this.tw){
      const w_=Math.min(this.tw,this.x1-x);
      this.tiles.push({s:{x,y:G,w:w_,h:WH+400-G,kind:'floor',on:true},dy:0,vy:0,rot:0,falling:false});
    }
    this.solids=this.tiles.map(t=>t.s);
    this.alwaysUpdate=true;
  }
  update(w,dt){
    if(this.st==='idle'){ if(this.triggered(w)){ this.st='go'; w.se('floorbreak'); w.shake(4); } else return; }
    if(this.st==='go'){ this.front+=this.speed*dt; if(this.front>=this.x1) this.st='done'; }
    let n=0;
    for(const t of this.tiles){
      if(!t.falling && t.s.x+t.s.w<=this.front){
        t.falling=true; t.s.on=false; t.rot=(Math.random()-0.5)*0.6;
        if((n++)%2===0 && Math.abs(w.P.x-t.s.x)<600){ w.se('floorbreak'); w.shake(2); w.emit('crumble',{x:t.s.x,y:G,w:t.s.w}); }
      }
      if(t.falling){ t.vy+=1800*dt; t.dy+=t.vy*dt; }
    }
  }
}

// ---------------------------------------------------------------------------
// Two-lane stage (preview): things that only make sense with a front and a back lane.
// ---------------------------------------------------------------------------
// A gap too wide to jump, in whichever lane you are walking. While you are on the ground before it,
// the one plank across it slides into the other lane a moment after you change lanes (so the gap
// stays in yours). Once you are in the air it can't follow: change lanes mid-jump to land on it.
class LanePit extends Ent{
  init(){
    this.kind='lanepit';
    this.gl=this.gap||0;                 // the lane with the gap
    this.delay=this.delay||0.4;          // how long the plank shakes before it slides away
    this.reach=this.reach||560;          // it starts following you this far before the gap
    this.lock=this.lock||150;            // and stops following once you are this close
    this.pend=-1; this.pt=0;
    this.bFrom=1-this.gl; this.mv=1;     // the plank's last move, for drawing
    this.B=[0,1].map(l=>({x:this.x,y:G,w:this.w,h:WH+400-G,kind:'floor',style:'plank',lane:l,on:l!==this.gl}));
    this.solids=this.B;
    this.alwaysUpdate=true;
  }
  update(w,dt){
    const P=w.P;
    this.mv=Math.min(1,this.mv+dt/0.25);
    const far=P.x>this.x-this.reach && P.x<this.x-this.lock;
    if(!P.dead && P.ground && far && P.lane!==this.gl && this.pend<0){ this.pend=P.lane; this.pt=0; w.se('pitshift'); }
    if(this.pend>=0){
      this.pt+=dt;
      // a step into the plank's lane right at the edge (or in mid-air) is too quick for it
      if(P.dead||P.x>=this.x-this.lock||P.lane!==this.pend) this.pend=-1;
      else if(this.pt>=this.delay){ this.bFrom=1-this.gl; this.gl=this.pend; this.pend=-1; this.mv=0; w.emit('lanepit',{x:this.x,w:this.w}); }
    }
    for(const b of this.B) b.on=b.lane!==this.gl;
  }
  // the plank's place for drawing: 0 front .. 1 back, and how close it is to sliding away
  plank(){ const to=1-this.gl, e=1-Math.pow(1-this.mv,3); return {laneT:this.bFrom+(to-this.bFrom)*e, shake:this.pend>=0?this.pt/this.delay:0}; }
  hintRect(){ return {x:this.x,y:G-8,w:this.w,h:16}; }
}

// A robot vacuum: it rolls toward you along its lane, and a moment after you change lanes it
// changes too. It is low enough to jump over.
class LaneRobo extends Ent{
  init(){
    this.kind='robo';
    this.rl=this.lane0||0; this.from=this.rl; this.slide=1;
    this.x=this.x0; this.dir=-1; this.away=0;
    this.speed=this.speed||105; this.lag=this.lag||0.6;
    this.alwaysUpdate=true;
  }
  update(w,dt){
    const P=w.P;
    if(!this.on){ if(!P.dead && P.x>=this.wake){ this.on=true; w.se('warn'); } else return; }
    this.slide=Math.min(1,this.slide+dt/0.32);
    if(P.dead) return;
    const dx=P.x-this.x;
    if(Math.abs(dx)>6) this.dir=dx>0?1:-1;
    if(this.slide>=1) this.x=clamp(this.x+this.dir*this.speed*dt,this.a,this.b);
    if(P.lane!==this.rl && this.slide>=1){
      this.away+=dt;
      if(this.away>=this.lag){ this.from=this.rl; this.rl=P.lane; this.slide=0; this.away=0; w.se('slide'); }
    }else this.away=0;
  }
  laneT(){ const e=this.slide*this.slide*(3-2*this.slide); return this.from+(this.rl-this.from)*e; }
  hazards(){ return this.on&&this.slide>=1?[{x:this.x-15,y:G-12,w:30,h:12,lane:this.rl}]:null; }
  hintRect(){ return {x:this.x-18,y:G-16,w:36,h:16}; }
}

// ---------------------------------------------------------------- Another Side: paper things
// A pop-up card lying flat on the floor of a lane. When the cat comes within reach in that lane, it
// stands up like a page of a pop-up book: a wall as tall as h. With yours, a card lies in each lane and
// only the one in the cat's lane stands up. It stays up.
class PopUp extends Ent{
  init(){
    this.kind='popup'; this.paper=true;
    this.reach=this.reach||150; this.delay=this.delay===undefined?0.12:this.delay; this.time=this.time||0.18;
    this.a=0; this.up=-1;
    const ls=this.yours?[0,1]:[this.lane||0];
    this.C=ls.map(l=>({x:this.x,y:G,w:this.w,h:0,kin:true,kind:'popup',lane:l,on:false}));
    this.solids=this.C;
    if(this.yours) this.split=true;
    this.alwaysUpdate=true;
  }
  update(w,dt){
    const P=w.P;
    if(this.st==='idle'){
      const L=this.yours?P.lane:(this.lane||0);
      if(!P.dead && P.lane===L && P.x>this.x-this.reach && P.x<this.x-4){ this.st='wait'; this.tm=0; this.up=L; w.se('pitshift'); }
    }else if(this.st==='wait'){
      this.tm+=dt; if(this.tm>=this.delay){ this.st='rise'; w.se('trapdoor'); }
    }else if(this.st==='rise'){
      this.a=Math.min(1,this.a+dt/this.time); if(this.a>=1){ this.st='up'; w.shake(2); }
    }
    for(const c of this.C){
      const r=c.lane===this.up?this.h*Math.sin(this.a*Math.PI/2):0;
      c.on=r>1; c.y=G-r; c.h=r;
    }
  }
  // 0 flat .. 1 standing, and how close it is to standing up (for the shake)
  pose(l){ return {a:l===this.up?this.a:0, shake:l===this.up&&this.st==='wait'?1:0}; }
  hintRect(){ return {x:this.x,y:G-6,w:this.w,h:12}; }
}

// A page lying over a gap. It turns over every period: its floor goes from one lane to the other over
// the top, carrying the cat with it if it is standing on it.
class FlipPage extends Ent{
  init(){
    this.kind='flippage'; this.paper=true;
    this.side=this.side||0; this.period=this.period||1.6; this.flip=this.flip||0.4;
    this.tm=this.phase||0; this.a=0; this.from=this.side;
    this.s={x:this.x,y:G,w:this.w,h:16,kind:'floor',style:'page',lane:this.side};
    this.solids=[this.s];
    this.alwaysUpdate=true;
  }
  update(w,dt){
    const P=w.P;
    this.tm+=dt;
    if(this.st==='idle'){
      if(this.tm>=this.period-this.flip){ this.st='turn'; this.tm=0; this.a=0; this.from=this.side; w.se('slide'); }
    }else{
      const was=this.a; this.a=Math.min(1,this.tm/this.flip);
      if(was<0.5&&this.a>=0.5){
        const to=1-this.side, on=!P.dead&&P.ground&&P.ref===this.s&&P.lane===this.side;
        this.side=to; this.s.lane=to;
        if(on){ P.lane=to; w.emit('lane',{x:P.x,y:P.y,from:1-to,to}); }
      }
      if(this.a>=1){ this.st='idle'; this.tm=0; }
    }
  }
  // its turn for drawing: 0 lying in the lane it started in .. 1 lying in the other
  turn(){ const e=this.st==='idle'?0:this.a; return {from:this.st==='idle'?this.side:this.from, a:e*e*(3-2*e)}; }
  hintRect(){ return {x:this.x,y:G-8,w:this.w,h:16}; }
}

// Scissors that come from behind along the cat's lane, cutting away the paper floor they pass. A
// moment after the cat changes lanes they change too. They stop at x1, where the paper ends.
class Scissors extends Ent{
  init(){
    this.kind='scissors'; this.cause='scissors';
    this.x=this.x0; this.rl=this.lane0||0; this.from=this.rl; this.slide=1; this.away=0;
    this.speed=this.speed||200; this.lag=this.lag||0.45; this.snip=0;
    this.cut=[this.x0,this.x0];
    this.F=[];
    for(const [a,b] of this.paper) for(const l of [0,1]) this.F.push({x:a,y:G,w:b-a,h:WH+400-G,kind:'floor',style:'paper',lane:l,a,b});
    this.solids=this.F; this.split=true;
    this.alwaysUpdate=true;
  }
  update(w,dt){
    const P=w.P;
    if(this.st==='idle'){ if(!P.dead&&P.x>=this.wake){ this.st='go'; this.rl=P.lane; this.from=this.rl; w.se('warn'); } }
    else if(this.st==='go'&&!P.dead){
      this.slide=Math.min(1,this.slide+dt/0.25);
      this.x=Math.min(this.x1,this.x+this.speed*dt);
      this.snip+=dt;
      if(this.x>=this.x1){ this.st='done'; w.se('crusher'); w.shake(3); }
      if(P.lane!==this.rl&&this.slide>=1){ this.away+=dt; if(this.away>=this.lag){ this.from=this.rl; this.rl=P.lane; this.slide=0; this.away=0; w.se('slide'); } }
      else this.away=0;
      this.cut[this.rl]=Math.max(this.cut[this.rl],this.x-10);
    }
    for(const f of this.F){ const x=Math.max(f.a,this.cut[f.lane]); f.x=x; f.w=f.b-x; f.on=f.w>0.5; }
  }
  laneT(){ const e=this.slide*this.slide*(3-2*this.slide); return this.from+(this.rl-this.from)*e; }
  open(){ return 0.5+0.5*Math.sin(this.snip*18); }
  hazards(){ return this.st==='go'&&this.slide>=1?[{x:this.x-34,y:G-34,w:40,h:34,lane:this.rl}]:null; }
  hintRect(){ return {x:this.x-40,y:G-40,w:46,h:40}; }
}

// A paper plane (or, with style 'train', a paper train) that comes in from the right along your lane.
// It picks your lane when it starts and changes to your lane follow seconds after you change.
class PaperPlane extends Ent{
  init(){
    this.kind='paperplane'; this.cause='paperplane'; this.paper=true;
    this.speed=this.speed||300; this.hy=this.hy===undefined?24:this.hy;
    this.w=this.w||34; this.h=this.h||14; this.follow=this.follow===undefined?0.45:this.follow;
    this.x=this.x0; this.lane=0; this.laneT=0; this.ft=0;
    this.alwaysUpdate=true;
  }
  update(w,dt){
    const P=w.P;
    if(this.st==='idle'){ if(!P.dead&&P.x>=this.wake){ this.st='fly'; this.lane=P.lane; this.laneT=P.lane; this.fa=0; w.se(this.style==='train'?'warn':'arrow'); } }
    else if(this.st==='fly'){
      this.ft+=dt; this.x-=this.speed*dt;
      if(this.x<this.xEnd||this.x<-200) this.st='done';
    }
  }
  cy(){ return G-this.hy-this.h/2+(this.style==='train'?0:Math.sin(this.ft*5)*3); }
  hazards(){
    if(this.st!=='fly'||Math.abs(this.laneT-this.lane)>0.2) return null;
    const y=this.cy(); return [{x:this.x-this.w/2,y:y-this.h/2,w:this.w,h:this.h,lane:this.lane}];
  }
  hintRect(){ return {x:this.x-this.w/2,y:this.cy()-this.h/2,w:this.w,h:this.h}; }
}

// A rubber stamp that hangs over your lane between xa and xb, keeps over you, then stops and comes down.
class Stamp extends Ent{
  init(){
    this.kind='stamp'; this.cause='stamp'; this.paper=true;
    this.w=this.w||56; this.h=this.h||40; this.top=this.top||150;
    this.hover=this.hover||0.7; this.aim=this.aim||0.35; this.hold=this.hold||0.35;
    this.track=this.track||420; this.follow=this.follow===undefined?0.35:this.follow;
    this.x=this.xa; this.y=G-this.top; this.lane=0; this.laneT=0;
    this.alwaysUpdate=true;
  }
  update(w,dt){
    const P=w.P;
    if(this.st==='idle'){ if(!P.dead&&P.x>=this.xa-this.wakeAhead){ this.st='hover'; this.tm=0; this.lane=P.lane; this.laneT=P.lane; this.fa=0; } return; }
    if(this.st==='done') return;
    // it aims where you will be when it lands, if you keep going as you are
    const want=Math.max(this.xa,Math.min(this.xb,P.x+P.vx*(this.aim+0.23)));
    if(this.st!=='hover') this.fa=0;   // it only changes lanes while it hangs and follows
    if(this.st==='hover'){
      this.x+=Math.max(-this.track*dt,Math.min(this.track*dt,want-this.x));
      this.tm+=dt; if(this.tm>=this.hover){ this.st='aim'; this.tm=0; this.ax=this.x; w.se('pitshift'); }
      if(P.x>this.xb+120) this.st='leave';
    }else if(this.st==='aim'){
      this.tm+=dt; if(this.tm>=this.aim){ this.st='slam'; this.vy=0; }
    }else if(this.st==='slam'){
      this.vy+=4200*dt; this.y=Math.min(G-this.h,this.y+this.vy*dt);
      if(this.y>=G-this.h){ this.st='down'; this.tm=0; w.se('crusher'); w.shake(3); this.marks=(this.marks||[]).concat([{x:this.x,lane:this.lane}]).slice(-6); }
    }else if(this.st==='down'){
      this.tm+=dt; if(this.tm>=this.hold){ this.st='rise'; }
    }else if(this.st==='rise'){
      this.y=Math.max(G-this.top,this.y-420*dt);
      if(this.y<=G-this.top){ this.st=P.x>this.xb+120?'leave':'hover'; this.tm=0; }
    }else if(this.st==='leave'){
      this.y-=360*dt; if(this.y<-200) this.st='done';
    }
  }
  // how far it shakes while it takes aim (for the drawing)
  shake(){ return this.st==='aim'?Math.sin(this.tm*90)*1.5:0; }
  hazards(){
    if((this.st!=='slam'&&this.st!=='down')||Math.abs(this.laneT-this.lane)>0.2) return null;
    return [{x:this.x-this.w/2+3,y:this.y,w:this.w-6,h:this.h,lane:this.lane}];
  }
  hintRect(){ return {x:this.x-this.w/2,y:this.y,w:this.w,h:this.h}; }
}

// An eraser that comes in from the right along one lane, rubbing out the floor behind it
// (paper: [[a,b],...] are its floors in that lane). lane 'yours' picks your lane when it starts.
class Eraser extends Ent{
  init(){
    this.segs=this.paper; this.kind='eraser'; this.cause='eraser'; this.paper=true;
    this.speed=this.speed||150; this.w=this.w||46; this.h=this.h||26;
    this.x=this.x1; this.fixed=this.lane!=='yours'; this.lane=this.fixed?(this.lane||0):1; this.laneT=this.lane;
    this.F=this.segs.map(([a,b])=>({x:a,y:G,w:b-a,h:WH+400-G,kind:'floor',style:'paper',lane:this.lane,a,b}));
    this.solids=this.F; this.split=true; this.rub=0;
    this.alwaysUpdate=true;
  }
  update(w,dt){
    const P=w.P;
    if(this.st==='idle'){ if(!P.dead&&P.x>=this.wake){ this.st='go'; if(!this.fixed){ this.lane=P.lane; this.laneT=P.lane; for(const f of this.F) f.lane=this.lane; } w.se('slide'); } }
    else if(this.st==='go'&&!P.dead){
      this.x=Math.max(this.x0,this.x-this.speed*dt); this.rub+=dt;
      if(this.x<=this.x0) this.st='done';
    }
    for(const f of this.F){ const e=Math.min(f.b,this.x+this.w/2-4); f.x=f.a; f.w=e-f.a; f.on=f.w>0.5; }
  }
  hazards(){ return this.st==='go'?[{x:this.x-this.w/2,y:G-this.h,w:this.w,h:this.h,lane:this.lane}]:null; }
  hintRect(){ return {x:this.x-this.w/2,y:G-this.h,w:this.w,h:this.h}; }
}

// A paper boat on water between xa and xb. Stand on it and it starts to soak and sink after soak
// seconds; once under it floats back up at its start a little later.
class PaperBoat extends Ent{
  init(){
    this.kind='boat'; this.paper=true;
    this.w=this.w||70; this.soak=this.soak||1.4; this.speed=this.speed||70;
    this.dir=1; this.wet=0; this.sink=0;
    this.s={x:this.xa,y:G+4,w:this.w,h:14,kin:true,kind:'boat',lane:this.lane||0};
    this.solids=[this.s]; this.alwaysUpdate=true;
  }
  update(w,dt){
    const P=w.P, s=this.s, on=P.ground&&P.ref===s&&P.lane===s.lane;
    if(this.st==='idle'||this.st==='float'){
      this.st='float';
      s.x+=this.dir*this.speed*dt;
      if(s.x+s.w>=this.xb){ s.x=this.xb-s.w; this.dir=-1; } else if(s.x<=this.xa){ s.x=this.xa; this.dir=1; }
      if(on) this.wet+=dt; else this.wet=Math.max(0,this.wet-dt*0.5);
      if(this.wet>=this.soak){ this.st='sink'; w.se('trapdoor'); }
    }else if(this.st==='sink'){
      this.sink+=dt*60; s.y=G+4+this.sink;
      if(this.sink>40){ s.on=false; this.st='gone'; this.tm=0; }
    }else if(this.st==='gone'){
      this.tm+=dt; if(this.tm>1.6){ this.st='float'; this.sink=0; this.wet=0; s.x=this.xa; this.dir=1; s.y=G+4; s.on=true; }
    }
  }
  // how wet it is, 0..1 (for the drawing)
  soaked(){ return this.st==='float'?this.wet/this.soak:1; }
}

const K={Block,TrapFloor,ShiftPit,DropFloor,Crusher,FallBlock,Spikes,Shot,Laser,Lift,Arc,Shutter,ChaseWall,
  Lightning,Wind,Conveyor,Bonk,Spring,Pendulum,Crossing,DarkChase,Mover,SpikeRow,Deco,FakeDoor,Light,
  AlarmClock,Banners,Dizzy,LightFloor,Umbrella,Crowd,Shadow,Scanner,Truck,Collapse,LanePit,LaneRobo,PopUp,FlipPage,Scissors,PaperPlane,Stamp,Eraser,PaperBoat};
// Factory helpers: K.trapdoor({...}) etc.
const F={};
for(const k in K){ F[k]=o=>new K[k](o); }

root.NEKO_ENGINE={World,K,F,CFG,G,WH,VIEW_W,clamp,approach};
})(typeof window!=='undefined'?window:globalThis);
