/* app.js — navegación, tema, buscador, modales, arranque */
(function(){
"use strict";
const TITLES={dashboard:["Panel de Control","Monitorea el desempeño y cumplimiento de los indicadores institucionales en tiempo real."],especialistas:["Especialistas","Gestión de especialistas responsables."],indicadores:["Indicadores KPI","Registro y control de indicadores."],resultados:["Registro de Resultados KPI","Registra resultados y calcula el cumplimiento."],importar:["Importación de Indicadores","Importa indicadores y resultados desde Excel."],evidencias:["Gestión de Evidencias","Archivos adjuntos guardados en IndexedDB."],reportes:["Reportes y Estadísticas","Genera y exporta reportes en el navegador."],historial:["Historial","Registro persistente de operaciones."],notificaciones:["Notificaciones","Centro de avisos del sistema."],configuracion:["Configuración","Preferencias, umbrales, áreas, periodos y respaldos."]};
let CFG={umbralCumplido:100,umbralProceso:80};
async function loadConfig(){
  try{
    const rows=await DB.all("configuraciones");
    const o={};rows.forEach(r=>o[r.clave]=r.valor);
    CFG={umbralCumplido:Number(o.umbralCumplido??100),umbralProceso:Number(o.umbralProceso??80),
      institucion:o.institucion||"",sistema:o.sistema||"Sistema KPI",color:o.color||"#2563EB",
      areas:o.areas||["Académica","Administración","Finanzas"],periodos:o.periodos||["2026-T1","2026-T2","2026-T3","2026-T4"],
      unidades:o.unidades||["%","unidades","soles","días"],logo:o.logo||"",theme:o.theme||"light"};
    document.documentElement.dataset.theme=CFG.theme;
    document.documentElement.style.setProperty("--primary",CFG.color);
    KPI.setText(KPI.$("#brandName"),CFG.sistema||"Sistema KPI");
    KPI.setText(KPI.$("#brandSub"),CFG.institucion||"Gestión institucional");
    const lg=KPI.$("#brandLogo");
    if(CFG.logo){lg.innerHTML="";const im=document.createElement("img");im.src=CFG.logo;im.alt="Logo";lg.appendChild(im);}
  }catch(e){console.warn("config",e);}
}
function goto(view){
  KPI.$$(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
  KPI.$$(".view").forEach(v=>v.classList.toggle("active",v.id==="view-"+view));
  KPI.setText(KPI.$("#viewTitle"),TITLES[view][0]);KPI.setText(KPI.$("#viewSubtitle"),TITLES[view][1]);
  document.body.classList.remove("nav-open");KPI.$("#sidebarOverlay").classList.add("hidden");
  if(view==="dashboard"&&window.Dash)Dash.render();
  if(view==="notificaciones"&&window.Notify)Notify.renderCenter();
  if(view==="historial"&&window.Hist)Hist.render();
  if(window.lucide)lucide.createIcons();
  KPI.$("#content").scrollTop=0;window.scrollTo({top:0});
}
function openModal(title,buildFn){
  KPI.setText(KPI.$("#modalTitle"),title);
  const body=KPI.$("#modalBody");body.innerHTML="";
  buildFn(body,closeModal);
  KPI.$("#modalOverlay").classList.remove("hidden");
  if(window.lucide)lucide.createIcons();
  const f=body.querySelector("input,select,textarea");if(f)f.focus();
}
function closeModal(){KPI.$("#modalOverlay").classList.add("hidden");}
function bindShell(){
  KPI.$("#mainNav").addEventListener("click",e=>{const b=e.target.closest(".nav-item");if(b)goto(b.dataset.view);});
  document.addEventListener("click",e=>{const g=e.target.closest("[data-goto]");if(g)goto(g.dataset.goto);});
  KPI.$("#btnMenu").addEventListener("click",()=>{document.body.classList.add("nav-open");KPI.$("#sidebarOverlay").classList.remove("hidden");});
  KPI.$("#sidebarOverlay").addEventListener("click",()=>{document.body.classList.remove("nav-open");KPI.$("#sidebarOverlay").classList.add("hidden");});
  KPI.$("#btnCollapse").addEventListener("click",()=>document.body.classList.toggle("collapsed"));
  KPI.$("#modalClose").addEventListener("click",closeModal);
  KPI.$("#modalOverlay").addEventListener("click",e=>{if(e.target.id==="modalOverlay")closeModal();});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeModal();KPI.$("#confirmOverlay").classList.add("hidden");}});
  KPI.$("#btnTheme").addEventListener("click",async()=>{
    CFG.theme=document.documentElement.dataset.theme==="dark"?"light":"dark";
    document.documentElement.dataset.theme=CFG.theme;
    try{await DB.put("configuraciones",{clave:"theme",valor:CFG.theme});}catch(_){}
    if(window.lucide)lucide.createIcons();
  });
  KPI.$("#btnNotif").addEventListener("click",()=>goto("notificaciones"));
  KPI.setText(KPI.$("#todayChip"),new Date().toLocaleDateString("es-PE",{weekday:"short",day:"numeric",month:"short",year:"numeric"}));
  KPI.$("#globalSearch").addEventListener("input",KPI.debounce(e=>{
    const q=e.target.value.trim().toLowerCase();
    if(!q)return;
    goto("indicadores");
    const inp=KPI.$("#kpiSearch");inp.value=e.target.value;inp.dispatchEvent(new Event("input"));
  },400));
  KPI.initConfirm();
}
window.App={goto,openModal,closeModal,get cfg(){return CFG;},loadConfig,reload:loadConfig};
document.addEventListener("DOMContentLoaded",async()=>{
  bindShell();
  try{
    await loadConfig();
    await Notify.refreshBadge();
    if(window.Esp)await Esp.init();
    if(window.Kpis)await Kpis.init();
    if(window.Res)await Res.init();
    if(window.Imp)await Imp.init();
    if(window.Ev)await Ev.init();
    if(window.Rep)await Rep.init();
    if(window.Cfg)await Cfg.init();
    if(window.Demo)await Demo.check();
    if(window.Dash)await Dash.init();
    if(window.Hist)await Hist.init();
  }catch(e){console.error(e);Notify.toast("Error al iniciar: "+(e.message||e),"err");}
  KPI.$("#app-loader").style.display="none";
  if(window.lucide)lucide.createIcons();
});
})();
