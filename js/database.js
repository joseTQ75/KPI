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
/* Los archivos de evidencias son ArrayBuffer y JSON los convertiría en {}: se guardan como base64 en el respaldo. */
function aB64(buf){const u=new Uint8Array(buf);let s="";for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s);}
function deB64(b){const s=atob(b),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u.buffer;}
/* Una escritura solo se da por buena al completar la transacción (detecta falta de espacio). */
function escribir(stores,fn){return open().then(d=>new Promise((res,rej)=>{
  const t=d.transaction(stores,"readwrite");let err=null;
  t.oncomplete=()=>res(true);t.onabort=t.onerror=()=>rej(err||t.error||new Error("No se pudo guardar en el navegador."));
  try{fn(t);}catch(e){err=e;t.abort();}
}));}
const api={
  stores:STORES,
  add(store,v){const now=new Date().toISOString();if(!v.id&&store!=="configuraciones")v.id=KPI.uid(store.slice(0,3));v.creado=v.creado||now;v.actualizado=now;return escribir(store,t=>t.objectStore(store).add(v)).then(()=>v);},
  put(store,v){v.actualizado=new Date().toISOString();return escribir(store,t=>t.objectStore(store).put(v)).then(()=>v);},
  get(store,key){return open().then(d=>new Promise((res,rej)=>{const q=d.transaction(store,"readonly").objectStore(store).get(key);q.onsuccess=()=>res(q.result||null);q.onerror=()=>rej(q.error);}));},
  all(store){return open().then(d=>new Promise((res,rej)=>{const q=d.transaction(store,"readonly").objectStore(store).getAll();q.onsuccess=()=>res(q.result||[]);q.onerror=()=>rej(q.error);}));},
  del(store,key){return open().then(d=>new Promise((res,rej)=>{const t=d.transaction(store,"readwrite");t.objectStore(store).delete(key);t.oncomplete=()=>res(true);t.onerror=()=>rej(t.error);}));},
  clear(store){return open().then(d=>new Promise((res,rej)=>{const t=d.transaction(store,"readwrite");t.objectStore(store).clear();t.oncomplete=()=>res(true);t.onerror=()=>rej(t.error);}));},
  async exportJSON(){const o={app:"sistema-kpi",version:1,fecha:new Date().toISOString(),data:{}};for(const s of STORES)o.data[s]=await api.all(s);
    o.data.evidencias=o.data.evidencias.map(e=>{const{contenido,...r}=e;return contenido instanceof ArrayBuffer?{...r,contenidoB64:aB64(contenido)}:r;});return o;},
  async importJSON(obj){
    if(!obj||obj.app!=="sistema-kpi"||!obj.data)throw new Error("Respaldo inválido: estructura no reconocida.");
    for(const s of STORES){if(obj.data[s]&&!Array.isArray(obj.data[s]))throw new Error("Respaldo inválido: colección '"+s+"' corrupta.");}
    // Se prepara todo antes y se escribe en UNA transacción: si algo falla, los datos actuales quedan intactos.
    const datos={};
    for(const s of STORES)datos[s]=(obj.data[s]||[]).map(r=>{
      if(s!=="evidencias"||!r.contenidoB64)return r;
      const{contenidoB64,...x}=r;return{...x,contenido:deB64(contenidoB64)};
    });
    await escribir(STORES,t=>{for(const s of STORES){const o=t.objectStore(s);o.clear();datos[s].forEach(r=>o.put(r));}});
  },
  async log(tipo,detalle){try{await api.add("historial",{tipo,detalle,fecha:new Date().toISOString()});}catch(_){}}
};
window.DB=api;
})();
