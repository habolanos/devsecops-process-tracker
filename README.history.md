# Historial de Cambios

Historial completo de versiones y cambios del DevSecOps Process Tracker.

## 📊 Versiones Recientes

| Fecha | Versión | Descripción |
|-------|---------|-------------|
| 2026-12-07 | **3.0.6** | **Fix Docker build — `PrismaClient` no exportado**: El build Docker fallaba en `next build` con `Module '"@prisma/client"' has no exported member 'PrismaClient'`. Causa: el Dockerfile hace `npm install -g npm@latest` (npm 12.x) y npm ≥11.19 **bloquea lifecycle scripts** no listados en `allowScripts` — el `postinstall` de `@prisma/client` (que dispara `prisma generate`) no corría y el cliente nunca se generaba (en local pasaba desapercibido porque `node_modules/.prisma` era stale de abril). Cambios: (1) `Dockerfile` stage `builder` — `RUN npx prisma generate` explícito tras `COPY nextjs_space ./` (la schema no existe en el stage `deps`, así que el postinstall no podía generar ahí de todos modos). (2) `package.json` — `allowScripts` con los 8 paquetes cuyos install scripts son necesarios (`@prisma/client`, `@prisma/engines`, `prisma`, `esbuild` ×2, `sharp`, `unrs-resolver`, `es5-ext`), aprobados vía `npm install-scripts approve`. Verificado: `npx prisma generate` regenera `node_modules/.prisma/client` y `tsc --noEmit` ya no reporta `lib/db.ts`. |
| 2026-12-07 | **3.0.5** | **Fix CI — Playwright 1.65.2 con soporte Ubuntu 26.04**: GitHub/Azure migraron `ubuntu-latest` a Ubuntu 26.04 y Playwright 1.59.1 no lo reconoce (`Cannot install dependencies for ubuntu26.04-x64` / `Playwright does not support chromium`), rompiendo el job E2E con `npx playwright install --with-deps chromium`. Solución: upgrade de `playwright` y `@playwright/test` de `^1.59.1`/`^1.40.0` a `^1.65.2` (el soporte de `ubuntu26.04-x64/-arm64` llegó en Playwright 1.61.0 — PR microsoft/playwright#41025). Los runners conservan `ubuntu-latest` — no se requiere pin de SO. `package-lock.json` regenerado vía `npm install`; `npx playwright test --list` valida config y descubrimiento de los 13 tests E2E. Bitbucket Pipelines (`node:24-slim`, Debian) también se beneficia de la misma versión. |
| 2026-12-05 | **3.0.4** | **BPMN Generator — fix layout "remontado" + escalera zigzag**: Los diagramas BPMN salían con líneas diagonales cruzando todo el pool por encima de las tareas, etiquetas de eventos solapadas y texto desbordado. Cambios en `lib/bpmn-generator.ts`: (1) Layout en **escalera zigzag en grupos de 3 lanes** — el `Start` del lane `i+1` queda debajo del `End` del lane `i` (mismo `x`, transición vertical limpia); el lane 4 reinicia al margen izquierdo y el patrón se repite. (2) **Aristas inter-fase ortogonales** — `addCrossLaneEdge`: vertical en cascada; dogleg de 4 waypoints por la banda de padding superior del lane destino (`CHANNEL_Y=30`) en resets de grupo — ninguna arista atraviesa elementos. (3) **Start/end events sin `name`** — el lane ya muestra la fase; elimina etiquetas duplicadas solapadas. (4) **Orden por `(activity.order, task.order)`** — las tareas de actividades ya no se entremezclan; `phase.tasks` directas van al final. (5) **IDs únicos por ocurrencia** — ids que colisionan tras `sanitizeId` (`task-1` vs `task_1`) o fases con id repetido reciben sufijos `_2`, `_3` evitando `dc:Bounds` sobreescritos e ids duplicados en el XML. +10 tests unitarios nuevos en `bpmn-generator.test.ts` (48 total): cascada, reset zigzag, ancho del pool, ruteo vertical/ortogonal, eventos sin nombre, orden por actividad y deduplicación de ids. Documentación: `README.bpmn.md` (Algoritmo de Layout + Changelog BPMN). |
| 2026-05-21 | **3.0.3** | **UserProfilePopover — slot-machine animation + continuous dice spin**: Efecto slot-machine en la grilla de héroes al ejecutar random: el foco (highlight ámbar con glow) salta de héroe en héroe con deceleración exponencial (30ms→180ms/paso) durante 1300ms, se detiene en el ganador 200ms y finaliza actualizando avatar + bounce pop. Dado gira 4 rotaciones completas (1440°) en 1500ms con `ease-out` (empieza rápido, desacelera al final). `HeroGrid` acepta `scanningId` prop: héroe activo recibe `ring-2 ring-amber-400 + glow shadow`, resto se atenúa al 40%. Avatar grande dispara `animate-avatar-pop` (bounce 0.5s) al aterrizar el ganador. `handleRandomize` movido antes del early return (fix regla de hooks). `randomizeHero` del store reemplazado por lógica local con `updateAvatar`. |
| 2026-05-21 | **3.0.2** | **UserProfilePopover — botón Random inline + animaciones**: Botón dado (Dices) movido como icono compacto **a la derecha del lápiz** de edición dentro del row de nombre (eliminado el botón full-width separado). Al ejecutar random: dado gira 360° con efecto bounce (`@keyframes dice-roll`) y el avatar grande hace pop de escala+rotación (`@keyframes avatar-pop`), ambas animaciones de 600-650ms en `globals.css`. `Button` shadcn reemplazado por `<button>` nativo en el save del modo edición (eliminado import). `useCallback` consolidado en el import de React. SVGs: confirmado que todos los avatares hero son SVGs inline — no se requieren archivos de imagen externos. |
| 2026-05-17 | **3.0.1** | **BPMN Studio — Token Simulation + YAML enriquecido + Editor YAML inline**: Integración de `bpmn-js-token-simulation` v0.39 como módulo adicional del editor BPMN. Botón **▶ Simular** (violeta) / **■ Detener** (ámbar) en `StudioToolbar` que activa/desactiva el modo simulación de tokens. Banner "Modo Simulación activo" en el canvas al activarse. `toggleSimulation` / `isSimulating` expuestos en `BpmnModelerHandle`. Declaración de tipos `types/bpmn-js-token-simulation.d.ts`. **Auto-sync configurable**: checkbox `Auto` en header de `YamlPreview` (off por defecto); el polling 800ms solo corre cuando está activo, eliminando carga continua de CPU. **YAML enriquecido**: `bpmn-to-yaml.ts` ahora emite siempre todos los campos del esquema con defaults visibles: `description` en tareas y fases, `type` explícito (standard/check/multicheck/export-excel/…), `evidence.description`, `completionAlert` con scaffold completo (severity/title/description/confirmLabel/cancelLabel), `variables: []` a nivel proceso. **Editor YAML inline**: `YamlPreview` modo lectura/edición — botón ✏️ `Editar` carga el YAML en `<textarea>` editable (Tab = 2 espacios, validación en tiempo real); botón `✅ Aplicar` guarda cambios al estado, `❌ Cancelar` descarta. `onYamlChange` prop en `YamlPreview` notifica cambios manuales al padre; Auto-sync y Sync se ocultan durante edición. |
| 2026-05-16 | **3.0.0** | **BPMN Studio Editor**: Nueva ruta `/studio` con editor visual BPMN bidireccional. Botón "Studio" en header del home. `BpmnModeler` (bpmn-js Modeler, SSR-off) con canvas editable, keyboard shortcuts, zoom in/out/fit. `YamlPreview` con sintaxis highlight, validación en tiempo real y botones copiar/descargar. `StudioToolbar` con acciones: Nuevo proceso, Importar BPMN XML, Cargar del catálogo, Exportar XML, Exportar YAML. `ImportXmlModal` con tabs paste/file (.bpmn/.xml). `CatalogModal` para cargar cualquier proceso del catálogo → convierte YAML→BPMN y lo abre en el editor. `lib/bpmn-to-yaml.ts`: transformador inverso BPMN XML → YAML (parseBpmnXml, bpmnToYaml, validateYamlString). Panel split redimensionable (react-resizable-panels). 27 nuevos tests unitarios en `bpmn-to-yaml.test.ts`. |
| 2026-05-04 | **2.1.7** | **Nuevo proceso: Gestión de Ambientes** (11 fases, 7 variables, 10 procesos en catálogo): Proceso completo para gestión y despliegue de ambientes cloud con flujo de 43.5–64.5 días. Responsables: Desarrollo, Arq Industria, Arq Nube, SCM/SRE, FinOps, Implementaciones Nube. Fases: 1-Análisis y Definición de Solicitud (prerrequisitos DOD), 2-Certificación de Arquitectura (9d), 3-Arq Nube y Estimación de Costos (3–16d) con form+outputVars (costoMin, costoMax, proveedor), 4-Solicitud de Infraestructura (0.5d), 5-Validación de Documentación (1.5d) con retorno a F4, 6-Validación ID Presupuesto FinOps (7d) con rechazo crítico, 7-Kickoff de Proyecto (0.3d), 8-Solicitud IDM Multicloud (0.2d), 9-Implementación/Despliegue (11–16d) con dynamic-list+outputVar, 10-Validación de Despliegue (1d) con retorno a F9, 11-Gestión de Configuración (10–20d). 5 `completionAlert` (info/warning/critical). Variables: id_presupuesto, centro_costo, sponsor, id_iniciativa, nombre_division, arq_industria, arq_cloud. Ícono `cloud` (sky-600) agregado al icon map. Posición 4 en index.json. Test unitario `gestion-ambientes-yaml.test.ts` (38 aserciones). |
| 2026-04-30 | **2.1.6** | **Fix E2E Playwright `load-process.spec.ts`**: El test `should load process from template and display tasks` fallaba porque asumía que la primera tarjeta de plantilla siempre era "Auditoría de Seguridad IT". Tras agregar los 3 procesos PR al inicio de `index.json`, la primera posición cambió a "Pull Request develop & QA". Se reemplazó el selector `.first()` por un filtro `.filter({ hasText: /Auditoría/ })` para localizar la plantilla objetivo por contenido de texto en lugar de depender del orden del array. Esto hace el test robusto ante reordenamientos futuros del catálogo de procesos. |
| 2026-04-30 | **2.1.5** | **CodeQL fixes (GitHub Advanced Security)**: Dos sugerencias aplicadas. 1) `detail-table-input.tsx`: eliminado import no usado `Label` desde `@/components/ui/label` — el componente nunca se renderiza, las columnas usan `<th>` directo. 2) `cell-export.test.ts` mock `setCell`: eliminado guard redundante `value === undefined` — CodeQL detectó dead code porque `applyCellSource` pre-filtra `undefined` antes de invocar el mock, por lo que ese brazo nunca se evalúa en los tests. Comentario del mock actualizado a "Adapted from" con justificación de la divergencia respecto al `setCell` real de `excel-generator.ts`. 6/6 tests de `cell-export` pasan. |
| 2026-04-30 | **2.1.4** | **3 nuevos procesos PR (Servicio SCM) + Avatares Marvel reducidos a 12**: Tres plantillas YAML nuevas para el proceso de Integración de Código (PRs) del servicio SCM: `pr-develop-qa.yaml` (PR destino develop & QA, 45m), `pr-release-version.yaml` (PR destino Release-{version} con creación desde master, 1h), `pr-master-scm.yaml` (PR destino master con validación rollback y datos para nota de instalación, 1h30m). Cada proceso modela las 3 fases del flujo SCM: c1-Validación (DOD, Branch Strategy, Políticas, Versionamento, CI/CD pipes, Config File), c2-Ejecución (Creación PR, Validación PR.CI, Integración, Despliegue/Release), c3-Resultado (Release CD Artifact, URL Release, prueba pod / nota de instalación). Iconos `git-branch`, `git-merge` y `file-spreadsheet` agregados al icon map de la página principal. **Avatares**: reducidos de 20 héroes mixtos (Marvel + DC + otros) a **12 héroes Marvel** exclusivos: Iron Man, Spider-Man, Capitán América, Thor, Hulk, Black Widow, Doctor Strange, Black Panther, Capitana Marvel, Wolverine, Scarlet Witch, Loki. Eliminados: Batman, Superman, Wonder Woman, Green Lantern, Aquaman, Star-Lord, Valkiria, Gru. Grid del selector cambiado de 5 a 4 columnas (3×4=12). Index.json actualizado con 9 procesos productivos. 13 YAMLs validados contra schema. |
| 2026-04-23 | **2.1.3** | **Detail Table + Cell Export + Sheets Architecture + Output Variables**: Nuevo tipo de tarea `detail-table` para capturar datos estructurados por item en formato tabla. Tipos de columna: `boolean`, `date`, `list`, `text`, `computed-text`. Componente `DetailTableInput` con tabla responsive, validación de campos requeridos. Exportación Excel `kind: detail-table` con mapeo `columns` + `startRow`. Labels con sintaxis `#CELL#` resueltos desde template Excel. **Nuevo `kind: cell`**: exporta cualquier campo de cualquier tarea a una celda Excel específica usando dot-notation path. **Refactorización mayor: arquitectura `sheets[]`** en `ProcessExportMappings`. Eliminados campos planos y `export.sheet`. Todo se agrupa en `sheets: ExportSheetSection[]` con `sources: ExportSource[]`. Source kinds: `variables`, `static`, `time`, `process`, `comments`, `range`, `list`, `detail`, `form`, `checklist`, `detail-table`, `cell`. **Variables de salida de tareas (`outputVars`)**: cualquier tarea puede declarar `outputVars` que se escriben en `capturedVariables` al completarse. Tipos: `text`, `list`, `object`. Source: dot-notation path sobre TaskState (ej: `listData`, `evidence.text`). `mapTo` para extraer propiedad de cada item en listas. **`CapturedVariables` ahora soporta `string[]`** (Opción B). **`optionsFrom` en variables de proceso**: variable tipo `select` puede obtener opciones dinámicamente desde una `capturedVariable` que contenga una lista. **`sourceVar` en `detailTableConfig`**: alternativa a `sourceTaskId`, lee items desde una variable de proceso. **`kind: range`**: lee rango de celdas del template Excel y almacena en `capturedVariables`. Helper `colLetterToNumber`. 68 tests unitarios (23 output-vars + 45 previos).n `timestampColumn`/`nameColumn` (antes `dateColumn`/`activityColumn`). `mergeMappings` fusiona por nombre de hoja. `executeExportPlan` itera sheets[]. `resolveExportPlan` sin `sheet`. `task-card.tsx` y `word-generator.ts` leen sheet de `sheets[0].sheet`. 45 tests unitarios pasando. **Confirmación de cierre + consolidación documental**. *Feature:* bloque opcional `completionAlert` en cualquier tarea (`severity: info|warning|critical`, `title`, `description`, `confirmLabel`, `cancelLabel`), renderizado mediante `CompletionAlertDialog` con estilos derivados de `lib/alert-feedback.ts` (animaciones `pulse-once`/`pulse-strong`, respeto de `prefers-reduced-motion`, i18n `common.confirm` / `alert.completion.defaultTitle`). Integrado en `TaskCard` como gate previo al cierre; cancelar preserva el estado anterior. *Bugfixes:* estilos de botones de alerta — confirmar usa `bg-green-500 text-white` (uniforme con "Terminar tarea"), cancelar usa `bg-gray-*` según severidad; removido `buttonVariants()` de `AlertDialogAction/Cancel` para permitir estilos custom; fondo `bg-background` removido de `AlertDialogContent` para permitir `containerClass` por severidad. *Bugfix:* doble alerta al completar desde modal de evidencia — flag `completionAlertAlreadyConfirmed` propagado vía `onViewEvidence(taskId, alertAlreadyConfirmed)` desde `TaskCard` → `ActivityCard` → `page.tsx` → `EvidenceModal`; usa `useRef` (no `useState`) para acceso síncrono en callback. *Bugfix:* hydration mismatch en `page.tsx` — estado `mounted` + `suppressHydrationWarning`. *Bugfix:* favicon 404 — `icons: { icon: '/icon.svg' }` en metadata. *Bugfix:* timer auto-resume después de pausa manual — `wasManuallyPaused` ref resetea `hasAutoStarted` permitiendo re-auto-start en siguiente interacción. *Schema:* `schemas/process.schema.json` bump a **v1.1.0** (`$id` versionado, `$comment` con fecha de sync, patrón `Duration` alineado con `parseTimeString` — añade decimales y `s`, elimina `d` no soportado, patrón `Process.version` con SemVer completo incluyendo pre-release/build). *Datos:* armonización de IDs entre `data/processes/index.json` y YAMLs internos (sufijo `-2026`), propagación de `estimatedTime` y `hasVariables` a todas las entradas del catálogo, interfaces `ProcessTemplate` extendidas en `app/page.tsx` y `app/api/processes/route.ts`. *Docs:* reescritura integral de `README.md`, `README.dockerhub.md`, `README.process.md` y `README.bpmn.md`; nuevo diagrama **C4** (`docs/diagrams/c4-model.md`) con tres niveles (Context / Container / Component); reescritura de `arquitectura-sistema.md`, `flujo-proceso.md` y `flujo-datos.md`. *Testing:* 580+ tests unitarios pasando en 27 archivos (nuevos suites `completion-alert-dialog`, `alert-feedback` ampliado con `confirmButtonClass`/`cancelButtonClass`/`containerClass`, `task-card` doble alerta + `markInteractionStarted`, `process-timer-auto-start` auto-resume post-pause); `npm run validate:processes` valida los 10 YAMLs (6 productivos + 4 fixtures). |
| 2026-04-19 | **2.1.0** | **Motor Declarativo de Exportación Excel**: Nueva sección `process.export` a nivel de proceso YAML que define declarativamente cómo llenar un template `.xlsx` sin necesidad de código TypeScript específico. Permite agregar procesos con templates propios solo editando YAML. Componentes nuevos en `lib/excel-generator.ts`: `executeExportPlan` (motor genérico), `resolveExportPlan` (fusiona `process.export` con overrides de `task.exportConfig`), `interpolateExportTokens` (tokens `{today:FMT}`, `{now:FMT}`, `{process.*}`, `{vars.*}`, `{fecha}` legacy), `buildExportFilename` (sanea y garantiza `.xlsx`). Nuevos tipos en `lib/types.ts`: `ProcessExportConfig`, `ProcessExportMappings`, `ExportTaskSource` (kinds: `list`/`detail`/`form`/`checklist`). `yaml-parser.ts` valida `process.export`, referencias de celda (`^[A-Z]+[0-9]+$`) y que toda tarea `export-excel` tenga `templatePath` (propio o heredado). **Bugfixes**: `outputFilename` del YAML ahora se respeta (antes se ignoraba); eliminado el fallback silencioso hardcoded a `/templates/TEMPLATE_Checklist_Liberacion.xlsx` en `task-card.tsx`; falta de templatePath produce toast de error explícito. `release-checklist.yaml` migrado al nuevo formato como referencia canónica. Flujo legacy (`generateReleaseExcel` + `processToReleaseReport` + `EXCEL_CELL_MAP`) mantenido por compatibilidad con tests. `ExportExcelConfig` retro-compatible: `templatePath` ahora opcional, admite `mappings` e `inherit`. |
| 2026-04-17 | 2.0.5 | **User Profile & Author Identity**: Perfil de usuario opcional con avatares Marvel (10 superhéroes SVG inline: Iron Man, Spider-Man, Capitán América, Thor, Hulk, Black Widow, Doctor Strange, Black Panther, Capitana Marvel, Wolverine). Nombre aleatorio por defecto, personalizable vía popover en header. Store `user-profile-store.ts` con persistencia comprimida. `ProcessAuthor` en `ProcessState` capturado al cargar proceso. Export JSON incluye autor, import preserva autor original. Sección "Información del Ejecutor" en documento Word. Componentes: `marvel-avatars.tsx`, `user-profile-popover.tsx`. Integrado en headers de home y process page. |
| 2026-04-15 | 2.0.4 | **Footer Open Source + Links**: Badge "Código Abierto/Open Source" verde en footer con links al repositorio GitHub (`habolanos/devsecops-process-tracker`) y LinkedIn (`/in/habolanos`). Íconos `Github` y `Linkedin` de lucide-react. Traducciones i18n para footer. Footer rediseñado con layout flex responsive. |
| 2026-04-14 | 2.0.3 | **Docker Build Fix**: Eliminado archivo `.docker.labels` (valores sin comillas causaban `Process: not found`). Labels OCI hardcodeados directamente en `LABEL` instruction del Dockerfile. Resueltos 6 warnings `UndefinedVar` y error de shell sourcing. ARGs dinámicos (`BUILD_DATE`, `VCS_REF`, `VERSION`) permanecen configurables. |
| 2026-04-14 | 2.0.2 | **npm Deprecation Warnings Resolution**: Overrides de dependencias transitivas deprecadas. `glob@^13.0.0` reemplaza `glob@7.2.3` (elimina también `inflight@1.0.6`). `rimraf@^5.0.0` reemplaza `rimraf@2.7.1`. Warnings restantes sin reemplazo API-compatible: `whatwg-encoding`, `lodash.isequal`, `mumath`, `fstream` — seguros como dependencias transitivas. |
| 2026-04-14 | 2.0.1 | **Vercel Deployment Fix**: Corrección de error "No Output Directory named dist" en Vercel. `output: 'standalone'` removido del next.config.js por defecto (solo necesario para Docker). Agregado `NEXT_OUTPUT_STANDALONE=1` como env var condicional en Dockerfile. Creado `vercel.json` con buildCommand, installCommand y outputDirectory correctos para despliegue en Vercel. Build ahora funciona en ambos entornos: Vercel (default) y Docker (standalone). |
| 2026-04-08 | **2.0.0** | **Visualización BPMN Interactiva**: Vista de diagrama BPMN 2.0 generada automáticamente desde `ProcessState`. Toggle Lista/BPMN en header del proceso. Generador `lib/bpmn-generator.ts` que convierte el proceso en XML BPMN 2.0 con pool, lanes por fase, tareas tipadas (userTask/manualTask/serviceTask), sequence flows y coordenadas DI calculadas. Componente `bpmn-viewer.tsx` con: carga lazy (`ssr: false`) de `bpmn-js`, colores de estado por tarea (verde=completada, azul=seleccionada, amarillo=pendiente, gris=bloqueada), toolbar de zoom (in/out/fit), leyenda de estados, click en tarea → navega a lista y activa la tarea. 39 nuevos tests unitarios para `bpmn-generator.ts`. Bump de versión mayor por nueva funcionalidad de visualización de procesos. |
| 2026-04-07 | 1.29.6 | **Targeted Coverage Boost for Low-Coverage Modules**: Nuevos tests unitarios para elevar cobertura en módulos críticos. `sanitize.test.ts` agrega cobertura de `escapeHtml`, `sanitizeText`, `sanitizeUrl`, `sanitizeFilename`, `sanitizeRichText` y `useSanitizedValue`. `dynamic-link-button.test.tsx` cubre estados deshabilitado por variables, comportamiento `click`, auto-open con delay, click manual en `auto` y renderizado de `DynamicLinksList`. `detail-list-input.test.tsx` cubre estado sin items fuente, placeholders dinámicos, actualización de `detailData`, validación `maxLength`, estado `disabled` y mensaje de completitud. |
| 2026-04-06 | 1.29.5 | **Testing Coverage for New Features**: Cobertura de testing unitario para nuevas funcionalidades. excel-template-helper.test.ts: tests para getOffsetCell (offset de columnas, casos edge, nombres multi-letra). json-utils.test.ts: tests actualizados para importar/exportar dynamic-list (listData), detail-list (detailData), form (formData). Corrección de tests existentes para incluir campos requeridos de TaskExport (type, checkItems, references, dependencies, dynamicLinks, evidenceConfig). Exportación de getOffsetCell para testing |
| 2026-04-06 | 1.29.4 | **JSON Export Complete Fidelity**: Exportación JSON con 100% de fidelidad para todos los tipos de tareas. TaskExport actualizado con: exportConfig, listConfig, listData, detailConfig, detailData, formConfig, formData, references, dependencies, dynamicLinks, evidenceConfig. exportTask() exporta todos los datos de nuevos tipos. importTask() restaura todos los datos al importar. Ahora JSON exportado contiene toda la información de dynamic-list, detail-list y form tasks |
| 2026-04-06 | 1.29.3 | **Word Token Replacement Fix**: Reemplazo de tokens en labels de formularios para reporte Word. word-generator ahora usa replaceFormConfigTokens() para reemplazar #OFFSET-1# y #CELDA# con valores reales del Excel template antes de mostrar evidencia en Word. Obtiene templatePath de tarea export-excel en misma fase. Loop de tareas cambiado a for statement para soportar await. Ahora Word muestra valores de celdas en lugar de tokens literales |
| 2026-04-06 | 1.29.2 | **Word Report Evidence Fix**: Agregado soporte de evidencia para nuevos tipos de tareas en reporte Word. dynamic-list: muestra listData con items numerados. detail-list: muestra sourceItem + capturedText. form: muestra formData con labels de formConfig. Incluye tareas de activities (antes solo phase.tasks). Mensajes "No hay datos" para evidencia vacía. Fix de propiedad italics (de Paragraph a TextRun). word-generator.ts actualizado para manejar todos los tipos de evidencia |
| 2026-04-06 | 1.29.1 | **Cell Reference Tokens for Form Labels**: Tokens para reemplazar labels de formularios con valores del Excel template. Token `#OFFSET-1#`: referencia relativa a valueCell (una columna a la izquierda). Ejemplo: valueCell="F85" + label="#OFFSET-1#" → toma valor de E85. Token `#CELDA#`: referencia absoluta a celda. Ejemplo: label="#D85#" → toma valor de celda D85. Reemplazo en tiempo de renderizado al leer el template Excel. Archivo `excel-template-helper.ts` con funciones `replaceCellTokens()`, `getOffsetCell()`, `replaceFormConfigTokens()`. FormRenderer acepta `templatePath` y reemplaza tokens. task-card.tsx extrae templatePath de tarea export-excel |
| 2026-04-06 | 1.29.0 | **Form Task Type**: Nuevo tipo de tarea `form` para formularios con layout de columnas (grid 1-4 columnas). Características: campos de tipos text, number, email, date, time, datetime, boolean, textarea, image, select; layout configurable (vertical/grid) con gap; colSpan para campos que ocupan múltiples columnas; validación por campo (required, minLength, maxLength, pattern regex); evidencia tipo "form" (datos del formulario como evidencia); mapeo a Excel por fieldId → celda (F85-F87, S85-S87). Componentes `FormInput` y `FormRenderer`, acción `updateFormData` en store, configuración YAML `formConfig` con `layout` y `fields`. Interfaces `FormFieldConfig`, `FormLayoutConfig`, `FormFieldValue` |
| 2026-04-06 | 1.28.0 | **Detail List Task Type**: Nuevo tipo de tarea `detail-list` para capturar texto detallado por cada item de una tarea `dynamic-list`. Características: referencia por ID a tarea fuente (sourceTaskId), renderizado dinámico de inputs por cada item, validación de completitud, mapeo a Excel (F5-F13 para lista, B47-B56/B60-B69/B72-B81 para detalles repetidos en 3 secciones). Componente `DetailListInput`, acción `updateDetailData` en store, configuración YAML `detailConfig`. Interface `DetailItem`, actualización de `processToReleaseReport` para extracción de datos |
| 2026-04-06 | 1.27.0 | **Performance Optimization & Evidence Flow**: Optimización de checkboxes usando Immer para mutaciones eficientes (sin recrear árbol de objetos), debounce de 1 segundo en localStorage (evita compresión LZ-string en cada click), React.memo en TaskCard/ActivityCard para evitar re-renders innecesarios, useCallback para funciones estables. UI mejorada: "Terminar Tarea" en lugar de "Marcar como Completada", botones "Guardar" y "Terminar Tarea" visibles directamente para dynamic-list/multicheck (sin "Ver Detalles"). Botón "Guardar": muestra toast para texto, abre modal para imagen. Botón "Terminar Tarea": abre modal si requiere evidencia (text/image/both) y required=true |
| 2026-04-06 | 1.26.0 | **Dynamic List Task Type**: Nuevo tipo de tarea `dynamic-list` para capturar listas de items (repositorios, componentes, URLs, etc.). Características: parsing automático por separadores (coma, punto y coma, salto de línea), validación de mínimo/máximo items, detección de duplicados, UI con textarea + chips eliminables. Componente `DynamicListInput`, acción `updateListData` en store, configuración YAML `listConfig`. Tests unitarios incluidos. Proceso `release-checklist.yaml` actualizado con tarea de ejemplo |
| 2026-04-06 | 1.25.0 | **Process Page Layout Refactor**: Header fijo con contenido scrollable. Nombre del proceso y tabs de fases en misma línea para optimizar espacio. Barra de progreso global en formato horizontal (label + barra + porcentaje en una línea). Botones del timer restaurados con texto visible. Tamaños de texto unificados (proceso y fase: text-xl) |
| 2026-04-06 | 1.24.0 | **Estimated Time & Semaphore Colors**: Nuevo campo `estimatedTime` en templates YAML (formato legible: "2h", "30m", "1h30m"). Timer con colorimetría semáforo: 🟢 verde (0-60%), 🟡 amarillo (60-100%), 🔴 rojo (>100%). Indicador de estado con mensaje y porcentaje. Funciones `parseTimeString()` y `getTimeStatus()` en helpers. Templates actualizados con tiempos estimados |
| 2026-04-06 | 1.23.0 | **Fixes & Performance**: Timer auto-start mejorado (funciona con procesos resumidos), botón "Volver al inicio" pausa el timer, animación barra de progreso GitHub corregida (position absolute, overflow-hidden), optimización de rendimiento con selectores Zustand individuales para evitar re-renders, fix botones anidados en ProcessTabs |
| 2026-04-06 | 1.22.0 | **Global Progress Indicator**: Implementación de indicador de progreso global estilo GitHub (barra azul delgada) que aparece durante operaciones de carga/exportación. Store global loading-store para rastrear operaciones activas. Integrado en layout.tsx y componentes existentes (exportaciones, carga de plantillas/archivos). Tests: 11 unitarios para store, 4 unitarios para componente, 6 E2E Playwright |
| 2026-04-06 | 1.21.0 | **Auto-start Process Timer**: Timer del proceso se inicia automáticamente en primera interacción del usuario (clic en tarea/cambio de fase). Flag hasStartedInteraction en store para rastrear interacción. Tests: 11 nuevos tests en store-timer.test.ts, 5 tests en process-timer-auto-start.test.ts |
| 2026-04-06 | 1.21.0 | **Security Vulnerabilities Fixed**: Resolución completa de vulnerabilidades npm (minimatch CVE-2026-27903/27904, brace-expansion CVE-2026-33750, picomatch CVE-2026-33671/33672, tar CVE-2026-29786/31802) mediante overrides en package.json (minimatch@3.1.4, brace-expansion@1.1.13, picomatch@4.0.4, tar@7.5.11) compatibles con ESLint, actualización de npm en Dockerfile, migración a Alpine 3.21.5 en base image Docker. Vulnerabilidades en npm global (brace-expansion, picomatch) ignoradas en .trivyignore ya que no son explotables en runtime. Trivy scan: 0 vulnerabilidades en Alpine y paquetes npm de la aplicación |
| 2026-04-04 | 1.20.0 | **Docker Hub Metadata & Cleanup**: Actualización automática de descripción, overview y categorías en Docker Hub, cleanup de imágenes antiguas preservando solo versión semver en Docker Hub y GHCR, fix API GHCR para paquetes de usuario |
| 2026-04-04 | 1.19.0 | **CI/CD Fixes**: Fix Node.js 24 warnings, Dockerfile ARG declarations para BUILD_DATE/VCS_REF/VERSION, CodeQL v4 upgrade, FORCE_JAVASCRIPT_ACTIONS_TO_NODE24, simplificación de tags Docker (solo semver sin major/minor aliases) |
| 2026-04-02 | 1.13.1 | **Fix CI/CD y Tests**: Migración ESLint de `next lint` a ESLint CLI, permisos SARIF corregidos (`security-events: write`), CodeQL actualizado a v4, coverage tests aumentado a 127 tests (67% coverage), tipos corregidos en json-utils.ts, script Abacus AI eliminado por seguridad |
| 2026-04-02 | 1.13.0 | **CI/CD con GitHub Actions**: Workflows completos (CI, Release, Docker), Semantic Versioning automático, Conventional Commits, CodeQL SAST, Trivy scanning, Docker multi-arch con Cosign signing, SBOM (SPDX/CycloneDX), SLSA Level 3 attestations, health check endpoint |
| 2026-04-02 | 1.12.0 | **Task Types y Clipboard**: Soporte para 3 tipos de tareas (`standard`, `check`, `multicheck`), validación de checkItems requeridos/opcionales, clipboard paste (Ctrl+V) para imágenes, botón "Terminar Tarea" en modal, ActivityCard con imágenes y links dinámicos, i18n actualizado |
| 2026-04-02 | 1.11.0 | **Activities y Subprocesses**: Nuevo nivel jerárquico `activities` entre phases y tasks, soporte para `subprocesses` como referencias a procesos externos (GitHub/URL/local), subprocess-loader para carga dinámica, sidebar expandible con actividades, i18n para nuevos componentes |
| 2026-04-01 | 1.10.0 | **Modo Dark/Light**: Toggle Sol/Luna en header, soporte sistema operativo, variables CSS HSL semánticas, ThemeProvider (next-themes), migración completa de colores en páginas y componentes |
| 2026-04-01 | 1.9.0 | **Gestión de Procesos Múltiples**: Process Tabs en header, Command Palette (Ctrl+P), sección "Procesos en Curso" con tarjetas visuales estilo templates. Iconografía de estados, barras de progreso, acciones rápidas. Session store con Zustand y persistencia comprimida |
| 2026-03-31 | 1.8.0 | **Seguridad y Performance Pro**: Validación Zod en APIs, Rate Limiting, Sanitización XSS, Persistencia comprimida (lz-string), Manejo de errores centralizado, Virtualización de listas (@tanstack/react-virtual), Sistema Optimistic Updates |
| 2026-03-31 | 1.7.1 | **Análisis Pro v2**: Reporte completo de arquitectura y UX con 30+ mejoras priorizadas (ver `outcome/ARCHITECTURE_UX_ANALYSIS_v2.md`) |
| 2026-03-31 | 1.7.0 | **Mejoras Pro**: Error Boundary global, accesibilidad ARIA, lazy loading modales, sistema Toast, optimización Zustand, skeletons |
| 2026-03-31 | 1.6.2 | **UI Compactación**: Tarjetas de tareas y sidebar más compactos, reducción ~30% espacio vertical |
| 2026-03-31 | 1.6.1 | **Bugfix**: Tiempos correctos en exports, imágenes con proporciones preservadas en Word |
| 2026-03-30 | 1.6.0 | **Process Timer**: Start/Pause para tracking de tiempo, múltiples sesiones, reporte de tiempos en Word |
| 2026-03-29 | 1.5.0 | Tests E2E con Playwright, modo local base64 para imágenes, 0 vulnerabilidades, actualización Next.js 15.5.14 |
| 2026-03-27 | 1.4.1 | Generación automática de template JSON basado en variables |
| 2026-03-27 | 1.4.0 | Configuración DevOps con auto-fill de variables |
| 2026-03-27 | 1.3.0 | Nuevo proceso `pull-request-validation.yaml` (6 fases, 21 tareas) |
| 2026-03-27 | 1.2.0 | Variables de proceso y links dinámicos parametrizables |
| 2026-03-27 | 1.1.0 | Procesos precargados, API `/api/processes` |
| 2026-03-01 | 1.0.0 | Versión inicial con carga YAML/JSON, evidencias, exportación Word |

