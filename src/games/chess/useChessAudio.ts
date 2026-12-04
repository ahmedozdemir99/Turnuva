import { useCallback, useEffect, useRef } from 'react';
import type { ChessMoment } from './chessMoments';
import type { ChessPreferences } from './chessPreferences';

export type ChessSound = 'move' | 'capture' | 'check' | ChessMoment;
type Cue = readonly [file: string, after?: number, gain?: number];
type Recording = Record<ChessSound, readonly Cue[]>;

const recordings: Record<'wood' | 'club' | 'soft', Recording> = {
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
  soft: {
    move: [['wood-place', 0, .55]],
    capture: [['wood-capture', 0, .55]],
    castle: [['wood-place', 0, .5], ['wood-place', .11, .42]],
    check: [['wood-place', 0, .5], ['wood-slide', .09, .42]],
    queen: [['wood-slide', 0, .5], ['wood-place', .22, .6]],
    'en-passant': [['wood-slide', 0, .45], ['wood-capture', .16, .5]],
    mate: [['wood-capture', 0, .6], ['wood-place', .27, .42]],
    draw: [['wood-place', 0, .5], ['wood-place', .18, .4]],
  },
};

const crystalChords: Record<ChessSound, readonly [freq: number, after: number, dur: number, gain: number][]> = {
  move: [[587.33, 0, .14, .22]],
  capture: [[440, 0, .1, .26], [659.25, .04, .16, .2]],
  castle: [[523.25, 0, .14, .22], [783.99, .09, .18, .2]],
  check: [[783.99, 0, .13, .22], [1046.5, .07, .2, .22]],
  queen: [[523.25, 0, .14, .18], [659.25, .07, .16, .18], [1046.5, .14, .26, .22]],
  'en-passant': [[493.88, 0, .12, .2], [739.99, .06, .18, .2]],
  mate: [[523.25, 0, .2, .22], [659.25, .1, .24, .2], [783.99, .2, .35, .24]],
  draw: [[493.88, 0, .2, .18], [587.33, .12, .24, .18]],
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
    if (!enabled || theme === 'crystal') return;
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
    const setting = current.current;
    if (!setting.enabled) return;
    void (async () => {
      if (!audio.current || !output.current || audio.current.state !== 'running') {
        await unlock();
      }
      const context = audio.current;
      const master = output.current;
      if (!active.current || !current.current.enabled || !context || !master || context.state !== 'running') return;

      if (setting.theme === 'crystal') {
        const start = Math.max(context.currentTime + delay, context.currentTime);
        for (const [freq, after, dur, level] of crystalChords[sound]) {
          const osc = context.createOscillator();
          const gain = context.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, start + after);
          gain.gain.setValueAtTime(0.001, start + after);
          gain.gain.exponentialRampToValueAtTime(level, start + after + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.001, start + after + dur);
          osc.connect(gain).connect(master);
          osc.start(start + after);
          osc.stop(start + after + dur + 0.02);
          osc.onended = () => { osc.disconnect(); gain.disconnect(); };
        }
        return;
      }

      const cues = [...recordings[setting.theme][sound]];
      if (captured && (sound === 'check' || sound === 'queen' || sound === 'mate')) {
        const name = setting.theme === 'club' ? 'club-capture' : 'wood-capture';
        if (!cues.some(([file]) => file === name)) cues.unshift([name, 0, setting.theme === 'soft' ? .55 : .75]);
      }
      const once = performance.now();
      const scheduled = context.currentTime + delay;
      const buffers = await Promise.all(cues.map(([name]) => soundBuffer(context, name)));
      if (!active.current || !current.current.enabled || current.current.theme !== setting.theme ||
        context.state !== 'running' || performance.now() - once > 700) return;
      const start = Math.max(scheduled, context.currentTime);
      cues.forEach(([, after = 0, level = 1], index) => {
        const source = context.createBufferSource();
        const gain = context.createGain();
        source.buffer = buffers[index];
        gain.gain.value = level;
        if (setting.theme === 'soft') {
          const filter = context.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 1400;
          source.connect(filter).connect(gain).connect(master);
          source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
        } else {
          source.connect(gain).connect(master);
          source.onended = () => { source.disconnect(); gain.disconnect(); };
        }
        source.start(start + after);
      });
    })().catch(() => {});
  }, [unlock]);

  return { enabled, unlock, play };
}
