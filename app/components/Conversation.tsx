"use client";

import type { Source } from "@/lib/retrieval";
import { Message } from "./Message";
import type { ChatMessage } from "./types";

export function Conversation({ messages, onCite }: { messages: ChatMessage[]; onCite: (source: Source) => void }) {
  return (
    <div role="log" aria-label="Conversation">
      <ol className="flex flex-col gap-4">
        {messages.map((message) => (
          <Message key={message.id} message={message} onCite={onCite} />
        ))}
      </ol>
    </div>
  );
}
