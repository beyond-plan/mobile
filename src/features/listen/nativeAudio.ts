import type { AudioChunk, AudioCapture } from './audio';
import { ListenError } from './provider';

/**
 * Real microphone capture on top of `@siteed/audio-studio`, in streaming-only mode: the primary and compressed file
 * outputs are switched off, so audio exists only as chunks in memory and is never written to disk.
 *
 * The library cannot capture at 24 kHz (it offers 16, 44.1 and 48 kHz), so we capture at 48 kHz and average each pair
 * of samples, which is an exact halving to the 24 kHz mono 16-bit audio the translation service expects.
 */
export const CAPTURE_SAMPLE_RATE = 48000;

/** Averages pairs of 48 kHz float samples into 24 kHz 16-bit samples. An odd last sample is carried to the next chunk. */
export function createDownsampler() {
  let carry: number | null = null;
  return (samples: ArrayLike<number>): AudioChunk => {
    const total = samples.length + (carry === null ? 0 : 1);
    const pairs = Math.floor(total / 2);
    const out = new Int16Array(pairs);
    let read = 0;
    const next = () => {
      if (carry !== null) {
        const value = carry;
        carry = null;
        return value;
      }
      return samples[read++] ?? 0;
    };
    for (let i = 0; i < pairs; i += 1) {
      const mean = (next() + next()) / 2;
      const clamped = Math.max(-1, Math.min(1, mean));
      out[i] = Math.round(clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff);
    }
    if (read < samples.length) carry = samples[read] ?? null;
    return out.buffer as ArrayBuffer;
  };
}

/** The slice of the library this adapter uses, so tests can supply a fake. */
export interface AudioStudioLike {
  module: {
    requestPermissionsAsync(): Promise<{ granted: boolean }>;
    startRecording(options: Record<string, unknown>): Promise<unknown>;
    stopRecording(): Promise<unknown>;
  };
  addAudioEventListener(listener: (event: { pcmFloat32?: ArrayLike<number> }) => Promise<void>): { remove(): void };
}

async function loadAudioStudio(): Promise<AudioStudioLike> {
  const [{ AudioStudioModule }, { LegacyEventEmitter }] = await Promise.all([import('@siteed/audio-studio'), import('expo-modules-core')]);
  const emitter = new LegacyEventEmitter(AudioStudioModule);
  return { module: AudioStudioModule, addAudioEventListener: (listener) => emitter.addListener('AudioData', listener) };
}

export function createNativeAudio(load: () => Promise<AudioStudioLike> = loadAudioStudio): AudioCapture {
  let subscription: { remove(): void } | null = null;
  let studio: AudioStudioLike | null = null;
  let running = false;

  const release = async () => {
    subscription?.remove();
    subscription = null;
    if (running && studio) {
      running = false;
      try {
        await studio.module.stopRecording();
      } catch {
        // Already stopped or never started: the microphone is released either way.
      }
    }
  };

  return {
    async start(onChunk) {
      if (running) return;
      try {
        studio = await load();
      } catch {
        throw new ListenError('mic-unavailable');
      }
      let granted = false;
      try {
        granted = (await studio.module.requestPermissionsAsync()).granted === true;
      } catch {
        throw new ListenError('mic-unavailable');
      }
      if (!granted) throw new ListenError('mic-denied');

      const downsample = createDownsampler();
      subscription = studio.addAudioEventListener(async (event) => {
        if (!event.pcmFloat32) return;
        onChunk(downsample(event.pcmFloat32));
      });
      try {
        await studio.module.startRecording({
          sampleRate: CAPTURE_SAMPLE_RATE,
          channels: 1,
          encoding: 'pcm_16bit',
          streamFormat: 'float32',
          interval: 100,
          keepAwake: false,
          output: { primary: { enabled: false }, compressed: { enabled: false } },
        });
        running = true;
      } catch {
        subscription.remove();
        subscription = null;
        throw new ListenError('mic-unavailable');
      }
    },
    async stop() {
      await release();
    },
  };
}
