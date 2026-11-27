import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { parseCantidadInput, parsePrecioInput } from "./venta-cantidad";

describe("parseCantidadInput", () => {
  test("permite borrar el número: el campo queda vacío y sin cantidad", () => {
    assert.deepEqual(parseCantidadInput(""), { texto: "", cantidad: 0 });
  });

  test("acepta el número que se escribe", () => {
    assert.deepEqual(parseCantidadInput("5"), { texto: "5", cantidad: 5 });
    assert.deepEqual(parseCantidadInput("12"), { texto: "12", cantidad: 12 });
  });

  test("no deja pasar letras ni decimales", () => {
    assert.deepEqual(parseCantidadInput("a3b"), { texto: "3", cantidad: 3 });
    assert.deepEqual(parseCantidadInput("2.5"), { texto: "25", cantidad: 25 });
  });

  test("el cero no es una cantidad válida para guardar", () => {
    assert.deepEqual(parseCantidadInput("0"), { texto: "0", cantidad: 0 });
  });
});

describe("parsePrecioInput", () => {
  test("permite borrar el precio: el campo queda vacío y sin valor", () => {
    assert.deepEqual(parsePrecioInput(""), { texto: "", precio: 0 });
  });

  test("mantiene los decimales del precio", () => {
    assert.deepEqual(parsePrecioInput("4202.5"), { texto: "4202.5", precio: 4202.5 });
  });
});
