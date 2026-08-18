"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateMaintenanceStatus } from "@/lib/actions/maintenance";
import { MAINTENANCE_STATUSES, MAINTENANCE_STATUS_LABELS } from "@/lib/constants";
import type { MaintenanceStatus } from "@/lib/supabase/types";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function StatusSelect({
  requestId,
  status,
}: {
  requestId: string;
  status: MaintenanceStatus;
}) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  return (
    <Select
      value={status}
      disabled={pending}
      onValueChange={(next) => {
        startTransition(async () => {
          const result = await updateMaintenanceStatus(requestId, next as MaintenanceStatus);
          if (result.error) toast.error(result.error);
          router.refresh();
        });
      }}
    >
      <SelectTrigger>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {MAINTENANCE_STATUSES.map((option) => (
          <SelectItem key={option} value={option}>
            {MAINTENANCE_STATUS_LABELS[option]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
