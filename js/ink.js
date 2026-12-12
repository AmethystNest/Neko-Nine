// Ink Studio art (prototype, preview build with ?ink only).
// The kitten, the alley's props and its floor were modelled in Ink Studio and baked to pixel sprites
// by tools/ink/bake.js; js/ink-art.js holds the sheet. Nothing here touches the physics: each sprite is
// drawn into the same box the hand-drawn art used.
(function(root){
'use strict';
const ART=root.NEKO_INK_ART;
const INK={ready:false,cat:null,
  // a frame set shaped like NEKO_SPRITES.build(): 44 x 30 canvases drawn at the same scale
  makeCat(){
    const c=n=>this.cut('cat_'+n);
    const f={idle:c('idle'),idleBlink:c('idleBlink'),walk:[c('walk0'),c('walk1'),c('walk2'),c('walk3')],
      jump:{rise:c('rise'),apex:c('apex'),fall:c('fall'),land:c('land')},sit:c('sit'),sitBlink:c('sitBlink')};
    f.icon=f.idle.toDataURL(); f.design='stray'; f.ink=true;
    return f;
  },
  cut(name){
    const r=ART.rects[name], cv=document.createElement('canvas'); cv.width=r[2]; cv.height=r[3];
    const g=cv.getContext('2d'); g.imageSmoothingEnabled=false; g.drawImage(this.sheet,r[0],r[1],r[2],r[3],0,0,r[2],r[3]);
    return cv;
  },
  // draw a prop at two game pixels per sprite pixel: by default its bottom centre at (x, y);
  // left: its bottom-left corner (the box's front edge) at (x, y); center: its middle at (x, y)
  draw(g,name,x,y,o={}){
    const r=ART.rects[name]; if(!r) return false;
    const w=r[2]*2, h=r[3]*2;
    g.save(); g.imageSmoothingEnabled=false;
    if(o.alpha!==undefined) g.globalAlpha*=o.alpha;
    g.translate(Math.round(x),Math.round(y)); if(o.rot) g.rotate(o.rot);
    const dx=o.left?0:-Math.round(w/2), dy=o.center?-Math.round(h/2):-h;
    g.drawImage(this.sheet,r[0],r[1],r[2],r[3],dx,dy,w,h);
    g.restore();
    return true;
  },
  // the alley floor: the road's edge and courses of stone, repeating every 128 game pixels
  floor(g,x,y,w,h){
    if(w<=0) return;
    const pats=this.pats||(this.pats=new WeakMap());
    let pat=pats.get(g); if(!pat){ pat=g.createPattern(this.tile,'repeat'); pats.set(g,pat); }
    g.save(); g.beginPath(); g.rect(x,y,w,h); g.clip();
    g.translate(0,y); g.scale(2,2); g.imageSmoothingEnabled=false;
    g.fillStyle=pat; g.fillRect(x/2,0,w/2,h/2);
    g.restore();
  },
  load(){
    if(this.loading) return this.loading;
    return this.loading=new Promise((ok,no)=>{
      if(!ART) return no(new Error('no ink art'));
      const im=new Image();
      im.onload=()=>{ try{ this.sheet=im; this.tile=this.cut('floor'); this.cat=this.makeCat(); this.ready=true; ok(this); }catch(e){ no(e); } };
      im.onerror=()=>no(new Error('ink art did not decode'));
      im.src=ART.png;
    });
  }
};
root.NEKO_INK=INK;
})(window);
