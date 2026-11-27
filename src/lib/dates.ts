import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

// Calendar-only fields retain the existing UTC date carrier, not a local instant.
export const APP_TIME_ZONE = "America/Santiago";
export const todayChile = (now: Date = new Date()) => formatInTimeZone(now, APP_TIME_ZONE, "yyyy-MM-dd");
export const calendarDate = (value: string) => value.slice(0, 10);
export const formatCalendarDate = (value: string) => {
  const [year, month, day] = calendarDate(value).split("-");
  return `${day}/${month}/${year}`;
};
export function calendarToISO(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("Fecha inválida: usa YYYY-MM-DD");
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || calendarDate(date.toISOString()) !== value) throw new Error("Fecha inválida");
  return date.toISOString();
}
export const formatChileDateTime = (value: string) => formatInTimeZone(value, APP_TIME_ZONE, "dd/MM/yyyy HH:mm:ss");
export function chileDateTimeToISO(value: string): string {
  const date = fromZonedTime(value, APP_TIME_ZONE);
  if (!Number.isFinite(date.getTime()) || formatInTimeZone(date, APP_TIME_ZONE, "yyyy-MM-dd'T'HH:mm") !== value.slice(0, 16)) {
    throw new Error("Fecha u hora inválida para Chile");
  }
  return date.toISOString();
}
export const inCalendarRange = (value: string, from: string, to: string) =>
  (!from || calendarDate(value) >= from) && (!to || calendarDate(value) <= to);
export const inChileRange = (value: string, from: string, to: string) =>
  inCalendarRange(todayChile(new Date(value)), from, to);
export function addCalendarDays(value: string, days: number): string {
  const date = new Date(calendarToISO(value));
  date.setUTCDate(date.getUTCDate() + days);
  return calendarDate(date.toISOString());
}
export const chileDayStart = (value: string) => chileDateTimeToISO(`${value}T00:00`);
// Next midnight handles both DST and PostgreSQL microsecond precision.
export const chileDayAfter = (value: string) => chileDayStart(addCalendarDays(value, 1));
export function monthDates(month: string) {
  const from = `${month}-01`;
  const date = new Date(calendarToISO(from));
  date.setUTCMonth(date.getUTCMonth() + 1);
  return { from, to: addCalendarDays(calendarDate(date.toISOString()), -1) };
}
export type DatePeriod = "hoy" | "semana" | "mes" | "ultimo_mes" | "anio" | "personalizado";
export function periodDates(type: DatePeriod, desde = "", hasta = "", now = new Date()) {
  const today = todayChile(now);
  const month = monthDates(today.slice(0, 7));
  switch (type) {
    case "hoy": return { from: today, to: today };
    case "semana": {
      const weekday = new Date(calendarToISO(today)).getUTCDay();
      const from = addCalendarDays(today, weekday === 0 ? -6 : 1 - weekday);
      return { from, to: addCalendarDays(from, 6) };
    }
    case "mes": return month;
    case "ultimo_mes": return monthDates(addCalendarDays(month.from, -1).slice(0, 7));
    case "anio": return { from: `${today.slice(0, 4)}-01-01`, to: `${today.slice(0, 4)}-12-31` };
    case "personalizado": return { from: desde || month.from, to: hasta || month.to };
  }
}
export function calendarRange(from: string, to: string) {
  return { from: new Date(calendarToISO(from)), until: new Date(calendarToISO(addCalendarDays(to, 1))) };
}
export const isCalendarOverdue = (value: string, now = new Date()) => calendarDate(value) < todayChile(now);
export function importCalendarDate(value: unknown, now = new Date()): string {
  if (value == null || value === "") return calendarToISO(todayChile(now));
  if (value instanceof Date) return calendarToISO(calendarDate(value.toISOString()));
  let text = String(value).trim();
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (match) text = `${match[3]}-${match[2]}-${match[1]}`;
  return calendarToISO(text);
}