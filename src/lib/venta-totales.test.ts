import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { calcularTotalesVentas } from "./venta-totales";

const venta = (
  neto: number,
  bruto: number,
  comision: number,
  items: number,
  esMuestra = false,
) => ({
  total_neto: neto,
  total_bruto: bruto,
  total_comision: comision,
  es_muestra: esMuestra,
  venta_items: Array.from({ length: items }, (_, i) => ({ id: `i${i}` })),
});

describe("calcularTotalesVentas", () => {
  test("suma neto, bruto y comisión de las ventas filtradas", () => {
    const t = calcularTotalesVentas([venta(4202, 5000, 336, 1), venta(10000, 11900, 800, 3)]);
    assert.equal(t.neto, 14202);
    assert.equal(t.bruto, 16900);
    assert.equal(t.comision, 1136);
    assert.equal(t.items, 4);
    assert.equal(t.ventas, 2);
    assert.equal(t.muestras, 0);
  });

  test("una lista vacía devuelve todo en cero", () => {
    assert.deepEqual(calcularTotalesVentas([]), {
      neto: 0,
      bruto: 0,
      comision: 0,
      items: 0,
      ventas: 0,
      muestras: 0,
    });
  });

  test("separa muestras de ventas reales sin dejar de sumar sus importes", () => {
    const t = calcularTotalesVentas([venta(4202, 5000, 336, 1), venta(800, 952, 64, 1, true)]);
    assert.equal(t.ventas, 1);
    assert.equal(t.muestras, 1);
    assert.equal(t.neto, 5002);
    assert.equal(t.comision, 400);
  });

  test("los importes nulos no rompen la suma", () => {
    const t = calcularTotalesVentas([
      { total_neto: null, total_bruto: 5000, total_comision: null, venta_items: [{ id: "a" }] },
    ]);
    assert.equal(t.neto, 0);
    assert.equal(t.bruto, 5000);
    assert.equal(t.comision, 0);
    assert.equal(t.items, 1);
  });
});
