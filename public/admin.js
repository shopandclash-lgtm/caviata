const $=s=>document.querySelector(s),all=s=>document.querySelectorAll(s),esc=s=>String(s).replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";"),naira=n=>"₦"+n.toLocaleString("en-NG");
let db;
/* TEMPLATE: chart colors */
const colors=["#573525","#EE9042","#573525","#EE9042","#573525"];
function pie(rows){const t=rows.reduce((a,r)=>a+r[1],0);if(!t)return "<p>No sales yet.</p>";let at=25;return `<svg viewBox="0 0 420 160" role="img">${rows.map(([l,v],i)=>{const p=v/t*100,c=`<circle cx="80" cy="80" r="50" fill="none" stroke="${colors[i]}" stroke-width="36" pathLength="100" stroke-dasharray="${p} ${100-p}" stroke-dashoffset="${at}"/>`;at-=p;return c+`<rect x="170" y="${20+i*26}" width="14" height="14" fill="${colors[i]}"/><text x="192" y="${32+i*26}">${esc(l.slice(0,22))}: ${v}</text>`}).join("")}</svg>`}
// Keeps see-through backgrounds. Uses WebP, or PNG where the browser can't make WebP (Safari).
const shrink=async file=>{const img=await createImageBitmap(file),c=document.createElement("canvas");
for(let max=600;max>=150;max=Math.floor(max*.85)){const s=Math.min(1,max/Math.max(img.width,img.height));c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);const x=c.getContext("2d");x.drawImage(img,0,0,c.width,c.height);
let out=c.toDataURL("image/webp",.8);if(!out.startsWith("data:image/webp")){if(file.type==="image/jpeg")out=c.toDataURL("image/jpeg",.75);else out=c.toDataURL("image/png")}
if(out.length<230000)return out}
throw Error("Picture too large. Try a smaller one.")};
async function api(p,body){const r=await fetch("/api/"+p,body&&{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const d=await r.json();if(!r.ok){if(r.status===401){$("#app").hidden=true;$("#login").hidden=false}throw Error(d.error)}return d}
const say=t=>{$("#msg").textContent=t;scrollTo(0,0)};
function chart(rows){const max=Math.max(1,...rows.map(r=>r[1]));return `<svg viewBox="0 0 420 180" role="img">${rows.map(([l,v],i)=>{const w=420/rows.length,h=v/max*130;return `<rect x="${i*w+3}" y="${155-h}" width="${w-6}" height="${h}" rx="3"><title>${esc(l)}: ${v.toLocaleString()}</title></rect><text x="${i*w+w/2}" y="170" text-anchor="middle">${esc(l.slice(0,rows.length>8?2:10))}</text>`}).join("")}<text x="3" y="14">Highest: ${max.toLocaleString()}</text></svg>`}
async function load(){
  db=await api("admin");$("#login").hidden=true;$("#app").hidden=false;
  all("[data-tab]").forEach(b=>b.hidden=db.role!=="owner"&&["0","3","4","5"].includes(b.dataset.tab));
  if(db.role!=="owner"&&!window.shown){window.shown=1;document.querySelector('[data-tab="6"]').click()}
  const paid=db.orders.filter(o=>o.status.startsWith("paid")),sum=a=>a.reduce((t,o)=>t+o.total,0);
  $("#stats").innerHTML=[["Total sales",naira(sum(paid))],["Paid orders",paid.length],["Average order",naira(paid.length?Math.round(sum(paid)/paid.length):0)],["To deliver",paid.filter(o=>!o.delivered).length],["Low stock",db.products.filter(p=>p.stock<6).length]].map(([k,v])=>`<div class="panel">${k}<h2>${v}</h2></div>`).join("");
  $("#sales").innerHTML=chart([...Array(14)].map((_,i)=>{const d=new Date(Date.now()-(13-i)*864e5);return [String(d.getDate()),sum(paid.filter(o=>new Date(o.paidAt).toDateString()===d.toDateString()))]}));
  const sold={},who={};
  paid.forEach(o=>{o.lines.forEach(l=>sold[l.name]=(sold[l.name]||0)+l.qty);const c=who[o.email]||={name:o.name,phone:o.phone,n:0,total:0};c.n++;c.total+=o.total});
  $("#best").innerHTML=pie(Object.entries(sold).sort((a,b)=>b[1]-a[1]).slice(0,5));
  $("#status").innerHTML=pie([["Delivered",paid.filter(o=>o.delivered).length],["To deliver",paid.filter(o=>!o.delivered).length],["Not paid",db.orders.filter(o=>o.status==="pending").length]]);
  $("#orders").innerHTML=db.orders.map(o=>`<div class="row"><span><b>${esc(o.name)}</b> ${esc(o.phone)}<br>${esc(o.address)}<br>${o.lines.map(l=>esc(l.name)+" × "+l.qty).join(", ")}<br>${esc(o.method||"delivery")}${o.code?" · Code <b>"+esc(o.code)+"</b>":""}<br>${esc(o.ref)}, ${new Date(o.at).toLocaleString()}</span><span>${db.role==="owner"?naira(o.total)+" ":""}${esc(o.status)}${o.stage?" · "+esc(o.stage):""} ${o.mode==="test"?"(test)":""} ${!o.status.startsWith("paid")?"":`${db.role!=="owner"||o.accepted||o.delivered?"":`<button data-accept="${o.ref}">Accept</button>`} ${db.role!=="owner"||o.delivered?"":`<button class="alt" data-reject="${o.ref}">Reject and refund</button>`} ${o.collected?"":`<button data-stage="preparing:${o.ref}">Preparing</button> <button data-stage="ready:${o.ref}">Ready</button>`} <button data-done="${o.ref}">${o.delivered?"Delivered ✓":"Mark delivered"}</button>`}</span></div>`).join("")||"No orders yet.";
  $("#customers").innerHTML=Object.entries(who).map(([m,c])=>`<div class="row"><span><b>${esc(c.name)}</b><br>${esc(m)}, ${esc(c.phone)}</span><span>${c.n} orders, ${naira(c.total)}</span></div>`).join("")||"No customers yet.";
  $("#products").innerHTML=db.products.map(p=>`<div class="row">${esc(p.name)} (${esc({hunger:"Hunger crushers",dessert:"Desserts",craving:"Cravings"}[p.cat]||"Hunger crushers")}): ${p.stock} left<span><button data-edit="${p.id}">Edit</button> <button class="alt" data-del="${p.id}">Delete</button></span></div>`).join("")||"Add your first product above.";
  $("#promos").innerHTML=db.promos.map(p=>`<div class="row">${p.code}: ${p.percent}% off ${esc(db.products.find(x=>x.id===p.productId)?.name||"everything")}<button class="alt" data-del="${p.code}" data-type="promo">Delete</button></div>`).join("")||"No codes yet.";
  $("[name=productId]").innerHTML='<option value="">All products</option>'+db.products.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join("");
  const k=db.pay||{},st=g=>["test","live"].map(m=>m+": "+(k[g]?.[m]?"ending "+k[g][m]:"not saved")).join(", ");$("#key").textContent=`Paystack, ${st("paystack")}. Monnify, ${st("monnify")}. Now using ${k.gateway} in ${k.mode||"no"} mode.`;$("#plat").textContent=db.platformFee?`A platform fee of ${naira(db.platformFee)} per order is paid to the developer account ending ${db.platformTo}.`:"No platform fee is set.";$("[name=mode]").value=k.mode||"test";$("[name=gateway]").value=k.gateway||"paystack";
  $("#hook").textContent=location.origin+"/api/webhook";
}
document.addEventListener("click",async e=>{const{tab,edit,del,type}=e.target.dataset;
  if(tab){all("section").forEach((s,i)=>s.hidden=i!=tab);all("[data-tab]").forEach(b=>b.classList.toggle("on",b.dataset.tab===tab))}
  if(edit){const f=$("[data-post=product]"),p=db.products.find(x=>x.id===edit);f.reset();for(const k of["id","name","cat","about","price","sale","stock"])f.elements[k].value=p[k];f.elements.image.value="";f.scrollIntoView()}
  if(del&&!e.target.dataset.sure){e.target.dataset.sure=1;e.target.textContent="Tap again to delete"}
  else if(del)try{await api("delete",{id:del,type});await load()}catch(x){say(x.message)}});
all("form[data-post]").forEach(f=>{f.onsubmit=async e=>{e.preventDefault();try{await api(f.dataset.post,Object.fromEntries([...new FormData(f)]));f.reset();f.querySelectorAll("[type=hidden]").forEach(i=>i.value="");await load();say("Saved")}catch(x){say(x.message)}};f.onreset=()=>f.querySelectorAll("[type=hidden]").forEach(i=>i.value="")});
$("#file").onchange=async e=>{if(e.target.files[0])$("[name=image]").value=await shrink(e.target.files[0])};
$("#bulk").onsubmit=async e=>{e.preventDefault();const f=e.target;let n=0;try{for(const file of f.files.files){await api("product",{name:file.name.replace(/\.\w+$/,"").replace(/[-_]+/g," "),cat:f.cat.value,price:f.price.value,stock:f.stock.value,image:await shrink(file)});n++}f.reset();say(n+" products added")}catch(x){say(n+" added. "+x.message)}await load()};
document.addEventListener("input",e=>{if(e.target.matches(".find"))e.target.parentNode.querySelectorAll(".row").forEach(r=>r.hidden=!r.textContent.toLowerCase().includes(e.target.value.toLowerCase()))});
document.addEventListener("click",async e=>{const ref=e.target.dataset.done;if(ref)try{await api("fulfil",{ref});await load()}catch(x){say(x.message)}});
$("#csv").onclick=()=>{const q=v=>`"${String(v).replace(/^[=+\-@\t\r]/,"'$&").replace(/"/g,'""')}"`,a=document.createElement("a");a.href=URL.createObjectURL(new Blob([[["Order","Name","Phone","Address","Total","Status"],...db.orders.map(o=>[o.ref,o.name,o.phone,o.address,o.total,o.status])].map(r=>r.map(q).join(",")).join("\n")],{type:"text/csv"}));a.download="orders.csv";a.click()};
$("#login").onsubmit=async e=>{e.preventDefault();try{await api("login",{password:e.target.password.value});e.target.reset();say("");await load()}catch(x){say(x.message)}};
$("#out").onclick=async()=>{await api("logout",{}).catch(()=>{});location.reload()};
load().catch(x=>say(x.message));
document.addEventListener("click",async e=>{const t=e.target,{accept,reject}=t.dataset;if(!accept&&!reject)return;
  if(reject&&!t.dataset.sure){t.dataset.sure=1;t.textContent="Tap again to refund";return}
  t.disabled=true;try{await api("decide",{ref:accept||reject,accept:!!accept});say(accept?"Order accepted":"Refund started")}catch(x){say(x.message)}await load()});
let found="";
$("#chk").onsubmit=async e=>{e.preventDefault();found=e.target.code.value;try{const o=await api("code",{code:found});$("#hit").innerHTML=`<p><b>${esc(o.name)}</b> ${esc(o.phone)} (${esc(o.method)})<br>${o.lines.map(l=>esc(l.name)+" × "+l.qty).join(", ")}${o.address?"<br>"+esc(o.address):""}</p>`+(o.collected?"<p><b>Already collected.</b></p>":`<button id="give">Hand over</button>`)}catch(x){$("#hit").textContent=x.message}};
document.addEventListener("click",async e=>{if(e.target.id!=="give")return;e.target.disabled=true;try{await api("code",{code:found,confirm:true});$("#hit").textContent="Handed over. That code is now used.";await load()}catch(x){$("#hit").textContent=x.message}});
document.addEventListener("click",async e=>{const s=e.target.dataset.stage;if(!s)return;const[stage,ref]=s.split(":");try{await api("stage",{stage,ref});await load()}catch(x){say(x.message)}});
