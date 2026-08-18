"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ActionState } from "@/lib/actions/types";

type ChatMessage = {
  id: string;
  sender_id: string;
  body: string | null;
  created_at: string;
};

export function ChatThread({
  threadId,
  currentUserId,
  initialMessages,
  participantNames,
  action,
}: {
  threadId: string;
  currentUserId: string;
  initialMessages: ChatMessage[];
  participantNames: Record<string, string>;
  action: (prevState: ActionState, formData: FormData) => Promise<ActionState>;
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [state, formAction, pending] = useActionState(action, { error: null });
  const formRef = useRef<HTMLFormElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    // Realtime's row-level security check runs against whatever auth token
    // the WebSocket connection carries -- which is *not* automatically the
    // signed-in user's token just because the REST client is authenticated
    // via cookies. Without this, the socket connects as anon, the
    // is_thread_participant() check has no auth.uid() to match, and every
    // change is silently dropped for every subscriber (messages still save
    // fine via the Server Action -- they just never arrive live, only on
    // the next full page load/refetch).
    async function subscribe() {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (cancelled) return;
      if (session) await supabase.realtime.setAuth(session.access_token);
      if (cancelled) return;

      channel = supabase
        .channel(`chat-thread-${threadId}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "chat_messages", filter: `thread_id=eq.${threadId}` },
          (payload) => {
            const message = payload.new as ChatMessage;
            setMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
          },
        )
        .subscribe();
    }

    subscribe();

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [threadId]);

  useEffect(() => {
    if (!pending && state.error === null) formRef.current?.reset();
  }, [pending, state]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex max-h-80 flex-col gap-2 overflow-y-auto rounded-lg border p-3">
        {messages.length === 0 && (
          <p className="text-sm text-muted-foreground">No messages yet — say hello.</p>
        )}
        {messages.map((message) => {
          const isMe = message.sender_id === currentUserId;
          return (
            <div key={message.id} className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}>
              <span className="text-xs text-muted-foreground">
                {participantNames[message.sender_id] ?? "Someone"}
              </span>
              <span
                className={`max-w-[80%] rounded-lg px-3 py-1.5 text-sm ${
                  isMe ? "bg-primary text-primary-foreground" : "bg-muted"
                }`}
              >
                {message.body}
              </span>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
      <form ref={formRef} action={formAction} className="flex gap-2">
        <Input name="body" placeholder="Type a message…" autoComplete="off" required />
        <Button type="submit" disabled={pending}>
          Send
        </Button>
      </form>
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
    </div>
  );
}
