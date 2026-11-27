import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { validateRecoveryPassword } from "@/lib/password-recovery";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Nueva contraseña · DEUSA" },
    { name: "description", content: "Restablece tu contraseña de acceso al sistema comercial DEUSA." },
    { property: "og:title", content: "Nueva contraseña · DEUSA" },
    { property: "og:description", content: "Recuperación segura de acceso al sistema comercial DEUSA." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const [status, setStatus] = useState<"checking" | "ready" | "invalid" | "done">("checking");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const recoveryLink = hash.get("type") === "recovery";
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (active && event === "PASSWORD_RECOVERY" && session) setStatus("ready");
    });
    // getUser validates the session established by the emailed recovery link.
    void supabase.auth.getUser().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (recoveryLink && data.user && !sessionError) setStatus("ready");
      else setStatus((current) => current === "ready" ? current : "invalid");
      // Remove recovery credentials from the visible URL after processing.
      if (window.location.hash) window.history.replaceState(null, "", window.location.pathname);
    }).catch(() => { if (active) setStatus("invalid"); });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (status !== "ready") return;
    const validation = validateRecoveryPassword(password, confirmation);
    if (validation) { setError(validation); return; }
    setSaving(true);
    setError("");
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(updateError.code === "weak_password"
          ? "Elige una contraseña más segura que no aparezca en filtraciones conocidas."
          : "No se pudo actualizar la contraseña. Solicita un nuevo enlace o vuelve a intentarlo.");
        return;
      }
      setPassword("");
      setConfirmation("");
      await supabase.auth.signOut({ scope: "local" });
      setStatus("done");
    } catch {
      setError("No se pudo conectar. Vuelve a intentarlo.");
    } finally { setSaving(false); }
  }

  return <div className="flex min-h-screen items-center justify-center bg-background p-4">
    <Card className="w-full max-w-md border-t-4 border-t-primary">
      <CardHeader>
        <CardTitle className="text-2xl text-primary">DEUSA</CardTitle>
        <CardDescription>Nueva contraseña</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {status === "checking" && <p role="status">Verificando enlace…</p>}
        {status === "invalid" && <>
          <p role="alert" className="text-sm text-destructive">El enlace de recuperación no es válido o ha vencido.</p>
          <Button asChild className="w-full"><Link to="/auth" search={{ recovery: true }}>Solicitar nuevo enlace</Link></Button>
        </>}
        {status === "done" && <>
          <p role="status" className="text-sm">Tu contraseña se actualizó correctamente.</p>
          <Button asChild className="w-full"><Link to="/auth">Iniciar sesión</Link></Button>
        </>}
        {status === "ready" && <form onSubmit={save} className="space-y-4">
          <div className="space-y-2"><Label htmlFor="new-password">Nueva contraseña</Label>
            <Input id="new-password" autoComplete="new-password" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="confirm-password">Confirmar contraseña</Label>
            <Input id="confirm-password" autoComplete="new-password" type="password" required minLength={8} value={confirmation} onChange={(e) => setConfirmation(e.target.value)} /></div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={saving} className="w-full">{saving ? "Guardando…" : "Guardar contraseña"}</Button>
        </form>}
      </CardContent>
    </Card>
  </div>;
}