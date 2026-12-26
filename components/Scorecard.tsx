"use client";
import type { Language } from "@/lib/answer.ts";
import { shortRupees } from "@/lib/numbers.ts";
import type { Reply } from "@/lib/reply.ts";
import { AskSeller } from "./AskSeller.tsx";
import { rupeesIn, scoreOf, UI, verdictOf } from "./words.ts";

/** One promise from the pitch. The reply is null while it's being checked. */
export type Part = { text: string; reply: Reply | null; failed?: boolean };
export type Pitch = { parts: Part[]; left: number; language: Language; summary: { answer: string; audio: string } | null; sample?: string };

export const finished = (pitch: Pitch) => pitch.parts.every((part) => part.reply || part.failed);
export const repliesOf = (pitch: Pitch) => pitch.parts.flatMap((part) => part.reply ?? []);

type Props = {
  pitch: Pitch; language: Language; playing: boolean; blocked: boolean;
  onPlay: () => void; onStop: () => void; onPick: (index: number) => void;
};

export function Scorecard({ pitch, language, playing, blocked, onPlay, onStop, onPick }: Props) {
  const ui = UI[language];
  const replies = repliesOf(pitch);
  const done = finished(pitch);
  const headline = done && replies.length ? scoreOf(replies, language) : ui.checkingAll(pitch.parts.length);
  return (
    <section className="score" aria-live="polite">
      <h2 key={headline}>{headline}</h2>
      {pitch.summary && (
        <button className="replay" type="button" onClick={playing ? onStop : onPlay}>
          {playing ? ui.stop : blocked ? ui.listen : ui.again}
        </button>
      )}
      <ol>
        {pitch.parts.map(({ text, reply, failed }, index) => (
          <li key={index} className={reply?.kind ?? (failed ? "failed" : "pending")}>
            <button type="button" disabled={!reply && !failed} onClick={() => onPick(index)}>
              <span>{reply?.said ?? text}</span>
              <b>{reply ? verdictOf(reply)[language] : failed ? ui.retryOne : "…"}</b>
              {reply?.stamp && (
                <em>{ui.said} {rupeesIn(shortRupees(reply.stamp.said), language)}, {ui.written} {rupeesIn(shortRupees(reply.stamp.written), language)}</em>
              )}
            </button>
          </li>
        ))}
      </ol>
      {pitch.left > 0 && <p className="caution">{ui.leftOut(pitch.left)}</p>}
      {done && <AskSeller replies={replies} language={language} />}
    </section>
  );
}
