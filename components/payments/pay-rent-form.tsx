"use client";

import { useEffect, useRef, useState } from "react";
import { Elements } from "@stripe/react-stripe-js";
import { getStripeClient } from "@/lib/stripe/client";
import { createRentPaymentIntent } from "@/lib/actions/rent-payments";
import { StripeCheckoutForm } from "@/components/payments/stripe-checkout-form";

export function PayRentForm() {
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [alreadyPaid, setAlreadyPaid] = useState(false);
  // The server action itself is idempotent (reuses a pending PaymentIntent
  // rather than creating a new one), but this also skips the redundant
  // second call from React Strict Mode's dev-only double-invoke of effects.
  const requested = useRef(false);

  useEffect(() => {
    if (requested.current) return;
    requested.current = true;
    createRentPaymentIntent().then((result) => {
      if (result.alreadyPaid) setAlreadyPaid(true);
      else if (result.error) setError(result.error);
      else setClientSecret(result.clientSecret);
    });
  }, []);

  if (alreadyPaid) {
    return <p className="text-sm text-success">Already paid for this period — thank you!</p>;
  }
  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (!clientSecret) return <p className="text-sm text-muted-foreground">Loading…</p>;

  return (
    <Elements stripe={getStripeClient()} options={{ clientSecret }}>
      <StripeCheckoutForm />
    </Elements>
  );
}
