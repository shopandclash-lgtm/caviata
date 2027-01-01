const $=s=>document.querySelector(s),all=s=>document.querySelectorAll(s),esc=s=>String(s).replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";"),naira=n=>"₦"+n.toLocaleString("en-NG");
let db;
/* TEMPLATE: chart colors */
const NAMES={paystack:"Paystack",monnify:"Monnify",interswitch:"Interswitch",remita:"Remita"};
const colors=["#325910","#8BB85F","#E1260F","#FFB000","#8A7B70"];
const pic=id=>{const p=db.products.find(x=>x.id===id);return p&&p.image?`<img class="pic" src="${esc(p.image)}" alt="${esc(p.name)}">`:`<span class="pic none">No picture</span>`};
/* big picture and quantity, for staff who find pictures easier than words */
const items=lines=>`<span class="items">${lines.map(l=>`<span class="it">${pic(l.id)}<b>× ${l.qty}</b><small>${esc(l.name)}</small></span>`).join("")}</span>`;
function pie(rows){const t=rows.reduce((a,r)=>a+r[1],0);if(!t)return "<p>No sales yet.</p>";let at=25;return `<svg viewBox="0 0 420 160" role="img">${rows.map(([l,v],i)=>{const p=v/t*100,c=`<circle cx="80" cy="80" r="50" fill="none" stroke="${colors[i]}" stroke-width="36" pathLength="100" stroke-dasharray="${p} ${100-p}" stroke-dashoffset="${at}"/>`;at-=p;return c+`<rect x="170" y="${20+i*26}" width="14" height="14" fill="${colors[i]}"/><text x="192" y="${32+i*26}">${esc(l.slice(0,22))}: ${v}</text>`}).join("")}</svg>`}
// Keeps see-through backgrounds. Uses WebP, or PNG where the browser can't make WebP (Safari).
const shrink=async file=>{const img=await createImageBitmap(file),c=document.createElement("canvas");
for(let max=600;max>=150;max=Math.floor(max*.85)){const s=Math.min(1,max/Math.max(img.width,img.height));c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);const x=c.getContext("2d");x.drawImage(img,0,0,c.width,c.height);
let out=c.toDataURL("image/webp",.8);if(!out.startsWith("data:image/webp")){if(file.type==="image/jpeg")out=c.toDataURL("image/jpeg",.75);else out=c.toDataURL("image/png")}
if(out.length<230000)return out}
throw Error("Picture too large. Try a smaller one.")};
const locate=()=>new Promise(ok=>navigator.geolocation?navigator.geolocation.getCurrentPosition(({coords:c})=>ok(`${c.latitude},${c.longitude},${c.accuracy}`),()=>ok(""),{enableHighAccuracy:true,timeout:15000,maximumAge:60000}):ok(""));
/* important changes ask for the person's own password; the server checks it */
const VITAL=["product","delete","promo","open","decide"];
function askPassword(){return new Promise(done=>{const d=$("#ask"),i=$("#askpw");i.value="";
const end=v=>{d.onclose=null;d.close();done(v)};$("#askok").onclick=()=>end(i.value);$("#askno").onclick=()=>end("");d.onclose=()=>done("");
i.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();end(i.value)}};d.showModal();i.focus()})}
async function api(p,body){
if(body&&VITAL.includes(p)&&!body.password){const password=await askPassword();if(!password)throw Error("Cancelled. Nothing was changed.");body={...body,password}}const headers={"Content-Type":"application/json"};
if(body){const loc=await locate();if(loc)headers["X-Location"]=loc;else if(p!=="login"&&p!=="logout"&&!(p==="code"&&!body.confirm))throw Error("Location is off. Allow location for this site in your browser, then try again.")}
const r=await fetch("/api/"+p,body&&{method:"POST",headers,body:JSON.stringify(body)});const d=await r.json();if(!r.ok){if(r.status===401){$("#app").hidden=true;$("#login").hidden=false}throw Error(d.error)}return d}
const say=t=>{$("#msg").textContent=t;scrollTo(0,0)};
function chart(rows){const max=Math.max(1,...rows.map(r=>r[1]));return `<svg viewBox="0 0 420 180" role="img">${rows.map(([l,v],i)=>{const w=420/rows.length,h=v/max*130;return `<rect x="${i*w+3}" y="${155-h}" width="${w-6}" height="${h}" rx="3"><title>${esc(l)}: ${v.toLocaleString()}</title></rect><text x="${i*w+w/2}" y="170" text-anchor="middle">${esc(l.slice(0,rows.length>8?2:10))}</text>`}).join("")}<text x="3" y="14">Highest: ${max.toLocaleString()}</text></svg>`}
async function load(){
  db=await api("admin");$("#login").hidden=true;$("#app").hidden=false;
  $("#door").hidden=false;document.body.classList.toggle("closed",db.closed);
  $("#sign").setAttribute("aria-checked",String(!db.closed));$("#sign").setAttribute("aria-label",db.closed?"Store is closed. Tap to open":"Store is open. Tap to close");
  $("#doortext").textContent=db.closed?"Store is closed. Customers can't order. Tap the sign to open.":"Store is open. Tap the sign to close.";
  all("[data-tab]").forEach(b=>b.hidden=db.role!=="owner"&&["0","3","4","5","7"].includes(b.dataset.tab));
  if(db.role!=="owner"&&!window.shown){window.shown=1;document.querySelector('[data-tab="6"]').click()}
  const paid=db.orders.filter(o=>o.status.startsWith("paid")),sum=a=>a.reduce((t,o)=>t+o.total,0);
  $("#stats").innerHTML=[["Total sales",naira(sum(paid))],["Paid orders",paid.length],["Average order",naira(paid.length?Math.round(sum(paid)/paid.length):0)],["To deliver",paid.filter(o=>!o.delivered).length],["Low stock",db.products.filter(p=>p.stock<6).length]].map(([k,v])=>`<div class="panel">${k}<h2>${v}</h2></div>`).join("");
  $("#sales").innerHTML=chart([...Array(14)].map((_,i)=>{const d=new Date(Date.now()-(13-i)*864e5);return [String(d.getDate()),sum(paid.filter(o=>new Date(o.paidAt).toDateString()===d.toDateString()))]}));
  const sold={},who={};
  paid.forEach(o=>{o.lines.forEach(l=>sold[l.name]=(sold[l.name]||0)+l.qty);const c=who[(o.email||"").toLowerCase()]||={name:o.name,email:o.email,phones:new Set,addresses:new Set,orders:[],total:0};c.phones.add(o.phone);if(o.address&&o.method!=="pickup")c.addresses.add(o.address);c.orders.push(o);c.total+=o.total});
  $("#best").innerHTML=pie(Object.entries(sold).sort((a,b)=>b[1]-a[1]).slice(0,5));
  $("#status").innerHTML=pie([["Delivered",paid.filter(o=>o.delivered).length],["To deliver",paid.filter(o=>!o.delivered).length],["Not paid",db.orders.filter(o=>o.status==="pending").length]]);
  $("#orders").innerHTML=db.orders.map(o=>`<div class="row"><span><b>${esc(o.name)}</b> ${esc(o.phone)}<br>${esc(o.address)}<br>${items(o.lines)}${esc(o.method||"delivery")}${o.code?" · Code <b>"+esc(o.code)+"</b>":""}<br>${esc(o.ref)}, ${new Date(o.at).toLocaleString()}</span><span>${db.role==="owner"?naira(o.total)+" ":""}${esc(o.status)}${o.stage?" · "+esc(o.stage):""} ${o.mode==="test"?"(test)":""} ${o.status==="pending"?`<button data-recheck="${o.ref}">Check payment</button>`:""}${!o.status.startsWith("paid")?"":`${db.role!=="owner"||o.accepted||o.delivered?"":`<button data-accept="${o.ref}">Accept</button>`} ${db.role!=="owner"||o.delivered?"":`<button class="alt" data-reject="${o.ref}">Reject and refund</button>`} ${o.collected?"":`<button data-stage="preparing:${o.ref}">Preparing</button> <button data-stage="ready:${o.ref}">Ready</button>`} <button data-done="${o.ref}">${o.delivered?"Delivered ✓":"Mark delivered"}</button>`}</span></div>`).join("")||"No orders yet.";
  $("#customers").innerHTML=Object.values(who).map((c,i)=>`<div class="row cust"><div><b>${esc(c.name)}</b><br>Email: ${esc(c.email)}<br>Phone: ${[...c.phones].map(esc).join(", ")}<br>Address: ${[...c.addresses].map(esc).join("; ")||"None (pickup only)"}<br><b>${c.orders.length} ${c.orders.length===1?"order":"orders"}, ${naira(c.total)}</b>${c.orders.map(o=>`<div class="past">${new Date(o.at).toLocaleString("en-NG")} · ${esc(o.ref)} · ${esc(o.method||"delivery")} · ${naira(o.total)}${items(o.lines)}</div>`).join("")}</div><button type="button" data-print="${i}">Print</button></div>`).join("")||"No customers yet.";
  $("#products").innerHTML=db.products.map(p=>`<div class="row"><span class="prodname">${pic(p.id)}${esc(p.name)}</span> (${esc({hunger:"From the kitchen",dessert:"Desserts",craving:"Small chops"}[p.cat]||"From the kitchen")}): ${p.stock} left<span><button data-edit="${p.id}">Edit</button> <button class="alt" data-del="${p.id}">Delete</button></span></div>`).join("")||"Add your first product above.";
  $("#promos").innerHTML=db.promos.map(p=>`<div class="row">${p.code}: ${p.percent}% off ${esc(db.products.find(x=>x.id===p.productId)?.name||"everything")}<button class="alt" data-del="${p.code}" data-type="promo">Delete</button></div>`).join("")||"No codes yet.";
  $("[name=productId]").innerHTML='<option value="">All products</option>'+db.products.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join("");
  const k=db.pay||{},st=g=>["test","live"].map(m=>m+": "+(k[g]?.[m]?"ending "+k[g][m]:"not saved")).join(", ");$("#key").textContent=`Now using: ${NAMES[k.gateway]}, ${k.mode||"no"} mode\nSaved ${NAMES[k.gateway]} keys: ${st(k.gateway||"paystack")}`;$("#plat").textContent=db.platformFee?`A platform fee of ${naira(db.platformFee)} per order is paid to the developer account ending ${db.platformTo}.`:"No platform fee is set.";$("[name=mode]").value=k.mode||"test";$("#pay").elements.gateway.value=k.gateway||"paystack";
  $("#hook").textContent=location.origin+"/api/webhook";showKeys();
}
/* history: owner only, read only */
let older=null;
const entry=h=>`<div class="row"><span><b>${esc(h.what)}</b><br>${h.who==="owner"?"Admin":h.who==="staff"?"Staff":"Unknown person"} · ${new Date(h.at).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"medium"})}<br><small>${h.loc?`<a href="https://www.google.com/maps?q=${h.loc.lat},${h.loc.lng}" target="_blank" rel="noopener">Location on map</a> (within ${h.loc.acc} m)`:"Location not shared"}${h.area?" · Network area: "+esc(h.area):""}${h.ip?" · IP "+esc(h.ip):""}<br>${esc(h.device)}</small></span></div>`;
async function history_(more){const d=await api("history"+(more&&older?"?before="+older:""));const h=d.items.map(entry).join("");if(more)$("#history").insertAdjacentHTML("beforeend",h);else $("#history").innerHTML=h||"Nothing recorded yet.";older=d.next;$("#older").hidden=!older}
$("#older").onclick=()=>history_(true).catch(x=>say(x.message));
document.addEventListener("click",e=>{if(e.target.dataset.tab==="7")history_().catch(x=>say(x.message))});
document.addEventListener("click",async e=>{const{tab,edit,del,type}=e.target.dataset;
  if(tab){all("section").forEach((s,i)=>s.hidden=i!=tab);all("[data-tab]").forEach(b=>b.classList.toggle("on",b.dataset.tab===tab))}
  if(edit){const f=$("[data-post=product]"),p=db.products.find(x=>x.id===edit);f.reset();for(const k of["id","name","cat","about","price","sale","stock"])f.elements[k].value=p[k];f.elements.image.value="";if(p.image){$("#preview").src=p.image;$("#preview").hidden=false}f.scrollIntoView()}
  if(del&&!e.target.dataset.sure){e.target.dataset.sure=1;e.target.textContent="Tap again to delete"}
  else if(del)try{await api("delete",{id:del,type});await load()}catch(x){say(x.message)}});
