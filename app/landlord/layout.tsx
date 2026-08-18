import { requireRole } from "@/lib/auth/roles";
import { NavShell } from "@/components/nav-shell";
import { LANDLORD_BACKGROUND_IMAGES } from "@/lib/theme-images";

export default async function LandlordLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireRole("landlord");

  return (
    <NavShell
      fullName={profile.full_name}
      backgroundImages={LANDLORD_BACKGROUND_IMAGES}
      links={[
        { href: "/landlord/dashboard", label: "Properties" },
        { href: "/landlord/maintenance", label: "Maintenance" },
        { href: "/landlord/vendors", label: "Vendors" },
        { href: "/landlord/payments", label: "Payments" },
      ]}
    >
      {children}
    </NavShell>
  );
}
