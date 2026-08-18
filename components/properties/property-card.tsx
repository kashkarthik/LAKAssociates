import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export function PropertyCard({
  id,
  name,
  addressLine1,
  city,
  state,
  unitCount,
  openRequestCount,
}: {
  id: string;
  name: string;
  addressLine1: string;
  city: string;
  state: string;
  unitCount: number;
  openRequestCount: number;
}) {
  return (
    <Link href={`/landlord/properties/${id}`}>
      <Card className="transition-colors hover:border-foreground/30">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>{name}</span>
            {openRequestCount > 0 && <Badge variant="warning">{openRequestCount} open</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1 text-sm text-muted-foreground">
          <p>{addressLine1}</p>
          <p>
            {city}, {state}
          </p>
          <p>
            {unitCount} unit{unitCount === 1 ? "" : "s"}
          </p>
        </CardContent>
      </Card>
    </Link>
  );
}
