"use client";

import { useActionState } from "react";
import { createPaymentRequest } from "@/lib/actions/payment-requests";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const INITIAL_STATE = { error: null };

// Landlords can only bill the tenant (billing yourself makes no sense);
// vendors can bill either side -- see lib/actions/payment-requests.ts.
export function RequestPaymentDialog({
  requestId,
  path,
  viewerRole,
}: {
  requestId: string;
  path: string;
  viewerRole: "landlord" | "vendor";
}) {
  const [state, formAction, pending] = useActionState(
    createPaymentRequest.bind(null, requestId, path),
    INITIAL_STATE,
  );
  const sent = !pending && state.error === null && state !== INITIAL_STATE;

  return (
    <Dialog>
      <DialogTrigger render={<Button size="sm" variant="outline">Request payment</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Request a payment</DialogTitle>
          <DialogDescription>
            Send a specific amount and a note — they&apos;ll see it and can pay directly.
          </DialogDescription>
        </DialogHeader>
        {sent ? (
          <p className="text-sm">Request sent.</p>
        ) : (
          <form action={formAction} className="space-y-4">
            {viewerRole === "vendor" ? (
              <div className="space-y-2">
                <Label htmlFor="payerRole">Bill</Label>
                <Select name="payerRole" defaultValue="tenant" required>
                  <SelectTrigger id="payerRole" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tenant">Tenant</SelectItem>
                    <SelectItem value="landlord">Landlord</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <input type="hidden" name="payerRole" value="tenant" />
            )}
            <div className="space-y-2">
              <Label htmlFor="amount">Amount ($)</Label>
              <Input id="amount" name="amount" type="number" min={0} step={1} required className="w-32" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="note">Note</Label>
              <Textarea id="note" name="note" rows={2} placeholder="What this is for" />
            </div>
            {state.error && <p className="text-sm text-destructive">{state.error}</p>}
            <DialogFooter>
              <Button type="submit" disabled={pending}>
                {pending ? "Sending…" : "Send request"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
