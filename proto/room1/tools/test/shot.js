// jsdom loader for nekoNine snapshots: load(root,{query,dpr,seed,w,h}) -> {w,step(n),save(out),errs}
const fs=require('fs'), path=require('path');
const {JSDOM,VirtualConsole}=require('jsdom');
const NC=require('@napi-rs/canvas');
module.exports=function(root,opts={}){
  const W=opts.w||844,H=opts.h||390,dpr=opts.dpr||1;
  const errs=[];
  const vc=new VirtualConsole();
  vc.on('jsdomError',e=>errs.push('jsdom: '+(e.stack||e)));
  vc.on('error',(...a)=>errs.push('err: '+a.map(x=>x&&x.stack||x).join(' ')));
  let html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const scripts=[...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1]);
  html=html.replace(/<script[\s\S]*?<\/script>/g,'');
  const dom=new JSDOM(html,{url:'http://localhost/'+(opts.query||''),runScripts:'outside-only',pretendToBeVisual:false,virtualConsole:vc});
  const w=dom.window;
  // deterministic random
  let seed=opts.seed||1; w.Math.random=()=>{ seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; };
  let now=0; w.performance.now=()=>now;
  Object.defineProperty(w,'innerWidth',{value:W,configurable:true}); Object.defineProperty(w,'innerHeight',{value:H,configurable:true});
  Object.defineProperty(w,'devicePixelRatio',{value:dpr,configurable:true});
  w.matchMedia=q=>({matches:false,media:q,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
  w.scrollTo=()=>{};
  const raf=[]; w.requestAnimationFrame=f=>{ raf.push(f); return raf.length; }; w.cancelAnimationFrame=()=>{};
  // canvas -> napi-rs
  const toNC=s=>{ if(!s) return s; if(s.__nc) return s.__nc; if(s instanceof w.HTMLCanvasElement){ s.getContext('2d'); return s.__nc; } if(s.__img) return s.__img; return s; };
  const CP=w.HTMLCanvasElement.prototype;
  const wd=Object.getOwnPropertyDescriptor(CP,'width'), hd=Object.getOwnPropertyDescriptor(CP,'height');
  Object.defineProperty(CP,'width',{get(){return wd.get.call(this);},set(v){ wd.set.call(this,v); if(this.__nc){ this.__nc.width=Math.max(1,v|0); } },configurable:true});
  Object.defineProperty(CP,'height',{get(){return hd.get.call(this);},set(v){ hd.set.call(this,v); if(this.__nc){ this.__nc.height=Math.max(1,v|0); } },configurable:true});
  CP.getContext=function(type){
    if(type!=='2d') return null;
    if(!this.__nc) this.__nc=NC.createCanvas(Math.max(1,this.width|0),Math.max(1,this.height|0));
    if(!this.__ctx){
      const c=this.__nc.getContext('2d'), el=this;
      this.__ctx=new Proxy(c,{get(t,k){
        if(k==='canvas') return el;
        const v=t[k];
        if(typeof v==='function'){
          if(k==='drawImage'||k==='createPattern') return (s,...a)=>v.call(t,toNC(s),...a);
          return v.bind(t);
        }
        return v;
      },set(t,k,v){ t[k]=v; return true; }});
    }
    return this.__ctx;
  };
  CP.toDataURL=function(){ this.getContext('2d'); return 'data:image/png;base64,'+this.__nc.toBuffer('image/png').toString('base64'); };
  // images
  class Img{ constructor(){ this.complete=false; this.width=this.height=this.naturalWidth=this.naturalHeight=0; this.onload=null; this.onerror=null; this._l={}; }
    addEventListener(t,f){ (this._l[t]=this._l[t]||[]).push(f); } removeEventListener(){}
    decode(){ return this.__p||Promise.resolve(); }
    get src(){ return this._src; }
    set src(v){ this._src=v; let buf;
      try{ if(v.startsWith('data:')) buf=Buffer.from(v.split(',')[1],v.includes(';base64')?'base64':'utf8');
           else { const u=new URL(v,w.location.href); let p=decodeURIComponent(u.pathname).replace(/^\/(preview\/)?/,''); buf=fs.readFileSync(path.join(root,p)); } }
      catch(e){ errs.push('img '+v.slice(0,60)+': '+e.message); setTimeout(()=>{ this.onerror&&this.onerror(e); (this._l.error||[]).forEach(f=>f(e)); },0); return; }
      const im=new NC.Image(); im.src=buf; this.__img=im;
      this.width=this.naturalWidth=im.width; this.height=this.naturalHeight=im.height; this.complete=true;
      this.__p=Promise.resolve();
      setTimeout(()=>{ this.onload&&this.onload({target:this}); (this._l.load||[]).forEach(f=>f({target:this})); },0);
    } }
  w.Image=Img;
  // script loader: <script src> appended to head
  const orig=w.document.head.appendChild.bind(w.document.head);
  w.document.head.appendChild=function(el){
    if(el.tagName==='SCRIPT'&&el.src){
      const p=new URL(el.src).pathname.replace(/^\/(preview\/)?/,'');
      setTimeout(()=>{ try{ w.eval(fs.readFileSync(path.join(root,p),'utf8')); el.onload&&el.onload(); }catch(e){ errs.push(p+': '+(e.stack||e)); el.onerror&&el.onerror(e); } },0);
      return el;
    }
    return orig(el);
  };
  w.console.error=(...a)=>errs.push('console.error: '+a.map(x=>x&&x.stack||x).join(' '));
  for(const s of scripts){ try{ w.eval(fs.readFileSync(path.join(root,s),'utf8')); }catch(e){ errs.push(s+': '+(e.stack||e)); } }
  const P={w,errs,
    step(n=1){ for(let i=0;i<n;i++){ now+=1000/60; const fs_=raf.splice(0); for(const f of fs_){ try{ f(now); }catch(e){ errs.push('raf: '+(e.stack||e)); } } } },
    save(out){ const cv=w.document.getElementById('game'); cv.getContext('2d'); fs.writeFileSync(out,cv.__nc.toBuffer('image/png')); }
  };
  return P;
};
