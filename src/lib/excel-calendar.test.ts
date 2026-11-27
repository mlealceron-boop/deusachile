import { test } from "node:test";
import assert from "node:assert/strict";
import { excelCalendarDate } from "./excel-calendar";

test("la fecha Excel 27/11/2026 no depende de la zona horaria del lector", () => {
  assert.equal(excelCalendarDate(46353), "2026-11-27");
  assert.equal(excelCalendarDate(44891, true), "2026-11-27");
});