"use client";

import { useActionState } from "react";
import { submitQuote } from "@/lib/actions/quotes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function SubmitQuoteForm({ requestId, path }: { requestId: string; path: string }) {
  const [state, formAction, pending] = useActionState(submitQuote.bind(null, requestId, path), {
    error: null,
  });

  return (
    <form action={formAction} className="space-y-3 rounded-lg border p-4">
      <p className="font-medium">Submit a quote</p>
      <div className="space-y-2">
        <Label htmlFor="amount">Your price ($)</Label>
        <Input id="amount" name="amount" type="number" min={0} step={1} required className="w-40" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="notes">Notes (optional)</Label>
        <Textarea id="notes" name="notes" rows={3} placeholder="Availability, what's included, etc." />
      </div>
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send quote"}
      </Button>
    </form>
  );
}
