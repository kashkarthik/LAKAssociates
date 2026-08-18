import { requireRole } from "@/lib/auth/roles";
import { NavShell } from "@/components/nav-shell";
import { TENANT_BACKGROUND_IMAGES } from "@/lib/theme-images";

export default async function TenantLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireRole("tenant");

  return (
    <NavShell
      fullName={profile.full_name}
      backgroundImages={TENANT_BACKGROUND_IMAGES}
      links={[
        { href: "/tenant/dashboard", label: "My Unit" },
        { href: "/tenant/pay-rent", label: "Pay Rent" },
        { href: "/tenant/maintenance", label: "Maintenance" },
        { href: "/tenant/documents", label: "Documents" },
      ]}
    >
      {children}
    </NavShell>
  );
}
