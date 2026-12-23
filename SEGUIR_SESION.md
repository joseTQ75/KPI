# Sesión KPI — Punto de continuación

Fecha: 22/12/2026. Estado: todo compilado y probado en este entorno.

## Lo que hay
- `app-kpi/index.html`: app simple sin instalación. Cargo con 9 puestos incrustados, Nombre completo, periodos 2026-I a 2030-II, pestañas Llenar KPIs y Sitio de subidos.
- `sistema-kpi/`: Next.js 14 + TS + Tailwind + NextAuth + Prisma + Recharts. Compila (`npm run build` OK), `tsc` limpio, 22 tests vitest OK.
- Datos reales: 9 cargos, 71 indicadores desde los docx. Seed en `prisma/seed.ts`.
- Usuarios prueba: `npm run seed:users` → admin@uac.local/admin123, especialistas esp123.

## Cómo seguir (en tu PC con Postgres)
1. `.env` desde `.env.example` con tu `DATABASE_URL` y `NEXTAUTH_SECRET`.
2. `npm install` → `npx prisma migrate dev --name init` → `npm run seed` → `npm run seed:users` → `npm run dev`.
3. Abrir `http://localhost:3000`.

## Pendiente conocido
- Correr migrate + seeds (aquí no hay servidor Postgres).
- Revisión visual del dashboard en móvil.
- Cuando Gabriela entregue los KPIs identificados, actualizar `kpis.json` o los docx y re-seed.
- Reporte PDF limitado a 300 filas; modo oscuro básico; evidencias en carpeta local `uploads/`.

## Archivos clave
- Dashboard: `sistema-kpi/src/app/page.tsx` · Auth: `src/lib/auth.ts` · Cálculos: `src/lib/cumplimiento.ts`
- APIs: `src/app/api/{especialistas,kpis,resultados,import,evidencias,reportes,usuarios,notificaciones,revisiones,me,plantilla}`
- Páginas: especialistas, indicadores, resultados, resultados/nuevo, importar, evidencias, reportes, revisiones, historial, notificaciones, usuarios, login.
