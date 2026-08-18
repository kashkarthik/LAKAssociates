"use client";

import { useActionState } from "react";
import { addUnit } from "@/lib/actions/properties";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AddUnitForm({ propertyId }: { propertyId: string }) {
  const [state, formAction, pending] = useActionState(addUnit.bind(null, propertyId), {
    error: null,
  });

  return (
    <form action={formAction} className="space-y-3">
      <div className="space-y-2">
        <Label htmlFor="unitLabel">Unit label</Label>
        <Input id="unitLabel" name="unitLabel" placeholder="e.g. Unit B" required />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="bedrooms">Bedrooms</Label>
          <Input id="bedrooms" name="bedrooms" type="number" min={0} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="bathrooms">Bathrooms</Label>
          <Input id="bathrooms" name="bathrooms" type="number" min={0} step={0.5} />
        </div>
      </div>
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Adding…" : "Add unit"}
      </Button>
    </form>
  );
}
