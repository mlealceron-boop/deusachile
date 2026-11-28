import { test } from "node:test";
import assert from "node:assert/strict";
import { matchesName } from "./name-search";

test("encuentra nombres sin depender de acentos o mayúsculas", () => {
  assert.equal(matchesName("Matías Leal", "MATIAS"), true);
  assert.equal(matchesName("Clínica José Pérez", "jose clinica"), true);
  assert.equal(matchesName("Matías Leal", "kioumars"), false);
});
test("permite vaciar la búsqueda y usar fragmentos de nombre", () => {
  assert.equal(matchesName("Matías Leal", ""), true);
  assert.equal(matchesName("Matías Leal", "  le  mat  "), true);
});