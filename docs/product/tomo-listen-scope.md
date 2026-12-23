# Tomo Listen (scope)

Status: audit and decisions 2026-12-24. **Phase 2 (screens with sample translations) in progress; no audio, provider or backend built yet.**

## What it is

A new tab, **Listen**. The person points the phone at a conversation in a language they don't understand, taps Start listening, and reads the conversation translated into their language as chat bubbles. Translated text only: no original transcript, no audio playback, no speaker labels, no summaries, no history. Ending the session clears everything.

## Decisions (user, 2026-12-24)

1. **Entry point: a new tab** (Home, Trips, Listen, Budget, Profile). This **overrides** the written rule that the Phase 1 bar is exactly four tabs (`docs/design/mobile/README.md`, `interaction-navigation.md`). Icon `Languages`.
2. **Provider: OpenAI `gpt-realtime-translate`**, without a detected-language label (the provider doesn't report one). Sentences are cut in the app.
3. **Ships in the first build** (the Play closed test). Consequence: the store listing, Data safety form and privacy policy must be updated before the closed test starts, and the Edge Function plus OpenAI key must exist on production first.

## What the provider does and doesn't do (official docs read 2026-12-24)

Sources: developers.openai.com guides `realtime-translation`, the translation client and server event references, the model page `gpt-realtime-translate`, the client secrets reference, and `your-data`.

| Topic | Documented |
|---|---|
| Connection | WebSocket `wss://api.openai.com/v1/realtime/translations?model=gpt-realtime-translate`; WebRTC via `POST /v1/realtime/translations/calls` |
| Credentials | `POST /v1/realtime/translations/client_secrets` returns `value` (`ek_...`), `expires_at`; default expiry 600 s, range 10 to 7200 s. **Not stated:** whether a short-lived secret is accepted on the WebSocket (examples use the full key) |
| Audio in | 24 kHz mono PCM16, base64, event `session.input_audio_buffer.append` (field `audio`), 200 ms chunks, keep sending silence while active |
| Text out | `session.output_transcript.delta` (`delta`, `elapsed_ms`), append-only fragments |
| Also sent | `session.output_audio.delta` (translated speech). **No text-only mode is documented**: the audio is discarded on arrival, never played or stored |
| Optional | `session.input_transcript.delta` (source text) only when input transcription is configured; we leave it off |
| End | `session.close`, then read until `session.closed` |
| Languages | 70+ in; 13 out: English, Spanish, Portuguese, French, German, Italian, Russian, Chinese, Japanese, Korean, Hindi, Indonesian, Vietnamese |
| Price | $0.034 per minute of audio (about $1.02 for 30 minutes). Rate limit, first paid tier: 200 audio minutes per minute |
| **Not provided** | A detected-language report; a "sentence finished" event; maximum session length; idle timeout; reconnect/resume behaviour |
| Retention | Abuse-monitoring logs are kept up to 30 days by default across API features; zero retention and modified abuse monitoring need OpenAI's approval; **not stated** whether they apply to the translation endpoint. So Tomo can say it saves nothing, but must not promise that the provider keeps nothing |

To confirm with a real key before relying on them: the short-lived secret on a WebSocket, the language code format, session length and idle limits, and what happens to a long silence.

## Privacy (non-negotiable)

No audio files, no transcript database, no persistence after the session ends, no audio or text in logs, analytics or crash reports, the API key only on the server, a visible microphone indicator, and no listening in the background (the session pauses when the app goes to the background). In-app wording: Tomo doesn't save audio or text; audio is sent securely to the translation provider, which may keep it briefly for abuse checks. **Needs a legal review**: listening to other people's conversations is regulated in many places even when nothing is stored, and bystanders' speech goes to a third party. The landing screen asks people to use it only where it is lawful.

## Architecture (`src/features/listen/`)

| Piece | File | Job |
|---|---|---|
| Audio capture | `audio.ts` (interface); native implementation later | Microphone permission, 24 kHz PCM16 chunks, stop and release |
| Translation provider | `provider.ts` (interface), `openAiProvider.ts` later, `mockProvider.ts` for now | Connect with a short-lived secret, send audio, emit text deltas, close |
| Session manager | `session.ts` | State machine: idle, connecting, listening, paused, ended, error; start, pause, resume, end; background pause; always stops the microphone on error |
| Event handler | `segmenter.ts` | Turns append-only text into whole sentences (terminators, plus a pause timeout); never shows unfinished text as a message |
| Message state | inside `session.ts` | In-memory messages only; cleared on end |
| UI | `ListenScreen.tsx`, `useListenSession.ts`, route `src/app/(tabs)/listen.tsx` | Landing, listening, paused, ended, error states using existing components |
| Backend | Supabase Edge Function `listen-session` (later) | Checks sign-in and an on/off switch, mints the short-lived secret; key stays a Supabase secret |

## Phases

1. Audit and plan: done (this document).
2. **Screens with sample translations: in progress.**
3. Audio capture: choose a native library that streams raw PCM (compare compatibility with RN 0.88 / Expo 58), permission, lifecycle. Needs a new native build.
4. Provider and backend: Edge Function, secret minting, WebSocket provider, sentence cutting tuned on real speech.
5. Privacy and reliability checks.
6. Tests, store forms, privacy policy, handover.

## Open items for the first build

Update the privacy policy and `store-listing.md` Data safety answers (audio sent to a third party); add the `RECORD_AUDIO` permission to the Android config; add an admin switch (off by default in production until tested); create the OpenAI account and key and set it as a Supabase secret on dev and production (never in the chat or the repo).
