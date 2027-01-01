/* Caviata animations: scroll reveals, pointer depth, tap effects, fly to cart */
(function(){
if(matchMedia("(prefers-reduced-motion: reduce)").matches||!document.body.animate)return;
var $=function(s){return document.querySelector(s)},all=function(s){return[].slice.call(document.querySelectorAll(s))};
var spring="cubic-bezier(.2,1.6,.4,1)";

/* sections slide in as you scroll to them */
if(window.IntersectionObserver){
  var seen=new IntersectionObserver(function(list){list.forEach(function(e){if(e.isIntersecting){e.target.classList.add("in");seen.unobserve(e.target)}})},{threshold:.12});
  all("#home .hd, #home .car, .faq details, .address, .location-actions").forEach(function(el,i){el.classList.add("rise");if(el.tagName==="DETAILS")el.style.transitionDelay=(i%5)*60+"ms";seen.observe(el)});
}

/* bar at the top shows how far down the page you are */
var bar=document.body.appendChild(document.createElement("div"));bar.id="progress";
function progress(){var m=document.documentElement.scrollHeight-innerHeight;bar.style.transform="scaleX("+(m>0?scrollY/m:0)+")"}
addEventListener("scroll",progress,{passive:true});progress();

/* banner: food drops in, then follows the mouse or finger at different depths */
var hero=$(".hero"),food=all(".stage .food"),depth=[30,55,40,45,22];
food.forEach(function(f,i){
  f.animate([{opacity:0,transform:"translateY(-120px) scale(.4) rotate(-40deg)"},{opacity:1,transform:"none"}],{duration:900,delay:i*130,easing:spring,fill:"backwards"});
  f.style.transition="transform .35s ease-out";
  /* tap an ingredient to make it spin and jump */
  f.addEventListener("click",function(){f.animate([{scale:"1"},{scale:"1.25",filter:"brightness(1.15)"},{scale:".92"},{scale:"1"}],{duration:600,easing:"ease-out"});
    if(!f.classList.contains("bowl"))f.animate([{transform:"rotate(0)"},{transform:"rotate(360deg)"}],{duration:700,easing:"ease-in-out"})});
});
function move(x,y){var r=hero.getBoundingClientRect(),dx=(x-r.left)/r.width-.5,dy=(y-r.top)/r.height-.5;
  food.forEach(function(f,i){f.style.transform="translate("+dx*depth[i%5]+"px,"+dy*depth[i%5]+"px)"})}
hero.addEventListener("pointermove",function(e){move(e.clientX,e.clientY)});
hero.addEventListener("pointerleave",function(){food.forEach(function(f){f.style.transform=""})});

/* tap anywhere on the banner: leaves and chillies burst out */
hero.addEventListener("click",function(e){if(e.target.closest("a,button"))return;
  for(var i=0;i<8;i++){(function(i){var p=document.createElement("img");p.src="assets/"+(i%2?"chili":"cilantro")+".svg";p.alt="";p.className="burst";
    p.style.left=e.clientX+"px";p.style.top=e.clientY+"px";document.body.appendChild(p);
    var a=i/8*Math.PI*2,d=70+Math.random()*60;
    p.animate([{transform:"translate(-50%,-50%) scale(.3)",opacity:1},{transform:"translate(calc(-50% + "+Math.cos(a)*d+"px),calc(-50% + "+(Math.sin(a)*d+40)+"px)) rotate("+(Math.random()*360)+"deg)",opacity:0}],{duration:800,easing:"ease-out"}).onfinish=function(){p.remove()}})(i)}});

/* menu cards tilt towards the pointer */
var tilted;
function flat(){if(tilted){tilted.style.transform="";tilted=null}}
document.addEventListener("pointermove",function(e){var c=e.target.closest&&e.target.closest(".card");
  if(c!==tilted)flat();if(!c||e.pointerType!=="mouse")return;tilted=c;
  var r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
  c.style.transform="perspective(700px) rotateY("+x*14+"deg) rotateX("+-y*14+"deg) scale(1.03)"});

/* every button squashes and springs back; adding to the cart flies the picture into it */
document.addEventListener("click",function(e){
  var b=e.target.closest("button,.btn,#cartbtn");if(!b)return;
  b.animate([{scale:"1"},{scale:".9"},{scale:"1.06"},{scale:"1"}],{duration:380,easing:"ease-out"});
  if(b.id!=="add"||b.disabled)return;
  var img=$("#item .gal .main");if(!img)return;var from=img.getBoundingClientRect();
  setTimeout(function(){var cart=$("#cartbtn"),to=cart.getBoundingClientRect(),g=img.cloneNode();g.className="flyer";
    g.style.cssText="left:"+from.left+"px;top:"+from.top+"px;width:"+from.width+"px;height:"+from.height+"px";document.body.appendChild(g);
    var x=to.left+to.width/2-(from.left+from.width/2),y=to.top+to.height/2-(from.top+from.height/2);
    g.animate([{transform:"none",opacity:1},{transform:"translate("+x*.5+"px,"+(y*.5-90)+"px) scale(.45) rotate(15deg)",opacity:1},{transform:"translate("+x+"px,"+y+"px) scale(.08) rotate(40deg)",opacity:.4}],{duration:800,easing:"ease-in"}).onfinish=function(){g.remove();
      cart.animate([{scale:"1"},{scale:"1.35"},{scale:"1"}],{duration:450,easing:spring})}},0);
},true);
})();
