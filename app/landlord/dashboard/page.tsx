import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { PropertyCard } from "@/components/properties/property-card";
import { buttonVariants } from "@/components/ui/button";

export default async function LandlordDashboardPage() {
  const landlord = await requireRole("landlord");
  const supabase = await createClient();

  const { data: properties } = await supabase
    .from("properties")
    .select("id, name, address_line1, city, state")
    .eq("landlord_id", landlord.id)
    .order("created_at", { ascending: false });

  const { data: openRequests } = await supabase
    .from("maintenance_requests")
    .select("unit_id")
    .eq("landlord_id", landlord.id)
    .not("status", "in", "(completed,cancelled)");

  // Fetched as flat queries (rather than a nested `properties -> units`
  // select) and joined here in JS, since the hand-authored Database type
  // doesn't encode foreign-key Relationships for embedded-resource selects.
  const { data: units } = await supabase.from("units").select("id, property_id");
  const propertyIdByUnitId = new Map((units ?? []).map((u) => [u.id, u.property_id]));
  const unitCountByProperty = new Map<string, number>();
  for (const unit of units ?? []) {
    unitCountByProperty.set(unit.property_id, (unitCountByProperty.get(unit.property_id) ?? 0) + 1);
  }
  const openCountByProperty = new Map<string, number>();
  for (const request of openRequests ?? []) {
    const propertyId = propertyIdByUnitId.get(request.unit_id);
    if (!propertyId) continue;
    openCountByProperty.set(propertyId, (openCountByProperty.get(propertyId) ?? 0) + 1);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Your properties</h1>
        <Link href="/landlord/properties/new" className={buttonVariants()}>
          Add property
        </Link>
      </div>

      {!properties?.length ? (
        <p className="text-muted-foreground">
          No properties yet.{" "}
          <Link href="/landlord/properties/new" className="underline underline-offset-4">
            Add your first one
          </Link>
          .
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {properties.map((property) => (
            <PropertyCard
              key={property.id}
              id={property.id}
              name={property.name}
              addressLine1={property.address_line1}
              city={property.city}
              state={property.state}
              unitCount={unitCountByProperty.get(property.id) ?? 0}
              openRequestCount={openCountByProperty.get(property.id) ?? 0}
            />
          ))}
        </div>
      )}
    </div>
  );
}
