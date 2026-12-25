"use client";
import type { Language } from "@/lib/answer.ts";
import { shortRupees } from "@/lib/numbers.ts";
import type { Reply } from "@/lib/reply.ts";
import { verdictOf } from "./words.ts";

type Props = { reply: Reply; language: Language; playing: boolean; blocked: boolean; onPlay: () => void; onStop: () => void };

export function Answer({ reply, language, playing, blocked, onPlay, onStop }: Props) {
  const words = verdictOf(reply);
  const other: Language = language === "hi" ? "en" : "hi";
  return (
    <section className={`answer ${reply.kind}`} aria-live="polite">
      <div className="top">
        <p className="said">
          <span>They said</span> {reply.said}
        </p>
        <button className="replay" type="button" onClick={playing ? onStop : onPlay}>
          {playing ? "Stop" : blocked ? "Play answer" : "Play again"}
        </button>
      </div>
      <h2 lang={language}>{words[language]}</h2>
      <p className="sub" lang={other}>{words[other]}</p>
      {reply.stamp && (
        <div className="stamp">
          <dl>
            <div><dt>Said</dt><dd>{shortRupees(reply.stamp.said)}</dd></div>
            <div><dt>Written</dt><dd>{shortRupees(reply.stamp.written)}</dd></div>
          </dl>
          {reply.stamp.about && <p>{reply.stamp.about}</p>}
        </div>
      )}
      {reply.line ? (
        <blockquote>
          <p>{reply.line.text}</p>
          {language === "hi" && reply.line.hindi && <p lang="hi" className="hindi">{reply.line.hindi}</p>}
          <cite>Page {reply.line.page}</cite>
        </blockquote>
      ) : (
        <p className="spoken" lang={language}>{reply.answer}</p>
      )}
    </section>
  );
}