---

## 📈 Estadísticas de Versiones

- **Total de versiones**: 46+
- **Última release**: 2.1.7 (2026-05-04)
- **Próxima (Unreleased)**: confirmación de cierre + consolidación documental (2026-04-21)
- **Primer lanzamiento**: 1.0.0 (2026-03-01)
- **Periodo de desarrollo**: ~51 días
- **Promedio de versiones por semana**: ~6

---

## 🎯 Categorías de Cambios

### Features (feat)
- Tipos de tareas: dynamic-list, detail-list, detail-table, form
- Subprocesos externos
- Links dinámicos parametrizables
- Timer de proceso
- Modo dark/light
- Gestión multi-proceso

### Fixes (fix)
- Corrección de vulnerabilidades de seguridad
- Fix de timers y tiempos
- Corrección de UI y UX
- Fix de exportación Word

### Performance (perf)
- Optimización de Zustand con Immer
- Debounce en localStorage
- React.memo en componentes
- Virtualización de listas

### Documentation (docs)
- Diagramas de arquitectura y flujo
- Guías de procesos YAML
- Documentación Docker Hub
- Historial de cambios

### Testing (test)
- Tests unitarios (Vitest)
- Tests E2E (Playwright)
- Cobertura de código
- Tests de nuevos tipos de tareas

