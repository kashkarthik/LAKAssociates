"use client";

import { useActionState } from "react";
import { withdrawToMyAccount } from "@/lib/actions/withdrawals";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function WithdrawForm({ availableCents }: { availableCents: number }) {
  const [state, formAction, pending] = useActionState(withdrawToMyAccount, { error: null });
  const available = availableCents / 100;

  return (
    <form action={formAction} className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Available to withdraw: <span className="font-medium text-foreground">${available.toLocaleString()}</span>
      </p>
      <div className="flex items-end gap-2">
        <div className="space-y-2">
          <Label htmlFor="amount">Amount ($)</Label>
          <Input
            id="amount"
            name="amount"
            type="number"
            min={0}
            max={available}
            step={1}
            defaultValue={available > 0 ? available : undefined}
            required
            className="w-32"
          />
        </div>
        <Button type="submit" disabled={pending || available <= 0}>
          {pending ? "Sending…" : "Withdraw"}
        </Button>
      </div>
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
    </form>
  );
}
