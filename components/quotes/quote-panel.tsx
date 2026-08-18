"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { counterQuote, respondToQuote } from "@/lib/actions/quotes";
import { QUOTE_STATUS_LABELS, QUOTE_STATUS_BADGE_VARIANT } from "@/lib/constants";
import type { QuoteParty, QuoteStatus } from "@/lib/supabase/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type QuoteForPanel = {
  id: string;
  amount_cents: number;
  notes: string | null;
  status: QuoteStatus;
  proposed_by: QuoteParty;
  vendorLabel?: string;
};

const OPEN_STATUSES: QuoteStatus[] = ["pending", "countered"];

export function QuotePanel({
  quote,
  requestId,
  viewerRole,
  path,
}: {
  quote: QuoteForPanel;
  requestId: string;
  viewerRole: "landlord" | "vendor";
  path: string;
}) {
  const [countering, setCountering] = useState(false);
  const [pending, startTransition] = useTransition();

  const isOpen = OPEN_STATUSES.includes(quote.status);
  const myTurn = isOpen && quote.proposed_by !== viewerRole;

  function respond(decision: "accept" | "reject" | "withdraw") {
    startTransition(async () => {
      const result = await respondToQuote(quote.id, requestId, path, decision);
      if (result.error) toast.error(result.error);
    });
  }

  return (
    <div className="space-y-3 rounded-lg border p-4">
      <div className="flex items-center justify-between">
        <div>
          {quote.vendorLabel && <p className="text-sm font-medium">{quote.vendorLabel}</p>}
          <p className="font-heading text-lg font-semibold">
            ${(quote.amount_cents / 100).toLocaleString()}
          </p>
        </div>
        <Badge variant={QUOTE_STATUS_BADGE_VARIANT[quote.status]}>
          {QUOTE_STATUS_LABELS[quote.status]}
        </Badge>
      </div>

      {quote.notes && <p className="text-sm text-muted-foreground">{quote.notes}</p>}

      {isOpen && !myTurn && (
        <p className="text-sm text-muted-foreground">Waiting for a response to your offer.</p>
      )}

      {myTurn && !countering && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={pending} onClick={() => respond("accept")}>
            Accept ${(quote.amount_cents / 100).toLocaleString()}
          </Button>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => setCountering(true)}>
            Counter
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => respond(viewerRole === "landlord" ? "reject" : "withdraw")}
          >
            {viewerRole === "landlord" ? "Reject" : "Withdraw"}
          </Button>
        </div>
      )}

      {myTurn && countering && (
        <form
          action={async (formData) => {
            const result = await counterQuote(quote.id, path, { error: null }, formData);
            if (result.error) toast.error(result.error);
            else setCountering(false);
          }}
          className="space-y-2"
        >
          <div className="flex items-end gap-2">
            <div className="space-y-1">
              <Label htmlFor={`counter-amount-${quote.id}`}>Your counter ($)</Label>
              <Input
                id={`counter-amount-${quote.id}`}
                name="amount"
                type="number"
                min={0}
                step={1}
                defaultValue={quote.amount_cents / 100}
                required
                className="w-32"
              />
            </div>
            <Button type="submit" size="sm">
              Send counter
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setCountering(false)}>
              Cancel
            </Button>
          </div>
          <Input name="notes" placeholder="Note (optional)" />
        </form>
      )}

      {viewerRole === "vendor" && isOpen && !myTurn && (
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => respond("withdraw")}>
          Withdraw
        </Button>
      )}
    </div>
  );
}
