"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { cancelPaymentRequest } from "@/lib/actions/payment-requests";
import { PayPaymentRequestForm } from "@/components/payments/pay-payment-request-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const STATUS_VARIANT = {
  pending: "warning",
  paid: "success",
  cancelled: "destructive",
  failed: "destructive",
} as const;

export function PaymentRequestCard({
  requestPayment,
  path,
  viewerId,
}: {
  requestPayment: {
    id: string;
    amount_cents: number;
    note: string | null;
    status: string;
    requested_by: string;
    payer_id: string;
  };
  path: string;
  viewerId: string;
}) {
  const [pending, startTransition] = useTransition();
  const amount = (requestPayment.amount_cents / 100).toLocaleString();
  const isOpen = requestPayment.status === "pending";
  const isPayer = requestPayment.payer_id === viewerId;
  const isRequester = requestPayment.requested_by === viewerId;

  return (
    <div className="space-y-2 rounded-lg border p-3 text-sm">
      <div className="flex items-center justify-between">
        <span className="font-heading font-semibold">${amount}</span>
        <Badge variant={STATUS_VARIANT[requestPayment.status as keyof typeof STATUS_VARIANT] ?? "secondary"}>
          {requestPayment.status}
        </Badge>
      </div>
      {requestPayment.note && <p className="text-muted-foreground">{requestPayment.note}</p>}

      {isOpen && isPayer && <PayPaymentRequestForm paymentRequestId={requestPayment.id} />}

      {isOpen && isRequester && !isPayer && (
        <Button
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={() => {
            startTransition(async () => {
              const result = await cancelPaymentRequest(requestPayment.id, path);
              if (result?.error) toast.error(result.error);
            });
          }}
        >
          Cancel request
        </Button>
      )}
    </div>
  );
}
