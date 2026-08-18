import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function TenantDashboardPage() {
  const tenant = await requireRole("tenant");
  const supabase = await createClient();

  const { data: lease } = await supabase
    .from("leases")
    .select("id, unit_id, monthly_rent_cents, start_date, end_date")
    .eq("tenant_id", tenant.id)
    .eq("status", "active")
    .maybeSingle();

  if (!lease) {
    return (
      <p className="text-muted-foreground">
        No active lease on file yet. Contact your landlord if you think this is a mistake.
      </p>
    );
  }

  const { data: unit } = await supabase
    .from("units")
    .select("id, unit_label, property_id")
    .eq("id", lease.unit_id)
    .single();

  const { data: property } = unit
    ? await supabase
        .from("properties")
        .select("name, address_line1, address_line2, city, state, zip")
        .eq("id", unit.property_id)
        .single()
    : { data: null };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Your unit</h1>
      <Card className="max-w-md">
        <CardHeader>
          <CardTitle>
            {property?.name} {unit ? `— ${unit.unit_label}` : ""}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {property && (
            <p className="text-muted-foreground">
              {property.address_line1}
              {property.address_line2 ? `, ${property.address_line2}` : ""}, {property.city},{" "}
              {property.state} {property.zip}
            </p>
          )}
          <p>Monthly rent: ${(lease.monthly_rent_cents / 100).toLocaleString()}</p>
          <p>Lease start: {lease.start_date}</p>
          {lease.end_date && <p>Lease end: {lease.end_date}</p>}
        </CardContent>
      </Card>
    </div>
  );
}
