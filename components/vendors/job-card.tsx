import Link from "next/link";
import { MAINTENANCE_CATEGORY_LABELS } from "@/lib/constants";
import { Card, CardContent } from "@/components/ui/card";
import type { MaintenanceCategory } from "@/lib/supabase/types";

export function JobCard({
  requestId,
  title,
  category,
  propertyLabel,
  badge,
}: {
  requestId: string;
  title: string;
  category: MaintenanceCategory;
  propertyLabel: string | null;
  badge?: React.ReactNode;
}) {
  return (
    <Link href={`/vendor/maintenance/${requestId}`}>
      <Card className="transition-colors hover:border-foreground/30">
        <CardContent className="flex items-center justify-between">
          <div>
            <p className="font-medium">{title}</p>
            <p className="text-sm text-muted-foreground">
              {MAINTENANCE_CATEGORY_LABELS[category]}
              {propertyLabel && ` · ${propertyLabel}`}
            </p>
          </div>
          {badge}
        </CardContent>
      </Card>
    </Link>
  );
}
