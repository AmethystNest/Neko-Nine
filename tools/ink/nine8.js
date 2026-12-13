module.exports=function(K,makeBuilder,makeSculpt){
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
    0xff00ff                                        // 52 a marker for the face (never in a sprite)
  ]);
  const start=(seed,pal)=>{ const B=makeBuilder(seed,pal||PAL); return [B,K.sculpt(makeSculpt(B))]; };
  const fin=(B,yaw)=>B.finish({cam:{target:[0,1,0],dist:10,pitch:0.22,yaw},detail:14});
  function nine8(o={}){
    const [B,S]=start(4,PAL2);
    const fur={r:[1,2,3,4]}, res={res:0.03};
    const knit={r:[49,50]}, knitL={r:[50,51]};
    const b=-(o.bob||0)*0.1, h=o.head||[0,0], sq=o.squash||0, fl=o.flutter||0;
    // the head turns toward the viewer, so both eyes sit on the face the way the 2D drawing shows them
    const TURN=(o.turn||0), cT=Math.cos(TURN), sT=Math.sin(TURN);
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
      S.tube(K.curve.circle([nx,ny,0],0.5,32,ax),0.15,0.15,knit,{res:0.018});
      for(let i=0;i<12;i++){ const a=i/12*Math.PI*2, c=Math.cos(a), sn=Math.sin(a);
        S.ball([nx+c*0.5*Math.cos(tilt),ny-c*0.5*Math.sin(tilt),sn*0.5],[0.08,0.16,0.08],i%2?knitL:knit,{res:0.015}); }
      const fx=nx+0.12, fy=ny-0.1;
      S.tube([[fx,fy,0.3],[fx-0.04,fy-0.34,0.36],[fx-0.1-fl*0.05,fy-0.62,0.36]],0.1,0.085,knit,{res:0.018});
      S.tube([[fx-0.14,fy,0.36],[fx-0.2,fy-0.3,0.42],[fx-0.28-fl*0.06,fy-0.56,0.42]],0.09,0.075,knitL,{res:0.018});
    }
    function headAndEars(){
      S.ball([hx,hy,0],[0.6,0.56,0.6],fur,res);
      S.ball(H(0.4,-0.2,0),[0.24,0.19,0.27],fur,res);           // a little muzzle
      if(!o.paintEyes) for(const z of [0.25,-0.25]){
        S.ball(H(0.48,0.06,z),[0.1,0.15,0.11],{r:[5,6]},{res:0.015});
        S.ball(H(0.56,0.11,z*1.06),0.04,{r:[7]},{res:0.012});
      }
      S.ball(H(0.64,-0.12,0),0.045,{r:[3]},{res:0.012});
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
      S.tube([[-1.32,1.04+b,0],[-1.72,1.18+b,0.12],[T[0][0],T[0][1]+b,0.34],[T[1][0],T[1][1]+b,0.5],[T[1][0]-0.17,T[1][1]+0.17+b,0.56]],0.15,0.09,fur,res);
      scarf(0.6,1.08+b,0.35);
      headAndEars();
    }
    if(o.pt) S.ball(H(o.pt[0],o.pt[1],o.pt[2]),o.ptr||0.04,{r:[52],em:true},{res:0.01});
    S.bake();
    return B;
  }

  return {nine8,fin};
};
