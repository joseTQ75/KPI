/* reportes.js — filtros + vista previa + export Excel/CSV/PDF */
(function(){
"use strict";
let current=[];
async function fill(){
  const esps=await DB.all("especialistas");
  KPI.llenarSelect(KPI.$("#repEspecialista"),esps.map(e=>[e.id,e.codigo+" — "+KPI.nombreEsp(e)]),"Todos los especialistas");
  KPI.llenarSelect(KPI.$("#repArea"),await KPI.areasTodas(),"Todas las áreas");
}
async function generate(){
  const tipo=KPI.$("#repTipo").value,desde=KPI.$("#repDesde").value,hasta=KPI.$("#repHasta").value;
  const esp=KPI.$("#repEspecialista").value,area=KPI.$("#repArea").value,estado=KPI.$("#repEstado").value;
  if(desde&&hasta&&hasta<desde){Notify.toast("La fecha final no puede ser anterior a la inicial","err");return;}
  const[kpis,esps,todos]=await Promise.all([DB.all("indicadores"),DB.all("especialistas"),DB.all("resultados")]);
  // primero el rango de fechas y después el último resultado dentro de ese rango
  const res=todos.filter(r=>(!desde||r.fecha>=desde)&&(!hasta||r.fecha<=hasta));
  const lm=KPI.ultimoPorKpi(res);
  const fila=(k,r)=>{const p=KPI.pctRes(r);return{codigo:k.codigo,nombre:k.nombre,especialista:KPI.nombreEsp(esps.find(e=>e.id===k.especialistaId)),area:k.area||"Sin área",periodo:r?r.periodo||"":"",meta:(r?r.meta:k.meta)??"",resultado:r?r.resultado:"",pct:p===null?"":p,estado:KPI.estadoRes(r),fecha:r?r.fecha:""};};
  const base=kpis.filter(k=>(!esp||k.especialistaId===esp)&&(!area||k.area===area));
  // "por indicador" y "por periodo" listan todos los resultados; los demás, el último de cada indicador
  current=tipo==="indicador"||tipo==="periodo"
    ?base.flatMap(k=>{const rs=res.filter(r=>r.indicadorId===k.id).sort(KPI.cmpRes);return rs.length?rs.map(r=>fila(k,r)):tipo==="indicador"?[fila(k,null)]:[];})
    :base.map(k=>fila(k,lm.get(k.id)));
  current=current.filter(c=>(tipo!=="criticos"||c.estado==="Crítico")&&(tipo!=="cumplimiento"||c.pct!=="")&&(!estado||c.estado===estado));
  const cod=(a,b)=>String(a.codigo).localeCompare(String(b.codigo),"es",{numeric:true});
  const orden={especialista:(a,b)=>a.especialista.localeCompare(b.especialista)||cod(a,b),area:(a,b)=>a.area.localeCompare(b.area)||cod(a,b),periodo:(a,b)=>a.periodo.localeCompare(b.periodo)||cod(a,b),cumplimiento:(a,b)=>b.pct-a.pct||cod(a,b),criticos:(a,b)=>a.pct-b.pct||cod(a,b)};
  current.sort(orden[tipo]||cod);
  const tb=KPI.$("#tblRep tbody");tb.innerHTML="";
  for(const c of current){
    const tr=document.createElement("tr");
    [c.codigo,c.nombre,c.especialista,c.area,c.periodo||"—",KPI.fmtNum(c.meta),c.resultado===""?"—":KPI.fmtNum(c.resultado),c.pct===""?"—":c.pct.toFixed(1)+"%"].forEach(t=>{const td=document.createElement("td");td.textContent=t;tr.appendChild(td);});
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
  const X=[14,42,112,168,192,210,228,246],corta=(t,w)=>{t=String(t);if(d.getTextWidth(t)<=w)return t;while(t&&d.getTextWidth(t+"...")>w)t=t.slice(0,-1);return t+"...";};
  const linea=v=>{v.forEach((t,i)=>d.text(corta(t,(X[i+1]||283)-X[i]-2),X[i],y));y+=5;};
  const cab=()=>{d.setFont("helvetica","bold");linea(["Código","Indicador","Especialista","Periodo","Meta","Result.","%","Estado"]);d.setFont("helvetica","normal");};
  cab();
  current.forEach(c=>{
    if(y>198){d.addPage();y=15;cab();}
    linea([c.codigo,c.nombre,c.especialista,c.periodo||"-",c.meta,c.resultado===""?"-":c.resultado,c.pct===""?"-":c.pct.toFixed(1),c.estado]);
  });
  d.save("reporte-kpi.pdf");
}
async function init(){await fill();KPI.$("#btnGenRep").addEventListener("click",generate);KPI.$("#btnRepXlsx").addEventListener("click",toXlsx);KPI.$("#btnRepCsv").addEventListener("click",toCsv);KPI.$("#btnRepPdf").addEventListener("click",toPdf);}
window.Rep={init,render:fill};
})();
