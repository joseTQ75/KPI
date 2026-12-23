/* resultados.js — registro con cálculo automático + evidencia opcional */
(function(){
"use strict";
function opts(sel,rows,val,lab){sel.innerHTML="";rows.forEach(r=>{const o=document.createElement("option");o.value=r[val];o.textContent=r[lab];sel.appendChild(o);});}
async function fillEsps(){
  const esps=await DB.all("especialistas");
  const se=KPI.$("#resEsp");const cur=se.value;
  se.innerHTML='<option value="">Seleccionar…</option>';
  esps.forEach(e=>{const o=document.createElement("option");o.value=e.id;o.textContent=e.codigo+" — "+e.nombres+" "+(e.apellidos||"");se.appendChild(o);});
  if(cur&&Array.from(se.options).some(o=>o.value===cur))se.value=cur;
}
async function fillKpis(){
  const kpis=await DB.all("indicadores");
  const sk=KPI.$("#resKpi");const cur=sk.value;
  const espId=KPI.$("#resEsp").value;
  sk.innerHTML='<option value="">Seleccionar…</option>';
  const only=espId?kpis.filter(k=>k.especialistaId===espId):kpis;
  only.forEach(k=>{const o=document.createElement("option");o.value=k.id;o.textContent=k.codigo+" — "+k.nombre+" (meta "+KPI.fmtNum(k.meta)+")";sk.appendChild(o);});
  if(cur&&Array.from(sk.options).some(o=>o.value===cur))sk.value=cur;
}
async function fill(){
  await fillEsps();await fillKpis();
  const sp=KPI.$("#resPeriodo");const cur=sp.value;sp.innerHTML='<option value="">Seleccionar…</option>';
  (App.cfg.periodos||[]).forEach(p=>{const o=document.createElement("option");o.value=p;o.textContent=p;sp.appendChild(o);});
  if((App.cfg.periodos||[]).includes(cur))sp.value=cur;
  KPI.$("#resFecha").value=KPI.$("#resFecha").value||new Date().toISOString().slice(0,10);
}
function preview(){
  const box=KPI.$("#calcPreview");
  const m=Number(KPI.$("#resMeta").value),v=Number(KPI.$("#resValor").value);
  const kpisel=KPI.$("#resKpi");const dir=kpisel.selectedOptions[0]?.dataset?.dir||"mayor";
  if(!isFinite(m)||!isFinite(v)||KPI.$("#resMeta").value===""||KPI.$("#resValor").value===""){box.innerHTML="<strong>Completa meta y resultado para ver el cálculo.</strong>";return null;}
  const c=KPI.calcCumplimiento(m,v,dir);
  box.innerHTML="";
  if(!c.ok){const s=KPI.el("strong",null,"Error: "+c.error);box.appendChild(s);return null;}
  const est=KPI.estadoDe(c.pct,App.cfg);
  const h=KPI.el("div");h.innerHTML="";
  const t=KPI.el("strong",null,"Cumplimiento: "+c.pct.toFixed(1)+"% · "+est+" · Diferencia: "+(c.dif>=0?"+":"")+KPI.fmtNum(c.dif));
  box.appendChild(t);box.appendChild(KPI.progressBar(c.pct));
  const sb=KPI.el("div");sb.style.marginTop=".4rem";sb.appendChild(KPI.badge(est));box.appendChild(sb);
  return{c,est};
}
async function save(ev){
  ev.preventDefault();
  const espId=KPI.$("#resEsp").value,kpiId=KPI.$("#resKpi").value,periodo=KPI.$("#resPeriodo").value,fecha=KPI.$("#resFecha").value;
  const meta=Number(KPI.$("#resMeta").value),valor=Number(KPI.$("#resValor").value);
  const obs=KPI.$("#resObs").value.trim();
  if(!espId||!kpiId||!periodo||!fecha){Notify.toast("Selecciona especialista, indicador, periodo y fecha","err");return;}
  if(!isFinite(meta)||!isFinite(valor)){Notify.toast("Meta y resultado deben ser numéricos","err");return;}
  const kpis=await DB.all("indicadores");const k=kpis.find(x=>x.id===kpiId);
  if(!k){Notify.toast("Indicador inexistente","err");return;}
  const c=KPI.calcCumplimiento(meta,valor,k.direccion||"mayor");
  if(!c.ok){Notify.toast(c.error,"err");return;}
  const est=KPI.estadoDe(c.pct,App.cfg);
  const rec={indicadorId:kpiId,especialistaId:espId,periodo,fecha,meta,resultado:valor,cumplimiento:c.pct,estado:est,observaciones:obs,demo:!!k.demo};
  const saved=await DB.add("resultados",rec);
  // evidencia opcional
  const f=KPI.$("#resFile").files[0];
  if(f){
    if(f.size>8*1024*1024){Notify.toast("La evidencia supera 8 MB y no se guardó","err");}
    else{const buf=await f.arrayBuffer();await DB.add("evidencias",{nombre:f.name,tipo:f.type||"desconocido",tamano:f.size,indicadorId:kpiId,resultadoId:saved.id,descripcion:"Evidencia de resultado "+periodo,contenido:buf,fecha:new Date().toISOString()});}
  }
  await DB.log("resultado","Resultado registrado: "+k.codigo+" "+periodo+" ("+c.pct.toFixed(1)+"%)");
  let msg="Resultado guardado: "+c.pct.toFixed(1)+"% ("+est+")",tp="exito";
  if(est==="Crítico"){msg+=" — indicador crítico, requiere atención";tp="aviso";await Notify.push("KPI crítico: "+k.codigo,"Cumplimiento "+c.pct.toFixed(1)+"% en "+periodo,"aviso");}
  await Notify.push("Resultado registrado",k.codigo+" · "+periodo+" · "+c.pct.toFixed(1)+"%",tp==="exito"?"exito":"aviso");
  KPI.$("#formResultado").reset();KPI.$("#calcPreview").innerHTML="<strong>Completa meta y resultado para ver el cálculo.</strong>";
  await fill();await renderLast();if(window.Dash)Dash.render();
}
async function renderLast(){
  const[kpis,res]=await Promise.all([DB.all("indicadores"),DB.all("resultados")]);
  const tb=KPI.$("#tblRes tbody");tb.innerHTML="";
  const kn=id=>kpis.find(k=>k.id===id);
  for(const r of res.sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha))).slice(0,12)){
    const k=kn(r.indicadorId);const tr=document.createElement("tr");
    [KPI.fmtDate(r.fecha),(k?k.codigo+" · ":"")+((k&&k.nombre)||"—"),KPI.fmtNum(r.meta),KPI.fmtNum(r.resultado),Number(r.cumplimiento).toFixed(1)+"%"].forEach(t=>{const td=document.createElement("td");td.textContent=t;tr.appendChild(td);});
    const td=document.createElement("td");const b=document.createElement("button");b.className="btn btn-sm btn-ghost";b.textContent="Borrar";
    b.addEventListener("click",async()=>{if(await KPI.confirmDlg("Eliminar resultado","Se eliminará el resultado de "+(k?k.codigo:"")+" ("+(r.periodo||"")+").")){await DB.del("resultados",r.id);await DB.log("eliminar","Resultado eliminado: "+(k?k.codigo:"")+" "+(r.periodo||""));renderLast();if(window.Dash)Dash.render();}});
    td.appendChild(b);tr.appendChild(td);tb.appendChild(tr);
  }
}
async function init(){
  await fill();
  KPI.$("#resEsp").addEventListener("change",fillKpis);
  KPI.$("#resKpi").addEventListener("change",async()=>{
    const k=(await DB.all("indicadores")).find(x=>x.id===KPI.$("#resKpi").value);
    if(k){KPI.$("#resMeta").value=k.meta??"";const o=KPI.$("#resKpi").selectedOptions[0];if(o)o.dataset.dir=k.direccion||"mayor";
      if(k.especialistaId&&!KPI.$("#resEsp").value)KPI.$("#resEsp").value=k.especialistaId;}
    preview();
  });
  ["resMeta","resValor"].forEach(id=>KPI.$("#"+id).addEventListener("input",preview));
  KPI.$("#formResultado").addEventListener("submit",save);
  KPI.$("#btnResClear").addEventListener("click",()=>{KPI.$("#formResultado").reset();KPI.$("#calcPreview").innerHTML="<strong>Completa meta y resultado para ver el cálculo.</strong>";});
  await renderLast();
}
window.Res={init};
})();
