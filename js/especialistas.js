/* especialistas.js — CRUD + filtros + asignación de KPI */
(function(){
"use strict";
let cache=[];
async function render(){
  cache=await DB.all("especialistas");
  KPI.llenarSelect(KPI.$("#espArea"),await KPI.areasTodas(),"Todas las áreas");
  const kpis=await DB.all("indicadores");
  const q=KPI.$("#espSearch").value.trim().toLowerCase();
  const fa=KPI.$("#espArea").value, fe=KPI.$("#espEstado").value;
  const tb=KPI.$("#tblEsp tbody");tb.innerHTML="";
  const rows=cache.filter(e=>{
    if(q&&!((e.nombres+" "+(e.apellidos||"")+" "+(e.codigo||"")).toLowerCase().includes(q)))return false;
    if(fa&&e.area!==fa)return false;if(fe&&e.estado!==fe)return false;return true;
  }).sort((a,b)=>String(a.nombres).localeCompare(String(b.nombres)));
  KPI.$('[data-empty="tblEsp"]').classList.toggle("hidden",rows.length>0);
  for(const e of rows){
    const n=kpis.filter(k=>k.especialistaId===e.id).length;
    const tr=document.createElement("tr");
    [e.codigo,(e.nombres+" "+(e.apellidos||"")).trim(),e.correo,e.area,e.cargo].forEach(t=>{const td=document.createElement("td");td.textContent=t||"—";tr.appendChild(td);});
    const te=document.createElement("td");te.appendChild(KPI.badge(e.estado||"Activo"));tr.appendChild(te);
    const tk=document.createElement("td");tk.textContent=n;tr.appendChild(tk);
    const ta=document.createElement("td");ta.className="actions";
    const mk=(t,fn,cls="btn btn-sm btn-outline")=>{const b=document.createElement("button");b.className=cls;b.textContent=t;b.addEventListener("click",()=>fn(e));ta.appendChild(b);};
    mk("Ver",v=>viewEsp(v));mk("Editar",v=>formEsp(v));mk("KPIs",v=>assignKpi(v));
    mk("Eliminar",async v=>{if(await KPI.confirmDlg("Eliminar especialista","Se eliminará a "+(v.nombres||"")+". Los KPI asociados quedarán sin asignar.")){await DB.del("especialistas",v.id);
      for(const k of(await DB.all("indicadores")).filter(k=>k.especialistaId===v.id)){k.especialistaId="";await DB.put("indicadores",k);}
      await DB.log("eliminar","Especialista eliminado: "+v.codigo);await Notify.push("Registro eliminado","Especialista "+v.codigo,"aviso");render();if(window.Dash)Dash.render();}},"btn btn-sm btn-outline");
    tr.appendChild(ta);tb.appendChild(tr);
  }
}
function formEsp(e){
  const isNew=!e;e=e||{codigo:"",nombres:"",apellidos:"",correo:"",area:(App.cfg.areas||[])[0]||"",cargo:"",estado:"Activo",fechaRegistro:KPI.isoLocal()};
  App.openModal(isNew?"Nuevo especialista":"Editar especialista",(body,close)=>{
    body.innerHTML="";
    const f=document.createElement("form");f.className="form";
    const grid=(fields)=>{const g=KPI.el("div","grid-2");fields.forEach(x=>g.appendChild(x));return g;};
    const fld=(label,input)=>{const d=KPI.el("div","field");const l=KPI.el("label",null,label);d.appendChild(l);d.appendChild(input);return d;};
    const inp=(id,val,type="text",req=false)=>{const i=document.createElement("input");i.className="input";i.id=id;i.type=type;i.value=val||"";if(req)i.required=true;return i;};
    const cCod=fld("Código *",inp("mCod",e.codigo,"text",true));
    const cNom=fld("Nombres *",inp("mNom",e.nombres,"text",true));
    const cApe=fld("Apellidos",inp("mApe",e.apellidos));
    const cCor=fld("Correo electrónico",inp("mCor",e.correo,"email"));
    const sArea=document.createElement("select");sArea.className="input";sArea.id="mArea";
    KPI.conActual(App.cfg.areas||[],e.area).forEach(a=>{const o=document.createElement("option");o.value=a;o.textContent=a;if(a===e.area)o.selected=true;sArea.appendChild(o);});
    const cCar=fld("Cargo",inp("mCar",e.cargo));
    const sEst=document.createElement("select");sEst.className="input";["Activo","Inactivo"].forEach(x=>{const o=document.createElement("option");o.value=x;o.textContent=x;if(x===e.estado)o.selected=true;sEst.appendChild(o);});
    f.append(grid([cCod,cNom]),grid([cApe,cCor]),grid([fld("Área",sArea),cCar]),grid([fld("Estado",sEst),fld("Fecha de registro",inp("mFec",e.fechaRegistro||KPI.isoLocal(),"date"))]));
    const row=KPI.el("div","row");const ok=KPI.el("button","btn btn-primary","Guardar");ok.type="submit";
    const no=KPI.el("button","btn btn-ghost","Cancelar");no.type="button";no.addEventListener("click",close);
    row.append(ok,no);f.appendChild(row);
    f.addEventListener("submit",async ev=>{
      ev.preventDefault();
      const v={codigo:KPI.$("#mCod",f).value.trim(),nombres:KPI.$("#mNom",f).value.trim(),apellidos:KPI.$("#mApe",f).value.trim(),correo:KPI.$("#mCor",f).value.trim(),area:sArea.value,cargo:KPI.$("#mCar",f).value.trim(),estado:sEst.value,fechaRegistro:KPI.$("#mFec",f).value};
      if(!v.codigo||!v.nombres){Notify.toast("Completa código y nombres","err");return;}
      if(v.correo&&!KPI.isValidEmail(v.correo)){Notify.toast("Correo electrónico inválido","err");return;}
      const all=await DB.all("especialistas");
      if(all.some(x=>x.codigo.toLowerCase()===v.codigo.toLowerCase()&&x.id!==e.id)){Notify.toast("El código ya existe","err");return;}
      if(isNew){await DB.add("especialistas",v);await DB.log("crear","Especialista creado: "+v.codigo);}
      else{Object.assign(e,v);await DB.put("especialistas",e);await DB.log("actualizar","Especialista actualizado: "+v.codigo);}
      await Notify.push(isNew?"Especialista registrado":"Especialista actualizado",v.codigo+" — "+v.nombres,"exito");
      close();render();if(window.Dash)Dash.render();
    });
    body.appendChild(f);
  });
}
async function viewEsp(e){
  const kpis=(await DB.all("indicadores")).filter(k=>k.especialistaId===e.id);
  App.openModal("Especialista "+(e.codigo||""),(body,close)=>{
    const w=KPI.el("div");const p=KPI.el("p","muted");
    p.textContent=(e.nombres+" "+(e.apellidos||"")).trim()+" · "+(e.cargo||"—")+" · "+(e.area||"—")+" · "+(e.correo||"sin correo");
    const h=KPI.el("h4",null,"Indicadores asignados ("+kpis.length+")");
    const ul=KPI.el("div");kpis.forEach(k=>{const d=KPI.el("p","muted small");d.textContent=k.codigo+" — "+k.nombre;ul.appendChild(d);});
    if(!kpis.length){const d=KPI.el("p","muted small","Sin indicadores asignados.");ul.appendChild(d);}
    const row=KPI.el("div","row");const b=KPI.el("button","btn btn-outline","Cerrar");b.addEventListener("click",close);row.appendChild(b);
    w.append(p,h,ul,row);body.appendChild(w);
  });
}
async function assignKpi(e){
  const kpis=await DB.all("indicadores");
  const esps=await DB.all("especialistas");
  App.openModal("Asignar KPI a "+(e.nombres||""),(body,close)=>{
    const w=KPI.el("div");
    w.appendChild(KPI.el("p","muted small",kpis.length?"Mantén Ctrl para elegir varios. Si un KPI ya tiene responsable, al elegirlo pasará a esta persona.":"Aún no hay indicadores registrados."));
    const s=document.createElement("select");s.className="input";s.multiple=true;s.size=Math.min(8,Math.max(4,kpis.length));
    kpis.forEach(k=>{const o=document.createElement("option");o.value=k.id;const due=k.especialistaId&&k.especialistaId!==e.id&&esps.find(x=>x.id===k.especialistaId);o.textContent=k.codigo+" — "+k.nombre+(due?" (actual: "+KPI.nombreEsp(due)+")":"");if(k.especialistaId===e.id)o.selected=true;s.appendChild(o);});
    w.appendChild(s);
    const row=KPI.el("div","row");row.style.marginTop=".7rem";
    const ok=KPI.el("button","btn btn-primary","Guardar asignación");ok.addEventListener("click",async()=>{
      const sel=new Set(Array.from(s.selectedOptions).map(o=>o.value));
      for(const k of kpis){const should=sel.has(k.id);const has=k.especialistaId===e.id;
        if(should&&!has){k.especialistaId=e.id;await DB.put("indicadores",k);}else if(!should&&has){k.especialistaId="";await DB.put("indicadores",k);}}
      await DB.log("actualizar","Asignación de KPI actualizada para "+e.codigo);
      await Notify.push("Asignación guardada",e.codigo,"exito");
      close();render();if(window.Dash)Dash.render();
    });
    const no=KPI.el("button","btn btn-ghost","Cerrar");no.addEventListener("click",close);
    row.append(ok,no);w.appendChild(row);body.appendChild(w);
  });
}
async function init(){
  KPI.$("#btnNewEsp").addEventListener("click",()=>formEsp(null));
  KPI.$("#btnSeedDsa").addEventListener("click",async()=>{
    if(!await KPI.confirmDlg("Cargar personal DSA","Se agregarán las 10 personas del organigrama de la Dirección de Servicios Académicos. Los códigos ya existentes se omiten.","Cargar"))return;
    await window.DSA.seed();
  });
  KPI.$("#espSearch").addEventListener("input",KPI.debounce(render,200));
  KPI.$("#espArea").addEventListener("change",render);KPI.$("#espEstado").addEventListener("change",render);
  await render();
}
window.Esp={init,render};
})();
