import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Sistema comercial · DEUSA" },
    { name: "description", content: "Gestión comercial de clientes, ventas e inventario de DEUSA." },
    { property: "og:title", content: "Sistema comercial · DEUSA" },
    { property: "og:description", content: "Gestión comercial de clientes, ventas e inventario de DEUSA." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  beforeLoad: () => {
    throw redirect({ to: "/dashboard" });
  },
});
