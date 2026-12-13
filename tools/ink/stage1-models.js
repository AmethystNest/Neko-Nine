// Another Side stage 1 (the hallway as a paper diorama), its things modelled in Ink Studio:
// the scissors, the pop-up card, a page, the floorboards, the cardboard front of the floor,
// the wall, its baseboard, the lamp, the photo and the window frame.
module.exports=function(K,makeBuilder,makeSculpt){
  const PAL=[
    0x050409,0x111019,0x1b1926,0x292539,0x433e5c,   // 0-4 (Nine's palette start, unused here)
    0x5a6068,0x8a909c,0xc4cad4,0xeef2f8,            // 5-8 steel
    0x6a1814,0x9e2a24,0xc8403a,0xe86a5c,            // 9-12 red (handles, stripes)
    0xa89a7c,0xc9bc9c,0xe4d9bf,0xf6efdd,            // 13-16 card and paper
    0x6f8fc4,0x9fb6dc,0xd07a72,                     // 17-19 ruled lines, the red margin
    0x4e2e1a,0x6c4428,0x8a5a34,0xa47044,0xbc8656,0xd09e6c, // 20-25 floorboards
    0x5e4228,0x7d5d3c,0x9c7a52,0xb8966a,0xd6bf98,   // 26-30 cardboard, its printed top edge
    0x837560,0xa19178,0xbdae92,0xd3c6aa,0xe6dbc2,   // 31-35 the wall's paper
    0x3a2416,0x553522,0x704a30,0x8c613f,            // 36-39 dark wood (baseboard, frames)
    0x6a4a1a,0xa47c32,0xd8b45a,                     // 40-42 brass
    0xe8c27a,0xf6dca0,0xfff2cc,                     // 43-45 a lamp's shade, lit
    0x2a2018,0x3e3428,0x8a7760,0xefe4cc,0x5a4632    // 46-50 the photo
  ];
  const start=seed=>{ const B=makeBuilder(seed,PAL); return [B,K.sculpt(makeSculpt(B))]; };
  const fin=(B,yaw,target)=>B.finish({cam:{target:target||[0,1,0],dist:10,pitch:0.22,yaw},detail:14});
  const rz=a=>[[Math.cos(a),Math.sin(a),0],[-Math.sin(a),Math.cos(a),0],[0,0,1]];
  const rx=a=>[[1,0,0],[0,Math.cos(a),Math.sin(a)],[0,-Math.sin(a),Math.cos(a)]];
  let seed=1; const rnd=()=>((seed=(seed*16807)%2147483647)/2147483647);

  // the scissors, lying on their side as they run along the floor; open 0 (wide) .. 1 (shut)
  function scissors(open){
    const [B,S]=start(61);
    const a=0.38*(1-open)+0.03, res={res:0.02};
    for(const s of [-1,1]){
      const c=Math.cos(s*a), sn=Math.sin(s*a), P=(x,y,z)=>[x*c-y*sn,x*sn+y*c,z];
      // the blade: wide by the pivot, coming to a point, its edge catching the light
      for(let i=0;i<10;i++){ const x=0.2+i*0.42, hw=0.24-i*0.019;
        S.box(P(x,0,0.02*s),[0.24,hw,0.035],{r:[6,7,8]},{res:0.016,ax:rz(s*a)}); }
      S.box(P(2.1,-0.17*s,0.06*s),[1.9,0.03,0.02],{r:[5,6]},{res:0.016,ax:rz(s*a)});
      // the handle's arm and its loop of red plastic
      S.tube([P(0,0,0.04*s),P(-0.7,0.18*s,0.04*s),P(-1.1,0.42*s,0.04*s)],0.1,0.12,{r:[9,10,11]},res);
      const cx=-1.85, cy=0.6*s, pts=[]; for(let i=0;i<=24;i++){ const t=i/24*Math.PI*2; pts.push(P(cx+Math.cos(t)*0.72,cy+Math.sin(t)*0.42,0.04*s)); }
      S.tube(pts,0.13,0.13,{r:[9,10,11,12]},res);
    }
    S.ball([0,0,0.09],[0.12,0.12,0.07],{r:[5,6,7,8]},{res:0.012});
    S.bake();
    return fin(B,0,[0.6,0,0]);
  }
  // a pop-up card: card stock with red stripes printed on its face and an ink outline
  function popCard(){
    const [B,S]=start(62);
    const W=1.0, H=7.2, res={res:0.02};
    S.box([0,H/2,0],[W,H/2,0.05],{r:[14,15,16]},res);
    S.box([0,H/2,0.06],[W-0.12,H/2-0.12,0.012],{r:[15,16]},res);
    // the stripes: short slanted bars, clipped to the face by building them from little blocks
    for(let y=-1.4;y<H+0.6;y+=1.1){
      for(let x=-W+0.15;x<=W-0.15;x+=0.07){ const yy=y+(x+W)*0.68; if(yy<0.2||yy>H-0.4) continue;
        S.box([x,yy+0.12,0.075],[0.04,0.26,0.01],{r:[10,11]},{res:0.02}); } }
    // an ink line round the face
    for(const [cx,cy,hx,hy] of [[0,0.1,W-0.06,0.03],[0,H-0.1,W-0.06,0.03],[-W+0.1,H/2,0.03,H/2-0.06],[W-0.1,H/2,0.03,H/2-0.06]])
      S.box([cx,cy,0.08],[hx,hy,0.012],{r:[46,47]},{res:0.02});
    S.bake();
    return B.finish({cam:{target:[0,H/2,0],dist:10,pitch:0,yaw:0},detail:14});
  }
  // a page of ruled paper, seen from above: blue lines and the red margin
  function page(){
    const [B,S]=start(63);
    const W=6.4, D=3.2, res={res:0.03};
    S.box([0,-0.05,0],[W,0.05,D],{r:[14,15,16]},res);
    for(let z=-D+0.5;z<D-0.1;z+=0.5) S.box([0,0.005,z],[W-0.02,0.005,0.025],{r:[17,18]},{res:0.025});
    S.box([-W+0.8,0.008,0],[0.03,0.005,D-0.02],{r:[19]},{res:0.025});
    S.bake();
    return B.finish({cam:{target:[0,0,0],dist:10,pitch:Math.PI/2-0.001,yaw:0},detail:14});
  }
  // floorboards seen from above: one stretch W long that repeats sideways, rows boards deep
  function boards(W,D,rows,sd){
    const [B,S]=start(64+sd); seed=97+sd*13;
    const rh=D/rows, res={res:0.035};
    S.box([0,-0.2,0],[W*1.6,0.12,D/2+0.1],{r:[20]},res);
    for(let r=0;r<rows;r++){
      const z=-D/2+rh*(r+0.5); let x=-rnd()*2.4; const list=[];
      while(x<W){ const bw=Math.min(3.2+rnd()*2.6,W-x); list.push([x,bw,rnd()]); x+=bw; }
      if(x>W) list[list.length-1][1]-=x-W;
      for(const rep of [-W,0,W]) for(const [bx,bw,c] of list){
        const k=Math.floor(c*3), cx=-W/2+bx+bw/2+rep, dy=(c-0.5)*0.03;
        S.box([cx,dy,z],[bw/2-0.035,0.06,rh/2-0.035],{r:[21+k,22+k,23+k]},{res:0.035,rd:0.02});
        // the grain: a darker streak along the board
        S.box([cx+(c-0.5)*bw*0.3,dy+0.062,z+(c-0.5)*rh*0.3],[bw*0.16,0.004,0.016],{r:[21+k,22+k]},{res:0.03});
      }
    }
    S.bake();
    return B.finish({cam:{target:[0,0,0],dist:10,pitch:Math.PI/2-0.001,yaw:0},detail:14});
  }
  // the cut front of the cardboard the floor stands on: the printed top edge, then the corrugation
  function kraft(W){
    const [B,S]=start(65);
    const res={res:0.03};
    S.box([0,-1.2,0],[W*1.6,1.2,0.1],{r:[27,28,29]},res);
    S.box([0,-0.08,0.12],[W*1.6,0.08,0.02],{r:[29,30]},{res:0.02});
    // the wave of the corrugation, between two liners
    S.box([0,-0.22,0.12],[W*1.6,0.03,0.02],{r:[26,27]},{res:0.02});
    S.box([0,-0.98,0.12],[W*1.6,0.03,0.02],{r:[28,29]},{res:0.02});
    for(let x=-W*1.5;x<W*1.5;x+=0.35) S.ball([x,-0.6,0.12],[0.12,0.32,0.03],{r:[26,27,28]},{res:0.02});
    S.bake();
    return B.finish({cam:{target:[0,-1,0],dist:10,pitch:0,yaw:0},detail:14});
  }
  // the hallway wall: sheets of paper side by side, a little uneven, and the baseboard along the floor
  function wall(W,H){
    const [B,S]=start(66); seed=31;
    S.box([0,H/2,-0.2],[W*1.6,H,0.1],{r:[31,32]},{res:0.05});
    // sheets of paper side by side, each a touch lighter or darker, a thin shadow where two meet
    const sw=W/8;
    for(let i=-12;i<12;i++){ const x=i*sw, c=rnd();
      S.box([x+sw/2,H/2,(c-0.5)*0.02],[sw/2-0.04,H,0.03],{r:c<0.5?[33]:[34]},{res:0.06}); }
    S.bake();
    return B.finish({cam:{target:[0,H/2,0],dist:10,pitch:0,yaw:0},detail:14});
  }
  function baseboard(W){
    const [B,S]=start(67);
    S.box([0,0.4,0],[W*1.6,0.4,0.1],{r:[36,37,38]},{res:0.03,rd:0.02});
    S.box([0,0.78,0.06],[W*1.6,0.05,0.08],{r:[37,38,39]},{res:0.02,rd:0.02});
    S.bake();
    return B.finish({cam:{target:[0,0.4,0],dist:10,pitch:0,yaw:0},detail:14});
  }
  // a wall lamp: a brass arm out of the wall and a lit shade
  function lamp(){
    const [B,S]=start(68);
    const res={res:0.02};
    S.box([0,2.05,-0.05],[0.45,0.18,0.05],{r:[40,41,42]},{res:0.02,rd:0.03});
    S.tube([[0,2.0,0],[0,1.6,0.25],[0,1.3,0.35]],0.07,0.06,{r:[40,41,42]},res);
    S.lathe([0,0.15,0.35],1.15,t=>0.85-0.5*t,{r:[43,44,45],em:true},res);
    S.lathe([0,0.1,0.35],0.08,[0.86,0.86],{r:[40,41,42]},res);
    S.bake();
    return B.finish({cam:{target:[0,1.1,0],dist:10,pitch:0.15,yaw:0},detail:14});
  }
  // the photo on the wall: a person and a cat, in a wooden frame
  function photo(){
    const [B,S]=start(69);
    const res={res:0.02};
    S.box([0,1.1,0],[1.45,1.1,0.08],{r:[36,37,38,39]},{res:0.025,rd:0.03});
    S.box([0,1.1,0.09],[1.18,0.84,0.01],{r:[48,49]},res);
    S.ball([-0.25,1.42,0.11],[0.14,0.14,0.02],{r:[47,48]},res);
    S.box([-0.25,0.82,0.11],[0.3,0.38,0.012],{r:[47,48]},res);
    S.box([0.62,0.68,0.11],[0.3,0.16,0.012],{r:[46,47]},res);
    S.ball([0.84,0.8,0.11],[0.12,0.11,0.02],{r:[46,47]},res);
    S.bake();
    return B.finish({cam:{target:[0,1.1,0],dist:10,pitch:0,yaw:0},detail:14});
  }
  // the window frame round the hole in the wall
  // the opening is 2W wide and H tall (the hole cut in the wall), its bottom at y 0
  function windowFrame(W,H){
    const [B,S]=start(70);
    const t=0.15, res={res:0.025};
    for(const [cx,cy,hx,hy] of [[0,H+t,W+t,t],[0,-t,W+t,t],[-W-t,H/2,t,H/2+t*2],[W+t,H/2,t,H/2+t*2],[0,H/2,0.06,H/2],[0,H/2,W,0.06]])
      S.box([cx,cy,0],[hx,hy,0.1],{r:[36,37,38,39]},{res:0.025,rd:0.03});
    S.box([0,-t*2-0.05,0.12],[W+t*2.2,0.08,0.2],{r:[37,38,39]},{res:0.025,rd:0.03});
    S.bake();
    return B.finish({cam:{target:[0,H/2,0],dist:10,pitch:0,yaw:0},detail:14});
  }
  return {scissors,popCard,page,boards,kraft,wall,baseboard,lamp,photo,windowFrame};
};
