// Nine from eight sides, for Another Side stage 1 (?lanes): the Ink Studio model (nine8.js) rendered
// at every pose of the 2D set from 8 directions, with the 2D drawing's eyes and whiskers painted on
// where the head's face points land. Directions: 0 right, 1 front-right, 2 front, 3 front-left,
// 4 left, 5 back-left, 6 back, 7 back-right. The game makes the mirrored copies it needs when it loads.
const path=require('path');
module.exports=function(INK,{render},K,makeBuilder,makeSculpt){
  const M=require('./nine8.js')(K,makeBuilder,makeSculpt);
  const RW=64, RH=52, PITCH=0.22, TGT=[-0.19,1.3,0], UPP=0.1;
  const FW=52, FH=40, AX=26, AY=FH-5;                 // the frame, and where the feet's middle goes in it
  const yawOf=k=>k*Math.PI/4;
  const R=(world,yaw)=>render(world,{t:0,w:RW,h:RH,px:1,yaw,pitch:PITCH,ortho:true,target:TGT,transparent:true,dist:UPP*1.5*RH,dither:0});
  const proj=(p,k)=>{ const yw=yawOf(k), r=[Math.cos(yw),0,-Math.sin(yw)], u=[-Math.sin(PITCH)*Math.sin(yw),Math.cos(PITCH),-Math.sin(PITCH)*Math.cos(yw)];
    const d=[p[0]-TGT[0],p[1]-TGT[1],p[2]-TGT[2]];
    return [RW/2+(d[0]*r[0]+d[1]*r[1]+d[2]*r[2])/UPP-0.5, RH/2-(d[0]*u[0]+d[1]*u[1]+d[2]*u[2])/UPP-0.5]; };
  const n=0, POSES={
    idle:{}, idleBlink:{blink:true},
    walk0:{legs:[[1,n],[-1,n-1],[-1,n-1],[1,n]]}, walk1:{legs:[[0,n],[0,n],[0,n],[0,n]],bob:-1,tail:[[-1.95,1.0],[-1.8,1.55]]},
    walk2:{legs:[[-1,n-1],[1,n],[1,n],[-1,n-1]]}, walk3:{legs:[[0,n],[0,n],[0,n],[0,n]],bob:-1,tail:[[-1.95,1.0],[-1.8,1.55]]},
    rise:{legs:[[-2,n],[-2,n],[2,n-2],[2,n-2]],head:[0,-1],tail:[[-2.0,0.75],[-2.45,0.5]]},
    apex:{legs:[[0,n-2],[0,n-2],[0,n-2],[0,n-2]]},
    fall:{legs:[[-1,n+1],[1,n+1],[-1,n+1],[1,n+1]],head:[0,1],tail:[[-1.75,1.45],[-1.45,1.8]]},
    land:{legs:[[-1,n-2],[1,n-2],[-1,n-2],[1,n-2]],bob:2,squash:1,tail:[[-1.85,0.85],[-1.8,1.2]]},
    sit:{sit:true}, sitBlink:{sit:true,blink:true}
  };
  const FACING=[1,1,0,-1,-1,-1,0,1];
  const BLUE=[58,111,216], HI=[255,255,255], LOW=[154,214,255], LID=[0x4d,0x48,0x68], WH=[154,165,200];
  const EYE=[0.57,0.06,0.28];
  function toPx(f){ const px=new Uint8Array(RW*RH*4);
    for(let i=0;i<RW*RH;i++){ px[i*4]=f.rgb[i*3]; px[i*4+1]=f.rgb[i*3+1]; px[i*4+2]=f.rgb[i*3+2]; px[i*4+3]=f.alpha[i]>127?255:0; }
    return px; }
  // the 2D look's rim light: dark fur with nothing above it (or nothing to its left and two above) turns lavender
  function rim(px){ const A=(x,y)=>x>=0&&y>=0&&x<RW&&y<RH&&px[(y*RW+x)*4+3]; const o=px.slice();
    for(let y=0;y<RH;y++) for(let x=0;x<RW;x++){ const i=(y*RW+x)*4; if(!px[i+3]) continue;
      const r=px[i],g=px[i+1],b=px[i+2]; if(Math.max(r,g,b)>0x60||b-r>40) continue;
      if(!A(x,y-1)||(!A(x-1,y)&&!A(x,y-2))){ o[i]=0x4d;o[i+1]=0x48;o[i+2]=0x68; } }
    return o; }
  function pose(name){
    const o=POSES[name];
    const head=o.sit?[0.18,1.78]:[0.86+(o.head?o.head[0]:0)*0.1,1.62-(o.bob||0)*0.1-(o.head?o.head[1]:0)*0.1];
    const Hd=(x,y,z)=>[head[0]+x,head[1]+y,z];
    const world=M.fin(M.nine8(Object.assign({},o,{paintEyes:true})),0);
    // the eye dots: two worlds, each rendered from all 8 sides
    const wL=M.fin(M.nine8(Object.assign({},o,{paintEyes:true,pt:[EYE[0],EYE[1],EYE[2]],ptr:0.05})),0);
    const wR=M.fin(M.nine8(Object.assign({},o,{paintEyes:true,pt:[EYE[0],EYE[1],-EYE[2]],ptr:0.05})),0);
    const out=[];
    for(let k=0;k<8;k++){
      const f=R(world,yawOf(k)), px=rim(toPx(f));
      const op=(x,y)=>x>=0&&y>=0&&x<RW&&y<RH&&px[(y*RW+x)*4+3]>0;
      const put=(x,y,c)=>{ if(x<0||y<0||x>=RW||y>=RH) return; const i=(y*RW+x)*4; px[i]=c[0];px[i+1]=c[1];px[i+2]=c[2];px[i+3]=255; };
      const dot=w=>{ const g=R(w,yawOf(k)); let sx=0,sy=0,c=0;
        for(let i=0;i<RW*RH;i++){ const d=Math.abs(g.rgb[i*3]-f.rgb[i*3])+Math.abs(g.rgb[i*3+1]-f.rgb[i*3+1])+Math.abs(g.rgb[i*3+2]-f.rgb[i*3+2])+Math.abs(g.alpha[i]-f.alpha[i]);
          if(d>30){ sx+=i%RW; sy+=Math.floor(i/RW); c++; } }
        return c?[sx/c,sy/c,c]:null; };
      // whiskers: two a side, only where nothing is drawn, at most 4 pixels after they leave the head
      for(const s of [1,-1]){ const a=proj(Hd(0.6,-0.13,0.2*s),k);
        for(const tip of [Hd(1.08,0.04,0.85*s),Hd(1.0,-0.34,0.8*s)]){ const b=proj(tip,k);
          const m=Math.floor(Math.max(Math.abs(b[0]-a[0]),Math.abs(b[1]-a[1])))+1, pts=[];
          for(let i=0;i<=m;i++){ const x=Math.round(a[0]+(b[0]-a[0])*i/m), y=Math.round(a[1]+(b[1]-a[1])*i/m); if(!pts.some(q=>q[0]===x&&q[1]===y)) pts.push([x,y]); }
          const run=[]; for(const q of pts){ if(!op(q[0],q[1])) run.push(q); else if(run.length) break; }
          for(const q of run.slice(0,4)) put(q[0],q[1],WH); } }
      // eyes: 2 wide and 4 tall with the glint on the top half, or shut: a lid line
      const fc=FACING[k];
      for(const w of [wL,wR]){ const v=dot(w); if(!v||v[2]<2) continue;
        const x0=Math.floor(v[0])-(fc>=0?1:0), y0=Math.round(v[1])-2;
        let cells=o.blink?[[null,null],[null,null],[LID,LID],[null,null]]:[[BLUE,BLUE],[HI,BLUE],[BLUE,BLUE],[LOW,LOW]];
        if(fc<0) cells=cells.map(r=>r.slice().reverse());
        cells.forEach((row,j)=>row.forEach((c,i)=>{ if(c&&op(x0+i,y0+j)) put(x0+i,y0+j,c); })); }
      // crop so the middle of the feet sits at (AX, AY)
      const a=proj([-0.19,0,0],k), ox=Math.round(a[0])-AX, oy=Math.round(a[1])-AY;
      const fr={w:FW,h:FH,px:new Uint8Array(FW*FH*4)}; let lost=0;
      for(let y=0;y<RH;y++) for(let x=0;x<RW;x++){ const i=(y*RW+x)*4; if(!px[i+3]) continue;
        let X=x-ox; const Y=y-oy; if(X<0||Y<0||X>=FW||Y>=FH){ lost++; continue; }
        fr.px.set(px.subarray(i,i+4),(Y*FW+X)*4); }
      if(lost) console.warn('nine8',name,'d'+k,'lost',lost,'px outside the frame');
      out.push(fr);
    }
    return out;
  }
  function all(){ const res={}; for(const name of Object.keys(POSES)){ const t=Date.now(); res[name]=pose(name); console.log('  nine8',name,Date.now()-t,'ms'); } return res; }
  return {all,POSES,FW,FH,AY};
};
