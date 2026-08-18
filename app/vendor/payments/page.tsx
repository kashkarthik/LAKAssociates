import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ConnectStripeButton } from "@/components/payments/connect-stripe-button";

export default async function VendorPaymentsPage() {
  const vendor = await requireRole("vendor");
  const supabase = await createClient();

  const { data: account } = await supabase
    .from("stripe_accounts")
    .select("payouts_enabled, details_submitted")
    .eq("profile_id", vendor.id)
    .maybeSingle();

  const { data: payouts } = await supabase
    .from("vendor_payouts")
    .select("id, amount_cents, status, created_at, maintenance_request_id")
    .eq("vendor_id", vendor.id)
    .order("created_at", { ascending: false });

  const requestIds = [...new Set((payouts ?? []).map((p) => p.maintenance_request_id))];
  const { data: requests } = requestIds.length
    ? await supabase.from("maintenance_requests").select("id, title").in("id", requestIds)
    : { data: [] };
  const requestById = new Map((requests ?? []).map((r) => [r.id, r]));

  return (
    <div className="max-w-xl space-y-6">
      <h1 className="text-xl font-semibold">Payments</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Getting paid</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          {account?.payouts_enabled ? (
            <div className="flex items-center gap-2">
              <Badge variant="success">Connected</Badge>
              <span className="text-muted-foreground">
                Job payouts will be sent to your connected account.
              </span>
            </div>
          ) : account ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge variant="warning">Setup incomplete</Badge>
                <span className="text-muted-foreground">Finish connecting to receive payouts.</span>
              </div>
              <ConnectStripeButton returnPath="/vendor/payments" label="Finish setup" />
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-muted-foreground">
                Connect a payout account so landlords can pay you for completed jobs.
              </p>
              <ConnectStripeButton returnPath="/vendor/payments" label="Connect payout account" />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Payouts</CardTitle>
        </CardHeader>
        <CardContent>
          {!payouts?.length ? (
            <p className="text-sm text-muted-foreground">No payouts yet.</p>
          ) : (
            <div className="space-y-2">
              {payouts.map((payout) => (
                <div key={payout.id} className="flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium">
                      {requestById.get(payout.maintenance_request_id)?.title ?? "Job"}
                    </p>
                    <p className="text-muted-foreground">
                      {new Date(payout.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-heading font-semibold">
                      ${(payout.amount_cents / 100).toLocaleString()}
                    </span>
                    <Badge
                      variant={
                        payout.status === "succeeded"
                          ? "success"
                          : payout.status === "reversed"
                            ? "destructive"
                            : "warning"
                      }
                    >
                      {payout.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
