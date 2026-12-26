"use client";
import { useEffect, useRef, useState } from "react";
import { ALL_LANGUAGES, LANGUAGES, type Language } from "@/lib/lang/index.ts";

type Props = { language: Language; label: string; onChoose: (language: Language) => void };

export function LanguagePicker({ language, label, onChoose }: Props) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", away);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", away);
    };
  }, [open]);
  return (
    <div className="switch" ref={box}>
      <button type="button" className="current" aria-expanded={open} aria-label={`${label}: ${LANGUAGES[language].name}`} onClick={() => setOpen(!open)}>
        <i aria-hidden>अA</i><span lang={language}>{LANGUAGES[language].name}</span>
        <svg viewBox="0 0 12 8" width="12" height="8" aria-hidden><path d="M1 1.5 6 6.5l5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <div className="languages" role="group" aria-label={label}>
          {ALL_LANGUAGES.map((id) => (
            <button key={id} type="button" lang={id} aria-pressed={id === language} onClick={() => { setOpen(false); onChoose(id); }}>{LANGUAGES[id].name}</button>
          ))}
        </div>
      )}
    </div>
  );
}
