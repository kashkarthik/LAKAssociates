"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { getDocumentDownloadUrl } from "@/lib/actions/documents";
import { Button } from "@/components/ui/button";

export function DownloadDocumentButton({ documentId, fileName }: { documentId: string; fileName: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant="link"
      className="h-auto p-0"
      disabled={pending}
      onClick={() => {
        startTransition(async () => {
          const result = await getDocumentDownloadUrl(documentId);
          if (result.error || !result.url) {
            toast.error(result.error ?? "Could not open document.");
            return;
          }
          window.open(result.url, "_blank", "noopener,noreferrer");
        });
      }}
    >
      {fileName}
    </Button>
  );
}
