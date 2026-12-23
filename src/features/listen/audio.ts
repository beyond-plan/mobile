/**
 * Microphone capture, as the session manager needs it. The real implementation (native, streams raw audio to memory,
 * never writes a file) arrives in phase 3; until then the app uses {@link silentAudio}.
 */
export type AudioChunk = ArrayBuffer;

export interface AudioCapture {
  /**
   * Asks for the microphone if needed and starts streaming 24 kHz mono 16-bit audio in small chunks.
   * Rejects with a {@link ListenError} of kind "mic-denied" or "mic-unavailable".
   */
  start(onChunk: (chunk: AudioChunk) => void): Promise<void>;
  /** Stops capture straight away and releases the microphone and every buffer. Safe to call twice. */
  stop(): Promise<void>;
}

/** Captures nothing. Stands in until phase 3 so the screens and the session can be tried end to end. */
export const silentAudio: AudioCapture = {
  async start() {},
  async stop() {},
};
