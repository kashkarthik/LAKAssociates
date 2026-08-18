"use client";

import { useActionState } from "react";
import { inviteVendor } from "@/lib/actions/vendor-invite";
import { MAINTENANCE_CATEGORIES, MAINTENANCE_CATEGORY_LABELS } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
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

export function InviteVendorDialog() {
  const [state, formAction, pending] = useActionState(inviteVendor, INITIAL_STATE);
  const sent = !pending && state.error === null && state !== INITIAL_STATE;

  return (
    <Dialog>
      <DialogTrigger render={<Button>Invite vendor</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite a service provider</DialogTitle>
          <DialogDescription>
            They&apos;ll get an email to set their password and log in to your vendor roster.
          </DialogDescription>
        </DialogHeader>
        {sent ? (
          <p className="text-sm">Invite sent — they&apos;ll appear on your roster once they accept it.</p>
        ) : (
          <form action={formAction} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="fullName">Contact name</Label>
              <Input id="fullName" name="fullName" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="businessName">Business name (optional)</Label>
              <Input id="businessName" name="businessName" placeholder="e.g. Ace Plumbing Co." />
            </div>
            <div className="space-y-2">
              <Label>Service categories</Label>
              <div className="grid grid-cols-2 gap-2">
                {MAINTENANCE_CATEGORIES.map((category) => (
                  <label key={category} className="flex items-center gap-2 text-sm">
                    <Checkbox name="categories" value={category} />
                    {MAINTENANCE_CATEGORY_LABELS[category]}
                  </label>
                ))}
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
