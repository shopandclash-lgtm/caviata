/* ---- TEMPLATE: edit these for each client ---- */
var PHONE="+2340000000000", WHATSAPP="";           // e.g. "+2348012345678" (digits, with country code)
var MAPQ="Caviata, Kano";
var HERO_VIDEO="";                              // Keep the hero video defined in index.html
/* -------------------- */
var P={},IMG={},GROUP={hunger:[],dessert:[],craving:[]},REL=GROUP;
var cart={};try{cart=JSON.parse(localStorage.cart||"{}")}catch(e){}
function save(){try{localStorage.cart=JSON.stringify(cart)}catch(e){}paintCart()}
var cartBtn=document.body.appendChild(document.createElement("a"));cartBtn.id="cartbtn";cartBtn.href="#order";
function paintCart(){var n=Object.keys(cart).reduce(function(a,k){return a+cart[k]},0);cartBtn.textContent="View cart ("+n+")";cartBtn.hidden=!n}
paintCart();
var esc=function(s){return String(s).replace(/[&<>"']/g,function(c){return"&#"+c.charCodeAt(0)+";"})};
function api(p,b){return fetch("/api/"+p,b&&{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)}).then(function(r){return r.json().then(function(d){if(!r.ok)throw Error(d.error);return d})})}
var $=function(s,r){return(r||document).querySelector(s)};
var naira=function(n){return"₦"+n.toLocaleString("en-US")};

function chevron(d){return'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>'}
function carousel(ids,dark,skip){
  var h='<button class="arr l'+(dark?' k':'')+'" aria-label="Previous">'+chevron("M15 5l-7 7 7 7")+'</button><div class="track">';
  ids.forEach(function(id){if(id===skip)return;var p=P[id];
    h+='<a class="card" href="#item-'+id+'"><img src="'+IMG[p.t[0]]+'" alt="'+p.n+'"><span class="bebas">'+p.n+'</span><span class="cp">'+naira(p.p)+'</span><span class="btn'+(p.g==="dessert"?' p':'')+'">Get this now</span></a>'});
  h+='</div><button class="arr r'+(dark?' k':'')+'" aria-label="Next">'+chevron("M9 5l7 7-7 7")+'</button>';return h}
/* Products slide non-stop. The cards are repeated so the loop has no visible join. */
var SPEED=40; /* pixels per second */
function wire(root){
  [].forEach.call(root.querySelectorAll(".car"),function(c){
    var t=$(".track",c);if(!t)return;var cards=[].slice.call(t.children),many=cards.length>1;
    if(!many){$(".l",c).hidden=$(".r",c).hidden=true;return}
    var auto=!matchMedia("(prefers-reduced-motion: reduce)").matches;
    var pos=0,push=0,last=0,touching=false,dragging=false,focused=false,holdUntil=0,sx=0,sl=0,mv=0;
    t.style.scrollSnapType="none";t.style.scrollBehavior="auto";
    function copy(){cards.forEach(function(el){var d=el.cloneNode(true);d.setAttribute("aria-hidden","true");d.tabIndex=-1;t.appendChild(d)})}
    copy();
    /* width of one full set of cards; 0 while the page section is hidden */
    function width(){return t.children[cards.length].offsetLeft-t.children[0].offsetLeft}
    function fill(){var w=width();if(w>0)while(t.scrollWidth<2*w+t.clientWidth+16)copy();return w}
    function frame(now){
      if(!t.isConnected)return;
      var dt=Math.min(now-(last||now),50)/1000;last=now;
      var w=fill();
      if(w>0){
        if(touching||dragging||now<holdUntil)pos=t.scrollLeft;
        else{
          var nudge=push*Math.min(1,dt*8);if(Math.abs(push)<1)nudge=push;push-=nudge;
          var move=nudge+(auto&&!focused?SPEED*dt:0);
          if(move){pos+=move;pos=((pos%w)+w)%w;t.scrollLeft=pos}
          else pos=t.scrollLeft;
        }
      }
      requestAnimationFrame(frame)}
    requestAnimationFrame(frame);
    var step=function(){return cards[0].offsetWidth+16};
    $(".l",c).onclick=function(){holdUntil=0;push-=step()};
    $(".r",c).onclick=function(){holdUntil=0;push+=step()};
    /* a finger on the slider takes over, then the sliding carries on */
    t.addEventListener("touchstart",function(){touching=true;push=0;var w=fill();if(w>0&&t.scrollLeft<w/2)t.scrollLeft+=w},{passive:true});
    var lift=function(){touching=false;holdUntil=performance.now()+800};
    t.addEventListener("touchend",lift);t.addEventListener("touchcancel",lift);
    t.addEventListener("scroll",function(){var n=performance.now();if(!touching&&n<holdUntil)holdUntil=n+300},{passive:true});
    t.addEventListener("focusin",function(e){focused=e.target.matches(":focus-visible")});
    t.addEventListener("focusout",function(){focused=false});
    t.addEventListener("pointerdown",function(e){if(e.pointerType!=="mouse")return;var w=fill();if(w>0&&t.scrollLeft<w/2)t.scrollLeft+=w;dragging=true;push=0;sx=e.clientX;sl=t.scrollLeft;mv=0});
    t.addEventListener("pointermove",function(e){if(!dragging)return;var dx=e.clientX-sx;mv=Math.max(mv,Math.abs(dx));if(mv>5){t.classList.add("drag");t.scrollLeft=sl-dx}});
    var end=function(){dragging=false;t.classList.remove("drag")};
    t.addEventListener("pointerup",end);t.addEventListener("pointerleave",end);
    t.addEventListener("click",function(e){if(mv>5){e.preventDefault();e.stopPropagation();mv=0}},true);
  })}
function cards(){[].forEach.call(document.querySelectorAll("#home .car[data-k]"),function(c){var k=c.dataset.k;c.innerHTML=GROUP[k].length?carousel(GROUP[k],false):'<p class="soon">Fresh from the kitchen soon. Call us to ask what is hot today.</p>';})}

var STAR='<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor"><path d="M12 2l3 7 7 .6-5.300 4.700 1.700 7.200L12 17.800 5.600 21.500l1.700-7.200L2 9.600 9 9z"/></svg>';
function item(id){
  var p=P[id],white=p.g==="dessert",el=$("#item"),q=p.s>0?1:0;
  el.className="view "+(white?"white":"pink");
  var th=p.t.length>1?'<div class="thumbs">'+p.t.map(function(k,i){return'<button data-k="'+k+'" aria-label="Photo '+(i+1)+'"'+(i?'':' aria-current="true"')+'><img src="'+IMG[k]+'" alt=""></button>'}).join("")+'</div>':"";
  el.innerHTML='<div class="prod"><div class="gal"><img class="main" src="'+IMG[p.t[0]]+'" alt="'+p.n+'">'+th+'</div><div class="info"><h1>'+p.n+'</h1><div class="desc">'+p.d+'</div>'+
  '<div class="price">'+naira(p.p)+(p.o>p.p?' <s>'+naira(p.o)+'</s>':'')+'</div>'+
  '<div class="buy"><div class="qty"><button aria-label="Less">−</button><span id="q" aria-live="polite">'+q+'</span><button aria-label="More">+</button></div><button class="btn add" id="add">Add to cart</button><button class="btn add" id="buy">Buy now</button></div>'+
  '<div class="perks"><span><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.500"><path d="M16 14h20l6 10v10h-4M16 34h14M4 20h10M8 26h8M2 32h12"/><circle cx="20" cy="36" r="4"/><circle cx="36" cy="36" r="4"/></svg>Delivery or pickup</span><span><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.500"><path d="M24 4l16 6v12c0 10-7 18-16 22C15 40 8 32 8 22V10z"/><path d="M28 18c-1-2-8-2-8 2s8 3 8 7-7 4-8 1M24 14v22"/></svg>Secure payment</span><span><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.500"><path d="M10 28v-6a14 14 0 0 1 28 0v6M8 24h4v10H8zM36 24h4v10h-4zM38 34c0 5-4 7-10 7"/></svg>Great customer support</span></div></div></div>'+
  (REL[p.g].length>1?'<div class="more"><div class="hd"><h2>More '+{hunger:"off the grill",dessert:"sweet treats",craving:"small chops"}[p.g]+'</h2></div><div class="car">'+carousel(REL[p.g],white,id)+'</div></div>':"");
  wire(el);
  if(!p.s){$("#add").disabled=true;$("#add").textContent="Sold out";$("#buy").hidden=true}
  var main=$(".main",el);
  [].forEach.call(el.querySelectorAll(".thumbs button"),function(b){b.onclick=function(){main.src=IMG[b.dataset.k];[].forEach.call(el.querySelectorAll(".thumbs button"),function(x){x.removeAttribute("aria-current")});b.setAttribute("aria-current","true")}});
  var bs=el.querySelectorAll(".qty button");
  bs[0].onclick=function(){q=Math.max(p.s>0?1:0,q-1);$("#q").textContent=q};
  bs[1].onclick=function(){q=Math.min(p.s,q+1);$("#q").textContent=q};
  var back;
  $("#add").onclick=function(){var b=this;cart[id]=Math.min(p.s,(cart[id]||0)+q);save();toast(q+" × "+p.n+" added",'<a href="#order">View order</a>');b.textContent="Added ✓";clearTimeout(back);back=setTimeout(function(){b.textContent="Add to cart"},1500)};
  /* Buy now goes straight to the order page, without doubling an item already in the cart */
  $("#buy").onclick=function(){cart[id]=Math.min(p.s,Math.max(cart[id]||0,q));save();location.hash="order"}}

var tt;function toast(m,x){var t=$("#toast");t.innerHTML=m+(x||"");t.classList.add("on");clearTimeout(tt);tt=setTimeout(function(){t.classList.remove("on")},3500)}
function summary(){
  var ids=Object.keys(cart),s=$("#sum");
  if(!ids.length){s.innerHTML="";return}
  var tot=0;s.innerHTML='<div class="sum">'+ids.map(function(i){var l=cart[i]*P[i].p;tot+=l;return'<div class="row"><span>'+cart[i]+' × '+P[i].n+' <button type="button" class="rm" data-id="'+i+'">Remove</button></span><span>'+naira(l)+'</span></div>'}).join("")+'<div class="row"><b>Total</b><b>'+naira(tot)+'</b></div></div>';
  [].forEach.call(s.querySelectorAll(".rm"),function(b){b.onclick=function(){delete cart[b.dataset.id];save();summary()}})}
function route(){
  var h=location.hash.slice(1),v="home";
  if(h.indexOf("item-")===0&&P[h.slice(5)]){v="item";item(h.slice(5))}
  else if(h==="order"){v="order";summary();$("#f").hidden=false;$("#done").hidden=true}
  document.body.dataset.v=v;
  if(v==="home"&&h&&document.getElementById(h))document.getElementById(h).scrollIntoView();
  else if(v!=="home"||!h)window.scrollTo(0,0)}


$("#f").onsubmit=function(e){e.preventDefault();var d=new FormData(e.target),b=$(".sub");
  if(["first","last","email","tel"].concat(d.get("method")==="pickup"?[]:["addr"]).some(function(k){return!String(d.get(k)).trim()})){$("#err").textContent="Please fill in every field.";return}
  $("#err").textContent="";
  payCheck(d,function(){b.disabled=true;
  api("checkout",{name:d.get("first")+" "+d.get("last"),email:d.get("email"),phone:d.get("tel"),method:d.get("method"),address:d.get("addr"),code:d.get("code"),items:Object.keys(cart).map(function(i){return{id:i,qty:cart[i]}})})
  .then(function(r){if(!r.post){location.href=r.url;return}
    var f=document.createElement("form");f.method="POST";f.action=r.post.action;Object.keys(r.post.fields).forEach(function(k){var i=document.createElement("input");i.type="hidden";i.name=k;i.value=r.post.fields[k];f.appendChild(i)});document.body.appendChild(f);f.submit()}).catch(function(x){$("#err").textContent=x.message;b.disabled=false})})};
$("#map").href="https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(MAPQ);
/* Call button: WhatsApp if a number is set above, otherwise a phone call */
(function(){var c=$("#call"),n=WHATSAPP.replace(/\D/g,"");
if(n){c.textContent="WhatsApp us";c.href="https://wa.me/"+n;c.target="_blank";c.rel="noopener"}else if(PHONE)c.href="tel:"+PHONE})();
var SEED=[];
var STAGE={received:"Received",preparing:"Preparing",ready:"Ready to collect",collected:"Collected"};
function overlay(html){var o=document.createElement("div");o.style.cssText="position:fixed;inset:0;z-index:100;background:#0008;display:grid;place-items:center;padding:12px;overflow:auto";o.innerHTML="<div style='background:#fff;color:var(--purple);border-radius:18px;padding:18px;width:min(94vw,440px)'>"+html+"</div>";document.body.appendChild(o);return o}
function payCheck(d,go){
  api("quote",{items:Object.keys(cart).map(function(i){return{id:i,qty:cart[i]}}),code:d.get("code")}).then(function(q){
    var pick=d.get("method")==="pickup";
    var o=overlay("<h3 style='margin:0 0 8px'>Check your order</h3>"+q.lines.map(function(l){return esc(l.name)+" × "+l.qty+": "+naira(l.price*l.qty)}).join("<br>")+(q.off?"<br>Discount: -"+naira(q.off):"")+"<p><b>Total: "+naira(q.total)+"</b><br>"+(pick?"Pickup: you will collect it from our shop.":"Delivery to: "+esc(d.get("addr")))+"</p><p style='background:#F2F7EE;border:2px solid var(--purple);border-radius:10px;padding:10px'><b>Important:</b> You cannot cancel or get a refund after paying, unless we cannot fulfil your order.</p><label><input type='checkbox' id='ok'> I understand and want to pay</label><br><br><button id='go' disabled>Pay now</button> <button id='no'>Go back</button>");
    var ok=o.querySelector("#ok"),go_=o.querySelector("#go");
    ok.onchange=function(){go_.disabled=!ok.checked};
    o.querySelector("#no").onclick=function(){o.remove()};
    go_.onclick=function(){o.remove();go()};
  }).catch(function(x){$("#err").textContent=x.message})}
var fb=document.createElement("button");fb.textContent="Find my order";fb.style.cssText="position:fixed;left:12px;bottom:12px;z-index:90;border-radius:99px;padding:10px 14px;border:2px solid var(--hot);background:var(--purple);color:#fff;font-weight:700;cursor:pointer";document.body.appendChild(fb);
fb.onclick=function(){var o=overlay("<h3 style='margin:0 0 8px'>Find my order</h3><input id='fe' type='email' placeholder='Email you used' style='width:100%;margin:4px 0;padding:10px'><input id='fp' type='tel' placeholder='Phone number you used' style='width:100%;margin:4px 0;padding:10px'><div id='fr'></div><button id='fg'>Find</button> <button id='fx'>Close</button>");
  o.querySelector("#fx").onclick=function(){o.remove()};
  o.querySelector("#fg").onclick=function(){api("find",{email:o.querySelector("#fe").value,phone:o.querySelector("#fp").value}).then(function(r){o.querySelector("#fr").innerHTML=r.length?r.map(function(x){return "<p><b>"+esc(x.method)+" order</b><br>"+x.lines.map(function(l){return esc(l.name)+" × "+l.qty}).join(", ")+"<br>Status: <b>"+esc(STAGE[x.stage]||"Received")+"</b></p>"}).join(""):"<p>No recent paid order found.</p>"}).catch(function(e){o.querySelector("#fr").textContent=e.message})}};
function showCode(code,method,ref){if(!code)return;try{localStorage.mycode=JSON.stringify({code:code,method:method})}catch(e){}drawCode()}
function drawCode(){var m;try{m=JSON.parse(localStorage.mycode||"null")}catch(e){}if(!m)return;var b=document.getElementById("codebox")||document.body.appendChild(document.createElement("div")),p=m.method==="pickup";b.id="codebox";
 b.style.cssText="position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:99;background:#fff;color:var(--purple);border:3px solid var(--purple);border-radius:16px;padding:16px;width:min(92vw,360px);text-align:center;box-shadow:0 8px 30px #0004";
 b.innerHTML="<b>Payment received</b><br>Your "+(p?"pickup":"delivery")+" code<br><span style='font-size:2rem;letter-spacing:4px;font-weight:800'>"+esc(m.code)+"</span><br>"+(p?"Show this code when you come to collect.":"Give this code to the rider.")+" Take a screenshot so you don't lose it.<br><button id='cbx'>Close</button>";
 document.getElementById("cbx").onclick=function(){try{localStorage.removeItem("mycode")}catch(e){}b.remove()}}
drawCode();
var hows=document.querySelectorAll(".how [data-how]");[].forEach.call(hows,function(b){b.onclick=function(){$("[name=method]").value=b.dataset.how;$("#addrL").hidden=b.dataset.how==="pickup";[].forEach.call(hows,function(x){x.setAttribute("aria-pressed",x===b)})}});
api("products").catch(function(){return SEED}).then(function(list){
  list.forEach(function(x){var sale=x.sale>0&&x.sale<x.price,g=GROUP[x.cat]?x.cat:"hunger",t=[x.image||""].concat(x.more||[]).map(function(u,i){var k=x.id+"_"+i;IMG[k]=esc(u);return k});
    P[x.id]={n:esc(x.name),g:g,p:sale?x.sale:x.price,o:x.price,s:x.stock,t:t,d:esc(x.about)};GROUP[g].push(x.id)});
  for(var i in cart){if(!P[i]||!P[i].s)delete cart[i]}
  cards();wire($("#home"));addEventListener("hashchange",route);route();
  var ref=new URLSearchParams(location.search).get("reference")||new URLSearchParams(location.search).get("paymentReference");
  if(ref)api("verify?reference="+encodeURIComponent(ref)).then(function(r){if(r.status.indexOf("paid")===0){cart={};save();showCode(r.code,r.method,ref)}else toast("Payment not confirmed yet: "+esc(ref))}).catch(function(x){toast(esc(x.message))});
}).catch(function(){wire($("#home"));toast("Could not load the menu. Please refresh.")});

/* Store closed screen. "Find my order" stays usable above it. */
(function(){var el;function check(){api("status").then(function(s){
 if(s.closed&&!el){el=document.createElement("div");el.setAttribute("role","alert");el.style.cssText="position:fixed;inset:0;z-index:80;background:#325910;color:#fff;display:grid;place-content:center;justify-items:center;text-align:center;padding:24px";
  el.innerHTML="<div style='border:4px solid #FFFFFF;border-radius:18px;padding:18px 34px;font:400 56px Playfair Display,Georgia,serif;color:#FFFFFF;transform:rotate(-4deg);box-shadow:0 0 30px #ffffff55'>CLOSED</div><h2 style='max-width:22ch;margin:28px 0 0'>Online store is closed by the owner. Come back soon.</h2>";
  document.body.appendChild(el);document.documentElement.style.overflow="hidden"}
 else if(!s.closed&&el){el.remove();el=null;document.documentElement.style.overflow=""}}).catch(function(){})}
check();setInterval(check,30000);document.addEventListener("visibilitychange",function(){if(!document.hidden)check()})})();
