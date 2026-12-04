import { useCallback, useEffect, useRef } from 'react';
import type { ChessMoment } from './chessMoments';

import type { ChessPreferences } from './chessPreferences';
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

export function useChessAudio({ muted, sound: theme, volume }: ChessPreferences) {
  const enabled = !muted && volume > 0;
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
      return context.current.resume().catch(() => {});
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

  useEffect(() => {
    if (master.current) master.current.gain.value = enabled ? volume / 100 : 0;
  }, [enabled, volume]);

  const play = useCallback((sound: ChessSound, delay = 0, captured = false) => {
    const audio = context.current;
    const output = master.current;
    if (!enabled || !audio || !output || audio.state !== 'running') return;
    const start = audio.currentTime + delay;
    output.gain.value = volume / 100;
    const isCapture = captured || sound === 'capture';
    const tap = (when: number, heavy: boolean) => {
      if (theme === 'wood') woodenTap(audio, output, when, heavy ? 1.2 : 1);
      else chime(audio, output, when, theme === 'soft' ? (heavy ? 195 : 260) : (heavy ? 415 : 622), theme === 'soft' ? .027 : .05);
    };
    tap(start, isCapture);
    if (isCapture) tap(start + 0.043, false);
    if (sound === 'castle') tap(start + 0.087, true);
    const notes: Partial<Record<ChessSound, number[]>> = {
      check: [520], queen: [523.25, 659.25, 783.99], 'en-passant': [410, 330],
      mate: [392, 523.25, 659.25, 783.99], draw: [493.88, 440, 369.99],
    };
    notes[sound]?.forEach((frequency, i) =>
      chime(audio, output, start + 0.04 + i * 0.092, frequency, (i === 0 ? 0.046 : 0.036) * (theme === 'soft' ? .45 : 1)));
  }, [enabled, theme, volume]);

  return { enabled, unlock, play };
}
