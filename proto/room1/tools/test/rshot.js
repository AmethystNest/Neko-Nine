// snapshots of proto/room1: jsdom + headless-gl. usage: node rshot.js ROOT OUTPREFIX 'script'  (script uses R, shot(name), run(sec))
const fs=require('fs'), path=require('path');
const load=require('./shot.js');
const NC=require('@napi-rs/canvas');
const GL=require('gl');
(async()=>{
  const [root,out,script]=process.argv.slice(2);
  const W=+(process.env.W||844), H=+(process.env.H||390);
  const P=load(root,{w:W,h:H});
  const w=P.w;
  const gl=GL(W,H,{preserveDrawingBuffer:true,antialias:false});
  const orig=gl.texImage2D.bind(gl);
  gl.texImage2D=function(...a){
    if(a.length===6 && a[5] && !ArrayBuffer.isView(a[5])){
      const src=a[5]; let nc=src.__nc||src.__img||src; if(src instanceof w.HTMLCanvasElement){ src.getContext('2d'); nc=src.__nc; }
      const cw=nc.width, ch=nc.height; const tc=NC.createCanvas(cw,ch); tc.getContext('2d').drawImage(nc,0,0); const d=tc.getContext('2d').getImageData(0,0,cw,ch).data;
      const flip=gl.__flipY, o=new Uint8Array(cw*ch*4);
      for(let y=0;y<ch;y++) o.set(d.subarray((flip?ch-1-y:y)*cw*4,((flip?ch-1-y:y)+1)*cw*4),y*cw*4);
      return orig(a[0],a[1],a[2],cw,ch,0,a[3],a[4],o);
    }
    return orig(...a);
  };
  const ps=gl.pixelStorei.bind(gl);
  gl.pixelStorei=function(p,v){ if(p===0x9240){ gl.__flipY=!!v; return ps(p,false); } if(p===0x9241) return ps(p,false); return ps(p,v); };
  const conv=a=>{ if(a&&typeof a==='object'&&ArrayBuffer.isView(a)&&!(a instanceof Object)){ const C=global[a.constructor.name]; return C?new C(a):a; } return a; };
  const pg=new Proxy(gl,{get(t,k){ const v=t[k]; if(typeof v==='function'){ if(k==='readPixels') return v.bind(t); return (...a)=>v.apply(t,a.map(conv)); } return v; }});
  const fake={width:W,height:H,style:{},addEventListener(){},removeEventListener(){},getContext(){return pg;}};
  const tmp=NC.createCanvas(W,H);
  let last=null;
  w.__ROOM_GL=()=>({canvas:fake,gl:pg,blit(o,cw,ch){
    const px=new Uint8Array(W*H*4); gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,px);
    const id=tmp.getContext('2d').createImageData(W,H);
    for(let y=0;y<H;y++) id.data.set(px.subarray((H-1-y)*W*4,(H-y)*W*4),y*W*4);
    tmp.getContext('2d').putImageData(id,0,0); last=tmp;
  }});
  await new Promise(r=>setTimeout(r,50));
  const R=w.NEKO_ROOM;
  if(!R||!R.ready){ console.log('not ready',P.errs.join('\n')); process.exit(1); }
  const shot=name=>{ R.draw(); fs.writeFileSync(out+name+'.png',last.toBuffer('image/png')); console.log('saved',out+name+'.png'); };
  const run=(sec,fn)=>{ const n=Math.round(sec*120); for(let i=0;i<n;i++){ if(fn) fn(i/120); R.sim(1/120); } };
  R.start(); R.msg=null; w.NEKO_PRESENT.setHud(true);
  eval(script||(process.env.PLAY?require("fs").readFileSync(process.env.PLAY,"utf8"):"shot(\"a\")"));
  console.log(P.errs.filter(e=>!/WebGL context/.test(e)).slice(0,10).join('\n'));
})();
