// nekoNine EXTRA: nights 2 to 4 — the rain alley, the works, the sewer.
(function(){
'use strict';
const GX=window.NX_GFX, NX=window.NX=window.NX||{}; NX.STAGES=NX.STAGES||[];
const KIT=()=>NX.kit, TILE=40;
function grid(cols,f){ const m=[]; for(let r=0;r<8;r++){ let s=''; for(let c=0;c<cols;c++) s+=f(c,r); m.push(s); } return m; }
const AUD=()=>window.NEKO_AUDIO&&window.NEKO_AUDIO.ready?window.NEKO_AUDIO:null;

// ================================================================= 2 雨の路地
// Out of the flat and into the rain: the back alley behind the shops. Pots on the balconies, a
// van that backs out of its garage without looking, steel plates over roadworks.
{
  const COLS=50;
  const map=grid(COLS,(c,r)=>(c===34||c===35)&&r<4?' ':r===0?'s':'a');   // the roadworks: an open hole at the back
  const asphalt=()=>GX.mat('alley:asphalt','asphalt',['#34363c'],80,{shiny:90,spec:0.1});
  NX.STAGES.push({
    name:'雨の路地', theme:'alley', music:'alley',
    story:['外の世界はつめたくてうるさい','君はいつもこんな雨の中を帰ってきていたんだね'],
    storyYou:['傘をさす気力ももう残っていなかった','雨の音だけがやけにやさしかった'],
    map, sfc:'wet',
    tiles:{ 'a':{mat:asphalt,sfc:'wet'}, 's':{mat:()=>GX.mat('alley:curb','tiles',['#5a5a5e','#3a3a3e',{n:2}],40,{shiny:40,spec:0.25}),sfc:'wet'} },
    pitMat:()=>GX.plain('alley:pit','#16161a'), slabMat:()=>GX.mat('alley:slab','concrete',['#3a3a40'],40,{}),
    start:{x:60,z:210}, cps:[{x:1130,z:210}],
    goal:{x:1972,z:170,w:34,d:120,exit:[1,0]},
    titleSpot:{x:1880,z:200,dir:4},
    look:{
      key:{dir:[-0.25,0.85,-0.45],color:'#8a9ac8',i:0.8}, hemi:{sky:'#3a4668',ground:'#18181e',i:2.2}, fill:{color:'#7a8ac0',i:0.7},
      decay:1.4, exposure:1.4, bloom:0.5, thr:0.88, sat:1.05, contrast:1.06, vig:0.55, tint:'#f4f8ff', lift:'#0a0e18', dofT:0.5, dofB:0.4,
      clear:'#06070c', fog:{color:'#141a26',near:700,far:2200}, rain:1, wind:40, rainTint:[0.55,0.62,0.85]
    },
    build(K){
      const kit=KIT(), WX=COLS*TILE, WZ=320;
      const brick=GX.mat('alley:brick','bricks',['#5a4038','#2e2420'],40,{}), conc=GX.mat('alley:conc','concrete',['#5e6066'],40,{}), tile=GX.mat('alley:tilewall','tiles',['#8a8478','#5a564e',{n:4}],40,{});
      // the backs of the buildings: three of them, the garage cut into the middle one
      kit.facade(K,-40,700,230,{mat:brick,floors:[80,160],lit:0.4,ac:0.3});
      K.S.quad(conc,[700,0,0],[760,0,0],[760,230,0],[700,230,0]);
      kit.facade(K,860,1320,230,{mat:tile,floors:[96,170],lit:0.3,ac:0.4,seed:3});
      kit.facade(K,1320,WX+40,230,{mat:brick,floors:[80,160],lit:0.45,seed:9});
      // the garage: a dark mouth with its shutter half up
      K.S.quad(conc,[760,112,0],[860,112,0],[860,230,0],[760,230,0]);
      K.S.quad(GX.plain('garagein','#0c0c10'),[760,0,-240],[860,0,-240],[860,112,-240],[760,112,-240]);
      K.S.quad(GX.plain('garagefl','#1a1a1e'),[760,0,0],[860,0,0],[860,0,-240],[760,0,-240]);
      for(const x of [760,860]) K.S.quad(GX.plain('garageside','#141418'),x===760?[x,0,-240]:[x,0,0],x===760?[x,0,0]:[x,0,-240],x===760?[x,112,0]:[x,112,-240],x===760?[x,112,-240]:[x,112,0]);
      K.B.box(GX.mat('garageshutter','vboards',['#6a6e76'],20,{}),756,96,-4,864,118,2,{ao:1});
      K.B.box(GX.mat('hazard','hazard',[{}],40,{}),756,112,2,864,118,4,{ao:1});
      K.glow(810,104,6,60,'#ff8030',0.05,{flick:0.3});
      // drainpipes, the shop's back door with its lamp, bins, bags, crates
      for(const x of [120,690,880,1310,1600]) kit.pipe(K,x-3,x+3,115,6,3,'#4a4e54');
      kit.neon(K,300,140,'BAR','#ff4fa8',{flick:0.08}); kit.neon(K,1500,120,'スナック','#4fd8ff',{w:84});
      kit.streetLamp(K,440,20,{col:'#ffb060',i:3200}); kit.streetLamp(K,1180,20,{col:'#ffb060',flick:0.15,i:3200}); kit.streetLamp(K,1740,20,{col:'#ffd890',i:3200});
      kit.vending(K,560,6,{col:'#c83a3a'}); kit.vending(K,1650,6,{col:'#3a6ac8'});
      K.box(GX.plain('bin','#3a5a4a',{shiny:30}),620,0,8,660,44,40,{solid:true,sfc:'metal'}); K.B.box(GX.plain('binlid','#2a4a3a'),618,44,6,662,48,42,{ao:1});
      kit.bag(K,240,30); kit.bag(K,262,22,0.8); kit.bag(K,1030,34);
      kit.crate(K,980,6,1040,46,36); kit.crate(K,990,10,1030,40,60);
      for(const [x,z,w,d] of [[200,230,40,18],[620,250,56,22],[1100,120,40,20],[1560,250,70,24],[1880,140,40,18],[960,280,34,16],[1700,90,44,18]]) kit.puddle(K,x,z,w,d);
      kit.manhole(K,920,200); kit.manhole(K,1760,240);
      // balconies above (their pots fall): rails and pots along the top of the wall
      for(const x of [260,520,1000,1540]){ const rl=GX.plain('balcrail','#5a5e66',{shiny:40}); K.B.box(GX.plain('balc','#4a4c52'),x-40,178,0,x+40,182,22,{ao:1});
        K.B.box(rl,x-40,198,20,x+40,201,23,{ao:1}); for(let rx=x-40;rx<=x+40;rx+=10) K.B.box(rl,rx-0.8,182,20.5,rx+0.8,198,22.5,{ao:1});
        for(const dx of [-24,0,24]) K.B.cyl(GX.plain('terracotta','#a8603e'),x+dx,182,12,6,8,10,8,{}); }
      // the roadworks: an open hole at the back fenced off, steel plates laid over the rest (the way
      // round, it seems), cones, a flashing lamp
      kit.barrier(K,1358,1442,166);
      for(const [x,z] of [[1350,14],[1350,150],[1450,14],[1450,150]]) kit.cone(K,x,z);
      K.B.box(GX.plain('flashpost','#2a2a2e'),1398,0,162,1402,40,166,{ao:1}); K.B.cyl(GX.plain('flashlamp','#ffa020',{glow:1.4}),1400,40,164,4,4,5,8,{});
      K.glow(1400,43,166,7,'#ffa020',1,{pulse:t=>Math.sin(t*6)>0?1:0.1});
      K.light(1400,50,170,'#ffa020',700,260,{pulse:t=>Math.sin(t*6)>0?1:0.15});
      K.S.box(GX.plain('dirt','#2a2420'),1360,-60,0,1440,-59,160,{ao:1});
      // the way out: the street at the end, its light
      K.glow(WX-10,60,160,160,'#ffe0b0',0.25,{up:true,h:120,cell:GX.FX.SOFT}); K.light(WX+40,80,160,'#ffe4c0',4200,520,{});
      K.look(560,60,50,'あったかい缶　君がよく買ってたやつ');
      K.look(1130,200,40,'雨のにおい');
    },
    ambience(S,R,N){ },
    gims:[
      // where she is going (walk on and it lands on her); then where she is (stop and it lands on her)
      {type:'fall',kind:'pot',at:330,aim:true,lead:1.05,x:330,z:160,warn:0.6},
      {type:'fall',kind:'pot',at:560,aim:true,lead:0,x:560,z:160,warn:0.6},
      {type:'truck',x0:772,x1:848,at:745,len:230,zIn:-6,zOut:316,speed:700,speedIn:140,warn:0.12,hold:1.0,rest:0,col:'#d8d4c8'},
      {type:'fall',kind:'pot',at:1010,aim:true,lead:1.05,x:1010,z:160,warn:0.55},
      {type:'trapdoor',c:34,r:4,w:2,h:4,mat:()=>GX.mat('plate','metal',['#5a5e66'],40,{shiny:40}),kind:'trapfloor:plate',seam:'#2a2c30',handle:false,delay:0.1,sound:'dropfloor'},
      // two at once: one where she is going, one where she is (step aside)
      {type:'fall',kind:'pot',at:1560,aim:true,lead:1.05,x:1560,z:160,warn:0.55},
      {type:'fall',kind:'pot',at:1560,aim:true,lead:0,x:1560,z:160,warn:0.55,whoosh:false}
    ]
  });
}

// ================================================================= 3 夜の工場
// The works where you spent your days: presses that never stop, bolts flying off the line, a floor
// that drops for the lifts, steam.
{
  const COLS=52;
  const map=grid(COLS,(c,r)=>(c>=31&&c<=32)||(c>=35&&c<=36)?'d':(c%8===0?'h':'c'));
  NX.STAGES.push({
    name:'錆びた工場', theme:'factory', music:'factory',
    story:['「頑張らなきゃ」って君は毎朝つぶやいて出かけた','もう十分すぎるくらい頑張っていたのに'],
    storyYou:['「頑張らなきゃ」って言わないと立てなかった','言うたびに何かが少しずつすり減っていった'],
    map, sfc:'stone',
    tiles:{ 'c':{mat:()=>GX.mat('fac:floor','concrete',['#6a6a66'],80,{}),sfc:'stone'}, 'h':{mat:()=>GX.mat('fac:plate','metal',['#5a5e62'],40,{shiny:30}),sfc:'metal'},
      'd':{mat:()=>GX.mat('fac:drop','metal',['#62666c'],40,{}),sfc:'metal'} },
    pitMat:()=>GX.plain('fac:pit','#141418'), slabMat:()=>GX.mat('fac:slab','concrete',['#4a4a48'],40,{}),
    start:{x:60,z:200}, cps:[{x:1140,z:200}],
    goal:{x:2010,z:28,w:24,d:24,exit:[0,-1]},
    titleSpot:{x:1940,z:140,dir:6},
    look:{
      key:{dir:[-0.12,1,0.16],color:'#e8e2d6',i:1.7}, hemi:{sky:'#56607a',ground:'#2a2620',i:3.2}, fill:{color:'#8a96c0',i:0.8},
      decay:1.4, exposure:1.32, bloom:0.45, thr:0.9, sat:0.95, contrast:1.06, vig:0.5, tint:'#fbf8f2', lift:'#0c0d10', dofT:0.5, dofB:0.4,
      clear:'#070606', fog:{color:'#1a1612',near:900,far:2600}
    },
    build(K){
      const kit=KIT(), WX=COLS*TILE, WZ=320;
      const wall=GX.mat('fac:wall','metal',['#4a525a'],80,{}), low=GX.mat('fac:wainscot','concrete',['#5a5a56'],40,{});
      kit.backWall(K,-40,WX+40,230,[{x0:1980,x1:2040,y0:0,y1:100}],{mat:wall,lower:[low,60],cap:GX.plain('fac:beam','#3a3a3e'),thick:24});
      kit.sideWall(K,-26,0,0,WZ,70,low); kit.sideWall(K,WX,WX+26,0,WZ,70,low);
      // high windows with the night outside, girders, pipes, signs
      for(let x=120;x<WX;x+=320) kit.window(K,x,150,90,50,{curtain:false,patch:true,bars:true,patchA:0.12,motes:8});
      for(let x=80;x<WX;x+=160) K.S.box(GX.plain('girder','#3a3e44',{shiny:20}),x-5,60,0,x+5,230,8,{ao:1});
      kit.pipe(K,-40,WX+40,200,10,5,'#7a6a4a'); kit.pipe(K,-40,WX+40,186,12,3,'#4a6a7a');
      kit.neon(K,640,110,'安全第一','#4fff8a',{w:92,i:700}); kit.neon(K,1500,110,'無事故','#ffcf4f',{w:76,i:700});
      // machines along the back, crates and drums, a forklift's pallets
      for(const [x0,x1] of [[30,150],[700,800],[1560,1700]]){ K.box(GX.mat('fac:machine','metal',['#6a7a6a'],40,{}),x0,0,0,x1,70,44,{solid:true,sfc:'metal'});
        K.glow(x0+20,56,45,3,'#ff4030',0.9,{pulse:t=>Math.sin(t*3+x0)>0?1:0.2}); K.glow(x0+34,56,45,3,'#40ff70',0.9); }
      kit.crate(K,240,250,300,300,40); kit.crate(K,1000,10,1060,50,44); kit.drum(K,1090,30,'#8a3a2a'); kit.drum(K,1116,52,'#3a5a8a');
      kit.drum(K,1760,280,'#8a7a2a'); kit.crate(K,1820,250,1880,300,36);
      // the warning beacons by the presses
      for(const x of [360,620,1640]){ K.B.box(GX.plain('beaconpost','#2a2a2e'),x-3,0,4,x+3,90,10,{ao:1}); K.B.cyl(GX.plain('beacon','#ff8a20',{glow:1.4}),x,90,7,5,5,8,8,{});
        K.light(x,96,20,'#ff8a20',900,260,{pulse:t=>0.4+0.6*Math.max(0,Math.sin(t*5+x))}); }
      // the way out: a door with light behind it
      K.box(GX.plain('fac:doorframe','#2a2a2e'),1974,0,-4,1980,104,6,{solid:true}); K.box(GX.plain('fac:doorframe','#2a2a2e'),2040,0,-4,2046,104,6,{solid:true});
      K.B.quad(GX.decalMat('glow0'),[1980,0,-22],[2040,0,-22],[2040,100,-22],[1980,100,-22],{uv:GX.decal('door-out:light',64,112,(c,W,H)=>KIT().paintOutside(c,W,H,'light')),tint:[1.4,1.3,1.1]});
      K.light(2010,70,30,'#ffe8c0',3000,360,{}); K.glow(2010,0.6,40,60,'#ffe0b0',0.18,{flat:true,d:40});
      K.look(1150,40,50,'タイムカード　君の名前');
      // steam everywhere a little
      K.motes(0,WX,10,200,0,WZ,40,'#ffd0a0');
    },
    ambience(S,R,N){ if(S.hum&&!R.msg) S.hum('factory',0.06,90,{type:'lowpass',osc:50,oscV:0.25}); },
    gims:[
      {type:'press',x:400,w:56,period:2.4,phase:0.75,warn:0.5,on:0.75,at:200},
      {type:'press',x:540,w:56,period:2.4,phase:1.95,warn:0.5,on:0.75,at:200},
      {type:'shots',kind:'bolt',at:700,from:[[820,0,0,1],[900,0,0,1],[980,0,0,1],[860,320,0,-1],[940,320,0,-1]],period:0.42,speed:460,until:1060},
      {type:'crumble',kind:'drop',rect:{c:31,r:0,w:2,h:8},mat:()=>GX.mat('fac:drop','metal',['#62666c'],40,{}),delay:0.3},
      {type:'crumble',kind:'drop',rect:{c:35,r:0,w:2,h:8},mat:()=>GX.mat('fac:drop','metal',['#62666c'],40,{}),delay:0.3},
      {type:'press',x:1660,w:60,period:2.0,phase:0.6,warn:0.45,on:0.6,at:1500},
      {type:'jet',kind:'steam',x:1780,z:120,r:18,period:1.8,on:0.8,warn:0.5,phase:0.0,at:1600,H:170},
      {type:'jet',kind:'steam',x:1780,z:240,r:18,period:1.8,on:0.8,warn:0.5,phase:0.9,at:1600,H:170},
      {type:'jet',kind:'steam',x:1860,z:60,r:18,period:1.8,on:0.8,warn:0.5,phase:0.5,at:1600,H:170},
      {type:'jet',kind:'steam',x:1860,z:180,r:18,period:1.8,on:0.8,warn:0.5,phase:1.4,at:1600,H:170}
    ]
  });
}

// ================================================================= 4 下水道
// Under the town: walkways either side of the water, jets from the grates, stones loose in the
// roof, slabs that give, and one jet that never stops.
{
  const COLS=52;
  // rows 0-2 the back walkway, 3-4 the channel, 5-7 the front walkway; breaks across it here and there
  const map=grid(COLS,(c,r)=>{
    if(r===3||r===4) return '~';
    if((c===14||c===15)&&r<3) return '~';           // the back way broken
    if(c===26&&r>4) return '~';                      // the front way broken (one tile: jump it)
    if(c>=19&&c<=22&&r<3) return '~';                // a long break at the back: the slabs at the front give
    if(c>=37&&c<=41&&r>4) return '~';                // the front way gone: over to the back, past the jet that never stops
    if(c>=42&&r===2) return '~';                     // and the back way narrows to the end
    return 'w'; });
  NX.STAGES.push({
    name:'地下水路', theme:'sewer', music:'sewer',
    story:['最後に君の笑った顔を見たのは','いつだっただろう'],
    storyYou:['最後に笑ったのはいつだっただろう','……ナインの寝顔を見たときかな'],
    map, sfc:'stone',
    tiles:{ 'w':{mat:()=>GX.mat('sew:walk','stone',['#6e706a',{grout:'#383a36'}],40,{shiny:30,spec:0.15}),sfc:'stone'} },
    pitMat:()=>GX.mat('sew:side','bricks',['#3e463e','#1e221e'],40,{}), slabMat:()=>GX.mat('sew:side','bricks',['#3e463e','#1e221e'],40,{}),
    waterMat:()=>GX.mat('sew:water','water',[{c:'#122624'}],80,{shiny:50,spec:0.12}),
    start:{x:60,z:60}, cps:[{x:1240,z:260}],
    goal:{x:2010,z:30,w:22,d:24,exit:[0,-1]},
    titleSpot:{x:1930,z:80,dir:6},
    look:{
      key:{dir:[0.2,0.9,-0.3],color:'#b4ccc4',i:0.9}, hemi:{sky:'#3a4a4c',ground:'#161a18',i:2.8}, fill:{color:'#7a9a9a',i:0.7},
      decay:1.4, exposure:1.38, bloom:0.45, thr:0.9, sat:0.95, contrast:1.06, vig:0.55, tint:'#eefff8', lift:'#081010', dofT:0.5, dofB:0.4,
      clear:'#040808', fog:{color:'#0c1614',near:600,far:2000}
    },
    build(K){
      const kit=KIT(), WX=COLS*TILE, WZ=320;
      const wall=GX.mat('sew:wall','bricks',['#4a5248','#262a26'],40,{});
      kit.backWall(K,-40,WX+40,200,[{x0:1984,x1:2036,y0:0,y1:100}],{mat:wall,thick:24});
      kit.sideWall(K,-26,0,0,WZ,60,wall); kit.sideWall(K,WX,WX+26,0,WZ,60,wall);
      // pipes along the wall, outlets dribbling into the channel, grates of light from the street
      kit.pipe(K,-40,WX+40,150,8,7,'#4a5a52'); kit.pipe(K,-40,WX+40,120,6,4,'#6a5a44');
      for(let x=200;x<WX;x+=360){ K.B.cyl(GX.plain('outlet','#3a443e'),x,20,0,12,12,16,10,{open:true,rot:0}); K.glow(x,6,30,30,'#9cd8c8',0.08,{flat:true,d:20}); }
      for(const x of [300,840,1240,1700]){ K.glow(x,140,150,60,'#cfe8ff',0.05,{up:true,h:140,cell:GX.FX.SHAFT}); K.glow(x,0.6,170,46,'#cfe8ff',0.16,{flat:true,d:30,cell:GX.FX.PANE});
        K.motes(x-40,x+40,4,200,120,220,10,'#cfe8ff'); K.light(x,180,170,'#cfe8ff',1600,300,{}); }
      // lamps in cages on the wall (dim, green), the pipe bridge over the channel
      for(let x=100;x<WX;x+=300){ K.B.box(GX.plain('cagelamp','#2a2e2a'),x-6,90,0,x+6,104,8,{ao:1}); K.glow(x,97,9,14,'#c8ffe0',0.5,{flick:0.05}); K.light(x,96,24,'#b8f0d0',700,260,{flick:0.05}); }
      K.box(GX.plain('bridgepipe','#5a6a62',{shiny:40}),1436,-6,116,1468,3,204,{solid:true,sfc:'metal'});
      // the ladder up and the light down through the manhole at the end
      for(let y=10;y<100;y+=12) K.B.box(GX.plain('rung','#8a8a80',{shiny:30}),1990,y,2,2030,y+3,6,{ao:1});
      K.B.quad(GX.decalMat('glow0'),[1984,0,-22],[2036,0,-22],[2036,100,-22],[1984,100,-22],{uv:GX.decal('door-out:light',64,112,(c,W,H)=>KIT().paintOutside(c,W,H,'light')),tint:[1.1,1.25,1.2]});
      K.light(2010,90,30,'#e0fff0',2600,340,{}); K.glow(2010,60,10,80,'#e8fff4',0.14,{up:true,h:90,cell:GX.FX.SHAFT});
      K.look(620,60,40,'流れていく　だれかの落とし物');
      K.motes(0,WX,0,120,100,220,30,'#9ad0c0');
    },
    ambience(S,R,N){ if(S.hum&&!R.msg) S.hum('water',0.05,700,{q:0.5}); if(Math.random()<0.03&&S.tone&&!R.msg) S.tone(1400+Math.random()*900,0.12,0.012,'sine',600); },
    gims:[
      {type:'jet',kind:'water',x:380,z:40,r:20,period:2.0,on:0.7,warn:0.5,phase:0,at:200,H:160},
      {type:'jet',kind:'water',x:460,z:84,r:20,period:2.0,on:0.7,warn:0.5,phase:0.7,at:200,H:160},
      {type:'jet',kind:'water',x:540,z:40,r:20,period:2.0,on:0.7,warn:0.5,phase:1.4,at:200,H:160},
      {type:'crumble',kind:'crumble',cells:[[19,5],[20,5],[21,5],[22,5],[19,6],[20,6],[21,6],[22,6],[19,7],[20,7],[21,7],[22,7]],mat:()=>GX.mat('sew:walk','stone',['#6e706a',{grout:'#383a36'}],40,{shiny:30,spec:0.15}),delay:0.42},
      {type:'fall',kind:'stone',at:950,aim:true,lead:1.05,x:960,z:260,warn:0.6},
      {type:'fall',kind:'stone',at:1100,aim:true,lead:0,x:1100,z:260,warn:0.6},
      {type:'jet',kind:'water',x:1580,z:56,r:26,always:true,H:180},
      {type:'jet',kind:'water',x:1760,z:40,r:22,period:1.6,on:0.6,warn:0.45,phase:0,at:1660,H:160},
      {type:'jet',kind:'water',x:1840,z:40,r:22,period:1.6,on:0.6,warn:0.45,phase:0.8,at:1660,H:160}
    ]
  });
}
})();
