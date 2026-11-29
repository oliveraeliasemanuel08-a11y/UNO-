/* UNO LIFE — interfaz e integración local. No accede a Firebase ni modifica monedas antiguas. */
(function(){
"use strict";
if(window.__UNO_LIFE_UI__)return;window.__UNO_LIFE_UI__=true;
const $=s=>document.querySelector(s), esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const WORLD=window.UNO_LIFE_WORLD;
if(!window.UNOClubEconomy||!WORLD){console.error("UNO LIFE: faltan los módulos de economía.");return;}
function findPlayerId(){
  try{for(const k of Object.keys(localStorage)){if(k.startsWith("firebase:authUser:")){const v=JSON.parse(localStorage.getItem(k)||"{}");if(v.uid)return "firebase-"+v.uid;}}}catch(e){}
  let id=localStorage.getItem("uno_life_local_player_id");
  if(!id){id="local-"+(crypto.randomUUID?crypto.randomUUID():Date.now()+"-"+Math.random().toString(36).slice(2));localStorage.setItem("uno_life_local_player_id",id);}
  return id;
}
const playerId=findPlayerId(), economy=UNOClubEconomy.create({playerId});
const worldKey="uno_life_world_v1:"+encodeURIComponent(playerId);
const money=n=>"UNO$ "+(Math.max(0,Number(n)||0)/100).toLocaleString("es-AR",{minimumFractionDigits:2,maximumFractionDigits:2});
const cashBalance=()=>economy.getBalance();
const readWorld=()=>{try{return JSON.parse(localStorage.getItem(worldKey)||"{}")}catch(e){return {}}};
const saveWorld=x=>localStorage.setItem(worldKey,JSON.stringify(x));
let worldState=readWorld(),activeTab="home",policeCase=null,selectedPay=localStorage.getItem("uno_life_payment_method")||"cash",policeTimer=null;
function resolvePaymentMethod(){if(selectedPay==="card"){const card=economy.snapshot().cards.find(x=>x.status==="active");if(!card)throw Error("Necesitás una tarjeta activa para elegir ese medio.");return "bank";}return selectedPay==="bank"?"bank":"cash";}
function showPaymentMenu(amountCents,description,idempotencyKey,onPaid){
 const old=$("#unoLifePaymentMenu");old?.remove();const activeCards=economy.snapshot().cards.filter(c=>c.status==="active");
 const wrap=document.createElement("div");wrap.id="unoLifePaymentMenu";wrap.className="fixed inset-0 z-[10020] grid place-items-center bg-black/80 p-3 backdrop-blur-md";
 wrap.innerHTML='<section class="w-full max-w-md overflow-hidden rounded-3xl border border-emerald-300/20 bg-[#07130f] shadow-2xl"><header class="border-b border-white/10 p-4"><div class="text-[9px] font-black tracking-[.24em] text-emerald-300">UNO LIFE · CHECKOUT</div><h3 class="mt-1 text-xl font-black">Elegí cómo pagar</h3><p class="mt-1 text-xs text-zinc-400">'+esc(description)+'</p><div class="mt-3 text-2xl font-black text-emerald-200">'+money(amountCents)+'</div></header><div class="grid gap-2 p-4"><button data-pay-method="cash" class="rounded-xl border border-emerald-300/20 bg-emerald-950/40 p-3 text-left"><b>💵 Efectivo</b><small class="mt-1 block text-zinc-400">Dinero físico · '+money(economy.getBalance().cashCents)+'</small></button><button data-pay-method="bank" class="rounded-xl border border-sky-300/20 bg-sky-950/40 p-3 text-left"><b>🏦 Transferencia bancaria</b><small class="mt-1 block text-zinc-400">Cuenta bancaria · '+money(economy.getBalance().bankCents)+'</small></button><button data-pay-method="card" class="rounded-xl border border-violet-300/20 bg-violet-950/40 p-3 text-left" '+(activeCards.length?'':'disabled')+'><b>💳 Tarjeta</b><small class="mt-1 block text-zinc-400">'+(activeCards.length?activeCards.length+' tarjeta(s) disponible(s)':'No tenés tarjetas activas')+'</small></button><div id="ulPaymentCardPicker" class="hidden"><label class="text-xs text-zinc-300">Seleccioná una tarjeta<select id="ulPaymentCard" class="mt-1 w-full rounded-xl border border-white/10 bg-black/50 p-3">'+activeCards.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+' · '+esc(c.kind.toUpperCase())+'</option>').join('')+'</select></label><button data-pay-confirm-card class="mt-2 w-full rounded-xl bg-violet-300 p-3 text-xs font-black text-violet-950">Confirmar tarjeta</button></div><button data-pay-cancel class="rounded-xl border border-white/10 p-3 text-xs font-bold text-zinc-300">Cancelar</button></div></section>';
 document.body.appendChild(wrap);const close=()=>wrap.remove();wrap.querySelector('[data-pay-cancel]').onclick=close;
 const finish=(method,cardId)=>{try{if(method==="card"){const card=activeCards.find(c=>c.id===cardId);if(!card)throw Error("Tarjeta no válida.");economy.payWithCard(card.id,amountCents,idempotencyKey,description);selectedPay="card";}else{economy.spend(amountCents,{method,idempotencyKey,destination:"uno_life_store",description});selectedPay=method;}localStorage.setItem("uno_life_payment_method",selectedPay);close();onPaid?.(method);updateStoreWidget();}catch(e){failToast(e);}};
 wrap.querySelectorAll('[data-pay-method]').forEach(btn=>btn.onclick=()=>{if(btn.dataset.payMethod==="card"){wrap.querySelector('#ulPaymentCardPicker').classList.remove('hidden');return;}finish(btn.dataset.payMethod);});
 wrap.querySelector('[data-pay-confirm-card]').onclick=()=>finish('card',wrap.querySelector('#ulPaymentCard').value);
}
function payLifePurchase(amountCents,description,idempotencyKey,onPaid){showPaymentMenu(amountCents,description,idempotencyKey,onPaid);return true;}
const cards=[
{id:"debit-basic",name:"Débito Básica",kind:"debit",tier:"basic",price:100,cashbackBps:0,requiredScore:0,description:"Paga directamente con tu saldo bancario."},
{id:"debit-plus",name:"Débito Plus",kind:"debit",tier:"plus",price:350,cashbackBps:100,requiredScore:0,description:"Débito con 1% de reintegro."},
{id:"credit-classic",name:"Crédito Clásica",kind:"credit",tier:"classic",price:500,cashbackBps:50,requiredScore:550,incomeMultiplier:1,description:"Límite de 1× tus ingresos mensuales."},
{id:"credit-gold",name:"Crédito Oro",kind:"credit",tier:"gold",price:1200,cashbackBps:100,requiredScore:650,incomeMultiplier:2,description:"Límite de 2× tus ingresos mensuales."},
{id:"credit-platinum",name:"Crédito Platino",kind:"credit",tier:"platinum",price:2500,cashbackBps:200,requiredScore:720,incomeMultiplier:3,description:"Límite 3× y seguro ficticio de compras."},
{id:"credit-black",name:"Crédito Black",kind:"credit",tier:"black",price:6000,cashbackBps:300,requiredScore:800,incomeMultiplier:5,description:"Límite 5× y beneficios exclusivos."}
];
const legalJobs=WORLD.legalJobs, underJobs=WORLD.undergroundJobs;
function ensureState(){worldState=readWorld();worldState.job=worldState.job||null;worldState.ownedStore=worldState.ownedStore||null;worldState.lastOfferCheck=worldState.lastOfferCheck||0;worldState.offer=worldState.offer||null;worldState.interviewLog=worldState.interviewLog||[];worldState.policeDismissed=worldState.policeDismissed||[];policeCase=worldState.policeCase||policeCase;saveWorld(worldState);}
function toast(msg){if(typeof window.showToast==="function")window.showToast(msg,"success");else console.info("UNO LIFE:",msg);}
function failToast(e){toast(e?.message||"No se pudo completar la operación.");}
function getBankName(id){return economy.getBanks().commercial.find(b=>b.id===id)?.name||"Sin banco";}
function updateStoreWidget(){
 const modal=$("#storeModal");if(!modal||modal.classList.contains("hidden"))return;
 const header=modal.querySelector(".max-w-4xl > .sticky");if(!header)return;
 let widget=$("#unoLifeStoreStrip");
 if(!widget){widget=document.createElement("div");widget.id="unoLifeStoreStrip";widget.className="mx-3 mt-3 rounded-2xl border border-emerald-300/25 bg-gradient-to-r from-emerald-950/90 to-slate-950 p-3";header.insertAdjacentElement("afterend",widget);}
 const b=cashBalance();
 widget.innerHTML='<div class="flex flex-wrap items-center justify-between gap-3"><div><div class="text-[10px] font-black tracking-widest text-emerald-200">UNO LIFE · BILLETERA</div><div class="mt-1 flex flex-wrap gap-2 text-xs"><span class="rounded-lg bg-black/30 px-2 py-1">💵 Efectivo: <b>'+money(b.cashCents)+'</b></span><span class="rounded-lg bg-black/30 px-2 py-1">🏦 Banco: <b>'+money(b.bankCents)+'</b></span><span class="rounded-lg bg-black/30 px-2 py-1">💳 Tarjetas: <b>'+economy.snapshot().cards.length+'/5</b></span></div></div><div class="flex flex-wrap gap-2"><button data-ul-action="open" class="rounded-xl bg-emerald-300 px-3 py-2 text-xs font-black text-emerald-950">🏦 UNO Banco</button><button data-ul-action="cards" class="rounded-xl border border-cyan-300/40 bg-cyan-950/70 px-3 py-2 text-xs font-black text-cyan-100">💳 Tarjetas</button></div></div><div class="mt-2 flex flex-wrap items-center gap-2 text-[11px]"><span class="text-zinc-400">Cobros de negocios UNO LIFE:</span><button data-ul-pay="cash" class="rounded-lg px-2 py-1 '+(selectedPay==="cash"?"bg-emerald-300 text-emerald-950":"bg-white/10 text-white")+'">💵 Efectivo</button><button data-ul-pay="bank" class="rounded-lg px-2 py-1 '+(selectedPay==="bank"?"bg-emerald-300 text-emerald-950":"bg-white/10 text-white")+'">🏦 Banco</button><button data-ul-pay="card" class="rounded-lg px-2 py-1 '+(selectedPay==="card"?"bg-emerald-300 text-emerald-950":"bg-white/10 text-white")+'" '+(economy.snapshot().cards.some(c=>c.status==="active")?"":"disabled")+'>💳 Tarjeta</button><span class="text-zinc-500">Las compras se pagan con efectivo, transferencia o tarjeta.</span></div>';
}
function panelShell(){
 if($("#unoLifeModal"))return;
 const root=document.createElement("div");root.id="unoLifeModal";root.className="hidden fixed inset-0 z-[9998] bg-black/85 backdrop-blur-md p-2 sm:p-5";
 root.innerHTML='<div class="mx-auto flex h-full max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-emerald-300/20 bg-[#07130f] shadow-2xl"><header class="flex items-center justify-between gap-3 border-b border-white/10 bg-zinc-950 p-4"><div><div class="text-[10px] font-black tracking-[.25em] text-emerald-300">UNO! CLUB · ECONOMÍA VIVA</div><h2 class="text-2xl font-black text-white">🏦 UNO LIFE</h2><p class="text-xs text-zinc-400">Tu dinero, tu banco y tus negocios. Todo local en este dispositivo.</p></div><button data-ul-action="close" class="rounded-xl bg-white/10 px-4 py-2 font-bold">✕</button></header><nav id="unoLifeTabs" class="flex gap-1 overflow-x-auto border-b border-white/10 bg-zinc-950 p-2"></nav><main id="unoLifeContent" class="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5"></main></div>';
 document.body.appendChild(root);
}
const tabs=[["home","Inicio"],["cards","Tarjetas"],["jobs","Trabajos"],["business","Empresas"],["chat","Mensajes"]];
function renderTabs(){const el=$("#unoLifeTabs");el.innerHTML=tabs.map(([id,name])=>'<button data-ul-tab="'+id+'" class="shrink-0 rounded-xl px-3 py-2 text-xs font-black '+(activeTab===id?"bg-emerald-300 text-emerald-950":"bg-white/5 text-zinc-300")+'">'+name+'</button>').join("");}
function renderHome(){
 const b=economy.getBalance(),a=economy.snapshot(),banks=economy.getBanks().commercial;
 return '<div class="grid gap-3 sm:grid-cols-3"><section class="relative overflow-hidden rounded-2xl border border-emerald-300/20 bg-emerald-950/40 p-4"><svg class="absolute right-3 top-3 h-20 w-36 opacity-90" viewBox="0 0 360 190" role="img" aria-label="Billete UNO de diseño vectorial"><defs><linearGradient id="unoNoteBg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#0f766e"/><stop offset=".48" stop-color="#064e3b"/><stop offset="1" stop-color="#022c22"/></linearGradient><linearGradient id="unoNoteGold"><stop stop-color="#fef3c7"/><stop offset=".5" stop-color="#fbbf24"/><stop offset="1" stop-color="#a16207"/></linearGradient><pattern id="unoNoteLines" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M0 0L9 9M9 0L0 9" stroke="#a7f3d0" stroke-opacity=".13" stroke-width=".7"/></pattern></defs><rect x="3" y="3" width="354" height="184" rx="18" fill="url(#unoNoteBg)" stroke="url(#unoNoteGold)" stroke-width="5"/><rect x="13" y="13" width="334" height="164" rx="12" fill="url(#unoNoteLines)" stroke="#a7f3d0" stroke-opacity=".5" stroke-width="1.5"/><path d="M28 28h34v8H36v20h-8zM332 28h-34v8h26v20h8zM28 162h34v-8H36v-20h-8zM332 162h-34v-8h26v-20h8z" fill="url(#unoNoteGold)"/><circle cx="180" cy="95" r="62" fill="#022c22" fill-opacity=".6" stroke="url(#unoNoteGold)" stroke-width="2.5"/><circle cx="180" cy="95" r="53" fill="none" stroke="#a7f3d0" stroke-opacity=".7" stroke-dasharray="2 4"/><path d="M180 49c-23 0-40 18-40 42 0 27 17 50 40 50s40-23 40-50c0-24-17-42-40-42z" fill="none" stroke="url(#unoNoteGold)" stroke-width="2"/><text x="180" y="106" fill="#fef3c7" font-size="36" font-weight="900" text-anchor="middle" font-family="Arial">UNO</text><text x="30" y="53" fill="#d1fae5" font-size="10" font-weight="700" letter-spacing="2">UNO! CLUB</text><text x="30" y="145" fill="#fef3c7" font-size="12" font-weight="900">UNO$</text><text x="330" y="145" fill="#fef3c7" font-size="10" text-anchor="end">SERIE 0300</text><path d="M27 90q18-25 36 0t36 0M261 90q18-25 36 0t36 0" fill="none" stroke="#6ee7b7" stroke-opacity=".55" stroke-width="2"/></svg><div class="relative z-10 text-xs text-emerald-200">💵 Efectivo · billete físico UNO</div><div class="relative z-10 mt-2 text-2xl font-black">'+money(b.cashCents)+'</div><p class="mt-1 text-[10px] text-zinc-400">Dinero que llevás encima.</p></section><section class="rounded-2xl border border-sky-300/20 bg-sky-950/40 p-4"><div class="text-xs text-sky-200">🏦 Cuenta bancaria</div><div class="mt-2 text-2xl font-black">'+money(b.bankCents)+'</div><p class="mt-1 text-[10px] text-zinc-400">'+(b.selectedBankId?esc(getBankName(b.selectedBankId)):"Todavía no tenés banco")+'</p></section><section class="rounded-2xl border border-violet-300/20 bg-violet-950/40 p-4"><div class="text-xs text-violet-200">💳 Tarjetas</div><div class="mt-2 text-2xl font-black">'+a.cards.length+' / 5</div><p class="mt-1 text-[10px] text-zinc-400">Puntaje crediticio: '+a.creditScore+'/850</p></section></div>'+
 '<section class="mt-4 rounded-2xl border border-white/10 bg-white/[.03] p-4"><h3 class="font-black">Tu cuenta bancaria</h3><p class="mt-1 text-xs text-zinc-400">Elegí uno de los seis bancos. Al migrar a otro, perdés el saldo del banco anterior y el dinero cargado en sus tarjetas; el efectivo se conserva.</p><div class="mt-3 grid gap-2 sm:grid-cols-2">'+banks.map(x=>'<article class="rounded-xl border border-white/10 bg-black/20 p-3"><div class="flex items-center justify-between gap-2"><b>'+esc(x.name)+'</b><span class="text-[10px] text-emerald-200">'+esc(x.tier)+'</span></div><p class="mt-1 text-[11px] text-zinc-400">'+esc(x.description)+'</p><p class="mt-1 text-[10px] text-zinc-500">Mantenimiento: '+money(x.monthlyFeeCents)+'/mes · Ahorro '+(x.savingsRateBps/100)+'%</p><button data-ul-bank="'+x.id+'" class="mt-2 w-full rounded-lg bg-emerald-300 px-3 py-2 text-xs font-black text-emerald-950">'+(b.selectedBankId===x.id?"Banco actual":b.selectedBankId?"Cambiar y perder saldo":"Abrir cuenta")+'</button></article>').join("")+'</div></section>'+
 '<section class="mt-4 grid gap-3 sm:grid-cols-2"><div class="rounded-2xl border border-white/10 p-4"><h3 class="font-black">Mover dinero</h3><p class="mt-1 text-xs text-zinc-400">Depositá efectivo o retiralo de tu cuenta.</p><div class="mt-3 flex gap-2"><input id="ulAmount" type="number" min="0.01" step="0.01" placeholder="Importe UNO$" class="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm"><button data-ul-action="deposit" class="rounded-lg bg-emerald-300 px-3 py-2 text-xs font-black text-emerald-950">Depositar</button><button data-ul-action="withdraw" class="rounded-lg bg-sky-300 px-3 py-2 text-xs font-black text-sky-950">Retirar</button></div></div><div class="rounded-2xl border border-white/10 p-4"><h3 class="font-black">Ingresos del mes</h3><div class="mt-2 text-2xl font-black">'+money(a.monthlyIncomeCents||0)+'</div><p class="mt-1 text-xs text-zinc-400">Los ingresos legales registrados habilitan límites de crédito.</p><button data-ul-tab="jobs" class="mt-3 rounded-lg bg-white/10 px-3 py-2 text-xs font-bold">Buscar trabajo →</button></div></section>'+
 '<section class="mt-4 rounded-2xl border border-white/10 p-4"><h3 class="font-black">Últimos movimientos</h3><div class="mt-2 space-y-2">'+economy.ledger({limit:6}).map(x=>'<div class="flex items-center justify-between gap-3 border-b border-white/5 py-2 text-xs"><div><b>'+esc(x.description)+'</b><div class="text-[10px] text-zinc-500">'+new Date(x.createdAt).toLocaleString("es-AR")+'</div></div><b class="'+(x.amountCents>=0?"text-emerald-300":"text-rose-300")+'">'+(x.amountCents>=0?"+":"")+money(Math.abs(x.amountCents))+'</b></div>').join("")||'<p class="text-xs text-zinc-500">Todavía no hay movimientos.</p>'+'</div></section>';
}
function renderCards(){
 const a=economy.snapshot();
 return '<div class="rounded-2xl border border-cyan-300/20 bg-cyan-950/30 p-4"><div class="flex flex-wrap items-center justify-between gap-2"><div><h3 class="font-black">Centro de tarjetas</h3><p class="text-xs text-zinc-400">Solicitá tarjetas pagando en efectivo, transferencia o con otra tarjeta. Requiere cuenta bancaria y máximo cinco tarjetas.</p></div><div class="font-black text-emerald-200">💵 Efectivo y banco</div></div><div class="mt-3 grid gap-2 sm:grid-cols-2">'+cards.map(c=>'<article class="rounded-xl border border-white/10 bg-black/30 p-3"><div class="flex items-center justify-between"><b>'+esc(c.name)+'</b><span class="text-[10px] text-emerald-200">$ '+c.price.toLocaleString("es-AR")+'</span></div><p class="mt-1 text-xs text-zinc-400">'+esc(c.description)+'</p><p class="mt-1 text-[10px] text-zinc-500">'+(c.kind==="credit"?"Puntaje mínimo "+c.requiredScore+" · Límite "+c.incomeMultiplier+"× ingreso mensual":"Débito · solo saldo disponible")+' · Reintegro '+(c.cashbackBps/100)+'%</p><button data-ul-buy-card="'+c.id+'" class="mt-2 w-full rounded-lg bg-cyan-300 px-3 py-2 text-xs font-black text-cyan-950">Solicitar · $ '+c.price.toLocaleString("es-AR")+'</button></article>').join("")+'</div></div><div class="mt-4 space-y-2">'+(a.cards.map(c=>'<article class="rounded-2xl border border-white/10 bg-gradient-to-r from-zinc-900 to-slate-900 p-4"><div class="flex items-center justify-between gap-2"><div><div class="text-[10px] uppercase tracking-widest text-zinc-400">'+(c.kind==="credit"?"Crédito":"Débito")+' · '+esc(c.tier)+'</div><b class="text-lg">'+esc(c.name)+'</b></div><span class="rounded-full bg-white/10 px-3 py-1 text-[10px]">'+esc(c.status)+'</span></div><div class="mt-3 grid grid-cols-2 gap-2 text-xs"><div>Deuda: <b>'+money(c.balanceCents)+'</b></div><div>Límite: <b>'+money(c.limitCents)+'</b></div></div><div class="mt-3 flex flex-wrap gap-2"><button data-ul-card-action="primary" data-card-id="'+c.id+'" class="rounded-lg bg-white/10 px-3 py-2 text-xs">★ Principal</button><button data-ul-card-action="block" data-card-id="'+c.id+'" class="rounded-lg bg-amber-500/20 px-3 py-2 text-xs text-amber-200">'+(c.status==="blocked"?"Desbloquear":"Bloquear")+'</button>'+(c.kind==="credit"&&c.balanceCents>0?'<button data-ul-card-action="pay" data-card-id="'+c.id+'" class="rounded-lg bg-emerald-500/20 px-3 py-2 text-xs text-emerald-200">Pagar resumen</button>':'')+'<button data-ul-card-action="cancel" data-card-id="'+c.id+'" class="rounded-lg bg-rose-500/20 px-3 py-2 text-xs text-rose-200">Cancelar</button></div></article>').join("")||'<p class="rounded-xl border border-dashed border-white/15 p-5 text-center text-sm text-zinc-500">Todavía no tenés tarjetas.</p>')+'</div>';
}
function renderJobs(){
 const current=worldState.job,offer=worldState.offer;
 return '<section class="rounded-2xl border border-emerald-300/20 bg-emerald-950/25 p-4"><div class="flex flex-wrap items-center justify-between gap-2"><h3 class="font-black">💼 Trabajos legales · '+legalJobs.length+'</h3><span class="text-[10px] text-emerald-200">Sueldos por jornada</span></div><p class="mt-1 text-xs text-zinc-400">Volvieron los puestos laborales. Elegí una empresa, postuláte y cobrá tu jornada; cada pago queda registrado.</p><div class="mt-3 grid gap-2 sm:grid-cols-2">'+legalJobs.map(j=>{const comp=WORLD.companies.find(c=>c.size===j.companySize&&c.owner==="npc")||WORLD.companies[0];return '<article class="rounded-xl border border-white/10 bg-black/25 p-3"><b>'+esc(j.name)+'</b><div class="mt-1 text-[11px] text-zinc-400">'+esc(j.sector)+' · '+esc(comp.name)+'</div><div class="mt-1 text-sm font-black text-emerald-200">'+money(j.salaryCents)+'/mes</div><p class="mt-1 text-[10px] text-zinc-500">'+esc(j.description)+'</p><button data-ul-job="'+j.id+'" class="mt-2 w-full rounded-lg bg-emerald-300 px-3 py-2 text-xs font-black text-emerald-950">'+(current?.id===j.id?"Trabajo actual":"Postularme")+'</button></article>'}).join("")+'</div>'+(current?'<div class="mt-3 rounded-xl bg-black/30 p-3 text-xs">Tu empleo: <b>'+esc(current.name)+'</b> · Próximo cobro: '+new Date(current.nextPayAt||0).toLocaleString("es-AR")+'<button data-ul-action="salary" class="mt-2 block w-full rounded-lg bg-emerald-300 px-3 py-2 font-black text-emerald-950">💵 Cobrar jornada</button></div>':'')+'</section>'+
 '<section class="mt-4 rounded-2xl border border-rose-300/20 bg-rose-950/20 p-4"><div class="flex items-center justify-between"><h3 class="font-black">🌒 Trabajos clandestinos · '+underJobs.length+'</h3><span class="text-[10px] text-rose-200">Contactos NPC</span></div><p class="mt-1 text-xs text-zinc-400">Los contactos te escriben directamente. Son encargos narrativos ficticios con pago y riesgo definidos antes de aceptar.</p><div class="mt-3 grid gap-2 sm:grid-cols-2">'+underJobs.map(j=>'<article class="rounded-xl border border-rose-300/15 bg-black/25 p-3"><div class="flex items-center justify-between gap-2"><b>'+esc(j.name)+'</b><span class="text-[10px] text-rose-200">'+esc(j.rarity)+'</span></div><p class="mt-1 text-xs text-zinc-400">'+esc(j.description)+'</p><div class="mt-2 text-xs">Pago: <b class="text-emerald-200">'+money(j.payoutCents)+'</b> · Riesgo: '+j.risk+'%</div><button data-ul-under-job="'+j.id+'" class="mt-2 w-full rounded-lg bg-rose-400/20 px-3 py-2 text-xs font-black text-rose-100">Pedir detalles al contacto</button></article>').join("")+'</div>'+(offer?'<article class="mt-3 rounded-xl border border-rose-300/30 bg-black/40 p-3"><div class="text-[10px] text-rose-200">MENSAJE DE '+esc(offer.contact||"CONTACTO").toUpperCase()+'</div><b>'+esc(offer.name)+'</b><p class="mt-1 text-xs text-zinc-300">'+esc(offer.description)+'</p><div class="mt-1 text-xs">Pago: <b>'+money(offer.payoutCents)+'</b> · Riesgo: '+offer.risk+'%</div><button data-ul-action="accept-under" class="mt-2 w-full rounded-lg bg-rose-400 px-3 py-2 text-xs font-black text-rose-950">Aceptar encargo</button></article>':'<p class="mt-3 text-xs text-zinc-500">Esperando el próximo mensaje de un contacto.</p>')+'</section>';
}
function renderBusiness(){
 const owned=worldState.ownedStore,companies=WORLD.companies,investments=worldState.companyInvestments||{};
 return '<section class="rounded-2xl border border-amber-300/20 bg-amber-950/20 p-4"><h3 class="font-black">Directorio de '+companies.length+' empresas · Bolsa UNO LIFE</h3><p class="mt-1 text-xs text-zinc-400">Invertí en empresas de distintas calidades. Las premium son más estables; las emergentes tienen más riesgo y potencial de crecimiento.</p><div class="mt-3 grid gap-2 sm:grid-cols-2">'+companies.map(c=>{const q=c.quality||"estándar",holding=investments[c.id]||{shares:0,costCents:0},unit=Math.max(10000,Math.floor(c.valuationCents/10000));return '<article class="rounded-xl border border-white/10 bg-black/25 p-3"><div class="flex items-center justify-between gap-2"><b>'+esc(c.name)+'</b><span class="text-[10px] text-amber-200">'+esc(c.size)+'</span></div><div class="mt-1 text-[11px] text-zinc-400">'+esc(c.sector)+' · '+esc(c.region)+'</div><div class="mt-2 flex flex-wrap gap-2 text-[10px]"><span class="rounded-md bg-white/10 px-2 py-1">'+esc(q.toUpperCase())+'</span><span class="rounded-md bg-rose-950/40 px-2 py-1 text-rose-200">Riesgo '+c.risk+'%</span><span class="rounded-md bg-emerald-950/40 px-2 py-1 text-emerald-200">Crecimiento '+(c.growthBps/100)+'%</span></div><div class="mt-1 text-xs">Valuación: <b>'+money(c.valuationCents)+'</b></div><div class="text-[10px] text-zinc-500">Salario de referencia: '+money(c.monthlySalaryCents)+'/mes</div><div class="mt-2 rounded-lg bg-black/30 p-2 text-[10px] text-zinc-300">Tu participación: <b>'+Number(holding.shares||0)+' acciones</b> · Precio/acción: '+money(unit)+'</div><div class="mt-2 flex gap-2"><input id="ulInvestAmount-'+c.id+'" type="number" min="1" max="100" value="1" class="w-20 rounded-lg border border-white/10 bg-black/50 px-2 py-2 text-xs"><button data-ul-invest-company="'+c.id+'" class="flex-1 rounded-lg bg-amber-300 px-3 py-2 text-xs font-black text-amber-950">Invertir</button></div></article>'}).join('')+'</div></section>' +
 '<section class="mt-4 rounded-2xl border border-emerald-300/20 bg-emerald-950/20 p-4"><h3 class="font-black">Abrir tu propio comercio local</h3><p class="mt-1 text-xs text-zinc-400">Tu tienda se guarda solamente en este dispositivo. Clientes IA compran mientras estás fuera, hasta un máximo de ocho horas por período.</p>'+(owned?'<div class="mt-3 rounded-xl bg-black/30 p-3"><b>'+esc(owned.name)+'</b><div class="mt-1 text-xs text-zinc-400">'+esc(owned.product)+' · '+(owned.businessType==="turbio"?"Negocio turbio":"Negocio legal")+' · Precio '+money(owned.priceCents)+' · Clientes/hora '+owned.customersPerHour+'</div><div class="mt-1 text-xs">Ventas acumuladas: '+(owned.sales||0)+' · Ingresos: '+money(owned.revenueCents||0)+'</div><button data-ul-action="collect-store" class="mt-2 rounded-lg bg-emerald-300 px-3 py-2 text-xs font-black text-emerald-950">Procesar clientes pendientes</button><button data-ul-action="regularize" class="mt-2 ml-2 rounded-lg bg-amber-400/20 px-3 py-2 text-xs font-black text-amber-100">Operación turbia ficticia</button></div>':'<div class="mt-3 grid gap-2 sm:grid-cols-2"><input id="ulStoreName" placeholder="Nombre de tu comercio" class="rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm"><input id="ulStoreProduct" placeholder="Producto o servicio" class="rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm"><input id="ulStorePrice" type="number" min="1" value="150" class="rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm"><select id="ulBusinessType" class="rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm"><option value="legal">Comercio legal</option><option value="turbio">Comercio turbio ficticio</option></select><button data-ul-action="create-store" class="rounded-lg bg-emerald-300 px-3 py-2 text-xs font-black text-emerald-950 sm:col-span-2">Fundar comercio · UNO$ 500</button></div>')+'</section>';
}
function renderChat(){
 const lines=worldState.interviewLog||[],investigating=policeCase?.phase==="investigating";
 const police=policeCase?(investigating?'<div class="mt-3 rounded-xl border border-amber-300/30 bg-amber-950/20 p-3"><div class="text-[10px] font-black tracking-widest text-amber-200">UNIDAD DE INVESTIGACIÓN ECONÓMICA</div><b class="mt-1 block">Investigación preliminar en curso</b><p class="mt-2 text-xs text-zinc-300">La policía está revisando primero los movimientos bancarios, recibos de sueldo y registros de empresas. Todavía no se inició la entrevista al sospechoso.</p><div class="mt-3 h-2 overflow-hidden rounded-full bg-black/40"><div class="h-full w-2/3 animate-pulse rounded-full bg-amber-300"></div></div></div>':'<div class="mt-3 rounded-xl border border-amber-300/30 bg-amber-950/20 p-3"><div class="text-[10px] font-black tracking-widest text-amber-200">ENTREVISTA · AGENTE VALERIA</div><b class="mt-1 block">Expediente abierto: '+money(policeCase.amountCents)+'</b><p class="mt-2 text-xs text-zinc-300">La revisión documental ya terminó. Ahora podés explicar el origen del movimiento.</p><div class="mt-3 flex flex-wrap gap-2"><button data-ul-police="job" class="rounded-lg bg-white/10 px-3 py-2 text-xs">Es mi salario</button><button data-ul-police="business" class="rounded-lg bg-white/10 px-3 py-2 text-xs">Proviene de mi negocio</button><button data-ul-police="contract" class="rounded-lg bg-white/10 px-3 py-2 text-xs">Es un contrato/venta</button><button data-ul-police="unknown" class="rounded-lg bg-rose-500/20 px-3 py-2 text-xs">No puedo justificarlo</button></div></div>'):'<p class="mt-3 rounded-xl bg-black/30 p-3 text-xs text-zinc-500">No tenés expedientes pendientes. Podés conversar con el encargado o con tus contactos del mundo UNO LIFE.</p>';
 return '<section class="rounded-2xl border border-white/10 bg-zinc-950 p-4"><h3 class="font-black">💬 Mensajes y conversaciones</h3><p class="mt-1 text-xs text-zinc-400">Hablá con el encargado, los contactos clandestinos y la unidad policial. Los personajes pueden escribirte primero.</p>'+police+'<div class="mt-3 space-y-2">'+lines.slice(-24).map(x=>'<div class="rounded-lg bg-white/5 p-3 text-xs"><b>'+esc(x.from)+':</b><p class="mt-1 text-zinc-300">'+esc(x.text)+'</p></div>').join("")+'</div><div class="mt-4 rounded-xl border border-sky-300/20 bg-sky-950/20 p-3"><label class="text-xs font-bold text-sky-100" for="ulChatRole">Conversar con</label><div class="mt-2 grid gap-2 sm:grid-cols-[180px_1fr]"><select id="ulChatRole" class="rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-sm"><option value="supervisor">👔 Encargado</option><option value="contact">🌒 Contacto clandestino</option><option value="officer" '+(policeCase?.phase==="interview"?"":"disabled")+'>👮 Agente Valeria</option></select><input id="ulChatMessage" maxlength="300" placeholder="Escribí tu mensaje..." class="min-w-0 rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-sm"></div><button data-ul-chat-send class="mt-2 w-full rounded-lg bg-sky-300 px-3 py-2 text-xs font-black text-sky-950">Enviar mensaje</button></div></section>';
}
function render(){
 ensureState();renderTabs();const content=$("#unoLifeContent");if(!content)return;
 content.innerHTML=activeTab==="home"?renderHome():activeTab==="cards"?renderCards():activeTab==="jobs"?renderJobs():activeTab==="business"?renderBusiness():renderChat();
}
function open(tab){panelShell();activeTab=tab||"home";$("#unoLifeModal").classList.remove("hidden");render();processOfflineStore();if(activeTab==="jobs"&&!worldState.offer&&Date.now()-(worldState.lastOfferCheck||0)>15*60*1000){try{checkOffer()}catch(e){}}if(activeTab==="chat"&&policeCase?.phase==="investigating"&&!policeTimer)policeTimer=setTimeout(finishPoliceInvestigation,4500);}
function close(){$("#unoLifeModal")?.classList.add("hidden");updateStoreWidget();}
function parseAmount(){const n=Number($("#ulAmount")?.value);if(!Number.isFinite(n)||n<=0)throw Error("Ingresá un importe válido.");return Math.round(n*100);}
function finishPoliceInvestigation(){
 if(!policeCase||policeCase.phase!=="investigating")return;
 policeCase.phase="interview";policeCase.investigatedAt=Date.now();worldState.policeCase=policeCase;
 worldState.interviewLog.push({from:"Agente Valeria",text:"La revisión preliminar terminó. Analizamos los movimientos, los recibos laborales y los registros comerciales antes de contactarte. Ahora sí necesitamos hacerte unas preguntas sobre el movimiento de "+money(policeCase.amountCents)+"."});
 saveWorld(worldState);if(activeTab==="chat")render();
}
function checkPolice(amount,method,source){
 if(method!=="bank"||amount<2000000)return;
 if(policeCase&&policeCase.phase==="investigating")return;
 const ledger=economy.ledger({limit:80})||[],related=ledger.filter(x=>x.type==="legal_salary"||x.type==="store_sale"||x.type==="salary"||x.type==="underground_job").slice(-12);
 policeCase={amountCents:amount,source,createdAt:Date.now(),phase:"investigating",investigation:{checkedAt:Date.now(),bankMovements:ledger.length,employmentRecord:!!worldState.job,companyRecord:!!worldState.ownedStore,relatedEntries:related.length}};
 worldState.policeCase=policeCase;worldState.interviewLog.push({from:"Unidad de Investigación",text:"Se abrió una investigación preliminar por un movimiento bancario de "+money(amount)+". Antes de hablar con el titular, estamos contrastando movimientos, historial laboral y actividad comercial."});
 saveWorld(worldState);activeTab="chat";open("chat");if(policeTimer)clearTimeout(policeTimer);policeTimer=setTimeout(finishPoliceInvestigation,4500);
}
function hire(jobId){
 const job=legalJobs.find(x=>x.id===jobId);if(!job)throw Error("Puesto no disponible.");
 const comp=WORLD.companies.find(c=>c.size===job.companySize)||WORLD.companies[0];
 worldState.job={id:job.id,name:job.name,salaryCents:job.salaryCents,company:comp.name,hiredAt:Date.now(),nextPayAt:Date.now()};saveWorld(worldState);toast("Contratación confirmada en "+comp.name+".");render();
}
function paySalary(){
 const job=worldState.job;if(!job)throw Error("Primero conseguí un trabajo.");
 if(Date.now()<(job.nextPayAt||0))throw Error("Tu próxima jornada se habilita mañana.");
 const pay=Math.max(1,Math.floor(job.salaryCents/30));
 const method=resolvePaymentMethod();
 const r=economy.receiveSalary(pay,{method,idempotencyKey:"salary:"+playerId+":"+job.id+":"+new Date().toISOString().slice(0,10),description:"Jornada laboral · "+job.name,source:"legal_salary",metadata:{company:job.company,jobId:job.id}});
 if(method==="bank")checkPolice(pay,method,"salary");
 job.nextPayAt=Date.now()+86400000;saveWorld(worldState);toast("Cobraste "+money(pay)+" por tu jornada.");render();
}
function checkOffer(){
 const now=Date.now(),last=worldState.lastOfferCheck||0;
 if(now-last<15*60*1000&&!worldState.offer)throw Error("Todavía no hay novedades. Volvé a revisar más tarde.");
 worldState.lastOfferCheck=now;
 if(!worldState.offer){
  let seed=(now+playerId.length*7919)%1000;
  if(true){const job=underJobs[Math.floor(seed/9)%underJobs.length],contact=["Sombra","Nico del Puerto","La Operadora","Señor N"][seed%4],place=["Puerto Azul","Distrito Central","Ruta Norte","Mercado Viejo","Costa Brava"][Math.floor(seed/4)%5],variant=["encargo urgente","trabajo reservado","favor especial","operación de alto riesgo"][Math.floor(seed/7)%4];worldState.offer={...job,id:job.id+"-"+seed,name:job.name+" · "+variant,description:job.description+" Zona: "+place+".",offeredAt:now,contact};worldState.interviewLog.push({from:contact,text:"Tengo un "+variant+" en "+place+". Si te interesa, revisá Trabajos en UNO LIFE."});}
 }
 saveWorld(worldState);render();if(worldState.offer)toast("Tenés un mensaje de "+worldState.offer.contact+".");else toast("Ningún contacto escribió esta vez.");
}
function acceptUnder(){
 const offer=worldState.offer;if(!offer)throw Error("No hay un encargo disponible.");
 const successRoll=(Date.now()+playerId.length*13)%100,success=successRoll>=offer.risk;
 if(success){
  const method=resolvePaymentMethod();
 const r=economy.receive(offer.payoutCents,{method,idempotencyKey:"under:"+offer.id+":"+offer.offeredAt,type:"underground_job",source:"fictional_contract",description:"Encargo ficticio: "+offer.name});
  worldState.interviewLog.push({from:offer.contact,text:"Listo. Tu pago de "+money(offer.payoutCents)+" fue enviado."});
  if(method==="bank")checkPolice(offer.payoutCents,method,"underground");
 }else{
  worldState.interviewLog.push({from:offer.contact,text:"El encargo salió mal. Se canceló el pago y tu nivel de riesgo aumentó."});
  worldState.heat=(worldState.heat||0)+offer.risk;
  if((worldState.heat||0)>45){policeCase={amountCents:offer.payoutCents,source:"underground",createdAt:Date.now()};}
 }
 worldState.offer=null;saveWorld(worldState);if(policeCase)open("chat");else render();
}
function createStore(){
 if(worldState.ownedStore)throw Error("Ya tenés un comercio.");
 const name=$("#ulStoreName")?.value.trim()||"";if(name.length<3)throw Error("El nombre necesita al menos tres caracteres.");
 const product=$("#ulStoreProduct")?.value||"Accesorios UNO",price=Math.round(Number($("#ulStorePrice")?.value||150)*100);if(!Number.isSafeInteger(price)||price<100||price>100000000)throw Error("Precio fuera del rango permitido.");
 const businessType=$("#ulBusinessType")?.value==="turbio"?"turbio":"legal";
 payLifePurchase(50000,"Licencia de comercio "+name,"store-found:"+playerId,method=>{worldState.ownedStore={name,product,priceCents:price,businessType,customersPerHour:businessType==="turbio"?4:2,sales:0,revenueCents:0,lastProcessedAt:Date.now(),paymentMethod:method};saveWorld(worldState);toast("¡Tu comercio local ya abrió!");render();});
}
function processOfflineStore(){
 const store=worldState.ownedStore;if(!store)return;
 const now=Date.now(),last=Number(store.lastProcessedAt)||now,elapsed=Math.min(8*60*60*1000,Math.max(0,now-last));
 if(elapsed<60000)return;
 const hours=elapsed/3600000,customers=Math.min(80,Math.floor(hours*store.customersPerHour));
 if(customers<=0)return;
 let total=0,processed=0,completed=0;
 for(let i=0;i<customers;i++){
  const saleIndex=String(last)+":"+i;
  const sale=Math.max(1,Math.floor(store.priceCents*(0.85+(((Math.floor(last/60000)+i+playerId.length)%31)/100))));
  try{const payoutMethod=store.paymentMethod==="card"?"bank":(store.paymentMethod||"cash");if(store.paymentMethod==="card"&&!economy.snapshot().cards.some(c=>c.status==="active"))throw Error("No hay tarjeta activa para cobrar ventas.");const result=economy.receive(sale,{method:payoutMethod,idempotencyKey:"store-sale:"+playerId+":"+store.name+":"+saleIndex,type:"store_sale",source:"npc_customer",description:"Venta a cliente IA · "+store.name,metadata:{store:store.name,customer:"npc"}});completed++;if(!result.duplicate){total+=sale;processed++;}}catch(e){console.warn("UNO LIFE venta pendiente:",e);break;}
 }
 store.sales=(store.sales||0)+processed;store.revenueCents=(store.revenueCents||0)+total;if(completed===customers)store.lastProcessedAt=now;saveWorld(worldState);
 if(["bank","card"].includes(store.paymentMethod||"cash"))checkPolice(total,"bank","npc_store_sales");
}
function regularizeFunds(){
 const b=economy.getBalance();if(!b.selectedBankId)throw Error("Necesitás una cuenta bancaria para esta operación.");
 const amount=Number(prompt("¿Cuánto efectivo querés ingresar en la operación ficticia? Efectivo disponible: "+money(b.cashCents)));
 if(!Number.isFinite(amount)||amount<=0)return;
 const cents=Math.round(amount*100);if(cents>b.cashCents)throw Error("No tenés tanto efectivo.");
 if(cents<10000)throw Error("La operación mínima es UNO$ 100.");
 const fee=Math.floor(cents*.25),net=cents-fee,key="regularize:"+playerId+":"+Date.now();
 const success=((Date.now()+playerId.length*31+(worldState.heat||0))%100)>=30;
 if(!success){
  economy.spend(Math.floor(cents*.5),{method:"cash",idempotencyKey:key+":penalty",destination:"game_regulatory_penalty",description:"Penalidad de operación turbia ficticia"});
  worldState.heat=(worldState.heat||0)+25;worldState.interviewLog.push({from:"Contacto",text:"La operación falló. Perdiste parte del efectivo y aumentó la sospecha."});
  policeCase={amountCents:cents,source:"failed_regularization",createdAt:Date.now()};worldState.policeCase=policeCase;
 }else{
  economy.spend(fee,{method:"cash",idempotencyKey:key+":fee",destination:"game_service_fee",description:"Comisión de operación ficticia"});
  economy.deposit(net,key+":deposit");
  worldState.heat=Math.max(0,(worldState.heat||0)-5);
  worldState.interviewLog.push({from:"Contacto",text:"La operación ficticia se completó con una comisión del 25%. El ingreso bancario puede generar una verificación."});
  checkPolice(net,"bank","fictional_regularization");
 }
 saveWorld(worldState);open(policeCase?"chat":"business");
}
function policeReply(kind,freeText){
 if(!policeCase)return;
 const text=(freeText||"").toLowerCase(),job=worldState.job,store=worldState.ownedStore;
 let reply="",resolved=false;
 if(kind==="job"||/salario|trabajo|empleo|recibo/.test(text)){
  if(job){reply="Revisamos tu puesto en "+job.company+" y las jornadas registradas. La documentación coincide. Caso aclarado.";resolved=true;}
  else reply="No encontramos un empleo activo asociado a tu cuenta. Necesitamos otro comprobante dentro del juego.";
 }else if(kind==="business"||/negocio|tienda|ventas|clientes/.test(text)){
  if(store){reply="Contrastamos las ventas de "+store.name+" con los clientes IA y los registros locales. La actividad coincide.";resolved=true;}
  else reply="No figura ningún comercio tuyo en el registro local. No podemos validar esa explicación.";
 }else if(kind==="contract"||/contrato|venta|inversi/.test(text)){
  reply="El agente solicita el número del contrato o el historial de la operación. La verificación queda pendiente.";
 }else{reply="No pudiste justificar el origen. El caso sigue abierto y tu reputación financiera baja.";worldState.heat=(worldState.heat||0)+15;}
 worldState.interviewLog.push({from:"Vos",text:freeText||({job:"Proviene de mi trabajo.",business:"Proviene de mi negocio.",contract:"Es de un contrato o venta.",unknown:"No puedo justificarlo."}[kind]||"")});
 worldState.interviewLog.push({from:"Agente Valeria",text:reply});
 if(resolved){policeCase=null;worldState.policeCase=null;worldState.heat=Math.max(0,(worldState.heat||0)-10);}
 saveWorld(worldState);render();
}
function doAction(action,el){
 if(action==="close")return close();
 if(action==="open")return open("home");
 if(action==="cards")return open("cards");
 if(action==="deposit"){const n=parseAmount();economy.deposit(n,"deposit:"+playerId+":"+Date.now());toast("Depósito realizado.");render();updateStoreWidget();return;}
 if(action==="withdraw"){const n=parseAmount();economy.withdraw(n,"withdraw:"+playerId+":"+Date.now());toast("Retiro realizado.");render();updateStoreWidget();return;}
 if(action==="salary")return paySalary();
 if(action==="check-offer")return checkOffer();
 if(action==="accept-under")return acceptUnder();
 if(action==="create-store")return createStore();
 if(action==="collect-store"){processOfflineStore();toast("Clientes IA procesados.");render();return;}
 if(action==="regularize")return regularizeFunds();
 if(action==="police-send")return policeReply(null,$("#ulPoliceText")?.value||"");
}
document.addEventListener("click",e=>{
 const tab=e.target.closest("[data-ul-tab]");if(tab){activeTab=tab.dataset.ulTab;render();return;}
 const pay=e.target.closest("[data-ul-pay]");if(pay){selectedPay=pay.dataset.ulPay;localStorage.setItem("uno_life_payment_method",selectedPay);updateStoreWidget();if(!$("#unoLifeModal")?.classList.contains("hidden"))render();return;}
 const bank=e.target.closest("[data-ul-bank]");if(bank){const id=bank.dataset.ulBank,b=economy.getBalance();if(b.selectedBankId){if(!confirm("Al cambiar de banco perderás "+money(b.bankCents)+" de la cuenta y los saldos de tus tarjetas. El efectivo se conserva. ¿Continuar?"))return;economy.switchBank(id,true,"switch:"+playerId+":"+id+":"+Date.now());}else economy.openAccount(id,"open:"+playerId+":"+id);toast("Banco actualizado.");render();updateStoreWidget();return;}
 const buy=e.target.closest("[data-ul-buy-card]");if(buy){const c=cards.find(x=>x.id===buy.dataset.ulBuyCard);if(!c)return;const stamp=Date.now();payLifePurchase(Math.round(c.price*100),"Emisión de "+c.name,"card-payment:"+playerId+":"+c.id+":"+stamp,()=>{economy.issueCard({...c},"issue-card:"+playerId+":"+c.id+":"+stamp);toast(c.name+" emitida.");render();updateStoreWidget();});return;}
 const ca=e.target.closest("[data-ul-card-action]");if(ca){const id=ca.dataset.cardId,act=ca.dataset.ulCardAction;if(act==="primary")economy.setPrimaryCard(id);if(act==="block"){const card=economy.snapshot().cards.find(x=>x.id===id);economy.setCardStatus(id,card.status==="blocked"?"active":"blocked");}if(act==="cancel"){if(!confirm("¿Cancelar esta tarjeta? No se puede reactivar."))return;economy.setCardStatus(id,"cancelled");}if(act==="pay"){const card=economy.snapshot().cards.find(x=>x.id===id),n=Number(prompt("¿Cuánto querés pagar? Deuda: "+money(card.balanceCents)));if(!Number.isFinite(n)||n<=0)return;economy.payCardBill(id,Math.round(n*100),selectedPay,"card-bill:"+playerId+":"+id+":"+Date.now());}render();updateStoreWidget();return;}
 const under=e.target.closest("[data-ul-under-job]");if(under){const job=underJobs.find(x=>x.id===under.dataset.ulUnderJob);if(!job)return;const contact=["Sombra","Nico del Puerto","La Operadora","Señor N"][Math.floor(Math.random()*4)];worldState.offer={...job,id:job.id+"-"+Date.now(),offeredAt:Date.now(),contact};worldState.interviewLog.push({from:contact,text:"Te escribo directamente. Tengo un encargo disponible: "+job.name+". El pago es "+money(job.payoutCents)+" y el riesgo estimado es "+job.risk+"%. Revisá los detalles en Trabajos antes de aceptar."});saveWorld(worldState);toast(contact+" te escribió con un trabajo.");render();return;}
 const chatSend=e.target.closest("[data-ul-chat-send]");if(chatSend){const input=$("#ulChatMessage"),role=$("#ulChatRole")?.value||"supervisor",message=String(input?.value||"").trim();if(!message)return;input.value="";if(role==="officer"){if(policeCase?.phase==="interview")policeReply(null,message);else{worldState.interviewLog.push({from:"Sistema",text:"La unidad todavía está realizando la investigación preliminar."});saveWorld(worldState);render();}return;}worldState.interviewLog.push({from:"Vos",text:message});if(role==="contact"){const contact=worldState.offer?.contact||"Sombra";worldState.interviewLog.push({from:contact,text:worldState.offer?"Te escucho. El encargo disponible es "+worldState.offer.name+". Si querés aceptarlo, volvé a Trabajos y revisá el pago y el riesgo.":"Estoy atento. Si aparece un encargo que encaje con vos, te voy a escribir directamente."});}else worldState.interviewLog.push({from:"Encargado/a",text:worldState.job?"Te puedo ayudar con tu puesto de "+worldState.job.name+". Revisá las jornadas y los pagos disponibles en Trabajos.":"Primero postuláte a uno de los puestos disponibles; después coordinamos tus jornadas y tus pagos."});saveWorld(worldState);render();return;}
 const invest=e.target.closest("[data-ul-invest-company]");if(invest){const company=WORLD.companies.find(c=>c.id===invest.dataset.ulInvestCompany);if(!company)return;const qty=Math.max(1,Math.min(100,Math.floor(Number($("#ulInvestAmount-"+company.id)?.value)||1))),price=Math.max(10000,Math.floor(company.valuationCents/10000)),amount=qty*price;showPaymentMenu(amount,"Inversión en "+company.name,"company-share:"+playerId+":"+company.id+":"+Date.now(),()=>{worldState.companyInvestments=worldState.companyInvestments||{};const holding=worldState.companyInvestments[company.id]||{shares:0,costCents:0};holding.shares+=qty;holding.costCents+=amount;holding.quality=company.quality;holding.risk=company.risk;worldState.companyInvestments[company.id]=holding;saveWorld(worldState);toast("Compraste "+qty+" acciones de "+company.name+".");render();});return;}
 const job=e.target.closest("[data-ul-job]");if(job){hire(job.dataset.ulJob);return;}
 const police=e.target.closest("[data-ul-police]");if(police){policeReply(police.dataset.ulPolice);return;}
 const action=e.target.closest("[data-ul-action]");if(action){try{doAction(action.dataset.ulAction,action)}catch(err){failToast(err);}return;}
});
document.addEventListener("click",e=>{const openBtn=e.target.closest("#unoLifeStoreStrip button");if(openBtn&&openBtn.dataset.ulAction==="open")open("home");});
const modal=$("#storeModal");if(modal){new MutationObserver(()=>{if(!modal.classList.contains("hidden"))updateStoreWidget();}).observe(modal,{attributes:true,attributeFilter:["class"]});}
document.addEventListener("DOMContentLoaded",()=>{panelShell();ensureState();updateStoreWidget();processOfflineStore();});
setInterval(()=>{ensureState();processOfflineStore();if($("#unoLifeModal")&&!$("#unoLifeModal").classList.contains("hidden"))render();updateStoreWidget();},60000);
window.UNO_LIFE={economy,open,close,playerId,refresh:render,processOfflineStore};
})();
