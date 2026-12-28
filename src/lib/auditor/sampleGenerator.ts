import { DataRow, ParsedDataset, SheetContent } from "./types";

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

function generateSuppliersSheet(rand: () => number): SheetContent {
  const headers = [
    "Proveedor_ID",
    "Razon_Social",
    "Pais",
    "Categoria_Servicio",
    "Plazo_Pago_Dias",
    "Calificacion_SLA",
    "Estado",
  ];
  const baseSuppliers = [
    ["PRV-001", "ABB Industrial", "Alemania", "Automatización", 30, 96.5, "Activo"],
    ["PRV-002", "Siemens Energy", "Alemania", "Eléctrica", 45, 94.2, "Activo"],
    ["PRV-003", "SKF Rodamientos", "Suecia", "Mecánica", 30, 97.1, "Activo"],
    ["PRV-004", "Festo Neumática", "Alemania", "Instrumentación", 30, 92.8, "Activo"],
    ["PRV-005", "Schneider Electric", "Francia", "Eléctrica", 60, 95.0, "Activo"],
    ["PRV-006", "Emerson Process", "Estados Unidos", "Instrumentación", 45, 91.4, "Activo"],
    ["PRV-007", "Atlas Copco", "Suecia", "Mecánica", 30, 93.7, "Activo"],
    ["PRV-008", "Caterpillar Parts", "Estados Unidos", "Mecánica", 60, 90.2, "Activo"],
    ["PRV-009", "Rockwell Automation", "Estados Unidos", "Automatización", 45, 95.8, "Activo"],
    ["PRV-010", "Honeywell Industrial", "Estados Unidos", "Confiabilidad", 30, 92.1, "Activo"],
  ];

  const rows: DataRow[] = [];
  for (let i = 0; i < 42; i++) {
    const base = baseSuppliers[i % baseSuppliers.length];
    const id = `PRV-${String(i + 1).padStart(3, "0")}`;
    const isVariant = rand() < 0.2;
    const isNull = rand() < 0.08;
    const isOutlier = i === 14 || i === 29;

    rows.push({
      Proveedor_ID: i === 25 ? "PRV-005" : id,
      Razon_Social: isVariant ? ` ${String(base[1])}  ` : base[1],
      Pais: isNull ? "N/A" : isVariant ? String(base[2]).toUpperCase() : base[2],
      Categoria_Servicio: isVariant
        ? String(base[3])
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
        : base[3],
      Plazo_Pago_Dias: isOutlier ? 365 : isNull ? "-" : base[4],
      Calificacion_SLA: isOutlier ? -12 : isVariant ? `${base[5]}%` : base[5],
      Estado: i % 7 === 0 ? "activo " : base[6],
    });
  }

  return { name: "Catalogo_Proveedores", headers, rows };
}

