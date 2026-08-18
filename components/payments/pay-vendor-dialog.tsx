"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { payVendorForJob } from "@/lib/actions/vendor-payouts";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogClose,
  DialogTrigger,
} from "@/components/ui/dialog";

export function PayVendorDialog({
  requestId,
  quoteId,
  amountCents,
  vendorLabel,
  path,
}: {
  requestId: string;
  quoteId: string;
  amountCents: number;
  vendorLabel: string;
  path: string;
}) {
  const [pending, startTransition] = useTransition();
  const amount = (amountCents / 100).toLocaleString();

  return (
    <Dialog>
      <DialogTrigger render={<Button size="sm">Complete job &amp; pay ${amount}</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Pay {vendorLabel} ${amount}?</DialogTitle>
          <DialogDescription>
            This sends ${amount} from your connected account balance to {vendorLabel} and marks the
            job completed. This can&apos;t be undone from here.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline">Cancel</Button>} />
          <Button
            disabled={pending}
            onClick={() => {
              startTransition(async () => {
                const result = await payVendorForJob(requestId, quoteId, path);
                if (result?.error) toast.error(result.error);
              });
            }}
          >
            {pending ? "Sending…" : `Pay $${amount}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
