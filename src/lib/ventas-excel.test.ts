import { test } from "node:test";
import assert from "node:assert/strict";
import * as XLSX from "xlsx";
import { generarExcelVentas } from "./ventas-excel";

const ventas = [
  { fecha: "2026-11-27T00:00:00Z", clientes: { nombre: "Cliente A", clinica: "Clínica A" }, usuarios: { nombre: "Ejecutivo A" }, total_neto: 4202, total_bruto: 5000, total_comision: 336, es_muestra: true },
  { fecha: "2026-11-26T00:00:00Z", clientes: { nombre: "Cliente B", clinica: null }, total_neto: 10000, total_bruto: 11900, total_comision: 800, es_muestra: false },
];
function filas(datos: ArrayBuffer, hoja: string) {
  const libro = XLSX.read(datos, { type: "array" });
  const pagina = libro.Sheets[hoja];
  assert.ok(pagina);
  return XLSX.utils.sheet_to_json<(string | number)[]>(pagina, { header: 1 });
}
test("exporta únicamente las muestras visibles con sus valores y fecha sin desfase", () => {
  const datos = generarExcelVentas(ventas.filter((venta) => venta.es_muestra), true, [{ etiqueta: "Tipo", valor: "Solo muestras" }]);
  const tabla = filas(datos, "Ventas");
  assert.equal(tabla.length, 3);
  assert.deepEqual(tabla[1], ["27/11/2026", "Cliente A", "Clínica A", "Muestra", "Ejecutivo A", 0, 4202, 5000, 336]);
  assert.deepEqual(tabla[2]?.slice(-3), [4202, 5000, 336]);
  assert.ok(filas(datos, "Resumen y filtros").some((fila) => fila[0] === "Tipo" && fila[1] === "Solo muestras"));
});
test("sin filtros incluye todas las ventas y suma los mismos totales", () => {
  const tabla = filas(generarExcelVentas(ventas, true, []), "Ventas");
  assert.equal(tabla.length, 4);
  assert.deepEqual(tabla[3]?.slice(-3), [14202, 16900, 1136]);
});
test("omite ejecutivo cuando la columna no es visible", () => {
  const tabla = filas(generarExcelVentas(ventas, false, []), "Ventas");
  assert.equal(tabla[0]?.includes("Ejecutivo"), false);
  assert.equal(tabla[1]?.includes("Ejecutivo A"), false);
});
test("una vista vacía exporta cero registros y totales en cero", () => {
  const tabla = filas(generarExcelVentas([], true, []), "Ventas");
  assert.equal(tabla.length, 2);
  assert.deepEqual(tabla[1]?.slice(-3), [0, 0, 0]);
});