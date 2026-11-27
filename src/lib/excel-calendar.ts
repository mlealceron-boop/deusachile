import { SSF } from "xlsx";
import { calendarToISO, calendarDate } from "./dates";

// Decode Excel calendar cells directly; JS Date would introduce the reader's timezone.
export function excelCalendarDate(serial: number, date1904 = false): string {
  const parts = SSF.parse_date_code(serial, { date1904 });
  if (!parts) throw new Error("Fecha Excel inválida");
  const value = `${String(parts.y).padStart(4, "0")}-${String(parts.m).padStart(2, "0")}-${String(parts.d).padStart(2, "0")}`;
  return calendarDate(calendarToISO(value));
}