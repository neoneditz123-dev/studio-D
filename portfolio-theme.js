(function(){
var d=document.documentElement,mq=matchMedia('(prefers-color-scheme: dark)');
function pref(){try{return localStorage.getItem('theme')||'system'}catch(e){return'system'}}
function ap(){var t=pref(),k=t==='dark'||(t==='system'&&mq.matches);d.classList.toggle('dark',k)}
ap();try{mq.addEventListener('change',ap)}catch(e){}
var SUN='<svg class="i-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
MOON='<svg class="i-moon" viewBox="0 0 24 24"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>',
MENU='<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
function toggle(){var dark=d.classList.contains('dark');try{localStorage.setItem('theme',dark?'light':'dark')}catch(e){}ap()}
function tbtn(){var b=document.createElement('button');b.type='button';b.className='btn g ic';b.setAttribute('aria-label','Toggle theme');b.innerHTML=SUN+MOON;b.onclick=toggle;return b}
document.addEventListener('DOMContentLoaded',function(){
 var h=document.querySelector('header'),hd=h&&h.querySelector('.hd');
 if(hd){
  var bn=hd.querySelector('a.btn[href="#contact"]');if(bn)bn.classList.remove('o');
  hd.querySelectorAll('button.btn.sm').forEach(function(b){b.classList.remove('o');b.classList.add('g')});
  hd.appendChild(tbtn());
  var nav=hd.querySelector('nav');
  if(nav){
   var m=document.createElement('button');m.type='button';m.className='btn g ic menu-btn';m.setAttribute('aria-label','Toggle menu');m.innerHTML=MENU;
   var p=document.createElement('div');p.className='mnav';
   nav.querySelectorAll('a').forEach(function(a){var c=a.cloneNode(true);c.addEventListener('click',function(){p.classList.remove('open')});p.appendChild(c)});
   m.onclick=function(){p.classList.toggle('open')};hd.appendChild(m);h.appendChild(p);
  }
  var on=function(){h.classList.toggle('scrolled',scrollY>20)};on();addEventListener('scroll',on,{passive:true});
 }
 var f=document.querySelector('footer .wrap,.foot .wrap');if(f)f.appendChild(tbtn());
});
})();
/* review cards -> scroll-driven stacked deck */
(function(){
if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
addEventListener('load',function(){
 var rg=document.getElementById('rg'),rev=document.getElementById('reviews');if(!rg||!rev)return;
 var cs=[].slice.call(rg.querySelectorAll('.rc')),n=cs.length;if(n<2)return;
 var track=document.createElement('div'),stage=document.createElement('div');
 track.className='deck-track';track.style.setProperty('--n',n);stage.className='deck-stage';
 cs.forEach(function(c){c.classList.remove('rv','in','left','right','zoom','pop');c.removeAttribute('style');stage.appendChild(c)});
 track.appendChild(stage);rg.parentNode.replaceChild(track,rg);rev.classList.add('deck-on');
 var tick=false;
 function draw(){
  tick=false;var r=track.getBoundingClientRect(),vh=stage.offsetHeight+160,tot=r.height-stage.offsetHeight;
  var p=tot>0?Math.min(1,Math.max(0,-r.top/tot)):0,f=Math.min(1,p/.9)*(n-1);
  cs.forEach(function(c,i){
   var d=i-f,t,o=1;
   if(d<0){var u=Math.min(1,-d);t='translate3d('+(u*30)+'px,'+(-u*vh*.95)+'px,0) rotate('+(u*7)+'deg)';o=u>.8?1-(u-.8)/.2:1}
   else{var k=Math.min(d,5);t='translate3d('+(k*5)+'px,0,0) rotate('+(k*3.6)+'deg)';o=d>4?Math.max(0,1-(d-4)):1}
   c.style.transform=t;c.style.opacity=o;c.style.setProperty('--ct',d<=0?1:Math.max(0,1-d*2.2));c.style.zIndex=1000-i;
  });
 }
 function req(){if(!tick){tick=true;requestAnimationFrame(draw)}}
 addEventListener('scroll',req,{passive:true});addEventListener('resize',req);draw();
});
})();
/* crowd: Open Peeps (CC0) people coming and going */
(function(){
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
var NP=20,sec,box,key='';
function build(){
 var w=box.clientWidth,k=Math.round(w/200)+'-'+(w<700?1:0);if(k==key)return;key=k;box.innerHTML='';
 var r=rng(11),small=w<700,sc=small?.7:1,h=box.clientHeight,bag=[];
 function next(){if(!bag.length){for(var i=1;i<=NP;i++)bag.push(i);for(var a=bag.length-1;a>0;a--){var b=Math.floor(r()*(a+1)),t=bag[a];bag[a]=bag[b];bag[b]=t}}return bag.pop()}
 function add(x,b,wd,cls,ex,inner){var d=document.createElement('div');d.className='pp '+cls;
  d.style.cssText='--x:'+Math.round(x)+'px;--b:'+Math.round(b)+'px;--w:'+Math.round(wd)+'px;z-index:'+ex.z+';--dur:'+(ex.dur||8).toFixed(1)+'s;--del:'+(ex.del||0).toFixed(1)+'s;--sd:'+(3+r()*2).toFixed(1)+'s';
  var n=next(),flip=cls.indexOf('walk')>=0?' style="transform:scaleX(-1)"':(r()<.5?' style="transform:scaleX(-1)"':'');
  d.innerHTML='<span class="in '+(inner||'')+'"><img'+flip+' alt="" draggable="false" decoding="async" src="images/peeps/p'+(n<10?'0':'')+n+'.svg"></span>';box.appendChild(d)}
 var rows=[{b:h*.30,wd:150*sc,step:100*sc,z:1,cls:'peek',inn:'sway'},{b:h*.08,wd:185*sc,step:125*sc,z:2,cls:'peek',inn:'sway'},{b:-h*.16,wd:225*sc,step:150*sc,z:3,cls:'',inn:'sway'}];
 rows.forEach(function(rw){for(var x=-rw.wd*.4;x<w;x+=rw.step*(.85+r()*.3)){add(x,rw.b,rw.wd*(.92+r()*.16),rw.cls,{z:rw.z,dur:3.3+r()*3.3,del:-r()*10},rw.inn)}});
 var n=small?3:6;for(var i=0;i<n;i++)add(0,-h*.02,190*sc,'walk',{z:4,dur:11+r()*7.8,del:-r()*30},'step');
}
document.addEventListener('DOMContentLoaded',function(){
 sec=document.getElementById('crowd');if(!sec)return;box=sec.querySelector('.crowd');build();
 var t;addEventListener('resize',function(){clearTimeout(t);t=setTimeout(build,200)});
 if('IntersectionObserver' in window)new IntersectionObserver(function(e){box.classList.toggle('off',!e[0].isIntersecting)}).observe(sec);
});
})();
