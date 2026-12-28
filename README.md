# DataQuality Sentinel

**DataQuality Sentinel (v1.1)** es una aplicación web **100% client-side** construida con **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS**, **SheetJS (`xlsx`)** y **Recharts** para auditar, diagnosticar y limpiar archivos `.csv` y `.xlsx` antes de cargarlos a **Power BI**, **SQL** o un **ERP**.

Todos los cálculos ocurren íntegramente en la memoria del navegador: **costo $0 de backend** y **privacidad total** (ningún registro financiero, operativo o corporativo sale del equipo del usuario).

**Demo en producción:** https://dataquality-sentinel.vercel.app

---

## Problema de Negocio

En proyectos de Business Intelligence, ingeniería de datos y migraciones ERP, más del 60% de los fallos de carga o métricas inconsistentes en dashboards nacen en hojas de cálculo fuente con errores silenciosos:

- **Duplicados exactos y claves repetidas** que inflan totales en modelos estrella de Power BI.
- **Valores nulos disfrazados** con placeholders de texto (`"N/A"`, `"-"`, `"null"`, `"N.A."`) que rompen conversiones de tipo en Power Query o SQL `BULK INSERT`.
- **Fechas mixtas o inexistentes** (`32/13/2026`, `2026-02-30`, `DD/MM/YYYY` mezclado con `MM/DD/YYYY`) que producen errores de parseo o meses invertidos.
- **Números contaminados y outliers estadísticos** (`"$1,250.00"`, `"450 USD"`, `"12 uds"`, costos negativos o picos atípicos) que distorsionan KPIs y promedios.
- **Categorías fragmentadas** (`"Mecanica"`, `"mecánica "`, `"MECANICA"`) que duplican barras y filtros en reportes gerenciales.
- **Inconsistencias cruzadas entre columnas** (`Fecha_Entrega < Fecha_Orden` o `Monto_Total ≠ Cantidad × Costo_Unitario`) que pasan desapercibidas en validaciones por columna aislada.

---

## Funcionalidades Principales (v1.1)

- **Selector multi-hoja (`.xlsx`)**: carga todas las pestañas no vacías de un libro Excel y permite auditar cualquiera al instante sin volver a subir el archivo.
- **Dataset de prueba realista**: genera un libro de 2 hojas (`Ordenes_Mantenimiento` con 1,500 filas y `Catalogo_Proveedores` con 42 filas) con anomalías reales intencionales.
- **Validaciones cruzadas entre columnas**: detecta automáticamente reglas temporales (`Fecha_Entrega ≥ Fecha_Orden`) y aritméticas (`Monto_Total ≈ Cantidad × Costo_Unitario`).
- **Limpieza interactiva + Vista Previa Antes vs. Después**: activa/desactiva 6 reglas (duplicados, normalización de texto, fechas ISO, números con texto incrustado, imputación de nulos y recálculo aritmético) mientras ves subir el Score de Salud y auditas el diff exacto de cada celda y fila eliminada antes de exportar.
- **Exportaciones listas para BI y SQL**:
  - **Excel Limpio Multi-Hoja (`.xlsx`)**: `Datos_Limpios`, `Filas_Con_Errores` y `Resumen_Auditoria`.
  - **CSV Limpio (`.csv`)**: estándar RFC-4180 con BOM UTF-8 para Power BI y Excel.
  - **Script SQL `CREATE TABLE` (`.sql`)**: DDL inferido automáticamente para **PostgreSQL**, **SQL Server (T-SQL)** y **MySQL 8+** con tipos, longitudes, `NOT NULL` y `PRIMARY KEY` sugerida.
  - **Reporte HTML autocontenido (`.html`)**: estilizado y listo para imprimir a PDF o enviar por correo.
- **Suite de pruebas unitarias (Vitest)** cubriendo el motor de análisis, limpieza, parser multi-hoja y exportadores.

---

## Arquitectura

```text
src/
├── app/
│   ├── layout.tsx                  # Tipografías (Space Grotesk, Geist, Geist Mono) y metadata
│   ├── globals.css                 # Sistema visual oscuro Aether Systems y tokens Tailwind v4
│   └── page.tsx                    # Punto de entrada principal
├── components/
│   ├── SentinelDashboard.tsx       # Orquestador de estado, selector de hojas y reglas cruzadas
│   ├── Header.tsx                  # Barra superior, badge de privacidad 100% local y accesos rápidos
│   ├── DropzoneHero.tsx            # Carga drag & drop (.csv/.xlsx) + botón dataset de ejemplo
│   ├── KpiGrid.tsx                 # 4 tarjetas KPI con deltas en tiempo real
│   ├── CleaningRulesPanel.tsx      # Checkboxes interactivos de limpieza y barra de exportación
│   ├── BeforeAfterPreview.tsx      # Visor de diff Antes vs. Después de celdas y filas eliminadas
│   ├── SqlSchemaModal.tsx          # Generador interactivo SQL CREATE TABLE (PG / T-SQL / MySQL)
│   ├── AuditCharts.tsx             # Gráficos Recharts (Completitud horizontal + Distribución de errores)
│   ├── ColumnDiagnosticsTable.tsx  # Diagnóstico por columna con ejemplos de filas expandibles
│   └── FindingsExplorer.tsx        # Bitácora paginada y filtrable de hallazgos por fila
└── lib/
    └── auditor/
        ├── types.ts                # Contratos TypeScript de auditoría, perfiles, diffs y reglas
        ├── dateUtils.ts            # Validador estricto de calendario y detección DMY/MDY/ISO
        ├── parser.ts               # Lectura local multi-hoja de .csv/.xlsx/.xls vía SheetJS
        ├── sampleGenerator.ts      # Generador determinista multi-hoja (~1,500 órdenes + proveedores)
        ├── analyzer.ts             # Motor estadístico IQR/Z-score, inferencia y reglas cruzadas
        ├── cleaner.ts              # Motor de transformación, diff Antes/Después y re-auditoría en vivo
        ├── exporter.ts             # Exportadores Excel multi-hoja, CSV UTF-8, SQL DDL y HTML
        ├── index.ts                # Barrel export del motor
        └── __tests__/
            └── auditor.test.ts     # Pruebas unitarias con Vitest
```

---

## Reglas de Detección y Score de Salud

El **Score de Salud (0–100%)** combina 6 dimensiones ponderadas:

- **Completitud (22%)** — celdas válidas sin nulos ni placeholders (`N/A`, `-`, `null`, etc.)
- **Unicidad (18%)** — libre de duplicados exactos y por columna clave (`ID`)
- **Validez de Fechas (18%)** — calendario estricto y consistencia ISO `YYYY-MM-DD`
- **Integridad Numérica (14%)** — detección de outliers por **IQR (`Q1 − 1.5·IQR`, `Q3 + 1.5·IQR`)**, **Z-Score (`|z| > 3.0`)** y negativos atípicos
- **Consistencia de Formato (18%)** — espacios extra, variaciones de tildes/mayúsculas y números con texto incrustado
- **Reglas Cruzadas (10%)** — coherencia cronológica (`Fecha_Entrega ≥ Fecha_Orden`) y aritmética (`Monto_Total ≈ Cantidad × Costo_Unitario`)

Clasificación: **Óptimo** (`≥ 85%`), **Revisión** (`65% – 84.9%`), **Crítico** (`< 65%`).

---

## Ejecución en Local

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000) en tu navegador.

### Validación completa (Tests, Typecheck, Lint y Build)

```bash
npm test
npx tsc --noEmit
npm run lint
npm run build
```
