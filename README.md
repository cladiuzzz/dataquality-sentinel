# DataQuality Sentinel

**DataQuality Sentinel** es una aplicación web **100% client-side** construida con **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS**, **SheetJS (`xlsx`)** y **Recharts** para auditar, diagnosticar y limpiar archivos `.csv` y `.xlsx` antes de cargarlos a **Power BI**, **SQL** o un **ERP**.

Todos los cálculos ocurren íntegramente en la memoria del navegador: **costo $0 de backend** y **privacidad total** (ningún registro financiero, operativo o corporativo sale del equipo del usuario).

---

## Problema de Negocio

En proyectos de Business Intelligence, ingeniería de datos y migraciones ERP, más del 60% de los fallos de carga o métricas inconsistentes en dashboards nacen en hojas de cálculo fuente con errores silenciosos:

- **Duplicados exactos y claves repetidas** que inflan totales en modelos estrella de Power BI.
- **Valores nulos disfrazados** con placeholders de texto (`"N/A"`, `"-"`, `"null"`, `"N.A."`) que rompen conversiones de tipo en Power Query o SQL `BULK INSERT`.
- **Fechas mixtas o inexistentes** (`32/13/2026`, `2026-02-30`, `DD/MM/YYYY` mezclado con `MM/DD/YYYY`) que producen errores de parseo o meses invertidos.
- **Números contaminados y outliers estadísticos** (`"$1,250.00"`, `"450 USD"`, `"12 uds"`, costos negativos o picos atípicos) que distorsionan KPIs y promedios.
- **Categorías fragmentadas** (`"Mecanica"`, `"mecánica "`, `"MECANICA"`) que duplican barras y filtros en reportes gerenciales.

DataQuality Sentinel permite detectar estos problemas en segundos, simular reglas de limpieza en tiempo real y descargar un archivo limpio + reporte ejecutivo listo para compartir.

---

## Arquitectura

```text
src/
├── app/
│   ├── layout.tsx                  # Tipografías (Space Grotesk, Geist, Geist Mono) y metadata
│   ├── globals.css                 # Sistema visual oscuro Aether Systems y tokens Tailwind v4
│   └── page.tsx                    # Punto de entrada principal
├── components/
│   ├── SentinelDashboard.tsx       # Orquestador de estado y recálculo en vivo (useMemo)
│   ├── Header.tsx                  # Barra superior, badge de privacidad 100% local y accesos rápidos
│   ├── DropzoneHero.tsx            # Carga drag & drop (.csv/.xlsx) + botón dataset de ejemplo
│   ├── KpiGrid.tsx                 # 4 tarjetas KPI con deltas en tiempo real
│   ├── CleaningRulesPanel.tsx      # Checkboxes interactivos de limpieza y exportación
│   ├── AuditCharts.tsx             # Gráficos Recharts (Completitud horizontal + Distribución de errores)
│   ├── ColumnDiagnosticsTable.tsx  # Diagnóstico por columna con ejemplos de filas expandibles
│   └── FindingsExplorer.tsx        # Bitácora paginada y filtrable de hallazgos por fila
└── lib/
    └── auditor/
        ├── types.ts                # Contratos TypeScript de auditoría, perfiles y reglas
        ├── dateUtils.ts            # Validador estricto de calendario y detección DMY/MDY/ISO
        ├── parser.ts               # Lectura local de .csv/.xlsx/.xls vía SheetJS
        ├── sampleGenerator.ts      # Generador determinista de ~1,500 órdenes con anomalías reales
        ├── analyzer.ts             # Motor estadístico e inferencia de tipos en memoria
        ├── cleaner.ts              # Motor de transformación y re-auditoría en vivo
        ├── exporter.ts             # Exportador Excel multi-hoja (.xlsx) y Reporte HTML autocontenido
        └── index.ts                # Barrel export del motor
```

---

## Reglas de Detección y Scoring

### 1. Motor de Detección (`src/lib/auditor/analyzer.ts`)
- **Inferencia automática de tipo por columna**: identifica `ID / Clave`, `Fecha`, `Numérico`, `Categoría`, `Booleano` y `Texto`.
- **Duplicados**: detecta filas duplicadas exactas (firma completa de registro) y duplicados por columna clave (`ID`).
- **Nulos y Placeholders**: detecta celdas vacías, `null`, `N/A`, `N.A.`, `-`, `--`, `none`, `#N/A`, `TBD`, `sin dato`.
- **Fechas Mixtas e Inválidas**: valida estrictamente días reales por mes y años bisiestos (rechaza `2026-02-30` o `32/13/2026` sin el rollover silencioso de `Date`), e identifica mezclas de `DD/MM/YYYY`, `MM/DD/YYYY` e `ISO`.
- **Outliers Estadísticos e Integridad Numérica**: detecta números con texto/moneda incrustado y evalúa outliers combinando **rango intercuartílico (IQR: Q1 − 1.5·IQR / Q3 + 1.5·IQR)**, **Z-Score (|z| > 3.0)** y valores negativos atípicos en columnas de costo/cantidad/monto.
- **Consistencia de Formato y Categorías**: agrupa variantes eliminando tildes, espacios duplicados y diferencias de mayúsculas/minúsculas para proponer la forma canónica dominante.

### 2. Score de Salud de Datos (0–100%)
Compuesto por 5 dimensiones ponderadas:
- **Completitud (25%)**
- **Unicidad / Libre de duplicados (20%)**
- **Validez y estandarización de fechas (20%)**
- **Integridad numérica / Outliers (15%)**
- **Consistencia de formato y texto (20%)**

Clasificación de severidad:
- **Óptimo**: `>= 85%`
- **Revisión**: `65% – 84.9%`
- **Crítico**: `< 65%`

### 3. Exportaciones
- **Excel Limpio Multi-Hoja (`.xlsx`)**:
  - `Datos_Limpios`: tabla depurada lista para importar en Power BI, SQL o ERP.
  - `Filas_Con_Errores`: trazabilidad fila a fila con severidad, columna afectada, valor original y sugerencia.
  - `Resumen_Auditoria`: comparativa de KPIs antes/después, reglas aplicadas y diagnóstico por columna.
- **Reporte HTML Autocontenido (`.html`)**: archivo único sin dependencias externas con estilos adaptados para pantalla y `@media print` para imprimir a PDF o enviar por correo.

---

## Ejecución en Local

### Requisitos
- Node.js 18+ (probado con Node.js 24)
- npm 9+

### Instalación y arranque
```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000) en tu navegador.

### Validación de calidad de código y build de producción
```bash
npx tsc --noEmit
npm run lint
npm run build
```
