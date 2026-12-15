// nekoNine EXTRA: the ten nights. Each stage: its name and story (Nine's side, and yours after it is
// cleared), the floor map (one letter a tile, rows from the back wall to the front edge), what the
// letters are, the light, the walls and furniture (build), the traps, the checkpoints and the door.
(function(){
'use strict';
const GX=window.NX_GFX, NX=window.NX=window.NX||{}; NX.STAGES=NX.STAGES||[];
const KIT=()=>NX.kit, TILE=40;
const rep=(s,n)=>s.repeat(n);

// ================================================================= 1 はじまりの廊下
// The flat, three nights after you stopped coming home. From Nine's bed in the living room, past the
// kitchen (the under-floor storage hatch), down the hall (a gap in the floor that will not stay put;
// the robot vacuum wakes on its timer), to the entrance and the front door.
{
  const row=(lv,kt,hl,gk)=>rep('.',lv)+rep('k',kt)+rep('.',hl)+rep('g',gk);
  const map=[]; for(let r=0;r<8;r++) map.push(row(14,5,21,8));
  NX.STAGES.push({
    name:'はじまりの廊下', theme:'hall', music:'hall',
    story:['君が帰ってこない夜が三日つづいた','だから今度はぼくが君を探しにいく'],
    storyYou:['会社に泊まりこんで三日目の夜','ナインのごはん　ちゃんと足りてるかな'],
    map, sfc:'wood',
    tiles:{
      '.':{mat:()=>GX.mat('hall:floor','boards',['#6e5240',{h:8}],80,{}),sfc:'wood'},
      'k':{mat:()=>GX.mat('hall:vinyl','tiles',['#b0a896','#8e8676',{n:4,speck:2}],40,{}),sfc:'wood'},
      'g':{mat:()=>GX.mat('hall:genkan','stone',['#6e6a64',{grout:'#2a2826'}],40,{}),sfc:'stone'}
    },
    pitMat:()=>GX.mat('hall:under','boards',['#3a2a1e',{h:8}],80,{}),
    slabMat:()=>GX.mat('hall:slab','boards',['#4a3424',{h:8,long:true}],80,{}),
    start:{x:72,z:206}, cps:[{x:1196,z:206}],
    goal:{x:1830,z:30,w:20,d:24,exit:[0,-1]},
    titleSpot:{x:1770,z:120,dir:7},
    look:{
      // the moon behind the flat: through the window, long shadows toward you
      key:{dir:[-0.3,0.75,-0.55],color:'#a4b2e0',i:2.4},
      hemi:{sky:'#4c5a90',ground:'#2c241e',i:3.0}, fill:{color:'#8a9ad8',i:1.0},
      decay:1.4, exposure:1.3, bloom:0.5, thr:0.85, sat:1.0, contrast:1.05, vig:0.5,
      tint:'#fbf6ff', lift:'#0b0d1c', dofT:0.5, dofB:0.4, clear:'#05050a'
    },
    build(K){
      const kit=KIT(), WX=48*TILE, WZ=8*TILE;
      const wall=GX.mat('hall:wall','paper',['#a69e8e','#968c7a'],40,{});
      const skirt=GX.mat('walnut','boards',['#4e3424',{h:8,long:true}],80,{});
      const door={x0:1802,x1:1858,y0:0,y1:112}, win={x0:172,x1:288,y0:74,y1:154}, kwin={x0:600,x1:660,y0:96,y1:136};
      kit.backWall(K,-40,WX+40,200,[door,win,kwin],{mat:wall,base:[skirt,10],cap:GX.plain('cornice','#e8e0d0'),thick:24});
      // the room's ends
      kit.sideWall(K,-26,0,0,WZ,64,GX.mat('walnut2','vboards',['#5a3e2a'],40,{}));
      kit.sideWall(K,WX,WX+26,0,WZ,64,GX.mat('walnut2','vboards',['#5a3e2a'],40,{}));
      // ---- the living room
      kit.window(K,230,74,116,80,{curtain:'#3e4864',patchA:0.26,motes:18});
      kit.rug(K,140,86,340,208,'#6a4a3e','#8a6a52');
      kit.catBed(K,72,206,22); kit.bowl(K,128,238);
      K.look(128,238,40,'ごはんのお皿　三日前のまま');
      kit.sofa(K,150,310,2);
      kit.table(K,196,122,276,160,24,{mat:kit.m('oak')});
      K.B.box(GX.plain('mug','#e8e4dc',{shiny:40}),206,24,132,214,32,140,{});
      kit.tv(K,342,432,2); kit.photo(K,388,124,{w:28,h:22});
      K.look(388,60,42,'写真の君は　笑ってる');
      kit.desk(K,452,548,2,{screen:'mail'});
      K.look(500,60,50,'パソコン　つけっぱなしだよ');
      kit.floorLamp(K,30,34,{on:false});
      kit.plant(K,118,30,1.1);
      // ---- the kitchen
      kit.counter(K,566,692,0,44,56);
      kit.window(K,630,96,60,40,{curtain:false,patch:false,bars:false});
      K.B.box(GX.plain('kettle','#b8bcc4',{shiny:80,spec:0.5}),590,56,12,604,70,26,{});
      kit.fridge(K,700,0,52,46,130);
      K.glow(676,74,40,2.2,'#7dff9a',0.9);   // the microwave's clock
      // ---- the partition into the hall (a low wall at the front, a tall one at the back)
      kit.sideWall(K,760,776,0,80,124,wall,{cast:true});
      K.B.box(skirt,760,0,80,776,10,81,{ao:1});
      kit.sideWall(K,760,776,240,WZ,46,GX.mat('walnut2','vboards',['#5a3e2a'],40,{}),{cast:true});
      // ---- the hall: a night light low on the wall, a clock, the bathroom door, towels
      K.B.box(GX.plain('nl','#f0e8d8',{glow:1.2}),1094,18,0,1106,30,3,{});
      K.light(1100,26,18,'#ffb870',900,240,{}); K.glow(1100,24,4,16,'#ffc890',0.55); K.glow(1100,0.6,40,70,'#ffb070',0.12,{flat:true,d:40});
      kit.wallClock(K,1260,101,9,0);
      const bd=GX.mat('bathdoor','vboards',['#b89a74'],40,{});
      K.B.box(bd,1380,0,0,1440,118,3,{}); K.B.box(GX.plain('doorframe','#3a2a1e'),1374,0,0,1446,124,2,{ao:1});
      K.B.box(GX.plain('knob','#c9b26a',{shiny:60}),1430,54,3,1434,58,6,{ao:1});
      kit.shelf(K,1470,1540,0,24,70,{n:2,books:false});
      for(let i=0;i<3;i++) K.B.box(GX.mat('towel'+i,'fabric',[['#9ab0c8','#c8a0a0','#e0d8c0'][i]],40,{}),1476+i*21,38,3,1494+i*21,52,21,{});
      // ---- the entrance: the step down, the shoe cupboard (the key tray on it), umbrellas, shoes, the door
      K.box(GX.plain('kamachi','#5a3a24'),1596,0,0,1606,6,WZ,{solid:true,sfc:'wood'});
      const sc=GX.mat('shoecab','vboards',['#8a6a4a'],40,{});
      K.box(sc,1626,0,0,1730,86,38,{solid:true,sfc:'wood'});
      K.B.cyl(GX.plain('keytray','#c8c0b0',{shiny:40}),1686,86,20,9,10,2,12,{});
      K.look(1686,60,46,'鍵のお皿も　からっぽ');
      K.B.cyl(GX.plain('ustand','#3a3e48',{shiny:30}),1760,0,26,11,11,34,12,{open:true});
      for(const [ux,uc] of [[1756,'#3a5a9a'],[1764,'#8a3030']]) K.B.box(GX.plain('umb'+uc,uc),ux-2,34,22,ux+2,64,26,{});
      K.solid(1749,15,1771,37,34);
      K.box(GX.plain('shoe1','#2a2420'),1700,0,150,1712,7,170,{solid:true,top:true}); K.box(GX.plain('shoe1','#2a2420'),1716,0,154,1728,7,174,{solid:true});
      K.box(GX.plain('boot','#4a3020'),1760,0,240,1774,22,256,{solid:true}); K.box(GX.plain('boot','#4a3020'),1778,0,246,1792,22,262,{solid:true});
      // letters under the door's slot
      for(const [lx,lz,la] of [[1816,40,0.2],[1838,52,-0.3],[1826,62,0.5]]){ const c=Math.cos(la)*9, s=Math.sin(la)*9, c2=Math.cos(la)*6, s2=Math.sin(la)*6;
        K.S.quad(GX.plain('letter','#ece6d8'),[lx-c+s2,0.4,lz+s+c2],[lx+c+s2,0.4,lz-s+c2],[lx+c-s2,0.4,lz-s-c2],[lx-c-s2,0.4,lz+s-c2]); }
      K.look(1830,50,40,'手紙が　三日ぶん');
      K.stage1Door=kit.door(K,1830,56,112,{slot:true,out:'corridor'});
      // the doormat
      K.S.quad(GX.mat('doormat','fabric',['#5a5048'],40,{}),[1800,0.35,64],[1860,0.35,64],[1860,0.35,18],[1800,0.35,18]);
      // the checkpoint's cushion
      kit.cushion(K,1196,206);
      // Follow the amber slit to the three letters, then the door.
      K.light(1830,24,18,'#ffbf70',940,168,{});
      K.glow(1830,1,2,25,'#ffe8a3',0.9,{flat:true,d:2,cell:GX.FX.SQ});
      K.glow(1810,0.65,61,0,'#ffcb83',0.23,{quad:[27,0,0,20,0,-60],cell:GX.FX.FADE});
      K.glow(1810,0.6,54,81,'#ffb97b',0.12,{flat:true,d:72});
      K.motes(1760,1850,2,80,4,110,17,'#ffda9c');
    },
    // the door opens as she reaches it
    draw(K,dt){ const d=K.stage1Door; if(!d) return; const R=NX.R, k=NX.N.clear?Math.min(1,R.clearT/0.45):0; d.set(R.msg==='title'?0:k); },
    gims:[
      {type:'trapdoor',c:15,r:3,w:2,h:2,mat:()=>GX.mat('hall:vinyl','tiles',['#b0a896','#8e8676',{n:4,speck:2}],40,{}),delay:0.12,seam:'#5e584c',handle:false},
      {type:'shift',c0:21,c1:28,hole:23,hw:2,mat:()=>GX.mat('hall:floor','boards',['#6e5240',{h:8}],80,{}),min:50,max:170,look:180},
      {type:'robo',x:1262,z:56,wake:1330,stop:1588}
    ]
  });
}
})();
