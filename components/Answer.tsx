"use client";
import type { Language } from "@/lib/answer.ts";
import { shortRupees } from "@/lib/numbers.ts";
import type { Reply } from "@/lib/reply.ts";
import type { PagePicture } from "./PaperView.tsx";
import { AskSeller } from "./AskSeller.tsx";
import { Snippet } from "./Snippet.tsx";
import { aboutIn, rupeesIn, UI, verdictOf } from "./words.ts";

type Props = {
  reply: Reply; language: Language; playing: boolean; blocked: boolean; picture?: PagePicture;
  onPlay: () => void; onStop: () => void; onOpen: () => void;
};

export function Answer({ reply, language, playing, blocked, picture, onPlay, onStop, onOpen }: Props) {
  const ui = UI[language];
  const { line, stamp } = reply;
  const verdict = verdictOf(reply)[language];
  return (
    <section className="answer" aria-live="polite">
      <div className="top">
        <p className="said"><span>{ui.theySaid}</span> {reply.said}</p>
        <button className="replay" type="button" onClick={playing ? onStop : onPlay}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden fill="currentColor">{playing ? <rect x="6" y="6" width="12" height="12" rx="2" /> : <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />}</svg>
          {playing ? ui.stop : blocked ? ui.listen : ui.again}
        </button>
      </div>
      <h2 aria-label={verdict}>
        {verdict.split(" ").map((word, index) => <span key={index} aria-hidden style={{ animationDelay: `${120 + index * 80}ms` }}>{word}</span>)}
      </h2>
      {stamp && (
        <div className="versus">
          <dl>
            <div className="told"><dt>{ui.said}</dt><dd>{rupeesIn(shortRupees(stamp.said), language)}</dd></div>
            <div className="fact"><dt>{ui.written}</dt><dd>
              {rupeesIn(shortRupees(stamp.written), language)}
              <svg viewBox="0 0 200 80" preserveAspectRatio="none" aria-hidden><path pathLength="1" d="M128 7C72 1 9 14 6 41c-3 27 58 34 104 32 50-2 86-15 84-38C192 11 128 3 62 13" /></svg>
            </dd></div>
          </dl>
          {stamp.about && <p>{aboutIn(stamp.about, language)}</p>}
        </div>
      )}
      {line ? (
        <figure className="proof">
          <blockquote>
            <p><mark lang={language === "hi" && line.hindi ? "hi" : "en"}>{(language === "hi" && line.hindi) || line.text}</mark></p>
          </blockquote>
          {picture && line.area && <Snippet picture={picture} area={line.area} alt={line.text} />}
          <figcaption><span>{ui.page(line.page)}</span> <button type="button" className="open" onClick={onOpen}>{ui.open}</button></figcaption>
        </figure>
      ) : (
        <p className="spoken">{reply.answer}</p>
      )}
      <AskSeller replies={[reply]} language={language} />
    </section>
  );
}
