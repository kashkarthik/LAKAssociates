import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { PayRentForm } from "@/components/payments/pay-rent-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

function formatPeriod(period: string) {
  return new Date(`${period}T00:00:00`).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
}

export default async function PayRentPage() {
  const tenant = await requireRole("tenant");
  const supabase = await createClient();

  const { data: lease } = await supabase
    .from("leases")
    .select("id, monthly_rent_cents")
    .eq("tenant_id", tenant.id)
    .eq("status", "active")
    .maybeSingle();

  const now = new Date();
  const currentPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;

  const { data: payments } = lease
    ? await supabase
        .from("rent_payments")
        .select("id, amount_cents, status, period, created_at")
        .eq("lease_id", lease.id)
        .order("created_at", { ascending: false })
    : { data: [] };

  const paidThisPeriod = payments?.some(
    (p) => p.period === currentPeriod && p.status === "succeeded",
  );

  return (
    <div className="max-w-md space-y-6">
      <h1 className="text-xl font-semibold">Pay rent</h1>

      {!lease ? (
        <p className="text-muted-foreground">No active lease found for your account.</p>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              ${(lease.monthly_rent_cents / 100).toLocaleString()} — {formatPeriod(currentPeriod)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {paidThisPeriod ? (
              <div className="flex items-center gap-2">
                <Badge variant="success">Paid</Badge>
                <span className="text-sm text-muted-foreground">
                  You&apos;re all set for {formatPeriod(currentPeriod)}.
                </span>
              </div>
            ) : (
              <PayRentForm />
            )}
          </CardContent>
        </Card>
      )}

      {payments && payments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Payment history</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {payments.map((payment) => (
              <div key={payment.id} className="flex items-center justify-between text-sm">
                <p className="text-muted-foreground">{formatPeriod(payment.period)}</p>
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
          </CardContent>
        </Card>
      )}
    </div>
  );
}
