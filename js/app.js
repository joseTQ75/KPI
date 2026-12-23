/* app.js — navegación, tema, buscador, modales, arranque */
(function(){
"use strict";
const TITLES={dashboard:["Panel de Control","Monitorea el desempeño y cumplimiento de los indicadores institucionales en tiempo real."],especialistas:["Especialistas","Gestión de especialistas responsables."],indicadores:["Indicadores KPI","Registro y control de indicadores."],resultados:["Registro de Resultados KPI","Registra resultados y calcula el cumplimiento."],importar:["Importación de Indicadores","Importa indicadores desde Excel o CSV."],evidencias:["Gestión de Evidencias","Archivos adjuntos guardados en IndexedDB."],reportes:["Reportes y Estadísticas","Genera y exporta reportes en el navegador."],historial:["Historial","Registro persistente de operaciones."],notificaciones:["Notificaciones","Centro de avisos del sistema."],configuracion:["Configuración","Preferencias, umbrales, áreas, periodos y respaldos."]};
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
    // el azul por defecto lo pone el CSS (así el modo oscuro conserva su propio tono)
    if(CFG.color.toLowerCase()==="#2563eb")document.documentElement.style.removeProperty("--primary");
    else document.documentElement.style.setProperty("--primary",CFG.color);
    KPI.setText(KPI.$("#brandName"),CFG.sistema||"Sistema KPI");
    KPI.setText(KPI.$("#brandSub"),CFG.institucion||"Gestión institucional");
    const lg=KPI.$("#brandLogo");
    if(CFG.logo){lg.innerHTML="";const im=document.createElement("img");im.src=CFG.logo;im.alt="Logo";lg.appendChild(im);}
    else{lg.innerHTML='<i data-lucide="bar-chart-3"></i>';if(window.lucide)lucide.createIcons();}
  }catch(e){console.warn("config",e);}
}
let vista="dashboard";
/* Vuelve a leer los datos del módulo visible, para que listas y tablas nunca queden desactualizadas. */
async function refrescar(){
  const m={dashboard:window.Dash,especialistas:window.Esp,indicadores:window.Kpis,resultados:window.Res,importar:window.Imp,evidencias:window.Ev,reportes:window.Rep,configuracion:window.Cfg,historial:window.Hist}[vista];
  try{if(vista==="notificaciones")await Notify.renderCenter();else if(m)await(m.refresh||m.render)();}
  catch(e){console.error(e);Notify.toast("No se pudo actualizar la vista: "+(e.message||e),"err");}
}
function goto(view){
  if(!TITLES[view])return;
  vista=view;
  KPI.$$(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
  KPI.$$(".view").forEach(v=>v.classList.toggle("active",v.id==="view-"+view));
  KPI.setText(KPI.$("#viewTitle"),TITLES[view][0]);KPI.setText(KPI.$("#viewSubtitle"),TITLES[view][1]);
  document.body.classList.remove("nav-open");KPI.$("#sidebarOverlay").classList.add("hidden");
  refrescar();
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
  document.addEventListener("keydown",e=>{if(e.key!=="Escape")return;if(!KPI.$("#confirmOverlay").classList.contains("hidden"))KPI.cerrarConfirm(false);else closeModal();});
  KPI.$("#btnTheme").addEventListener("click",async()=>{
    CFG.theme=document.documentElement.dataset.theme==="dark"?"light":"dark";
    document.documentElement.dataset.theme=CFG.theme;
    try{await DB.put("configuraciones",{clave:"theme",valor:CFG.theme});}catch(_){}
    if(vista==="dashboard")Dash.render(); // los gráficos toman los colores del tema
    if(window.lucide)lucide.createIcons();
  });
  KPI.$("#btnNotif").addEventListener("click",()=>goto("notificaciones"));
  KPI.setText(KPI.$("#todayChip"),new Date().toLocaleDateString("es-PE",{weekday:"short",day:"numeric",month:"short",year:"numeric"}));
  KPI.$("#globalSearch").addEventListener("input",KPI.debounce(async e=>{
    const txt=e.target.value,q=txt.trim().toLowerCase();
    const poner=(id,v)=>{const i=KPI.$(id);if(i.value!==v){i.value=v;i.dispatchEvent(new Event("input"));}};
    if(!q){poner("#kpiSearch","");poner("#espSearch","");return;}
    const[ks,es]=await Promise.all([DB.all("indicadores"),DB.all("especialistas")]);
    const hayKpi=ks.some(k=>Kpis.coincide(k,es,q)),hayEsp=es.some(x=>(x.codigo+" "+KPI.nombreEsp(x)).toLowerCase().includes(q));
    const aEsp=!hayKpi&&hayEsp;
    poner(aEsp?"#espSearch":"#kpiSearch",txt);
    goto(aEsp?"especialistas":"indicadores");
  },400));
  KPI.initConfirm();
}
window.App={goto,openModal,closeModal,get cfg(){return CFG;},loadConfig,reload:loadConfig,refrescar};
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
