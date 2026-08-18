"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/roles";
import type { ActionState } from "@/lib/actions/types";

export async function sendMessage(
  threadId: string,
  path: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "Not signed in." };

  const body = String(formData.get("body") ?? "").trim();
  if (!body) return { error: null };

  const supabase = await createClient();
  const { error } = await supabase
    .from("chat_messages")
    .insert({ thread_id: threadId, sender_id: profile.id, body });

  if (error) return { error: error.message };

  revalidatePath(path);
  return { error: null };
}
