/* semilla-dsa.js — carga el organigrama real de la DSA como especialistas */
(function(){
"use strict";
const PERSONAL=[
  {codigo:"DSA-01",nombres:"Hugo",apellidos:"Espetia Huamanga",correo:"",area:"Dirección",cargo:"Director de Servicios Académicos"},
  {codigo:"DSA-02",nombres:"Betzabeth Rosa",apellidos:"Garcia Vigil",correo:"",area:"Dirección",cargo:"Secretaria"},
  {codigo:"DSA-03",nombres:"Erika",apellidos:"Canal Muñoz",correo:"",area:"Unidad de Procesos Técnicos",cargo:"Jefe de la Unidad de Procesos Técnicos"},
  {codigo:"DSA-04",nombres:"Paul Mario",apellidos:"Pérez Castilla",correo:"",area:"Unidad de Procesos Técnicos",cargo:"Técnico en Soporte Académico"},
  {codigo:"DSA-05",nombres:"Nicaise Yuliana",apellidos:"Cornejo",correo:"",area:"Unidad de Procesos Técnicos",cargo:"Especialista en Soporte de Matrículas Especiales",obs:"Apellido completo por confirmar"},
  {codigo:"DSA-06",nombres:"Humberto Elias",apellidos:"Gutiérrez",correo:"",area:"Unidad de Procesos Técnicos",cargo:"Especialista en Homologación y Convalidación",obs:"Apellido completo por confirmar"},
  {codigo:"DSA-07",nombres:"Alex Ramon",apellidos:"Palomino Pumachapi",correo:"",area:"Unidad de Procesos Técnicos",cargo:"Especialista en Emisión y Soporte de Documentos Académicos"},
  {codigo:"DSA-08",nombres:"Roy Jesus",apellidos:"Lovon Muñoz",correo:"",area:"Unidad de Procesos Técnicos",cargo:"Técnico en Emisión de Documentos Académicos"},
  {codigo:"DSA-09",nombres:"GianCarlo",apellidos:"Arostegui Aragon",correo:"",area:"Unidad de Registro Central y Estadística Académica",cargo:"Especialista en Registro y Estadística Académica"},
  {codigo:"DSA-10",nombres:"Karla Sofia",apellidos:"Mollepaza Amaut",correo:"",area:"Unidad de Registro Central y Estadística Académica",cargo:"Técnico de Registro Central",estado:"Inactivo",obs:"Plaza disponible"}
];
async function seed(){
  const existentes=new Set((await DB.all("especialistas")).map(e=>String(e.codigo).toLowerCase()));
  let nuevos=0;
  for(const p of PERSONAL){
    if(existentes.has(p.codigo.toLowerCase()))continue;
    await DB.add("especialistas",{codigo:p.codigo,nombres:p.nombres,apellidos:p.apellidos,correo:p.correo,
      area:p.area,cargo:p.cargo,estado:p.estado||"Activo",fechaRegistro:"2026-12-22",obs:p.obs||""});
    nuevos++;
  }
  // asegura las áreas del organigrama en la configuración
  const cfg=await DB.all("configuraciones");const o={};cfg.forEach(r=>o[r.clave]=r.valor);
  const areas=new Set([...(o.areas||App.cfg.areas||[]),...PERSONAL.map(p=>p.area)]);
  await DB.put("configuraciones",{clave:"areas",valor:[...areas]});
  await DB.log("crear","Organigrama DSA cargado: "+nuevos+" especialistas nuevos.");
  await Notify.push("Personal DSA cargado",nuevos+" registros agregados (omitidos duplicados por código)","exito");
  await App.reload();
  if(window.Esp)await Esp.render();
  if(window.Dash)Dash.render();
}
window.DSA={seed,total:PERSONAL.length};
})();
