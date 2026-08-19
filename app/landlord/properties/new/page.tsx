"use client";

import { useActionState } from "react";
import { createProperty } from "@/lib/actions/properties";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function NewPropertyPage() {
  const [state, formAction, pending] = useActionState(createProperty, { error: null });

  return (
    <Card className="max-w-xl">
      <CardHeader>
        <CardTitle>Add a property</CardTitle>
      </CardHeader>
      <form action={formAction}>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Property name</Label>
            <Input id="name" name="name" placeholder="e.g. 123 Main St" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="addressLine1">Address</Label>
            <Input id="addressLine1" name="addressLine1" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="addressLine2">Address line 2 (optional)</Label>
            <Input id="addressLine2" name="addressLine2" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-2">
              <Label htmlFor="city">City</Label>
              <Input id="city" name="city" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="state">State</Label>
              <Input id="state" name="state" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="zip">Zip</Label>
              <Input id="zip" name="zip" required />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="bedrooms">Bedrooms (optional)</Label>
              <Input id="bedrooms" name="bedrooms" type="number" min={0} step={1} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bathrooms">Bathrooms (optional)</Label>
              <Input id="bathrooms" name="bathrooms" type="number" min={0} step={0.5} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="notes">Notes (optional)</Label>
            <Textarea id="notes" name="notes" rows={3} />
            <p className="text-xs text-muted-foreground">Only visible to you, never to tenants.</p>
          </div>
          {state.error && <p className="text-sm text-destructive">{state.error}</p>}
        </CardContent>
        <CardContent>
          <Button type="submit" disabled={pending}>
            {pending ? "Adding…" : "Add property"}
          </Button>
        </CardContent>
      </form>
    </Card>
  );
}
