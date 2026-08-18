import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { getChatThreadData } from "@/lib/chat-data";
import { sendMessage } from "@/lib/actions/chat";
import { MAINTENANCE_CATEGORY_LABELS } from "@/lib/constants";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusSelect } from "@/components/maintenance/status-select";
import { ChatThread } from "@/components/chat/chat-thread";
import { QuotePanel } from "@/components/quotes/quote-panel";
import { DeleteRequestDialog } from "@/components/maintenance/delete-request-dialog";
import { PayVendorDialog } from "@/components/payments/pay-vendor-dialog";
import { RequestPaymentDialog } from "@/components/payments/request-payment-dialog";
import { PaymentRequestCard } from "@/components/payments/payment-request-card";

export default async function LandlordMaintenanceDetailPage({
  params,
}: {
  params: Promise<{ requestId: string }>;
}) {
  const landlord = await requireRole("landlord");
  const { requestId } = await params;
  const supabase = await createClient();

  const { data: request } = await supabase
    .from("maintenance_requests")
    .select("*")
    .eq("id", requestId)
    .eq("landlord_id", landlord.id)
    .single();

  if (!request) notFound();

  const { data: tenant } = await supabase
    .from("profiles")
    .select("full_name, email, phone")
    .eq("id", request.tenant_id)
    .single();

  const { data: quotes } = await supabase
    .from("quotes")
    .select("id, vendor_id, amount_cents, notes, status, proposed_by")
    .eq("maintenance_request_id", requestId)
    .order("created_at", { ascending: false });

  const vendorIds = [...new Set((quotes ?? []).map((q) => q.vendor_id))];
  const { data: vendorProfiles } = vendorIds.length
    ? await supabase
        .from("profiles")
        .select("id, full_name, vendor_business_name")
        .in("id", vendorIds)
    : { data: [] };
  const vendorById = new Map((vendorProfiles ?? []).map((v) => [v.id, v]));
  const acceptedQuote = quotes?.find((q) => q.status === "accepted");

  const { data: payout } = acceptedQuote
    ? await supabase
        .from("vendor_payouts")
        .select("id, amount_cents, created_at")
        .eq("quote_id", acceptedQuote.id)
        .maybeSingle()
    : { data: null };

  const { data: paymentRequests } = await supabase
    .from("payment_requests")
    .select("id, amount_cents, note, status, requested_by, payer_id")
    .eq("maintenance_request_id", requestId)
    .order("created_at", { ascending: false });

  const chat = await getChatThreadData(supabase, request.id);
  const path = `/landlord/maintenance/${request.id}`;

  return (
    <div className="max-w-xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-4">
            <span>{request.title}</span>
            <StatusSelect requestId={request.id} status={request.status} />
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p className="text-muted-foreground">{MAINTENANCE_CATEGORY_LABELS[request.category]}</p>
          <p>{request.description}</p>
          {tenant && (
            <p className="text-muted-foreground">
              Reported by {tenant.full_name} ({tenant.email})
            </p>
          )}
          <p className="text-muted-foreground">
            Submitted {new Date(request.created_at).toLocaleDateString()}
          </p>
          <DeleteRequestDialog requestId={request.id} />
        </CardContent>
      </Card>

      {quotes && quotes.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Quotes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {quotes.map((quote) => {
              const vendor = vendorById.get(quote.vendor_id);
              return (
                <QuotePanel
                  key={quote.id}
                  quote={{
                    ...quote,
                    vendorLabel: vendor?.vendor_business_name || vendor?.full_name || "Vendor",
                  }}
                  requestId={requestId}
                  viewerRole="landlord"
                  path={path}
                />
              );
            })}
          </CardContent>
        </Card>
      )}

      {acceptedQuote && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Payout</CardTitle>
          </CardHeader>
          <CardContent>
            {payout ? (
              <p className="text-sm text-muted-foreground">
                Paid ${(payout.amount_cents / 100).toLocaleString()} on{" "}
                {new Date(payout.created_at).toLocaleDateString()}.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <PayVendorDialog
                    requestId={request.id}
                    quoteId={acceptedQuote.id}
                    amountCents={acceptedQuote.amount_cents}
                    vendorLabel={
                      vendorById.get(acceptedQuote.vendor_id)?.vendor_business_name ||
                      vendorById.get(acceptedQuote.vendor_id)?.full_name ||
                      "the vendor"
                    }
                    path={path}
                  />
                  <RequestPaymentDialog requestId={request.id} path={path} viewerRole="landlord" />
                </div>
                {paymentRequests && paymentRequests.length > 0 && (
                  <div className="space-y-2">
                    {paymentRequests.map((pr) => (
                      <PaymentRequestCard key={pr.id} requestPayment={pr} path={path} viewerId={landlord.id} />
                    ))}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {chat && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Chat</CardTitle>
          </CardHeader>
          <CardContent>
            <ChatThread
              threadId={chat.threadId}
              currentUserId={landlord.id}
              initialMessages={chat.messages}
              participantNames={chat.participantNames}
              action={sendMessage.bind(null, chat.threadId, path)}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
