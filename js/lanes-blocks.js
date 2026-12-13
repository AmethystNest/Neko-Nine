// nekoNine: Another Side stage 1 built from three.js blocks (prototype B).
// The hallway, its floor, the wooden gates, the bridges over the gaps, the saw blade and the door are
// real 3D shapes made of boxes. The game's three.js is a small subset with no lights, so the light is
// worked out here once per corner (a key light in three bands, the night's colour, and a warm pool
// round each lamp) and kept as the shapes' colours, with their edges inked in. Nine stays the 8-way
// pixel sprite of js/ink-stage1.js. Only the look: every position, size and timing comes from the same
// entities as the drawn version, so play and hit boxes are unchanged. Loaded after js/lanes.js; used
// when stage 1's Ink Studio sheet is in (lanes.js sets this.blk).
(function(){
'use strict';
const L=window.NEKO_LANES, E=window.NEKO_ENGINE;
if(!L||!E) return;
const G=E.G, WH=E.WH;
const ZW=-130, ZM=-45, ZF=40, LZ=[(ZM+ZF)/2,(ZW+ZM)/2], PADW=260, TAU=Math.PI*2;
const laneZ=t=>LZ[0]+(LZ[1]-LZ[0])*t;
function hsh(i){ const x=Math.sin(i*127.1+311.7)*43758.5453; return x-Math.floor(x); }

// ---------------------------------------------------------------- light, worked out per corner
const KEY=(()=>{ const v=[-0.45,0.8,0.9], l=Math.hypot(...v); return v.map(x=>x/l); })();
const NIGHT=[0.84,0.82,1.0], LAMP_R=430;
// lamps: [x,y,z] in the scene
function shade(px,py,pz,nx,ny,nz,lamps){
  const d=nx*KEY[0]+ny*KEY[1]+nz*KEY[2], tone=d>0.5?1:d>0.15?0.78:0.58;
  let k=0;
  for(const p of lamps){
    const dx=p[0]-px, dy=p[1]-py, dz=p[2]-pz, dist=Math.hypot(dx,dy,dz)||1;
    if(dist>=LAMP_R) continue;
    const f=1-dist/LAMP_R, nd=(nx*dx+ny*dy+nz*dz)/dist;
    k+=1.7*f*f*Math.max(0.2,nd);
  }
  // the lamps' light in steps too, so it reads as drawn
  k=Math.round(k/0.1)*0.1;
  return [tone*NIGHT[0]+k,tone*NIGHT[1]+k*0.76,tone*NIGHT[2]+k*0.42];
}

// boxes (and quads) gathered into one geometry, each with its own colour; edges kept apart
function Geo(){ this.p=[]; this.n=[]; this.c=[]; this.e=[]; }
// each face: its normal and its corners (unit box), counter-clockwise seen from outside
const FACES=[
  [[0,0,1],[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]],
  [[0,0,-1],[[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]]],
  [[1,0,0],[[1,-1,1],[1,-1,-1],[1,1,-1],[1,1,1]]],
  [[-1,0,0],[[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]]],
  [[0,1,0],[[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]]],
  [[0,-1,0],[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]]]
];
const EDGES=[[0,1],[1,3],[3,2],[2,0],[4,5],[5,7],[7,6],[6,4],[0,4],[1,5],[2,6],[3,7]];
// faces by index: 0 front, 1 back, 2 right, 3 left, 4 top, 5 bottom
Geo.prototype.box=function(cx,cy,cz,sx,sy,sz,col,edge,only){
  const hx=sx/2, hy=sy/2, hz=sz/2;
  FACES.forEach(([n,q],fi)=>{
    if(only&&!only.includes(fi)) return;
    for(const t of [0,1,2,0,2,3]){ const c=q[t]; this.p.push(cx+c[0]*hx,cy+c[1]*hy,cz+c[2]*hz); this.n.push(n[0],n[1],n[2]); this.c.push(col.r,col.g,col.b); }
  });
  if(edge){ const v=i=>[cx+(i&1?hx:-hx),cy+(i&2?hy:-hy),cz+(i&4?hz:-hz)];
    for(const [a,b] of EDGES) this.e.push(...v(a),...v(b)); }
  return this;
};
// a flat face looking at the camera (+z)
Geo.prototype.quad=function(cx,cy,cz,sx,sy,col){ return this.box(cx,cy,cz,sx,sy,0,col,false,[0]); };
// colours with the light in them; o: where the geometry will stand
Geo.prototype.make=function(T3,lamps,o){
  const g=new T3.BufferGeometry(), c=new Float32Array(this.c.length);
  for(let i=0;i<this.p.length;i+=3){
    const s=shade(this.p[i]+o[0],this.p[i+1]+o[1],this.p[i+2]+o[2],this.n[i],this.n[i+1],this.n[i+2],lamps);
    c[i]=this.c[i]*s[0]; c[i+1]=this.c[i+1]*s[1]; c[i+2]=this.c[i+2]*s[2];
  }
  g.setAttribute('position',new T3.BufferAttribute(new Float32Array(this.p),3));
  g.setAttribute('color',new T3.BufferAttribute(c,3));
  return g;
};

Object.assign(L,{
  blkWall:false, blkSolid:true,
  bc(h){ const m=this.bcc||(this.bcc={}); return m[h]||(m[h]=new this.T3.Color(h)); },
  bmix(a,b,k){ return this.bc(a).clone().lerp(this.bc(b),k); },
  vmat(o){ return this.mat(Object.assign({vertexColors:true},o)); },
  edgeMat(){ return this.blkEdge||(this.blkEdge=this.keep(new this.T3.LineBasicMaterial({color:this.bc('#1a110a')}))); },
  lines(arr){ const T3=this.T3, g=new T3.BufferGeometry(); g.setAttribute('position',new T3.BufferAttribute(new Float32Array(arr),3)); return new T3.LineSegments(this.keep(g),this.edgeMat()); },
  // a mesh from a Geo, lit where it will stand (at), with its edges inked in
  bmesh(geo,mat,at,lamps){
    const T3=this.T3, o=at||[0,0,0], m=new T3.Mesh(this.keep(geo.make(T3,lamps||this.lamps3,o)),mat||this.vmat());
    if(geo.e.length) m.add(this.lines(geo.e));
    m.position.set(o[0],o[1],o[2]);
    return m;
  },
  // ---------------------------------------------------------------- the room
  blkHall(w,W){
    const T3=this.T3, S=this.scene, I=this.inkS;
    this.bcc={}; this.blkEdge=null;
    this.lamps3=this.hallLamps(W).map(lx=>[lx,-200,ZW+40]);
    const wall=new Geo(), wood=new Geo(), wx0=-PADW-40, wx1=W+PADW+40, y0=-360;
    // plaster, in small pieces so the lamps' light can pool on it, darker up toward the ceiling,
    // with a hole for the window
    const hx0=634, hx1=734, hy0=162, hy1=254, wTop=G-118;
    const cuts=(a,b,st,extra)=>{ const o=new Set(extra); for(let v=a;v<b;v+=st) o.add(v); o.add(b); return [...o].filter(v=>v>=a&&v<=b).sort((p,q)=>p-q); };
    const XS=cuts(wx0,wx1,24,[hx0,hx1]), YS=cuts(y0,wTop,24,[hy0,hy1]);
    for(let yi=0;yi<YS.length-1;yi++) for(let xi=0;xi<XS.length-1;xi++){
      const xa=XS[xi], xb=XS[xi+1], ya=YS[yi], yb=YS[yi+1];
      if(xb>hx0&&xa<hx1&&yb>hy0&&ya<hy1) continue;
      const k=Math.max(0,Math.min(1,(wTop-(ya+yb)/2)/(wTop-y0)));
      const v=hsh(Math.floor(xa/24)*3.1+Math.floor(ya/24)*7.7)*0.05;
      wall.quad((xa+xb)/2,-(ya+yb)/2,ZW,xb-xa,yb-ya,this.bmix('#a3968f','#2c2840',Math.min(1,0.08+k*1.1+v)));
    }
    // wainscot: panels between rails and stiles, a baseboard, a picture rail higher up, the cornice
    const rail='#6a4429', pan='#7d5434', st='#5e3b22', ph0=wTop+8, ph1=G-16;
    wood.box((wx0+wx1)/2,-(wTop+4),ZW+3,wx1-wx0,8,6,this.bc(rail),true);
    for(let x=wx0;x<wx1;x+=24) wood.quad(x+12,-(ph0+ph1)/2,ZW+0.5,24,ph1-ph0,this.bc(pan));
    for(let x=wx0;x<wx1;x+=88) wood.box(x,-(ph0+ph1)/2,ZW+2.5,10,ph1-ph0,5,this.bc(st),true);
    for(let x=wx0+44;x<wx1;x+=88){ const ph=ph1-ph0-24; wood.box(x,-(ph0+12+ph/2),ZW+1.8,62,ph,2.2,this.bmix(pan,'#a0703f',0.35),true); }
    wood.box((wx0+wx1)/2,-(G-9),ZW+4,wx1-wx0,18,8,this.bc('#4a2d19'),true);
    wood.box((wx0+wx1)/2,-(G-19),ZW+6,wx1-wx0,3,10,this.bc('#86593a'));
    wood.box((wx0+wx1)/2,-120,ZW+2,wx1-wx0,6,4,this.bc('#5a3820'),true);
    wood.box((wx0+wx1)/2,-(y0+14),ZW+8,wx1-wx0,28,16,this.bc('#3e2a1c'),true);
    S.add(this.bmesh(wall)); S.add(this.bmesh(wood));
    this.blkFixtures(W);
    this.floorMats=[0,1].map(l=>{ const m=this.vmat(); m.userData.base=new T3.Color(1,1,1); this.laneTops[l].push(m); return m; });
  },
  // what hangs on the hall's wall, in 3D: the window's frame with the night behind it, the photo in its
  // frame and the lamps. Used by the block room, and on its own over the drawn wall of version A
  blkFixtures(W){
    const T3=this.T3, S=this.scene, I=this.inkS, hx0=634, hx1=734, hy0=162, hy1=254;
    if(!this.lamps3){ this.bcc={}; this.blkEdge=null; this.lamps3=this.hallLamps(W).map(lx=>[lx,-200,ZW+40]); }
    // the window: the night behind, a deep frame, a sash and a sill
    {
      const sky=document.createElement('canvas'); sky.width=240; sky.height=200; const kg=sky.getContext('2d'), gr=kg.createLinearGradient(0,0,0,200);
      gr.addColorStop(0,'#141634'); gr.addColorStop(1,'#33305e'); kg.fillStyle=gr; kg.fillRect(0,0,240,200);
      for(let i=0;i<70;i++){ kg.fillStyle='rgba(255,248,220,'+(0.35+hsh(i)*0.6)+')'; kg.fillRect(hsh(i*3.1)*240|0,hsh(i*7.7)*200|0,hsh(i*5.3)<0.2?2:1,hsh(i*5.3)<0.2?2:1); }
      kg.fillStyle='#fff1c0'; kg.beginPath(); kg.arc(126,52,12,0,TAU); kg.fill(); kg.fillStyle='#1d1d42'; kg.beginPath(); kg.arc(132,48,11,0,TAU); kg.fill();
      const sm=new T3.Mesh(this.unitPlane,this.mat({map:this.tex(sky,false)})); sm.scale.set(240,200,1); sm.position.set(684,-208,ZW-40); S.add(sm);
      const f=new Geo(), fc=this.bc('#4b2f1c'), fl=this.bc('#6d4529'), d=40, z=ZW-d/2+6;
      f.box(684,-(hy0-5),ZW+2,hx1-hx0+20,10,8,fc,true); f.box(684,-(hy1+4),ZW+4,hx1-hx0+28,8,16,fl,true);
      f.box(hx0-5,-(hy0+hy1)/2,ZW+2,10,hy1-hy0+10,8,fc,true); f.box(hx1+5,-(hy0+hy1)/2,ZW+2,10,hy1-hy0+10,8,fc,true);
      // the reveal, so the wall reads as thick
      f.box(hx0+2,-(hy0+hy1)/2,z,4,hy1-hy0,d,this.bc('#cbbd9e')); f.box(hx1-2,-(hy0+hy1)/2,z,4,hy1-hy0,d,this.bc('#b3a585'));
      f.box(684,-(hy0+2),z,hx1-hx0,4,d,this.bc('#9c8f72')); f.box(684,-(hy1-2),z,hx1-hx0,4,d,this.bc('#d8caa8'));
      const sz=ZW-22; f.box(684,-(hy0+hy1)/2,sz,4,hy1-hy0,4,fc,true); f.box(684,-(hy0+hy1)/2,sz,hx1-hx0,4,4,fc,true);
      S.add(this.bmesh(f));
    }
    // the photo: a wooden frame and the picture in it
    {
      const x=199, y=227, f=new Geo(), fc=this.bc('#3a2416');
      f.box(x,-(y-20),ZW+3,58,4,6,fc,true); f.box(x,-(y+20),ZW+3,58,4,6,fc,true); f.box(x-27,-y,ZW+3,4,44,6,fc,true); f.box(x+27,-y,ZW+3,4,44,6,fc,true);
      S.add(this.bmesh(f));
      const pc=document.createElement('canvas'); pc.width=50; pc.height=36; const g=pc.getContext('2d'); g.imageSmoothingEnabled=false;
      if(I&&I.photo) g.drawImage(I.photo,-(I.photo.width-50)/2,-(I.photo.height-36)/2);
      else{ g.fillStyle='#efe4cc'; g.fillRect(0,0,50,36); }
      const pm=new T3.Mesh(this.unitPlane,this.mat({map:this.tex(pc),color:this.bc('#e8dcc8')})); pm.scale.set(50,36,1); pm.position.set(x,-y,ZW+1); S.add(pm);
    }
    // the lamps: a plate on the wall, an arm, a shade lit from inside and the bulb
    {
      const bulb=this.mat({color:this.bc('#fff4cf')}), shadeM=this.mat({color:this.bc('#f6dc9c'),side:2});
      const sg=this.keep(new T3.CylinderGeometry(8,16,20,10,1,true));
      for(const lx of this.hallLamps(W)){
        const a=new Geo(); a.box(lx,-172,ZW+2,12,18,4,this.bc('#7a5a26'),true); a.box(lx,-168,ZW+12,4,4,20,this.bc('#8c6a2c'),true); a.box(lx,-177,ZW+22,4,10,4,this.bc('#8c6a2c'),true);
        S.add(this.bmesh(a,null,null,[]));
        const s=new T3.Mesh(sg,shadeM); s.position.set(lx,-192,ZW+22); S.add(s);
        const rp=[]; for(let k=0;k<10;k++){ const a0=k/10*TAU, a1=(k+1)/10*TAU; rp.push(Math.sin(a0)*16,-10,Math.cos(a0)*16,Math.sin(a1)*16,-10,Math.cos(a1)*16, Math.sin(a0)*8,10,Math.cos(a0)*8,Math.sin(a1)*8,10,Math.cos(a1)*8); }
        s.add(this.lines(rp));
        const b=new T3.Mesh(this.unitBox,bulb); b.scale.set(8,6,8); b.position.set(lx,-200,ZW+22); S.add(b);
      }
    }
  },
  // ---------------------------------------------------------------- the floor
  // a stretch of floor: boards on top in three rows, a nosing along the front, boards down the front
  // and the dark under it; centred like lanes.js's block() so the same code can move it
  blkFloorGeo(x,w,lane,top0){
    const h=WH+420-top0, d=ZF-ZM, g=new Geo(), ty=h/2;
    const pal=['#a87446','#b57f4e','#9c6a40','#c08a56','#a26f43'];
    g.box(0,-3,0,w,h-6,d,this.bc('#1c110a'),false,[4]);
    const rows=3, rd=d/rows;
    for(let r=0;r<rows;r++){
      let xx=-w/2-((Math.abs(x)*7+r*53)%97), n=0;
      while(xx<w/2){ const Lb=58+hsh(x*0.01+r*17+n*3.7)*80, a=Math.max(-w/2,xx), b=Math.min(w/2,xx+Lb-1.5);
        if(b-a>1){ const c=this.bmix(pal[Math.floor(hsh(r*31+n*7+x*0.13)*pal.length)],'#3a2414',lane?0.1:0);
          // in short lengths along the board, so the light can change along it
          for(let s=a;s<b-0.01;s+=32){ const e=Math.min(b,s+32); g.box((s+e)/2,ty-3,-d/2+rd*r+rd/2,e-s,6,rd-1.6,c,false,s===a?[4,3,0]:e>=b-0.01?[4,2,0]:[4,0]); } }
        xx+=Lb; n++; }
    }
    // the nosing, and the boards down the front
    for(let s=-w/2;s<w/2-0.01;s+=32){ const e=Math.min(w/2,s+32); g.box((s+e)/2,ty-4,d/2-2,e-s,8,6,this.bc('#c08b57'),false,[0,4]); }
    for(let r=0;r<2;r++){ let xx=-w/2-((Math.abs(x)*3+r*41)%113), n=0;
      while(xx<w/2){ const Lb=90+hsh(x*0.02+r*9+n*5.1)*70, a=Math.max(-w/2,xx), b=Math.min(w/2,xx+Lb-1.5);
        if(b-a>1) g.box((a+b)/2,ty-8-10-r*20,d/2+0.6,b-a,18.5,1.2,this.bmix(r?'#5e3d23':'#74502f','#2a190e',hsh(n+r*7)*0.25),false,[0]);
        xx+=Lb; n++; } }
    g.box(0,ty-48-30,d/2+0.4,w,60,0.8,this.bc('#2c1c10'),false,[0]);
    g.box(0,-3,d/2+0.2,w,h-6,0.2,this.bc('#0c0705'),false,[0]);
    // the ends, where the floor stops at a gap: the boards' cut ends, dark further down
    for(const sx of [-1,1]){ g.box(sx*(w/2-1),ty-14,0,2,16,d,this.bc('#7a4e2c'),false,[sx<0?3:2]); g.box(sx*(w/2-1),-3-14,0,2,h-6-28,d,this.bc('#140c07'),false,[sx<0?3:2]); }
    return g;
  },
  blkFloor(x,w,lane,y){
    const top0=y===undefined?G:y, h=WH+420-top0, at=[x+w/2,-(top0+h/2),lane?(ZW+ZM)/2:(ZM+ZF)/2];
    return this.bmesh(this.blkFloorGeo(x,w,lane,top0),this.floorMats[lane?1:0],at);
  },
  // ---------------------------------------------------------------- the moving things
  blkEnt(e,i,w){
    const T3=this.T3, S=this.scene;
    if(e.kind==='popup'){
      // a wooden gate: two planks, iron straps and nails; it comes up out of a slot in the floor
      const wd=e.w+2, h=e.h, dz=12;
      for(const c of e.C){
        const l=c.lane, z=laneZ(l), g=new Geo();
        for(const s of [-1,1]){ const col=s<0?'#6f4426':'#7d4f2e';
          g.box(s*wd/4,0,0,wd/2-1,h,dz,this.bc(col),true);
          for(let k=0;k<3;k++){ const gx=s*wd/4+(hsh(k+s*5+i)*0.7-0.35)*wd/2, gl=h*(0.25+hsh(k*3+i)*0.4), gy=(hsh(k*7+s+i)-0.5)*(h-gl);
            g.box(gx,gy,dz/2+0.3,1.5,gl,0.6,this.bc('#4e2e18'),false,[0]); } }
        for(const fy of [0.3,-0.3]){ g.box(0,fy*h,0,wd+2,7,dz+3,this.bc('#4a4b54'),true);
          for(const nx of [-wd/2+6,-wd/4,wd/4,wd/2-6]) g.box(nx,fy*h,dz/2+2,3,3,1.5,this.bc('#a3a8b2'),false,[0,4]); }
        // lit as it stands when it is up
        const m=this.bmesh(g,null,[e.x+e.w/2,-G+h/2,z]); S.add(m);
        const slot=new T3.Mesh(this.unitBox,this.col('#120a06')); slot.scale.set(wd+6,1,dz+6); slot.position.set(e.x+e.w/2,-G+0.2,z); S.add(slot);
        this.dyn.push(w=>{ const e=w.ents[i]; if(!e) return; const p=e.pose(l), r=e.h*Math.sin(p.a*Math.PI/2), sh=p.shake?Math.sin(w.t*70)*2:0;
          slot.position.x=e.x+e.w/2+sh; m.visible=r>0.5; if(!m.visible) return;
          m.position.set(e.x+e.w/2+sh,-G+r-e.h/2,z); });
      }
      return true;
    }
    if(e.kind==='flippage'){
      // a little bridge of three boards held by two iron straps; it turns over between the lanes
      const d=ZF-ZM, g=new Geo(), bw=e.w, bd=(d-2)/3;
      for(let k=0;k<3;k++) g.box(0,0,-(d-2)/2+bd*k+bd/2,bw,12,bd-1.4,this.bc(['#8a5c37','#7a5132','#94643c'][k]),true);
      for(const sx of [-1,1]){ g.box(sx*(bw/2-14),0,0,8,14.5,d-1,this.bc('#4a4b54'),true);
        for(const k of [0,1,2]) for(const sy of [1,-1]) g.box(sx*(bw/2-14),sy*7.6,-(d-2)/2+bd*k+bd/2,3,1.4,3,this.bc('#a3a8b2'),false,[4,5]); }
      const pv=new T3.Mesh(); S.add(pv);
      // lit as it lies; turned over, the same light goes with it
      const m=this.bmesh(g,null,null,[]); pv.add(m);
      this.dyn.push(w=>{ const e=w.ents[i]; if(!e) return; const t=e.turn(), th=t.from===0?-Math.PI*t.a:-Math.PI*(1-t.a);
        pv.position.set(e.x+e.w/2,-G,ZM); pv.rotation.x=th; m.position.set(0,-7,d/2); });
      return true;
    }
    if(e.kind==='scissors'){
      // the floor it cuts: in short pieces, so a cut takes pieces away instead of squeezing the boards
      const PW=60;
      e.F.forEach((f,k)=>{
        const ps=[]; for(let a=f.a;a<f.b-0.5;a+=PW){ const b=Math.min(f.b,a+PW), m=this.blkFloor(a,b-a,f.lane,G); S.add(m); ps.push({a,b,m,base:m.position.y,z:m.position.z}); }
        this.dyn.push(w=>{ const e=w.ents[i]; if(!e) return; const s=e.F[k], cut=s.on===false?f.b:s.x;
          for(const p of ps){ if(p.b<=cut+0.01){ p.m.visible=false; continue; } p.m.visible=true; const a=Math.max(p.a,cut), ww=p.b-a; p.m.scale.x=ww/(p.b-p.a); p.m.position.set(a+ww/2,p.base,p.z); } });
      });
      this.blkSaw(e,i);
      return true;
    }
    return false;
  },
  // the saw blade: steel with twenty teeth, a darker inner disc, three slots and a brass hub. The game's
  // three.js has no clipping, so the blade is made again each frame, turned and cut off at the floor,
  // as a fan round a point above the floor
  blkSaw(e,i){
    const T3=this.T3, S=this.scene, R=31, CY=12, MAXV=6000, MAXL=800;
    const pos=new Float32Array(MAXV*3), col=new Float32Array(MAXV*3), lp=new Float32Array(MAXL*3);
    const geo=this.keep(new T3.BufferGeometry()); geo.setAttribute('position',new T3.BufferAttribute(pos,3)); geo.setAttribute('color',new T3.BufferAttribute(col,3));
    const lg=this.keep(new T3.BufferGeometry()); lg.setAttribute('position',new T3.BufferAttribute(lp,3));
    const m=new T3.Mesh(geo,this.vmat()), ln=new T3.LineSegments(lg,this.edgeMat()); m.frustumCulled=ln.frustumCulled=false; m.add(ln); S.add(m);
    // outlines at rest, round the blade's middle
    const teeth=[]; for(let t=0;t<20;t++){ const a0=t/20*TAU, a1=(t+0.55)/20*TAU; teeth.push([Math.cos(a0)*(R-5),Math.sin(a0)*(R-5)],[Math.cos(a1)*R,Math.sin(a1)*R],[Math.cos(a1+0.03)*(R-5.5),Math.sin(a1+0.03)*(R-5.5)]); }
    const circ=(r,n)=>{ const o=[]; for(let k=0;k<n;k++){ const a=k/n*TAU; o.push([Math.cos(a)*r,Math.sin(a)*r]); } return o; };
    const slot=a=>{ const c=Math.cos(a), s=Math.sin(a); return [[-4.5,-1.3],[4.5,-1.3],[4.5,1.3],[-4.5,1.3]].map(([x,y])=>[12*c+x*c-y*s,12*s+x*s+y*c]); };
    const layers=[
      {pts:teeth,z:1.5,col:this.bc('#c6ccd6'),side:true,ink:true},
      {pts:circ(19,28),z:1.9,col:this.bc('#939ba7'),ink:true},
      ...[0,1,2].map(k=>({pts:slot(k/3*TAU),z:2.0,col:this.bc('#4f5560'),mid:true})),
      {pts:circ(7,16),z:3.4,col:this.bc('#c79a3e'),side:true,ink:true},
      {pts:circ(2.4,8),z:3.6,col:this.bc('#2a2016'),mid:true}
    ];
    // a polygon cut to y >= y0 (in the blade's own place)
    const clipY=(P,y0)=>{ const o=[]; for(let k=0;k<P.length;k++){ const a=P[k], b=P[(k+1)%P.length], ia=a[1]>=y0, ib=b[1]>=y0;
      if(ia) o.push(a); if(ia!==ib){ const t=(y0-a[1])/(b[1]-a[1]); o.push([a[0]+(b[0]-a[0])*t,y0]); } } return o; };
    const front=shade(0,0,0,0,0,1,[]);
    this.dyn.push(w=>{ const e=w.ents[i]; if(!e) return; m.visible=e.st!=='idle'; if(!m.visible) return;
      m.position.set(e.x-14,-(G-CY),laneZ(e.laneT()));
      const ang=-e.snip*16, c=Math.cos(ang), s=Math.sin(ang), y0=-CY+0.5;
      let v=0, l=0;
      const put=(x,y,z,cl,k)=>{ if(v>=MAXV) return; const j=v*3; pos[j]=x; pos[j+1]=y; pos[j+2]=z; col[j]=cl.r*k[0]; col[j+1]=cl.g*k[1]; col[j+2]=cl.b*k[2]; v++; };
      const line=(a,b,z)=>{ if(l>=MAXL-1) return; const j=l*3; lp[j]=a[0]; lp[j+1]=a[1]; lp[j+2]=z; lp[j+3]=b[0]; lp[j+4]=b[1]; lp[j+5]=z; l+=2; };
      for(const Ly of layers){
        const P=clipY(Ly.pts.map(([x,y])=>[x*c-y*s,x*s+y*c]),y0); if(P.length<3) continue;
        let ctr=[0,Math.max(0,y0+0.01)];
        if(Ly.mid){ ctr=[P.reduce((q,p)=>q+p[0],0)/P.length,P.reduce((q,p)=>q+p[1],0)/P.length]; }
        for(let k=0;k<P.length;k++){ const a=P[k], b=P[(k+1)%P.length], cutEdge=Math.abs(a[1]-y0)<1e-3&&Math.abs(b[1]-y0)<1e-3;
          put(ctr[0],ctr[1],Ly.z,Ly.col,front); put(a[0],a[1],Ly.z,Ly.col,front); put(b[0],b[1],Ly.z,Ly.col,front);
          if(Ly.side&&!cutEdge){
            const nx=b[1]-a[1], ny=a[0]-b[0], nl=Math.hypot(nx,ny)||1, k2=shade(0,0,0,nx/nl,ny/nl,0,[]);
            put(a[0],a[1],Ly.z,Ly.col,k2); put(a[0],a[1],-Ly.z,Ly.col,k2); put(b[0],b[1],-Ly.z,Ly.col,k2);
            put(a[0],a[1],Ly.z,Ly.col,k2); put(b[0],b[1],-Ly.z,Ly.col,k2); put(b[0],b[1],Ly.z,Ly.col,k2);
          }
          if(Ly.ink&&!cutEdge) line(a,b,Ly.z+0.05);
        }
      }
      geo.setDrawRange(0,v); lg.setDrawRange(0,l);
      geo.attributes.position.needsUpdate=true; geo.attributes.color.needsUpdate=true; lg.attributes.position.needsUpdate=true;
    });
  },
  // the door at the end of the hall, in the wall
  blkDoor(w){
    const x=w.goal.x, dw=56, dh=112, g=new Geo(), fc=this.bc('#4a2e1a'), pc=this.bc('#8a5832');
    g.box(x,-(G-dh/2),ZW+2,dw,dh,4,pc,true);
    g.box(x-dw/2-4,-(G-dh/2-3),ZW+4,8,dh+6,8,fc,true); g.box(x+dw/2+4,-(G-dh/2-3),ZW+4,8,dh+6,8,fc,true); g.box(x,-(G-dh-4),ZW+4,dw+16,8,8,fc,true);
    g.box(x,-(G-dh*0.72),ZW+4.6,dw-16,dh*0.34,1.4,this.bc('#9a6638'),true); g.box(x,-(G-dh*0.3),ZW+4.6,dw-16,dh*0.36,1.4,this.bc('#9a6638'),true);
    g.box(x+dw/2-9,-(G-dh*0.5),ZW+6,5,5,4,this.bc('#d0a54a'),true);
    this.scene.add(this.bmesh(g));
    const m=new this.T3.Mesh(this.unitBox,this.mat({color:this.bc('#ffd98a')})); m.scale.set(dw-6,1.2,2); m.position.set(x,-(G-0.6),ZW+4.5); this.scene.add(m);
  }
});
})();
