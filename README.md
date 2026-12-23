# Sistema de Gestión y Monitoreo de Indicadores KPI

Aplicación web estática (HTML + CSS + JS vanilla) con persistencia en **IndexedDB** (`KPIManagementDB`).
Sin backend. Compatible con GitHub Pages.

## Ejecutar localmente

La app usa rutas relativas y funciona servida por cualquier servidor estático
(los módulos son scripts clásicos, así que también abre con `file://`, pero
algunas librerías CDN requieren internet):

```bash
python -m http.server 8080
# abrir http://localhost:8080/
```

O con Node: `npx serve -l 8080 .`.

## Publicar en GitHub Pages

1. Sube todo el contenido de esta carpeta a un repositorio (rama `main`).
2. Settings → Pages → Deploy from branch → `main` / `/ (root)`.
3. Abre `https://usuario.github.io/repo/`.

No hay rutas absolutas ni backend; solo se necesitan los CDN
(Google Fonts, Lucide, Chart.js, SheetJS, jsPDF). Sin internet, la app
funciona salvo gráficos, iconos y Excel/PDF.

## Funcionalidades

Dashboard con 6 tarjetas y 5 gráficos, especialistas (CRUD + asignación),
KPI (CRUD + cálculo mayor/menor + umbrales), resultados con cálculo
automático, importación Excel con plantilla/mapeo/validación, evidencias
en IndexedDB (máx. 8 MB), reportes (Excel/CSV/PDF), historial,
notificaciones persistentes, configuración + respaldos JSON y modo demo.

## Limitaciones

- Datos solo en el navegador (IndexedDB); sin sincronización entre dispositivos.
- Sin autenticación real: el perfil es una simulación de demostración.
- Los respaldos JSON incluyen evidencias; archivos muy grandes pueden fallar.
- Excel/PDF/Chart.js/Lucide exigen conexión al CDN en el primer uso.

## Pruebas

- Abrir `http://localhost:8080/`, activar demo, verificar dashboard y gráficos.
- Crear/editar/eliminar especialista y KPI; registrar un resultado y ver el %.
- Importar la plantilla Excel; adjuntar una evidencia y descargarla.
- Generar un reporte y exportarlo; crear y restaurar un respaldo JSON.
- Recargar la página: los datos deben persistir.
