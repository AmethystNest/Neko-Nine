// Neko Nine: story text and the ten stages.
(function(root){
'use strict';
const E=root.NEKO_ENGINE;
const G=E.G;

const PROLOGUE=[
  '猫には九つの命があるという',
  'だから君はぼくを「ナイン」と呼んだ',
  '「長生きしてね」って笑いながら'
];

const STAGES=[
// ---------------------------------------------------------------- 1
{
  name:'はじまりの廊下', theme:'hall',
  story:['君が帰ってこない夜が三日つづいた','だから今度はぼくが君を探しにいく'],
  storyYou:['会社に泊まりこんで三日目の夜','ナインのごはん　ちゃんと足りてるかな'],
  floors:[[0,300]],
  checkpoint:{x:520},
  goal:{x:905},
  ents:F=>[
    // Hidden trapdoor: ordinary floor until stood on.
    F.TrapFloor({x:300,w:150,dir:'lr',delay:0.10,speed:720}),
    // Visible pit that slides under the landing spot of a committed jump.
    F.ShiftPit({x0:450,x1:1000,px:580,pw:140,minShift:50,maxShift:170,look:150,speed:760})
  ]
},
// ---------------------------------------------------------------- 2
{
  name:'雨の路地', theme:'alley', rain:1,
  story:['外の世界はつめたくてうるさい','君はいつもこんな雨の中を帰ってきていたんだね'],
  storyYou:['傘をさす気力ももう残っていなかった','雨の音だけがやけにやさしかった'],
  floors:[[0,350],[500,680],[880,1000]],
  checkpoint:{x:590},
  goal:{x:905},
  ents:F=>[
    F.Deco({type:'window',x:304,y:150}),
    F.FallBlock({x:292,w:24,h:24,y0:130,tx:205,delay:0,gravity:3000,style:'pot',landSE:'pot',shadow:true}),
    // a delivery truck backs down the alley; the steel plate over the roadworks is the second joke
    F.Truck({startX:1010,minX:470,speed:520,when:w=>w.P.x>=640&&w.P.x<760}),
    F.TrapFloor({x:680,w:200,dir:'mid',delay:0.05,speed:900,style:'plate',armed:w=>!!w.flags.wallDone})
  ]
},
// ---------------------------------------------------------------- 3
{
  name:'錆びた工場', theme:'factory',
  story:['「頑張らなきゃ」って君は毎朝つぶやいて出かけた','もう十分すぎるくらい頑張っていたのに'],
  storyYou:['「頑張らなきゃ」って言わないと立てなかった','言うたびに何かが少しずつすり減っていった'],
  floors:[[0,600],[740,1000]],
  checkpoint:{x:560},
  goal:{x:920},
  ents:F=>{
    const A=F.Crusher({x:330,w:90,h:150,tx:285,delay:0.2,fallSpeed:920,hold:0.55,riseSpeed:430});
    const B=F.Crusher({x:420,w:90,h:150,delay:0.05,fallSpeed:1100,hold:0.7,riseSpeed:430,
      when:w=>w.P.x>=408 && A.st==='done'});
    return [A,B,
      // Fired at whoever stands still waiting for the second press.
      F.Shot({from:'left',y:G-22,w:54,h:8,speed:720,delay:0.1,style:'bolt',when:w=>B.st==='hold'&&w.P.x<540}),
      F.DropFloor({x:600,w:140,delay:0.14,speed:520}),
      // A rivet gun by the exit fires back.
      F.Shot({from:'right',y:G-22,w:54,h:8,speed:900,delay:0.0,style:'bolt',tx:800})
    ];
  }
},
// ---------------------------------------------------------------- 4
{
  name:'地下水路', theme:'sewer',
  story:['最後に君の笑った顔を見たのは','いつだっただろう'],
  storyYou:['最後に笑ったのはいつだっただろう','……ナインの寝顔を見たときかな'],
  floors:[[0,432],[528,1000]],
  checkpoint:{x:555},
  goal:{x:905},
  ents:F=>[
    F.Spikes({x:292,w:96,maxH:42,tx:280,delay:0.12,riseSpeed:300,hold:0.48,fallSpeed:220,style:'jet',se:'waterjet'}),
    F.DropFloor({x:432,w:96,delay:0.5,crack:true,gravity:1500,se:'floorbreak',style:'crumble'}),
    F.FallBlock({x:649,w:82,h:86,y0:90-86,tx:565,delay:0.16,speed:760,solid:true,style:'stone',shadow:true}),
    F.Spikes({x:779,w:92,maxH:128,tx:735,delay:0.12,riseSpeed:760,permanent:true,style:'jet',se:'waterjet'})
  ]
},
// ---------------------------------------------------------------- 5
{
  name:'白い研究所', theme:'lab',
  story:['「大丈夫」が君の口ぐせだった','ぜんぜん大丈夫じゃない声で'],
  storyYou:['「大丈夫です」って今日も何回言っただろう','ほんとうは一回も大丈夫じゃなかった'],
  floors:[[0,1000]],
  checkpoint:{x:505},
  goal:{x:905},
  ents:F=>[
    F.Laser({x:250,y0:90,y1:G,tx:150,warm:0.28,onT:0.72,offT:0.62}),
    F.Lift({x:335,w:100,rise:272,speed:440}),
    F.SpikeRow({x:335,w:100,y:90,h:38,dirn:'down'}),
    F.Arc({x:585,w:28,maxH:G-60,tx:470,delay:0.22,riseSpeed:560,hold:0.3}),
    F.Shot({from:'right',y:G-21,w:74,h:42,speed:760,tx:540,delay:0.35,style:'block',se:'slide'}),
    F.Shot({from:'right',y:G-150,w:74,h:42,speed:760,tx:540,delay:1.6,style:'block',se:'slide'}),
    F.Shutter({x:766,w:58,top:90,tx:735,delay:0.05,dropSpeed:1350,holdClosed:1.6,riseSpeed:520,gap:70})
  ]
},
// ---------------------------------------------------------------- 6
{
  name:'雨の屋上', theme:'roof', rain:2,
  story:['ごはんを食べることも眠ることも','君はいつからかできなくなっていった'],
  storyYou:['眠れない夜は窓から街の灯りを数えた','あの灯りのどれかに帰りたかった'],
  floors:[[0,360,420],[470,530,400],[590,640,400],[800,1000,430]],
  checkpoint:{x:612,y:400},
  goal:{x:915,y:430},
  deathY:600,
  ents:F=>[
    F.Lightning({lock:0.5,strike:1.0,predict:true,width:34,when:w=>w.P.x>=150&&w.P.x<360}),
    F.DropFloor({x:530,w:60,y:400,thick:14,delay:0.04,gravity:1800,style:'glass',se:'glass'}),
    F.Wind({x0:600,x1:840,v:-175,onT:1.3,offT:1.7,phase:0}),
    // the wind drops and you want to jump... a crow comes in at the height of that jump.
    // Leap at once and you meet it mid-air; let it pass first.
    F.Shot({from:'right',y:225,w:34,h:18,speed:1000,delay:0,style:'crow',se:'swoosh',warnSE:'crow',
      when:w=>w.P.ground&&w.P.x>=590&&w.P.x<=640&&!w.ents[2].active}),
    // ...and its partner swoops in low from behind once you land. Don't linger.
    F.Shot({from:'left',x0:560,y:430-20,w:34,h:18,speed:760,delay:0.2,style:'crow',se:'swoosh',warnSE:'crow',when:w=>w.P.ground&&w.P.x>=800})
  ]
},
// ---------------------------------------------------------------- 7
{
  name:'終電の駅', theme:'station', width:1600,
  story:['終電で帰ってきて始発でまた出ていく','そんな君が今夜は最終電車にもいなかった'],
  storyYou:['終電の窓に映った顔が知らない人みたいだった','ナインが待ってる　それだけでまた歩けた'],
  floors:[[0,1000],[1120,1600]],
  checkpoint:{x:900},
  goal:{x:1520},
  ents:F=>[
    F.Block({x:300,y:G-84,w:46,h:84,style:'vending'}),
    // One train passes and the gates lift... but the moment you step onto the tracks,
    // the bell starts again and a second train comes.
    F.Crossing({x0:600,x1:820,tx:530,trains:[{at:1.1,dur:0.75},{enter:2.0,delay:0.6,dur:0.75}],bells:[[0,2.0]]}),
    F.Bonk({x:990,y:G-180,w:80,h:36,style:'ad'}),
    F.Conveyor({x:1120,w:300,v:140,rx:1290,rv:-430}),
    // The obvious escape jump from the reversing walkway hits a hidden block.
    F.Bonk({x:1288,y:G-176,w:110,h:34,style:'ad'})
  ]
},
// ---------------------------------------------------------------- 8
{
  name:'時計塔', theme:'clock', width:1400,
  story:['時間は巻き戻らない','命は何度でも戻ってくるのに'],
  storyYou:['時計ばかり見ていた','朝が来るのがこわかった'],
  spawn:{x:80,y:420},
  floors:[[0,760],[1040,1400]],
  checkpoint:{x:648},
  goal:{x:1300},
  ents:F=>[
    F.Pendulum({px:245,py:90,len:290,amp:0.72,period:2.2,phase:0,r:20}),
    F.Pendulum({px:480,py:90,len:290,amp:0.72,period:2.2,phase:1.1,r:20}),
    F.Spring({x:690,w:40,power:1150}),
    F.Spikes({x:630,w:160,y:90,maxH:34,dirn:'down',delay:0,riseSpeed:900,permanent:true,when:w=>w.P.vy<-900}),
    F.DropFloor({x:790,w:135,y:250,thick:20,delay:0.02,speed:1100,style:'ledge',se:'trapdoor',
      when:(w,e)=>w.P.ground&&w.P.ref===e.s&&w.P.x>=896}),
    F.FakeDoor({x:905,y:250}),
    F.SpikeRow({x:760,w:280,y:G+120,h:26}),
    F.Crusher({x:1240,w:84,h:78,delay:0.12,fallSpeed:1100,lockGoal:true,hold:0.7,riseSpeed:380,style:'bell',se:'bellslam',
      when:w=>w.P.ground&&w.P.x>=1160&&w.P.y>=G-1})
  ]
},
// ---------------------------------------------------------------- 9
{
  name:'暗闇', theme:'dark', width:2600,
  story:['君の心の中もこんなに暗かったのかな','ひとりでずっとここを歩いていたのかな'],
  storyYou:['やっと帰った部屋にナインはいなかった','明かりをつける気力もなくてずっと待っていた'],
  floors:[[0,420],[520,700],[800,1000],[1300,1720],[1800,1880],[1990,2600]],
  checkpoint:{x:1330},
  goal:{x:2480},
  ents:F=>[
    // your own shadow walks the path you walked a moment ago: don't stop for long
    F.Shadow({tx:170,delay:1.8}),
    F.DropFloor({x:700,w:100,delay:0.45,crack:true,gravity:1500,se:'floorbreak',style:'crumble'}),
    F.Mover({x:1030,y:G-14,w:120,h:16,ax:'x',range:140,period:2.2,style:'plank'}),
    F.FallBlock({x:1440,w:40,h:40,y0:-60,tx:1300,delay:0.08,gravity:2600,style:'rock',landSE:'blockfall',shadow:true}),
    F.Light({x:1935,y:300,r:130,warm:true,lantern:true}),
    F.TrapFloor({x:1880,w:110,dir:'mid',delay:0.03,speed:900})
  ]
},
// ---------------------------------------------------------------- 10
{
  name:'ただいま', theme:'home', width:3150,
  story:['見覚えのある廊下','ドアの向こうに君の気配がする'],
  storyYou:['ドアの向こうで小さな足音がした','……ナイン？'],
  // The way home: the journey comes back once more, but as the things of an old apartment hallway.
  floors:[[0,470],[1030,1480],[1580,1900],[2000,3150]],
  checkpoint:{x:1430},
  goal:{x:3050,locked:false},
  final:true,
  // the darkness of stage 9 follows you in, and lifts on the way to the door
  dusk:{from:0.84,x0:300,x1:2750},
  // the owner's voice, remembered along the way home
  memories:[
    {x:300, text:'「ただいま　ナイン　いい子にしてた？」'},
    {x:1130,text:'「ごめんね　今日も遅くなっちゃった」'},
    {x:1640,text:'「頑張らなきゃ……みんな頑張ってるんだから」'},
    {x:1990,y:292,text:'「大丈夫……大丈夫だから」'},
    {x:2400,text:'「ごめんね……なんにもできなくなっちゃった」'},
    {x:2800,text:'「長生きしてね」'}
  ],
  ents:F=>[
    // 1: the old floorboards: the spot you remember is honest now. The landing spot is not.
    F.TrapFloor({x:470,w:140,dir:'lr',delay:0.03,speed:900}),
    F.ShiftPit({x0:610,x1:1030,px:700,pw:120,minShift:40,maxShift:150,look:150,speed:800}),
    // 8: pendant lamps swinging in the draught. They clear a walking cat; jump like you did in the
    //    clock tower and you meet them
    F.Pendulum({px:1190,py:90,len:262,amp:0.4,period:1.8,phase:0,r:18,style:'lamp'}),
    F.Pendulum({px:1300,py:90,len:262,amp:0.4,period:1.8,phase:0.9,r:18,style:'lamp'}),
    // 6: the corridor window is open: a headwind over the gap. Jump into it and you fall short.
    F.Wind({x0:1440,x1:1575,v:-240,onT:1.3,offT:1.5,phase:0}),
    // 2: a pot on the windowsill above your landing spot. Hop short and let it fall.
    F.Deco({type:'window',x:1702,y:150}),
    F.FallBlock({x:1690,w:24,h:24,y0:130,tx:1590,delay:0,gravity:3000,style:'pot',landSE:'pot',shadow:true}),
    // 4: rotten boards before the last stretch
    F.DropFloor({x:1900,w:100,delay:0.45,crack:true,gravity:1500,se:'floorbreak',style:'crumble'}),
    // 9: and your shadow from the dark follows you in. Don't stop now.
    F.Shadow({tx:2150,delay:1.6}),
    F.Light({x:3050,y:370,r:170,warm:true,doorGlow:true})
  ]
}
];

// ============================================================================
// Second lap (after the first ending): the same nights, told from your side
// toward the dawn. Each stage twists one thing the first lap taught you.
// ============================================================================
const PROLOGUE2=[
  '同じ夜をもう一度',
  'こんどは君のほうから'
];
let TG1=560,TG2=720,PER=1.8,PH2=0.5;
const LOOP2={
  // 1: an alarm clock hops down the hall. Jump it and it jumps with you; walk under its hop.
  0:{floors:[[0,1000]],checkpoint:{x:520},
    ents:F=>{
      // (starting again from the checkpoint, only the second one is left)
      const A=F.AlarmClock({from:'right',x0:1040,speed:170,hopH:112,hopT:0.8,when:w=>w.P.x>=180&&w.P.x<500});
      return [A,
        // the snooze: a second one drops in front of the door once the first has gone by
        F.AlarmClock({from:'right',x0:860,drop:true,speed:150,hopH:104,hopT:0.74,when:w=>w.P.x>=520&&(A.st==='idle'||A.x<w.P.x-40)})];
    }},
  // 2: notifications pop up over a long gap, one after another, and don't stay long.
  //    Twice, the one lined up where you'd walk on is already read: it drops.
  //    (one gap, nothing to split: no checkpoint here, only the hints)
  1:{floors:[[0,260],[960,1000]],checkpoint:null,goal:{x:975},
    ents:F=>[
      // One path, one banner at a time. Land on one and the next pops up right beside you...
      // already read: it drops. The real next one only comes if you stay put for a moment.
      F.Banners({tx:200,items:[
        {x:290,y:G-10,at:0,life:6},
        {x:410,y:G-10,onLand:0,fake:true},
        {x:440,y:G-120,afterStill:[0,0.7],life:4},
        {x:590,y:G-80,onLand:2,life:4},
        {x:720,y:G-80,onLand:3,fake:true},
        {x:740,y:G-190,afterStill:[3,0.7],life:4}]})
    ]},
  // 3: the presses, on a dizzy head: left and right trade places until the edge
  2:{ents:F=>[
      F.Dizzy({x0:250,x1:600,off:545}),
      F.Crusher({x:320,w:90,h:150,ceil:39,period:1.9,phase:0,fallSpeed:1000,hold:0.3,riseSpeed:560}),
      F.Crusher({x:445,w:90,h:150,ceil:39,period:1.9,phase:0.55,fallSpeed:1000,hold:0.3,riseSpeed:560}),
      F.DropFloor({x:600,w:140,delay:0.14,speed:520}),
      F.Shot({from:'right',y:G-22,w:54,h:8,speed:900,delay:0.0,style:'bolt',tx:800})
    ]},
  // 4: the walkway over the water is only there while its lamp is lit. Past the stone,
  //    two failing tubes flicker out of step with each other: read their rhythm.
  //    (the stone in the middle is a place to catch your breath, and the checkpoint)
  3:{floors:[[0,260],[410,480],[900,1000]],checkpoint:{x:445},
    ents:F=>[
      F.LightFloor({x:260,w:150,onT:1.5,offT:1.3,phase:0}),
      F.LightFloor({x:480,w:215,seq:[[0.95,0.6],[0.3,0.3],[1.3,0.75],[0.25,0.4]],phase:0}),
      F.LightFloor({x:695,w:205,seq:[[0.7,0.9],[1.15,0.45],[0.3,0.35],[0.8,0.55]],phase:0.7})
    ]},
  // 5: the lab is a check-up now: every trap of the first night, and a scan that sweeps from
  //    both sides. Hold still while it passes ("大丈夫です" is only true if you don't move).
  4:{ents:F=>[
      F.Scanner({x0:40,x1:980,bw:26,warn:0.7,sweep:1.3,rest:1.0,both:true,tx:130}),
      F.Laser({x:250,y0:90,y1:G,tx:150,warm:0.28,onT:0.72,offT:0.62}),
      F.Lift({x:335,w:100,rise:272,speed:440}),
      F.SpikeRow({x:335,w:100,y:90,h:38,dirn:'down'}),
      F.Arc({x:585,w:28,maxH:G-60,tx:470,delay:0.22,riseSpeed:560,hold:0.3}),
      F.Shot({from:'right',y:G-21,w:74,h:42,speed:760,tx:540,delay:0.35,style:'block',se:'slide'}),
      F.Shot({from:'right',y:G-150,w:74,h:42,speed:760,tx:540,delay:1.6,style:'block',se:'slide'}),
      F.Shutter({x:766,w:58,top:90,tx:735,delay:0.05,dropSpeed:1350,holdClosed:1.6,riseSpeed:520,gap:70})
    ]},
  // 6: an umbrella by the parapet. Held open, you drift down slowly and the gusts carry you
  5:{floors:[[0,260,420],[860,1000,430]],checkpoint:null,goal:{x:945,y:430},
    ents:F=>[
      F.Umbrella({x:200,y:420,boost:70}),
      F.Wind({x0:240,x1:920,v:90,onT:1.8,offT:3.0,phase:1.15}),
      // the storm strikes two fixed spots over the gap, one after the other: the warning shows where
      F.Lightning({targets:[TG1],lock:0,strike:0.9,width:56,hold:0.5,period:PER,phase:0,tx:120}),
      F.Lightning({targets:[TG2],lock:0,strike:0.9,width:56,hold:0.5,period:PER,phase:PH2,tx:120}),
      // the crows want the umbrella. The first swoops in low from behind the moment you land: hop it.
      F.Shot({from:'left',x0:720,y:430-20,w:34,h:18,speed:620,delay:0.2,style:'crow',se:'swoosh',warnSE:'crow',
        when:w=>w.P.ground&&w.P.x>=860}),
      // The second waits until you're back on solid ground after that (however long the hop took),
      // then comes from the front at head height a beat later. Stay down.
      F.Shot({from:'right',y:352,w:34,h:34,speed:700,delay:0.6,style:'crow',se:'swoosh',warnSE:'crow',
        when:w=>{ const c1=w.ents[4]; return (c1.st==='done'||(c1.st==='fly'&&c1.x>w.P.x+40))&&w.P.ground; }})
    ]},
  // 7: rush hour walks toward you and shoves you back toward the tracks
  6:{ents:F=>[
      F.Block({x:300,y:G-84,w:46,h:84,style:'vending'}),
      F.Crossing({x0:600,x1:820,tx:530,trains:[{at:1.1,dur:0.75},{enter:2.0,delay:0.6,dur:0.75}],bells:[[0,2.0]]}),
      // off the last train, the crowd comes up from the crossing toward you. Get shoved all the way back and
      // you're pinned against the vending machine.
      F.Crowd({tx:380,spawnX:582,endX:352,speed:130,count:6,heights:[76,84,70,82,74,86],gaps:[1.25,1.6,1.1,1.45,1.3]}),
      // past the crossing, the next wave comes up behind you, heading for the same train:
      // it shoves you toward the edge of the platform (and the hanging ad is still over the gap)
      F.Crowd({dir:1,when:w=>w.P.x>=880,spawnX:835,endX:1050,speed:125,count:4,heights:[80,74,86,78],gaps:[0.9,1.1,0.8]}),
      F.Bonk({x:990,y:G-180,w:80,h:36,style:'ad'}),
      F.Conveyor({x:1120,w:300,v:140,rx:1290,rv:-430}),
      F.Bonk({x:1288,y:G-176,w:110,h:34,style:'ad'})
    ]},
  // 8: the clock tower's time runs only while you walk. Waiting won't help; pace back and forth where it's safe.
  7:{ents:F=>{
      const es=STAGES[7].ents(F);
      // a third blade between the two, out of step with both
      es.push(F.Pendulum({px:362,py:90,len:290,amp:0.72,period:2.2,phase:1.65,r:20}));
      // past the ledge, another blade swings over where you land: pace the ledge to time the leap
      es.push(F.Pendulum({px:1120,py:90,len:290,amp:0.6,period:2.0,phase:0.4,r:20}));
      for(const e of es) if(e.constructor.name==='Pendulum'){ e.superhot=true; }
      return es;
    }},
  // 9: the room you waited in with the lights off: the dark closes in from both sides.
  8:{ents:F=>{
      const es=STAGES[8].ents(F).filter(e=>e.constructor.name!=='Shadow');
      return [F.DarkChase({startX:-80,tx:170,speed:133,accel:9,maxSpeed:194,leash:700,boostX:2150,boostSpeed:216}),...es,
        F.DarkChase({side:'right',startX:2700,speed:60,minX:2540,tx:1330})];
    }},
  // 10: the way home, told from your side: the things of those nights that could happen in any
  //     home come back once more. The dark thins and the voices are from tonight.
  9:{floors:[[0,700],[960,1180],[1250,1400],[1720,1790],[2040,2100],[3000,3150]],checkpoint:{x:1330},
    dusk:{from:0.62,x0:300,x1:2750},
    memories:[
      {x:300, text:'「ナイン……どこにいるの」'},
      {x:1130,text:'「会社に電話しなきゃ……休みますって」'},
      {x:1640,text:'「こわかったけどちゃんと言えた」'},
      {x:1990,y:292,text:'「大丈夫じゃないって言ってもいいんだ」'},
      {x:2400,text:'「ドアの向こうで小さな音がした」'},
      {x:2800,text:'「……ナイン？」'}
    ],
    ents:F=>[
      // the alarm (stage 1)
      F.AlarmClock({from:'right',x0:690,speed:160,hopH:110,hopT:0.8,when:w=>w.P.x>=160&&w.P.x<600}),
      // the notifications (stage 2): the one that pops up beside you is already read; wait for the real one
      F.Banners({tx:640,items:[
        {x:712,y:G-24,at:0,life:6},
        {x:822,y:G-24,onLand:0,fake:true},
        {x:840,y:G-130,afterStill:[0,0.7],life:4}]}),
      // the dizziness (stage 3), over a small gap this time
      F.Dizzy({x0:1040,x1:1400,off:1290}),
      // the lamps (stage 4): two failing tubes out of step over the water, and one more after
      F.LightFloor({x:1400,w:160,seq:[[1.2,0.5],[0.35,0.3],[0.9,0.6]],phase:1.2}),
      F.LightFloor({x:1560,w:160,seq:[[0.7,0.6],[1.1,0.35],[0.3,0.4]],phase:0.5}),
      F.LightFloor({x:1790,w:250,seq:[[0.9,0.7],[0.3,0.3],[1.2,0.5]],phase:2.1}),
      // and then the dark of stage 9 and your own shadow come after you together, and the floor
      // gives way behind you all the way to the door. Flat out, or it's over.
      F.DarkChase({startX:1820,tx:2040,speed:222,accel:66,maxSpeed:254,leash:220}),
      F.Shadow({tx:2040,delay:1.2}),
      F.Collapse({x0:2100,x1:3000,speed:254,tx:2130}),
      F.Light({x:3050,y:370,r:170,warm:true,doorGlow:true})
    ]}
};
for(const k in LOOP2) STAGES[k].loop2=LOOP2[k];

// ============================================================================
// Extra (after the dawn): the night before everything. A stray kitten with no
// name yet, a rainy evening, and the umbrella that stopped. It ends where the
// first prologue begins. The kitten jumps lower: boxes and eaves are its stairs.
// ============================================================================
const PREQUEL_PROLOGUE=[
  'これはぼくにまだ名前がなかったころの話',
  'そのころのことはもうほとんど覚えていない',
  'でもあの夜の雨のにおいだけは覚えてる'
];
// after the last stage: the meeting, then the first prologue word for word
const PREQUEL_EPILOGUE=[
  ['cat',['ひとつだけ立ち止まった傘があった','その人はしゃがんで　ぼくと同じ高さになった']],
  ['you',['「ひとりなの？」','「……うちにくる？」']],
  ['cat',['その人の部屋は二階にあって　あたたかかった','青いタオルでぼくをていねいにふいてくれた']],
  ['you',['「名前　なにがいいかな」']],
  ['cat',PROLOGUE]
];
const KITTEN={jump:600,kitten:true};
const PREQUEL=[
// ---------------------------------------------------------------- extra 1
// The alley at ground level, packed with small things that are huge to a kitten: a box, a flowerpot,
// a soggy crate over the ditch, a car's splash, lanterns you mustn't jump into, runoff that drags you back
// under a broken gutter, a crate bobbing in the ditch, a loose manhole, and a car coming up behind you.
Object.assign({
  name:'夕立の路地', theme:'alleyEve', rain:1, width:2600,
  story:['ぼくはひとりだった','雨はつめたくて　車の音はおおきくて'],
  floors:[[0,560],[680,1380],[1600,1740],[1824,2600]],
  checkpoint:{x:1650},
  goal:{x:2550}, goalStyle:'shelter',
  ents:F=>[
    // 0 a cardboard box in the way: a kitten can hop that much
    F.Block({x:190,y:G-44,w:58,h:44,style:'box'}),
    // 1 a flowerpot tips off a windowsill just as you land: wait a beat
    F.FallBlock({x:372,w:24,h:24,y0:130,balcony:true,tx:300,delay:0,gravity:3000,style:'pot',landSE:'pot',shadow:true}),
    // 2 a box lying across the ditch looks like a bridge. It is soaked through, and it doesn't reach the far side.
    F.DropFloor({x:568,w:72,y:G,thick:50,delay:0.3,crack:true,crackSE:'boxsog',gravity:900,se:'splash',style:'box'}),
    // 3 a car goes by on the street ahead: headlights, then the puddle comes at you as a wave. Jump it here,
    //   before the lanterns.
    F.Shot({from:'right',x0:1150,y:G-13,w:34,h:26,speed:520,delay:0.45,style:'wave',se:'splash',when:w=>w.P.x>=700}),
    // 4-5 paper lanterns swinging low over the alley: walk under them, but a jump here meets one
    F.Pendulum({px:1120,py:90,len:262,amp:0.42,period:1.9,phase:0,r:18,style:'lamp'}),
    F.Pendulum({px:1260,py:90,len:262,amp:0.42,period:1.9,phase:0.95,r:18,style:'lamp'}),
    // 6 runoff pours down the alley toward the ditch and drags at your feet...
    F.Conveyor({x:1160,w:180,v:-110,style:'stream'}),
    // 7 ...right under a broken gutter that keeps a rhythm
    F.Spikes({x:1214,w:44,y:150,dirn:'down',maxH:G-150,style:'pour',se:'pour',delay:0.15,riseSpeed:1600,fallSpeed:1600,
      hold:0.8,repeat:true,offT:1.2,when:w=>w.P.x>=1110}),
    // 8 the second ditch is too wide for a kitten, but a crate is floating in it, bobbing on the runoff
    F.Mover({x:1445,y:404,w:70,h:16,ax:'y',range:22,period:1.7,style:'float'}),
    // 9 a manhole cover that isn't seated: it tips under a kitten's weight
    F.TrapFloor({x:1740,w:84,dir:'rl',delay:0.02,speed:900,style:'manhole'}),
    // 10 another car, this time from behind you: its lights come up over your shoulder
    F.Shot({from:'left',x0:1700,y:G-13,w:34,h:26,speed:520,delay:0.3,style:'wave',se:'splash',when:w=>w.P.x>=1900}),
    // 11 the last gutter by the shelter
    F.Spikes({x:2450,w:44,y:150,dirn:'down',maxH:G-150,style:'pour',se:'pour',delay:0.15,riseSpeed:1600,fallSpeed:1600,
      hold:0.7,repeat:true,offT:1.0,when:w=>w.P.x>=2350&&w.P.ground})
  ]
},KITTEN),
// ---------------------------------------------------------------- extra 2
// Up on the roofs: a climb, then a long glide. The crow, loose tiles, a board on the washing line,
// a futon that bounces you up to the high roof, an umbrella left by the parapet to float over the widest
// gap when the wind lets you, thunder that aims where you're headed, a skylight, and a balcony's flowerpot.
Object.assign({
  name:'夕暮れの屋根', theme:'roofEve', rain:1, width:2860,
  story:['からすが鳴いて　空がだんだん暗くなる','どこかあたたかい場所にいきたかった'],
  floors:[[0,380,420],[520,600,400],[700,780,400],[1020,1180,420],[1180,1440,290],[1820,2300,410],[2400,2460,400],[2540,2860,400]],
  checkpoint:{x:1050,y:420},
  goal:{x:2780,y:400},
  ents:F=>[
    // 0 the crow on the antenna caws when you reach the edge, and swoops through the height of your jump
    F.Shot({from:'right',x0:760,y:300,w:34,h:18,speed:800,delay:0.25,style:'crow',se:'swoosh',warnSE:'crow',
      when:w=>w.P.ground&&w.P.x>=330&&w.P.x<=380}),
    // 1 loose roof tiles: they slide away under a kitten that dawdles
    F.DropFloor({x:600,w:100,y:400,thick:14,delay:0.1,crack:true,gravity:2400,se:'tiles',style:'tile'}),
    // 2 a board left on the washing line between two roofs, swinging slowly across the gap: ride it
    F.Mover({x:784,y:400,w:66,h:12,ax:'x',range:160,period:3.4,style:'line'}),
    // 3 a futon airing on the low roof: it bounces a kitten up to the high roof the wall hides
    F.Spring({x:1100,w:40,power:790,style:'futon'}),
    // 4 an umbrella someone left by the parapet: held open, you float down slowly...
    F.Umbrella({x:1400,y:290,boost:70,until:1840}),
    // 5 ...but the evening wind comes back off the town in gusts. Float across in the calm.
    F.Wind({x0:1440,x1:1820,v:-200,onT:1.8,offT:2.4,phase:0}),
    // 6 thunder: the warning lands where you are heading. Stop, and it misses.
    F.Lightning({lock:0.5,strike:1.0,predict:true,width:34,when:w=>w.P.ground&&w.P.x>=2060&&w.P.x<2200}),
    // 7 a skylight in the next roof: glass doesn't hold even a kitten
    F.DropFloor({x:2460,w:80,y:400,thick:12,delay:0.05,gravity:2400,se:'glass',style:'glass'}),
    // 8 a flowerpot knocked off a balcony as you pass under it
    F.FallBlock({x:2692,w:24,h:24,y0:130,balcony:true,landY:400,tx:2620,delay:0,gravity:3000,style:'pot',landSE:'pot',shadow:true})
  ]
},KITTEN),
// ---------------------------------------------------------------- extra 3
// The night street: the stream of umbrellas, a bicycle out of the dark, a level crossing, then a flooded road
// under streetlights where only the lit stones can be seen to step on. Past them, someone crouching in the rain.
Object.assign({
  name:'なまえのない夜', theme:'street', rain:1, width:3100, music:'home',
  story:['階段をおりると夜になっていた','傘がいくつもぼくの横を通りすぎていった'],
  floors:[[0,430],[500,2200],[2750,3100]],
  checkpoint:{x:1850},
  goal:{x:3000}, goalStyle:'owner',
  final:true,
  ents:F=>[
    // 0 umbrellas on the way home from the station. Nobody looks down; they walk you back into the ditch.
    F.Crowd({umbrella:true,pw:30,tx:560,spawnX:1200,endX:400,speed:120,count:4,heights:[78,70,84,74],gaps:[2.0,1.7,2.2]}),
    // 1 the last shop on the street pulls its shutter down as you pass, then lifts it a little to look out
    F.Shutter({x:1330,w:58,top:G-112,tx:1290,delay:0.2,dropSpeed:520,holdClosed:1.4,riseSpeed:300,gap:70,style:'shop'}),
    // 2 a bicycle with no light comes out of the dark at kitten height
    F.Shot({from:'right',x0:1900,y:G-15,w:44,h:30,speed:430,delay:0.5,style:'bike',se:'swoosh',when:w=>w.P.x>=1440}),
    // 3 the level crossing: the bell starts as you reach it. Wait for the train.
    F.Crossing({x0:1680,x1:1780,tx:1620,trains:[{at:0.6,dur:0.9}],bells:[[0,1.9]]}),
    // 4-6 the road beyond is flooded. Under each streetlight a stretch of pavement shows; when the light dies
    //   you can't tell it from the water. The lamps come on one after another: follow the light.
    F.LightFloor({x:2200,w:130,onT:1.8,offT:1.0,phase:0,style:'street'}),
    F.LightFloor({x:2390,w:130,onT:1.4,offT:1.4,phase:1.9,style:'street'}),
    F.LightFloor({x:2580,w:110,onT:1.8,offT:1.0,phase:1.0,style:'street'})
  ]
},KITTEN)
];

// ---------------------------------------------------------------- stage 1, Another Side
// (Drawn by lanes.js from js/ink-stage1.js as a wooden hallway: the cards are wooden gates, the pages
// wooden bridges and the scissors a saw blade. Without that sheet it is still the paper version.)
// The hallway as a paper diorama, with paper things in place of the first story's traps. A pop-up card
// stands up in the front lane as you come; a page over the gap turns from lane to lane (and takes you
// with it if you stand on it); past the checkpoint, scissors come from behind along your lane cutting
// the paper floor, with more cards standing up in whichever lane you are in and a second page over a
// gap; the door is on the wall side.
const LANES1=Object.assign({},STAGES[0],{
  lanes:true, width:2300, ink1:true,
  floors:[[0,700],[900,1000],[1900,2300]],
  floorsBack:[[0,700],[900,1000],[1900,2300]],
  checkpoint:{x:960},
  goal:{x:2200,lane:1},
  ents:F=>[
    F.PopUp({x:420,w:40,h:140,lane:0}),
    F.FlipPage({x:700,w:200,side:0,period:1.8,flip:0.45}),
    F.Scissors({x0:880,x1:1905,wake:1040,speed:205,lag:0.45,paper:[[1000,1500],[1680,1900]]}),
    F.PopUp({x:1280,w:40,h:150,yours:true}),
    F.FlipPage({x:1500,w:180,side:1,period:1.5,flip:0.4}),
    F.PopUp({x:1790,w:40,h:175,yours:true,reach:160})
  ]
});

// Another Side, stage 2 (paper planes in the rain): planes glide in low along your lane. Hop over
// them, or step aside; they follow you across, a little late. A card stands up before the gap, and a
// page turns over the gap that is too wide to jump.
const LANES2=Object.assign({},STAGES[1],{
  lanes:true, width:2000,
  floors:[[0,600],[720,1280],[1520,2000]],
  floorsBack:[[0,600],[720,1280],[1520,2000]],
  checkpoint:{x:760},
  goal:{x:1910,lane:0},
  ents:F=>[
    F.PaperPlane({wake:220,x0:760,xEnd:-80,speed:300,hy:18}),
    F.PopUp({x:540,w:40,h:150,yours:true,reach:170}),
    F.PaperPlane({wake:820,x0:1330,xEnd:500,speed:320,hy:18}),
    F.PaperPlane({wake:960,x0:1500,xEnd:600,speed:300,hy:18,follow:0.3}),
    F.FlipPage({x:1280,w:240,side:1,period:1.7,flip:0.45}),
    F.PaperPlane({wake:1560,x0:2100,xEnd:1300,speed:330,hy:18})
  ]
});

// Another Side, stage 3 (rubber stamps in the factory): a stamp hangs over your lane and keeps
// above you, then stops where you are heading and comes down. Stop short, or step aside once it stops. The second one is
// aims a little sooner. Pages turn over the gaps.
const LANES3=Object.assign({},STAGES[2],{
  lanes:true, width:2200,
  floors:[[0,700],[880,1500],[1700,2200]],
  floorsBack:[[0,700],[880,1500],[1700,2200]],
  checkpoint:{x:920},
  goal:{x:2110,lane:1},
  ents:F=>[
    F.Stamp({xa:250,xb:700,wakeAhead:150}),
    F.FlipPage({x:700,w:180,side:0,period:1.6,flip:0.42}),
    F.Stamp({xa:1000,xb:1500,wakeAhead:80,hover:0.55}),
    F.PopUp({x:1300,w:40,h:150,yours:true}),
    F.FlipPage({x:1500,w:200,side:1,period:1.5,flip:0.4})
  ]
});

// Another Side, stage 4 (paper boats in the sewer): boats cross the water. Stand on one too long and
// it soaks through and sinks. Over the wide water two boats pass each other in the two lanes: change
// lanes from one to the other as they meet.
const LANES4=Object.assign({},STAGES[3],{
  lanes:true, width:2300,
  floors:[[0,500],[800,1200],[1600,2300]],
  floorsBack:[[0,500],[800,1200],[1600,2300]],
  checkpoint:{x:830},
  goal:{x:2200,lane:0},
  ents:F=>[
    F.PaperBoat({xa:500,xb:800,w:70,soak:1.6,speed:70,lane:0}),
    F.PaperBoat({xa:500,xb:800,w:70,soak:1.6,speed:90,lane:1}),
    F.PopUp({x:1020,w:40,h:150,yours:true}),
    F.PaperBoat({xa:1200,xb:1460,w:80,soak:1.8,speed:80,lane:0}),
    F.PaperBoat({xa:1340,xb:1600,w:80,soak:1.8,speed:80,lane:1}),
    F.PaperPlane({wake:1700,x0:2300,xEnd:1400,speed:300,hy:18})
  ]
});

// Another Side, stage 5 (erasers in the white lab): an eraser comes along the back lane, rubbing out
// the floor behind it. Cross to the front before it reaches you; the front has its gaps. A card
// stands up in your lane, and a plane comes in at the end.
const LANES5=Object.assign({},STAGES[4],{
  lanes:true, width:2400,
  floors:[[0,800],[950,1600],[1750,2400]],
  floorsBack:[[0,600],[1400,1700],[2300,2400]],
  checkpoint:{x:980},
  goal:{x:2320,lane:0},
  ents:F=>[
    F.Eraser({lane:1,x0:600,x1:1420,wake:420,speed:160,paper:[[600,1400]]}),
    F.PopUp({x:1150,w:40,h:150,yours:true}),
    F.Eraser({lane:1,x0:1700,x1:2320,wake:1420,speed:180,paper:[[1700,2300]]}),
    F.PaperPlane({wake:1800,x0:2450,xEnd:1500,speed:320,hy:18})
  ]
});

// Another Side, stage 6 (scissors on the roof): the scissors chase you the whole way, cutting the
// roof behind you. Planes come the other way, low, and a card stands up in your lane near the end.
const LANES6=Object.assign({},STAGES[5],{
  lanes:true, width:2400,
  floors:[[0,560],[2200,2400]],
  floorsBack:[[0,560],[2200,2400]],
  checkpoint:{x:1480},
  goal:{x:2320,lane:1},
  ents:F=>[
    F.Scissors({x0:500,x1:2205,wake:640,speed:215,lag:0.45,paper:[[560,1300],[1440,2200]]}),
    F.PaperPlane({wake:900,x0:1550,xEnd:700,speed:300,hy:18}),
    F.PaperPlane({wake:1560,x0:2350,xEnd:1300,speed:320,hy:18}),
    F.PopUp({x:1860,w:40,h:160,yours:true,reach:170})
  ]
});

// Another Side, stage 7 (paper trains at the last station): a paper train comes in along your lane.
// Step across before it arrives (or hop it, if you dare); it changes lanes after you, a little late. Pages
// turn over the gaps between the platforms.
const LANES7=Object.assign({},STAGES[6],{
  lanes:true, width:2400,
  floors:[[0,900],[1050,1700],[1850,2400]],
  floorsBack:[[0,900],[1050,1700],[1850,2400]],
  checkpoint:{x:1080},
  goal:{x:2320,lane:0},
  ents:F=>[
    F.PaperPlane({style:'train',wake:300,x0:1250,xEnd:-200,speed:420,hy:0,w:120,h:64,follow:0.6}),
    F.FlipPage({x:900,w:150,side:0,period:1.5,flip:0.42}),
    F.PaperPlane({style:'train',wake:1150,x0:2100,xEnd:600,speed:450,hy:0,w:120,h:64,follow:0.5}),
    F.FlipPage({x:1700,w:150,side:1,period:1.4,flip:0.4}),
    F.PopUp({x:2050,w:40,h:150,yours:true})
  ]
});

// Another Side, stage 8 (the clock tower): the pages turn on the beat over every gap, and two stamps
// keep time above you between them.
const LANES8=Object.assign({},STAGES[7],{
  lanes:true, width:2500,
  floors:[[0,600],[760,1300],[1460,2000],[2160,2500]],
  floorsBack:[[0,600],[760,1300],[1460,2000],[2160,2500]],
  checkpoint:{x:1480},
  goal:{x:2420,lane:1},
  ents:F=>[
    F.FlipPage({x:600,w:160,side:0,period:1.2,flip:0.36}),
    F.Stamp({xa:820,xb:1280,wakeAhead:100,hover:0.6}),
    F.FlipPage({x:1300,w:160,side:1,period:1.2,flip:0.36,phase:0.6}),
    F.Stamp({xa:1520,xb:1980,wakeAhead:100,hover:0.5}),
    F.PopUp({x:1760,w:40,h:150,yours:true}),
    F.FlipPage({x:2000,w:160,side:0,period:1.2,flip:0.36})
  ]
});

// Another Side, stage 9 (in the dark): the scissors follow you through the dark the whole way. Cards
// stand up in your lane, and a plane comes at you out of the dark. The lanterns light the way.
const LANES9=Object.assign({},STAGES[8],{
  lanes:true, width:2600,
  // the night is thinner than in the main story's stage 9, so the paper things can be seen coming
  darkLift:{alpha:0.8,cat:1.35,light:1.3},
  floors:[[0,400],[2400,2600]],
  floorsBack:[[0,400],[2400,2600]],
  checkpoint:{x:1400},
  goal:{x:2500,lane:1},
  ents:F=>[
    F.Scissors({x0:340,x1:2405,wake:460,speed:225,lag:0.45,paper:[[400,1220],[1360,2400]]}),
    F.PopUp({x:900,w:40,h:160,yours:true,reach:170}),
    F.PaperPlane({wake:1250,x0:1950,xEnd:900,speed:320,hy:18}),
    F.PopUp({x:1760,w:40,h:170,yours:true,reach:170}),
    F.Light({x:640,y:300,r:150,warm:true,lantern:true}),
    F.Light({x:1290,y:300,r:150,warm:true,lantern:true}),
    F.Light({x:1950,y:300,r:150,warm:true,lantern:true}),
    F.Light({x:2500,y:300,r:150,warm:true,lantern:true})
  ]
});

// Another Side, stage 10 (home): every paper thing once more on the way to the door: a card, the
// pages, a stamp, the eraser in the back lane, a plane, and the scissors on the last run home.
const LANES10=Object.assign({},STAGES[9],{
  lanes:true,
  floors:[[0,500],[700,1300],[1460,1900],[2050,2300],[2950,3150]],
  floorsBack:[[0,500],[700,1300],[2950,3150]],
  checkpoint:{x:1480},
  goal:{x:3050,locked:false,lane:1},
  ents:F=>[
    F.PopUp({x:380,w:40,h:150,yours:true}),
    F.FlipPage({x:500,w:200,side:0,period:1.6,flip:0.42}),
    F.Stamp({xa:780,xb:1280,wakeAhead:100,hover:0.6}),
    F.FlipPage({x:1300,w:160,side:1,period:1.5,flip:0.4}),
    F.Eraser({lane:1,x0:1460,x1:2320,wake:1350,speed:170,paper:[[1460,2300]]}),
    F.PaperPlane({wake:1700,x0:2350,xEnd:1400,speed:320,hy:18}),
    F.Scissors({x0:2240,x1:2955,wake:2330,speed:230,lag:0.45,paper:[[2300,2950]]}),
    F.PopUp({x:2650,w:40,h:160,yours:true,reach:170}),
    F.Light({x:3050,y:370,r:170,warm:true,doorGlow:true})
  ]
});

// every main stage that has a two-lane version, by its index (preview, ?lanes)

// Two of the first-lap two-lane stages as they were before Another Side got its paper gimmicks: the
// lane button tests use them.
// Stage 4 in two lanes: the first jet and the stone come up in the lane you are in. By the exit a
// jet stands in each lane, too tall to jump, and they take turns: the one in your lane goes first.
// Wait for yours to drop, or step across to the one that is down.
const ROAD4=Object.assign({},STAGES[3],{
  lanes:true,
  floors:[[0,432],[528,1000]],
  floorsBack:[[0,432],[528,1000]],
  checkpoint:{x:555},
  goal:{x:905,lane:1},
  ents:F=>{
    const yours=c=>(w,e)=>{ if(!c(w)) return false; e.lane=w.P.lane; for(const s of e.solids) s.lane=e.lane; return true; };
    // the two jets by the exit: from the first step past x 735, a 2 s rhythm; your lane's jet first
    const PER=2.0;
    const jet=k=>F.Spikes({x:779,w:92,maxH:200,riseSpeed:900,hold:0.5,fallSpeed:900,repeat:true,offT:0.02,style:'jet',se:'waterjet',lane:k,
      when:w=>{ const f=w.flags;
        if(f.jetT===undefined){ if(w.P.x<735||w.P.dead) return false; f.jetT=w.t; f.jetL=w.P.lane; }
        const ph=(w.t-f.jetT)%PER, first=k===f.jetL;
        return first?ph<0.1:(ph>=PER/2&&ph<PER/2+0.1); }});
    return [
      F.Spikes({x:292,w:96,maxH:42,delay:0.12,riseSpeed:300,hold:0.48,fallSpeed:220,style:'jet',se:'waterjet',lane:0,when:yours(w=>w.P.x>=280)}),
      F.DropFloor({x:432,w:96,delay:0.5,crack:true,gravity:1500,se:'floorbreak',style:'crumble',lane:0}),
      F.FallBlock({x:649,w:82,h:86,y0:90-86,delay:0.16,speed:760,solid:true,style:'stone',shadow:true,lane:0,when:yours(w=>w.P.x>=565)}),
      jet(0), jet(1)
    ];
  }
});

// Stage 5 in two lanes: the laser fence, the lift and the shutter fill both lanes. The two sliding
// blocks are now walls too tall to jump: the first comes down your lane, the second down the other
// one a moment later. Step across for the first, and back for the second.
const ROAD5=Object.assign({},STAGES[4],{
  lanes:true,
  floors:[[0,1000]],
  floorsBack:[[0,1000]],
  checkpoint:{x:505},
  goal:{x:905,lane:1},
  ents:F=>{
    const yours=c=>(w,e)=>{ if(!c(w)) return false; e.lane=w.P.lane; for(const s of e.solids) s.lane=e.lane; return true; };
    const go=w=>{ const f=w.flags; if(f.wallL===undefined){ if(w.P.x<500||w.P.dead) return false; f.wallL=w.P.lane; } return true; };
    const wall=(first,delay)=>F.Shot({from:'right',y:G-115,w:74,h:230,speed:760,delay,style:'block',se:'slide',lane:0,
      when:(w,e)=>{ if(!go(w)) return false; e.lane=first?w.flags.wallL:1-w.flags.wallL; return true; }});
    return [
      F.Laser({x:250,y0:90,y1:G,tx:150,warm:0.28,onT:0.72,offT:0.62,both:true}),
      F.Lift({x:335,w:100,rise:272,speed:440,both:true}),
      F.SpikeRow({x:335,w:100,y:90,h:38,dirn:'down',both:true}),
      F.Arc({x:585,w:28,maxH:G-60,delay:0.22,riseSpeed:560,hold:0.3,lane:0,when:yours(w=>w.P.x>=470)}),
      wall(true,0.35), wall(false,1.45),
      F.Shutter({x:766,w:58,top:90,tx:735,delay:0.05,dropSpeed:1350,holdClosed:1.6,riseSpeed:520,gap:70,wide:true,roof:'#9aa3ab'})
    ];
  }
});

const LANES=[LANES1,LANES2,LANES3,LANES4,LANES5,LANES6,LANES7,LANES8,LANES9,LANES10];

// ============================================================================
// The dawn lap and the night before, in two lanes (Another Side).
// ============================================================================
const DAWN=i=>Object.assign({},STAGES[i],STAGES[i].loop2||{},{lanes:true});

// Another Side, the dawn lap: the same paper things as the first lap, two at a time and a little
// quicker, each stage with one more turn of its own. The door is often in the other lane.
// Dawn 1 (the hallway): a plane follows you in, then a stamp keeps above you between two turning pages.
const DAWN1=Object.assign(DAWN(0),{
  width:1900,
  floors:[[0,720],[880,1900]], floorsBack:[[0,720],[880,1900]],
  checkpoint:{x:920}, goal:{x:1810,lane:1},
  ents:F=>[
    F.PaperPlane({wake:200,x0:900,xEnd:-80,speed:320,hy:18,follow:0.35}),
    F.PopUp({x:560,w:40,h:150,yours:true,reach:170}),
    F.FlipPage({x:720,w:160,side:0,period:1.5,flip:0.4}),
    F.Stamp({xa:1000,xb:1600,wakeAhead:110,hover:0.55}),
    F.PopUp({x:1400,w:40,h:150,yours:true,reach:170})
  ]
});

// Dawn 2 (the alley): planes come in pairs, the second right after the first and quicker to follow.
// Halfway along, an eraser comes down the back lane.
const DAWN2=Object.assign(DAWN(1),{
  width:2100,
  floors:[[0,620],[760,2100]], floorsBack:[[0,620],[1500,2100]],
  checkpoint:{x:800}, goal:{x:2010,lane:1},
  ents:F=>[
    F.PaperPlane({wake:220,x0:820,xEnd:-80,speed:310,hy:18}),
    F.PaperPlane({wake:330,x0:980,xEnd:-80,speed:330,hy:18,follow:0.25}),
    F.FlipPage({x:620,w:140,side:0,period:1.5,flip:0.4}),
    F.Eraser({lane:1,x0:620,x1:1520,wake:900,speed:170,paper:[[620,1500]]}),
    F.PaperPlane({wake:1200,x0:1800,xEnd:900,speed:320,hy:18,follow:0.3}),
    F.PopUp({x:1720,w:40,h:150,yours:true,reach:170})
  ]
});

// Dawn 3 (the factory): two stamps one after the other with no room between, then a plane while the
// pages turn.
const DAWN3=Object.assign(DAWN(2),{
  width:2200,
  floors:[[0,1100],[1260,2200]], floorsBack:[[0,1100],[1260,2200]],
  checkpoint:{x:1300}, goal:{x:2110,lane:0},
  ents:F=>[
    F.Stamp({xa:250,xb:640,wakeAhead:140,hover:0.6}),
    F.Stamp({xa:640,xb:1080,wakeAhead:60,hover:0.5}),
    F.FlipPage({x:1100,w:160,side:1,period:1.4,flip:0.4}),
    F.PaperPlane({wake:1320,x0:1900,xEnd:1000,speed:330,hy:18}),
    F.Stamp({xa:1500,xb:1980,wakeAhead:90,hover:0.55}),
    F.PopUp({x:1800,w:40,h:150,yours:true})
  ]
});

// Dawn 4 (the sewer): the boats soak through sooner, and the far bank has a card waiting.
const DAWN4=Object.assign(DAWN(3),{
  width:2300,
  floors:[[0,500],[820,1200],[1600,2300]], floorsBack:[[0,500],[820,1200],[1600,2300]],
  checkpoint:{x:850}, goal:{x:2210,lane:1},
  ents:F=>[
    F.PaperBoat({xa:500,xb:820,w:70,soak:1.15,speed:85,lane:0}),
    F.PaperBoat({xa:500,xb:820,w:70,soak:1.15,speed:100,lane:1}),
    F.PopUp({x:1060,w:40,h:150,yours:true}),
    F.PaperBoat({xa:1200,xb:1460,w:80,soak:1.5,speed:80,lane:0}),
    F.PaperBoat({xa:1340,xb:1600,w:80,soak:1.5,speed:80,lane:1}),
    F.PaperPlane({wake:1680,x0:2300,xEnd:1500,speed:310,hy:18}),
    F.PopUp({x:1960,w:40,h:150,yours:true,reach:170})
  ]
});

// Dawn 5 (the lab): the erasers take turns. First one rubs out the back lane, as before; then one
// comes down the front lane, and the back has its gaps.
const DAWN5=Object.assign(DAWN(4),{
  width:2400,
  floors:[[0,800],[950,1300],[2300,2400]], floorsBack:[[0,600],[1400,1560],[1700,2000],[2150,2400]],
  checkpoint:{x:1440}, goal:{x:2340,lane:1},
  ents:F=>[
    F.Eraser({lane:1,x0:600,x1:1410,wake:420,speed:165,paper:[[600,1400]]}),
    F.PopUp({x:1120,w:40,h:150,yours:true}),
    F.Eraser({lane:0,x0:1300,x1:2310,wake:1250,speed:175,paper:[[1300,2300]]}),
    F.PaperPlane({wake:1640,x0:2300,xEnd:1300,speed:320,hy:18})
  ]
});

// Dawn 6 (the roof): the scissors are quicker, and planes come from in front twice.
const DAWN6=Object.assign(DAWN(5),{
  width:2400,
  floors:[[0,560],[2200,2400]], floorsBack:[[0,560],[2200,2400]],
  checkpoint:{x:1480}, goal:{x:2320,lane:0},
  ents:F=>[
    F.Scissors({x0:500,x1:2205,wake:620,speed:232,lag:0.4,paper:[[560,1300],[1440,2200]]}),
    F.PaperPlane({wake:780,x0:1400,xEnd:500,speed:310,hy:18}),
    F.PopUp({x:1150,w:40,h:160,yours:true,reach:170}),
    F.PaperPlane({wake:1520,x0:2250,xEnd:1300,speed:320,hy:18,follow:0.3}),
    F.PopUp({x:1950,w:40,h:160,yours:true,reach:170})
  ]
});

// Dawn 7 (the station): two trains one right after the other, the second on whichever lane you
// stepped into.
const DAWN7=Object.assign(DAWN(6),{
  width:2400,
  floors:[[0,900],[1050,1700],[1850,2400]], floorsBack:[[0,900],[1050,1700],[1850,2400]],
  checkpoint:{x:1080}, goal:{x:2320,lane:1},
  ents:F=>[
    F.PaperPlane({style:'train',wake:300,x0:1250,xEnd:-200,speed:420,hy:0,w:120,h:64,follow:9}),
    F.PaperPlane({style:'train',wake:420,x0:1500,xEnd:-200,speed:430,hy:0,w:120,h:64,follow:9}),
    F.FlipPage({x:900,w:150,side:1,period:1.4,flip:0.4}),
    F.PaperPlane({style:'train',wake:1150,x0:2100,xEnd:600,speed:450,hy:0,w:120,h:64,follow:0.5}),
    F.FlipPage({x:1700,w:150,side:0,period:1.3,flip:0.38}),
    F.PopUp({x:2100,w:40,h:150,yours:true})
  ]
});

// Dawn 8 (the clock tower): the pages turn faster, a stamp keeps time between them, and a plane comes
// through the middle.
const DAWN8=Object.assign(DAWN(7),{
  width:2500,
  floors:[[0,600],[760,1300],[1460,2000],[2160,2500]], floorsBack:[[0,600],[760,1300],[1460,2000],[2160,2500]],
  checkpoint:{x:1480}, goal:{x:2420,lane:0},
  ents:F=>[
    F.FlipPage({x:600,w:160,side:1,period:1.0,flip:0.32}),
    F.Stamp({xa:820,xb:1280,wakeAhead:100,hover:0.5}),
    F.FlipPage({x:1300,w:160,side:0,period:1.0,flip:0.32,phase:0.5}),
    F.PaperPlane({wake:1500,x0:2000,xEnd:1200,speed:320,hy:18}),
    F.Stamp({xa:1600,xb:1980,wakeAhead:90,hover:0.45}),
    F.FlipPage({x:2000,w:160,side:1,period:1.0,flip:0.32})
  ]
});

// Dawn 9 (the dark): the scissors follow you through the dark, and an eraser comes down the back lane
// to meet you. The lanterns light the way.
const DAWN9=Object.assign(DAWN(8),{
  width:2600,
  darkLift:{alpha:0.8,cat:1.35,light:1.3},
  floors:[[0,400],[2400,2600]], floorsBack:[[0,400],[2400,2600]],
  checkpoint:{x:1400}, goal:{x:2500,lane:0},
  ents:F=>[
    F.Scissors({x0:340,x1:2405,wake:460,speed:225,lag:0.45,paper:[[400,1220],[1360,2400]]}),
    F.PopUp({x:820,w:40,h:160,yours:true,reach:170}),
    F.PaperPlane({wake:1100,x0:1800,xEnd:800,speed:320,hy:18}),
    F.PopUp({x:1600,w:40,h:170,yours:true,reach:170}),
    F.PaperPlane({wake:1900,x0:2550,xEnd:1500,speed:330,hy:18,follow:0.3}),
    F.Light({x:640,y:300,r:150,warm:true,lantern:true}),
    F.Light({x:1290,y:300,r:150,warm:true,lantern:true}),
    F.Light({x:1950,y:300,r:150,warm:true,lantern:true}),
    F.Light({x:2500,y:300,r:150,warm:true,lantern:true})
  ]
});

// Dawn 10 (the way home, at dawn): every paper thing once more, the trains and the boats too, and the
// owner's words along the wall as before.
const DAWN10=Object.assign(DAWN(9),{
  floors:[[0,500],[700,1300],[1460,1900],[2050,2300],[2950,3150]],
  floorsBack:[[0,500],[700,1300],[2950,3150]],
  checkpoint:{x:1480}, goal:{x:3050,locked:false,lane:0},
  ents:F=>[
    F.PaperPlane({wake:150,x0:700,xEnd:-80,speed:320,hy:18}),
    F.FlipPage({x:500,w:200,side:1,period:1.5,flip:0.4}),
    F.Stamp({xa:780,xb:1280,wakeAhead:100,hover:0.55}),
    F.PaperBoat({xa:1300,xb:1460,w:70,soak:1.3,speed:80,lane:0}),
    F.Eraser({lane:1,x0:1460,x1:2320,wake:1350,speed:175,paper:[[1460,2300]]}),
    F.PaperPlane({style:'train',wake:1600,x0:2300,xEnd:1200,speed:430,hy:0,w:120,h:64,follow:0.6}),
    F.Scissors({x0:2240,x1:2955,wake:2330,speed:235,lag:0.42,paper:[[2300,2950]]}),
    F.PopUp({x:2650,w:40,h:160,yours:true,reach:170}),
    F.Light({x:3050,y:370,r:170,warm:true,doorGlow:true})
  ]
});

const LANES_DAWN=[DAWN1,DAWN2,DAWN3,DAWN4,DAWN5,DAWN6,DAWN7,DAWN8,DAWN9,DAWN10];
// Another Side, the extra: the night before, at kitten height, in the rain. A smaller jump, and the
// paper things are wet: boats on the puddles, planes in the wind, and the stamps of the street.
const EXTRA=i=>Object.assign({},PREQUEL[i],{lanes:true});
// Extra 1 (the alley in the rain): paper boats on the puddles, a card in your lane, and the shelter at
// the back by the wall.
const EXTRA1=Object.assign(EXTRA(0),{
  floors:[[0,560],[820,1380],[1700,2600]],
  floorsBack:[[0,560],[820,1380],[1700,2600]],
  checkpoint:{x:860}, goal:{x:2550,lane:1},
  ents:F=>[
    F.PopUp({x:380,w:36,h:130,yours:true,reach:160}),
    F.PaperBoat({xa:560,xb:820,w:72,soak:1.8,speed:70,lane:0}),
    F.PaperBoat({xa:560,xb:820,w:72,soak:1.8,speed:85,lane:1}),
    F.PaperPlane({wake:950,x0:1550,xEnd:700,speed:280,hy:18}),
    F.PaperBoat({xa:1380,xb:1580,w:74,soak:1.9,speed:75,lane:1}),
    F.PaperBoat({xa:1500,xb:1700,w:74,soak:1.9,speed:75,lane:0}),
    F.PopUp({x:2050,w:36,h:130,yours:true,reach:160})
  ]
});

// Extra 2 (up on the roofs): planes ride the wind toward you, and pages turn over the gaps between the
// roofs. The way down is at the back.
const EXTRA2=Object.assign(EXTRA(1),{
  floors:[[0,600],[760,1400],[1560,2200],[2360,2860]],
  floorsBack:[[0,600],[760,1400],[1560,2200],[2360,2860]],
  checkpoint:{x:1060}, goal:{x:2780,lane:1},
  ents:F=>[
    F.PaperPlane({wake:250,x0:900,xEnd:-80,speed:290,hy:18}),
    F.FlipPage({x:600,w:160,side:0,period:1.6,flip:0.42}),
    F.PaperPlane({wake:1000,x0:1600,xEnd:700,speed:300,hy:18,follow:0.35}),
    F.FlipPage({x:1400,w:160,side:1,period:1.5,flip:0.4}),
    F.Stamp({xa:1650,xb:2150,wakeAhead:100,hover:0.65}),
    F.FlipPage({x:2200,w:160,side:0,period:1.5,flip:0.4})
  ]
});

// Extra 3 (the night street): stamps come down on the street, a train of paper crosses, and the boats
// carry you over the flooded road to someone crouching in the rain at the end.
const EXTRA3=Object.assign(EXTRA(2),{
  floors:[[0,1300],[1440,2200],[2600,3100]],
  floorsBack:[[0,1300],[1440,2200],[2600,3100]],
  checkpoint:{x:1480}, goal:{x:3000,lane:0},
  ents:F=>[
    F.Stamp({xa:300,xb:800,wakeAhead:120,hover:0.7}),
    F.PopUp({x:950,w:36,h:130,yours:true,reach:160}),
    F.FlipPage({x:1300,w:140,side:1,period:1.6,flip:0.42}),
    F.PaperPlane({style:'train',wake:1550,x0:2300,xEnd:1200,speed:400,hy:0,w:120,h:64,follow:0.6}),
    F.PaperBoat({xa:2200,xb:2460,w:80,soak:1.9,speed:80,lane:0}),
    F.PaperBoat({xa:2340,xb:2600,w:80,soak:1.9,speed:80,lane:1})
  ]
});

const LANES_EXTRA=[EXTRA1,EXTRA2,EXTRA3];

root.NEKO_STORY={PROLOGUE,PROLOGUE2,STAGES,PREQUEL,PREQUEL_PROLOGUE,PREQUEL_EPILOGUE,LANES1,LANES2,LANES3,LANES4,LANES5,LANES6,LANES7,LANES8,LANES9,LANES10,LANES,LANES_DAWN,LANES_EXTRA,ROAD4,ROAD5};
})(typeof window!=='undefined'?window:globalThis);
