"use client";

import { useState } from "react";
import { Elements } from "@stripe/react-stripe-js";
import { getStripeClient } from "@/lib/stripe/client";
import { createPaymentRequestIntent } from "@/lib/actions/payment-requests";
import { StripeCheckoutForm } from "@/components/payments/stripe-checkout-form";
import { Button } from "@/components/ui/button";

export function PayPaymentRequestForm({ paymentRequestId }: { paymentRequestId: string }) {
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (clientSecret) {
    return (
      <Elements stripe={getStripeClient()} options={{ clientSecret }}>
        <StripeCheckoutForm />
      </Elements>
    );
  }

  return (
    <div className="space-y-2">
      <Button
        size="sm"
        disabled={loading}
        onClick={() => {
          setLoading(true);
          createPaymentRequestIntent(paymentRequestId).then((result) => {
            setLoading(false);
            if (result.error) setError(result.error);
            else setClientSecret(result.clientSecret);
          });
        }}
      >
        {loading ? "Loading…" : "Pay"}
      </Button>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