---

## 🔒 Seguridad

### Vulnerabilidades Resueltas
- CVE-2026-27903/27904 (minimatch)
- CVE-2026-33750 (brace-expansion)
- CVE-2026-33671/33672 (picomatch)
- CVE-2026-29786/31802 (tar)

### Medidas de Seguridad
- Trivy scanning en CI/CD
- CodeQL SAST analysis
- SBOM generation (SPDX/CycloneDX)
- SLSA Level 3 attestations
- Cosign signing de imágenes Docker

---

## 📊 Métricas de Calidad

### Cobertura de Tests
- **Tests Unitarios**: 545+ en 28 archivos (Vitest 4)
- **Tests E2E**: 3 spec files (Playwright 1.59)
- **Validación de YAMLs**: 10/10 pasando contra `schemas/process.schema.json` (Ajv 8)

### Dependencias
- **Total de dependencias**: 50+
- **Dependencias directas**: 20+
- **Vulnerabilidades activas**: 0

### CI/CD
- **Workflows**: 3 (CI, Release, Docker)
- **Tiempo de build**: ~5-10 minutos
- **Success rate**: 95%+

---

## 📝 Notas de Lanzamiento

### Versiones Mayores (2.x.y)
- 2.0.0: Visor BPMN 2.0 interactivo
- 2.0.1–2.0.5: Fixes Vercel/Docker + User Profile
- 2.1.0: Motor declarativo de export Excel
- Unreleased: completionAlert + schema v1.2.0 + outputVars + optionsFrom + sourceVar + kind:range + docs overhaul + C4

