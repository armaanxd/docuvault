"use client";

import { Message } from "./Message";
import type { ChatMessage, OnCite } from "./types";

export function Conversation({ messages, onCite }: { messages: ChatMessage[]; onCite: OnCite }) {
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
