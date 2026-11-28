import * as XLSX from "xlsx";
import { formatCalendarDate } from "./dates";
import { calcularTotalesVentas, type VentaParaTotales } from "./venta-totales";

interface VentaExcel extends VentaParaTotales {
  fecha: string;
  clientes?: { nombre: string; clinica: string | null } | null;
  usuarios?: { nombre: string } | null;
}

export function generarExcelVentas(
  ventasVisibles: VentaExcel[],
  incluirEjecutivo: boolean,
  filtros: { etiqueta: string; valor: string }[],
): ArrayBuffer {
  const libro = XLSX.utils.book_new();
  const encabezados = ["Fecha", "Cliente", "Clínica", "Tipo", ...(incluirEjecutivo ? ["Ejecutivo"] : []), "Ítems", "Total Neto", "Total Bruto", "Comisión"];
  const filas = ventasVisibles.map((venta) => [
    formatCalendarDate(venta.fecha),
    venta.clientes?.nombre ?? "",
    venta.clientes?.clinica ?? "",
    venta.es_muestra ? "Muestra" : "Venta",
    ...(incluirEjecutivo ? [venta.usuarios?.nombre ?? "—"] : []),
    venta.venta_items?.length ?? 0,
    venta.total_neto ?? 0,
    venta.total_bruto ?? 0,
    venta.total_comision ?? 0,
  ]);
  const totales = calcularTotalesVentas(ventasVisibles);
  const hoja = XLSX.utils.aoa_to_sheet([encabezados, ...filas, [
    "TOTAL", "", "", "", ...(incluirEjecutivo ? [""] : []), totales.items, totales.neto, totales.bruto, totales.comision,
  ]]);
  hoja["!cols"] = encabezados.map((_, indice) => ({ wch: indice === 1 || indice === 2 ? 30 : 20 }));
  hoja["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: filas.length, c: encabezados.length - 1 } }) };
  for (let fila = 1; fila <= filas.length + 1; fila++) {
    for (let columna = encabezados.length - 3; columna < encabezados.length; columna++) {
      const celda = hoja[XLSX.utils.encode_cell({ r: fila, c: columna })];
      if (celda) celda.z = '"$"#,##0';
    }
  }
  XLSX.utils.book_append_sheet(libro, hoja, "Ventas");
  const resumen = XLSX.utils.aoa_to_sheet([
    ["Resumen de ventas visibles", "Valor"],
    ["Registros", ventasVisibles.length],
    ["Ventas", totales.ventas],
    ["Muestras", totales.muestras],
    ["Ítems", totales.items],
    ["Total Neto", totales.neto],
    ["Total Bruto", totales.bruto],
    ["Comisión", totales.comision],
    [],
    ["Filtro", "Valor"],
    ...filtros.map((filtro) => [filtro.etiqueta, filtro.valor]),
  ]);
  resumen["!cols"] = [{ wch: 32 }, { wch: 40 }];
  XLSX.utils.book_append_sheet(libro, resumen, "Resumen y filtros");
  return XLSX.write(libro, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
}

export async function descargarExcelVentas(blob: Blob, nombre: string) {
  const archivo = new File([blob], nombre, { type: blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo], title: nombre });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}