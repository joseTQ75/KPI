/* indicadores.js — CRUD KPI + filtros + export */
(function(){
"use strict";
let cache=[],esps=[];
function lastResMap(res){const m=new Map();for(const r of res){const p=m.get(r.indicadorId);if(!p||String(r.fecha)>String(p.fecha))m.set(r.indicadorId,r);}return m;}
async function refresh(){cache=await DB.all("indicadores");esps=await DB.all("especialistas");await render();}
async function render(){
  const res=await DB.all("resultados");const lm=lastResMap(res);
  const q=KPI.$("#kpiSearch").value.trim().toLowerCase();
  const fa=KPI.$("#kpiArea").value, fe=KPI.$("#kpiEstado").value;
  const tb=KPI.$("#tblKpi tbody");tb.innerHTML="";
  const espName=id=>{const e=esps.find(x=>x.id===id);return e?(e.nombres+" "+(e.apellidos||"")).trim():"Sin asignar";};
  const rows=cache.filter(k=>{
    if(q&&!((k.codigo+" "+k.nombre+" "+(k.descripcion||"")).toLowerCase().includes(q)))return false;
    if(fa&&k.area!==fa)return false;
    const r=lm.get(k.id);const est=r?(r.estado||KPI.estadoDe(Number(r.cumplimiento),App.cfg)):"Pendiente";
    if(fe&&est!==fe)return false;return true;
  }).sort((a,b)=>String(a.codigo).localeCompare(String(b.codigo)));
  KPI.$('[data-empty="tblKpi"]').classList.toggle("hidden",rows.length>0);
  for(const k of rows){
    const r=lm.get(k.id);const pct=r?Number(r.cumplimiento):null;
    const est=r?(r.estado||KPI.estadoDe(pct,App.cfg)):"Pendiente";
    const tr=document.createElement("tr");
    [k.codigo,k.nombre,espName(k.especialistaId),KPI.fmtNum(k.meta),r?KPI.fmtNum(r.resultado):"—"].forEach(t=>{const td=document.createElement("td");td.textContent=t;tr.appendChild(td);});
    const tc=document.createElement("td");tc.appendChild(KPI.kpiCell(pct));tr.appendChild(tc);
    const te=document.createElement("td");te.appendChild(KPI.badge(est));tr.appendChild(te);
    const ta=document.createElement("td");ta.className="actions";
    const mk=(t,fn)=>{const b=document.createElement("button");b.className="btn btn-sm btn-outline";b.textContent=t;b.addEventListener("click",()=>fn(k));ta.appendChild(b);};
    mk("Ver",viewKpi);mk("Editar",formKpi);
    mk("Eliminar",async v=>{if(await KPI.confirmDlg("Eliminar indicador","Se eliminará "+v.codigo+" y sus resultados asociados.")){
      const all=await DB.all("resultados");for(const x of all.filter(x=>x.indicadorId===v.id))await DB.del("resultados",x.id);
      await DB.del("indicadores",v.id);await DB.log("eliminar","Indicador eliminado: "+v.codigo);
      await Notify.push("Registro eliminado","Indicador "+v.codigo,"aviso");refresh();if(window.Dash)Dash.render();}});
    tr.appendChild(ta);tb.appendChild(tr);
  }
}
function formKpi(k){
  const isNew=!k;
  k=k||{codigo:"",nombre:"",descripcion:"",objetivo:"",area:(App.cfg.areas||[])[0]||"",especialistaId:"",unidad:(App.cfg.unidades||[])[0]||"%",meta:"",frecuencia:"Mensual",inicio:"",limite:"",direccion:"mayor",tipo:"Cuantitativo",observaciones:""};
  App.openModal(isNew?"Nuevo indicador":"Editar indicador",(body,close)=>{
    body.innerHTML="";const f=document.createElement("form");f.className="form";
    const fld=(l,i)=>{const d=KPI.el("div","field");d.appendChild(KPI.el("label",null,l));d.appendChild(i);return d;};
    const inp=(v,t="text")=>{const i=document.createElement("input");i.className="input";i.type=t;i.value=v??"";return i;};
    const iCod=inp(k.codigo),iNom=inp(k.nombre),iMet=inp(k.meta,"number");iMet.step="any";iMet.required=true;
    const sArea=document.createElement("select");sArea.className="input";(App.cfg.areas||[]).forEach(a=>{const o=document.createElement("option");o.value=a;o.textContent=a;if(a===k.area)o.selected=true;sArea.appendChild(o);});
    const sEsp=document.createElement("select");sEsp.className="input";sEsp.innerHTML='<option value="">Sin asignar</option>';
    esps.forEach(e=>{const o=document.createElement("option");o.value=e.id;o.textContent=e.codigo+" — "+e.nombres+" "+(e.apellidos||"");if(e.id===k.especialistaId)o.selected=true;sEsp.appendChild(o);});
    const sUni=document.createElement("select");sUni.className="input";(App.cfg.unidades||[]).forEach(u=>{const o=document.createElement("option");o.value=u;o.textContent=u;if(u===k.unidad)o.selected=true;sUni.appendChild(o);});
    const sDir=document.createElement("select");sDir.className="input";[["mayor","Mayor es mejor"],["menor","Menor es mejor"]].forEach(([v,t])=>{const o=document.createElement("option");o.value=v;o.textContent=t;if(v===k.direccion)o.selected=true;sDir.appendChild(o);});
    const sFre=document.createElement("select");sFre.className="input";["Mensual","Trimestral","Semestral","Anual"].forEach(x=>{const o=document.createElement("option");o.value=x;o.textContent=x;if(x===k.frecuencia)o.selected=true;sFre.appendChild(o);});
    const iIni=inp(k.inicio,"date"),iLim=inp(k.limite,"date");
    const tDes=document.createElement("textarea");tDes.className="input";tDes.rows=2;tDes.value=k.descripcion||"";
    const tObj=document.createElement("textarea");tObj.className="input";tObj.rows=2;tObj.value=k.objetivo||"";
    const tObs=document.createElement("textarea");tObs.className="input";tObs.rows=2;tObs.value=k.observaciones||"";
    const g=(...x)=>{const d=KPI.el("div","grid-2");x.forEach(c=>d.appendChild(c));return d;};
    iCod.required=true;iNom.required=true;
    f.append(g(fld("Código *",iCod),fld("Nombre *",iNom)),fld("Descripción",tDes),fld("Objetivo",tObj),
      g(fld("Área responsable",sArea),fld("Especialista responsable",sEsp)),
      g(fld("Unidad de medida",sUni),fld("Meta establecida *",iMet)),
      g(fld("Método de cálculo",sDir),fld("Frecuencia",sFre)),
      g(fld("Fecha de inicio",iIni),fld("Fecha límite",iLim)),fld("Observaciones",tObs));
    const row=KPI.el("div","row");const ok=KPI.el("button","btn btn-primary","Guardar");ok.type="submit";
    const no=KPI.el("button","btn btn-ghost","Cancelar");no.type="button";no.addEventListener("click",close);
    row.append(ok,no);f.appendChild(row);
    f.addEventListener("submit",async ev=>{
      ev.preventDefault();
      const v={codigo:iCod.value.trim(),nombre:iNom.value.trim(),descripcion:tDes.value.trim(),objetivo:tObj.value.trim(),area:sArea.value,especialistaId:sEsp.value,unidad:sUni.value,meta:Number(iMet.value),frecuencia:sFre.value,inicio:iIni.value,limite:iLim.value,direccion:sDir.value,observaciones:tObs.value.trim(),tipo:"Cuantitativo"};
      if(!v.codigo||!v.nombre){Notify.toast("Código y nombre son obligatorios","err");return;}
      if(!isFinite(v.meta)){Notify.toast("La meta debe ser numérica","err");return;}
      if(v.direccion==="mayor"&&v.meta===0){Notify.toast("La meta no puede ser cero","err");return;}
      if(v.inicio&&v.limite&&v.limite<v.inicio){Notify.toast("La fecha límite no puede ser anterior al inicio","err");return;}
      if(cache.some(x=>x.codigo.toLowerCase()===v.codigo.toLowerCase()&&x.id!==k.id)){Notify.toast("El código ya existe","err");return;}
      if(isNew){const saved=await DB.add("indicadores",v);await DB.add("asignaciones",{indicadorId:saved.id,especialistaId:v.especialistaId,fecha:new Date().toISOString()});await DB.log("crear","Indicador creado: "+v.codigo);}
      else{Object.assign(k,v);await DB.put("indicadores",k);await DB.log("actualizar","Indicador actualizado: "+v.codigo);}
      await Notify.push(isNew?"Indicador registrado":"Indicador actualizado",v.codigo,"exito");
      close();refresh();if(window.Dash)Dash.render();
    });
    body.appendChild(f);
  });
}
async function viewKpi(k){
  const res=(await DB.all("resultados")).filter(r=>r.indicadorId===k.id).sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha)));
  App.openModal("Indicador "+k.codigo,(body,close)=>{
    const w=KPI.el("div");
    const h=KPI.el("h4",null,k.nombre);w.appendChild(h);
    const p=KPI.el("p","muted");p.textContent=(k.descripcion||"Sin descripción")+" · Meta: "+KPI.fmtNum(k.meta)+" "+(k.unidad||"")+" · "+(k.direccion==="menor"?"Menor es mejor":"Mayor es mejor");
    w.appendChild(p);
    const h2=KPI.el("h4",null,"Historial de resultados ("+res.length+")");w.appendChild(h2);
    res.slice(0,10).forEach(r=>{const d=KPI.el("p","muted small");d.textContent=KPI.fmtDate(r.fecha)+" · "+(r.periodo||"—")+" · meta "+KPI.fmtNum(r.meta)+" · resultado "+KPI.fmtNum(r.resultado)+" · "+Number(r.cumplimiento).toFixed(1)+"% · "+(r.estado||"");w.appendChild(d);});
    if(!res.length)w.appendChild(KPI.el("p","muted small","Sin resultados registrados."));
    const row=KPI.el("div","row");const b=KPI.el("button","btn btn-outline","Cerrar");b.addEventListener("click",close);row.appendChild(b);w.appendChild(row);
    body.appendChild(w);
  });
}
function exportExcel(){
  if(typeof XLSX==="undefined"){Notify.toast("Librería Excel aún no cargada (requiere internet)","err");return;}
  const ws=XLSX.utils.json_to_sheet(cache.map(k=>({Codigo:k.codigo,Nombre:k.nombre,Area:k.area,Meta:k.meta,Unidad:k.unidad,Direccion:k.direccion,Frecuencia:k.frecuencia,Inicio:k.inicio,Limite:k.limite})));
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"Indicadores");
  XLSX.writeFile(wb,"indicadores-kpi.xlsx");DB.log("respaldo","Exportación Excel de indicadores");
}
async function init(){
  const a=KPI.$("#kpiArea");a.innerHTML='<option value="">Todas las áreas</option>';(App.cfg.areas||[]).forEach(x=>{const o=document.createElement("option");o.value=x;o.textContent=x;a.appendChild(o);});
  KPI.$("#btnNewKpi").addEventListener("click",()=>formKpi(null));
  KPI.$("#kpiSearch").addEventListener("input",KPI.debounce(render,200));
  KPI.$("#kpiArea").addEventListener("change",render);KPI.$("#kpiEstado").addEventListener("change",render);
  KPI.$("#btnExportKpi").addEventListener("click",exportExcel);
  await refresh();
}
window.Kpis={init,render,refresh};
})();
