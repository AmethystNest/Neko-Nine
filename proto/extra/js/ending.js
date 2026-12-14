// nekoNine EXTRA: the ending (filled in later). For now: the credits.
(function(){
'use strict';
const NX=window.NX;
NX.startEnding=function(){ NX.R.msg='ending'; NX.markCleared(); setTimeout(()=>NX.toTitle(),500); };
})();
