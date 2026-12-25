"use client";
import { useCallback, useEffect, useRef, useState } from "react";

// A very short silent clip. Phones only allow sound that starts from a touch, so we play this
// on the touch and reuse the same player for the answer.
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

/** Safari cannot play a clip while it is still being made, so there we wait for the whole clip. */
const needsWholeClip = () => /iP(hone|ad|od)/.test(navigator.userAgent) || /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);

export function useVoice() {
  const player = useRef<HTMLAudioElement | null>(null);
  const turn = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    const audio = new Audio();
    audio.onended = () => setPlaying(false);
    audio.onpause = () => setPlaying(false);
    player.current = audio;
    return () => audio.pause();
  }, []);

  const unlock = useCallback(() => {
    const audio = player.current;
    if (!audio) return;
    turn.current++;
    audio.src = SILENCE;
    audio.play().catch(() => {});
  }, []);

  const stop = useCallback(() => {
    turn.current++;
    player.current?.pause();
    setPlaying(false);
  }, []);

  const play = useCallback(async (url: string) => {
    const audio = player.current;
    if (!audio) return;
    const mine = ++turn.current;
    const whole = async () => {
      const response = await fetch(url);
      if (!response.ok) throw new Error("no audio");
      const clip = URL.createObjectURL(await response.blob());
      if (mine !== turn.current) return URL.revokeObjectURL(clip);
      audio.src = clip;
      await audio.play();
    };
    setBlocked(false);
    try {
      if (url.startsWith("/api/") && needsWholeClip()) await whole();
      else {
        audio.src = url;
        await audio.play();
      }
      if (mine === turn.current) setPlaying(true);
    } catch {
      // A newer clip took over, or the phone refused to play sound. The text is on screen either way.
      if (mine === turn.current) {
        setPlaying(false);
        setBlocked(true);
      }
    }
  }, []);

  return { play, stop, unlock, playing, blocked };
}
