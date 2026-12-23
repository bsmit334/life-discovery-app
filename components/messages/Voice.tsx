"use client";
// Recording a voice message, and playing one.
import { useEffect, useRef, useState } from "react";
import { VOICE_SECONDS, type ChatFile } from "@/lib/chatKinds";
import Icon from "../Icon";
import type { Ready } from "./files";

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const BARS = 36;
/** Squeeze any number of loudness readings into the bars we draw, loudest near 100. */
function bars(levels: number[]): number[] {
  if (!levels.length) return [];
  const out = Array.from({ length: Math.min(BARS, levels.length) }, (_, i, a = Math.min(BARS, levels.length)) => {
    const part = levels.slice(Math.floor((i * levels.length) / a), Math.max(Math.floor(((i + 1) * levels.length) / a), Math.floor((i * levels.length) / a) + 1));
    return Math.max(...part);
  });
  const top = Math.max(...out, 0.05);
  return out.map((n) => Math.max(6, Math.round((n / top) * 100)));
}

/** Takes the place of the text box while recording. Every iPhone plays the first format, so it's used when the browser can. */
export function Recorder({ onDone, onCancel, onError }: { onDone: (f: Ready) => void; onCancel: () => void; onError: (m: string) => void }) {
  const [secs, setSecs] = useState(0);
  const [live, setLive] = useState<number[]>([]);
  const [on, setOn] = useState(false);
  const rec = useRef<MediaRecorder | null>(null);
  const keep = useRef(false);
  const cb = useRef({ onDone, onCancel, onError });
  cb.current = { onDone, onCancel, onError };

  useEffect(() => {
    let dead = false;
    let stream: MediaStream | undefined;
    let audio: AudioContext | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    const levels: number[] = [];
    const chunks: Blob[] = [];
    let started = 0;
    const close = () => { clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); audio?.close().catch(() => {}); };
    (async () => {
      const type = typeof MediaRecorder === "undefined" ? undefined : ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t));
      if (!type || !navigator.mediaDevices?.getUserMedia) return cb.current.onError("This browser can't record sound. Try Chrome or Safari.");
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch {
        return cb.current.onError("Lively can't use the microphone. Allow it for this site in your browser's settings, then try again.");
      }
      if (dead) return close();
      const r = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 48000 });
      rec.current = r;
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        close();
        if (!keep.current) return;
        const seconds = Math.max(1, Math.round((Date.now() - started) / 1000));
        const clean = type.split(";")[0];
        cb.current.onDone({ key: "voice", kind: "voice", full: new Blob(chunks, { type: clean }), type: clean, preview: "", w: 0, h: 0, seconds: Math.min(VOICE_SECONDS, seconds), peaks: bars(levels) });
      };
      audio = new AudioContext();
      const meter = audio.createAnalyser();
      meter.fftSize = 512;
      audio.createMediaStreamSource(stream).connect(meter);
      const buf = new Uint8Array(meter.fftSize);
      r.start(1000);
      started = Date.now();
      setOn(true);
      timer = setInterval(() => {
        meter.getByteTimeDomainData(buf);
        levels.push(Math.max(...buf.map((n) => Math.abs(n - 128))) / 128);
        setLive(levels.slice(-28));
        const s = (Date.now() - started) / 1000;
        setSecs(s);
        if (s >= VOICE_SECONDS && r.state === "recording") { keep.current = true; r.stop(); }
      }, 100);
    })();
    return () => { dead = true; if (rec.current?.state === "recording") rec.current.stop(); else close(); };
  }, []);

  const stop = (send: boolean) => {
    keep.current = send;
    if (rec.current?.state === "recording") rec.current.stop();
    if (!send) onCancel();
  };
  return (
    <div className="dm-compose vm-rec" role="group" aria-label="Recording a voice message">
      <button type="button" className="icon-btn" onClick={() => stop(false)} aria-label="Delete recording"><Icon name="trash" size={20} /></button>
      <span className="vm-live" aria-hidden="true">{live.map((n, i) => <i key={i} style={{ height: `${Math.max(12, Math.min(100, n * 160))}%` }} />)}</span>
      <span className="vm-time" role="timer">{on ? mmss(secs) : "..."}</span>
      <button type="button" className="dm-send" disabled={!on || secs < 0.6} onClick={() => stop(true)}>Send</button>
    </div>
  );
}

let playing: HTMLAudioElement | null = null;
/** One voice message. Starting one stops whichever was playing. */
export function VoiceNote({ f }: { f: ChatFile }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [on, setOn] = useState(false);
  const [at, setAt] = useState(0);
  const [bad, setBad] = useState(false);
  const total = f.seconds || 1;
  const peaks = f.peaks?.length ? f.peaks : Array.from({ length: 24 }, () => 40);
  const toggle = () => {
    const a = ref.current;
    if (!a) return;
    if (!a.paused) return a.pause();
    if (playing && playing !== a) playing.pause();
    playing = a;
    setBad(false);
    a.play().catch(() => setBad(true));
  };
  return (
    <span className="dm-bubble vm">
      <button type="button" onClick={toggle} aria-label={on ? "Pause voice message" : `Play voice message, ${mmss(f.seconds)}`}><Icon name={on ? "pause" : "play"} size={20} /></button>
      <span className="vm-bars" aria-hidden="true" onClick={(e) => {
        const a = ref.current;
        const box = e.currentTarget.getBoundingClientRect();
        if (a && !a.paused) a.currentTime = ((e.clientX - box.left) / box.width) * total;
      }}>{peaks.map((p, i) => <i key={i} className={at / total > i / peaks.length ? "on" : ""} style={{ height: `${Math.max(10, p)}%` }} />)}</span>
      <span className="vm-time">{bad ? "Can't play" : mmss(on || at ? at : f.seconds)}</span>
      <audio ref={ref} src={`/api/messages/files/${f.id}`} preload="none" onPlay={() => setOn(true)} onPause={() => setOn(false)} onEnded={() => { setOn(false); setAt(0); }} onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)} />
    </span>
  );
}
