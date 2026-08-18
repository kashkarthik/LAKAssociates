"use client";

import { useActionState } from "react";
import { uploadLeaseDocument } from "@/lib/actions/documents";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const INITIAL_STATE = { error: null };

export function UploadLeaseDocumentForm({ propertyId, leaseId }: { propertyId: string; leaseId: string }) {
  const [state, formAction, pending] = useActionState(
    uploadLeaseDocument.bind(null, propertyId, leaseId),
    INITIAL_STATE,
  );
  const succeeded = !pending && state.error === null && state !== INITIAL_STATE;

  return (
    <form action={formAction} className="flex items-center gap-2">
      <Input type="file" name="file" accept="application/pdf" required className="max-w-56 text-xs" />
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        {pending ? "Uploading…" : "Upload lease"}
      </Button>
      {state.error && <p className="text-xs text-destructive">{state.error}</p>}
      {succeeded && <p className="text-xs text-muted-foreground">Uploaded.</p>}
    </form>
  );
}
