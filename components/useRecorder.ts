"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export type RecorderState = "idle" | "starting" | "recording";
const LONGEST = 28_000; // Saaras takes up to 30 seconds at a time.
const TAP = 350;

/**
 * Hold to talk, or tap once to start and once to stop. If the browser is still asking for the
 * microphone when the finger lifts, it keeps listening until the next tap.
 */
export function useRecorder(onClip: (clip: Blob) => void, onProblem: (code: "mic_blocked" | "no_mic") => void) {
  const [state, setState] = useState<RecorderState>("idle");
  const recorder = useRef<MediaRecorder | null>(null);
  const busy = useRef(false);
  const pressedAt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const gone = useRef(false);

  const stop = useCallback(() => {
    clearTimeout(timer.current);
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  const press = useCallback(async () => {
    if (recorder.current) return stop();
    if (busy.current) return;
    if (!navigator.mediaDevices || typeof MediaRecorder === "undefined") return onProblem("no_mic");
    busy.current = true;
    pressedAt.current = performance.now();
    setState("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      if (gone.current) return stream.getTracks().forEach((track) => track.stop());
      const active = new MediaRecorder(stream);
      const parts: Blob[] = [];
      active.ondataavailable = (event) => parts.push(event.data);
      active.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        recorder.current = null;
        if (gone.current) return;
        setState("idle");
        onClip(new Blob(parts, { type: active.mimeType.split(";")[0] || "audio/webm" }));
      };
      active.start();
      recorder.current = active;
      setState("recording");
      timer.current = setTimeout(stop, LONGEST);
    } catch (error) {
      setState("idle");
      onProblem((error as Error).name === "NotFoundError" ? "no_mic" : "mic_blocked");
    } finally {
      busy.current = false;
    }
  }, [onClip, onProblem, stop]);

  const release = useCallback(() => {
    if (recorder.current && performance.now() - pressedAt.current > TAP) stop();
  }, [stop]);

  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      stop();
    };
  }, [stop]);

  return { state, press, release };
}
