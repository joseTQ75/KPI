/* dashboard.js — estadísticas + 5 gráficos Chart.js + recientes */
(function(){
"use strict";
let charts={};
function destroyCharts(){Object.values(charts).forEach(c=>{try{c.destroy();}catch(_){}});charts={};}
function currentFilters(){return{periodo:KPI.$("#fPeriodo").value,area:KPI.$("#fArea").value,esp:KPI.$("#fEspecialista").value,estado:KPI.$("#fEstado").value};}
async function data(){
  const [kpis,esps,res]=await Promise.all([DB.all("indicadores"),DB.all("especialistas"),DB.all("resultados")]);
  return{kpis,esps,res};
}
function filtered(kpis,latest,f){
  return kpis.filter(k=>(!f.area||k.area===f.area)&&(!f.esp||k.especialistaId===f.esp)&&(!f.estado||KPI.estadoRes(latest.get(k.id))===f.estado));
}
function contar(list,latest){
  const c={"Cumplido":0,"En proceso":0,"Pendiente":0,"Crítico":0};
  for(const k of list)c[KPI.estadoRes(latest.get(k.id))]++;
  return c;
}
function stats(list,latest,esps){
  const p=list.map(k=>KPI.pctRes(latest.get(k.id))).filter(x=>x!==null),c=contar(list,latest);
  return{total:list.length,avg:p.length?Math.round(p.reduce((a,b)=>a+b,0)/p.length*10)/10:null,esps:esps.length,cump:c["Cumplido"],pend:c["Pendiente"],crit:c["Crítico"]};
}
function renderStats(s){
  const g=KPI.$("#statGrid");g.innerHTML="";
  const cards=[
    ["target","Total de indicadores KPI",s.total,"indicadores registrados","var(--primary)"],
    ["gauge","Cumplimiento general",s.avg===null?"—":s.avg+"%","promedio de la selección","var(--ok)"],
    ["users","Total de especialistas",s.esps,"personas responsables","#7C3AED"],
    ["check-circle-2","Indicadores cumplidos",s.cump,"en meta alcanzada","var(--ok)"],
    ["clock","Indicadores pendientes",s.pend,"sin resultado","var(--muted)"],
    ["alert-triangle","Indicadores críticos",s.crit,"requieren atención","var(--bad)"]];
  for(const[icon,title,val,sub,accent]of cards){
    const c=KPI.el("div","stat-card");c.style.setProperty("--accent",accent);
    c.innerHTML='<div class="stat-top"><div class="stat-ico"><i data-lucide="'+icon+'"></i></div></div>';
    const st=KPI.el("div","stat-title",title);c.appendChild(st);
    const v=KPI.el("strong",null,String(val));c.appendChild(v);
    c.appendChild(KPI.el("div","stat-sub",sub));g.appendChild(c);
  }
  if(window.lucide)lucide.createIcons();
}
function css(v){return getComputedStyle(document.documentElement).getPropertyValue(v).trim();}
function renderCharts(list,latest,esps,res){
  destroyCharts();
  if(typeof Chart==="undefined")return;
  Chart.defaults.font.family="Inter, sans-serif";
  Chart.defaults.color=css("--muted");Chart.defaults.borderColor=css("--line");
  const espName=id=>KPI.nombreEsp(esps.find(e=>e.id===id));
  // 1. barras por especialista
  const agg={};
  for(const k of list){const p=KPI.pctRes(latest.get(k.id));if(p===null)continue;
    const n=espName(k.especialistaId);(agg[n]=agg[n]||[]).push(p);}
  const labels=Object.keys(agg).slice(0,12);
  charts.e=new Chart(KPI.$("#chEspecialista"),{type:"bar",
    data:{labels,datasets:[{data:labels.map(l=>Math.round(agg[l].reduce((a,b)=>a+b,0)/agg[l].length*10)/10),backgroundColor:"#2563EB",borderRadius:8}]},
    options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{min:0,suggestedMax:100}}}});
  // 2. líneas por periodo
  const periods=[...new Set(res.map(r=>r.periodo).filter(Boolean))].sort().slice(-8);
  const byP=periods.map(p=>{const rs=res.filter(r=>r.periodo===p).map(KPI.pctRes).filter(x=>x!==null);return rs.length?Math.round(rs.reduce((a,x)=>a+x,0)/rs.length*10)/10:null;});
  charts.p=new Chart(KPI.$("#chPeriodos"),{type:"line",data:{labels:periods,datasets:[{data:byP,borderColor:"#2563EB",backgroundColor:"rgba(37,99,235,.15)",fill:true,tension:.35,pointRadius:4}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{min:0}}}});
  // 3. dona estados
  const cnt=contar(list,latest);
  charts.d=new Chart(KPI.$("#chEstados"),{type:"doughnut",data:{labels:Object.keys(cnt),datasets:[{data:Object.values(cnt),borderColor:css("--surface"),backgroundColor:["#16A34A","#F59E0B","#94A3B8","#DC2626"]}]},options:{responsive:true,maintainAspectRatio:false,cutout:"62%"}});
  // 4. barras horizontales por área
  const aa={};for(const k of list)aa[k.area||"Sin área"]=(aa[k.area||"Sin área"]||0)+1;
  charts.a=new Chart(KPI.$("#chAreas"),{type:"bar",data:{labels:Object.keys(aa),datasets:[{data:Object.values(aa),backgroundColor:"#7C3AED",borderRadius:8}]},options:{indexAxis:"y",responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{beginAtZero:true,ticks:{precision:0}}}}});
  // 5. tendencia: promedio de los resultados registrados en cada fecha
  const porFecha={};for(const r of res){const p=KPI.pctRes(r);if(p!==null){const d=String(r.fecha).slice(0,10);(porFecha[d]=porFecha[d]||[]).push(p);}}
  const fechas=Object.keys(porFecha).sort().slice(-20);
  charts.t=new Chart(KPI.$("#chTendencia"),{type:"line",data:{labels:fechas.map(KPI.fmtDate),datasets:[{data:fechas.map(d=>Math.round(porFecha[d].reduce((a,b)=>a+b,0)/porFecha[d].length*10)/10),borderColor:"#16A34A",backgroundColor:"rgba(22,163,74,.18)",fill:true,tension:.35,cubicInterpolationMode:"monotone",pointRadius:4}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{min:0}}}});
}
async function renderRecent(list,latest,esps){
  const tb=KPI.$("#tblRecent tbody");tb.innerHTML="";
  KPI.$('[data-empty="tblRecent"]').classList.toggle("hidden",list.length>0);
  const mov=k=>{const r=latest.get(k.id);return[k.actualizado||k.creado||"",r&&(r.actualizado||r.creado)||""].sort().pop();};
  for(const k of[...list].sort((a,b)=>mov(b).localeCompare(mov(a))).slice(0,8)){
    const r=latest.get(k.id),pct=KPI.pctRes(r),est=KPI.estadoRes(r);
    const tr=document.createElement("tr");
    const cells=[k.codigo,k.nombre,KPI.nombreEsp(esps.find(e=>e.id===k.especialistaId)),KPI.fmtNum(r?r.meta:k.meta),r?KPI.fmtNum(r.resultado):"—"];
    cells.forEach(t=>{const td=document.createElement("td");td.textContent=t;tr.appendChild(td);});
    const tc=document.createElement("td");tc.appendChild(KPI.kpiCell(pct));tr.appendChild(tc);
    const te=document.createElement("td");te.appendChild(KPI.badge(est));tr.appendChild(te);
    const ta=document.createElement("td");ta.className="actions";
    const b=document.createElement("button");b.className="btn btn-sm btn-outline";b.textContent="Ver";
    b.addEventListener("click",()=>Kpis.ver(k));ta.appendChild(b);tr.appendChild(ta);
    tb.appendChild(tr);
  }
}
async function fillFilters(){
  const cfg=App.cfg,[esps,res,areas]=await Promise.all([DB.all("especialistas"),DB.all("resultados"),KPI.areasTodas()]);
  const per=[...new Set([...(cfg.periodos||[]),...res.map(r=>r.periodo).filter(Boolean)])];
  KPI.llenarSelect(KPI.$("#fPeriodo"),per,"Todos");KPI.llenarSelect(KPI.$("#periodSelect"),per,"Todos los periodos");
  KPI.llenarSelect(KPI.$("#fArea"),areas,"Todas");
  KPI.llenarSelect(KPI.$("#fEspecialista"),esps.map(e=>[e.id,KPI.nombreEsp(e)]),"Todos");
}
async function render(){
  await fillFilters();
  const{kpis,esps,res}=await data();
  const f=currentFilters();
  const enPeriodo=res.filter(r=>!f.periodo||r.periodo===f.periodo);
  const latest=KPI.ultimoPorKpi(enPeriodo);
  const list=filtered(kpis,latest,f);
  renderStats(stats(list,latest,esps));
  const ids=new Set(list.map(k=>k.id));
  renderCharts(list,latest,esps,enPeriodo.filter(r=>ids.has(r.indicadorId)));
  await renderRecent(list,latest,esps);
}
async function init(){
  KPI.$("#fPeriodo").addEventListener("change",e=>{KPI.$("#periodSelect").value=e.target.value;});
  ["fPeriodo","fArea","fEspecialista","fEstado"].forEach(id=>KPI.$("#"+id).addEventListener("change",render));
  KPI.$("#btnClearFilters").addEventListener("click",()=>{["periodSelect","fPeriodo","fArea","fEspecialista","fEstado"].forEach(id=>KPI.$("#"+id).value="");render();});
  KPI.$("#periodSelect").addEventListener("change",e=>{KPI.$("#fPeriodo").value=e.target.value;App.goto("dashboard");});
  await render();
}
window.Dash={init,render};
})();
