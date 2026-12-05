// Vegas Crown brings its own controls: while it is open, the player shows only the game, full screen.
(()=>{
 const P=document.getElementById('player'),F=document.getElementById('gameFrame');if(!P||!F)return;
 // The game is known from the player's title as soon as it opens, before the frame has loaded the page.
 const check=()=>{let src='';try{src=F.contentWindow.location.pathname}catch{}const name=(P.getAttribute('aria-label')||'').replace(/\s*·.*$/,'').trim();
  const crown=/\/play\/vegas-crown\//.test(src)||(!/\/play\//.test(src)&&/^Vegas Crown$/i.test(name));P.classList.toggle('vcSolo',P.open&&crown)};
 F.addEventListener('load',check);new MutationObserver(check).observe(P,{attributes:true,attributeFilter:['open','aria-label']});setInterval(check,250);
})();
// Tall touch screens that lay the page out wider than 600 px (for example the browser's desktop-site mode):
// the jackpot card table fills the screen and its contents scale with the width instead of staying 560 px wide.
(()=>{
 const root=document.documentElement,coarse=matchMedia('(pointer:coarse)');
 const fit=()=>{const tall=coarse.matches&&innerHeight>innerWidth*1.2&&innerWidth>600;root.classList.toggle('vgTall',tall);root.style.setProperty('--vgk',String(Math.round(Math.min(innerWidth/420,innerHeight/860)*1000)/1000))};
 fit();addEventListener('resize',fit);addEventListener('orientationchange',fit);
})();