### Versiones Mayores (1.x.0)
- 1.0.0: Versión inicial
- 1.1.0: Procesos precargados
- 1.2.0: Variables dinámicas
- 1.3.0: Nuevo proceso PR validation
- 1.4.0: Configuración DevOps
- 1.5.0: Tests E2E
- 1.6.0: Timer de proceso
- 1.7.0: Mejoras Pro
- 1.8.0: Seguridad y Performance Pro
- 1.9.0: Gestión multi-proceso
- 1.10.0: Modo Dark/Light
- 1.11.0: Activities y Subprocesses
- 1.12.0: Task Types y Clipboard
- 1.13.0: CI/CD con GitHub Actions
- 1.20.0: Docker Hub Metadata
- 1.21.0: Security Vulnerabilities Fixed
- 1.22.0: Global Progress Indicator
- 1.23.0: Fixes & Performance
- 1.24.0: Estimated Time & Semaphore Colors
- 1.25.0: Process Page Layout Refactor
- 1.26.0: Dynamic List Task Type
- 1.27.0: Performance Optimization & Evidence Flow
- 1.28.0: Detail List Task Type
- 1.29.0: Form Task Type
- 1.29.1: Cell Reference Tokens
- 1.29.2: Word Report Evidence Fix
- 1.29.3: Word Token Replacement Fix
- 1.29.4: JSON Export Complete Fidelity
- 1.29.5: Testing Coverage for New Features
- 1.29.6: Targeted Coverage Boost for Low-Coverage Modules

---

## 🚀 Roadmap

### Planeado
- Integración con bases de datos (Prisma)
- Autenticación (NextAuth)
- Más tipos de tareas
- Mejoras en UI/UX
- Integración con herramientas externas

---

**Última actualización:** 2026-05-04
**Versión del documento:** 1.3.0