all("form[data-post]").forEach(f=>{f.onsubmit=async e=>{e.preventDefault();try{await api(f.dataset.post,Object.fromEntries([...new FormData(f)]));f.reset();f.querySelectorAll("[type=hidden]").forEach(i=>i.value="");await load();say("Saved")}catch(x){say(x.message)}};f.onreset=()=>f.querySelectorAll("[type=hidden]").forEach(i=>i.value="")});
$("#file").onchange=async e=>{if(!e.target.files[0])return;try{const v=await shrink(e.target.files[0]);$("[name=image]").value=v;$("#preview").src=v;$("#preview").hidden=false}catch(x){say(x.message)}};
$("[data-post=product]").addEventListener("reset",()=>$("#preview").hidden=true);
/* add many: choose how many, then one box for each product */
const CATS='<option value="hunger">From the kitchen</option><option value="dessert">Desserts</option><option value="craving">Small plates</option>';
const box=()=>`<div class="box"><b></b><label>Picture <input type="file" class="bfile" accept="image/jpeg,image/png,image/webp"></label><img class="bprev" alt="Chosen picture" hidden><input class="bname" placeholder="Product name"><select class="bcat">${CATS}</select><input class="bprice" type="number" min="100" placeholder="Price (₦)"><input class="bstock" type="number" min="0" placeholder="Stock"></div>`;
const number=()=>{all("#rows .box>b").forEach((b,i)=>b.textContent="Product "+(i+1));$("#addall").hidden=!all("#rows .box").length};
$("#make").onclick=()=>{const n=Number($("#howmany").value),have=all("#rows .box").length;if(!Number.isInteger(n)||n<1||n>30)return say("Enter a number from 1 to 30");
if(n>have)$("#rows").insertAdjacentHTML("beforeend",Array.from({length:n-have},box).join(""));else[...all("#rows .box")].slice(n).forEach(b=>b.remove());number()};
$("#howmany").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();$("#make").click()}};
$("#rows").addEventListener("change",e=>{if(!e.target.matches(".bfile")||!e.target.files[0])return;const i=e.target.closest(".box").querySelector(".bprev");i.src=URL.createObjectURL(e.target.files[0]);i.hidden=false});
$("#bulk").onsubmit=async e=>{e.preventDefault();const boxes=[...all("#rows .box")],v=(b,c)=>b.querySelector(c).value.trim();
const bad=boxes.findIndex(b=>!b.querySelector(".bfile").files[0]||!v(b,".bname")||Number(v(b,".bprice"))<100||v(b,".bstock")==="");
if(!boxes.length)return;if(bad>=0)return say("Product "+(bad+1)+" needs a picture, name, price (at least 100) and stock");
const password=await askPassword();if(!password)return;const btn=$("#addall");btn.disabled=true;let n=0;
try{for(const b of boxes){await api("product",{name:v(b,".bname"),cat:v(b,".bcat"),price:v(b,".bprice"),stock:v(b,".bstock"),image:await shrink(b.querySelector(".bfile").files[0]),password});b.remove();n++}$("#howmany").value="";say(n+" products added")}catch(x){say(n+" added. "+x.message)}
number();btn.disabled=false;await load()};
/* print customer details */
function printCustomers(rows){const a=$("#printarea")||document.body.appendChild(document.createElement("div"));a.id="printarea";
a.innerHTML="<h2>Customers</h2><p>"+new Date().toLocaleString("en-NG")+"</p>";rows.forEach(r=>{const c=r.cloneNode(true);c.hidden=false;c.querySelectorAll("button").forEach(x=>x.remove());a.appendChild(c)});
const imgs=[...a.querySelectorAll("img")];Promise.all(imgs.map(i=>i.decode().catch(()=>{}))).then(()=>window.print())}
$("#printall").onclick=()=>printCustomers([...all("#customers .cust")].filter(r=>!r.hidden));
document.addEventListener("click",e=>{if(e.target.dataset.print!==undefined)printCustomers([e.target.closest(".cust")])});
document.addEventListener("input",e=>{if(e.target.matches(".find"))e.target.parentNode.querySelectorAll(".row").forEach(r=>r.hidden=!r.textContent.toLowerCase().includes(e.target.value.toLowerCase()))});
document.addEventListener("click",async e=>{const ref=e.target.dataset.done;if(ref)try{await api("fulfil",{ref});await load()}catch(x){say(x.message)}});
$("#csv").onclick=()=>{const q=v=>`"${String(v).replace(/^[=+\-@\t\r]/,"'$&").replace(/"/g,'""')}"`,a=document.createElement("a");a.href=URL.createObjectURL(new Blob([[["Order","Name","Phone","Address","Total","Status"],...db.orders.map(o=>[o.ref,o.name,o.phone,o.address,o.total,o.status])].map(r=>r.map(q).join(",")).join("\n")],{type:"text/csv"}));a.download="orders.csv";a.click()};
$("#login").onsubmit=async e=>{e.preventDefault();try{await api("login",{password:e.target.password.value});e.target.reset();say("");await load()}catch(x){say(x.message)}};
$("#sign").onclick=async e=>{const b=e.currentTarget;b.disabled=true;try{await api("open",{open:db.closed});await load()}catch(x){say(x.message)}b.disabled=false};
$("#out").onclick=async()=>{await api("logout",{}).catch(()=>{});location.reload()};
load().catch(x=>say(x.message));
document.addEventListener("click",async e=>{const t=e.target,{accept,reject}=t.dataset;if(!accept&&!reject)return;
  if(reject&&!t.dataset.sure){t.dataset.sure=1;t.textContent="Tap again to refund";return}
  t.disabled=true;try{await api("decide",{ref:accept||reject,accept:!!accept});say(accept?"Order accepted":"Refund started")}catch(x){say(x.message)}await load()});
