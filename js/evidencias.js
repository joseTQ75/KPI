/* evidencias.js — archivos reales persistidos en IndexedDB */
(function(){
"use strict";
async function fillKpi(){
  const kpis=await DB.all("indicadores");
  const s=KPI.$("#evKpi");const cur=s.value;
  s.innerHTML='<option value="">Sin asociar a indicador</option>';
  kpis.forEach(k=>{const o=document.createElement("option");o.value=k.id;o.textContent=k.codigo+" — "+k.nombre;s.appendChild(o);});
  if(cur&&kpis.some(k=>k.id===cur))s.value=cur;
}
async function saveFiles(files){
  const kpiId=KPI.$("#evKpi").value,desc=KPI.$("#evDesc").value.trim();
  let ok=0;
  for(const f of files){
    const err=KPI.errorArchivo(f);if(err){Notify.toast(err+". Se omitió.","err");continue;}
    try{await DB.add("evidencias",{nombre:f.name,tipo:f.type||"desconocido",tamano:f.size,indicadorId:kpiId,descripcion:desc,contenido:await f.arrayBuffer(),fecha:new Date().toISOString()});}
    catch(e){Notify.toast("No se pudo guardar "+f.name+": "+(e.message||e),"err");continue;}
    await DB.log("crear","Evidencia guardada: "+f.name);ok++;
  }
  if(!ok)return;
  await Notify.push("Evidencias guardadas",ok+" archivo(s) guardado(s)","exito");
  KPI.$("#evDesc").value="";await render();
}
async function render(){
  await fillKpi();
  const[kpis,evs]=await Promise.all([DB.all("indicadores"),DB.all("evidencias")]);
  const kn=id=>{const k=kpis.find(x=>x.id===id);return k?k.codigo:"—";};
  const tb=KPI.$("#tblEv tbody");tb.innerHTML="";
  const rows=evs.sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha)));
  KPI.$('[data-empty="tblEv"]').classList.toggle("hidden",rows.length>0);
  for(const e of rows){
    const tr=document.createElement("tr");
    const td1=document.createElement("td");td1.textContent=e.nombre||"—";tr.appendChild(td1);
    const td2=document.createElement("td");td2.textContent=e.tipo||"—";tr.appendChild(td2);
    const td3=document.createElement("td");td3.textContent=KPI.fmtBytes(e.tamano);tr.appendChild(td3);
    const td4=document.createElement("td");td4.textContent=kn(e.indicadorId)+(e.descripcion?" · "+e.descripcion:"");tr.appendChild(td4);
    const td5=document.createElement("td");td5.textContent=KPI.fmtDate(e.fecha);tr.appendChild(td5);
    const ta=document.createElement("td");ta.className="actions";
    const bV=document.createElement("button");bV.className="btn btn-sm btn-outline";bV.textContent="Ver";
    bV.addEventListener("click",()=>{
      try{
        const blob=new Blob([e.contenido],{type:e.tipo||"application/octet-stream"});
        const url=URL.createObjectURL(blob);window.open(url,"_blank");setTimeout(()=>URL.revokeObjectURL(url),60000);
      }catch(_){Notify.toast("No se pudo abrir el archivo","err");}
    });
    const bD=document.createElement("button");bD.className="btn btn-sm btn-outline";bD.textContent="Descargar";
    bD.addEventListener("click",()=>{try{KPI.downloadBlob(new Blob([e.contenido],{type:e.tipo||"application/octet-stream"}),e.nombre||"evidencia");}catch(_){Notify.toast("No se pudo descargar","err");}});
    const bX=document.createElement("button");bX.className="btn btn-sm btn-outline";bX.textContent="Eliminar";
    bX.addEventListener("click",async()=>{if(await KPI.confirmDlg("Eliminar evidencia","Se eliminará "+(e.nombre||"")+" de IndexedDB.")){await DB.del("evidencias",e.id);await DB.log("eliminar","Evidencia eliminada: "+e.nombre);render();}});
    ta.append(bV,bD,bX);tr.appendChild(ta);tb.appendChild(tr);
  }
}
async function init(){
  KPI.$("#btnPickEv").addEventListener("click",e=>{e.stopPropagation();KPI.$("#evInput").click();});
  KPI.$("#evForm").addEventListener("submit",e=>e.preventDefault()); // Enter en la descripción recargaba la página
  KPI.$("#dropEv").addEventListener("keydown",e=>{if(e.target===e.currentTarget&&(e.key==="Enter"||e.key===" ")){e.preventDefault();KPI.$("#evInput").click();}});
  KPI.$("#dropEv").addEventListener("click",e=>{if(e.target.id!=="evInput")KPI.$("#evInput").click();});
  ["dragover","dragenter"].forEach(ev=>KPI.$("#dropEv").addEventListener(ev,e=>{e.preventDefault();KPI.$("#dropEv").classList.add("drag");}));
  ["dragleave","drop"].forEach(ev=>KPI.$("#dropEv").addEventListener(ev,e=>{e.preventDefault();KPI.$("#dropEv").classList.remove("drag");}));
  KPI.$("#dropEv").addEventListener("drop",e=>saveFiles(Array.from(e.dataTransfer.files||[])));
  KPI.$("#evInput").addEventListener("change",e=>{saveFiles(Array.from(e.target.files||[]));e.target.value="";});
  await render();
}
window.Ev={init,render};
})();
