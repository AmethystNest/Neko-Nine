const {performance:NP}=require('perf_hooks');
let meshes=0,verts=0,tris=0; const I=R.info(); I.scene.traverse(o=>{ if(o.geometry&&o.geometry.attributes&&o.geometry.attributes.position){ meshes++; verts+=o.geometry.attributes.position.count; } });
R.draw(); const ri=I.r.render; console.log('objects with geometry',meshes,'vertices',verts,'draw calls',ri.calls,'triangles',ri.triangles,'textures',I.r.memory.textures,'geometries',I.r.memory.geometries);
// floor rebuild cost (happens each time the saw cuts a tile)
let t=NP.now(); for(let i=0;i<50;i++) R.rebuild(); console.log('floor rebuild ms',((NP.now()-t)/50).toFixed(2));
// sim cost per frame (2 steps of 1/120)
R.reset(false); R.cp={x:820,z:180}; R.N.x=820; R.N.z=180; R.input.x=1;
t=NP.now(); for(let i=0;i<600;i++) R.sim(1/120); console.log('sim ms per 1/60 frame',((NP.now()-t)/300).toFixed(3));
// draw cost in this headless GL (not a phone)
t=NP.now(); for(let i=0;i<60;i++) R.draw(); console.log('draw ms (headless, CPU side incl.)',((NP.now()-t)/60).toFixed(2));
// worst frame: draw right after a cut
let worst=0; R.reset(false); R.N.x=830; R.N.z=180; R.input.x=1; for(let i=0;i<240;i++){ R.sim(1/120); if(i%2){ const a=NP.now(); R.draw(); worst=Math.max(worst,NP.now()-a);} } console.log('worst draw during saw chase ms',worst.toFixed(2));
