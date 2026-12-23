/* database.js — IndexedDB vanilla (sin dependencias). DB: KPIManagementDB */
(function(){
"use strict";
const DB_NAME="KPIManagementDB", DB_VER=1;
const STORES=["especialistas","areas","indicadores","asignaciones","resultados","evidencias","importaciones","configuraciones","notificaciones","historial"];
let db=null;
function open(){
  return new Promise((resolve,reject)=>{
    if(db)return resolve(db);
    const req=indexedDB.open(DB_NAME,DB_VER);
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{db=req.result;resolve(db);};
    req.onupgradeneeded=e=>{
      const d=e.target.result;
      const mk=(n,key,idx=[])=>{let s;if(d.objectStoreNames.contains(n))s=e.target.transaction.objectStore(n);else s=d.createObjectStore(n,{keyPath:key});idx.forEach(([f,u])=>{try{if(!s.indexNames.contains(f))s.createIndex(f,f,{unique:!!u});}catch(_){}});};
      mk("especialistas","id",[["codigo",true],["area",false],["estado",false]]);
      mk("areas","id",[["nombre",true]]);
      mk("indicadores","id",[["codigo",true],["area",false],["especialistaId",false],["estado",false]]);
      mk("asignaciones","id",[["indicadorId",false],["especialistaId",false]]);
      mk("resultados","id",[["indicadorId",false],["especialistaId",false],["periodo",false],["fecha",false]]);
      mk("evidencias","id",[["indicadorId",false],["tipo",false]]);
      mk("importaciones","id",[["fecha",false]]);
      mk("configuraciones","clave",[]);
      mk("notificaciones","id",[["fecha",false],["leida",false]]);
      mk("historial","id",[["fecha",false],["tipo",false]]);
    };
  });
}
function tx(store,mode,fn){
  return open().then(d=>new Promise((resolve,reject)=>{
    const t=d.transaction(store,mode);const s=t.objectStore(store);
    const r=fn(s);t.oncomplete=()=>resolve(r&&r.result!==undefined?r.result:true);t.onerror=()=>reject(t.error);
  }));
}
const api={
  stores:STORES,
  add(store,v){return open().then(d=>new Promise((res,rej)=>{const t=d.transaction(store,"readwrite");const now=new Date().toISOString();if(!v.id&&store!=="configuraciones")v.id=KPI.uid(store.slice(0,3));v.creado=v.creado||now;v.actualizado=now;const q=t.objectStore(store).add(v);q.onsuccess=()=>res(v);q.onerror=()=>rej(q.error);}));},
  put(store,v){return open().then(d=>new Promise((res,rej)=>{const t=d.transaction(store,"readwrite");v.actualizado=new Date().toISOString();const q=t.objectStore(store).put(v);q.onsuccess=()=>res(v);q.onerror=()=>rej(q.error);}));},
  get(store,key){return open().then(d=>new Promise((res,rej)=>{const q=d.transaction(store,"readonly").objectStore(store).get(key);q.onsuccess=()=>res(q.result||null);q.onerror=()=>rej(q.error);}));},
  all(store){return open().then(d=>new Promise((res,rej)=>{const q=d.transaction(store,"readonly").objectStore(store).getAll();q.onsuccess=()=>res(q.result||[]);q.onerror=()=>rej(q.error);}));},
  del(store,key){return open().then(d=>new Promise((res,rej)=>{const t=d.transaction(store,"readwrite");t.objectStore(store).delete(key);t.oncomplete=()=>res(true);t.onerror=()=>rej(t.error);}));},
  clear(store){return open().then(d=>new Promise((res,rej)=>{const t=d.transaction(store,"readwrite");t.objectStore(store).clear();t.oncomplete=()=>res(true);t.onerror=()=>rej(t.error);}));},
  async exportJSON(){const o={app:"sistema-kpi",version:1,fecha:new Date().toISOString(),data:{}};for(const s of STORES)o.data[s]=await api.all(s);return o;},
  async importJSON(obj){
    if(!obj||obj.app!=="sistema-kpi"||!obj.data)throw new Error("Respaldo inválido: estructura no reconocida.");
    for(const s of STORES){if(obj.data[s]&&!Array.isArray(obj.data[s]))throw new Error("Respaldo inválido: colección '"+s+"' corrupta.");}
    for(const s of STORES){await api.clear(s);const rows=obj.data[s]||[];for(const r of rows){await api.put(s,r);}}
  },
  async log(tipo,detalle){try{await api.add("historial",{tipo,detalle,fecha:new Date().toISOString()});}catch(_){}}
};
window.DB=api;
})();
