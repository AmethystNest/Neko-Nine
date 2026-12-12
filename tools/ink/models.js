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
  const fin=(B,yaw)=>B.finish({cam:{target:[0,1,0],dist:10,pitch:0.22,yaw},detail:14});
  const start=(seed)=>{ const B=makeBuilder(seed,PAL); return [B,K.sculpt(makeSculpt(B))]; };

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
  return {PAL,kitten,box,pot,crate,lantern,floor};
};
