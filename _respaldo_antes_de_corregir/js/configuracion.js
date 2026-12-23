/* configuracion.js — preferencias + respaldos + historial + demo */
(function(){
"use strict";
async function fill(){
  const rows=await DB.all("configuraciones");const o={};rows.forEach(r=>o[r.clave]=r.valor);
  KPI.$("#cfgInst").value=o.institucion||"";KPI.$("#cfgSys").value=o.sistema||"Sistema KPI";
  KPI.$("#cfgColor").value=o.color||"#2563EB";
  KPI.$("#cfgUmbralOk").value=o.umbralCumplido??100;KPI.$("#cfgUmbralProc").value=o.umbralProceso??80;
  KPI.$("#cfgAreas").value=(o.areas||["Académica","Administración","Finanzas"]).join("\n");
  KPI.$("#cfgPeriodos").value=(o.periodos||["2026-T1","2026-T2","2026-T3","2026-T4"]).join("\n");
  KPI.$("#cfgUnidades").value=(o.unidades||["%","unidades","soles","días"]).join("\n");
}
async function save(ev){
  ev.preventDefault();
  const lines=id=>KPI.$(id).value.split("\n").map(s=>s.trim()).filter(Boolean);
  const vals={institucion:KPI.$("#cfgInst").value.trim(),sistema:KPI.$("#cfgSys").value.trim()||"Sistema KPI",
    color:KPI.$("#cfgColor").value,umbralCumplido:Number(KPI.$("#cfgUmbralOk").value)||100,
    umbralProceso:Number(KPI.$("#cfgUmbralProc").value)||80,
    areas:lines("#cfgAreas"),periodos:lines("#cfgPeriodos"),unidades:lines("#cfgUnidades")};
  if(vals.umbralProceso>=vals.umbralCumplido){Notify.toast("El umbral 'En proceso' debe ser menor que 'Cumplido'","err");return;}
  const f=KPI.$("#cfgLogo").files[0];
  if(f){if(f.size>2*1024*1024){Notify.toast("Logo supera 2 MB","err");return;}
    vals.logo=await new Promise(res=>{const r=new FileReader();r.onload=()=>res(r.result);r.readAsDataURL(f);});}
  for(const[k,v]of Object.entries(vals)){if(v!==undefined)await DB.put("configuraciones",{clave:k,valor:v});}
  await DB.log("actualizar","Configuración actualizada.");
  await Notify.push("Configuración guardada","Preferencias actualizadas","exito");
  await App.reload();
  KPI.$("#cfgLogo").value="";
}
async function backup(){
  try{
    const data=await DB.exportJSON();
    const size=new Blob([JSON.stringify(data)]).size;
    KPI.downloadBlob(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),"respaldo-kpi-"+new Date().toISOString().slice(0,10)+".json");
    await DB.log("respaldo","Respaldo exportado ("+KPI.fmtBytes(size)+")");
    await Notify.push("Copia de seguridad generada",KPI.fmtBytes(size),"exito");
    KPI.setText(KPI.$("#backupMsg"),"Respaldo descargado ("+KPI.fmtBytes(size)+"). Las evidencias están incluidas; archivos muy grandes pueden superar límites del navegador.");
  }catch(e){Notify.toast("No se pudo generar el respaldo: "+e.message,"err");}
}
let pending=null;
async function previewRestore(f){
  if(!f)return;
  const txt=await f.text();
  let obj;try{obj=JSON.parse(txt);}catch(_){Notify.toast("JSON inválido","err");return;}
  if(obj.app!=="sistema-kpi"||!obj.data){Notify.toast("Respaldo inválido","err");return;}
  pending=obj;
  const info=Object.entries(obj.data).map(([k,v])=>k+": "+(Array.isArray(v)?v.length:"?")).join("\n");
  KPI.$("#restorePreview").classList.remove("hidden");
  KPI.setText(KPI.$("#restoreInfo"),"Archivo: "+f.name+"\nFecha respaldo: "+(obj.fecha||"—")+"\n\n"+info+"\n\nAl confirmar se REEMPLAZARÁN los datos actuales.");
}
async function doRestore(){
  if(!pending)return;
  if(!await KPI.confirmDlg("Restaurar respaldo","Se reemplazarán TODOS los datos actuales. ¿Continuar?","Restaurar"))return;
  try{
    await DB.importJSON(pending);
    await DB.log("restaurar","Respaldo restaurado.");
    await Notify.push("Respaldo restaurado","Datos reemplazados desde archivo","exito");
    pending=null;KPI.$("#restorePreview").classList.add("hidden");
    await App.reload();
    for(const m of[Esp,Kpis,Ev]){try{await m.render?.()||await m.refresh?.();}catch(_){}}
    if(window.Dash)Dash.render();
  }catch(e){Notify.toast("Restauración fallida: "+e.message,"err");}
}
/* ---- demo ---- */
const DEMO_AREAS=["Académica","Administración","Finanzas"];
const DEMO_ESP=[["ESP-01","María","Quispe","maria.quispe@inst.edu","Académica","Coordinadora"],["ESP-02","Juan","Pérez","juan.perez@inst.edu","Administración","Analista"],["ESP-03","Ana","Torres","ana.torres@inst.edu","Finanzas","Especialista"],["ESP-04","Luis","Ramos","luis.ramos@inst.edu","Académica","Docente"],["ESP-05","Carmen","Vega","carmen.vega@inst.edu","Administración","Asistente"]];
const DEMO_KPI=[["KPI-01","Tasa de aprobación","% mayor",100],["KPI-02","Tiempo de matrícula","días menor",5],["KPI-03","Ejecución presupuestal","% mayor",95],["KPI-04","Satisfacción estudiantil","% mayor",85],["KPI-05","Documentos emitidos","unidades mayor",200],["KPI-06","Deserción estudiantil","% menor",8],["KPI-07","Homologaciones atendidas","unidades mayor",60],["KPI-08","Registros actualizados","% mayor",100],["KPI-09","Reportes entregados a tiempo","% mayor",100],["KPI-10","Consultas atendidas","unidades mayor",150],["KPI-11","Morosidad de pagos","% menor",10],["KPI-12","Capacitaciones realizadas","unidades mayor",12],["KPI-13","Procesos documentados","unidades mayor",20],["KPI-14","Reclamos resueltos","% mayor",90],["KPI-15","Asistencia del personal","% mayor",98]];
async function hasDemo(){return(await DB.all("especialistas")).some(e=>e.demo);}
async function loadDemo(){
  if(await hasDemo()){Notify.toast("La demo ya está activa","info");return;}
  const espIds=[];
  for(const[c,n,a,cor,ar,car]of DEMO_ESP){const s=await DB.add("especialistas",{codigo:c,nombres:n,apellidos:a,correo:cor,area:ar,cargo:car,estado:"Activo",fechaRegistro:"2026-01-15",demo:true});espIds.push(s.id);}
  const periods=App.cfg.periodos||["2026-T1","2026-T2","2026-T3","2026-T4"];
  for(let i=0;i<DEMO_KPI.length;i++){
    const[cod,nom,fmt,meta]=DEMO_KPI[i];const[uni,dir]=fmt==="días menor"?["días","menor"]:fmt.endsWith("menor")?["%","menor"]:uni0(fmt);
    const k=await DB.add("indicadores",{codigo:cod,nombre:nom,descripcion:"Indicador de demostración",objetivo:"Meta institucional demo",area:DEMO_AREAS[i%3],especialistaId:espIds[i%5],unidad:uni,meta,frecuencia:"Trimestral",inicio:"2026-01-01",limite:"2026-12-31",direccion:dir,observaciones:"Demo",demo:true});
    for(const p of periods){
      const base=dir==="menor"?meta*1.1:meta*0.85;const val=Math.round((base+((i*7+p.length*3)%20)-10)*10)/10;
      const cc=KPI.calcCumplimiento(meta,val,dir);if(!cc.ok)continue;
      await DB.add("resultados",{indicadorId:k.id,especialistaId:espIds[i%5],periodo:p,fecha:"2026-06-15",meta,resultado:val,cumplimiento:cc.pct,estado:KPI.estadoDe(cc.pct,App.cfg),observaciones:"Dato demo",demo:true});
    }
  }
  await DB.add("notificaciones",{titulo:"Modo demostración activado",detalle:"15 KPI, 5 especialistas y resultados de ejemplo.",tipo:"info",leida:false,fecha:new Date().toISOString()});
  await DB.log("crear","Datos de demostración cargados.");
  await Notify.push("Demostración activada","Datos ficticios cargados","exito");
  updateDemoBtn();if(window.Dash)Dash.render();for(const m of[Esp,Kpis]){try{await m.refresh()}catch(_){}}
  function uni0(f){if(f.startsWith("%"))return["%","mayor"];return["unidades","mayor"];}
}
async function clearDemo(){
  if(!await KPI.confirmDlg("Eliminar demo","Se eliminarán los registros de demostración. Los datos reales se conservan."))return;
  for(const s of["resultados","indicadores","especialistas"]){for(const r of(await DB.all(s)).filter(x=>x.demo))await DB.del(s,r.id);}
  await DB.log("eliminar","Datos de demostración eliminados.");
  await Notify.push("Demostración eliminada","Datos ficticios removidos","aviso");
  updateDemoBtn();if(window.Dash)Dash.render();for(const m of[Esp,Kpis]){try{await m.refresh()}catch(_){}}
}
async function updateDemoBtn(){const h=await hasDemo();KPI.$("#btnDemoClear").classList.toggle("hidden",!h);KPI.setText(KPI.$("#btnDemoLoad"),h?"Demo activa":"Activar demo");}
async function check(){await updateDemoBtn();KPI.$("#btnDemoLoad").addEventListener("click",loadDemo);KPI.$("#btnDemoClear").addEventListener("click",clearDemo);}
async function init(){
  await fill();
  KPI.$("#formConfig").addEventListener("submit",save);
  KPI.$("#btnResetCfg").addEventListener("click",async()=>{
    if(!await KPI.confirmDlg("Restaurar configuración","Volver a los valores por defecto."))return;
    for(const r of await DB.all("configuraciones"))await DB.del("configuraciones",r.clave);
    await App.reload();await fill();Notify.toast("Configuración restaurada","ok");
  });
  KPI.$("#btnBackup").addEventListener("click",backup);
  KPI.$("#restoreInput").addEventListener("change",e=>previewRestore(e.target.files[0]));
  KPI.$("#btnDoRestore").addEventListener("click",doRestore);
  KPI.$("#btnCancelRestore").addEventListener("click",()=>{pending=null;KPI.$("#restorePreview").classList.add("hidden");});
}
window.Cfg={init};
window.Demo={check,loadDemo,clearDemo};
window.Hist={render:async()=>{
  const all=(await DB.all("historial")).sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha)));
  const q=KPI.$("#histSearch").value.trim().toLowerCase(),t=KPI.$("#histTipo").value;
  const tb=KPI.$("#tblHist tbody");tb.innerHTML="";
  for(const h of all.filter(x=>(!t||x.tipo===t)&&(!q||(x.detalle||"").toLowerCase().includes(q))).slice(0,200)){
    const tr=document.createElement("tr");
    [KPI.fmtDT(h.fecha),h.tipo].forEach(x=>{const td=document.createElement("td");td.textContent=x;tr.appendChild(td);});
    const td=document.createElement("td");td.textContent=h.detalle||"";tr.appendChild(td);tb.appendChild(tr);
  }
},init:async()=>{KPI.$("#histSearch").addEventListener("input",KPI.debounce(()=>window.Hist.render(),200));KPI.$("#histTipo").addEventListener("change",()=>window.Hist.render());KPI.$("#btnClearHist").addEventListener("click",async()=>{if(await KPI.confirmDlg("Limpiar historial","Se borrará el registro de actividad.")){await DB.clear("historial");window.Hist.render();}});await window.Hist.render();KPI.$("#btnMarkRead").addEventListener("click",async()=>{for(const n of await DB.all("notificaciones")){n.leida=true;await DB.put("notificaciones",n);}Notify.refreshBadge();Notify.renderCenter();});}};
})();
