import { requireRole } from "@/lib/auth/roles";
import { NavShell } from "@/components/nav-shell";
import { VENDOR_BACKGROUND_IMAGES } from "@/lib/theme-images";

export default async function VendorLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireRole("vendor");

  return (
    <NavShell
      fullName={profile.full_name}
      backgroundImages={VENDOR_BACKGROUND_IMAGES}
      links={[
        { href: "/vendor/dashboard", label: "Jobs" },
        { href: "/vendor/payments", label: "Payments" },
      ]}
    >
      {children}
    </NavShell>
  );
}
