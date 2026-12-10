# AGI — Sistema de Agencia Gerontológica Integral

Monorepo npm workspaces:

- `apps/web` — Frontend SvelteKit 5 (adapter-static, rutas prerenderizadas; cada página necesita `+page.js` con `export const prerender = true`)
- `apps/api` — Backend Express + Supabase (service role). Todas las rutas `/api/*` requieren JWT (`requireUser`); roles en `perfiles.rol`: `admin` (directivo), `staff`, `cuidador`, `familiar`, `paciente`.
- `supabase/` — Scripts SQL a ejecutar manualmente en Supabase → SQL Editor (en orden: `schema.sql`, `schema-auth.sql`, `TODO-EN-UNO.sql`, `schema-*.sql`, y `schema-ece.sql`).

## Comandos

```bash
npm install                 # raíz (workspaces)
npm run build               # build web (estático) + check api
npm start                   # servidor único API + frontend en :3001
./iniciar.sh                # levanta API en :8080 y :3001 (screen)
```

## Módulo ECE (NOM-024-SSA3-2012)

- Backend: `apps/api/src/ece.js`, registrado en `apps/api/src/index.js` vía `registerEceRoutes(app, { supabase, supabaseAuth, requireUser, isAdmin })`.
- Tablas: `ece_expedientes`, `ece_registros` (inmutable al finalizar, trigger `ece_reg_inmutable`), `ece_adendas`, `ece_auditoria`, `ece_valoraciones`, `ece_planes`, `ece_documentos`, `ece_catalogos`, `ece_matriz_cumplimiento`. **Requiere ejecutar `supabase/schema-ece.sql`.**
- Frontend: `apps/web/src/routes/ece/+page.svelte` (panel, expediente por secciones, valoraciones, planes, documentos PDF/JSON/FHIR, bitácora y matriz para admin).
- Permisos: ámbito disciplinario derivado de `perfiles.profesion/especialidad` (`medico`, `enfermeria`, `psicologia`, `gerontologia`, `nutricion`, `trabajo_social`, `reha`, `cuidador`). Cuidadores solo ven/registran `observacion`. Staff sin disciplina capturada cae en `medico`.
- Firma: `POST /api/ece/registros/:id/finalizar` exige contraseña (verificada con Supabase Auth) + hash SHA-256 + timestamp + IP. Usuarios solo-Google deben definir contraseña (flujo de recuperación) para firmar.
- PDF: dependencia `pdfkit` en `apps/api`. Exportaciones: JSON (`/exportar`) y FHIR R4 básico (`/fhir`) — estructural, no certificado.
