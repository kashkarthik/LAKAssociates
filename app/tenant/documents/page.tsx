import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { DownloadDocumentButton } from "@/components/documents/download-document-button";

export default async function TenantDocumentsPage() {
  const tenant = await requireRole("tenant");
  const supabase = await createClient();

  const { data: lease } = await supabase
    .from("leases")
    .select("id")
    .eq("tenant_id", tenant.id)
    .eq("status", "active")
    .maybeSingle();

  const { data: documents } = lease
    ? await supabase.from("documents").select("id, file_name, doc_type").eq("lease_id", lease.id)
    : { data: [] };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Documents</h1>
      {!documents?.length ? (
        <p className="text-muted-foreground">No documents have been shared with you yet.</p>
      ) : (
        <ul className="space-y-2">
          {documents.map((doc) => (
            <li key={doc.id}>
              <DownloadDocumentButton documentId={doc.id} fileName={doc.file_name} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
