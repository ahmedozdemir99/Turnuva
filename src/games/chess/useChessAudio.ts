import { useCallback, useEffect, useRef } from 'react';
import type { ChessMoment } from './chessMoments';
import type { ChessPreferences } from './chessPreferences';

export type ChessSound = 'move' | 'capture' | 'check' | ChessMoment;
type Cue = readonly [file: string, after?: number, gain?: number];
type Recording = Record<ChessSound, readonly Cue[]>;

const recordings: Record<ChessPreferences['sound'], Recording> = {
  wood: {
    move: [['wood-place']],
    capture: [['wood-capture']],
    castle: [['wood-place'], ['wood-place', .095, .77]],
    check: [['wood-place'], ['wood-slide', .08, .65]],
    queen: [['wood-slide', 0, .75], ['wood-place', .22]],
    'en-passant': [['wood-slide', 0, .65], ['wood-capture', .16]],
    mate: [['wood-capture'], ['wood-place', .27, .55]],
    draw: [['wood-place', 0, .75], ['wood-place', .18, .55]],
  },
  club: {
    move: [['club-move']],
    capture: [['club-capture']],
    castle: [['club-castle']],
    check: [['club-check']],
    queen: [['club-promotion']],
    'en-passant': [['club-capture']],
    mate: [['club-mate']],
    draw: [['club-draw']],
  },
};

let sharedContext: AudioContext | undefined;
const pendingFiles = new Map<string, Promise<ArrayBuffer>>();
const decodedFiles = new WeakMap<AudioContext, Map<string, Promise<AudioBuffer>>>();

function soundFile(name: string) {
  const previous = pendingFiles.get(name);
  if (previous) return previous;
  const loading = fetch(`/games/chess/audio/${name}.mp3`).then(response => {
    if (!response.ok) throw new Error('Chess sound unavailable');
    return response.arrayBuffer();
  }).catch(error => {
    pendingFiles.delete(name);
    throw error;
  });
  pendingFiles.set(name, loading);
  return loading;
}

function soundBuffer(context: AudioContext, name: string) {
  let cache = decodedFiles.get(context);
  if (!cache) { cache = new Map(); decodedFiles.set(context, cache); }
  const cached = cache.get(name);
  if (cached) return cached;
  const buffer = soundFile(name).then(raw => context.decodeAudioData(raw.slice(0))).catch(error => {
    cache.delete(name);
    throw error;
  });
  cache.set(name, buffer);
  return buffer;
}

export function useChessAudio({ muted, sound: theme, volume }: ChessPreferences) {
  const enabled = !muted && volume > 0;
  const audio = useRef<AudioContext | undefined>(undefined);
  const output = useRef<GainNode | undefined>(undefined);
  const active = useRef(false);
  const current = useRef({ enabled, theme, volume });
  current.current = { enabled, theme, volume };

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      output.current?.disconnect();
      output.current = undefined;
      audio.current = undefined;
    };
  }, []);

  useEffect(() => {
    if (output.current) output.current.gain.value = enabled ? volume / 100 : 0;
    if (!enabled) return;
    const core = recordings[theme];
    for (const file of new Set(Object.values(core).flatMap(cues => cues.map(([name]) => name)))) {
      void soundFile(file).catch(() => {});
    }
  }, [enabled, theme, volume]);

  const unlock = useCallback(async () => {
    try {
      if (!sharedContext || sharedContext.state === 'closed') sharedContext = new AudioContext();
      if (audio.current !== sharedContext || !output.current) {
        audio.current = sharedContext;
        output.current = sharedContext.createGain();
        output.current.connect(sharedContext.destination);
      }
      output.current.gain.value = current.current.enabled ? current.current.volume / 100 : 0;
      if (sharedContext.state !== 'running') await sharedContext.resume();
    } catch {
      // A muted or unsupported audio context never blocks a move.
    }
  }, []);

  const play = useCallback((sound: ChessSound, delay = 0, captured = false) => {
    const context = audio.current;
    const master = output.current;
    const setting = current.current;
    if (!setting.enabled || !context || !master || context.state === 'closed') return;
    const cues = [...recordings[setting.theme][sound]];
    if (captured && (sound === 'check' || sound === 'queen' || sound === 'mate')) {
      const name = setting.theme === 'wood' ? 'wood-capture' : 'club-capture';
      if (!cues.some(([file]) => file === name)) cues.unshift([name, 0, .75]);
    }
    const once = performance.now();
    const scheduled = context.currentTime + delay;
    void Promise.all(cues.map(([name]) => soundBuffer(context, name))).then(buffers => {
      if (!active.current || !current.current.enabled || current.current.theme !== setting.theme ||
        context.state !== 'running' || performance.now() - once > 700) return;
      const start = Math.max(scheduled, context.currentTime);
      cues.forEach(([, after = 0, level = 1], index) => {
        const source = context.createBufferSource();
        const gain = context.createGain();
        source.buffer = buffers[index];
        gain.gain.value = level;
        source.connect(gain).connect(master);
        source.onended = () => { source.disconnect(); gain.disconnect(); };
        source.start(start + after);
      });
    }).catch(() => {});
  }, []);

  return { enabled, unlock, play };
}
