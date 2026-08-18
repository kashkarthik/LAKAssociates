"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { retractMaintenanceRequest } from "@/lib/actions/maintenance";
import { Button } from "@/components/ui/button";

export function RetractRequestButton({ requestId }: { requestId: string }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() => {
        if (!window.confirm("Retract this request? You can submit a new one later if needed.")) return;
        startTransition(async () => {
          const result = await retractMaintenanceRequest(requestId);
          if (result?.error) toast.error(result.error);
          else router.push("/tenant/maintenance");
        });
      }}
    >
      {pending ? "Retracting…" : "Retract request"}
    </Button>
  );
}
