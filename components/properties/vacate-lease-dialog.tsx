"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { vacateLease } from "@/lib/actions/leases";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog";

export function VacateLeaseDialog({
  leaseId,
  propertyId,
  tenantName,
}: {
  leaseId: string;
  propertyId: string;
  tenantName: string;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <Dialog>
      <DialogTrigger render={<Button variant="ghost" size="sm">End tenancy</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>End {tenantName}&apos;s tenancy?</DialogTitle>
          <DialogDescription>
            This frees up the unit for a new tenant. {tenantName}&apos;s payment history and
            documents stay on record, but they&apos;ll lose access to pay rent or submit new
            maintenance requests for this unit.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline">Cancel</Button>} />
          <Button
            variant="destructive"
            disabled={pending}
            onClick={() => {
              startTransition(async () => {
                const result = await vacateLease(leaseId, propertyId);
                if (result?.error) toast.error(result.error);
              });
            }}
          >
            {pending ? "Ending…" : "End tenancy"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
