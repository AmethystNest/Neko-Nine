const d=w.document;
R.input.hold=true; R.reset(true); R.N.x=860; R.N.z=180; R.cp={x:820,z:180};
R.lives=3; w.NEKO_PRESENT.updateLifeUI(3);
R.N.x=860; run(1.85); // the vacuum catches a cat standing still
console.log('A lives',R.lives,'dead',R.N.dead>0,R.N.why,'quote',d.getElementById('quote').className,JSON.stringify(d.querySelector('#quote span').textContent),'cats',d.querySelectorAll('.lifeCat').length,'last',d.getElementById('lifeHud').className);
run(1.2); console.log('B after respawn dead',R.N.dead,'quote',d.getElementById('quote').className);
R.lives=1; w.NEKO_PRESENT.updateLifeUI(1); R.reset(false); R.N.x=600; R.N.z=80; R.t=0.2; run(1.2);
console.log('C lives',R.lives,'msg',R.msg,'over',d.getElementById('gameOverScreen').className,'note',d.querySelector('.retryNote').textContent,'quoteOn',d.getElementById('quote').className);
R.msg=null; R.reset(true); R.cp={x:100,z:200}; R.N.x=CPX=820; 
