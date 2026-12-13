// Another Side stage 1 (the hallway, no longer paper), its things modelled in Ink Studio:
// the saw blade, the board that swings up, the plank over the gap, the floorboards, the front of the
// floor, the plastered wall, its baseboard, the lamp, the photo and the window frame.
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

  // a round saw blade standing on its edge in the floor, the part above the floor seen as it runs along
  // the lane: steel, its teeth, a ring pressed into it and the brass hub. ph 0, 1, 2 turns it a
  // third of a tooth further each time (clockwise, as it rolls to the right)
  function saw(ph){
    const [B,S]=start(71);
    const n=20, R=1.55, rot=-ph*(Math.PI*2/n)/3, disc=rx(Math.PI/2);
    S.lathe([0,0,-0.05],0.1,R-0.1,{r:[5,6,7,8]},{res:0.02,ax:disc});
    for(let i=0;i<n;i++){ const a=rot+i*Math.PI*2/n;
      S.box([Math.cos(a)*(R-0.05),Math.sin(a)*(R-0.05),0],[0.14,0.085,0.045],{r:[6,7,8]},{res:0.014,ax:rz(a-0.55)}); }
    S.torus([0,0,0.06],R*0.62,0.035,{r:[5,6]},{res:0.014,ax:disc});
    S.lathe([0,0,0],0.16,0.44,{r:[40,41,42]},{res:0.014,ax:disc});
    S.ball([0,0,0.17],[0.15,0.15,0.06],{r:[5,6,7]},{res:0.012});
    S.bake();
    return fin(B,0,[0,0,0]);
  }
  // the board that swings up out of the floor: two dark planks held by iron straps, a nail at each end
  function gate(){
    const [B,S]=start(62);
    const W=1.0, H=7.2, res={res:0.02};
    for(const s of [-1,1]) S.box([s*W/2,H/2,0],[W/2-0.03,H/2,0.12],{r:[36,37,38,39]},{res:0.02,rd:0.02});
    // the grain: darker streaks down each plank
    for(const s of [-1,1]) for(let y=0.5;y<H-0.4;y+=0.9) S.box([s*W/2+((y*7.3)%0.4-0.2),y,0.125],[0.03,0.32,0.005],{r:[36,37]},res);
    for(const y of [0.9,H-0.9]){
      S.box([0,y,0.14],[W-0.02,0.12,0.02],{r:[1,2,3]},res);
      for(const s of [-1,1]) S.ball([s*(W-0.22),y,0.17],[0.06,0.06,0.03],{r:[5,6,7]},{res:0.012});
    }
    S.bake();
    return B.finish({cam:{target:[0,H/2,0],dist:10,pitch:0,yaw:0},detail:14});
  }
  // the plank over the gap, seen from above: three boards side by side across two iron straps
  function plank(){
    const [B,S]=start(63); seed=53;
    const W=6.4, D=3.2, res={res:0.03}, rh=D*2/3;
    S.box([0,-0.12,0],[W,0.06,D],{r:[36]},res);
    for(let r=0;r<3;r++){ const z=-D+rh*(r+0.5), c=rnd();
      S.box([0,0,z],[W-0.03,0.06,rh/2-0.09],{r:c<0.5?[37,38,39]:[36,37,38]},{res:0.03,rd:0.02});
      for(let k=0;k<3;k++){ const x=(rnd()-0.5)*W*1.4; S.box([x,0.062,z+(rnd()-0.5)*rh*0.5],[W*0.12+c*0.4,0.004,0.02],{r:[37,38]},res); }
    }
    for(const s of [-1,1]){ const x=s*(W-0.9);
      S.box([x,0.08,0],[0.16,0.02,D-0.04],{r:[1,2,3]},res);
      for(let r=0;r<3;r++) S.ball([x,0.11,-D+rh*(r+0.5)],[0.07,0.03,0.07],{r:[5,6,7]},{res:0.012});
    }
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
  // the front of the floor: a light nosing along the top, then the boards of the floor's side
  function front(W){
    const [B,S]=start(65); seed=17;
    const res={res:0.03};
    S.box([0,-1.2,0],[W*1.6,1.2,0.1],{r:[20,21]},res);
    S.box([0,-0.09,0.14],[W*1.6,0.09,0.04],{r:[23,24,25]},{res:0.02,rd:0.02});
    // boards of one stretch W long, the same stretch again either side, so the tile repeats sideways
    for(const [y,hy] of [[-0.55,0.33],[-1.3,0.36],[-2.05,0.33]]){
      let x=-rnd()*2; const list=[];
      while(x<W){ const bw=Math.min(2.2+rnd()*2.2,W-x); list.push([x,bw,Math.floor(rnd()*2),rnd()]); x+=bw; }
      for(const rep of [-W,0,W]) for(const [bx,bw,c,g] of list){ const cx=-W/2+bx+bw/2+rep;
        S.box([cx,y,0.12],[bw/2-0.03,hy,0.02],{r:[21+c,22+c,23+c]},{res:0.025,rd:0.01});
        S.box([cx+(g-0.5)*bw*0.4,y+(g-0.5)*hy,0.142],[bw*0.18,0.015,0.004],{r:[21+c,22+c]},{res:0.02}); }
    }
    S.bake();
    return B.finish({cam:{target:[0,-1,0],dist:10,pitch:0,yaw:0},detail:14});
  }
  // the hallway wall: smooth plaster, a little uneven where it was laid on; the tile repeats both ways
  function plaster(W,H){
    const [B,S]=start(66); seed=31;
    S.box([0,H/2,-0.2],[W*1.6,H,0.1],{r:[33,34]},{res:0.05});
    for(let i=0;i<14;i++){ const x=(rnd()-0.5)*W, y=rnd()*H, rx=0.9+rnd()*1.2, ry=0.5+rnd()*0.6, c=rnd()<0.5?[33,34]:[34];
      for(const dx of [-W,0,W]) for(const dy of [-H,0,H]) S.ball([x+dx,y+dy,-0.13],[rx,ry,0.015],{r:c},{res:0.08}); }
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
  return {saw,gate,plank,boards,front,plaster,baseboard,lamp,photo,windowFrame};
};
