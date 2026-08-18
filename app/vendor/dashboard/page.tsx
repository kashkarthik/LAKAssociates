import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import {
  MAINTENANCE_STATUS_LABELS,
  MAINTENANCE_STATUS_BADGE_VARIANT,
} from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { JobCard } from "@/components/vendors/job-card";

export default async function VendorDashboardPage() {
  const vendor = await requireRole("vendor");
  const supabase = await createClient();

  const { data: myJobs } = await supabase
    .from("maintenance_requests")
    .select("id, title, category, status, unit_id")
    .eq("assigned_vendor_id", vendor.id)
    .order("created_at", { ascending: false });

  const { data: openJobs } = await supabase
    .from("maintenance_requests")
    .select("id, title, category, created_at, unit_id")
    .is("assigned_vendor_id", null)
    .not("status", "in", "(completed,cancelled)")
    .order("created_at", { ascending: false });

  const unitIds = [
    ...new Set([...(myJobs ?? []), ...(openJobs ?? [])].map((r) => r.unit_id)),
  ];
  const { data: units } = unitIds.length
    ? await supabase.from("units").select("id, property_id").in("id", unitIds)
    : { data: [] };
  const propertyIdByUnit = new Map((units ?? []).map((u) => [u.id, u.property_id]));

  const propertyIds = [...new Set((units ?? []).map((u) => u.property_id))];
  const { data: properties } = propertyIds.length
    ? await supabase.from("properties").select("id, name, city, state").in("id", propertyIds)
    : { data: [] };
  const propertyById = new Map((properties ?? []).map((p) => [p.id, p]));

  function propertyLabel(unitId: string) {
    const property = propertyById.get(propertyIdByUnit.get(unitId) ?? "");
    return property ? `${property.name}, ${property.city}, ${property.state}` : null;
  }

  const { data: myQuotes } = await supabase
    .from("quotes")
    .select("maintenance_request_id, status")
    .eq("vendor_id", vendor.id);
  const quoteStatusByRequest = new Map((myQuotes ?? []).map((q) => [q.maintenance_request_id, q.status]));

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <h1 className="text-xl font-semibold">My jobs</h1>
        {!myJobs?.length ? (
          <p className="text-muted-foreground">No jobs assigned to you yet.</p>
        ) : (
          <div className="space-y-3">
            {myJobs.map((job) => (
              <JobCard
                key={job.id}
                requestId={job.id}
                title={job.title}
                category={job.category}
                propertyLabel={propertyLabel(job.unit_id)}
                badge={
                  <Badge variant={MAINTENANCE_STATUS_BADGE_VARIANT[job.status]}>
                    {MAINTENANCE_STATUS_LABELS[job.status]}
                  </Badge>
                }
              />
            ))}
          </div>
        )}
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold">Open jobs</h2>
        {!openJobs?.length ? (
          <p className="text-muted-foreground">
            No open jobs matching your service categories right now.
          </p>
        ) : (
          <div className="space-y-3">
            {openJobs.map((request) => {
              const quoteStatus = quoteStatusByRequest.get(request.id);
              return (
                <JobCard
                  key={request.id}
                  requestId={request.id}
                  title={request.title}
                  category={request.category}
                  propertyLabel={propertyLabel(request.unit_id)}
                  badge={
                    quoteStatus && (
                      <Badge variant={quoteStatus === "pending" ? "warning" : "secondary"}>
                        {quoteStatus === "pending" ? "Quote sent" : quoteStatus}
                      </Badge>
                    )
                  }
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
