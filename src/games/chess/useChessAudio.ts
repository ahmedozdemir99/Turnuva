import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChessMoment } from './chessMoments';

const preference = 'zekalig_chess_sound';
export type ChessSound = 'move' | 'capture' | 'check' | ChessMoment;

function woodenTap(context: AudioContext, output: GainNode, start: number, weight: number) {
  const length = Math.ceil(context.sampleRate * 0.12);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);
  let random = 19371;
  let softened = 0;
  for (let i = 0; i < length; i++) {
    const t = i / context.sampleRate;
    random = (1664525 * random + 1013904223) >>> 0;
    const noise = random / 2147483648 - 1;
    softened = softened * 0.77 + noise * 0.23;
    samples[i] = (softened * 0.75 + Math.sin(2 * Math.PI * (weight === 1 ? 285 : 215) * t) * 0.2)
      * Math.exp(-56 * t) * Math.min(t * 1100, 1);
  }
  const tap = context.createBufferSource();
  const gain = context.createGain();
  tap.buffer = buffer;
  gain.gain.value = weight === 1 ? 0.41 : 0.56;
  tap.connect(gain).connect(output);
  tap.start(start);
}

function chime(context: AudioContext, output: GainNode, start: number, frequency: number, volume: number) {
  const note = context.createOscillator();
  const gain = context.createGain();
  note.type = 'sine';
  note.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);
  note.connect(gain).connect(output);
  note.start(start);
  note.stop(start + 0.25);
}

export function useChessAudio() {
  const [enabled, setEnabled] = useState(() => {
    try { return localStorage.getItem(preference) !== 'off'; }
    catch { return true; }
  });
  const context = useRef<AudioContext | null>(null);
  const master = useRef<GainNode | null>(null);

  const unlock = useCallback(() => {
    try {
      if (!context.current) {
        const audio = new AudioContext();
        const gain = audio.createGain();
        gain.connect(audio.destination);
        master.current = gain;
        context.current = audio;
      }
      if (context.current.state !== 'running') void context.current.resume().catch(() => {});
    } catch {
      // The game remains playable when audio is unavailable.
    }
  }, []);

  useEffect(() => {
    const active = context;
    return () => {
      if (active.current) void active.current.close().catch(() => {});
      active.current = null;
      master.current = null;
    };
  }, []);

  function toggle() {
    const next = !enabled;
    setEnabled(next);
    try { localStorage.setItem(preference, next ? 'on' : 'off'); }
    catch { /* The preference is still applied on this page. */ }
    if (next) unlock();
    if (master.current) master.current.gain.value = next ? 1 : 0;
  }

  const play = useCallback((sound: ChessSound, delay = 0, captured = false) => {
    const audio = context.current;
    const output = master.current;
    if (!enabled || !audio || !output || audio.state !== 'running') return;
    const start = audio.currentTime + delay;
    woodenTap(audio, output, start, captured || sound === 'capture' ? 1.2 : 1);
    if (sound === 'capture' || captured) woodenTap(audio, output, start + 0.043, 1);
    if (sound === 'castle') woodenTap(audio, output, start + 0.087, 1.2);
    const notes: Partial<Record<ChessSound, number[]>> = {
      check: [520], queen: [523.25, 659.25, 783.99], 'en-passant': [410, 330],
      mate: [392, 523.25, 659.25, 783.99], draw: [493.88, 440, 369.99],
    };
    notes[sound]?.forEach((frequency, i) =>
      chime(audio, output, start + 0.04 + i * 0.092, frequency, i === 0 ? 0.046 : 0.036));
  }, [enabled]);

  return { enabled, unlock, toggle, play };
}
