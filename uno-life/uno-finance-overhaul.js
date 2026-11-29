/* UNO! CLUB · Economía unificada en efectivo
 * Se carga desde uno-life-v2.js, incluido por index.html.
 * Las compras conservan Éter y Nébula como monedas especiales; todo lo demás usa efectivo, transferencia o tarjeta.
 */
(function(){
  "use strict";
  const money=n=>"$"+Math.floor(Number(n)||0).toLocaleString("es-AR");
  const toast=(m,t)=>{try{window.showToast?.(m,t||"info")}catch(_){}};
  function apply(){
    // Sueldos mínimos: empleos del mundo financiero y trabajos generales.
    try{
      if(typeof CAPITAL_JOBS!=='undefined')Object.values(CAPITAL_JOBS).forEach(j=>{j.base=Math.max(500000,Number(j.base)||0);j.diamonds=0});
      if(window.UNO_LIFE_WORLD?.legalJobs)window.UNO_LIFE_WORLD.legalJobs.forEach(j=>{j.salaryCents=Math.max(1500000000,Number(j.salaryCents)||0)});
    }catch(e){console.warn("UNO salario mínimo:",e)}
    // Las colecciones TCG pasan a tener precios reales en efectivo.
    try{
      if(typeof TCG_PACKS!=='undefined')Object.values(TCG_PACKS).forEach(p=>{if(Number(p.price)<10000)p.price=Math.round(Number(p.price)*1000)});
      if(typeof TCG_BOXES!=='undefined')Object.values(TCG_BOXES).forEach(p=>{if(Number(p.price)<10000)p.price=Math.round(Number(p.price)*1000)});
      if(typeof TCG_COSMETICS!=='undefined')TCG_COSMETICS.forEach(p=>{if(Number(p.price)<10000)p.price=Math.round(Number(p.price)*1000)});
    }catch(e){console.warn("UNO precios TCG:",e)}
    // Un único selector de pago para las compras normales.
    const previous=window.capitalStorePay;
    if(typeof previous==="function"&&!window.__unoCashPaymentV5){
      window.__unoCashPaymentV5=true;
      window.capitalStorePay=function(currency,amount,shop){
        const n=Math.max(0,Math.floor(Number(amount)||0)),store=String(shop||"Tienda");
        if(!Number.isSafeInteger(n)||n<0){toast("Precio no válido.","warn");return false}
        if(!n)return true;
        const wallet=window.capitalGetWallet?.()||{coins:0,ether:0,nebula:0};
        if(currency==="ether"||currency==="nebula"){
          if((Number(wallet[currency])||0)<n){toast("No tenés suficiente "+(currency==="ether"?"UNO Éter":"UNO Nébula")+".","warn");return false}
          window.capitalSetWallet?.(currency,Number(wallet[currency])-n);return true;
        }
        const bank=window.capitalBankEnsure?.()||{balance:0};
        const option=prompt("🛒 CONFIRMAR COMPRA\n"+store.toUpperCase()+"\nPrecio: "+money(n)+"\n\n1 · EFECTIVO — disponible: "+money(wallet.coins)+"\n2 · TRANSFERENCIA — saldo bancario: "+money(bank.balance)+"\n3 · TARJETA — débito o crédito\n\n0 · CANCELAR","1");
        if(option===null||String(option).trim()==="0")return false;
        const method=String(option).trim();
        if(method==="1"){
          if(Number(wallet.coins)<n){toast("Efectivo insuficiente. Necesitás "+money(n)+".","warn");return false}
          window.capitalSetWallet?.("coins",Number(wallet.coins)-n);
          window.capitalQueueFlow?.("coins",-n);
        }else if(method==="2"){
          const alias=prompt("TRANSFERENCIA\nIngresá el alias de destino.\nAlias de tu cuenta: "+(window.capitalJobAlias?.()||"uno.club"),window.capitalJobAlias?.()||"uno.club");
          if(alias===null||!String(alias).trim())return false;
          const current=window.capitalBankEnsure?.()||bank;
          if(Number(current.balance)<n){toast("Saldo bancario insuficiente para transferir "+money(n)+".","warn");return false}
          current.balance-=n;window.capitalSaveBank?.(current);
          window.capitalBankLog?.("transfer",n,"Compra en "+store+" · transferencia a "+String(alias).trim().slice(0,40));
          window.capitalQueueFlow?.("coins",-n);
        }else if(method==="3"){
          if(typeof window.capitalCardCharge!=="function"||!window.capitalCardCharge(n,store))return false;
        }else{toast("Elegí efectivo, transferencia o tarjeta.","warn");return false}
        window.capitalRenderWallet?.();window.capitalRenderEconomy?.();
        toast("Compra aprobada. Pago registrado en "+store+".","success");return true;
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
