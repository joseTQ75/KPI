/* utils.js — utilidades globales, sin innerHTML con contenido no confiable */
(function(){
"use strict";
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const uid=(p="id")=>p+"_"+Date.now().toString(36)+"_"+Math.random().toString(36).slice(2,8);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmtNum=n=>{if(n===null||n===undefined||n===""||isNaN(Number(n)))return"—";return Number(n).toLocaleString("es-PE",{maximumFractionDigits:2});};
/* "YYYY-MM-DD" se interpreta como fecha local: new Date("2026-06-15") es UTC y en Perú mostraría el día anterior. */
const aFecha=d=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d));return m?new Date(+m[1],+m[2]-1,+m[3]):new Date(d);};
const isoLocal=(d=new Date())=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const fmtDate=d=>{if(!d)return"—";const x=aFecha(d);if(isNaN(x))return String(d);return x.toLocaleDateString("es-PE",{year:"numeric",month:"short",day:"numeric"});};
const fmtDT=d=>{if(!d)return"—";const x=new Date(d);if(isNaN(x))return String(d);return x.toLocaleString("es-PE",{dateStyle:"short",timeStyle:"short"});};
const fmtBytes=b=>{if(!b&&b!==0)return"—";const u=["B","KB","MB","GB"];let i=0;while(b>=1024&&i<u.length-1){b/=1024;i++;}return b.toFixed(b<10&&i>0?1:0)+" "+u[i];};
const debounce=(fn,ms=250)=>{let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>fn(...a),ms);};};
function setText(el,txt){if(el)el.textContent=txt??"";}
function el(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;}
function badge(estado){
  const m={"Cumplido":"ok","En proceso":"proc","Pendiente":"pend","Crítico":"crit","Activo":"ok","Inactivo":"pend"};
  const s=el("span","badge "+(m[estado]||"pend"),estado||"—");return s;
}
function progressBar(pct){
  const w=el("div","progress");const s=el("span");
  const v=Math.max(0,Math.min(100,Number(pct)||0));s.style.width=v+"%";
  s.style.background={"Cumplido":"var(--ok)","En proceso":"var(--warn)","Crítico":"var(--bad)","Pendiente":"var(--muted)"}[estadoDe(pct,window.App&&App.cfg)];
  w.appendChild(s);return w;
}
function kpiCell(pct){
  const c=el("div","kpi-cell");c.appendChild(progressBar(pct));
  const t=el("small","muted",(pct===null||pct===undefined||pct===""||isNaN(Number(pct)))?"—":Number(pct).toFixed(1)+"%");c.appendChild(t);return c;
}
function downloadBlob(blob,name){const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);}
function isValidEmail(v){return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v||"").trim());}
/* Cálculo de cumplimiento. Soporta mayor-mejor y menor-mejor. */
function calcCumplimiento(meta,resultado,direccion="mayor"){
  const m=Number(meta),r=Number(resultado);
  if(!isFinite(m)||!isFinite(r))return{ok:false,pct:null,error:"Valores numéricos inválidos."};
  const dif=Math.round((r-m)*100)/100;
  // meta cero en "menor es mejor" (ej. 0 reclamos): se cumple solo si el resultado es cero
  if(direccion==="menor"&&m===0)return{ok:true,pct:r<=0?100:0,dif};
  if(m===0)return{ok:false,pct:null,error:"La meta no puede ser cero (división entre cero)."};
  let pct;
  if(direccion==="menor"){
    if(r<=0)return{ok:true,pct:200,dif};
    pct=(m/r)*100;
  }else{pct=(r/m)*100;}
  return{ok:true,pct:Math.round(pct*10)/10,dif};
}
function estadoDe(pct,cfg){
  if(pct===null||pct===undefined||pct===""||isNaN(Number(pct)))return"Pendiente";
  const ok=Number(cfg?.umbralCumplido??100),pr=Number(cfg?.umbralProceso??80);
  if(Number(pct)>=ok)return"Cumplido";
  if(Number(pct)>=pr)return"En proceso";
  return"Crítico";
}
/* Estado de un resultado según los umbrales vigentes (no el guardado, que queda viejo si cambian los umbrales). */
const estadoRes=r=>r?estadoDe(r.cumplimiento,window.App&&App.cfg):"Pendiente";
const pctRes=r=>r&&r.cumplimiento!==null&&r.cumplimiento!==""&&isFinite(Number(r.cumplimiento))?Number(r.cumplimiento):null;
/* Orden cronológico: fecha, luego periodo, luego momento de registro. */
const cmpRes=(a,b)=>String(a.fecha).localeCompare(String(b.fecha))||String(a.periodo||"").localeCompare(String(b.periodo||""))||String(a.creado||"").localeCompare(String(b.creado||""));
function ultimoPorKpi(res){const m=new Map();for(const r of res){const p=m.get(r.indicadorId);if(!p||cmpRes(r,p)>0)m.set(r.indicadorId,r);}return m;}
const nombreEsp=e=>e?((e.nombres||"")+" "+(e.apellidos||"")).trim()||"Sin nombre":"Sin asignar";
/* Rellena un <select> conservando la opción elegida. items: textos o [valor,texto]. */
function llenarSelect(sel,items,vacio){
  const cur=sel.value;sel.innerHTML="";
  const add=(v,t)=>{const o=document.createElement("option");o.value=v;o.textContent=t;sel.appendChild(o);};
  if(vacio!==undefined)add("",vacio);
  items.forEach(i=>Array.isArray(i)?add(i[0],i[1]):add(i,i));
  if(Array.from(sel.options).some(o=>o.value===cur))sel.value=cur;
}
/* Lista de opciones que nunca pierde el valor actual aunque ya no esté en Configuración. */
const conActual=(lista,v)=>v&&!lista.includes(v)?[...lista,v]:lista;
/* Áreas de Configuración más las que ya usan especialistas o indicadores. */
async function areasTodas(){
  const s=new Set(App.cfg.areas||[]);
  for(const st of["especialistas","indicadores"])(await DB.all(st)).forEach(x=>x.area&&s.add(x.area));
  return[...s];
}
const EXT_OK=["pdf","xlsx","xls","csv","doc","docx","jpg","jpeg","png"],MAX_EV=8*1024*1024;
function errorArchivo(f){
  if(!EXT_OK.includes(f.name.split(".").pop().toLowerCase()))return f.name+": formato no permitido";
  if(f.size>MAX_EV)return f.name+" supera 8 MB";
  return"";
}
let confirmResolve=null;
function cerrarConfirm(v){$("#confirmOverlay").classList.add("hidden");const r=confirmResolve;confirmResolve=null;if(r)r(v);}
function confirmDlg(title,msg,okLabel="Eliminar"){
  setText($("#confirmTitle"),title);setText($("#confirmMsg"),msg);setText($("#confirmYes"),okLabel);
  $("#confirmOverlay").classList.remove("hidden");
  return new Promise(res=>{confirmResolve=res;});
}
function initConfirm(){
  $("#confirmNo").addEventListener("click",()=>cerrarConfirm(false));
  $("#confirmYes").addEventListener("click",()=>cerrarConfirm(true));
}
window.KPI={
  $,$$,uid,esc,fmtNum,fmtDate,fmtDT,fmtBytes,debounce,setText,el,badge,progressBar,kpiCell,
  downloadBlob,isValidEmail,calcCumplimiento,estadoDe,confirmDlg,initConfirm,cerrarConfirm,
  isoLocal,estadoRes,pctRes,cmpRes,ultimoPorKpi,nombreEsp,llenarSelect,conActual,areasTodas,errorArchivo
};
})();
