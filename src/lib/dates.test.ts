import { test } from "node:test";
import assert from "node:assert/strict";
import { calendarToISO, formatCalendarDate, todayChile, calendarRange, inCalendarRange, periodDates, chileDateTimeToISO, formatChileDateTime, inChileRange, chileDayStart, chileDayAfter, importCalendarDate, isCalendarOverdue } from "./dates";

test("venta del 27/11/2026 conserva el día en listado y ficha", () => {
  const stored = calendarToISO("2026-11-27");
  assert.equal(stored, "2026-11-27T00:00:00.000Z");
  assert.equal(formatCalendarDate(stored), "27/11/2026");
});
test("hoy sigue siendo 27 en Chile aunque UTC ya sea 28", () => {
  assert.equal(todayChile(new Date("2026-11-28T01:30:00Z")), "2026-11-27");
});
test("filtro de ventas incluye el 27 completo y excluye el 26 y 28", () => {
  const range = calendarRange("2026-11-27", "2026-11-27");
  assert.equal(range.from.toISOString(), "2026-11-27T00:00:00.000Z");
  assert.equal(range.until.toISOString(), "2026-11-28T00:00:00.000Z");
  assert.equal(inCalendarRange("2026-11-27T23:59:59.999999Z", "2026-11-27", "2026-11-27"), true);
  assert.equal(inCalendarRange("2026-11-26T00:00:00Z", "2026-11-27", "2026-11-27"), false);
  assert.equal(inCalendarRange("2026-11-28T00:00:00Z", "2026-11-27", "2026-11-27"), false);
});
test("dashboard ranking y comisiones comparten mes y semana", () => {
  const now = new Date("2026-11-27T23:36:00Z");
  assert.deepEqual(periodDates("mes", "", "", now), { from: "2026-11-01", to: "2026-11-30" });
  assert.deepEqual(periodDates("semana", "", "", now), { from: "2026-11-23", to: "2026-11-29" });
});
test("reuniones usan horario de verano e invierno de Chile", () => {
  assert.equal(chileDateTimeToISO("2026-11-27T20:36"), "2026-11-27T23:36:00.000Z");
  assert.equal(chileDateTimeToISO("2026-06-27T20:36"), "2026-06-28T00:36:00.000Z");
  assert.equal(formatChileDateTime("2026-11-27T23:36:00Z"), "27/11/2026 20:36:00");
});
test("historial y auditoría filtran días completos en Chile", () => {
  assert.equal(chileDayStart("2026-11-27"), "2026-11-27T03:00:00.000Z");
  assert.equal(chileDayAfter("2026-11-27"), "2026-11-28T03:00:00.000Z");
  assert.equal(inChileRange("2026-11-28T02:59:59.999999Z", "2026-11-27", "2026-11-27"), true);
  assert.equal(inChileRange("2026-11-27T02:59:59Z", "2026-11-27", "2026-11-27"), false);
});
test("Excel conserva el día y rechaza fechas inexistentes", () => {
  assert.equal(importCalendarDate("27/11/2026"), "2026-11-27T00:00:00.000Z");
  assert.equal(importCalendarDate(new Date("2026-11-27T00:00:00Z")), "2026-11-27T00:00:00.000Z");
  assert.throws(() => importCalendarDate("2026-02-30"));
});
test("tareas con límite 27 no vencen hasta el día 28 en Chile", () => {
  assert.equal(isCalendarOverdue("2026-11-27T00:00:00Z", new Date("2026-11-28T02:59:00Z")), false);
  assert.equal(isCalendarOverdue("2026-11-27T00:00:00Z", new Date("2026-11-28T03:00:00Z")), true);
});