// Regla de la cantidad en las líneas de detalle de una venta:
// el campo debe poder quedar vacío mientras se corrige, y solo una cantidad
// de 1 o más es válida al guardar.

export function parseCantidadInput(value: string): { texto: string; cantidad: number } {
  const texto = String(value ?? "")
    .replace(/[^0-9]/g, "")
    .slice(0, 6);
  const n = parseInt(texto, 10);
  return { texto, cantidad: Number.isFinite(n) && n > 0 ? n : 0 };
}

export function parsePrecioInput(value: string): { texto: string; precio: number } {
  const texto = String(value ?? "").replace(/[^0-9.]/g, "");
  const n = parseFloat(texto);
  return { texto, precio: Number.isFinite(n) && n > 0 ? n : 0 };
}
