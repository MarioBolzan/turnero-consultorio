"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Building2, CalendarDays, ExternalLink, HeartPulse, LayoutDashboard, LogOut, Menu, RotateCcw, Shapes, ShieldPlus, Sparkles, Stethoscope, Users } from "lucide-react";
import { useStore } from "@/lib/store";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { DemoBanner } from "@/components/demo-banner";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/admin", label: "Tablero del día", icon: LayoutDashboard },
  { href: "/admin/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/admin/pacientes", label: "Pacientes", icon: Users },
  { href: "/admin/profesionales", label: "Profesionales", icon: Stethoscope },
  { href: "/admin/servicios", label: "Servicios", icon: Sparkles },
  { href: "/admin/especialidades", label: "Especialidades", icon: Shapes },
  { href: "/admin/obras-sociales", label: "Obras sociales", icon: ShieldPlus },
  { href: "/admin/configuracion", label: "Configuración", icon: Building2 },
];

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav className="grid gap-1">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = href === "/admin" ? path === "/admin" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition", active ? "bg-primary text-primary-foreground shadow-sm" : "text-foreground/80 hover:bg-accent")}
          >
            <Icon className="size-4" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const { session, signOut, mode, resetDemo } = useStore();
  const router = useRouter();
  const [open, setOpen] = React.useState(false);

  const footer = (
    <div className="mt-auto grid gap-2 border-t pt-4 text-sm">
      <div className="px-1">
        <div className="font-medium">{session?.name}</div>
        <div className="text-muted-foreground text-xs">{session?.email}</div>
      </div>
      <Button asChild variant="ghost" size="sm" className="justify-start"><Link href="/" target="_blank"><ExternalLink />Ver portal de turnos</Link></Button>
      {mode === "demo" && <Button variant="ghost" size="sm" className="justify-start" onClick={resetDemo}><RotateCcw />Reiniciar datos demo</Button>}
      <Button variant="ghost" size="sm" className="justify-start" onClick={async () => { await signOut(); router.push("/login"); }}><LogOut />Cerrar sesión</Button>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col">
      <DemoBanner />
      <div className="flex flex-1">
        <aside className="bg-sidebar sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-6 border-r p-4 lg:flex">
          <Brand subtitle="Recepción & Administración" />
          <Nav />
          {footer}
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="bg-white/80 sticky top-0 z-20 flex items-center justify-between border-b px-4 py-3 backdrop-blur lg:hidden">
            <Brand subtitle="Recepción" />
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild><Button variant="outline" size="icon" aria-label="Menú"><Menu /></Button></SheetTrigger>
              <SheetContent side="left" className="flex flex-col gap-6 p-4">
                <SheetTitle className="flex items-center gap-2"><HeartPulse className="text-primary size-5" />Menú</SheetTitle>
                <Nav onNavigate={() => setOpen(false)} />
                {footer}
              </SheetContent>
            </Sheet>
          </header>
          <main className="mx-auto w-full max-w-7xl flex-1 p-4 md:p-6">{children}</main>
        </div>
      </div>
    </div>
  );
}

export function PageHeader({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-muted-foreground text-sm">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
