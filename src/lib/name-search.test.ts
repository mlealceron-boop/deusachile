import { test } from "node:test";
import assert from "node:assert/strict";
import { matchesName, customNameOption } from "./name-search";

test("encuentra nombres sin depender de acentos o mayúsculas", () => {
  assert.equal(matchesName("Matías Leal", "MATIAS"), true);
  assert.equal(matchesName("Clínica José Pérez", "jose clinica"), true);
  assert.equal(matchesName("Matías Leal", "kioumars"), false);
});
test("permite vaciar la búsqueda y usar fragmentos de nombre", () => {
  assert.equal(matchesName("Matías Leal", ""), true);
  assert.equal(matchesName("Matías Leal", "  le  mat  "), true);
});

test("permite agregar ciudades y comunas ausentes solo cuando el campo admite texto libre", () => {
  assert.equal(customNameOption(" Pomaire ", ["Santiago"], true), "Pomaire");
  assert.equal(customNameOption("Melipilla", ["Santiago Centro"], true), "Melipilla");
  assert.equal(customNameOption("Pomaire", ["Santiago"], false), null);
});
test("no ofrece nombres vacíos ni duplicados de las opciones existentes", () => {
  assert.equal(customNameOption("  ", [], true), null);
  assert.equal(customNameOption("NUNOA", ["Ñuñoa"], true), null);
});