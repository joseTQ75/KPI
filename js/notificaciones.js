/* notificaciones.js — toasts + centro persistente */
(function(){
"use strict";
function toast(msg,type="info",sub=""){
  const stack=KPI.$("#toastStack");
  const t=KPI.el("div","toast "+type);
  const icon=type==="ok"?"check-circle-2":type==="err"?"alert-circle":"info";
  t.innerHTML='<i data-lucide="'+icon+'"></i>';
  const b=KPI.el("div");const m=KPI.el("div");m.textContent=msg;b.appendChild(m);
  if(sub){const s=KPI.el("small");s.textContent=sub;b.appendChild(s);}
  t.appendChild(b);stack.appendChild(t);
  if(window.lucide)lucide.createIcons();
  setTimeout(()=>{t.style.opacity="0";t.style.transition="opacity .3s";setTimeout(()=>t.remove(),320);},4200);
}
async function push(titulo,detalle="",tipo="info"){
  toast(titulo,tipo==="error"?"err":tipo==="exito"?"ok":"info",detalle);
  try{
    await DB.add("notificaciones",{titulo,detalle,tipo,leida:false,fecha:new Date().toISOString()});
    await refreshBadge();
  }catch(_){}
}
async function refreshBadge(){
  try{
    const all=await DB.all("notificaciones");
    const n=all.filter(x=>!x.leida).length;
    const b=KPI.$("#navNotifBadge"),d=KPI.$("#notifDot");
    KPI.setText(b,String(n));b.classList.toggle("hidden",!n);d.classList.toggle("hidden",!n);
  }catch(_){}
}
async function renderCenter(){
  const list=KPI.$("#notifList");if(!list)return;list.innerHTML="";
  const all=(await DB.all("notificaciones")).sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha)));
  KPI.$('[data-empty="notifList"]').classList.toggle("hidden",all.length>0);
  const icons={info:"info",exito:"check-circle-2",error:"alert-circle",aviso:"alert-triangle"};
  for(const n of all.slice(0,100)){
    const it=KPI.el("div","notif-item"+(n.leida?"":" unread"));
    it.innerHTML='<i data-lucide="'+(icons[n.tipo]||"info")+'"></i>';
    const b=KPI.el("div");const t=KPI.el("strong");t.textContent=n.titulo||"(sin título)";b.appendChild(t);
    if(n.detalle){const p=KPI.el("p","muted small");p.textContent=n.detalle;b.appendChild(p);}
    const f=KPI.el("small","muted");f.textContent=KPI.fmtDT(n.fecha);b.appendChild(f);
    it.appendChild(b);
    const btn=document.createElement("button");btn.className="btn btn-sm btn-ghost";btn.textContent=n.leida?"Leída":"Marcar leída";
    btn.addEventListener("click",async()=>{n.leida=true;await DB.put("notificaciones",n);renderCenter();refreshBadge();});
    it.appendChild(btn);list.appendChild(it);
  }
  if(window.lucide)lucide.createIcons();
}
window.Notify={toast,push,refreshBadge,renderCenter};
})();
