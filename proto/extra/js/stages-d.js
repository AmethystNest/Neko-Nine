// nekoNine EXTRA: nights 8 to 10 — the clock tower, the dark, home.
(function(){
'use strict';
const GX=window.NX_GFX, T=window.THREE, NX=window.NX=window.NX||{}; NX.STAGES=NX.STAGES||[];
const KIT=()=>NX.kit, TILE=40, PI=Math.PI;
function grid(cols,f){ const m=[]; for(let r=0;r<8;r++){ let s=''; for(let c=0;c<cols;c++) s+=f(c,r); m.push(s); } return m; }
// a gear on the back wall that turns (a group the stage's draw spins)
function gear(K,x,y,z,r,teeth,col,list,speed){
  const o=new T.Group(); o.position.set(x,y,z); o.rotation.x=PI/2; K.add(o); const g=new T.Group(); o.add(g);
  const b=new GX.Builder(), m=GX.plain('gear:'+col,col,{shiny:70,spec:0.5});
  const hub=GX.plain('gearhub','#3a2a1a'), lug=Math.max(3,r*0.09);
  b.cyl(m,0,0,0,r*0.86,r*0.86,6,24,{});
  b.cyl(hub,0,6,0,r*0.22,r*0.22,4,12,{});
  b.cyl(m,0,10,0,r*0.09,r*0.09,1,8,{capTint:[1.5,1.3,1]});
  // Teeth share the rim rather than floating clear of it. Inset spoke holes use the same batch.
  for(let i=0;i<teeth;i++){ const a=i/teeth*PI*2, tx=Math.cos(a)*r*0.9, tz=Math.sin(a)*r*0.9;
    b.box(m,tx-lug,0,tz-lug,tx+lug,5.9,tz+lug,{ao:1}); }
  for(let i=0;i<6;i++){ const a=i*PI/3;
    b.cyl(hub,Math.cos(a)*r*0.53,6,Math.sin(a)*r*0.53,r*0.17,r*0.17,0.5,8,{}); }
  b.build(g,{cast:false,moves:true}); list.push({g,speed}); }

// ================================================================= 8 時計塔
// Inside the tower: weights swinging across the floor, a spring under spikes in a narrow way, a door
// with light behind it that is not the way out, spikes in the boards, and the bell.
{
  const COLS=44;
  const map=grid(COLS,(c,r)=>(c>=27&&c<=28)||(c>=31&&c<=32)?'s':'w');
  const boards=()=>GX.mat('clock:floor','boards',['#66503c',{h:8}],80,{});
  NX.STAGES.push({
    name:'時計塔', theme:'clock', music:'clock',
    story:['時間は巻き戻らない','命は何度でも戻ってくるのに'],
    storyYou:['時計ばかり見ていた','朝が来るのがこわかった'],
    map, sfc:'wood',
    tiles:{ 'w':{mat:boards,sfc:'wood'}, 's':{mat:()=>GX.mat('spikeplate','metal',['#5a5e64'],40,{}),sfc:'metal'} },
    pitMat:()=>GX.mat('clock:under','boards',['#2a1e14',{h:8}],80,{}), slabMat:()=>GX.mat('clock:slab','boards',['#3a281a',{h:8,long:true}],80,{}),
    start:{x:60,z:160}, cps:[{x:770,z:160}],
    goal:{x:1700,z:28,w:22,d:24,exit:[0,-1]},
    titleSpot:{x:1630,z:120,dir:6},
    look:{
      key:{dir:[0.2,0.85,-0.45],color:'#ffe6c8',i:1.2}, hemi:{sky:'#5a5048',ground:'#1e1814',i:2.6}, fill:{color:'#a8a0b8',i:0.7},
      decay:1.4, exposure:1.35, bloom:0.5, thr:0.88, sat:0.86, contrast:1.07, vig:0.55, tint:'#fff4e6', lift:'#120c08', dofT:0.5, dofB:0.4,
      clear:'#070504'
    },
    build(K){
      const kit=KIT(), WX=COLS*TILE, WZ=320;
      const wall=GX.mat('clock:wall','bricks',['#7a5a44','#3a2a20'],40,{}), wood=GX.mat('clock:panel','vboards',['#5a3e28'],40,{});
      const fake={x0:902,x1:958,y0:0,y1:112}, real={x0:1672,x1:1728,y0:0,y1:112};
      kit.backWall(K,-40,WX+40,240,[fake,real],{mat:wall,lower:[wood,60],cap:GX.plain('clock:beam','#3a281a'),thick:26});
      kit.sideWall(K,-26,0,0,WZ,70,wood); kit.sideWall(K,WX,WX+26,0,WZ,70,wood);
      // the great clock face seen from behind (its glass lit by the town), the gears that drive it
      K.W.clockBeat=Math.floor(K.R.t*2);
      const face=GX.decal('clockback',96,96,(c,W,H)=>{
        // Concentric stepped rims and a pair of dark hands, drawn on integer texels.
        for(let y=0;y<H;y++) for(let x=0;x<W;x++){
          const r=Math.hypot(x-48,y-48); if(r>47) continue;
          c.fillStyle=r>44?'#422940':r>42?'#edb861':r>40||Math.abs(r-29)<0.65?'#93613d':r>30?'#ffd594':'#f2bb72';
          c.fillRect(x,y,1,1);
        }
        c.fillStyle='#492937';
        for(let i=0;i<60;i++){ const a=i*PI/30, major=i%5===0;
          for(let j=major?32:37;j<=38;j++) c.fillRect(47+Math.round(Math.cos(a)*j),47+Math.round(Math.sin(a)*j),major?3:1,major?3:1); }
        for(let j=0;j<=33;j++){ c.fillRect(47+Math.round(j*0.18),47-j,3,3);
          if(j<23) c.fillRect(47+j,47+Math.round(j*0.35),3,3); }
        c.fillRect(44,44,9,9); c.fillStyle='#edb861'; c.fillRect(47,47,3,3);
      });
      // Beside the spring: the dial clears the housing and stays below
      // the upper crop on wide phones. No change to the collider or path.
      K.B.card(GX.decalMat('glow0'),734,92,2,46,46,face,{tint:[0.95,0.82,0.65]});
      K.light(734,94,60,'#ffe0a8',2200,340,{}); K.glow(734,92,4,82,'#ffd890',0.12);
      K.stageGears=[];
      gear(K,312,92,2,42,16,'#ae8246',K.stageGears,0.4);
      gear(K,246,70,2,28,10,'#bd9245',K.stageGears,-0.6);
      gear(K,821,92,2,38,14,'#a67843',K.stageGears,-0.3);
      gear(K,1196,92,2,47,18,'#ae8246',K.stageGears,0.25);
      gear(K,1270,71,2,30,10,'#bd9245',K.stageGears,-0.39);
      gear(K,1460,97,2,40,14,'#a67843',K.stageGears,0.35);
      // the shaft going up, ropes; lamps on the posts
      for(let x=100;x<WX;x+=260){ if(Math.abs(x-640)<70) continue;
        K.B.box(GX.plain('clock:post','#3a281a'),x-6,0,0,x+6,240,10,{ao:1});
        K.B.box(GX.plain('clock:lamp','#2a2018'),x-5,110,10,x+5,124,18,{ao:1}); K.glow(x,117,20,14,'#ffc070',0.5,{flick:0.06}); K.light(x,116,30,'#ffb860',1500,300,{flick:0.06}); }
      // the narrow way to the spring: the movement's housings either side
      const hs=GX.mat('clock:housing','vboards',['#4a3424'],40,{});
      K.box(hs,580,0,0,660,110,130,{solid:true}); K.box(hs,580,0,190,660,110,WZ,{solid:true});
      K.B.box(GX.plain('housingtop','#2a1e14'),576,110,-4,664,116,134,{ao:1}); K.B.box(GX.plain('housingtop','#2a1e14'),576,110,186,664,116,WZ+2,{ao:1});
      // the door that is not the way out: light behind it, a mat, a note
      KIT().door(K,930,56,112,{out:'light',mat:GX.mat('door:wood','vboards',['#7a5a3a'],40,{})}).set(0.22);
      K.light(930,70,-20,'#ffe0b0',2600,320,{}); K.glow(930,0.6,26,40,'#ffe0b0',0.2,{flat:true,d:30});
      K.S.quad(GX.mat('doormat','fabric',['#5a5048'],40,{}),[900,0.35,64],[960,0.35,64],[960,0.35,18],[900,0.35,18]);
      // the real one at the end, plainer
      K.stage8Door=kit.door(K,1700,56,112,{out:'light',mat:GX.mat('door:steel','metal',['#5d6470'],80,{})});
      // the bell, high above the last stretch (it comes down)
      K.look(640,150,60,'針の音　ずっと聞こえてる');
      K.motes(0,WX,10,230,0,WZ,40,'#ffd8a0');
    },
    draw(K,dt){ for(const q of K.stageGears||[]) q.g.rotation.y+=q.speed*dt; const d=K.stage8Door; if(!d) return; const R=NX.R, k=NX.N.clear?Math.min(1,R.clearT/0.45):0; d.set(R.msg==='title'?0:k); },
    // Ambience runs ~20 Hz, not on every 1/120 s physics tick. Don't miss the half-second boundary.
    ambience(S,R,N,W){
      const beat=Math.floor(R.t*2);
      if(!R.msg&&beat!==W.clockBeat) S.sfx(beat%2?'clock-tick':'clock-tock',0.9);
      W.clockBeat=beat;
    },
    gims:[
      {type:'pendulum',x:300,zc:160,amp:124,period:2.2,phase:0,top:420,y:24,r:22},
      {type:'pendulum',x:460,zc:160,amp:124,period:2.2,phase:PI,top:420,y:24,r:22},
      {type:'spring',x:620,z:160,power:660},
      {type:'ceilspikes',x0:584,x1:656,z0:132,z1:188,y:132},
      {type:'trapdoor',c:22,r:0,w:2,h:3,mat:boards,kind:'fakedoor',delay:0.05,seam:'#2a1e14',handle:false},
      {type:'spikes',x0:1080,x1:1160,z0:0,z1:320,period:1.6,on:0.6,warn:0.4,phase:0.8,at:1000},
      {type:'spikes',x0:1240,x1:1320,z0:0,z1:320,period:1.6,on:0.6,warn:0.4,phase:1.5,at:1000},
      {type:'fall',kind:'bell',at:1540,aim:true,lead:0,x:1600,z:160,warn:0.6,h:420}
    ]
  });
}

// ================================================================= 9 暗闇
// Nothing to see by but the lanterns she lights. Her own shadow walks behind her; rotten floor over
// the dark; a plank across; a rock; and the one lit spot is a trapdoor.
{
  const COLS=60;
  const map=grid(COLS,(c,r)=>{
    if(c===11||c===12) return ' ';
    if(c>=16&&c<=19&&(r<2||r>5)) return ' ';
    if(c>=25&&c<=28) return ' ';
    if(c===40||c===41) return ' ';
    return 'd'; });
  const stone=()=>GX.mat('dark:floor','stone',['#3e3a44',{grout:'#1a181e'}],40,{});
  NX.STAGES.push({
    name:'暗闇', theme:'dark', music:'dark',
    story:['君の心の中もこんなに暗かったのかな','ひとりでずっとここを歩いていたのかな'],
    storyYou:['やっと帰った部屋にナインはいなかった','明かりをつける気力もなくてずっと待っていた'],
    map, sfc:'stone', pitDepth:400,
    tiles:{ 'd':{mat:stone,sfc:'stone'} },
    pitMat:()=>GX.plain('dark:side','#0c0a10'), slabMat:()=>GX.plain('dark:side','#0c0a10'),
    start:{x:60,z:160}, cps:[{x:1330,z:160}],
    goal:{x:2375,z:160,w:30,d:150,exit:[1,0]},
    titleSpot:{x:2280,z:160,dir:4},
    look:{
      key:{dir:[0,1,0.2],color:'#6a6a90',i:0.22}, hemi:{sky:'#2a2840',ground:'#08080c',i:1.35}, fill:{color:'#5a5a8a',i:0.35},
      decay:1.3, exposure:1.55, bloom:0.6, thr:0.8, sat:0.9, contrast:1.08, vig:0.7, tint:'#f4f0ff', lift:'#04040a', dofT:0.5, dofB:0.4,
      clear:'#020205', fog:{color:'#020205',near:500,far:1500}
    },
    build(K){
      const kit=KIT(), WX=COLS*TILE, WZ=320;
      // no walls to speak of: shapes in the dark, far off; a few things she knows from home
      for(let i=0;i<14;i++){ const x=80+i*170, h=60+((i*53)%90); K.S.box(GX.plain('darkshape','#0e0c14'),x,0,-120,x+50+((i*31)%60),h,-80,{ao:1}); }
      K.look(300,60,50,'君のにおいがする方へ');
      // the lanterns (lit as she passes); the last light at the end
      K.glow(WX-10,60,160,160,'#ffe8c8',0.22,{up:true,h:120,cell:GX.FX.SOFT}); K.light(WX+30,80,160,'#ffe8c8',3600,560,{});
      K.glow(1920,0.6,160,56,'#ffc070',0.16,{flat:true,d:80});
      // a few sparks of dust in the lantern light; the shadow's cold
      K.motes(0,WX,0,120,0,WZ,40,'#8a8ab8');
    },
    gims:[
      {type:'shadow',at:200,lag:1.8,until:1300},
      {type:'lantern',x:300,z:30,reach:160},
      {type:'lantern',x:660,z:30,reach:160},
      {type:'crumble',kind:'rotten',rect:{c:16,r:2,w:4,h:4},delay:0.45,mat:()=>GX.mat('dark:rotten','boards',['#3a2c22',{h:8}],80,{}),depth:400},
      {type:'lantern',x:960,z:30,reach:160},
      {type:'platform',kind:'plank',x0:1000,z0:120,x1:1060,z1:200,path:[[1100,120]],speed:100,wait:0.5},
      {type:'lantern',x:1200,z:30,reach:160},
      {type:'lantern',x:1360,z:30,reach:160},
      {type:'fall',kind:'rock',at:1380,aim:true,lead:1.05,x:1500,z:160,warn:0.6},
      {type:'lantern',x:1700,z:30,reach:160},
      {type:'lantern',x:1920,z:40,lit:true,i:3400},
      {type:'trapdoor',c:47,r:2,w:2,h:4,mat:stone,kind:'trapdoor',delay:0.05,seam:'#1a181e',handle:false},
      {type:'lantern',x:2240,z:30,reach:160}
    ]
  });
}

// ================================================================= 10 ただいま
// The building's hall, then home. Everything from the way here once more, as the things of an old
// flat, and your voice along the way. The door at the end.
{
  const COLS=70;
  const map=grid(COLS,(c,r)=>(c===11||c===12)?' ':(c>=37&&c<=38)?' ':'.');
  const floor=()=>GX.mat('home:floor','boards',['#6e5240',{h:8}],80,{});
  NX.STAGES.push({
    name:'ただいま', theme:'home', music:'home', final:true,
    story:['見覚えのある廊下','ドアの向こうに君の気配がする'],
    storyYou:['ドアの向こうで小さな足音がした','……ナイン？'],
    map, sfc:'wood',
    tiles:{ '.':{mat:floor,sfc:'wood'} },
    pitMat:()=>GX.mat('hall:under','boards',['#3a2a1e',{h:8}],80,{}), slabMat:()=>GX.mat('hall:slab','boards',['#4a3424',{h:8,long:true}],80,{}),
    start:{x:60,z:160}, cps:[{x:1420,z:160}],
    goal:{x:2740,z:30,w:20,d:24,exit:[0,-1]},
    titleSpot:{x:2680,z:120,dir:6},
    look:{
      key:{dir:[-0.3,0.75,-0.55],color:'#a4b2e0',i:1.8}, hemi:{sky:'#4c5a90',ground:'#2c241e',i:2.6}, fill:{color:'#8a9ad8',i:0.9},
      decay:1.4, exposure:1.3, bloom:0.55, thr:0.85, sat:1.0, contrast:1.05, vig:0.55, tint:'#fbf6ff', lift:'#0b0d1c', dofT:0.5, dofB:0.4, clear:'#05050a'
    },
    build(K){
      const kit=KIT(), WX=COLS*TILE, WZ=320;
      const wall=GX.mat('hall:wall','paper',['#a69e8e','#968c7a'],40,{}), skirt=GX.mat('walnut','boards',['#4e3424',{h:8,long:true}],80,{});
      const door={x0:2712,x1:2768,y0:0,y1:112};
      const wins=[{x0:1520,x1:1600,y0:80,y1:150},{x0:560,x1:640,y0:80,y1:150}];
      kit.backWall(K,-40,WX+40,200,[door,...wins],{mat:wall,base:[skirt,10],cap:GX.plain('cornice','#e8e0d0'),thick:24});
      kit.sideWall(K,-26,0,0,WZ,64,GX.mat('walnut2','vboards',['#5a3e2a'],40,{})); kit.sideWall(K,WX,WX+26,0,WZ,64,GX.mat('walnut2','vboards',['#5a3e2a'],40,{}));
      kit.window(K,600,80,80,70,{curtain:false,patchA:0.18,motes:10});
      kit.window(K,1560,80,80,70,{curtain:'#3e4864',patchA:0.2,motes:10});
      // the hall's doors (the neighbours'), their numbers, umbrellas, a bike; the lamps in the ceiling
      for(const x of [260,900,2000,2360]){ const dm=GX.mat('door:steel','metal',['#5d6470'],80,{}); K.B.box(dm,x-28,0,0,x+28,112,3,{}); K.B.box(GX.plain('doorframe','#3a2a1e'),x-32,0,0,x+32,116,2,{ao:1});
        K.B.box(GX.plain('knob','#c9b26a',{shiny:60}),x+18,54,3,x+22,58,6,{ao:1}); K.B.box(GX.plain('plate','#e8e4dc'),x-8,96,3,x+8,102,4,{ao:1}); }
      for(let x=160;x<WX-200;x+=300){ K.B.box(GX.plain('ceillamp','#f0e8d0',{glow:1.3}),x-10,194,40,x+10,198,56,{ao:1}); K.light(x,170,100,'#ffd8a0',1600,360,{flick:x===760?0.3:0}); }
      // the windowsill's pots over the far side of the gap
      K.B.box(GX.plain('sill','#d8d2c4'),1530,76,0,1590,80,12,{ao:1});
      // the last stretch: her things. The bed, the bowl (full now), the key tray, the light under the door
      kit.catBed(K,2560,60,20); kit.bowl(K,2610,40);
      K.look(2610,40,40,'ごはん　ちゃんと入ってる');
      K.stage10Door=kit.door(K,2740,56,112,{out:'light',lightI:7000});
      K.glow(2740,0.6,8,30,'#ffd9a0',0.3,{flat:true,d:8}); K.light(2740,40,30,'#ffe0b0',1800,300,{});
      K.S.quad(GX.mat('doormat','fabric',['#5a5048'],40,{}),[2710,0.35,64],[2770,0.35,64],[2770,0.35,18],[2710,0.35,18]);
      // your voice along the way
      K.memory(300,'「ただいま　ナイン　いい子にしてた？」');
      K.memory(1130,'「ごめんね　今日も遅くなっちゃった」');
      K.memory(1640,'「頑張らなきゃ……みんな頑張ってるんだから」');
      K.memory(1990,'「大丈夫……大丈夫だから」');
      K.memory(2400,'「ごめんね……なんにもできなくなっちゃった」');
      K.memory(2660,'「長生きしてね」');
      K.motes(0,WX,10,190,0,WZ,30,'#ffe8c0');
    },
    draw(K,dt){ const d=K.stage10Door; if(!d) return; const R=NX.R, k=NX.N.clear?Math.min(1,R.clearT/0.45):0; d.set(R.msg==='title'?0:k); },
    gims:[
      // the hole you can see; the landing spot past it is the trap
      {type:'trapdoor',c:13,r:2,w:2,h:4,mat:floor,delay:0.06,seam:'#5e584c',handle:false},
      {type:'shift',c0:18,c1:26,hole:21,hw:2,mat:floor,min:40,max:150,look:150},
      {type:'pendulum',kind:'lamp',x:1180,zc:160,amp:100,period:1.8,phase:0,top:200,y:24,r:14},
      {type:'pendulum',kind:'lamp',x:1300,zc:160,amp:100,period:1.8,phase:PI,top:200,y:24,r:14},
      {type:'wind',x0:1440,x1:1600,z0:0,z1:320,dir:[-1,0],force:150,period:2.8,on:1.3,warn:0.5,phase:0,at:1440},
      {type:'fall',kind:'pot',at:1575,aim:true,lead:0,x:1600,z:160,warn:0.45,h:300},
      {type:'crumble',kind:'rotten',rect:{c:46,r:0,w:3,h:8},delay:0.45,mat:floor},
      {type:'shadow',at:2000,lag:1.6,until:2700}
    ]
  });
}
})();
