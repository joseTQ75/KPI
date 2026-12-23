/* importaciones.js — Excel real: plantilla, vista previa, mapeo, validación, guardado */
(function(){
"use strict";
let rows=[],fileName="";
const FIELDS=["codigo","nombre","descripcion","area","meta","unidad","direccion","frecuencia","inicio","limite","especialistaCodigo"];
const LABELS={codigo:"Código *",nombre:"Nombre *",descripcion:"Descripción",area:"Área",meta:"Meta *",unidad:"Unidad",direccion:"Dirección (mayor|menor)",frecuencia:"Frecuencia",inicio:"Inicio (YYYY-MM-DD)",limite:"Límite (YYYY-MM-DD)",especialistaCodigo:"Cód. especialista"};
function template(){
  if(typeof XLSX==="undefined"){Notify.toast("Librería Excel aún no cargada (requiere internet)","err");return;}
  const ws=XLSX.utils.json_to_sheet([{codigo:"KPI-001",nombre:"Ejemplo de indicador",descripcion:"Descripción",area:(App.cfg.areas||[])[0]||"Académica",meta:100,unidad:"%",direccion:"mayor",frecuencia:"Mensual",inicio:"2026-01-01",limite:"2026-12-31",especialistaCodigo:""}]);
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"Indicadores");
  XLSX.writeFile(wb,"plantilla-indicadores.xlsx");
}
async function readFile(f){
  if(!f)return;
  if(f.size>5*1024*1024){Notify.toast("El archivo supera 5 MB","err");return;}
  if(typeof XLSX==="undefined"){Notify.toast("Librería Excel aún no cargada (requiere internet para CDN)","err");return;}
  fileName=f.name;
  const buf=await f.arrayBuffer();
  const wb=XLSX.read(buf,{type:"array"});
  const ws=wb.Sheets[wb.SheetNames[0]];
  rows=XLSX.utils.sheet_to_json(ws,{defval:""});
  if(!rows.length){Notify.toast("El archivo no tiene filas de datos","err");return;}
  buildPreview();
}
function buildPreview(){
  const card=KPI.$("#previewCard");card.classList.remove("hidden");
  KPI.setText(KPI.$("#previewInfo"),rows.length+" filas en "+fileName);
  const mapRow=KPI.$("#mapRow");mapRow.innerHTML="";
  const cols=Object.keys(rows[0]);
  const maps={};
  FIELDS.forEach(f=>{
    const d=KPI.el("div","field");d.appendChild(KPI.el("label",null,LABELS[f]));
    const s=document.createElement("select");s.className="input";s.dataset.field=f;
    s.innerHTML='<option value="">— no importar —</option>';
    cols.forEach(c=>{const o=document.createElement("option");o.value=c;o.textContent=c;if(c.toLowerCase().replace(/[^a-z]/g,"")===f.toLowerCase())o.selected=true;s.appendChild(o);});
    if(!s.value){const hit=cols.find(c=>c.toLowerCase().includes(f.slice(0,4)));if(hit)s.value=hit;}
    maps[f]=s;d.appendChild(s);mapRow.appendChild(d);
  });
  mapRow._maps=maps;
  const thead=KPI.$("#tblPreview thead"),tbody=KPI.$("#tblPreview tbody");
  thead.innerHTML="";tbody.innerHTML="";
  const hr=document.createElement("tr");cols.forEach(c=>{const th=document.createElement("th");th.textContent=c;hr.appendChild(th);});thead.appendChild(hr);
  rows.slice(0,10).forEach(r=>{const tr=document.createElement("tr");cols.forEach(c=>{const td=document.createElement("td");td.textContent=String(r[c]??"").slice(0,60);tr.appendChild(td);});tbody.appendChild(tr);});
  KPI.setText(KPI.$("#importErrors"),"Se muestran las primeras 10 filas de "+rows.length+". Ajusta el mapeo antes de confirmar.");
}
async function confirm(){
  const maps=KPI.$("#mapRow")._maps;if(!maps)return;
  const colOf={};FIELDS.forEach(f=>{if(maps[f].value)colOf[f]=maps[f].value;});
  if(!colOf.codigo||!colOf.nombre||!colOf.meta){KPI.setText(KPI.$("#importErrors"),"Mapea al menos Código, Nombre y Meta.");return;}
  const existing=new Set((await DB.all("indicadores")).map(k=>String(k.codigo).toLowerCase()));
  const esps=await DB.all("especialistas");
  const espByCod=new Map(esps.map(e=>[String(e.codigo).toLowerCase(),e.id]));
  let ok=0;const rej=[];const seen=new Set();
  for(let i=0;i<rows.length;i++){
    const r=rows[i];const g=f=>colOf[f]?String(r[colOf[f]]??"").trim():"";
    const codigo=g("codigo"),nombre=g("nombre"),meta=Number(g("meta"));
    if(!codigo&&!nombre)continue; // fila vacía
    if(!codigo||!nombre){rej.push("Fila "+(i+2)+": código y nombre obligatorios.");continue;}
    if(!isFinite(meta)){rej.push("Fila "+(i+2)+" ("+codigo+"): meta no numérica.");continue;}
    if(existing.has(codigo.toLowerCase())||seen.has(codigo.toLowerCase())){rej.push("Fila "+(i+2)+" ("+codigo+"): código duplicado.");continue;}
    const dir=(g("direccion")||"mayor").toLowerCase().startsWith("menor")?"menor":"mayor";
    if(dir==="mayor"&&meta===0){rej.push("Fila "+(i+2)+" ("+codigo+"): meta cero inválida.");continue;}
    seen.add(codigo.toLowerCase());
    await DB.add("indicadores",{codigo,nombre,descripcion:g("descripcion"),area:g("area")||(App.cfg.areas||[])[0]||"",
      meta,unidad:g("unidad")||"%",direccion:dir,frecuencia:g("frecuencia")||"Mensual",inicio:g("inicio"),limite:g("limite"),
      especialistaId:espByCod.get(g("especialistaCodigo").toLowerCase())||"",observaciones:"Importado de "+fileName,demo:false});
    existing.add(codigo.toLowerCase());ok++;
  }
  await DB.add("importaciones",{archivo:fileName,fecha:new Date().toISOString(),validos:ok,rechazados:rej.length,estado:ok?"Completada":"Con errores"});
  await DB.log("importar","Importación "+fileName+": "+ok+" válidos, "+rej.length+" rechazados.");
  await Notify.push("Archivo importado",fileName+": "+ok+" válidos, "+rej.length+" rechazados",rej.length?"aviso":"exito");
  KPI.setText(KPI.$("#importErrors"),ok+" registros guardados · "+rej.length+" rechazados."+(rej.length?" Errores: "+rej.slice(0,5).join(" | "):""));
  KPI.$("#previewCard").classList.add("hidden");rows=[];
  renderHist();if(window.Kpis)Kpis.refresh();if(window.Dash)Dash.render();
}
async function renderHist(){
  const all=(await DB.all("importaciones")).sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha)));
  const tb=KPI.$("#tblImp tbody");tb.innerHTML="";
  for(const h of all.slice(0,20)){
    const tr=document.createElement("tr");
    [KPI.fmtDT(h.fecha),h.archivo,String(h.validos),String(h.rechazados),h.estado].forEach(t=>{const td=document.createElement("td");td.textContent=t;tr.appendChild(td);});
    tb.appendChild(tr);
  }
}
async function init(){
  KPI.$("#btnTemplate").addEventListener("click",template);
  KPI.$("#btnPick").addEventListener("click",()=>KPI.$("#fileInput").click());
  KPI.$("#dropzone").addEventListener("click",e=>{if(e.target.id!=="fileInput")KPI.$("#fileInput").click();});
  KPI.$("#dropzone").addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();KPI.$("#fileInput").click();}});
  ["dragover","dragenter"].forEach(ev=>KPI.$("#dropzone").addEventListener(ev,e=>{e.preventDefault();KPI.$("#dropzone").classList.add("drag");}));
  ["dragleave","drop"].forEach(ev=>KPI.$("#dropzone").addEventListener(ev,e=>{e.preventDefault();KPI.$("#dropzone").classList.remove("drag");}));
  KPI.$("#dropzone").addEventListener("drop",e=>readFile(e.dataTransfer.files[0]));
  KPI.$("#fileInput").addEventListener("change",e=>readFile(e.target.files[0]));
  KPI.$("#btnConfirmImport").addEventListener("click",confirm);
  KPI.$("#btnCancelImport").addEventListener("click",()=>{rows=[];KPI.$("#previewCard").classList.add("hidden");});
  await renderHist();
}
window.Imp={init};
})();
