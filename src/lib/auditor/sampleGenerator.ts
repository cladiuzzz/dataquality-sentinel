import { DataRow, ParsedDataset } from "./types";

function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Generates ~1,500 realistic industrial purchase & maintenance order rows
 * with intentional, realistic data quality anomalies for demonstrating
 * DataQuality Sentinel's detection and cleaning capabilities.
 */
export function generateSampleDataset(targetRows = 1500): ParsedDataset {
  const rand = createSeededRandom(20260417);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];

  const headers = [
    "OC_ID",
    "Fecha_Orden",
    "Fecha_Entrega",
    "Planta",
    "Area_Tecnica",
    "Proveedor",
    "Prioridad",
    "Cantidad",
    "Costo_Unitario_USD",
    "Monto_Total_USD",
    "Estado_Aprobacion",
    "Responsable",
  ];

  const plantas = ["Planta Norte", "Planta Sur", "Planta Central", "Planta Pacífico"];
  const plantaDirtyVariants: Record<string, string[]> = {
    "Planta Norte": ["planta norte ", "PLANTA NORTE", " Planta Norte"],
    "Planta Sur": ["planta sur", "PLANTA SUR  ", "Planta  Sur"],
    "Planta Central": ["planta central", "PLANTA CENTRAL "],
    "Planta Pacífico": ["Planta Pacifico", "planta pacífico ", "PLANTA PACIFICO"],
  };

  const areas = [
    "Mecánica",
    "Eléctrica",
    "Instrumentación",
    "Automatización",
    "Confiabilidad",
  ];
  const areaDirtyVariants: Record<string, string[]> = {
    Mecánica: ["Mecanica", "mecánica ", "MECANICA", " Mecánica"],
    Eléctrica: ["Electrica", "eléctrica ", "ELECTRICA", " Eléctrica"],
    Instrumentación: ["Instrumentacion", "INSTRUMENTACION", "instrumentación "],
    Automatización: ["Automatizacion", "AUTOMATIZACION ", " automatización"],
    Confiabilidad: ["confiabilidad", "CONFIABILIDAD ", " Confiabilidad"],
  };

  const proveedores = [
    "ABB Industrial",
    "Siemens Energy",
    "SKF Rodamientos",
    "Festo Neumática",
    "Schneider Electric",
    "Emerson Process",
    "Atlas Copco",
    "Caterpillar Parts",
    "Rockwell Automation",
    "Honeywell Industrial",
  ];

  const prioridades = ["Alta", "Media", "Baja", "Crítica"];
  const prioridadDirtyVariants: Record<string, string[]> = {
    Alta: ["ALTA", "alta ", " Alta"],
    Media: ["MEDIA ", "media"],
    Baja: ["BAJA", " baja"],
    Crítica: ["Critica", "CRITICA", "crítica "],
  };

  const estados = ["Aprobada", "Pendiente", "En Revisión", "Rechazada"];
  const estadoDirtyVariants: Record<string, string[]> = {
    Aprobada: ["aprobada ", "APROBADA"],
    Pendiente: ["PENDIENTE", " pendiente"],
    "En Revisión": ["En Revision", "EN REVISION ", "en revisión"],
    Rechazada: ["RECHAZADA", "rechazada "],
  };

  const responsables = [
    "Carlos Mendoza",
    "Valeria Rojas",
    "Andrés Castellanos",
    "Sofía Herrera",
    "Diego Paredes",
    "Camila Vargas",
    "Javier Morales",
    "Lucía Navarro",
    "Fernando Quispe",
    "Paula Benítez",
  ];

  const placeholders = ["N/A", "-", "null", "", "N.A."];
  const invalidDates = [
    "32/13/2026",
    "2026-02-30",
    "2026-04-31",
    "2025-02-29",
    "15/14/2026",
    "fecha_pendiente",
  ];

  const baseCount = targetRows - 45; // Reserve 45 rows for exact & ID duplicates
  const rows: DataRow[] = [];

  for (let i = 1; i <= baseCount; i++) {
    const idNum = String(i).padStart(4, "0");
    const ocId = `OC-2026-${idNum}`;

    // Generate valid base order date between Jan 2026 and Nov 2026
    const month = Math.floor(rand() * 11) + 1;
    const maxDay = month === 2 ? 28 : [4, 6, 9, 11].includes(month) ? 30 : 31;
    const day = Math.floor(rand() * maxDay) + 1;
    const year = 2026;

    // Order date anomalies: mostly ISO, ~8% mixed DMY/MDY, ~2.8% invalid dates, ~1.5% null
    let fechaOrden: string | null = `${year}-${pad2(month)}-${pad2(day)}`;
    const dateRoll = rand();
    if (dateRoll < 0.028) {
      fechaOrden = pick(invalidDates);
    } else if (dateRoll < 0.075) {
      fechaOrden = `${pad2(day)}/${pad2(month)}/${year}`; // DD/MM/YYYY
    } else if (dateRoll < 0.11) {
      // Unambiguous MDY when day > 12
      const mdyDay = day > 12 ? day : Math.min(28, day + 13);
      fechaOrden = `${pad2(month)}/${pad2(mdyDay)}/${year}`; // MM/DD/YYYY
    } else if (dateRoll < 0.125) {
      fechaOrden = pick(["N/A", "-", ""]);
    }

    // Delivery date: +5 to +25 days
    const deliveryDateObj = new Date(Date.UTC(year, month - 1, day + Math.floor(rand() * 20) + 5));
    const dY = deliveryDateObj.getUTCFullYear();
    const dM = deliveryDateObj.getUTCMonth() + 1;
    const dD = deliveryDateObj.getUTCDate();
    let fechaEntrega: string | null = `${dY}-${pad2(dM)}-${pad2(dD)}`;
    const delRoll = rand();
    if (delRoll < 0.045) {
      fechaEntrega = pick(placeholders);
    } else if (delRoll < 0.062) {
      fechaEntrega = pick(["2026-02-30", "31/04/2026", "32/13/2026"]);
    } else if (delRoll < 0.115) {
      fechaEntrega = `${pad2(dD)}/${pad2(dM)}/${dY}`;
    }

    // Planta with occasional whitespace / case anomalies
    const basePlanta = pick(plantas);
    let planta: string = basePlanta;
    if (rand() < 0.07) {
      planta = pick(plantaDirtyVariants[basePlanta]);
    } else if (rand() < 0.015) {
      planta = pick(["N/A", ""]);
    }

    // Area_Tecnica with intentional case/accent/whitespace variants
    const baseArea = pick(areas);
    let area: string = baseArea;
    if (rand() < 0.16) {
      area = pick(areaDirtyVariants[baseArea]);
    } else if (rand() < 0.02) {
      area = pick(["null", "-", ""]);
    }

    // Proveedor with occasional missing/placeholders or whitespace
    let proveedor: string = pick(proveedores);
    const provRoll = rand();
    if (provRoll < 0.055) {
      proveedor = pick(placeholders);
    } else if (provRoll < 0.095) {
      proveedor = ` ${proveedor}  `;
    }

    // Prioridad
    const basePrio = pick(prioridades);
    let prioridad: string = basePrio;
    if (rand() < 0.09) {
      prioridad = pick(prioridadDirtyVariants[basePrio]);
    } else if (rand() < 0.015) {
      prioridad = "-";
    }

    // Cantidad: typical 1 to 35
    const baseQty = Math.floor(rand() * 34) + 1;
    let cantidad: number | string = baseQty;
    const qtyRoll = rand();
    if (qtyRoll < 0.018) {
      // Statistical outlier (negative or huge spike)
      cantidad = rand() < 0.4 ? -Math.floor(rand() * 12 + 2) : Math.floor(rand() * 420 + 280);
    } else if (qtyRoll < 0.052) {
      // Number with embedded text
      cantidad = rand() < 0.5 ? `${baseQty} uds` : `${baseQty} piezas`;
    } else if (qtyRoll < 0.072) {
      cantidad = pick(["N/A", "null", ""]);
    }

    // Costo_Unitario_USD: typical 60 to 1850
    const baseCost = Math.round((60 + rand() * 1790) * 100) / 100;
    let costoUnitario: number | string = baseCost;
    const costRoll = rand();
    if (costRoll < 0.022) {
      // Extreme outlier detected by IQR / Z-score
      costoUnitario =
        rand() < 0.25
          ? -Math.round((150 + rand() * 600) * 100) / 100
          : Math.round((24000 + rand() * 98000) * 100) / 100;
    } else if (costRoll < 0.068) {
      // Embedded currency text
      const formatted = baseCost.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      costoUnitario =
        rand() < 0.5 ? `$${formatted}` : `${baseCost.toFixed(2)} USD`;
    } else if (costRoll < 0.095) {
      costoUnitario = pick(["-", "N/A", ""]);
    }

    // Monto_Total_USD
    const numericQty = typeof cantidad === "number" ? cantidad : baseQty;
    const numericCost = typeof costoUnitario === "number" ? costoUnitario : baseCost;
    let montoTotal: number | string = Math.round(numericQty * numericCost * 100) / 100;
    const totalRoll = rand();
    if (totalRoll < 0.03) {
      montoTotal = pick(["N/A", "-", "null"]);
    } else if (totalRoll < 0.058) {
      montoTotal = `USD ${Math.abs(Number(montoTotal)).toFixed(2)}`;
    }

    // Estado_Aprobacion
    const baseEstado = pick(estados);
    let estado: string = baseEstado;
    if (rand() < 0.08) {
      estado = pick(estadoDirtyVariants[baseEstado]);
    } else if (rand() < 0.02) {
      estado = "-";
    }

    // Responsable
    let responsable: string = pick(responsables);
    const respRoll = rand();
    if (respRoll < 0.065) {
      responsable = pick(placeholders);
    } else if (respRoll < 0.11) {
      responsable = `  ${responsable} `;
    }

    rows.push({
      OC_ID: ocId,
      Fecha_Orden: fechaOrden,
      Fecha_Entrega: fechaEntrega,
      Planta: planta,
      Area_Tecnica: area,
      Proveedor: proveedor,
      Prioridad: prioridad,
      Cantidad: cantidad,
      Costo_Unitario_USD: costoUnitario,
      Monto_Total_USD: montoTotal,
      Estado_Aprobacion: estado,
      Responsable: responsable,
    });
  }

  // Inject 25 exact duplicate rows distributed across the dataset
  for (let d = 0; d < 25; d++) {
    const srcIdx = Math.floor(rand() * (baseCount - 50)) + 10;
    const clone: DataRow = { ...rows[srcIdx] };
    const insertAt = Math.min(rows.length, srcIdx + Math.floor(rand() * 120) + 5);
    rows.splice(insertAt, 0, clone);
  }

  // Inject 20 duplicate IDs (same OC_ID, slightly different amount/status)
  for (let d = 0; d < 20; d++) {
    const srcIdx = Math.floor(rand() * (baseCount - 60)) + 20;
    const clone: DataRow = {
      ...rows[srcIdx],
      Estado_Aprobacion: pick(["Pendiente", "En Revisión", "Aprobada"]),
      Cantidad: Math.floor(rand() * 20) + 2,
    };
    const insertAt = Math.min(rows.length, srcIdx + Math.floor(rand() * 150) + 12);
    rows.splice(insertAt, 0, clone);
  }

  const approxBytes = rows.length * 142;

  return {
    headers,
    rows,
    metadata: {
      fileName: "ordenes_compra_mantenimiento_2026.xlsx",
      fileSizeBytes: approxBytes,
      sheetName: "Ordenes_Mantenimiento",
      loadedAt: new Date().toISOString(),
      source: "sample",
    },
  };
}
