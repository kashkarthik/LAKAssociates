import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { getChatThreadData } from "@/lib/chat-data";
import { sendMessage } from "@/lib/actions/chat";
import {
  MAINTENANCE_CATEGORY_LABELS,
  MAINTENANCE_STATUS_LABELS,
  MAINTENANCE_STATUS_BADGE_VARIANT,
} from "@/lib/constants";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChatThread } from "@/components/chat/chat-thread";
import { RetractRequestButton } from "@/components/maintenance/retract-request-button";
import { PaymentRequestCard } from "@/components/payments/payment-request-card";

export default async function TenantMaintenanceDetailPage({
  params,
}: {
  params: Promise<{ requestId: string }>;
}) {
  const tenant = await requireRole("tenant");
  const { requestId } = await params;
  const supabase = await createClient();

  const { data: request } = await supabase
    .from("maintenance_requests")
    .select("*")
    .eq("id", requestId)
    .eq("tenant_id", tenant.id)
    .single();

  if (!request) notFound();

  const { data: paymentRequests } = await supabase
    .from("payment_requests")
    .select("id, amount_cents, note, status, requested_by, payer_id")
    .eq("maintenance_request_id", requestId)
    .eq("payer_id", tenant.id)
    .order("created_at", { ascending: false });

  const chat = await getChatThreadData(supabase, request.id);
  const path = `/tenant/maintenance/${request.id}`;

  return (
    <div className="max-w-xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>{request.title}</span>
            <Badge variant={MAINTENANCE_STATUS_BADGE_VARIANT[request.status]}>
              {MAINTENANCE_STATUS_LABELS[request.status]}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p className="text-muted-foreground">{MAINTENANCE_CATEGORY_LABELS[request.category]}</p>
          <p>{request.description}</p>
          <p className="text-muted-foreground">
            Submitted {new Date(request.created_at).toLocaleDateString()}
          </p>
          {request.assigned_vendor_id === null && request.status !== "cancelled" && (
            <RetractRequestButton requestId={request.id} />
          )}
        </CardContent>
      </Card>

      {paymentRequests && paymentRequests.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Payment requests</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {paymentRequests.map((pr) => (
              <PaymentRequestCard key={pr.id} requestPayment={pr} path={path} viewerId={tenant.id} />
            ))}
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
              currentUserId={tenant.id}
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
