"use client";

import { useActionState } from "react";
import { startStripeOnboarding } from "@/lib/actions/stripe-connect";
import { Button } from "@/components/ui/button";

export function ConnectStripeButton({
  returnPath,
  label,
}: {
  returnPath: string;
  label: string;
}) {
  const [state, formAction, pending] = useActionState(
    startStripeOnboarding.bind(null, returnPath),
    { error: null },
  );

  return (
    <form action={formAction} className="space-y-2">
      <Button type="submit" disabled={pending}>
        {pending ? "Redirecting to Stripe…" : label}
      </Button>
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
    </form>
  );
}
