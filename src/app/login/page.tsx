"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, ClipboardList, Loader2, Lock, Stethoscope } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { DEMO_PASSWORD, DEMO_USERS } from "@/lib/seed";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Brand } from "@/components/brand";
import { DemoBanner } from "@/components/demo-banner";
import type { Session } from "@/lib/types";

export default function LoginPage() {
  const { signIn, session, sessionReady, mode, data } = useStore();
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const go = React.useCallback((s: Session) => router.push(s.role === "admin" ? "/admin" : "/profesional"), [router]);

  React.useEffect(() => {
    if (sessionReady && session) go(session);
  }, [sessionReady, session, go]);

  async function doLogin(e?: React.FormEvent, creds?: { email: string; password: string }) {
    e?.preventDefault();
    setLoading(true);
    try {
      const s = await signIn(creds?.email ?? email, creds?.password ?? password);
      toast.success(`Bienvenido/a, ${s.name}`);
      go(s);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-[color-mix(in_oklab,var(--primary)_10%,white)] to-white">
      <DemoBanner />
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-4 py-10">
        <div className="flex items-center justify-between">
          <Brand subtitle="Acceso del equipo" />
          <Button asChild variant="ghost" size="sm"><Link href="/"><ArrowLeft />Turnos</Link></Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Lock className="size-4" />Iniciar sesión</CardTitle>
            <CardDescription>Recepción, administración y profesionales.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={doLogin} className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="password">Contraseña</Label>
                <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
              <Button type="submit" disabled={loading}>{loading && <Loader2 className="animate-spin" />}Ingresar</Button>
            </form>
          </CardContent>
        </Card>

        {mode === "demo" && (
          <Card className="border-dashed">
            <CardHeader>
              <CardTitle className="text-base">Acceso rápido demo</CardTitle>
              <CardDescription>Elegí un rol para entrar directo. Contraseña de todos: <code className="font-mono">{DEMO_PASSWORD}</code></CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2">
              {DEMO_USERS.map((u) => {
                const pro = data.professionals.find((p) => p.id === u.professional_id);
                return (
                  <button
                    key={u.id}
                    disabled={loading}
                    onClick={() => doLogin(undefined, { email: u.email, password: u.password })}
                    className="hover:border-primary hover:bg-accent group flex cursor-pointer items-center gap-3 rounded-lg border bg-white p-3 text-left transition"
                    data-testid={`demo-${u.role}-${u.email.split("@")[0]}`}
                  >
                    <div className="grid size-9 place-items-center rounded-full text-white" style={{ background: u.role === "admin" ? "var(--primary)" : pro?.color ?? "#64748b" }}>
                      {u.role === "admin" ? <ClipboardList className="size-4" /> : <Stethoscope className="size-4" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium">{u.name}</div>
                      <div className="text-muted-foreground text-xs">{u.role === "admin" ? "Administrador / Recepción" : "Profesional"} · {u.email}</div>
                    </div>
                    <ArrowRight className="text-muted-foreground group-hover:text-primary size-4" />
                  </button>
                );
              })}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
