import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { getAvailableBalanceCents } from "@/lib/actions/withdrawals";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ConnectStripeButton } from "@/components/payments/connect-stripe-button";
import { WithdrawForm } from "@/components/payments/withdraw-form";

export default async function LandlordPaymentsPage() {
  const landlord = await requireRole("landlord");
  const supabase = await createClient();

  const { data: account } = await supabase
    .from("stripe_accounts")
    .select("payouts_enabled, details_submitted")
    .eq("profile_id", landlord.id)
    .maybeSingle();

  const { data: payments } = await supabase
    .from("rent_payments")
    .select("id, amount_cents, status, created_at, tenant_id")
    .eq("landlord_id", landlord.id)
    .order("created_at", { ascending: false });

  const tenantIds = [...new Set((payments ?? []).map((p) => p.tenant_id))];
  const { data: tenants } = tenantIds.length
    ? await supabase.from("profiles").select("id, full_name").in("id", tenantIds)
    : { data: [] };
  const tenantById = new Map((tenants ?? []).map((t) => [t.id, t]));

  const { data: withdrawals } = await supabase
    .from("landlord_withdrawals")
    .select("id, amount_cents, status, created_at")
    .eq("landlord_id", landlord.id)
    .order("created_at", { ascending: false });

  const availableCents = await getAvailableBalanceCents(supabase, landlord.id);

  return (
    <div className="max-w-xl space-y-6">
      <h1 className="text-xl font-semibold">Payments</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Receiving rent</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          {account?.payouts_enabled ? (
            <div className="flex items-center gap-2">
              <Badge variant="success">Connected</Badge>
              <span className="text-muted-foreground">
                Rent payments will be deposited to your connected account.
              </span>
            </div>
          ) : account ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge variant="warning">Setup incomplete</Badge>
                <span className="text-muted-foreground">Finish connecting to start collecting rent.</span>
              </div>
              <ConnectStripeButton returnPath="/landlord/payments" label="Finish setup" />
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-muted-foreground">
                Connect a payout account to start collecting rent through the portal.
              </p>
              <ConnectStripeButton returnPath="/landlord/payments" label="Connect payout account" />
            </div>
          )}
        </CardContent>
      </Card>

      {account?.payouts_enabled && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Withdraw</CardTitle>
          </CardHeader>
          <CardContent>
            <WithdrawForm availableCents={availableCents} />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Rent payments</CardTitle>
        </CardHeader>
        <CardContent>
          {!payments?.length ? (
            <p className="text-sm text-muted-foreground">No rent payments yet.</p>
          ) : (
            <div className="space-y-2">
              {payments.map((payment) => (
                <div key={payment.id} className="flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium">
                      {tenantById.get(payment.tenant_id)?.full_name ?? "Tenant"}
                    </p>
                    <p className="text-muted-foreground">
                      {new Date(payment.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-heading font-semibold">
                      ${(payment.amount_cents / 100).toLocaleString()}
                    </span>
                    <Badge
                      variant={
                        payment.status === "succeeded"
                          ? "success"
                          : payment.status === "failed"
                            ? "destructive"
                            : "warning"
                      }
                    >
                      {payment.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Withdrawals</CardTitle>
        </CardHeader>
        <CardContent>
          {!withdrawals?.length ? (
            <p className="text-sm text-muted-foreground">No withdrawals yet.</p>
          ) : (
            <div className="space-y-2">
              {withdrawals.map((withdrawal) => (
                <div key={withdrawal.id} className="flex items-center justify-between text-sm">
                  <p className="text-muted-foreground">
                    {new Date(withdrawal.created_at).toLocaleDateString()}
                  </p>
                  <div className="flex items-center gap-2">
                    <span className="font-heading font-semibold">
                      ${(withdrawal.amount_cents / 100).toLocaleString()}
                    </span>
                    <Badge variant={withdrawal.status === "succeeded" ? "success" : "warning"}>
                      {withdrawal.status}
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
