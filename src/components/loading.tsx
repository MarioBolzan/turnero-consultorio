import { Loader2 } from "lucide-react";
export function FullLoading({ label = "Cargando…" }: { label?: string }) {
  return (
    <div className="text-muted-foreground flex min-h-[50vh] flex-1 items-center justify-center gap-2 text-sm">
      <Loader2 className="size-4 animate-spin" /> {label}
    </div>
  );
}
