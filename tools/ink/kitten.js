#!/usr/bin/env node
// Bake the hand-drawn kitten of the extra (tools/ink/nine-pixel.js kittenFrames) for the two-lane
// stages: writes js/ink-kitten.js. Needs nothing but Node (no Ink Studio).
// Usage: node tools/ink/kitten.js [scale]
'use strict';
const fs=require('fs'), path=require('path'), zlib=require('zlib');
const NP=require('./nine-pixel.js');
const frames=NP.kittenFrames(process.argv[2]?+process.argv[2]:undefined);
function crc32(buf){ let c,crc=0xffffffff; for(let n=0;n<buf.length;n++){ c=(crc^buf[n])&0xff; for(let k=0;k<8;k++) c=c&1?0xedb88320^(c>>>1):c>>>1; crc=(crc>>>8)^c; } return (crc^0xffffffff)>>>0; }
function chunk(type,data){ const len=Buffer.alloc(4); len.writeUInt32BE(data.length); const td=Buffer.concat([Buffer.from(type),data]); const crc=Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len,td,crc]); }
function png(w,h,px){
  const raw=Buffer.alloc((w*4+1)*h);
  for(let y=0;y<h;y++){ raw[y*(w*4+1)]=0; Buffer.from(px.buffer,px.byteOffset+y*w*4,w*4).copy(raw,y*(w*4+1)+1); }
  const ih=Buffer.alloc(13); ih.writeUInt32BE(w,0); ih.writeUInt32BE(h,4); ih[8]=8; ih[9]=6; ih[10]=0; ih[11]=0; ih[12]=0;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('IDAT',zlib.deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}
const names=Object.keys(frames), SW=256; let X=0,Y=0,rowH=0; const rects={};
for(const k of names){ const f=frames[k]; if(X+f.w>SW){ X=0; Y+=rowH+1; rowH=0; } rects[k]=[X,Y,f.w,f.h]; X+=f.w+1; rowH=Math.max(rowH,f.h); }
const SH=Y+rowH, sheet=new Uint8Array(SW*SH*4);
for(const k of names){ const f=frames[k], [x,y]=rects[k]; for(let r=0;r<f.h;r++) sheet.set(f.px.subarray(r*f.w*4,(r+1)*f.w*4),((y+r)*SW+x)*4); }
const out=png(SW,SH,sheet);
const ROOT=path.resolve(__dirname,'../..');
fs.writeFileSync(path.join(ROOT,'js/ink-kitten.js'),`// Baked by tools/ink/kitten.js from tools/ink/nine-pixel.js. Do not edit by hand.
window.NEKO_INK_KITTEN={png:'data:image/png;base64,${out.toString('base64')}',rects:${JSON.stringify(rects)}};
`);
if(process.env.OUT) fs.writeFileSync(process.env.OUT,out);
console.log('js/ink-kitten.js',out.length,'bytes,',names.length,'frames');
