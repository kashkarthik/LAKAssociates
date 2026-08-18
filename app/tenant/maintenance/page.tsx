import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import {
  MAINTENANCE_CATEGORY_LABELS,
  MAINTENANCE_STATUS_LABELS,
  MAINTENANCE_STATUS_BADGE_VARIANT,
} from "@/lib/constants";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";

export default async function TenantMaintenanceListPage() {
  const tenant = await requireRole("tenant");
  const supabase = await createClient();

  const { data: requests } = await supabase
    .from("maintenance_requests")
    .select("id, title, category, status, created_at")
    .eq("tenant_id", tenant.id)
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Maintenance requests</h1>
        <Link href="/tenant/maintenance/new" className={buttonVariants()}>
          Report a problem
        </Link>
      </div>

      {!requests?.length ? (
        <p className="text-muted-foreground">
          No maintenance requests yet.{" "}
          <Link href="/tenant/maintenance/new" className="underline underline-offset-4">
            Report your first one
          </Link>
          .
        </p>
      ) : (
        <div className="space-y-3">
          {requests.map((request) => (
            <Link key={request.id} href={`/tenant/maintenance/${request.id}`}>
              <Card className="transition-colors hover:border-foreground/30">
                <CardContent className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{request.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {MAINTENANCE_CATEGORY_LABELS[request.category]} · Submitted{" "}
                      {new Date(request.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <Badge variant={MAINTENANCE_STATUS_BADGE_VARIANT[request.status]}>
                    {MAINTENANCE_STATUS_LABELS[request.status]}
                  </Badge>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
