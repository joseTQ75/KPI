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
function latestByKpi(res,periodo){
  const m=new Map();
  for(const r of res){if(periodo&&r.periodo!==periodo)continue;const p=m.get(r.indicadorId);if(!p||String(r.fecha)>String(p.fecha))m.set(r.indicadorId,r);}
  return m;
}
function filtered(kpis,latest,f){
  return kpis.filter(k=>{
    if(f.area&&k.area!==f.area)return false;
    if(f.esp&&k.especialistaId!==f.esp)return false;
    const r=latest.get(k.id);
    const pct=r?Number(r.cumplimiento):null;
    const est=r&&r.estado?r.estado:(pct===null||isNaN(pct)?"Pendiente":KPI.estadoDe(pct,App.cfg));
    if(f.estado&&est!==f.estado)return false;
    return true;
  });
}
function stats(list,latest,esps){
  let sum=0,n=0,cump=0,pend=0,crit=0;
  for(const k of list){const r=latest.get(k.id);const pct=r?Number(r.cumplimiento):null;
    if(pct===null||isNaN(pct)){pend++;continue;}
    sum+=pct;n++;const est=r.estado||KPI.estadoDe(pct,App.cfg);
    if(est==="Cumplido")cump++;else if(est==="Crítico")crit++;else if(est==="Pendiente")pend++;}
  return{total:list.length,avg:n?Math.round(sum/n*10)/10:0,esps:esps.length,cump,
    pend:list.length-cump-(list.filter(k=>{const r=latest.get(k.id);return r&&(r.estado==="En proceso"||(!r.estado&&KPI.estadoDe(Number(r.cumplimiento),App.cfg)==="En proceso"));}).length)-crit,
    enproc:list.length-cump-pend-crit,crit};
}
function renderStats(s){
  const g=KPI.$("#statGrid");g.innerHTML="";
  const cards=[
    ["target","Total de indicadores KPI",s.total,"indicadores registrados","var(--primary)","target"],
    ["gauge","Cumplimiento general",s.avg+"%","promedio de la selección","var(--ok)","pct"],
    ["users","Total de especialistas",s.esps,"personas responsables","#7C3AED","n"],
    ["check-circle-2","Indicadores cumplidos",s.cump,"en meta alcanzada","var(--ok)","n"],
    ["clock","Indicadores pendientes",s.pend,"sin resultado","var(--muted)","n"],
    ["alert-triangle","Indicadores críticos",s.crit,"requieren atención","var(--bad)","n"]];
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
  const espName=id=>(esps.find(e=>e.id===id)?.nombres+" "+(esps.find(e=>e.id===id)?.apellidos||"")).trim()||"Sin asignar";
  // 1. barras por especialista
  const agg={};
  for(const k of list){const r=latest.get(k.id);if(!r||r.cumplimiento===null||r.cumplimiento===""||isNaN(Number(r.cumplimiento)))continue;
    const n=espName(k.especialistaId);(agg[n]=agg[n]||[]).push(Number(r.cumplimiento));}
  const labels=Object.keys(agg).slice(0,12);
  charts.e=new Chart(KPI.$("#chEspecialista"),{type:"bar",
    data:{labels,datasets:[{data:labels.map(l=>Math.round(agg[l].reduce((a,b)=>a+b,0)/agg[l].length*10)/10),backgroundColor:"#2563EB",borderRadius:8}]},
    options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{min:0,max:Math.max(100,...labels.map(l=>agg[l][0]||0))+10}}}});
  // 2. líneas por periodo
  const periods=[...new Set(res.map(r=>r.periodo).filter(Boolean))].sort().slice(-8);
  const byP=periods.map(p=>{const rs=res.filter(r=>r.periodo===p&&isFinite(Number(r.cumplimiento)));return rs.length?Math.round(rs.reduce((a,r)=>a+Number(r.cumplimiento),0)/rs.length*10)/10:0;});
  charts.p=new Chart(KPI.$("#chPeriodos"),{type:"line",data:{labels:periods,datasets:[{data:byP,borderColor:"#2563EB",backgroundColor:"rgba(37,99,235,.15)",fill:true,tension:.35,pointRadius:4}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{min:0}}}});
  // 3. dona estados
  const cnt={"Cumplido":0,"En proceso":0,"Pendiente":0,"Crítico":0};
  for(const k of list){const r=latest.get(k.id);let e="Pendiente";if(r){e=r.estado||KPI.estadoDe(Number(r.cumplimiento),App.cfg);}cnt[e]=(cnt[e]||0)+1;}
  charts.d=new Chart(KPI.$("#chEstados"),{type:"doughnut",data:{labels:Object.keys(cnt),datasets:[{data:Object.values(cnt),backgroundColor:["#16A34A","#F59E0B","#94A3B8","#DC2626"]}]},options:{responsive:true,maintainAspectRatio:false,cutout:"62%"}});
  // 4. barras horizontales por área
  const aa={};for(const k of list)aa[k.area||"Sin área"]=(aa[k.area||"Sin área"]||0)+1;
  charts.a=new Chart(KPI.$("#chAreas"),{type:"bar",data:{labels:Object.keys(aa),datasets:[{data:Object.values(aa),backgroundColor:"#7C3AED",borderRadius:8}]},options:{indexAxis:"y",responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}}}});
  // 5. área tendencia (resultados en el tiempo)
  const sorted=[...res].filter(r=>isFinite(Number(r.cumplimiento))).sort((a,b)=>String(a.fecha).localeCompare(String(b.fecha))).slice(-20);
  charts.t=new Chart(KPI.$("#chTendencia"),{type:"line",data:{labels:sorted.map(r=>String(r.fecha).slice(0,10)),datasets:[{data:sorted.map(r=>Number(r.cumplimiento)),borderColor:"#16A34A",backgroundColor:"rgba(22,163,74,.18)",fill:true,tension:.35,pointRadius:2}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{min:0}}}});
}
async function renderRecent(list,latest,esps){
  const tb=KPI.$("#tblRecent tbody");tb.innerHTML="";
  KPI.$('[data-empty="tblRecent"]').classList.toggle("hidden",list.length>0);
  const espName=id=>{const e=esps.find(x=>x.id===id);return e?(e.nombres+" "+(e.apellidos||"")).trim():"Sin asignar";};
  for(const k of list.slice(0,8)){
    const r=latest.get(k.id);const pct=r?Number(r.cumplimiento):null;
    const est=r?(r.estado||KPI.estadoDe(pct,App.cfg)):"Pendiente";
    const tr=document.createElement("tr");
    const cells=[k.codigo,k.nombre,espName(k.especialistaId),KPI.fmtNum(k.meta),r?KPI.fmtNum(r.resultado):"—"];
    cells.forEach(t=>{const td=document.createElement("td");td.textContent=t;tr.appendChild(td);});
    const tc=document.createElement("td");tc.appendChild(KPI.kpiCell(pct));tr.appendChild(tc);
    const te=document.createElement("td");te.appendChild(KPI.badge(est));tr.appendChild(te);
    const ta=document.createElement("td");ta.className="actions";
    const b=document.createElement("button");b.className="btn btn-sm btn-outline";b.textContent="Ver";
    b.addEventListener("click",()=>App.goto("indicadores"));ta.appendChild(b);tr.appendChild(ta);
    tb.appendChild(tr);
  }
}
async function fillFilters(){
  const cfg=App.cfg;
  const fill=(id,vals)=>{const s=KPI.$(id);const cur=s.value;s.innerHTML='<option value="">Todos</option>';vals.forEach(v=>{const o=document.createElement("option");o.value=v;o.textContent=v;s.appendChild(o);});if(vals.includes(cur))s.value=cur;};
  fill("#fPeriodo",cfg.periodos||[]);fill("#fArea",cfg.areas||[]);fill("#periodSelect",cfg.periodos||[]);
  const esps=await DB.all("especialistas");
  const s=KPI.$("#fEspecialista");const cur=s.value;s.innerHTML='<option value="">Todos</option>';
  esps.forEach(e=>{const o=document.createElement("option");o.value=e.id;o.textContent=(e.nombres+" "+(e.apellidos||"")).trim();s.appendChild(o);});
  if(esps.some(e=>e.id===cur))s.value=cur;
}
async function render(){
  await fillFilters();
  const{kpis,esps,res}=await data();
  const f=currentFilters();
  const latest=latestByKpi(res,f.periodo);
  const list=filtered(kpis,latest,f);
  renderStats(stats(list,latest,esps));
  renderCharts(list,latest,esps,res.filter(r=>!f.periodo||r.periodo===f.periodo));
  await renderRecent(list,latest,esps);
}
async function init(){
  ["fPeriodo","fArea","fEspecialista","fEstado"].forEach(id=>KPI.$("#"+id).addEventListener("change",render));
  KPI.$("#btnClearFilters").addEventListener("click",()=>{["fPeriodo","fArea","fEspecialista","fEstado"].forEach(id=>KPI.$("#"+id).value="");render();});
  KPI.$("#periodSelect").addEventListener("change",e=>{KPI.$("#fPeriodo").value=e.target.value;render();});
  await render();
}
window.Dash={init,render};
})();
