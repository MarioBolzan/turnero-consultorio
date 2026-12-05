import { AuthGuard } from "@/components/shared/auth-guard";

export default function ProLayout({ children }: LayoutProps<"/profesional">) {
  return <AuthGuard role="professional">{children}</AuthGuard>;
}
