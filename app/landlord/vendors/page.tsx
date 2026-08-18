import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { MAINTENANCE_CATEGORY_LABELS } from "@/lib/constants";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { InviteVendorDialog } from "@/components/vendors/invite-vendor-dialog";

export default async function LandlordVendorsPage() {
  const landlord = await requireRole("landlord");
  const supabase = await createClient();

  const { data: roster } = await supabase
    .from("landlord_vendors")
    .select("vendor_id")
    .eq("landlord_id", landlord.id);

  const vendorIds = (roster ?? []).map((r) => r.vendor_id);
  const { data: vendors } = vendorIds.length
    ? await supabase
        .from("profiles")
        .select("id, full_name, email, vendor_business_name, vendor_categories")
        .in("id", vendorIds)
    : { data: [] };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Vendors</h1>
        <InviteVendorDialog />
      </div>

      {!vendors?.length ? (
        <p className="text-muted-foreground">
          No vendors on your roster yet. Invite a plumber, electrician, or other service provider to
          get started.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {vendors.map((vendor) => (
            <Card key={vendor.id}>
              <CardHeader>
                <CardTitle className="text-base">
                  {vendor.vendor_business_name || vendor.full_name}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {vendor.vendor_business_name && (
                  <p className="text-muted-foreground">{vendor.full_name}</p>
                )}
                <p className="text-muted-foreground">{vendor.email}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(vendor.vendor_categories ?? []).map((category) => (
                    <Badge key={category} variant="secondary">
                      {MAINTENANCE_CATEGORY_LABELS[category]}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
