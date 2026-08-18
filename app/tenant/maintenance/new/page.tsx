"use client";

import { useActionState } from "react";
import { createMaintenanceRequest } from "@/lib/actions/maintenance";
import { MAINTENANCE_CATEGORIES, MAINTENANCE_CATEGORY_LABELS } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function NewMaintenanceRequestPage() {
  const [state, formAction, pending] = useActionState(createMaintenanceRequest, { error: null });

  return (
    <Card className="max-w-xl">
      <CardHeader>
        <CardTitle>Report a problem</CardTitle>
      </CardHeader>
      <form action={formAction}>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="category">Category</Label>
            <Select name="category" required>
              <SelectTrigger id="category" className="w-full">
                <SelectValue placeholder="What kind of problem is this?" />
              </SelectTrigger>
              <SelectContent>
                {MAINTENANCE_CATEGORIES.map((category) => (
                  <SelectItem key={category} value={category}>
                    {MAINTENANCE_CATEGORY_LABELS[category]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="title">Short summary</Label>
            <Input id="title" name="title" placeholder="e.g. Kitchen sink won't drain" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="description">Details</Label>
            <Textarea
              id="description"
              name="description"
              rows={5}
              placeholder="When did it start? Anything that makes it better or worse?"
              required
            />
          </div>
          {state.error && <p className="text-sm text-destructive">{state.error}</p>}
        </CardContent>
        <CardContent>
          <Button type="submit" disabled={pending}>
            {pending ? "Submitting…" : "Submit request"}
          </Button>
        </CardContent>
      </form>
    </Card>
  );
}
