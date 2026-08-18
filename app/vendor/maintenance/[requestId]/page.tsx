import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { getChatThreadData } from "@/lib/chat-data";
import { sendMessage } from "@/lib/actions/chat";
import { MAINTENANCE_CATEGORY_LABELS } from "@/lib/constants";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SubmitQuoteForm } from "@/components/quotes/submit-quote-form";
import { QuotePanel } from "@/components/quotes/quote-panel";
import { ChatThread } from "@/components/chat/chat-thread";
import { RequestPaymentDialog } from "@/components/payments/request-payment-dialog";
import { PaymentRequestCard } from "@/components/payments/payment-request-card";

export default async function VendorMaintenanceDetailPage({
  params,
}: {
  params: Promise<{ requestId: string }>;
}) {
  const vendor = await requireRole("vendor");
  const { requestId } = await params;
  const supabase = await createClient();

  const { data: request } = await supabase
    .from("maintenance_requests")
    .select("*")
    .eq("id", requestId)
    .single();

  if (!request) notFound();

  const { data: unit } = await supabase
    .from("units")
    .select("property_id")
    .eq("id", request.unit_id)
    .single();

  const { data: property } = unit
    ? await supabase
        .from("properties")
        .select("name, address_line1, city, state")
        .eq("id", unit.property_id)
        .single()
    : { data: null };

  const { data: quote } = await supabase
    .from("quotes")
    .select("id, amount_cents, notes, status, proposed_by")
    .eq("maintenance_request_id", requestId)
    .eq("vendor_id", vendor.id)
    .maybeSingle();

  const { data: paymentRequests } = await supabase
    .from("payment_requests")
    .select("id, amount_cents, note, status, requested_by, payer_id")
    .eq("maintenance_request_id", requestId)
    .order("created_at", { ascending: false });

  const path = `/vendor/maintenance/${requestId}`;
  const chat = await getChatThreadData(supabase, request.id);

  return (
    <div className="max-w-xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{request.title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p className="text-muted-foreground">{MAINTENANCE_CATEGORY_LABELS[request.category]}</p>
          <p>{request.description}</p>
          {property && (
            <p className="text-muted-foreground">
              {property.name} · {property.address_line1}, {property.city}, {property.state}
            </p>
          )}
        </CardContent>
      </Card>

      {quote ? (
        <QuotePanel quote={quote} requestId={requestId} viewerRole="vendor" path={path} />
      ) : (
        <SubmitQuoteForm requestId={requestId} path={path} />
      )}

      {quote?.status === "accepted" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Get paid</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <RequestPaymentDialog requestId={requestId} path={path} viewerRole="vendor" />
            {paymentRequests && paymentRequests.length > 0 && (
              <div className="space-y-2">
                {paymentRequests.map((pr) => (
                  <PaymentRequestCard key={pr.id} requestPayment={pr} path={path} viewerId={vendor.id} />
                ))}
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
              currentUserId={vendor.id}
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
