"use client";

import { useActionState } from "react";
import { inviteTenant } from "@/lib/actions/invite";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const INITIAL_STATE = { error: null };

export function InviteTenantDialog({ propertyId, unitId }: { propertyId: string; unitId: string }) {
  const [state, formAction, pending] = useActionState(
    inviteTenant.bind(null, propertyId, unitId),
    INITIAL_STATE,
  );
  const sent = !pending && state.error === null && state !== INITIAL_STATE;

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button size="sm" variant="outline">
            Invite tenant
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite a tenant</DialogTitle>
          <DialogDescription>
            They&apos;ll get an email to set their password and log in to this unit&apos;s portal.
          </DialogDescription>
        </DialogHeader>
        {sent ? (
          <p className="text-sm">Invite sent — the tenant will appear here once they accept it.</p>
        ) : (
          <form action={formAction} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="fullName">Tenant full name</Label>
              <Input id="fullName" name="fullName" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Tenant email</Label>
              <Input id="email" name="email" type="email" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="startDate">Lease start date</Label>
                <Input id="startDate" name="startDate" type="date" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="monthlyRent">Monthly rent ($)</Label>
                <Input id="monthlyRent" name="monthlyRent" type="number" min={0} step={1} required />
              </div>
            </div>
            {state.error && <p className="text-sm text-destructive">{state.error}</p>}
            <DialogFooter>
              <Button type="submit" disabled={pending}>
                {pending ? "Sending invite…" : "Send invite"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
