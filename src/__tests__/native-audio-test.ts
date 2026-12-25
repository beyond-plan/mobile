import { createDownsampler, createNativeAudio, type AudioStudioLike } from '../features/listen/nativeAudio';
import { ListenError } from '../features/listen/provider';

function fakeStudio(opts: { granted?: boolean; startFails?: boolean } = {}) {
  let listener: ((e: { pcmFloat32?: ArrayLike<number> }) => Promise<void>) | null = null;
  const remove = jest.fn();
  const startRecording = jest.fn(async () => {
    if (opts.startFails) throw new Error('busy');
  });
  const stopRecording = jest.fn(async () => {});
  const studio: AudioStudioLike = {
    module: { requestPermissionsAsync: async () => ({ granted: opts.granted ?? true }), startRecording, stopRecording },
    addAudioEventListener: (l) => {
      listener = l;
      return { remove };
    },
  };
  return { studio, startRecording, stopRecording, remove, emit: (pcm: number[]) => listener?.({ pcmFloat32: pcm }) };
}

describe('downsampler', () => {
  it('halves the rate by averaging pairs and converts to 16-bit', () => {
    const out = new Int16Array(createDownsampler()([1, 1, -1, -1, 0, 0]));
    expect(Array.from(out)).toEqual([0x7fff, -0x8000, 0]);
  });
  it('carries an odd last sample into the next chunk', () => {
    const d = createDownsampler();
    expect(new Int16Array(d([1, 1, 1])).length).toBe(1);
    expect(Array.from(new Int16Array(d([1])))).toEqual([0x7fff]);
  });
  it('clamps out-of-range samples', () => {
    expect(Array.from(new Int16Array(createDownsampler()([3, 3])))).toEqual([0x7fff]);
  });
});

describe('native audio adapter', () => {
  it('streams only, with no file output, and delivers 24 kHz chunks', async () => {
    const f = fakeStudio();
    const audio = createNativeAudio(async () => f.studio);
    const chunks: ArrayBuffer[] = [];
    await audio.start((c) => chunks.push(c));
    expect(f.startRecording).toHaveBeenCalledWith(expect.objectContaining({ sampleRate: 48000, channels: 1, output: { primary: { enabled: false }, compressed: { enabled: false } } }));
    await f.emit([0.5, 0.5, 0.5, 0.5]);
    expect(chunks).toHaveLength(1);
    expect(chunks[0].byteLength).toBe(4);
  });
  it('rejects with mic-denied when permission is refused and never starts', async () => {
    const f = fakeStudio({ granted: false });
    await expect(createNativeAudio(async () => f.studio).start(() => {})).rejects.toMatchObject({ kind: 'mic-denied' });
    expect(f.startRecording).not.toHaveBeenCalled();
  });
  it('rejects with mic-unavailable when the recorder fails to start, and cleans up', async () => {
    const f = fakeStudio({ startFails: true });
    await expect(createNativeAudio(async () => f.studio).start(() => {})).rejects.toBeInstanceOf(ListenError);
    expect(f.remove).toHaveBeenCalled();
  });
  it('rejects with mic-unavailable when the library cannot load', async () => {
    await expect(createNativeAudio(async () => { throw new Error('no module'); }).start(() => {})).rejects.toMatchObject({ kind: 'mic-unavailable' });
  });
  it('stops once, removes the listener, and is safe to call twice', async () => {
    const f = fakeStudio();
    const audio = createNativeAudio(async () => f.studio);
    await audio.start(() => {});
    await audio.stop();
    await audio.stop();
    expect(f.stopRecording).toHaveBeenCalledTimes(1);
    expect(f.remove).toHaveBeenCalled();
  });
});
