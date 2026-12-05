"use client";
import * as React from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Botón de borrado con confirmación en 2 clics (sin diálogos del navegador). */
export function ConfirmDelete({ onConfirm, label = "Eliminar" }: { onConfirm: () => void; label?: string }) {
  const [armed, setArmed] = React.useState(false);
  React.useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);
  return armed ? (
    <Button size="sm" variant="destructive" onClick={() => { setArmed(false); onConfirm(); }}>¿Confirmar?</Button>
  ) : (
    <Button size="icon-sm" variant="ghost" onClick={() => setArmed(true)} aria-label={label}><Trash2 /></Button>
  );
}
