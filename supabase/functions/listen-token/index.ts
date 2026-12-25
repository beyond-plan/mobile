// Tomo Listen: hands a signed-in person a short-lived OpenAI translation secret.
// The real OpenAI key lives only in this function's secrets (OPENAI_API_KEY) and never reaches the app.
// Nothing is stored here: no audio, no text, no per-request records. The secret is never logged.
import { createClient } from 'npm:@supabase/supabase-js@2';

const LANGUAGES = ['en', 'hi', 'es', 'fr', 'de', 'it', 'pt', 'ru', 'zh', 'ja', 'ko', 'id', 'vi'];
const SECRET_LIFETIME_SECONDS = 120; // only needs to live long enough to open the connection

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function safetyId(userId: string): Promise<string> {
  const bytes = new TextEncoder().encode(userId);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'method' });

  const auth = req.headers.get('Authorization') ?? '';
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
  });
  const { data: userData, error: userError } = await supabase.auth.getUser(auth.replace(/^Bearer\s+/i, ''));
  if (userError || !userData.user) return json(401, { error: 'signin' });

  let language = '';
  try {
    language = String((await req.json()).language ?? '');
  } catch {
    return json(400, { error: 'language' });
  }
  if (!LANGUAGES.includes(language)) return json(400, { error: 'language' });

  const { data: settings, error: settingsError } = await supabase.from('app_settings').select('listen_enabled').maybeSingle();
  if (settingsError) return json(503, { error: 'unavailable' });
  if (!settings?.listen_enabled) return json(403, { error: 'disabled' });

  const key = Deno.env.get('OPENAI_API_KEY');
  if (!key) return json(503, { error: 'unavailable' });

  const response = await fetch('https://api.openai.com/v1/realtime/translations/client_secrets', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      session: { model: 'gpt-realtime-translate', audio: { output: { language } } },
      expires_after: { anchor: 'created_at', seconds: SECRET_LIFETIME_SECONDS },
    }),
  });
  if (!response.ok) return json(502, { error: 'provider' });

  const result = await response.json();
  if (typeof result.value !== 'string') return json(502, { error: 'provider' });
  return json(200, { secret: result.value, expiresAt: result.expires_at, safetyId: await safetyId(userData.user.id) });
});
