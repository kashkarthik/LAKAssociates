import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AddUnitForm } from "@/components/properties/add-unit-form";
import { UnitCard } from "@/components/properties/unit-card";
import { EditPropertyDialog } from "@/components/properties/edit-property-dialog";
import { DeletePropertyDialog } from "@/components/properties/delete-property-dialog";

export default async function PropertyDetailPage({
  params,
}: {
  params: Promise<{ propertyId: string }>;
}) {
  await requireRole("landlord");
  const { propertyId } = await params;
  const supabase = await createClient();

  const { data: property } = await supabase
    .from("properties")
    .select("*")
    .eq("id", propertyId)
    .single();

  if (!property) notFound();

  // Landlord-only: property_notes has no tenant RLS policy at all, so this
  // query is safe even if a tenant-facing page ever copies this pattern by
  // mistake -- there's simply nothing for RLS to return them.
  const { data: propertyNotes } = await supabase
    .from("property_notes")
    .select("notes")
    .eq("property_id", propertyId)
    .maybeSingle();

  const { data: units } = await supabase
    .from("units")
    .select("id, unit_label, bedrooms, bathrooms")
    .eq("property_id", propertyId)
    .order("unit_label");

  const unitIds = (units ?? []).map((u) => u.id);

  const { data: leases } = unitIds.length
    ? await supabase
        .from("leases")
        .select("id, unit_id, tenant_id, status, monthly_rent_cents")
        .in("unit_id", unitIds)
        .eq("status", "active")
    : { data: [] };

  const tenantIds = (leases ?? []).map((l) => l.tenant_id);
  const { data: tenantProfiles } = tenantIds.length
    ? await supabase.from("profiles").select("id, full_name, email").in("id", tenantIds)
    : { data: [] };
  const tenantById = new Map((tenantProfiles ?? []).map((p) => [p.id, p]));

  const { data: openRequests } = unitIds.length
    ? await supabase
        .from("maintenance_requests")
        .select("id, unit_id, title, category, status")
        .in("unit_id", unitIds)
        .not("status", "in", "(completed,cancelled)")
    : { data: [] };

  const leaseIds = (leases ?? []).map((l) => l.id);
  const { data: documents } = leaseIds.length
    ? await supabase
        .from("documents")
        .select("id, lease_id, file_name")
        .in("lease_id", leaseIds)
    : { data: [] };
  const documentsByLease = new Map<string, typeof documents>();
  for (const doc of documents ?? []) {
    if (!doc.lease_id) continue;
    const list = documentsByLease.get(doc.lease_id) ?? [];
    list.push(doc);
    documentsByLease.set(doc.lease_id, list);
  }

  const leasesByUnit = new Map(
    (leases ?? []).map((l) => [
      l.unit_id,
      {
        ...l,
        tenant: tenantById.get(l.tenant_id) ?? { full_name: "Tenant", email: "" },
        documents: documentsByLease.get(l.id) ?? [],
      },
    ]),
  );
  const requestsByUnit = new Map<string, typeof openRequests>();
  for (const request of openRequests ?? []) {
    const list = requestsByUnit.get(request.unit_id) ?? [];
    list.push(request);
    requestsByUnit.set(request.unit_id, list);
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex items-start justify-between gap-4">
          <div>
            <h1 className="font-heading text-xl font-semibold">{property.name}</h1>
            <p className="text-muted-foreground">
              {property.address_line1}
              {property.address_line2 ? `, ${property.address_line2}` : ""}, {property.city},{" "}
              {property.state} {property.zip}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <EditPropertyDialog property={{ ...property, notes: propertyNotes?.notes ?? null }} />
            <DeletePropertyDialog propertyId={property.id} />
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {(units ?? []).map((unit) => (
          <UnitCard
            key={unit.id}
            propertyId={property.id}
            unit={unit}
            lease={leasesByUnit.get(unit.id) ?? null}
            openRequests={requestsByUnit.get(unit.id) ?? []}
          />
        ))}
      </div>

      <Card className="max-w-sm">
        <CardHeader>
          <CardTitle className="text-base">Add another unit</CardTitle>
        </CardHeader>
        <CardContent>
          <AddUnitForm propertyId={property.id} />
        </CardContent>
      </Card>
    </div>
  );
}
