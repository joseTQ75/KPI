/* importaciones.js — Excel real: plantilla, vista previa, mapeo, validación, guardado */
(function(){
"use strict";
let rows=[],vista=[],fileName="",ocupado=false;
const norm=s=>String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z]/g,"");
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
  try{
    const buf=await f.arrayBuffer();let wb;
    if(/\.csv$/i.test(f.name)){ // CSV: respeta tildes en UTF-8 y en el formato de Excel para Windows
      let txt;try{txt=new TextDecoder("utf-8",{fatal:true}).decode(buf);}catch(_){txt=new TextDecoder("windows-1252").decode(buf);}
      wb=XLSX.read(txt.replace(/^\ufeff/,""),{type:"string",raw:true});
    }else wb=XLSX.read(buf,{type:"array"});
    const ws=wb.Sheets[wb.SheetNames[0]];
    const nuevas=XLSX.utils.sheet_to_json(ws,{defval:""});
    if(!nuevas.length){Notify.toast("El archivo no tiene filas de datos","err");return;}
    fileName=f.name;rows=nuevas;vista=XLSX.utils.sheet_to_json(ws,{defval:"",raw:false,dateNF:"yyyy-mm-dd"});
    buildPreview();
  }catch(e){console.error(e);Notify.toast("No se pudo leer "+f.name+". Verifica que sea un Excel o CSV válido.","err");}
}
/* Fechas de Excel (número de serie), dd/mm/aaaa o aaaa-mm-dd → aaaa-mm-dd. null si no se entiende. */
function aISO(v){
  if(v===""||v===null||v===undefined)return"";
  const arma=(y,m,d)=>{const x=new Date(y,m-1,d);return x.getMonth()===m-1&&x.getDate()===d?KPI.isoLocal(x):null;};
  if(typeof v==="number"){const p=XLSX.SSF.parse_date_code(v);return p?arma(p.y,p.m,p.d):null;}
  const s=String(v).trim();let m;
  if((m=/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(s)))return arma(+m[1],+m[2],+m[3]);
  if((m=/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(s)))return arma(+m[3],+m[2],+m[1]);
  return null;
}
/* Metas escritas como 95, "95%", "≥ 95 %" o "95,5". Vacío o texto → NaN. */
function aNumero(v){
  if(typeof v==="number")return v;
  let s=String(v).replace(/[≥≤<>=%\s]/g,"");if(!s)return NaN;
  if(/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s))s=s.replace(/,/g,"");else s=s.replace(",",".");
  return Number(s);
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
    cols.forEach(c=>{const o=document.createElement("option");o.value=c;o.textContent=c;if(norm(c)===f.toLowerCase())o.selected=true;s.appendChild(o);});
    if(!s.value){const hit=cols.find(c=>norm(c).startsWith(f.slice(0,4)));if(hit)s.value=hit;}
    maps[f]=s;d.appendChild(s);mapRow.appendChild(d);
  });
  mapRow._maps=maps;
  const thead=KPI.$("#tblPreview thead"),tbody=KPI.$("#tblPreview tbody");
  thead.innerHTML="";tbody.innerHTML="";
  const hr=document.createElement("tr");cols.forEach(c=>{const th=document.createElement("th");th.textContent=c;hr.appendChild(th);});thead.appendChild(hr);
  vista.slice(0,10).forEach(r=>{const tr=document.createElement("tr");cols.forEach(c=>{const td=document.createElement("td");td.textContent=String(r[c]??"").slice(0,60);tr.appendChild(td);});tbody.appendChild(tr);});
  KPI.setText(KPI.$("#importErrors"),"Se muestran las primeras 10 filas de "+rows.length+". Ajusta el mapeo antes de confirmar.");
}
async function confirm(){
  if(ocupado)return;ocupado=true;
  try{await importar();}catch(e){console.error(e);Notify.toast("Importación interrumpida: "+(e.message||e),"err");}finally{ocupado=false;}
}
async function importar(){
  const maps=KPI.$("#mapRow")._maps;if(!maps)return;
  const colOf={};FIELDS.forEach(f=>{if(maps[f].value)colOf[f]=maps[f].value;});
  if(!colOf.codigo||!colOf.nombre||!colOf.meta){KPI.setText(KPI.$("#importErrors"),"Mapea al menos Código, Nombre y Meta.");return;}
  const existing=new Set((await DB.all("indicadores")).map(k=>String(k.codigo).toLowerCase()));
  const esps=await DB.all("especialistas");
  const espByCod=new Map(esps.map(e=>[String(e.codigo).toLowerCase(),e.id]));
  let ok=0;const rej=[],avisos=[];const seen=new Set();
  for(let i=0;i<rows.length;i++){
    const r=rows[i];const g=f=>colOf[f]?String(r[colOf[f]]??"").trim():"";
    const codigo=g("codigo"),nombre=g("nombre"),meta=aNumero(r[colOf.meta]);
    if(!codigo&&!nombre)continue; // fila vacía
    if(!codigo||!nombre){rej.push("Fila "+(i+2)+": código y nombre obligatorios.");continue;}
    if(!isFinite(meta)||meta<0){rej.push("Fila "+(i+2)+" ("+codigo+"): meta vacía o no numérica.");continue;}
    if(existing.has(codigo.toLowerCase())||seen.has(codigo.toLowerCase())){rej.push("Fila "+(i+2)+" ("+codigo+"): código duplicado.");continue;}
    const dir=(g("direccion")||"mayor").toLowerCase().startsWith("menor")?"menor":"mayor";
    if(dir==="mayor"&&meta===0){rej.push("Fila "+(i+2)+" ("+codigo+"): meta cero inválida.");continue;}
    const inicio=colOf.inicio?aISO(r[colOf.inicio]):"",limite=colOf.limite?aISO(r[colOf.limite]):"";
    if(inicio===null||limite===null){rej.push("Fila "+(i+2)+" ("+codigo+"): fecha inválida.");continue;}
    if(inicio&&limite&&limite<inicio){rej.push("Fila "+(i+2)+" ("+codigo+"): la fecha límite es anterior al inicio.");continue;}
    const codEsp=g("especialistaCodigo"),espId=espByCod.get(codEsp.toLowerCase())||"";
    if(codEsp&&!espId)avisos.push("Fila "+(i+2)+" ("+codigo+"): especialista "+codEsp+" no existe, quedó sin asignar.");
    seen.add(codigo.toLowerCase());
    await DB.add("indicadores",{codigo,nombre,descripcion:g("descripcion"),area:g("area")||(App.cfg.areas||[])[0]||"",
      meta,unidad:g("unidad")||"%",direccion:dir,frecuencia:g("frecuencia")||"Mensual",inicio,limite,
      especialistaId:espId,observaciones:"Importado de "+fileName,demo:false});
    existing.add(codigo.toLowerCase());ok++;
  }
  await DB.add("importaciones",{archivo:fileName,fecha:new Date().toISOString(),validos:ok,rechazados:rej.length,estado:!ok?"Sin registros":rej.length?"Parcial":"Completada"});
  await DB.log("importar","Importación "+fileName+": "+ok+" válidos, "+rej.length+" rechazados.");
  await Notify.push("Archivo importado",fileName+": "+ok+" válidos, "+rej.length+" rechazados",rej.length||avisos.length?"aviso":"exito");
  KPI.setText(KPI.$("#importErrors"),ok+" registros guardados · "+rej.length+" rechazados."+(rej.length?" Errores: "+rej.slice(0,10).join(" | ")+(rej.length>10?" | y "+(rej.length-10)+" más":""):"")+(avisos.length?" Avisos: "+avisos.slice(0,10).join(" | "):""));
  KPI.$("#previewCard").classList.add("hidden");rows=[];
  await renderHist();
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
  KPI.$("#btnPick").addEventListener("click",e=>{e.stopPropagation();KPI.$("#fileInput").click();});
  KPI.$("#dropzone").addEventListener("click",e=>{if(e.target.id!=="fileInput")KPI.$("#fileInput").click();});
  KPI.$("#dropzone").addEventListener("keydown",e=>{if(e.target===e.currentTarget&&(e.key==="Enter"||e.key===" ")){e.preventDefault();KPI.$("#fileInput").click();}});
  ["dragover","dragenter"].forEach(ev=>KPI.$("#dropzone").addEventListener(ev,e=>{e.preventDefault();KPI.$("#dropzone").classList.add("drag");}));
  ["dragleave","drop"].forEach(ev=>KPI.$("#dropzone").addEventListener(ev,e=>{e.preventDefault();KPI.$("#dropzone").classList.remove("drag");}));
  KPI.$("#dropzone").addEventListener("drop",e=>readFile(e.dataTransfer.files[0]));
  KPI.$("#fileInput").addEventListener("change",e=>{const a=e.target.files[0];readFile(a);e.target.value="";});
  KPI.$("#btnConfirmImport").addEventListener("click",confirm);
  KPI.$("#btnCancelImport").addEventListener("click",()=>{rows=[];KPI.$("#previewCard").classList.add("hidden");KPI.setText(KPI.$("#importErrors"),"");});
  await renderHist();
}
window.Imp={init,render:renderHist};
})();
