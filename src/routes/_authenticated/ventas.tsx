import { SearchableSelect } from "@/components/SearchableSelect";
import { todayChile, calendarToISO, formatCalendarDate, inCalendarRange } from "@/lib/dates";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { 
  Plus, 
  Trash2, 
  Eye, 
  Calendar, 
  User, 
  FileText, 
  ShoppingCart, 
  DollarSign,
  TrendingUp,
  Percent,
  Search,
  Filter,
  ArrowLeft,
  X,
  Check,
  ChevronsUpDown,
  UserPlus,
  Download
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentUser } from "@/hooks/use-current-user";
import { formatCLP, parseProductoNombre, obtenerPrecioPorVolumen } from "@/lib/products";
import { parseCantidadInput, parsePrecioInput } from "@/lib/venta-cantidad";
import { calcularTotalesVentas } from "@/lib/venta-totales";
import { generarExcelVentas, descargarExcelVentas } from "@/lib/ventas-excel";
import { BulkUploadDialog } from "@/components/BulkUploadDialog";
import { descargarPlantillaVentas, importarVentas } from "@/lib/bulk-upload";

export const Route = createFileRoute("/_authenticated/ventas")({
  head: () => ({ meta: [
    { title: "Ventas · DEUSA" },
    { name: "description", content: "Registro e historial de ventas de DEUSA." },
    { property: "og:title", content: "Ventas · DEUSA" },
    { property: "og:description", content: "Registro e historial de ventas de DEUSA." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: VentasPage,
});

interface Venta {
  id: string;
  cliente_id: string;
  ejecutivo_id: string;
  fecha: string;
  total_neto: number;
  total_bruto: number;
  total_comision: number;
  porcentaje_comision: number;
  es_muestra?: boolean;
  creado_por: string | null;
  creado_en: string;
  clientes?: { nombre: string; clinica: string | null } | null;
  usuarios?: { nombre: string } | null;
  venta_items?: { id: string }[];
}

interface VentaItem {
  id?: string;
  producto_id: string;
  cantidad: number;
  cantidadTexto?: string;
  precio_neto_unit: number;
  precioTexto?: string;
  subtotal_neto: number;
  subtotal_bruto: number;
  comision_item: number;
}

interface Producto {
  id: string;
  nombre: string;
  marca_id: string;
  precio_referencia: number;
  activo: boolean;
  marcas?: { nombre: string } | null;
}

interface Cliente {
  id: string;
  nombre: string;
  clinica: string | null;
  ejecutivo_id: string;
}

function VentasPage() {
  const { user } = useCurrentUser();
  const isAdmin = user?.rol === "admin";

  const [view, setView] = useState<"list" | "create" | "detail">("list");
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [ejecutivos, setEjecutivos] = useState<{ id: string; nombre: string }[]>([]);
  const [loading, setLoading] = useState(true);

  const [inventario, setInventario] = useState<Record<string, { stock_actual: number; stock_minimo: number }>>({});

  // Commission Config
  const [porcentajeComisionVigente, setPorcentajeComisionVigente] = useState(8.0);

  // List filters
  const [filtroFechaDesde, setFiltroFechaDesde] = useState("");
  const [filtroFechaHasta, setFiltroFechaHasta] = useState("");
  const [filtroCliente, setFiltroCliente] = useState("todos");
  const [filtroEjecutivo, setFiltroEjecutivo] = useState("todos");
  const [filtroTipo, setFiltroTipo] = useState<"todas" | "ventas" | "muestras">("todas");

  // Selected sale for detail view
  const [selectedVenta, setSelectedVenta] = useState<Venta | null>(null);
  const [selectedVentaItems, setSelectedVentaItems] = useState<any[]>([]);

  // Create Form State
  const [formCabecera, setFormCabecera] = useState({
    cliente_id: "",
    ejecutivo_id: "",
    fecha: todayChile(),
    es_muestra: false,
  });
  const [formItems, setFormItems] = useState<VentaItem[]>([]);
  const [guardando, setGuardando] = useState(false);

  // Cliente search combobox + quick-create dialog
  const [clienteOpen, setClienteOpen] = useState(false);
  const [nuevoClienteOpen, setNuevoClienteOpen] = useState(false);
  const [nuevoCliente, setNuevoCliente] = useState({
    nombre: "",
    clinica: "",
    telefono: "",
    email: "",
  });
  const [creandoCliente, setCreandoCliente] = useState(false);

  async function crearClienteRapido(e: React.FormEvent) {
    e.preventDefault();
    if (!nuevoCliente.nombre.trim()) {
      toast.error("El nombre es obligatorio");
      return;
    }
    setCreandoCliente(true);
    try {
      const { data, error } = await supabase
        .from("clientes")
        .insert({
          nombre: nuevoCliente.nombre.trim(),
          clinica: nuevoCliente.clinica.trim() || null,
          telefono: nuevoCliente.telefono.trim() || null,
          email: nuevoCliente.email.trim() || null,
          ejecutivo_id: formCabecera.ejecutivo_id || user?.id || "",
          estado: "prospecto",
          tipo: "recien_empieza",
        })
        .select("id, nombre, clinica, ejecutivo_id")
        .single();
      if (error) throw error;
      setClientes((prev) => [...prev, data as Cliente]);
      setFormCabecera((prev) => ({ ...prev, cliente_id: data.id }));
      toast.success("Cliente creado y seleccionado");
      setNuevoClienteOpen(false);
      setNuevoCliente({ nombre: "", clinica: "", telefono: "", email: "" });
    } catch (err: any) {
      toast.error("Error al crear cliente: " + err.message);
    } finally {
      setCreandoCliente(false);
    }
  }

  async function cargarDatos() {
    setLoading(true);
    try {
      // 1. Fetch sales
      const { data: vData, error: vErr } = await supabase
        .from("ventas")
        .select("*, clientes:cliente_id(nombre, clinica), usuarios!ventas_ejecutivo_id_fkey(nombre), venta_items(id)")
        .order("fecha", { ascending: false });
      if (vErr) throw vErr;
      setVentas((vData as any) ?? []);

      // 2. Fetch active products
      const { data: pData, error: pErr } = await supabase
        .from("productos")
        .select("id,marca_id,nombre,precio_referencia,activo,creado_en, marcas:marca_id(nombre)")
        .eq("activo", true)
        .order("nombre");
      if (pErr) throw pErr;
      setProductos(pData ?? []);

      // 3. Fetch clients
      const { data: cData, error: cErr } = await supabase
        .from("clientes")
        .select("id, nombre, clinica, ejecutivo_id")
        .in("estado", ["activo", "prospecto"]); // Allow both active and prospect clients to buy
      if (cErr) throw cErr;
      setClientes(cData ?? []);

      // 4. Fetch executives
      const { data: uData, error: uErr } = await supabase
        .from("usuarios")
        .select("id, nombre")
        .eq("activo", true);
      if (uErr) throw uErr;
      setEjecutivos(uData ?? []);

      // 5. Fetch inventory
      const { data: invData, error: invErr } = await supabase
        .from("inventario")
        .select("producto_id, stock_actual, stock_minimo");
      if (invErr) throw invErr;
      const invMap: Record<string, { stock_actual: number; stock_minimo: number }> = {};
      if (invData) {
        invData.forEach((item) => {
          invMap[item.producto_id] = {
            stock_actual: Number(item.stock_actual || 0),
            stock_minimo: Number(item.stock_minimo || 0),
          };
        });
      }
      setInventario(invMap);

      // 6. Fetch current commission config
      const { data: comData } = await supabase
        .from("config_comision")
        .select("porcentaje")
        .order("vigente_desde", { ascending: false })
        .limit(1);
      if (comData && comData.length > 0) {
        setPorcentajeComisionVigente(Number(comData[0].porcentaje));
      }
    } catch (err: any) {
      toast.error("Error al cargar datos: " + err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    cargarDatos();
  }, []);

  // Update default form values when user logs in
  useEffect(() => {
    if (user) {
      setFormCabecera((prev) => ({
        ...prev,
        ejecutivo_id: prev.ejecutivo_id || user.id,
      }));
    }
  }, [user]);

  // --- CREATION HANDLERS ---
  function abrirCrearVenta() {
    // Select first customer as default
    const filteredClients = isAdmin 
      ? clientes 
      : clientes.filter(c => c.ejecutivo_id === user?.id);

    setFormCabecera({
      cliente_id: filteredClients[0]?.id || "",
      ejecutivo_id: isAdmin ? (ejecutivos[0]?.id || "") : (user?.id || ""),
      fecha: todayChile(),
      es_muestra: false,
    });
    setFormItems([]);
    setView("create");
  }

  function agregarLinea() {
    if (productos.length === 0) {
      toast.error("No hay productos activos disponibles");
      return;
    }
    const primerProd = productos[0];
    const { escalas } = parseProductoNombre(primerProd.nombre);
    const precioReferencia = primerProd.precio_referencia;
    
    // Auto-calculate scales for quantity = 1
    const precioNeto = obtenerPrecioPorVolumen(escalas, 1, precioReferencia);
    const subNeto = 1 * precioNeto;
    const subBruto = subNeto * 1.19;
    const comision = subNeto * (porcentajeComisionVigente / 100);

    setFormItems([
      ...formItems,
      {
        producto_id: primerProd.id,
        cantidad: 1,
        cantidadTexto: "1",
        precio_neto_unit: precioNeto,
        precioTexto: String(precioNeto),
        subtotal_neto: subNeto,
        subtotal_bruto: subBruto,
        comision_item: comision,
      },
    ]);
  }

  function removerLinea(index: number) {
    setFormItems(formItems.filter((_, idx) => idx !== index));
  }

  function handleItemChange(index: number, field: keyof VentaItem, value: any) {
    const updated = [...formItems];
    const item = { ...updated[index] };

    if (field === "producto_id") {
      item.producto_id = value;
      // Pre-fill reference price and re-evaluate scales
      const prod = productos.find(p => p.id === value);
      if (prod) {
        const { escalas } = parseProductoNombre(prod.nombre);
        item.precio_neto_unit = obtenerPrecioPorVolumen(escalas, item.cantidad, prod.precio_referencia);
      }
    } else if (field === "cantidad") {
      // Guardar el texto tal cual se escribe: permite borrar el número para corregirlo
      const { texto, cantidad } = parseCantidadInput(value);
      item.cantidadTexto = texto;
      item.cantidad = cantidad;
      // Re-evaluate scale prices based on new quantity
      const prod = productos.find(p => p.id === item.producto_id);
      if (prod) {
        const { escalas } = parseProductoNombre(prod.nombre);
        item.precio_neto_unit = obtenerPrecioPorVolumen(escalas, item.cantidad || 1, prod.precio_referencia);
        item.precioTexto = String(item.precio_neto_unit);
      }
    } else if (field === "precio_neto_unit") {
      const { texto, precio } = parsePrecioInput(value);
      item.precioTexto = texto;
      item.precio_neto_unit = precio;
    }

    // Recalculate totals
    item.subtotal_neto = item.cantidad * item.precio_neto_unit;
    item.subtotal_bruto = Math.round(item.subtotal_neto * 1.19);
    item.comision_item = Math.round(item.subtotal_neto * (porcentajeComisionVigente / 100));

    updated[index] = item;
    setFormItems(updated);
  }

  // Calculate Running Totals for the Footer
  const totalNeto = formItems.reduce((acc, curr) => acc + curr.subtotal_neto, 0);
  const totalBruto = formItems.reduce((acc, curr) => acc + curr.subtotal_bruto, 0);
  const totalComision = formItems.reduce((acc, curr) => acc + curr.comision_item, 0);

  async function guardarVenta(e: React.FormEvent) {
    e.preventDefault();
    if (!formCabecera.cliente_id) {
      toast.error("Selecciona un cliente");
      return;
    }
    if (formItems.length === 0) {
      toast.error("Debes agregar al menos un producto a la venta");
      return;
    }

    // 0. Validate quantity and stock level locally before pushing changes
    for (const item of formItems) {
      if (!(item.cantidad >= 1)) {
        const prod = productos.find(p => p.id === item.producto_id);
        const { nombre: cleanNombre } = prod ? parseProductoNombre(prod.nombre) : { nombre: "Producto" };
        toast.error(`Ingresa una cantidad válida (mínimo 1) para ${cleanNombre}`);
        return;
      }
      const stockDisp = inventario[item.producto_id]?.stock_actual ?? 0;
      if (item.cantidad > stockDisp) {
        const prod = productos.find(p => p.id === item.producto_id);
        const { nombre: cleanNombre } = prod ? parseProductoNombre(prod.nombre) : { nombre: "Producto" };
        toast.error(`Stock insuficiente para ${cleanNombre}. Disponible: ${stockDisp} unidades.`);
        setGuardando(false);
        return;
      }
    }

    setGuardando(true);
    try {
      const esMuestra = formCabecera.es_muestra;
      // Si es muestra: forzar precios y comisiones a 0
      // Las muestras guardan sus valores reales (neto, IVA, comisión) para control interno;
      // los reportes de ventas y comisiones las excluyen por es_muestra.
      const itemsAjustados = formItems;
      const totalNetoFinal = totalNeto;
      const totalBrutoFinal = totalBruto;
      const totalComisionFinal = totalComision;

      // 1. Insert header
      const { data: ventaData, error: ventaErr } = await supabase
        .from("ventas")
        .insert({
          cliente_id: formCabecera.cliente_id,
          ejecutivo_id: formCabecera.ejecutivo_id || user?.id || "",
          fecha: calendarToISO(formCabecera.fecha),
          porcentaje_comision: porcentajeComisionVigente,
          total_neto: totalNetoFinal,
          total_bruto: totalBrutoFinal,
          total_comision: totalComisionFinal,
          es_muestra: esMuestra,
          creado_por: user?.id || null,
        })
        .select("id")
        .single();

      if (ventaErr) throw ventaErr;
      const ventaId = ventaData.id;

      // 2. Insert items
      const itemsPayload = itemsAjustados.map((item) => ({
        venta_id: ventaId,
        producto_id: item.producto_id,
        cantidad: item.cantidad,
        precio_neto_unit: item.precio_neto_unit,
        subtotal_neto: item.subtotal_neto,
        subtotal_bruto: item.subtotal_bruto,
        comision_item: item.comision_item,
      }));

      const { error: itemsErr } = await supabase.from("venta_items").insert(itemsPayload);
      if (itemsErr) throw itemsErr;

      // 3. Register stock outputs via RPC (takes care of updating inventario and logging movements)
      for (const item of formItems) {
        const { error: rpcStockErr } = await supabase.rpc("registrar_salida_venta", {
          p_producto_id: item.producto_id,
          p_cantidad: item.cantidad,
          p_venta_id: ventaId,
          p_usuario_id: user?.id || ""
        });
        if (rpcStockErr) throw rpcStockErr;
      }

      // 4. Trigger recalculate database function
      const { error: rpcErr } = await supabase.rpc("recalcular_venta", { p_venta_id: ventaId });
      if (rpcErr) throw rpcErr;

      toast.success(esMuestra ? "Muestra registrada · stock descontado sin cargo" : "Venta registrada correctamente");
      setView("list");
      cargarDatos();
    } catch (err: any) {
      toast.error("Error al registrar venta: " + err.message);
    } finally {
      setGuardando(false);
    }
  }

  // --- DETAIL VIEW HANDLERS ---
  async function abrirDetalle(v: Venta) {
    setSelectedVenta(v);
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("venta_items")
        .select("*, productos:producto_id(nombre, marcas:marca_id(nombre))")
        .eq("venta_id", v.id);
      if (error) throw error;
      setSelectedVentaItems(data ?? []);
      setView("detail");
    } catch (err: any) {
      toast.error("Error al cargar detalles de ítems: " + err.message);
    } finally {
      setLoading(false);
    }
  }

  async function anularVenta(ventaId: string) {
    if (!confirm("¿Estás seguro de que deseas anular esta venta? Se devolverá el stock al inventario y se eliminará del historial.")) return;
    try {
      const { error } = await supabase.rpc("anular_venta", { p_venta_id: ventaId });
      if (error) throw error;
      toast.success("Venta anulada y stock devuelto al inventario");
      setView("list");
      cargarDatos();
    } catch (err: any) {
      toast.error("Error al anular venta: " + err.message);
    }
  }

  // --- FILTROS Y BÚSQUEDA ---
  const ventasFiltradas = ventas.filter((v) => {
    const matchesFechaDesde = inCalendarRange(v.fecha, filtroFechaDesde, "");
    const matchesFechaHasta = inCalendarRange(v.fecha, "", filtroFechaHasta);
    const matchesCliente = filtroCliente === "todos" || v.cliente_id === filtroCliente;
    const matchesEjecutivo = filtroEjecutivo === "todos" || v.ejecutivo_id === filtroEjecutivo;

    const matchesTipo =
      filtroTipo === "todas" || (filtroTipo === "muestras" ? v.es_muestra : !v.es_muestra);

    return matchesFechaDesde && matchesFechaHasta && matchesCliente && matchesEjecutivo && matchesTipo;
  });

  const totales = useMemo(() => calcularTotalesVentas(ventasFiltradas), [ventasFiltradas]);

  const hayFiltrosActivos =
    filtroFechaDesde !== "" ||
    filtroFechaHasta !== "" ||
    filtroCliente !== "todos" ||
    filtroEjecutivo !== "todos" ||
    filtroTipo !== "todas";

  function limpiarFiltros() {
    setFiltroFechaDesde("");
    setFiltroFechaHasta("");
    setFiltroCliente("todos");
    setFiltroEjecutivo("todos");
    setFiltroTipo("todas");
  }

  const chipsTipo: { valor: typeof filtroTipo; etiqueta: string }[] = [
    { valor: "todas", etiqueta: "Ventas y muestras" },
    { valor: "ventas", etiqueta: "Solo ventas" },
    { valor: "muestras", etiqueta: "Solo muestras" },
  ];

  const excelVisible = useMemo(() => {
    if (loading || view !== "list") return null;
    const filtros = [
      { etiqueta: "Desde", valor: filtroFechaDesde ? formatCalendarDate(filtroFechaDesde) : "Sin límite" },
      { etiqueta: "Hasta", valor: filtroFechaHasta ? formatCalendarDate(filtroFechaHasta) : "Sin límite" },
      { etiqueta: "Cliente", valor: filtroCliente === "todos" ? "Todos" : clientes.find((cliente) => cliente.id === filtroCliente)?.nombre ?? "—" },
      { etiqueta: "Tipo", valor: filtroTipo === "todas" ? "Ventas y muestras" : filtroTipo === "muestras" ? "Solo muestras" : "Solo ventas" },
      ...(isAdmin ? [{ etiqueta: "Ejecutivo", valor: filtroEjecutivo === "todos" ? "Todos" : ejecutivos.find((ejecutivo) => ejecutivo.id === filtroEjecutivo)?.nombre ?? "—" }] : []),
    ];
    return new Blob([generarExcelVentas(ventasFiltradas, isAdmin, filtros)], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
  }, [loading, view, ventasFiltradas, isAdmin, filtroFechaDesde, filtroFechaHasta, filtroCliente, filtroTipo, filtroEjecutivo, clientes, ejecutivos]);

  function exportarExcel() {
    if (!excelVisible) return;
    void descargarExcelVentas(excelVisible, `ventas_${todayChile()}${hayFiltrosActivos ? "_filtradas" : "_todas"}.xlsx`)
      .catch(() => toast.error("No se pudo descargar el Excel. Inténtalo nuevamente."));
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* VISTA LISTADO DE VENTAS */}
      {view === "list" && (
        <>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-primary">Ventas</h1>
              <p className="text-sm text-muted-foreground">
                {isAdmin ? "Historial global de facturación y comisiones." : "Tu historial de ventas y comisiones registradas."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isAdmin && user && (
                <BulkUploadDialog
                  title="Carga masiva de ventas"
                  description="Importa varias ventas desde un archivo Excel. Cada fila es un ítem; agrupa ítems de la misma venta con el mismo 'venta_ref'."
                  onDownloadTemplate={descargarPlantillaVentas}
                  onImport={(file) => importarVentas(file, user.id)}
                  onDone={cargarDatos}
                />
              )}
              <Button onClick={abrirCrearVenta} className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-md transition-all hover:scale-[1.01]">
                <Plus className="mr-2 h-4 w-4" /> Registrar Venta
              </Button>
            </div>

          </div>

          {/* Filters Card */}
          <Card className="border border-border">
            <CardContent className="pt-6">
              <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-5">
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Desde</Label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      type="date"
                      className="pl-9 h-9"
                      value={filtroFechaDesde}
                      onChange={(e) => setFiltroFechaDesde(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Hasta</Label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      type="date"
                      className="pl-9 h-9"
                      value={filtroFechaHasta}
                      onChange={(e) => setFiltroFechaHasta(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Cliente</Label>
                  <SearchableSelect value={filtroCliente} onValueChange={setFiltroCliente}>
                    <SelectTrigger className="h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos los Clientes</SelectItem>
                      {clientes.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.nombre} {c.clinica ? `(${c.clinica})` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </SearchableSelect>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Tipo</Label>
                  <Select value={filtroTipo} onValueChange={(v) => setFiltroTipo(v as typeof filtroTipo)}>
                    <SelectTrigger className="h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todas">Ventas y muestras</SelectItem>
                      <SelectItem value="ventas">Solo ventas</SelectItem>
                      <SelectItem value="muestras">Solo muestras</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {isAdmin && (
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-slate-700">Ejecutivo</Label>
                    <SearchableSelect value={filtroEjecutivo} onValueChange={setFiltroEjecutivo}>
                      <SelectTrigger className="h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todos">Todos los Ejecutivos</SelectItem>
                        {ejecutivos.map((e) => (
                          <SelectItem key={e.id} value={e.id}>{e.nombre}</SelectItem>
                        ))}
                      </SelectContent>
                    </SearchableSelect>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Banner de totales: se recalcula cada vez que se aplica un filtro */}
          <Card className="border border-primary/20 bg-primary text-primary-foreground shadow-md">
            <CardContent className="p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Filter className="h-4 w-4 opacity-80" />
                  <span className="text-sm font-semibold">Totales según filtro</span>
                  <span className="rounded-full bg-primary-foreground/15 px-2 py-0.5 text-[11px] font-semibold tabular-nums">
                    {ventasFiltradas.length} {ventasFiltradas.length === 1 ? "registro" : "registros"}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={limpiarFiltros}
                  disabled={!hayFiltrosActivos}
                  className="h-8 px-3 text-xs font-semibold text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
                >
                  <X className="mr-1.5 h-3.5 w-3.5" /> Limpiar filtros
                </Button>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg bg-primary-foreground/10 p-3.5 ring-1 ring-inset ring-primary-foreground/15">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide opacity-80">
                    <DollarSign className="h-3.5 w-3.5" /> Total Neto
                  </div>
                  <div className="mt-1 text-2xl font-bold tabular-nums">{formatCLP(totales.neto)}</div>
                  <div className="mt-0.5 text-[11px] opacity-70 tabular-nums">
                    {totales.items} {totales.items === 1 ? "ítem" : "ítems"}
                  </div>
                </div>

                <div className="rounded-lg bg-primary-foreground/10 p-3.5 ring-1 ring-inset ring-primary-foreground/15">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide opacity-80">
                    <TrendingUp className="h-3.5 w-3.5" /> Total Bruto
                  </div>
                  <div className="mt-1 text-2xl font-bold tabular-nums">{formatCLP(totales.bruto)}</div>
                  <div className="mt-0.5 text-[11px] opacity-70 tabular-nums">
                    {totales.ventas} {totales.ventas === 1 ? "venta" : "ventas"} · {totales.muestras} muestras
                  </div>
                </div>

                <div className="rounded-lg bg-primary-foreground/10 p-3.5 ring-1 ring-inset ring-primary-foreground/15">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide opacity-80">
                    <Percent className="h-3.5 w-3.5" /> Comisión ({porcentajeComisionVigente}%)
                  </div>
                  <div className="mt-1 text-2xl font-bold tabular-nums">{formatCLP(totales.comision)}</div>
                  <div className="mt-0.5 text-[11px] opacity-70 tabular-nums">Sobre el neto del periodo</div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                {chipsTipo.map((chip) => (
                  <button
                    key={chip.valor}
                    type="button"
                    onClick={() => setFiltroTipo(chip.valor)}
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                      filtroTipo === chip.valor
                        ? "bg-primary-foreground text-primary"
                        : "bg-primary-foreground/10 text-primary-foreground hover:bg-primary-foreground/20",
                    )}
                  >
                    {chip.etiqueta}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Sales List Table */}
          <Card className="border border-border shadow-sm">
            <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-3 bg-slate-50/50">
              <CardTitle className="text-base text-primary">Historial de Ventas ({ventasFiltradas.length})</CardTitle>
              <Button type="button" variant="outline" size="sm" onClick={exportarExcel} disabled={!excelVisible}>
                <Download className="mr-2 h-4 w-4" /> Descargar Excel
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? (
                <div className="p-8 text-center text-sm text-muted-foreground animate-pulse">Cargando ventas…</div>
              ) : ventasFiltradas.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted-foreground">No se registraron ventas en este periodo.</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Cliente</TableHead>
                      {isAdmin && <TableHead>Ejecutivo</TableHead>}
                      <TableHead>Ítems</TableHead>
                      <TableHead>Total Neto</TableHead>
                      <TableHead>Total Bruto</TableHead>
                      <TableHead>Comisión ({porcentajeComisionVigente}%)</TableHead>
                      <TableHead className="text-right"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ventasFiltradas.map((v) => (
                      <TableRow key={v.id} className={v.es_muestra ? "bg-amber-50 hover:bg-amber-100/70 border-l-4 border-l-amber-500" : "hover:bg-slate-50/50"}>
                        <TableCell className="font-medium">
                          {formatCalendarDate(v.fecha)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-slate-800">{v.clientes?.nombre}</span>
                            {v.es_muestra && (
                              <Badge className="bg-amber-500 hover:bg-amber-500 text-white text-[10px] font-bold">Muestra</Badge>
                            )}
                          </div>
                          {v.clientes?.clinica && <div className="text-xs text-muted-foreground">{v.clientes.clinica}</div>}
                        </TableCell>
                        {isAdmin && <TableCell className="text-slate-600 font-medium">{v.usuarios?.nombre ?? "—"}</TableCell>}
                        <TableCell className="text-slate-600 font-medium">{(v.venta_items?.length || 0)}</TableCell>
                        <TableCell className="font-semibold text-slate-800">{formatCLP(v.total_neto)}</TableCell>
                        <TableCell className="font-semibold text-primary">{formatCLP(v.total_bruto)}</TableCell>
                        <TableCell className="font-semibold text-secondary">{formatCLP(v.total_comision)}</TableCell>
                        <TableCell className="text-right pr-4">
                          <Button variant="ghost" size="sm" onClick={() => abrirDetalle(v)} className="hover:bg-slate-100">
                            <Eye className="h-4 w-4 mr-1 text-slate-600" /> Ver
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* VISTA REGISTRO DE NUEVA VENTA */}
      {view === "create" && (
        <form onSubmit={guardarVenta} className="space-y-6">
          <div className="flex items-center justify-between">
            <Button type="button" variant="ghost" onClick={() => setView("list")} className="hover:bg-slate-100">
              <ArrowLeft className="mr-1.5 h-4 w-4" /> Volver al listado
            </Button>
            <h1 className="text-2xl font-bold tracking-tight text-primary">Registrar Nueva Venta</h1>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {/* Header Data Card */}
            <Card className="md:col-span-2 border border-border shadow-sm">
              <CardHeader className="bg-slate-50/50">
                <CardTitle className="text-lg text-primary font-bold">Datos Generales</CardTitle>
                <CardDescription>Selecciona el cliente de tu cartera y la fecha del pedido.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 pt-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="cliente">Cliente de Cartera</Label>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs text-primary hover:text-primary"
                        onClick={() => setNuevoClienteOpen(true)}
                      >
                        <UserPlus className="mr-1 h-3.5 w-3.5" /> Nuevo cliente
                      </Button>
                    </div>
                    {(() => {
                      const visibles = clientes.filter(c => isAdmin || c.ejecutivo_id === user?.id);
                      const seleccionado = visibles.find(c => c.id === formCabecera.cliente_id);
                      return (
                        <Popover open={clienteOpen} onOpenChange={setClienteOpen}>
                          <PopoverTrigger asChild>
                            <Button
                              id="cliente"
                              type="button"
                              variant="outline"
                              role="combobox"
                              aria-expanded={clienteOpen}
                              className={cn(
                                "w-full justify-between font-normal",
                                !seleccionado && "text-muted-foreground"
                              )}
                            >
                              <span className="truncate">
                                {seleccionado
                                  ? `${seleccionado.nombre}${seleccionado.clinica ? ` (${seleccionado.clinica})` : ""}`
                                  : "Buscar cliente..."}
                              </span>
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                            <Command
                              filter={(value, search) =>
                                value.toLowerCase().includes(search.toLowerCase()) ? 1 : 0
                              }
                            >
                              <CommandInput placeholder="Escribe nombre o clínica..." />
                              <CommandList>
                                <CommandEmpty>
                                  <div className="flex flex-col items-center gap-2 py-4 text-sm">
                                    <span className="text-muted-foreground">Sin resultados.</span>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={() => {
                                        setClienteOpen(false);
                                        setNuevoClienteOpen(true);
                                      }}
                                    >
                                      <UserPlus className="mr-1.5 h-3.5 w-3.5" /> Crear nuevo cliente
                                    </Button>
                                  </div>
                                </CommandEmpty>
                                <CommandGroup>
                                  {visibles.map((c) => {
                                    const label = `${c.nombre}${c.clinica ? ` ${c.clinica}` : ""}`;
                                    return (
                                      <CommandItem
                                        key={c.id}
                                        value={label}
                                        onSelect={() => {
                                          setFormCabecera({ ...formCabecera, cliente_id: c.id });
                                          setClienteOpen(false);
                                        }}
                                      >
                                        <Check
                                          className={cn(
                                            "mr-2 h-4 w-4",
                                            formCabecera.cliente_id === c.id ? "opacity-100" : "opacity-0"
                                          )}
                                        />
                                        <span className="truncate">
                                          {c.nombre}
                                          {c.clinica ? (
                                            <span className="text-muted-foreground"> · {c.clinica}</span>
                                          ) : null}
                                        </span>
                                      </CommandItem>
                                    );
                                  })}
                                </CommandGroup>
                              </CommandList>
                            </Command>
                          </PopoverContent>
                        </Popover>
                      );
                    })()}
                  </div>


                  {isAdmin && (
                    <div className="space-y-2">
                      <Label htmlFor="ejecutivo">Ejecutivo de la Venta</Label>
                      <SearchableSelect
                        value={formCabecera.ejecutivo_id}
                        onValueChange={(v) => setFormCabecera({ ...formCabecera, ejecutivo_id: v })}
                      >
                        <SelectTrigger id="ejecutivo"><SelectValue placeholder="Asignar ejecutivo" /></SelectTrigger>
                        <SelectContent>
                          {ejecutivos.map((e) => (
                            <SelectItem key={e.id} value={e.id}>{e.nombre}</SelectItem>
                          ))}
                        </SelectContent>
                      </SearchableSelect>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="fecha">Fecha del Pedido</Label>
                    <Input
                      id="fecha"
                      type="date"
                      required
                      value={formCabecera.fecha}
                      onChange={(e) => setFormCabecera({ ...formCabecera, fecha: e.target.value })}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="flex items-start gap-3 rounded-md border border-amber-200 bg-amber-50 p-3 cursor-pointer hover:bg-amber-100/70 transition">
                      <input
                        type="checkbox"
                        className="mt-1 h-4 w-4 accent-amber-600"
                        checked={formCabecera.es_muestra}
                        onChange={(e) => setFormCabecera({ ...formCabecera, es_muestra: e.target.checked })}
                      />
                      <div className="text-sm">
                        <div className="font-semibold text-amber-900">Marcar como Muestra (sin cargo)</div>
                        <div className="text-xs text-amber-800">
                          Se descuenta el stock y se registran neto, IVA y comisión para control interno.
                          No se contabiliza en reportes de ventas ni comisiones.
                        </div>
                      </div>
                    </label>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Quick Metrics Card */}
            <Card className="border border-border shadow-sm">
              <CardHeader className="bg-slate-50/50">
                <CardTitle className="text-base text-primary font-semibold">
                  {formCabecera.es_muestra ? "Totales de la muestra (control interno)" : "Cálculo de Totales"}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6 space-y-3 text-sm">
                <div className="flex justify-between pb-2 border-b border-slate-100">
                  <span className="text-muted-foreground">Subtotal Neto:</span>
                  <span className="font-semibold text-slate-800">{formatCLP(totalNeto)}</span>
                </div>
                <div className="flex justify-between pb-2 border-b border-slate-100">
                  <span className="text-muted-foreground">IVA (19%):</span>
                  <span className="font-semibold text-slate-800">{formatCLP(totalBruto - totalNeto)}</span>
                </div>
                <div className="flex justify-between pb-2 border-b border-slate-100 bg-slate-50 p-2 rounded">
                  <span className="text-primary font-bold">Total Bruto:</span>
                  <span className="font-bold text-primary text-base">{formatCLP(totalBruto)}</span>
                </div>
                <div className="flex justify-between pt-2">
                  <span className="text-secondary font-semibold">Comisión Sugerida ({porcentajeComisionVigente}%):</span>
                  <span className="font-bold text-secondary">{formatCLP(totalComision)}</span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* VENTA ITEMS EDITOR */}
          <Card className="border border-border shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between bg-slate-50/50">
              <div>
                <CardTitle className="text-lg text-primary font-bold">Líneas de Detalle</CardTitle>
                <CardDescription>Agrega los productos y define cantidades.</CardDescription>
              </div>
              <Button type="button" onClick={agregarLinea} className="bg-secondary text-secondary-foreground font-semibold">
                <Plus className="mr-1.5 h-4 w-4" /> Agregar Producto
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              {formItems.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted-foreground">Aún no has agregado productos a esta venta.</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Producto (SKU)</TableHead>
                      <TableHead className="w-32">Cantidad</TableHead>
                      <TableHead className="w-44">P. Neto Unitario</TableHead>
                      <TableHead>Subtotal Neto</TableHead>
                      <TableHead>Subtotal Bruto</TableHead>
                      <TableHead>Comisión</TableHead>
                      <TableHead className="w-12"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {formItems.map((item, index) => {
                      const prodInfo = productos.find(p => p.id === item.producto_id);
                      const { escalas } = prodInfo ? parseProductoNombre(prodInfo.nombre) : { escalas: [] };
                      return (
                        <TableRow key={index} className="hover:bg-slate-50/10">
                          <TableCell>
                            <SearchableSelect
                              value={item.producto_id}
                              onValueChange={(v) => handleItemChange(index, "producto_id", v)}
                            >
                              <SelectTrigger className="h-9">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {productos.map((p) => {
                                  const { nombre: cleanNombre } = parseProductoNombre(p.nombre);
                                  return (
                                    <SelectItem key={p.id} value={p.id}>
                                      {p.marcas?.nombre} - {cleanNombre}
                                    </SelectItem>
                                  );
                                })}
                              </SelectContent>
                            </SearchableSelect>
                            {(() => {
                              const stockDisp = inventario[item.producto_id]?.stock_actual ?? 0;
                              const stockMin = inventario[item.producto_id]?.stock_minimo ?? 0;
                              let stockClass = "text-emerald-600 font-semibold";
                              let stockText = `Stock disponible: ${stockDisp} un.`;
                              if (stockDisp === 0) {
                                stockClass = "text-red-600 font-bold";
                                stockText = "Sin stock disponible";
                              } else if (stockDisp <= stockMin) {
                                stockClass = "text-amber-600 font-bold";
                                stockText = `Stock bajo: ${stockDisp} un. (Mín: ${stockMin})`;
                              }
                              return (
                                <div className={`text-[10px] ${stockClass} mt-0.5`}>
                                  {stockText}
                                </div>
                              );
                            })()}
                            {escalas.length > 0 && (
                              <div className="text-[10px] text-muted-foreground mt-0.5">
                                Escala: {escalas.map(e => `${e.cantidadMinima}+ un -> ${formatCLP(e.precioNeto)}`).join(" | ")}
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              min="1"
                              inputMode="numeric"
                              className="h-9"
                              value={item.cantidadTexto ?? String(item.cantidad)}
                              onChange={(e) => handleItemChange(index, "cantidad", e.target.value)}
                            />
                          </TableCell>
                          <TableCell>
                            <div className="relative">
                              <span className="absolute left-2.5 top-2 text-xs text-muted-foreground">$</span>
                              <Input
                                type="number"
                                inputMode="decimal"
                                className="pl-6 h-9"
                                value={item.precioTexto ?? String(item.precio_neto_unit)}
                                onChange={(e) => handleItemChange(index, "precio_neto_unit", e.target.value)}
                              />
                            </div>
                          </TableCell>
                          <TableCell className="font-semibold text-slate-700">{formatCLP(item.subtotal_neto)}</TableCell>
                          <TableCell className="font-semibold text-primary">{formatCLP(item.subtotal_bruto)}</TableCell>
                          <TableCell className="font-semibold text-secondary">{formatCLP(item.comision_item)}</TableCell>
                          <TableCell>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="text-red-500 hover:text-red-700"
                              onClick={() => removerLinea(index)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setView("list")} disabled={guardando}>
              Cancelar
            </Button>
            <Button type="submit" className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold" disabled={guardando}>
              {guardando ? "Registrando Venta..." : "Guardar Venta"}
            </Button>
          </div>
        </form>
      )}

      {/* VISTA DETALLE DE VENTA */}
      {view === "detail" && selectedVenta && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <Button type="button" variant="ghost" onClick={() => setView("list")} className="hover:bg-slate-100">
              <ArrowLeft className="mr-1.5 h-4 w-4" /> Volver al listado
            </Button>
            {isAdmin && (
              <Button 
                type="button" 
                variant="destructive" 
                onClick={() => anularVenta(selectedVenta.id)}
                className="font-semibold"
              >
                Anular Venta
              </Button>
            )}
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {/* Header breakdown */}
            <Card className="md:col-span-2 border border-border shadow-sm">
              <CardHeader className="bg-slate-50/50">
                <CardTitle className="text-xl text-primary font-bold flex items-center gap-2">
                  Ficha de la Venta
                  {selectedVenta.es_muestra && (
                    <Badge variant="outline" className="border-amber-400 bg-amber-50 text-amber-800">Muestra · control interno</Badge>
                  )}
                </CardTitle>
                <CardDescription>Resumen general y datos de facturación.</CardDescription>
              </CardHeader>
              <CardContent className="pt-6 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2 text-sm">
                  <div>
                    <Label className="text-muted-foreground block text-xs uppercase tracking-wider mb-1">Cliente</Label>
                    <div className="font-semibold text-slate-800 text-base">{selectedVenta.clientes?.nombre}</div>
                    {selectedVenta.clientes?.clinica && <div className="text-slate-600 font-medium">{selectedVenta.clientes.clinica}</div>}
                  </div>
                  <div>
                    <Label className="text-muted-foreground block text-xs uppercase tracking-wider mb-1">Ejecutivo Comercial</Label>
                    <div className="font-semibold text-slate-800 text-base">{selectedVenta.usuarios?.nombre}</div>
                  </div>
                  <div>
                    <Label className="text-muted-foreground block text-xs uppercase tracking-wider mb-1">Fecha de Registro</Label>
                    <div className="font-semibold text-slate-800">{formatCalendarDate(selectedVenta.fecha)}</div>
                  </div>
                  <div>
                    <Label className="text-muted-foreground block text-xs uppercase tracking-wider mb-1">Porcentaje Comisión</Label>
                    <div className="font-semibold text-slate-800">{selectedVenta.porcentaje_comision}%</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Financial Details breakdown */}
            <Card className="border border-border shadow-sm">
              <CardHeader className="bg-slate-50/50">
                <CardTitle className="text-base text-primary font-semibold">Desglose Financiero</CardTitle>
              </CardHeader>
              <CardContent className="pt-6 space-y-3 text-sm">
                <div className="flex justify-between pb-2 border-b border-slate-100">
                  <span className="text-muted-foreground">Total Neto:</span>
                  <span className="font-bold text-slate-800">{formatCLP(selectedVenta.total_neto)}</span>
                </div>
                <div className="flex justify-between pb-2 border-b border-slate-100">
                  <span className="text-muted-foreground">IVA (19%):</span>
                  <span className="font-bold text-slate-800">{formatCLP(selectedVenta.total_bruto - selectedVenta.total_neto)}</span>
                </div>
                <div className="flex justify-between pb-2 border-b border-slate-100 bg-slate-50 p-2 rounded">
                  <span className="text-primary font-bold">Total Bruto:</span>
                  <span className="font-extrabold text-primary text-base">{formatCLP(selectedVenta.total_bruto)}</span>
                </div>
                <div className="flex justify-between pt-2">
                  <span className="text-secondary font-semibold">Comisión del Ejecutivo:</span>
                  <span className="font-bold text-secondary">{formatCLP(selectedVenta.total_comision)}</span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Breakdown items table */}
          <Card className="border border-border shadow-sm">
            <CardHeader className="bg-slate-50/50">
              <CardTitle className="text-base text-primary">Detalle de Productos Facturados</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? (
                <div className="p-6 text-sm text-muted-foreground animate-pulse">Cargando productos…</div>
              ) : selectedVentaItems.length === 0 ? (
                <div className="p-6 text-sm text-muted-foreground">Esta venta no contiene ítems de productos.</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Marca</TableHead>
                      <TableHead>Producto (SKU)</TableHead>
                      <TableHead>Cantidad</TableHead>
                      <TableHead>Precio Unitario Neto</TableHead>
                      <TableHead>Subtotal Neto</TableHead>
                      <TableHead>Subtotal Bruto (con IVA)</TableHead>
                      <TableHead>Comisión</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selectedVentaItems.map((item) => {
                      const { nombre: cleanNombre } = parseProductoNombre(item.productos?.nombre || "");
                      return (
                        <TableRow key={item.id} className="hover:bg-slate-50/50">
                          <TableCell className="font-semibold text-slate-800">{item.productos?.marcas?.nombre}</TableCell>
                          <TableCell className="font-medium text-slate-700">{cleanNombre}</TableCell>
                          <TableCell className="text-slate-600">{item.cantidad}</TableCell>
                          <TableCell>{formatCLP(item.precio_neto_unit)}</TableCell>
                          <TableCell className="font-semibold text-slate-700">{formatCLP(item.subtotal_neto)}</TableCell>
                          <TableCell className="font-semibold text-primary">{formatCLP(item.subtotal_bruto)}</TableCell>
                          <TableCell className="font-semibold text-secondary">{formatCLP(item.comision_item)}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Quick-create client dialog */}
      <Dialog open={nuevoClienteOpen} onOpenChange={setNuevoClienteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Nuevo cliente rápido</DialogTitle>
            <DialogDescription>
              Crea un cliente básico para asociarlo a esta venta. Podrás completar el resto de sus datos luego desde Clientes.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={crearClienteRapido} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="nc-nombre">Nombre *</Label>
              <Input
                id="nc-nombre"
                required
                autoFocus
                value={nuevoCliente.nombre}
                onChange={(e) => setNuevoCliente({ ...nuevoCliente, nombre: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="nc-clinica">Clínica</Label>
              <Input
                id="nc-clinica"
                value={nuevoCliente.clinica}
                onChange={(e) => setNuevoCliente({ ...nuevoCliente, clinica: e.target.value })}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="nc-tel">Teléfono</Label>
                <Input
                  id="nc-tel"
                  value={nuevoCliente.telefono}
                  onChange={(e) => setNuevoCliente({ ...nuevoCliente, telefono: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="nc-email">Email</Label>
                <Input
                  id="nc-email"
                  type="email"
                  value={nuevoCliente.email}
                  onChange={(e) => setNuevoCliente({ ...nuevoCliente, email: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setNuevoClienteOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={creandoCliente}>
                {creandoCliente ? "Creando..." : "Crear y seleccionar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
