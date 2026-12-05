"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import type { Role } from "@/lib/types";
import { FullLoading } from "@/components/loading";

export function AuthGuard({ role, children }: { role: Role; children: React.ReactNode }) {
  const { session, sessionReady, ready } = useStore();
  const router = useRouter();
  React.useEffect(() => {
    if (!sessionReady) return;
    if (!session) router.replace("/login");
    else if (session.role !== role) router.replace(session.role === "admin" ? "/admin" : "/profesional");
  }, [session, sessionReady, role, router]);
  if (!sessionReady || !ready || !session || session.role !== role) return <FullLoading />;
  return <>{children}</>;
}
