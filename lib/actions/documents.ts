"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole, getCurrentProfile } from "@/lib/auth/roles";
import type { ActionState } from "@/lib/actions/types";

const LEASE_DOCUMENTS_BUCKET = "lease-documents";

export async function uploadLeaseDocument(
  propertyId: string,
  leaseId: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const landlord = await requireRole("landlord");
  const supabase = await createClient();

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a file to upload." };

  // Path convention required by the lease_documents_landlord_rw storage
  // policy: first folder segment must be the uploader's own auth uid.
  const storagePath = `${landlord.id}/${leaseId}/${Date.now()}-${file.name}`;

  const { error: uploadError } = await supabase.storage
    .from(LEASE_DOCUMENTS_BUCKET)
    .upload(storagePath, file, { contentType: file.type });

  if (uploadError) return { error: uploadError.message };

  const { error: insertError } = await supabase.from("documents").insert({
    lease_id: leaseId,
    uploaded_by: landlord.id,
    doc_type: "lease",
    storage_path: storagePath,
    file_name: file.name,
  });

  if (insertError) return { error: insertError.message };

  revalidatePath(`/landlord/properties/${propertyId}`);
  return { error: null };
}

export async function getDocumentDownloadUrl(
  documentId: string,
): Promise<{ url: string | null; error: string | null }> {
  const profile = await getCurrentProfile();
  if (!profile) return { url: null, error: "Not signed in." };

  const supabase = await createClient();

  // RLS (documents_select_tenant / documents_all_landlord) already scopes
  // this to documents the current user is allowed to see.
  const { data: document } = await supabase
    .from("documents")
    .select("storage_path")
    .eq("id", documentId)
    .single();

  if (!document) return { url: null, error: "Document not found." };

  const { data, error } = await supabase.storage
    .from(LEASE_DOCUMENTS_BUCKET)
    .createSignedUrl(document.storage_path, 60);

  if (error || !data) return { url: null, error: error?.message ?? "Could not create link." };

  return { url: data.signedUrl, error: null };
}
