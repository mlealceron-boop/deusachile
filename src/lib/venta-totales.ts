export interface VentaParaTotales {
  total_neto: number | null;
  total_bruto: number | null;
  total_comision: number | null;
  es_muestra?: boolean;
  venta_items?: { id: string }[];
}

export interface TotalesVentas {
  neto: number;
  bruto: number;
  comision: number;
  items: number;
  ventas: number;
  muestras: number;
}

function monto(valor: number | null | undefined): number {
  return typeof valor === "number" && Number.isFinite(valor) ? valor : 0;
}

/**
 * Suma los importes de las ventas que pasaron los filtros de la pantalla.
 * Se usa en el banner de totales, por lo que siempre refleja el filtro aplicado.
 */
export function calcularTotalesVentas(ventas: VentaParaTotales[]): TotalesVentas {
  return ventas.reduce<TotalesVentas>(
    (acc, v) => ({
      neto: acc.neto + monto(v.total_neto),
      bruto: acc.bruto + monto(v.total_bruto),
      comision: acc.comision + monto(v.total_comision),
      items: acc.items + (v.venta_items?.length ?? 0),
      ventas: acc.ventas + (v.es_muestra ? 0 : 1),
      muestras: acc.muestras + (v.es_muestra ? 1 : 0),
    }),
    { neto: 0, bruto: 0, comision: 0, items: 0, ventas: 0, muestras: 0 },
  );
}
