// nekoNine EXTRA: nights 5 to 7 — the white lab, the roof in the rain, the last train.
(function(){
'use strict';
const GX=window.NX_GFX, NX=window.NX=window.NX||{}; NX.STAGES=NX.STAGES||[];
const KIT=()=>NX.kit, TILE=40;
function grid(cols,f){ const m=[]; for(let r=0;r<8;r++){ let s=''; for(let c=0;c<cols;c++) s+=f(c,r); m.push(s); } return m; }

// ================================================================= 5 白い研究所
// Too clean, too bright. A laser across the floor, a lift over a gap (do not jump off it early),
// an arc that waits for you, blocks sent down the corridor, spikes in the floor, a shutter.
{
  const COLS=48;
  const map=grid(COLS,(c,r)=>(c>=9&&c<=12)?' ':(c>=34&&c<=35)?'s':(c%6===0?'g':'.'));
  const tile=()=>GX.mat('lab:tile','tiles',['#d4d8dc','#a8b0b8',{n:2,speck:1}],40,{shiny:60,spec:0.22});
  NX.STAGES.push({
    name:'白い研究所', theme:'lab', music:'lab',
    story:['「大丈夫」だけは　いつも早口だった','ぼくの名前は　ゆっくり呼ぶのに'],
    storyYou:['電話が鳴るたび「大丈夫です」','切ったあとも　まだ頭を下げてた'],
    map, sfc:'tile', pitDepth:220,
    tiles:{ '.':{mat:tile,sfc:'tile'}, 'g':{mat:()=>GX.mat('lab:tile2','tiles',['#c4ccd4','#9aa4ae',{n:2}],40,{shiny:60,spec:0.22}),sfc:'tile'},
      's':{mat:()=>GX.mat('spikeplate','metal',['#5a5e64'],40,{}),sfc:'metal'} },
    pitMat:()=>GX.mat('lab:pit','metal',['#4a5058'],40,{}), slabMat:()=>GX.mat('lab:slab','plaster',['#b8bec4'],40,{}),
    start:{x:60,z:160}, cps:[{x:1000,z:160}],
    goal:{x:1830,z:28,w:22,d:24,exit:[0,-1]},
    titleSpot:{x:1760,z:120,dir:6},
    look:{
      key:{dir:[-0.1,1,0.2],color:'#f0f6ff',i:1.9}, hemi:{sky:'#c4d0dc',ground:'#4a4e56',i:2.4}, fill:{color:'#c8d8f0',i:0.7},
      decay:1.4, exposure:1.0, bloom:0.4, thr:0.92, sat:0.9, contrast:1.05, vig:0.4, tint:'#f6faff', lift:'#0e1218', dofT:0.5, dofB:0.4,
      clear:'#0a0c10'
    },
    build(K){
      const kit=KIT(), WX=COLS*TILE, WZ=320;
      const wall=GX.mat('lab:wall','plaster',['#dadee2'],40,{}), low=GX.mat('lab:wainscot','tiles',['#b8c4cc','#8a96a0',{n:2}],40,{shiny:40});
      const door={x0:1802,x1:1858,y0:0,y1:112};
      kit.backWall(K,-40,WX+40,210,[door,{x0:560,x1:760,y0:60,y1:150},{x0:1100,x1:1300,y0:60,y1:150}],{mat:wall,lower:[low,50],cap:GX.plain('lab:cap','#e8ecf0'),thick:24});
      kit.sideWall(K,-26,0,0,WZ,60,low); kit.sideWall(K,WX,WX+26,0,WZ,60,low);
      // windows into the labs behind: benches, a screen, flasks glowing
      for(const wx of [660,1200]){ const r=GX.decal('labroom'+wx,100,45,(c,W,H)=>{ c.fillStyle='#9ab4c8'; c.fillRect(0,0,W,H); c.fillStyle='#e8f0f6'; c.fillRect(0,H*0.62,W,H*0.38);
          c.fillStyle='#5a6a78'; c.fillRect(6,H*0.5,W*0.4,4); c.fillRect(W*0.55,H*0.5,W*0.4,4); for(let i=0;i<6;i++){ c.fillStyle=['#7aff9a','#ff7ac8','#7ad0ff'][i%3]; c.fillRect(10+i*7,H*0.5-6,3,6); }
          c.fillStyle='#1a2a3a'; c.fillRect(W*0.62,H*0.18,W*0.24,H*0.26); c.fillStyle='#4af0c8'; c.fillRect(W*0.64,H*0.22,W*0.2,H*0.03); c.fillRect(W*0.64,H*0.3,W*0.12,H*0.03); });
        K.B.quad(GX.decalMat('glow0'),[wx-100,60,-22],[wx+100,60,-22],[wx+100,150,-22],[wx-100,150,-22],{uv:r,tint:[0.9,1,1.1]});
        K.B.box(GX.plain('labglass','#bcd8ec',{shiny:140,spec:0.9,transparent:true,opacity:0.18}),wx-100,60,-6,wx+100,150,-4,{ao:1});
        K.B.box(GX.plain('labframe','#9aa4ae'),wx-104,56,-6,wx+104,60,4,{ao:1}); K.B.box(GX.plain('labframe','#9aa4ae'),wx-104,150,-6,wx+104,154,4,{ao:1});
        K.glow(wx,105,-10,120,'#cfe8ff',0.08); }
      // the lights in the ceiling (long, cold) and their light
      for(let x=120;x<WX;x+=240){ K.B.box(GX.plain('tubelamp','#f4fbff',{glow:1.8}),x-44,196,30,x+44,198,40,{ao:1}); K.light(x,170,110,'#eef6ff',2600,420,{flick:x===1080?0.25:0}); }
      // benches, shelves of bottles, a cart, a sink; a biohazard sign; a clock
      K.box(GX.plain('lab:bench','#e8ecef',{shiny:40}),40,0,0,200,48,44,{solid:true,sfc:'metal'}); K.B.box(GX.plain('lab:benchtop','#2a3038',{shiny:70,spec:0.4}),38,48,-2,202,52,46,{ao:1});
      for(let i=0;i<8;i++){ const c=['#7aff9a','#ff7ac8','#7ad0ff','#ffd07a'][i%4]; K.B.cyl(GX.plain('flask'+c,c,{glow:1.2}),60+i*18,52,22,4,6,12,8,{}); }
      K.glow(120,60,30,60,'#9adfff',0.1);
      kit.shelf(K,240,330,0,26,120,{n:4,books:false});
      for(let y=34;y<120;y+=30) for(let x=250;x<322;x+=12) K.B.cyl(GX.plain('bottle','#a8c8d8',{shiny:120,spec:0.8,transparent:true,opacity:0.7}),x,y,12,3,3,10,6,{});
      K.box(GX.plain('lab:bench','#e8ecef',{shiny:40}),820,0,0,1000,48,44,{solid:true,sfc:'metal'}); K.B.box(GX.plain('lab:benchtop','#2a3038',{shiny:70,spec:0.4}),818,48,-2,1002,52,46,{ao:1});
      K.B.box(GX.plain('scope','#3a4048',{shiny:60}),850,52,14,870,80,30,{ao:1}); K.B.box(GX.plain('monitor','#1a2028'),900,52,8,960,92,14,{ao:1});
      const mr=GX.decal('labscreen',60,40,(c,W,H)=>{ c.fillStyle='#0a1a22'; c.fillRect(0,0,W,H);
        c.fillStyle='#4af0c8'; let prev=H/2;
        for(let x=0;x<W;x++){
          const y=Math.round(H*.5+Math.sin(x*.4)*8*Math.exp(-((x-W*.5)**2)/200));
          c.fillRect(x,Math.min(prev,y),1,Math.max(1,Math.abs(y-prev))); prev=y;
        } });
      K.B.quad(GX.decalMat('glow0'),[902,54,14.2],[958,54,14.2],[958,90,14.2],[902,90,14.2],{uv:mr,tint:[1.2,1.4,1.4]}); K.light(930,70,40,'#4af0c8',600,200,{});
      K.box(GX.plain('cart','#c8ccd2',{shiny:50}),1340,0,250,1400,40,290,{solid:true,sfc:'metal'});
      K.B.cyl(GX.plain('labclock','#f4f4f0'),1480,170,1,14,14,2,16,{}); K.B.cyl(GX.plain('labclockrim','#3a3e44'),1480,170,0,15.5,15.5,1.5,16,{open:true});
      K.look(930,60,46,'この線　ぼくのしっぽみたい');
      // the door out (a lab's, with a lamp)
      K.stage5Door=kit.door(K,1830,56,112,{out:'light',mat:GX.mat('door:lab','metal',['#c8ccd2'],80,{}),frame:GX.plain('labdoorframe','#7a848e')});
      K.B.box(GX.plain('exitsign','#2aff7a',{glow:1.5}),1814,122,0,1846,132,4,{ao:1}); K.glow(1830,127,6,26,'#3aff8a',0.35);
      // the pit's walls show its depth: hazard stripes along its edges
      for(const x of [358,520]) K.S.box(GX.mat('hazard','hazard',[{}],40,{}),x,0,0,x+2,0.4,WZ,{ao:1});
      K.motes(0,WX,10,190,0,WZ,24,'#eaf4ff');
    },
    draw(K,dt){ const d=K.stage5Door; if(!d) return; const R=NX.R, k=NX.N.clear?Math.min(1,R.clearT/0.45):0; d.set(R.msg==='title'?0:k); },
    ambience(S,R){ if(S.hum&&!R.msg) S.hum('lab',0.04,120,{type:'bandpass',q:2,osc:120,oscV:0.08}); },
    gims:[
      {type:'laser',x:250,at:120,period:1.6,on:0.72,warn:0.28,phase:0.4},
      {type:'platform',kind:'lift',x0:362,z0:120,x1:422,z1:200,path:[[458,120]],speed:72,wait:0.8},
      {type:'ceilspikes',x0:440,x1:520,z0:96,z1:224,y:60},
      {type:'arc',x:640,z0:20,z1:300,period:2.2,on:0.7,warn:0.4,phase:1.1,at:560},
      {type:'shots',kind:'block',at:760,aim:true,rel:true,from:[[520,0,-1,0]],first:0.35,period:1.3,until:1010,speed:320,max:3},
      {type:'laser',x:1160,at:1080,period:1.6,on:0.7,warn:0.3,phase:0},
      {type:'laser',x:1240,at:1080,period:1.6,on:0.7,warn:0.3,phase:0.8},
      {type:'spikes',x0:1360,x1:1440,z0:0,z1:320,step:true,delay:0.22,hold:1.2},
      {type:'shutter',x:1640,z0:0,z1:320,h:104,reach:26,warn:0.02,hold:1.4}
    ]
  });
}

// ================================================================= 6 雨の屋上
// Over the town in the storm: roofs with gaps between them, a skylight, gusts over the widest gap,
// crows, and lightning that finds the highest thing up here (her).
{
  const COLS=48;
  const gap=c=>(c>=12&&c<=13)||(c>=23&&c<=24)||(c>=36&&c<=37);
  const map=grid(COLS,(c,r)=>gap(c)?' ':'r');
  NX.STAGES.push({
    name:'雨の屋上', theme:'roof', music:'roof',
    story:['朝まで眠れない君と','窓の明かりを　ひとつずつ見送った'],
    storyYou:['最後のひとつが消えても','膝の上だけ　まだあたたかかった'],
    map, sfc:'wet', pitDepth:420,
    tiles:{ 'r':{mat:()=>GX.mat('roof:conc','concrete',['#5a5e66'],80,{shiny:60,spec:0.14}),sfc:'wet'} },
    pitMat:()=>GX.mat('roof:side','concrete',['#3a3e46'],80,{}), slabMat:()=>GX.mat('roof:side','concrete',['#3a3e46'],80,{}),
    start:{x:60,z:160}, cps:[{x:840,z:160}],
    goal:{x:1830,z:30,w:22,d:24,exit:[0,-1]},
    titleSpot:{x:1760,z:140,dir:6},
    look:{
      key:{dir:[-0.2,0.85,-0.5],color:'#a8b4d8',i:0.9}, hemi:{sky:'#4a5268',ground:'#16181e',i:2.4}, fill:{color:'#7a8ac8',i:0.8},
      decay:1.4, exposure:1.42, bloom:0.5, thr:0.88, sat:1.0, contrast:1.06, vig:0.55, tint:'#f0f4ff', lift:'#0a0c18', dofT:0.5, dofB:0.4,
      clear:'#05060c', fog:{color:'#121828',near:800,far:2400}, rain:2, wind:70, rainTint:[0.6,0.66,0.9]
    },
    build(K){
      const kit=KIT(), WX=COLS*TILE, WZ=320;
      // the town behind: a far skyline in the rain, and the next buildings' tops
      // Far buildings below the roof line: the old skyline was above the
      // frustum. Repeat four low-res blocks at their painted aspect instead
      // of stretching one small postcard across the entire course.
      const sky=GX.decal('roofsky',384,128,(c,W,H)=>KIT().paintNight(c,W,H,'rain'));
      const m=GX.decalMat('flat');
      for(let x=-600;x<WX+600;x+=768){
        K.S.quad(m,[x,-535,-700],[x+768,-535,-700],[x+768,-215,-700],[x,-215,-700],
          {uv:sky,tint:[0.66,0.76,0.98]});
      }
      // the parapet at the back of each roof, the edge in front; pipes, tanks, units
      for(const [a,b] of [[0,480],[560,920],[1000,1440],[1520,WX]]){
        K.box(GX.mat('roof:parapet','concrete',['#6a6e76'],40,{}),a,0,-14,b,26,0,{solid:true});
        K.S.box(GX.plain('roof:edge','#7a7e86'),a,0,WZ-3,b,4,WZ,{ao:1});
        kit.railing(K,a+4,b-4,-6,46,'#5a606a'); }
      // roof A: a water tank, an aerial with its red lamp
      K.B.cyl(GX.mat('tank','metal',['#8a9096'],40,{}),110,0,40,30,30,80,16,{}); K.B.cyl(GX.plain('tanklid','#6a7076'),110,80,40,30,4,8,16,{}); K.solid(80,10,140,70,90);
      K.B.box(GX.plain('aerial','#4a4e56'),420,0,20,424,180,24,{ao:1}); K.solid(416,16,428,28,180);
      K.B.box(GX.plain('aerialred','#ff3020',{glow:1.6}),418,180,18,426,186,26,{ao:1}); K.glow(422,184,24,12,'#ff3020',0.8,{pulse:t=>Math.sin(t*3)>0.3?1:0.15});
      // roof B: the skylight (its glass is the trap), the units round it, the way round behind
      K.box(GX.plain('acunit','#b8bcc0',{shiny:20}),640,0,250,760,44,320,{solid:true,sfc:'metal'}); kit.ac(K,700,44);
      K.box(GX.plain('roofduct','#7a8088',{shiny:30}),760,0,100,800,30,240,{solid:true,sfc:'metal'});
      { const fr=GX.plain('skyframe','#4a5058',{shiny:40}); K.S.box(fr,636,0,116,764,3,120,{ao:1}); K.S.box(fr,636,0,240,764,3,244,{ao:1}); K.S.box(fr,636,0,116,640,3,244,{ao:1}); K.S.box(fr,760,0,116,764,3,244,{ao:1}); }
      for(let x=650;x<760;x+=40) for(let z=110;z<250;z+=40) K.glow(x+20,-30,z+20,18,'#ffd8a0',0.12,{flat:true,d:18});
      K.light(700,-40,170,'#ffcf90',2200,260,{});
      // roof C: a billboard on the back with its lamps, laundry poles
      K.B.box(GX.plain('billframe','#3a3e46'),1080,40,-30,1360,170,-24,{ao:1});
      const bill=GX.decal('billboard',140,64,(c,W,H)=>{
        const stripes=['#2a5a9a','#46528e','#624a82','#7e4276','#9a3a6a'];
        stripes.forEach((ink,i)=>{ c.fillStyle=ink; c.fillRect(i*28,0,28,H); });
        c.fillStyle='#fff'; c.font='bold 22px sans-serif'; c.textAlign='center'; GX.inkText(c,'ねむれる夜を',W/2,H*0.5); c.font='12px sans-serif'; GX.inkText(c,'あなたに',W/2,H*0.8); });
      K.B.quad(GX.decalMat('glow0'),[1086,46,-23],[1354,46,-23],[1354,164,-23],[1086,164,-23],{uv:bill,tint:[1.1,1.1,1.2]});
      for(const x of [1120,1220,1320]){ K.B.box(GX.plain('billlamp','#2a2c30'),x-6,170,-24,x+6,176,-8,{ao:1}); K.light(x,168,0,'#fff0d0',900,200,{flick:x===1220?0.4:0}); }
      K.look(1220,40,60,'その「ねむれる夜」ひとつください');
      // roof D: the stair hut with its door (the way down), a light over it
      K.box(GX.mat('roof:hut','concrete',['#7a7e86'],40,{}),1760,0,-40,1900,130,0,{solid:true});
      K.stage6Door=kit.door(K,1830,52,104,{out:'light',mat:GX.mat('door:steel','metal',['#5d6470'],80,{})});
      K.B.box(GX.plain('hutlamp','#ffe8b0',{glow:1.6}),1822,112,0,1838,118,6,{ao:1}); K.light(1830,110,24,'#ffe0b0',2600,300,{}); K.glow(1830,0.6,40,60,'#ffe0b0',0.14,{flat:true,d:40});
      // far below in the gaps: the street, lit
      for(const [a,b] of [[480,560],[920,1000],[1440,1520]]){ for(let i=0;i<6;i++){ const x=a+10+((i*37)%60), z=20+i*50; K.glow(x,-400,z,8,i%2?'#ffd890':'#ffffff',0.6); }
        K.glow((a+b)/2,-410,160,60,'#ffb060',0.12,{flat:true,d:150}); K.light((a+b)/2,-300,160,'#ffb060',3000,500,{}); }
      for(const [x,z,w,d] of [[200,200,50,20],[860,260,40,18],[1150,160,60,22],[1650,240,50,20]]) kit.puddle(K,x,z,w,d);
      K.motes(0,WX,0,180,0,WZ,10,'#c8d8ff');
    },
    draw(K,dt){ const d=K.stage6Door; if(!d) return; const R=NX.R, k=NX.N.clear?Math.min(1,R.clearT/0.45):0; d.set(R.msg==='title'?0:k); },
    gims:[
      {type:'lightning',x0:140,x1:470,first:0.6,lock:1.1,follow:5,hold:0.36,every:1.4,r:26},
      {type:'crumble',kind:'glass',rect:{c:16,r:3,w:3,h:3},delay:0.12,depth:420},
      {type:'wind',x0:860,x1:1060,z0:0,z1:320,dir:[-1,0],force:150,period:3.0,on:1.3,warn:0.5,phase:0,at:870},
      {type:'shots',kind:'crow',at:1010,aim:true,rel:true,from:[[560,0,-1,0]],first:0.5,period:2.8,until:1420,speed:380,max:2},
      {type:'shots',kind:'crow',at:1010,aim:true,rel:true,from:[[-620,0,1,0]],first:1.9,period:2.8,until:1420,speed:620,max:2},
      {type:'lightning',x0:1520,x1:1780,first:0.3,lock:0.8,follow:6,hold:0.3,every:1.0,r:26}
    ]
  });
}

// ================================================================= 7 終電の駅
// The last train has gone. A sign that comes down, a crossing where the second train comes the moment
// you step on, a sign to hit your head on over the gap, a moving walkway that turns round.
{
  const COLS=52;
  const map=grid(COLS,(c,r)=>{
    if(c>=15&&c<=20) return 'b';                         // the tracks (ballast)
    if(c>=26&&c<=27) return ' ';                         // a gap before the walkway
    if(c>=28&&c<=38) return (r===3||r===4)?'w':' ';      // the walkway over the tracks below
    return r===7?'y':'p'; });
  NX.STAGES.push({
    name:'終電の駅', theme:'station', music:'station',
    story:['終電のドアが閉まる','君の足音は　降りてこなかった'],
    storyYou:['窓に映る知らない顔を見ていたら','降りる駅を　ひとつ過ぎていた'],
    map, sfc:'tile', pitDepth:260,
    tiles:{ 'p':{mat:()=>GX.mat('st:floor','tiles',['#a8a49a','#7a766e',{n:2,speck:2}],40,{shiny:40,spec:0.15}),sfc:'tile'},
      'y':{mat:()=>GX.mat('st:tactile','grate',['#e0b830',{hole:'#b08a20'}],20,{}),sfc:'tile'},
      'b':{mat:()=>GX.mat('st:ballast','gravel',['#5a5650'],40,{}),sfc:'stone'},
      'w':{mat:()=>GX.mat('st:walk','metal',['#6a7078'],40,{}),sfc:'metal'} },
    pitMat:()=>GX.mat('st:pit','concrete',['#3a3a3e'],40,{}), slabMat:()=>GX.mat('st:slab','concrete',['#5a5a5e'],40,{}),
    start:{x:60,z:160}, cps:[{x:910,z:160}],
    goal:{x:2050,z:160,w:30,d:150,exit:[1,0]},
    titleSpot:{x:1960,z:160,dir:4},
    look:{
      key:{dir:[-0.1,1,0.25],color:'#e8f4ec',i:1.5}, hemi:{sky:'#8a98a8',ground:'#2a2a2e',i:3.0}, fill:{color:'#a8c0d8',i:0.8},
      decay:1.4, exposure:1.25, bloom:0.45, thr:0.9, sat:0.92, contrast:1.06, vig:0.5, tint:'#f4fff8', lift:'#0c1010', dofT:0.5, dofB:0.4,
      clear:'#06080a'
    },
    build(K){
      const kit=KIT(), WX=COLS*TILE, WZ=320;
      const wall=GX.mat('st:wall','tiles',['#c8ccc4','#9aa098',{n:4}],40,{shiny:30}), low=GX.mat('st:low','tiles',['#5a7a6a','#3a5a4a',{n:4}],40,{shiny:30});
      kit.backWall(K,-40,WX+40,200,[{x0:596,x1:824,y0:0,y1:120},{x0:1036,x1:1564,y0:0,y1:200}],{mat:wall,lower:[low,40],cap:GX.plain('st:cap','#3a3e44'),thick:24});
      // the tunnel the trains come out of, dark, with a lamp in it
      K.S.quad(GX.plain('tunnel','#0a0b0e'),[596,0,-300],[824,0,-300],[824,120,-300],[596,120,-300]);
      for(const x of [596,824]) K.S.quad(GX.plain('tunnelside','#16171c'),x===596?[x,0,-300]:[x,0,0],x===596?[x,0,0]:[x,0,-300],x===596?[x,120,0]:[x,120,-300],x===596?[x,120,-300]:[x,120,0]);
      K.light(710,100,-150,'#ffcf80',600,300,{}); K.glow(710,110,-150,10,'#ffcf80',0.6);
      // the drop under the walkway: the tracks down there, a train's roof going by now and then
      K.S.box(GX.mat('st:lowtrack','gravel',['#3a3832'],40,{}),1040,-262,-40,1560,-260,WZ,{ao:1});
      for(const z of [70,250]) K.S.box(GX.plain('st:lowrail','#7a7c82',{shiny:60}),1040,-260,z-2,1560,-256,z+2,{ao:1});
      K.light(1300,-160,160,'#9ac0ff',1800,420,{});
      // lamps along the platform's roof (cool), a few flickering; signs hanging; the clock
      for(let x=100;x<WX;x+=200){ if(x>1040&&x<1560) continue; K.B.box(GX.plain('st:tube','#f0fff6',{glow:1.6}),x-40,190,40,x+40,192,48,{ao:1}); K.light(x,170,120,'#e8fff0',2200,420,{flick:x===500?0.3:0}); }
      // Below the lamps, above the bench and never over the crossing.
      const sgn=GX.decal('stsign',96,36,(c,W,H)=>{
        c.fillStyle='#f4f4f0'; c.fillRect(0,0,W,H);
        c.fillStyle='#167468'; c.fillRect(0,H-6,W,6);
        c.fillStyle='#11172a'; c.textAlign='center';
        c.font='bold 16px sans-serif'; GX.inkText(c,'ねこのまち',W/2,17);
        c.font='bold 9px sans-serif'; GX.inkText(c,'NEKONOMACHI',W/2,27);
      });
      const frame=GX.plain('sgnback','#344552');
      for(const x of [158,1180]){
        for(const dx of [-45,45]) K.B.box(frame,x+dx-1,134,-1,x+dx+1,200,2,{ao:1});
        K.B.box(frame,x-67,88,-2,x+67,136,2,{ao:1});
        K.B.card(GX.decalMat('lit'),x,112,2.2,64,22,sgn);
      }
      kit.wallClock(K,960,106,0,12);
      K.look(960,60,40,'もう零時十二分　始発まで何度寝？');
      // benches, vending machines, a timetable, a bin
      for(const x of [140,420,1720]){ K.box(GX.plain('bench','#4a7a9a',{shiny:30}),x-40,14,10,x+40,22,36,{solid:true,sfc:'metal'}); for(const lx of [x-34,x+30]) K.B.box(GX.plain('benchleg','#3a3e44'),lx,0,14,lx+4,14,32,{ao:1}); }
      kit.vending(K,300,0,{col:'#e04040'}); kit.vending(K,350,0,{col:'#3a7ad8'}); kit.vending(K,1880,0,{col:'#e09a30'});
      K.look(1880,60,50,'あの赤い缶　いちばん上かあ');
      const tt=GX.decal('timetable',40,56,(c,W,H)=>{ c.fillStyle='#f8f8f4'; c.fillRect(0,0,W,H); c.fillStyle='#2a4a8a'; c.fillRect(0,0,W,8); c.fillStyle='#333'; for(let i=0;i<9;i++){ c.fillRect(3,11+i*5,6,2); for(let j=0;j<4;j++) c.fillRect(12+j*7,11+i*5,4,2); } c.fillStyle='#d03030'; c.fillRect(12,51,4,2); });
      K.B.quad(GX.decalMat('lit'),[480,60,1],[520,60,1],[520,116,1],[480,116,1],{uv:tt});
      kit.drum(K,1640,20,'#4a5a6a');
      // the crossing's signs to the sides of the tracks; the walkway's rails and ads hanging over it
      K.box(GX.plain('st:post','#d8d8d0'),1046,0,90,1050,70,94,{solid:true});
      const ad=GX.decal('stad',60,24,(c,W,H)=>{ c.fillStyle='#f0c840'; c.fillRect(0,0,W,H); c.fillStyle='#2a2a2a'; c.font='bold 11px sans-serif'; c.textAlign='center'; GX.inkText(c,'休もう',W/2,H*0.66); });
      for(const [x0,x1] of [[1300,1400],[1440,1540]]){ K.box(GX.plain('adframe','#3a3e46'),x0,70,108,x1,92,212,{solid:true,top:false}); K.B.quad(GX.decalMat('lit'),[x0+2,92.3,210],[x1-2,92.3,210],[x1-2,92.3,110],[x0+2,92.3,110],{uv:ad}); }
      K.B.box(GX.plain('adhang','#2a2c30'),1348,92,158,1352,200,162,{ao:1}); K.B.box(GX.plain('adhang','#2a2c30'),1488,92,158,1492,200,162,{ao:1});
      // the way out: the stairs down at the end, lit
      K.glow(WX-10,60,160,160,'#fff0d0',0.2,{up:true,h:120,cell:GX.FX.SOFT}); K.light(WX+40,90,160,'#fff0d8',3600,520,{});
      K.motes(0,WX,10,190,0,WZ,20,'#e8fff0');
    },
    ambience(S,R){ if(S.hum&&!R.msg) S.hum('station',0.03,60,{type:'lowpass'}); },
    gims:[
      {type:'fall',kind:'sign',at:200,aim:true,lead:1.05,x:300,z:160,warn:0.6,h:150},
      {type:'train',x0:600,x1:820,at:530,cars:3,speed:1350,warn:1.1,breath:1.6,warn2:0.45,onStep:0.2,quiet:3.0},
      {type:'belt',x0:1104,x1:1560,z0:120,z1:200,v:120,flipAt:1300,v2:-330,flipWarn:0.5}
    ]
  });
}
})();
