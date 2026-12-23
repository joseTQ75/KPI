/* utils.js — utilidades globales, sin innerHTML con contenido no confiable */
(function(){
"use strict";
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const uid=(p="id")=>p+"_"+Date.now().toString(36)+"_"+Math.random().toString(36).slice(2,8);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmtNum=n=>{if(n===null||n===undefined||n===""||isNaN(Number(n)))return"—";return Number(n).toLocaleString("es-PE",{maximumFractionDigits:2});};
const fmtDate=d=>{if(!d)return"—";const x=new Date(d);if(isNaN(x))return esc(d);return x.toLocaleDateString("es-PE",{year:"numeric",month:"short",day:"numeric"});};
const fmtDT=d=>{if(!d)return"—";const x=new Date(d);if(isNaN(x))return esc(d);return x.toLocaleString("es-PE",{dateStyle:"short",timeStyle:"short"});};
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
  s.style.background=v>=100?"var(--ok)":v>=80?"var(--primary)":v>0?"var(--warn)":"var(--muted)";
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
  if(m===0)return{ok:false,pct:null,error:"La meta no puede ser cero (división entre cero)."};
  let pct;
  if(direccion==="menor"){
    if(r===0)return{ok:true,pct:m>0?200:0,dif:m};
    pct=(m/r)*100;
  }else{pct=(r/m)*100;}
  return{ok:true,pct:Math.round(pct*10)/10,dif:Math.round((r-m)*100)/100};
}
function estadoDe(pct,cfg){
  if(pct===null||pct===undefined||isNaN(Number(pct)))return"Pendiente";
  const ok=Number(cfg?.umbralCumplido??100),pr=Number(cfg?.umbralProceso??80);
  if(Number(pct)>=ok)return"Cumplido";
  if(Number(pct)>=pr)return"En proceso";
  return"Crítico";
}
let confirmResolve=null;
function confirmDlg(title,msg,okLabel="Eliminar"){
  setText($("#confirmTitle"),title);setText($("#confirmMsg"),msg);setText($("#confirmYes"),okLabel);
  $("#confirmOverlay").classList.remove("hidden");
  return new Promise(res=>{confirmResolve=res;});
}
function initConfirm(){
  $("#confirmNo").addEventListener("click",()=>{$("#confirmOverlay").classList.add("hidden");confirmResolve&&confirmResolve(false);});
  $("#confirmYes").addEventListener("click",()=>{$("#confirmOverlay").classList.add("hidden");confirmResolve&&confirmResolve(true);});
}
window.KPI={
  $,$$,uid,esc,fmtNum,fmtDate,fmtDT,fmtBytes,debounce,setText,el,badge,progressBar,kpiCell,
  downloadBlob,isValidEmail,calcCumplimiento,estadoDe,confirmDlg,initConfirm
};
})();
