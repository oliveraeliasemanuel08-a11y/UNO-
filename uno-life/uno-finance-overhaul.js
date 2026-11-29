/* UNO! CLUB · Economía unificada en efectivo
 * Se carga desde uno-life-v2.js, incluido por index.html.
 * Las compras conservan Éter y Nébula como monedas especiales; todo lo demás usa efectivo, transferencia o tarjeta.
 */
(function(){
  "use strict";
  const money=n=>"$"+Math.floor(Number(n)||0).toLocaleString("es-AR");
  const toast=(m,t)=>{try{window.showToast?.(m,t||"info")}catch(_){}};
  function apply(){
    // Ajuste moderado y de una sola aplicación por carga: precios de tiendas +15%.
    if(!window.__unoRetailPriceBumpV1){
      window.__unoRetailPriceBumpV1=true;
      const raise=items=>{if(Array.isArray(items))items.forEach(x=>{if(x&&Number.isFinite(Number(x.price)))x.price=Math.round(Number(x.price)*1.15);if(x&&Number.isFinite(Number(x.cost)))x.cost=Math.round(Number(x.cost)*1.15);});else if(items&&typeof items==="object")Object.values(items).forEach(x=>{if(x&&Number.isFinite(Number(x.price)))x.price=Math.round(Number(x.price)*1.15);if(x&&Number.isFinite(Number(x.cost)))x.cost=Math.round(Number(x.cost)*1.15);});};
      try{if(typeof CLUB_STORE_ITEMS!=="undefined")raise(CLUB_STORE_ITEMS);if(typeof UNO_CASH_COSMETICS!=="undefined")raise(UNO_CASH_COSMETICS);if(typeof TCG_COSMETICS!=="undefined")raise(TCG_COSMETICS);if(typeof CAPITAL_BUSINESS_TYPES!=="undefined")raise(CAPITAL_BUSINESS_TYPES);}catch(e){console.warn("UNO precios moderados:",e)}
    }
    // Sueldos mínimos: empleos del mundo financiero y trabajos generales.
    try{
      if(typeof CAPITAL_JOBS!=='undefined')Object.values(CAPITAL_JOBS).forEach(j=>{j.base=Math.max(500000,Number(j.base)||0);j.diamonds=0});
      if(window.UNO_LIFE_WORLD?.legalJobs)window.UNO_LIFE_WORLD.legalJobs.forEach(j=>{j.salaryCents=Math.max(320000000,Number(j.salaryCents)||0)});
    }catch(e){console.warn("UNO salario mínimo:",e)}
    // Las colecciones TCG pasan a tener precios reales en efectivo.
    try{
      if(typeof TCG_PACKS!=='undefined')Object.values(TCG_PACKS).forEach(p=>{if(Number(p.price)<10000)p.price=Math.round(Number(p.price)*1000)});
      if(typeof TCG_BOXES!=='undefined')Object.values(TCG_BOXES).forEach(p=>{if(Number(p.price)<10000)p.price=Math.round(Number(p.price)*1000)});
      if(typeof TCG_COSMETICS!=='undefined')TCG_COSMETICS.forEach(p=>{if(Number(p.price)<10000)p.price=Math.round(Number(p.price)*1000)});
    }catch(e){console.warn("UNO precios TCG:",e)}
    // Un único selector de pago para las compras normales.
    const previous=window.capitalStorePay;
    if(typeof previous==="function"&&!window.__unoCashPaymentV6){
      window.__unoCashPaymentV6=true;
      if(!window.__unoPaymentCapture){window.__unoPaymentCapture=true;document.addEventListener("click",e=>{const b=e.target.closest("button");if(b&&!b.closest("#unoCapitalCheckout"))window.__unoLastPurchaseButton=b;},true);}
      const openCheckout=(n,store)=>{
        document.getElementById("unoCapitalCheckout")?.remove();const wallet=window.capitalGetWallet?.()||{coins:0},bank=window.capitalBankEnsure?.()||{balance:0};let cards=[];try{cards=JSON.parse(localStorage.getItem("uno_capital_virtual_cards_v2")||"[]").filter(c=>c.active!==false)}catch(_){}
        const modal=document.createElement("div");modal.id="unoCapitalCheckout";modal.className="fixed inset-0 z-[10060] grid place-items-center bg-black/85 p-3 backdrop-blur-md";
        modal.innerHTML='<section class="w-full max-w-md overflow-hidden rounded-3xl border border-cyan-200/20 bg-slate-950 shadow-2xl"><header class="border-b border-white/10 p-4"><div class="text-[9px] font-black tracking-[.24em] text-cyan-300">UNO! CLUB · PAGO SEGURO</div><h3 class="mt-1 text-xl font-black text-white">Confirmar compra</h3><p class="mt-1 text-xs text-slate-400">'+String(store).replace(/[&<>]/g,"")+'</p><div class="mt-3 text-2xl font-black text-emerald-200">'+money(n)+'</div></header><div class="grid gap-2 p-4"><button data-pay="cash" class="rounded-xl border border-emerald-300/20 bg-emerald-950/40 p-3 text-left"><b>💵 Efectivo</b><small class="mt-1 block text-slate-400">Dinero físico · '+money(wallet.coins)+'</small></button><button data-pay="bank" class="rounded-xl border border-sky-300/20 bg-sky-950/40 p-3 text-left"><b>🏦 Transferencia / Alias</b><small class="mt-1 block text-slate-400">Saldo bancario · '+money(bank.balance)+'</small></button><button data-pay="card" class="rounded-xl border border-violet-300/20 bg-violet-950/40 p-3 text-left" '+(cards.length?'':'disabled')+'><b>💳 Tarjeta</b><small class="mt-1 block text-slate-400">'+cards.length+' tarjeta(s) disponible(s)</small></button><div id="unoCheckoutExtra" class="hidden"><label class="block text-xs text-slate-300">Tarjeta<select id="unoCheckoutCard" class="mt-1 w-full rounded-xl border border-white/10 bg-slate-900 p-3">'+cards.map(c=>'<option value="'+String(c.id).replace(/"/g,"")+'">'+String(c.bank)+' · '+String(c.type).toUpperCase()+' · **** '+String(c.number).slice(-4)+'</option>').join('')+'</select></label><label id="unoCheckoutAliasWrap" class="mt-2 block text-xs text-slate-300">Alias de destino<input id="unoCheckoutAlias" class="mt-1 w-full rounded-xl border border-white/10 bg-slate-900 p-3" value="'+String(window.capitalJobAlias?.()||"uno.club").replace(/"/g,"")+'"></label><button data-pay-confirm class="mt-3 w-full rounded-xl bg-cyan-300 p-3 text-xs font-black text-slate-950">Confirmar y pagar</button></div><button data-pay-cancel class="rounded-xl border border-white/10 p-3 text-xs font-bold text-slate-300">Cancelar</button></div></section>';
        document.body.appendChild(modal);let selected="";modal.querySelectorAll("[data-pay]").forEach(btn=>btn.onclick=()=>{selected=btn.dataset.pay;modal.querySelector("#unoCheckoutExtra").classList.remove("hidden");modal.querySelector("#unoCheckoutAliasWrap").classList.toggle("hidden",selected!=="bank");modal.querySelector("#unoCheckoutCard").parentElement.classList.toggle("hidden",selected!=="card");});
        modal.querySelector("[data-pay-cancel]").onclick=()=>modal.remove();modal.querySelector("[data-pay-confirm]").onclick=()=>{if(!selected)return;const alias=modal.querySelector("#unoCheckoutAlias")?.value.trim()||"";if(selected==="bank"&&!alias){toast("Ingresá un alias de destino.","warn");return}window.__unoPendingPayChoice=selected;window.__unoSelectedCardId=selected==="card"?modal.querySelector("#unoCheckoutCard").value:null;window.__unoPayAlias=alias;modal.remove();const button=window.__unoLastPurchaseButton;if(button?.isConnected)button.click();else toast("Volvé a tocar el botón de compra para confirmar.","info");};
      };
      window.capitalStorePay=function(currency,amount,shop){
        const n=Math.max(0,Math.floor(Number(amount)||0)),store=String(shop||"Tienda");if(!Number.isSafeInteger(n)||n<0){toast("Precio no válido.","warn");return false}if(!n)return true;
        const wallet=window.capitalGetWallet?.()||{coins:0,ether:0,nebula:0};if(currency==="ether"||currency==="nebula"){if((Number(wallet[currency])||0)<n){toast("Saldo insuficiente.","warn");return false}window.capitalSetWallet?.(currency,Number(wallet[currency])-n);return true}
        const method=window.__unoPendingPayChoice;if(!method){openCheckout(n,store);return false}window.__unoPendingPayChoice=null;
        if(method==="cash"){if(Number(wallet.coins)<n){toast("Efectivo insuficiente. Necesitás "+money(n)+".","warn");return false}window.capitalSetWallet?.("coins",Number(wallet.coins)-n);window.capitalQueueFlow?.("coins",-n)}
        else if(method==="bank"){const current=window.capitalBankEnsure?.()||{balance:0};if(Number(current.balance)<n){toast("Saldo bancario insuficiente.","warn");return false}current.balance-=n;window.capitalSaveBank?.(current);window.capitalBankLog?.("transfer",n,"Compra en "+store+" · alias "+String(window.__unoPayAlias||"").slice(0,40));window.capitalQueueFlow?.("coins",-n)}
        else if(method==="card"){if(typeof window.capitalCardCharge!=="function"||!window.capitalCardCharge(n,store))return false}else return false;
        window.capitalRenderWallet?.();window.capitalRenderEconomy?.();window.updateClubWalletUI?.();toast("Compra aprobada. Pago registrado en "+store+".","success");return true;
      };
    }
    // Mystery Box: precio en efectivo y selección del medio de pago.
    const mystery=document.getElementById("tcgMysteryBox");
    if(mystery&&!mystery.dataset.cashPaymentV5){
      mystery.dataset.cashPaymentV5="1";
      mystery.onclick=function(){
        if(typeof tcgRevealBusy!=='undefined'&&tcgRevealBusy)return;
        const pool=typeof TCG_CARDS!=='undefined'?TCG_CARDS.filter(c=>c.kind==="Character"):[];
        if(!pool.length){toast("No hay cartas disponibles.","error");return}
        const card=typeof tcgPickWeighted==='function'?tcgPickWeighted(pool,true):null;if(!card)return;
        if(!window.capitalStorePay("coins",900000,"Mystery Box TCG"))return;
        tcgCollection[card.id]=(tcgCollection[card.id]||0)+1;
        if(typeof tcgSave==='function')tcgSave();window.updateClubWalletUI?.();if(typeof tcgUpdatePackWallet==='function')tcgUpdatePackWallet();if(typeof tcgRender==='function')tcgRender();
        tcgRevealBusy=true;
        if(typeof tcgShowReveal==='function')tcgShowReveal([card],"MYSTERY BOX",()=>toast("¡Misterio revelado! Conseguí una carta sorpresa.","success"));
      };
    }
    // Etiquetas y precios legibles; sin iconografía de monedas antiguas.
    const modal=document.getElementById("unoTcgModal");
    if(modal){
      modal.querySelectorAll("*").forEach(el=>{
        if(el.children.length===0&&el.textContent){
          el.textContent=el.textContent.replaceAll("🪙","💵").replace("puntos</b>","Efectivo</b>").replace("puntos del Club","Efectivo");
        }
      });
      modal.querySelectorAll("[data-tcg-pack]").forEach(btn=>{
        const p=typeof TCG_PACKS!=='undefined'?TCG_PACKS[btn.dataset.tcgPack]:null;
        const small=btn.querySelector("small");if(p&&small)small.textContent=p.count+" cartas · "+money(p.price);
      });
      modal.querySelectorAll("[data-tcg-box]").forEach(btn=>{
        const p=typeof TCG_BOXES!=='undefined'?TCG_BOXES[btn.dataset.tcgBox]:null;
        const small=btn.querySelector("small");if(p&&small)small.textContent=p.packs+" sobres · "+(p.packs*8)+" cartas · "+money(p.price);
      });
    }
    // Actualizar precios y etiquetas de accesorios después de cada render.
    try{
      if(typeof tcgRenderCosmeticShop==="function"){
        const renderCosmetics=tcgRenderCosmeticShop;
        if(!window.__unoCashCosmeticRenderV5){
          window.__unoCashCosmeticRenderV5=true;
          window.tcgRenderCosmeticShop=function(){renderCosmetics();const grid=document.getElementById("tcgCosmeticGrid");grid?.querySelectorAll("[data-tcg-cosmetic]").forEach(btn=>{const item=typeof TCG_COSMETICS!=="undefined"?TCG_COSMETICS.find(x=>x.id===btn.dataset.tcgCosmetic):null;const price=btn.querySelector("b");if(item&&price&&!price.textContent.includes("EQUIPADO")&&!price.textContent.includes("EQUIPAR"))price.textContent="💵 "+money(item.price)})};
        }
        window.tcgRenderCosmeticShop();
      }
      if(typeof tcgUpdatePackWallet==="function")tcgUpdatePackWallet();
      window.capitalRenderWallet?.();window.updateClubWalletUI?.();
    }catch(_){}
    // Limpieza limitada a las tiendas: no recorrer ni observar todo el documento.
    // Un observador global de texto era costoso y podía interferir con pantallas ajenas.
    try{
      const cleanNode=node=>{
        if(!node||node.nodeType!==Node.TEXT_NODE)return;
        const before=node.nodeValue;
        const after=before.replaceAll("🪙","💵").replaceAll("UNOcoins Plus","Efectivo").replaceAll("UNOcoins","Efectivo").replaceAll("puntos del Club","Efectivo").replaceAll("puntos de partidas online","Efectivo").replaceAll("monedas.","Efectivo.").replaceAll("monedas!","Efectivo!");
        if(after!==before)node.nodeValue=after;
      };
      const cleanTree=root=>{
        if(!root)return;
        if(root.nodeType===Node.TEXT_NODE){cleanNode(root);return;}
        const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
        let node;while((node=walker.nextNode()))cleanNode(node);
      };
      const roots=[document.getElementById("unoTcgModal"),document.getElementById("storeModal")].filter(Boolean);
      roots.forEach(cleanTree);
      if(!window.__unoFinanceScopedObservers&&typeof MutationObserver!=="undefined"){
        window.__unoFinanceScopedObservers=[];
        roots.forEach(root=>{
          const observer=new MutationObserver(records=>{
            for(const record of records){
              if(record.type==="characterData")cleanNode(record.target);
              else for(const added of record.addedNodes)cleanTree(added);
            }
          });
          observer.observe(root,{subtree:true,childList:true,characterData:true});
          window.__unoFinanceScopedObservers.push(observer);
        });
      }
    }catch(e){console.warn("UNO etiquetas de tienda:",e)}

  }
  let attempts=0;
  function bootstrap(){
    apply();
    // index.html declara el procesador de pagos en un bloque posterior; reintentar brevemente hasta que exista.
    if(!window.__unoCashPaymentV5&&attempts++<40)setTimeout(bootstrap,50);
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",bootstrap,{once:true});else bootstrap();
})();
