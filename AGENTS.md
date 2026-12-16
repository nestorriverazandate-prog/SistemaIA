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

## Gestión institucional (schema-gestion.sql)

- **Requiere ejecutar `supabase/schema-gestion.sql`**: tablas `departamentos`, `config_institucion`, `acceso_auditoria`; columna `perfiles.departamento_id`; rol `coordinador`; estado `baja` en pacientes.
- Endpoints: `/api/departamentos` (CRUD, escritura solo admin), `/api/configuracion` (GET autenticados, PATCH admin), `/api/auditoria` (GET admin).
- Páginas admin: `/usuarios` (aprobar/rechazar cuentas, roles, historial, eliminar), `/configuracion` (datos institucionales, departamentos, auditoría).
- Cuentas auto-registradas quedan `estado: 'pendiente'` hasta aprobación del directivo.
- Rol `coordinador`: acceso operativo tipo staff limitado a su `departamento_id` — directorio, pacientes, visitas, historial, exportación, notas e incidencias solo del personal de su departamento; no puede reasignar visitas a trabajadores de otros departamentos. Sin acceso al ECE clínico ni finanzas.
- Datos institucionales (`config_institucion`) alimentan PDFs del ECE, historia clínica imprimible, constancias y credenciales de personal.
- Auditoría general (`acceso_auditoria`): login, registro, cambios de perfil, pacientes, pagos y emergencias. El ECE mantiene su propia bitácora (`ece_auditoria`).
- Botón de pánico (`PanicButton.svelte` en Topbar): visible para todo usuario autenticado, detecta visita activa, comparte GPS, notifica a admins y escala a los 30 s.

## Plan de atención gerontológico (schema-planes.sql)

- **Requiere ejecutar `supabase/schema-planes.sql`**: tabla `plan_catalogo` (~72 intervenciones en 10 áreas, editable por admin vía `/api/plan-catalogo*`) y columnas `valoracion`/`evaluacion` (jsonb) en `ece_planes`.
- Componente `apps/web/src/lib/PlanAtencion.svelte` — integrado en la pestaña "Plan de atención" de `/expediente`. Valoración inicial, catálogo por áreas colapsables con buscador, sugerencias según valoración (manuales, nunca automáticas), detalle por intervención (objetivos, frecuencia, duración, responsable del equipo, prioridad, estado, seguimiento), evaluación de resultados, historial de versiones e impresión.
- Los planes se guardan en `ece_planes` (POST/PATCH `/api/ece/planes`, acepta `valoracion`/`evaluacion`); permisos: admin o ámbito `gerontologia`/`medico`; cada guardado crea versión con historial.
