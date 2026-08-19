import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { InviteTenantDialog } from "@/components/properties/invite-tenant-dialog";
import { VacateLeaseDialog } from "@/components/properties/vacate-lease-dialog";
import { UploadLeaseDocumentForm } from "@/components/documents/upload-lease-document-form";
import { DownloadDocumentButton } from "@/components/documents/download-document-button";

type Lease = {
  id: string;
  tenant_id: string;
  monthly_rent_cents: number;
  tenant: { full_name: string; email: string };
  documents: { id: string; file_name: string }[];
};

type MaintenanceRequestSummary = {
  id: string;
  title: string;
  category: string;
  status: string;
};

export function UnitCard({
  propertyId,
  unit,
  lease,
  openRequests,
}: {
  propertyId: string;
  unit: { id: string; unit_label: string; bedrooms: number | null; bathrooms: number | null };
  lease: Lease | null;
  openRequests: MaintenanceRequestSummary[] | undefined;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between text-base">
          <span>{unit.unit_label}</span>
          {!lease && <Badge variant="secondary">Vacant</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="text-muted-foreground">
          {unit.bedrooms ?? "—"} bd · {unit.bathrooms ?? "—"} ba
        </p>

        {lease ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p>
                Tenant: <span className="font-medium">{lease.tenant.full_name}</span> · $
                {(lease.monthly_rent_cents / 100).toLocaleString()}/mo
              </p>
              <VacateLeaseDialog
                leaseId={lease.id}
                propertyId={propertyId}
                tenantName={lease.tenant.full_name}
              />
            </div>
            {lease.documents.length > 0 && (
              <ul className="space-y-0.5">
                {lease.documents.map((doc) => (
                  <li key={doc.id}>
                    <DownloadDocumentButton documentId={doc.id} fileName={doc.file_name} />
                  </li>
                ))}
              </ul>
            )}
            <UploadLeaseDocumentForm propertyId={propertyId} leaseId={lease.id} />
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <p className="text-muted-foreground">No tenant assigned yet.</p>
            <InviteTenantDialog propertyId={propertyId} unitId={unit.id} />
          </div>
        )}

        {openRequests && openRequests.length > 0 && (
          <div className="space-y-1">
            <p className="font-medium">Open maintenance requests</p>
            <ul className="space-y-1">
              {openRequests.map((request) => (
                <li key={request.id}>
                  <Link
                    href={`/landlord/maintenance/${request.id}`}
                    className="underline underline-offset-4"
                  >
                    {request.title}
                  </Link>{" "}
                  <span className="text-muted-foreground">({request.status})</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