let found="";
$("#chk").onsubmit=async e=>{e.preventDefault();found=e.target.code.value;try{const o=await api("code",{code:found});$("#hit").innerHTML=`<p><b>${esc(o.name)}</b> ${esc(o.phone)} (${esc(o.method)})<br>${items(o.lines)}${o.address?"<br>"+esc(o.address):""}</p>`+(o.collected?"<p><b>Already collected.</b></p>":`<button id="give">Hand over</button>`)}catch(x){$("#hit").textContent=x.message}};
document.addEventListener("click",async e=>{if(e.target.id!=="give")return;e.target.disabled=true;try{await api("code",{code:found,confirm:true});$("#hit").textContent="Handed over. That code is now used.";await load()}catch(x){$("#hit").textContent=x.message}});
document.addEventListener("click",async e=>{const s=e.target.dataset.stage;if(!s)return;const[stage,ref]=s.split(":");try{await api("stage",{stage,ref});await load()}catch(x){say(x.message)}});
/* payment settings: one form for provider, mode and keys */
function showKeys(){all("#pay [data-g]").forEach(f=>f.hidden=f.dataset.g!==$("#pay").elements.gateway.value);$(".hookrow").hidden=!["paystack","monnify"].includes($("#pay").elements.gateway.value)}
all("#pay [name=gateway]").forEach(i=>i.onchange=showKeys);
all(".gates img").forEach(i=>{const no=()=>i.hidden=true;i.onerror=no;if(i.complete&&!i.naturalWidth)no()});
$("#pay [name=secret]").oninput=e=>{const m=/^\s*sk_(test|live)_/.exec(e.target.value);if(m)$("#pay [name=mode]").value=m[1]};
$("#pay [name=api]").oninput=e=>{const m=/^\s*MK_(TEST|PROD)_/.exec(e.target.value);if(m)$("#pay [name=mode]").value=m[1]==="PROD"?"live":"test"};
all("[data-peek]").forEach(b=>b.onclick=()=>{const i=b.previousElementSibling,show=i.type==="password";i.type=show?"text":"password";b.textContent=show?"Hide":"Show"});
$("#copy").onclick=async()=>{await navigator.clipboard.writeText($("#hook").textContent);$("#copy").textContent="Copied"};
let payPassword="";
function lockPay(){payPassword="";$("#locked").disabled=true;$("#unlock").hidden=false;for(const n of["secret","api","msecret","contract","imerchant","item","rmerchant","service","apikey"])$("#pay").elements[n].value=""}
$("#unlock").onclick=async()=>{const password=await askPassword();if(!password)return;try{await api("unlock",{password});payPassword=password;$("#locked").disabled=false;$("#unlock").hidden=true;say("Unlocked. It locks again after you save or leave Settings.")}catch(x){say(x.message)}};
document.addEventListener("click",e=>{const t=e.target.dataset.tab;if(t!==undefined&&t!=="5")lockPay()});
$("#pay").onsubmit=async e=>{e.preventDefault();const f=e.target,v=n=>f.elements[n].value.trim(),gateway=v("gateway"),mode=v("mode"),password=payPassword,btn=f.querySelector("button:not([type])");btn.disabled=true;
try{
if(gateway==="paystack"&&v("secret"))await api("paystack",{secret:v("secret"),password});
if(gateway==="monnify"&&(v("api")||v("msecret")||v("contract")))await api("monnify",{api:v("api"),secret:v("msecret"),contract:v("contract"),password});
if(gateway==="interswitch"&&(v("imerchant")||v("item")))await api("interswitch",{merchant:v("imerchant"),item:v("item"),mode,password});
if(gateway==="remita"&&(v("rmerchant")||v("service")||v("apikey")))await api("remita",{merchant:v("rmerchant"),service:v("service"),apikey:v("apikey"),mode,password});
const now=(await api("admin")).pay,steps=[];
if(now.gateway!==gateway)steps.push(()=>api("gateway",{gateway,password}));
if(now.mode!==mode)steps.push(()=>api("mode",{mode,password}));
try{for(const s of steps)await s()}catch(x){if(steps.length<2)throw x;await steps[1]();await steps[0]()}
lockPay();
await load();say("Saved")}catch(x){say(x.message);await load()}
btn.disabled=false};
document.addEventListener("click",async e=>{const ref=e.target.dataset.recheck;if(!ref)return;try{await api("recheck",{ref});say("Payment confirmed")}catch(x){say(x.message)}await load()});
