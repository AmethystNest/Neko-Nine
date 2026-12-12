// Ink Studio models for the nekoNine prelude alley (route B: baked to pixel sprites, not run in the game).
// Units: 0.1 = one sprite pixel = two game pixels. y is up, +x is the way the kitten faces.
module.exports=function(K,makeBuilder,makeSculpt){
  // one palette for everything, dark to light ramps
  const PAL=[
    0x050409,0x111019,0x1b1926,0x292539,0x433e5c,   // 0-4 kitten fur
    0x3f8fe0,0x9fdcff,0xffffff,                     // 5-7 eyes
    0x3b2716,0x5c3e22,0x7d5830,0x9f7542,0xc4975c,   // 8-12 cardboard / wood
    0x4a1f12,0x7a3418,0xa44e28,0xc86a3a,            // 13-16 clay pot
    0x1f3a1c,0x3f7a3a,0x6aa84f,0xe25a8a,            // 17-20 leaves, flower
    0x2a1a1e,0x6b3a2a,0xc9a36a,0xffe7a8,0xfff6dc,   // 21-25 lantern paper and light
    0x231d29,0x31283a,0x403541,0x504450,0x645560,0x7d6870 // 26-31 wet stone
  ];
  // the hallway's models add their own colours after the alley's (the alley keeps its palette as it was)
  const PAL2=PAL.concat([
    0x1e3f9a,0x3d86f0,0x8fc0ff,                     // 32-34 Nine's blue collar
    0x8a5a0c,0xd9a52e,0xfff0a0,                     // 35-37 the gold bell
    0x3a2a1c,0x5a4330,0x7a5d40,0x9a7a56,0xbfa07a,   // 38-42 the hallway's door and boards
    0x1a1c22,0x3a3e48,0x8a909c,0xd6dae2,0x58f08a,   // 43-47 the robot vacuum, its light
    0x24508f,0x3d86f0,0x6aa6f5,0xa8ceff,            // 48-51 Nine's knitted scarf, the colours of the 2D one
    0xff00ff,                                       // 52 a marker for the face (never in a sprite)
    0x060509,0x100e17,0x1b1826,0x2a2539,0x3e3855,0x5a527c // 53-58 Nine's fur, a wider ramp so the light shows its shape
  ]);
  const fin=(B,yaw)=>B.finish({cam:{target:[0,1,0],dist:10,pitch:0.22,yaw},detail:14});
  const start=(seed,pal)=>{ const B=makeBuilder(seed,pal||PAL); return [B,K.sculpt(makeSculpt(B))]; };

  function head(S,hx,hy,fur,res,o){
    S.ball([hx,hy,0],[0.62,0.56,0.55],fur,res);
    for(const z of [0.27,-0.27]) S.tube([[hx-0.1,hy+0.4,z],[hx+0.02,hy+0.86,z*1.2]],0.22,0.02,fur,res);
    for(const z of [0.24,-0.24]){
      if(!o.blink){
        S.ball([hx+0.47,hy,z],[0.12,0.17,0.13],{r:[5,6]},{res:0.02});
        S.ball([hx+0.58,hy+0.07,z*1.08],0.045,{r:[7]},{res:0.015});
      } else S.tube([[hx+0.5,hy-0.02,z-0.09],[hx+0.56,hy-0.02,z+0.09]],0.03,0.03,{r:[0]},{res:0.015});
    }
    S.ball([hx+0.62,hy-0.15,0],0.05,{r:[3]},{res:0.015});
  }
  // the stray kitten. o: {legs:[[dx,dlen]x4], bob, head:[dx,dy], tail:[[x,y],[x,y]], squash, blink, sit}
  // offsets are in sprite pixels with y down, the same numbers the hand-drawn frames use
  function kitten(o={}){
    const [B,S]=start(3);
    const fur={r:[1,2,3,4]}, res={res:0.035};
    if(o.sit){
      S.tube([[-0.55,0.08,0.1],[-1.15,0.1,0.25],[-1.05,0.42,0.32]],0.1,0.07,fur,res);
      S.ball([-0.6,0.6,0],[0.6,0.6,0.5],fur,res);
      for(const z of [0.18,-0.18]) S.ball([-0.25,0.12,z],[0.42,0.14,0.16],fur,res);
      S.ball([-0.25,1.12,0],0.38,fur,res);
      head(S,0.0,1.5,fur,res,o);
    } else {
      const b=-(o.bob||0)*0.1, L=o.legs||[[0,0],[0,0],[0,0],[0,0]], h=o.head||[0,0], sq=o.squash||0;
      S.ball([-0.4,0.68+b-sq*0.04,0],[0.96+sq*0.05,0.56-sq*0.08,0.48],fur,res);
      S.ball([0.2,1.0+b,0],0.4,fur,res);
      const X=[-1.1,-0.75,-0.1,0.25], Z=[0.24,-0.24,-0.24,0.24];
      for(let i=0;i<4;i++){ const len=0.42+L[i][1]*0.1;
        S.tube([[X[i],0.5+b,Z[i]],[X[i]+L[i][0]*0.1,0.5+b-len,Z[i]]],0.13,0.11,fur,res); }
      const T=o.tail||[[-1.85,1.1],[-1.8,1.65]];
      S.tube([[-1.3,0.82+b,0],[T[0][0],T[0][1]+b,0],[T[1][0],T[1][1]+b,0]],0.11,0.065,fur,res);
      head(S,0.65+h[0]*0.1,1.25+b-h[1]*0.1,fur,res,o);
    }
    S.bake();
    return fin(B,0.7);
  }
  // Nine as the game draws it (the 2D design 'mafu'): a grown cat with a long body, slim legs, a long
  // tail and the blue knitted scarf whose two ends hang down the back. The face (eyes, whiskers) is
  // not modelled: at this size a modelled eye turns into a blur, so bake.js paints the 2D face on at
  // the head's place. o.marker builds only a dot at the head's centre, for bake.js to find it.
  // o: {legs:[[dx,dlen]x4], bob, head:[dx,dy], tail:[[x,y],[x,y]], squash, sit, flutter}
  function nine(o={}){
    const [B,S]=start(4,PAL2);
    const fur={r:[53,54,55,56,57,58]}, res={res:0.03};
    // a key light from above, in front and on our side, so the head, back and haunch catch light and the
    // belly, chin and far legs fall into shade: that light and shade is what reads as volume at this size
    { const d=[0.45,0.78,0.48], l=Math.hypot(...d); S.sun=d.map(x=>x/l); S.sunK=0.95; S.amb=0.1; }
    const knit={r:[48,49,50]}, knitL={r:[50,51]};
    const b=-(o.bob||0)*0.1, h=o.head||[0,0], sq=o.squash||0, fl=o.flutter||0;
    // the head turns toward the viewer, so both eyes sit on the face the way the 2D drawing shows them
    const TURN=0.9, cT=Math.cos(TURN), sT=Math.sin(TURN);
    let hx,hy;
    if(o.sit){ hx=0.18; hy=1.78; } else { hx=0.86+h[0]*0.1; hy=1.62+b-h[1]*0.1; }
    // a point on the head, given in the head's own frame (x forward, z to its left), placed in the world
    const H=(x,y,z)=>[hx+x*cT-z*sT,hy+y,x*sT+z*cT];
    // the face points bake.js paints on: o.marker = 'eyeL' | 'eyeR' | 'nose'
    const FACE={eyeL:H(0.5,0.06,0.27),eyeR:H(0.5,0.06,-0.27),nose:H(0.66,-0.13,0)};
    if(o.marker){ S.ball(FACE[o.marker],0.04,{r:[52],em:true},{res:0.012}); S.bake(); return fin(B,0.35); }
    function scarf(nx,ny,tilt){
      // a thick knitted wrap round the neck in two blues, and its two ends hanging down the chest
      const ax=[Math.sin(tilt),Math.cos(tilt),0];
      S.tube(K.curve.circle([nx,ny,0],0.36,28,ax),0.14,0.14,knit,{res:0.018});
      for(let i=0;i<12;i++){ const a=i/12*Math.PI*2, c=Math.cos(a), sn=Math.sin(a);
        S.ball([nx+c*0.36*Math.cos(tilt),ny-c*0.36*Math.sin(tilt),sn*0.36],[0.06,0.15,0.06],i%2?knitL:knit,{res:0.015}); }
      const fx=nx+0.12, fy=ny-0.1;
      S.tube([[fx,fy,0.3],[fx-0.04,fy-0.34,0.36],[fx-0.1-fl*0.05,fy-0.62,0.36]],0.1,0.085,knit,{res:0.018});
      S.tube([[fx-0.14,fy,0.36],[fx-0.2,fy-0.3,0.42],[fx-0.28-fl*0.06,fy-0.56,0.42]],0.09,0.075,knitL,{res:0.018});
    }
    function headAndEars(){
      S.ball([hx,hy,0],[0.6,0.56,0.6],fur,res);
      S.ball(H(0.4,-0.2,0),[0.24,0.19,0.27],fur,res);           // a little muzzle
      for(const z of [0.33,-0.33]){
        S.tube([H(-0.08,0.38,z),H(-0.12,1.0,z*1.18)],0.24,0.02,fur,res);
        S.tube([H(0.08,0.46,z),H(0.02,0.86,z*1.12)],0.11,0.01,{r:[3,4]},{res:0.02});
      }
    }
    if(o.sit){
      S.tube([[-0.5,0.1,0.2],[-1.25,0.1,0.35],[-1.3,0.5,0.4]],0.14,0.09,fur,res);
      S.ball([-0.45,0.64,0],[0.66,0.66,0.52],fur,res);
      for(const z of [0.2,-0.2]) S.ball([-0.1,0.13,z],[0.5,0.15,0.17],fur,res);
      for(const z of [0.18,-0.18]) S.tube([[0.14,0.95,z],[0.2,0.08,z]],0.14,0.13,fur,res);
      S.ball([0.05,1.2,0],0.42,fur,res);
      scarf(0.12,1.25,0.1);
      headAndEars();
    } else {
      const L=o.legs||[[0,0],[0,0],[0,0],[0,0]];
      S.ball([-0.32,0.86+b-sq*0.04,0],[1.12+sq*0.05,0.54-sq*0.08,0.46],fur,res);
      S.ball([0.46,1.12+b,0],0.42,fur,res);
      S.tube([[0.5,1.2+b,0],[hx-0.1,hy-0.2,0]],0.3,0.3,fur,res);   // a short neck, so the head sits up
      const X=[-1.0,-0.62,0.28,0.62], Z=[0.24,-0.24,-0.24,0.24];
      for(let i=0;i<4;i++){ const len=0.7+L[i][1]*0.1;
        S.tube([[X[i],0.74+b,Z[i]],[X[i]+L[i][0]*0.1,0.74+b-len,Z[i]]],0.14,0.11,fur,res);
        S.ball([X[i]+L[i][0]*0.1+0.04,0.74+b-len+0.02,Z[i]],[0.14,0.07,0.11],fur,res); }
      // the tail rises from the back and its tip bends back, as drawn
      const T=o.tail||[[-2.0,1.55],[-2.05,2.05]];
      S.tube([[-1.32,1.04+b,0],[-1.72,1.18+b,0],[T[0][0],T[0][1]+b,0],[T[1][0],T[1][1]+b,0],[T[1][0]-0.17,T[1][1]+0.17+b,0]],0.15,0.09,fur,res);
      scarf(0.58,1.1+b,-0.35);
      headAndEars();
    }
    S.bake();
    return fin(B,0.35);
  }
  // a cardboard box, w x h sprite pixels, slightly soggy
  function box(w,h,seed){
    const [B,S]=start(seed);
    const W=w*0.1, H=h*0.1, D=1.9, res={res:0.04};
    S.box([0,H/2,0],[W/2,H/2,D/2],{r:[9,10,11,12]},res);
    // tape along the top and down the front, flaps a little open
    S.box([0,H+0.01,0],[0.18,0.02,D/2+0.01],{r:[11,12]},{res:0.03});
    S.box([0,H-0.25,D/2+0.01],[0.18,0.25,0.02],{r:[11,12]},{res:0.03});
    S.box([-W/4,H+0.08,D/2-0.1],[W/4-0.05,0.02,0.12],{r:[9,10,11]},{res:0.03});
    // rain-dark patches
    S.ball([W*0.25,H*0.3,D/2],[0.5,0.35,0.06],{r:[9,10]},{res:0.04});
    S.ball([-W*0.3,H*0.75,D/2],[0.35,0.25,0.06],{r:[9,10]},{res:0.04});
    S.bake();
    return fin(B,0.3);
  }
  // a clay flowerpot with a pink flower
  function pot(){
    const [B,S]=start(11);
    const res={res:0.025};
    S.lathe([0,0,0],0.92,[0.42,0.6],{r:[13,14,15]},res);
    S.lathe([0,0.88,0],0.22,[0.68,0.68],{r:[14,15,16]},res);
    S.ball([0,1.08,0],[0.55,0.06,0.55],{r:[8,9]},res);
    S.tube([[0.05,1.05,0],[-0.05,1.6,0.05]],0.05,0.04,{r:[17,18]},res);
    S.ball([-0.3,1.3,0.15],[0.25,0.14,0.18],{r:[17,18,19]},res);
    S.ball([0.32,1.25,-0.1],[0.25,0.13,0.18],{r:[17,18,19]},res);
    S.ball([-0.05,1.7,0.08],0.2,{r:[20]},res);
    S.bake();
    return fin(B,0.3);
  }
  // a wooden crate, w x h sprite pixels
  function crate(w,h){
    const [B,S]=start(5);
    const W=w*0.1, H=h*0.1, D=2.2, res={res:0.04};
    S.box([0,H/2,0],[W/2,H/2,D/2],{r:[8,9,10]},res);
    for(let i=0;i<3;i++) S.box([0,H*(i+0.5)/3,D/2+0.02],[W/2,H/6-0.05,0.03],{r:[9,10,11]},{res:0.03});
    S.tube([[-W/2+0.15,0.15,D/2+0.06],[W/2-0.15,H-0.15,D/2+0.06]],0.07,0.07,{r:[10,11,12]},{res:0.03});
    S.bake();
    return fin(B,0.3);
  }
  // a paper lantern, lit from inside
  function lantern(){
    const [B,S]=start(9);
    const res={res:0.025};
    S.lathe([0,-0.68,0],1.36,t=>0.86*Math.sin(Math.PI*(0.1+0.8*t)),{r:[22,23,24,25],em:true},res);
    S.lathe([0,0.6,0],0.2,[0.34,0.34],{r:[21]},res);
    S.lathe([0,-0.8,0],0.2,[0.34,0.34],{r:[21]},res);
    for(const y of [-0.35,0,0.35]) S.tube(K.curve.circle([0,y,0],0.86*Math.sin(Math.PI*(0.1+0.8*(y+0.68)/1.36))+0.005,28,[0,1,0]),0.012,0.012,{r:[23]},{res:0.015});
    S.bake();
    return B.finish({cam:{target:[0,0,0],dist:10,pitch:0.22,yaw:0.3},detail:14});
  }
  // the alley floor seen from the front: the wet road's edge, then courses of old stone going down
  function floor(w,h){
    const [B,S]=start(21);
    const W=w*0.1, res={res:0.045};
    let r=21; const rnd=()=>((r=(r*16807)%2147483647)/2147483647);
    // the road surface, a narrow strip seen from above
    S.box([0,-0.05,-1],[W*1.5,0.05,1],{r:[27,28,29]},res);
    const rows=[]; for(let top=0,i=0;top<10.5;i++){ const hh=0.55+Math.min(i,6)*0.04; rows.push([top,hh]); top+=hh+0.05; }
    // one period of stones, repeated either side so the middle tile wraps
    rows.forEach(([top,hh],ri)=>{
      const blocks=[]; let x=0; const off=(ri%2)*0.45;
      while(x<W-0.5){ const bw=Math.min(0.9+rnd()*0.6,W-x); blocks.push([x,bw,Math.floor(rnd()*2),0.03-rnd()*0.06]); x+=bw; }
      if(x<W) blocks[blocks.length-1][1]+=W-x;
      for(const rep of [-W,0,W]) for(const [bx,bw,k,dz] of blocks){
        const cx=-W/2+bx+off+rep+bw/2;
        S.box([cx,-top-hh/2,dz],[bw/2-0.04,hh/2-0.04,0.1],{r:[26+k,27+k,28+k,29+k]},res);
      }
    });
    S.box([0,-5.4,-0.2],[W*1.5,5.3,0.1],{r:[26]},res);
    S.bake();
    return B.finish({cam:{target:[0,-1,0],dist:10,pitch:0.22,yaw:0},detail:14});
  }
  // the hallway (stage 1 in two lanes): a dry cardboard box, the robot vacuum and the front door
  function boxDry(w,h,seed){
    const [B,S]=start(seed,PAL2);
    const W=w*0.1, H=h*0.1, D=1.9, res={res:0.04};
    S.box([0,H/2,0],[W/2,H/2,D/2],{r:[9,10,11,12]},res);
    S.box([0,H+0.01,0],[0.18,0.02,D/2+0.01],{r:[11,12]},{res:0.03});
    S.box([0,H-0.25,D/2+0.01],[0.18,0.25,0.02],{r:[11,12]},{res:0.03});
    S.box([W/2-0.5,H*0.55,D/2+0.01],[0.32,0.2,0.02],{r:[45,46]},{res:0.03});
    S.bake();
    return fin(B,0.3);
  }
  function robo(lit){
    const [B,S]=start(31,PAL2);
    const res={res:0.025};
    S.lathe([0,0,0],0.38,[0.8,0.78],{r:[43,44]},res);
    S.lathe([0,0.36,0],0.12,[0.76,0.7],{r:[44,45,46]},res);
    S.lathe([0,0.47,0],0.04,[0.3,0.3],{r:[43,44]},res);
    S.ball([0.45,0.5,0.2],0.07,lit?{r:[47],em:true}:{r:[43,44]},{res:0.015});
    S.box([0.6,0.12,0],[0.12,0.1,0.55],{r:[43,44]},{res:0.02});
    S.bake();
    return B.finish({cam:{target:[0,0.3,0],dist:10,pitch:0.22,yaw:0.3},detail:14});
  }
  function door(){
    const [B,S]=start(41,PAL2);
    const res={res:0.03};
    S.box([0,2.15,-0.05],[1.25,2.15,0.12],{r:[38,39]},res);
    S.box([0,2.05,0.05],[1.05,2.05,0.08],{r:[39,40,41]},res);
    for(const x of [-0.55,0,0.55]) S.box([x,2.05,0.14],[0.02,1.95,0.02],{r:[38,39]},{res:0.02});
    S.ball([0.72,2.0,0.2],0.1,{r:[35,36,37]},{res:0.02});
    S.box([0,0.04,0.5],[1.0,0.04,0.35],{r:[32,33]},res);
    S.bake();
    return B.finish({cam:{target:[0,2,0],dist:10,pitch:0.22,yaw:0},detail:14});
  }
  return {PAL,kitten,nine,box,pot,crate,lantern,floor,boxDry,robo,door};
};
