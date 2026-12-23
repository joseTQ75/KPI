/* reportes.js — filtros + vista previa + export Excel/CSV/PDF */
(function(){
"use strict";
let current=[];
async function fill(){
  const esps=await DB.all("especialistas");
  const se=KPI.$("#repEspecialista");se.innerHTML='<option value="">Todos los especialistas</option>';
  esps.forEach(e=>{const o=document.createElement("option");o.value=e.id;o.textContent=e.codigo+" — "+e.nombres+" "+(e.apellidos||"");se.appendChild(o);});
  const sa=KPI.$("#repArea");sa.innerHTML='<option value="">Todas las áreas</option>';
  (App.cfg.areas||[]).forEach(a=>{const o=document.createElement("option");o.value=a;o.textContent=a;sa.appendChild(o);});
}
async function generate(){
  const tipo=KPI.$("#repTipo").value,desde=KPI.$("#repDesde").value,hasta=KPI.$("#repHasta").value;
  const esp=KPI.$("#repEspecialista").value,area=KPI.$("#repArea").value,estado=KPI.$("#repEstado").value;
  const[kpis,esps,res]=await Promise.all([DB.all("indicadores"),DB.all("especialistas"),DB.all("resultados")]);
  const lm=new Map();for(const r of res){const p=lm.get(r.indicadorId);if(!p||String(r.fecha)>String(p.fecha))lm.set(r.indicadorId,r);}
  const en=id=>{const e=esps.find(x=>x.id===id);return e?(e.nombres+" "+(e.apellidos||"")).trim():"Sin asignar";};
  current=kpis.filter(k=>{
    if(esp&&k.especialistaId!==esp)return false;
    if(area&&k.area!==area)return false;
    const r=lm.get(k.id);
    if(tipo==="criticos"){if(!r||(r.estado||KPI.estadoDe(Number(r.cumplimiento),App.cfg))!=="Crítico")return false;}
    if(tipo==="cumplimiento"&&!r)return false;
    if(desde&&r&&r.fecha<desde)return false;if(hasta&&r&&r.fecha>hasta)return false;
    if(estado){const e=r?(r.estado||KPI.estadoDe(Number(r.cumplimiento),App.cfg)):"Pendiente";if(e!==estado)return false;}
    return true;
  }).map(k=>{
    const r=lm.get(k.id);const pct=r?Number(r.cumplimiento):null;
    return{codigo:k.codigo,nombre:k.nombre,especialista:en(k.especialistaId),area:k.area||"",meta:k.meta??"",resultado:r?r.resultado:"",pct:pct===null||isNaN(pct)?"":pct.toFixed(1),estado:r?(r.estado||KPI.estadoDe(pct,App.cfg)):"Pendiente",periodo:r?r.periodo:"",fecha:r?r.fecha:""};
  });
  if(tipo==="indicador"&&current.length>1)current=current.slice(0,50);
  const tb=KPI.$("#tblRep tbody");tb.innerHTML="";
  for(const c of current){
    const tr=document.createElement("tr");
    [c.codigo,c.nombre,c.especialista,c.area,KPI.fmtNum(c.meta),c.resultado===""?"—":KPI.fmtNum(c.resultado),c.pct===""?"—":c.pct+"%"].forEach(t=>{const td=document.createElement("td");td.textContent=t;tr.appendChild(td);});
    const te=document.createElement("td");te.appendChild(KPI.badge(c.estado));tr.appendChild(te);tb.appendChild(tr);
  }
  KPI.setText(KPI.$("#repMeta"),current.length+" filas · generado "+new Date().toLocaleString("es-PE"));
  KPI.setText(KPI.$("#repTitle"),"Vista previa: "+KPI.$("#repTipo").selectedOptions[0].textContent);
  await DB.log("respaldo","Reporte generado ("+tipo+"): "+current.length+" filas.");
}
function needRows(){if(!current.length){Notify.toast("Genera el reporte primero","err");return false;}return true;}
function toXlsx(){
  if(!needRows())return;
  if(typeof XLSX==="undefined"){Notify.toast("Librería Excel aún no cargada (requiere internet)","err");return;}
  const ws=XLSX.utils.json_to_sheet(current.map(c=>({Codigo:c.codigo,Indicador:c.nombre,Especialista:c.especialista,Area:c.area,Periodo:c.periodo,Meta:c.meta,Resultado:c.resultado,Cumplimiento:c.pct,Estado:c.estado})));
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"Reporte");
  XLSX.writeFile(wb,"reporte-kpi.xlsx");
}
function toCsv(){
  if(!needRows())return;
  const head=["Codigo","Indicador","Especialista","Area","Periodo","Meta","Resultado","Cumplimiento","Estado"];
  const q=v=>'"'+String(v??"").replace(/"/g,'""')+'"';
  const csv=[head.join(","),...current.map(c=>[c.codigo,c.nombre,c.especialista,c.area,c.periodo,c.meta,c.resultado,c.pct,c.estado].map(q).join(","))].join("\n");
  KPI.downloadBlob(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}),"reporte-kpi.csv");
}
function toPdf(){
  if(!needRows())return;
  if(typeof window.jspdf==="undefined"){Notify.toast("Librería PDF aún no cargada (requiere internet)","err");return;}
  const{jsPDF}=window.jspdf;const d=new jsPDF({orientation:"landscape"});
  d.setFontSize(14);d.text("Reporte de Indicadores KPI — "+App.cfg.sistema,14,14);
  d.setFontSize(9);d.text("Fecha: "+new Date().toLocaleString("es-PE")+" · Filas: "+current.length,14,21);
  let y=30;d.setFontSize(8);
  d.text("Cod",14,y);d.text("Indicador",28,y);d.text("Especialista",95,y);d.text("Meta",150,y);d.text("Res.",170,y);d.text("%",190,y);d.text("Estado",205,y);d.text("Periodo",230,y);
  y+=5;current.slice(0,60).forEach(c=>{
    if(y>190){d.addPage();y=15;}
    d.text(String(c.codigo).slice(0,12),14,y);d.text(String(c.nombre).slice(0,38),28,y);d.text(String(c.especialista).slice(0,26),95,y);
    d.text(String(c.meta),150,y);d.text(String(c.resultado),170,y);d.text(String(c.pct),190,y);d.text(String(c.estado),205,y);d.text(String(c.periodo),230,y);y+=5;
  });
  d.save("reporte-kpi.pdf");
}
async function init(){await fill();KPI.$("#btnGenRep").addEventListener("click",generate);KPI.$("#btnRepXlsx").addEventListener("click",toXlsx);KPI.$("#btnRepCsv").addEventListener("click",toCsv);KPI.$("#btnRepPdf").addEventListener("click",toPdf);}
window.Rep={init};
})();