/**
 * Generates a realistic multi-sheet workbook with:
 * - Sheet 1 (Ordenes_Mantenimiento): ~1,500 industrial purchase/maintenance orders with
 *   duplicates, nulls/placeholders, mixed/invalid dates, embedded numeric text, IQR/Z-score
 *   outliers, category casing/whitespace issues, AND cross-column inconsistencies.
 * - Sheet 2 (Catalogo_Proveedores): 42 supplier master rows to demonstrate multi-sheet auditing.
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

  const baseCount = targetRows - 45;
  const rows: DataRow[] = [];

  for (let i = 1; i <= baseCount; i++) {
    const idNum = String(i).padStart(4, "0");
    const ocId = `OC-2026-${idNum}`;

    const month = Math.floor(rand() * 10) + 2; // Feb..Nov so inverted delivery dates stay in 2026
    const maxDay = month === 2 ? 28 : [4, 6, 9, 11].includes(month) ? 30 : 31;
    const day = Math.floor(rand() * maxDay) + 1;
    const year = 2026;

    let fechaOrden: string | null = `${year}-${pad2(month)}-${pad2(day)}`;
    const dateRoll = rand();
    let orderDateCleanIso = true;
    if (dateRoll < 0.026) {
      fechaOrden = pick(invalidDates);
      orderDateCleanIso = false;
    } else if (dateRoll < 0.072) {
      fechaOrden = `${pad2(day)}/${pad2(month)}/${year}`;
    } else if (dateRoll < 0.105) {
      const mdyDay = day > 12 ? day : Math.min(28, day + 13);
      fechaOrden = `${pad2(month)}/${pad2(mdyDay)}/${year}`;
    } else if (dateRoll < 0.12) {
      fechaOrden = pick(["N/A", "-", ""]);
      orderDateCleanIso = false;
    }

    // Delivery date: normally +5 to +25 days; ~1.4% inverted (before order date!)
    const invertDelivery = orderDateCleanIso && rand() < 0.014;
    const offsetDays = invertDelivery
      ? -(Math.floor(rand() * 10) + 2)
      : Math.floor(rand() * 20) + 5;
    const deliveryDateObj = new Date(Date.UTC(year, month - 1, day + offsetDays));
    const dY = deliveryDateObj.getUTCFullYear();
    const dM = deliveryDateObj.getUTCMonth() + 1;
    const dD = deliveryDateObj.getUTCDate();
    let fechaEntrega: string | null = `${dY}-${pad2(dM)}-${pad2(dD)}`;

    if (!invertDelivery) {
      const delRoll = rand();
      if (delRoll < 0.042) {
        fechaEntrega = pick(placeholders);
      } else if (delRoll < 0.058) {
        fechaEntrega = pick(["2026-02-30", "31/04/2026", "32/13/2026"]);
      } else if (delRoll < 0.11) {
        fechaEntrega = `${pad2(dD)}/${pad2(dM)}/${dY}`;
      }
    }

    const basePlanta = pick(plantas);
    let planta: string = basePlanta;
    if (rand() < 0.07) {
      planta = pick(plantaDirtyVariants[basePlanta]);
    } else if (rand() < 0.015) {
      planta = pick(["N/A", ""]);
    }

    const baseArea = pick(areas);
    let area: string = baseArea;
    if (rand() < 0.16) {
      area = pick(areaDirtyVariants[baseArea]);
    } else if (rand() < 0.02) {
      area = pick(["null", "-", ""]);
    }

    let proveedor: string = pick(proveedores);
    const provRoll = rand();
    if (provRoll < 0.055) {
      proveedor = pick(placeholders);
    } else if (provRoll < 0.095) {
      proveedor = ` ${proveedor}  `;
    }

    const basePrio = pick(prioridades);
    let prioridad: string = basePrio;
    if (rand() < 0.09) {
      prioridad = pick(prioridadDirtyVariants[basePrio]);
    } else if (rand() < 0.015) {
      prioridad = "-";
    }

    const baseQty = Math.floor(rand() * 34) + 1;
    let cantidad: number | string = baseQty;
    const qtyRoll = rand();
    if (qtyRoll < 0.016) {
      cantidad = rand() < 0.4 ? -Math.floor(rand() * 12 + 2) : Math.floor(rand() * 420 + 280);
    } else if (qtyRoll < 0.05) {
      cantidad = rand() < 0.5 ? `${baseQty} uds` : `${baseQty} piezas`;
    } else if (qtyRoll < 0.068) {
      cantidad = pick(["N/A", "null", ""]);
    }

    const baseCost = Math.round((60 + rand() * 1790) * 100) / 100;
    let costoUnitario: number | string = baseCost;
    const costRoll = rand();
    if (costRoll < 0.02) {
      costoUnitario =
        rand() < 0.25
          ? -Math.round((150 + rand() * 600) * 100) / 100
          : Math.round((24000 + rand() * 98000) * 100) / 100;
    } else if (costRoll < 0.065) {
      const formatted = baseCost.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      costoUnitario =
        rand() < 0.5 ? `$${formatted}` : `${baseCost.toFixed(2)} USD`;
    } else if (costRoll < 0.09) {
      costoUnitario = pick(["-", "N/A", ""]);
    }

    const numericQty = typeof cantidad === "number" ? cantidad : baseQty;
    const numericCost = typeof costoUnitario === "number" ? costoUnitario : baseCost;
    const exactTotal = Math.round(numericQty * numericCost * 100) / 100;
    let montoTotal: number | string = exactTotal;

    const totalRoll = rand();
    if (totalRoll < 0.028) {
      montoTotal = pick(["N/A", "-", "null"]);
    } else if (totalRoll < 0.054) {
      montoTotal = `USD ${Math.abs(exactTotal).toFixed(2)}`;
    } else if (
      totalRoll < 0.07 &&
      typeof cantidad === "number" &&
      typeof costoUnitario === "number" &&
      cantidad > 0 &&
      costoUnitario > 0
    ) {
      // Cross-column arithmetic mismatch (e.g., typo or outdated manual total)
      montoTotal = Math.round(exactTotal * (rand() < 0.5 ? 1.42 : 0.65) * 100) / 100;
    }

    const baseEstado = pick(estados);
    let estado: string = baseEstado;
    if (rand() < 0.08) {
      estado = pick(estadoDirtyVariants[baseEstado]);
    } else if (rand() < 0.02) {
      estado = "-";
    }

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

  // Inject 25 exact duplicate rows
  for (let d = 0; d < 25; d++) {
    const srcIdx = Math.floor(rand() * (baseCount - 50)) + 10;
    const clone: DataRow = { ...rows[srcIdx] };
    const insertAt = Math.min(rows.length, srcIdx + Math.floor(rand() * 120) + 5);
    rows.splice(insertAt, 0, clone);
  }

  // Inject 20 duplicate IDs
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

  const mainSheet: SheetContent = {
    name: "Ordenes_Mantenimiento",
    headers,
    rows,
  };
  const suppliersSheet = generateSuppliersSheet(rand);

  const approxBytes = rows.length * 142 + suppliersSheet.rows.length * 95;

  return {
    headers,
    rows,
    availableSheets: [mainSheet.name, suppliersSheet.name],
    sheetsByName: {
      [mainSheet.name]: mainSheet,
      [suppliersSheet.name]: suppliersSheet,
    },
    metadata: {
      fileName: "ordenes_compra_mantenimiento_2026.xlsx",
      fileSizeBytes: approxBytes,
      sheetName: mainSheet.name,
      loadedAt: new Date().toISOString(),
      source: "sample",
    },
  };
}
