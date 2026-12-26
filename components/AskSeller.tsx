"use client";
import { useState } from "react";
import type { Language } from "@/lib/answer.ts";
import { askSeller } from "@/lib/message.ts";
import type { Reply } from "@/lib/reply.ts";
import { UI } from "./words.ts";

/** A message the customer can read, then send themselves. Nothing is sent by the app. */
export function AskSeller({ replies, language }: { replies: Reply[]; language: Language }) {
  const [copied, setCopied] = useState(false);
  const ui = UI[language];
  const message = askSeller(replies, language);
  if (!message) return null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
    } catch {
      // The text can still be selected by hand.
    }
  };
  return (
    <details className="ask-seller">
      <summary>{ui.askSeller}</summary>
      <p>{message}</p>
      <div>
        <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">{ui.whatsapp}</a>
        <button type="button" onClick={() => void copy()}>{copied ? ui.copied : ui.copy}</button>
      </div>
    </details>
  );
}
