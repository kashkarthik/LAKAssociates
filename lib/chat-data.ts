import "server-only";
import type { createClient } from "@/lib/supabase/server";

// Shared by the tenant and landlord maintenance-detail pages: both need the
// same thread/messages/participant-name lookup to render <ChatThread>.
export async function getChatThreadData(
  supabase: Awaited<ReturnType<typeof createClient>>,
  maintenanceRequestId: string,
) {
  const { data: thread } = await supabase
    .from("chat_threads")
    .select("id")
    .eq("maintenance_request_id", maintenanceRequestId)
    .single();

  if (!thread) return null;

  const { data: messages } = await supabase
    .from("chat_messages")
    .select("id, sender_id, body, created_at")
    .eq("thread_id", thread.id)
    .order("created_at", { ascending: true });

  const { data: participants } = await supabase
    .from("chat_thread_participants")
    .select("profile_id")
    .eq("thread_id", thread.id);

  const participantIds = (participants ?? []).map((p) => p.profile_id);
  const { data: profiles } = participantIds.length
    ? await supabase.from("profiles").select("id, full_name").in("id", participantIds)
    : { data: [] };

  const participantNames = Object.fromEntries(
    (profiles ?? []).map((p) => [p.id, p.full_name]),
  );

  return { threadId: thread.id, messages: messages ?? [], participantNames };
}
