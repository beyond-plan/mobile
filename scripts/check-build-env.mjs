/**
 * Runs on the EAS build machine before anything is installed (package.json "eas-build-pre-install").
 * Stops a build that would ship broken or point at the wrong database: the git-ignored .env files are
 * never uploaded, so the Supabase variables must come from the EAS environment of the build profile.
 * See docs/product/native-builds.md. Plain Node, no dependencies.
 */
const PROJECTS = {
  development: 'esblpeboaqfoqfulqkdy', // beyond-plan (dev)
  preview: 'esblpeboaqfoqfulqkdy',
  production: 'equpshtbwqugbyakopri', // prava-production
};

function isSecretKey(key) {
  if (key.startsWith('sb_secret_')) return true;
  const payload = key.split('.')[1]; // older keys are JWTs that name their role
  if (!key.startsWith('eyJ') || !payload) return false;
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')).role !== 'anon';
  } catch {
    return true;
  }
}

function problems(env) {
  const profile = env.EAS_BUILD_PROFILE;
  if (!profile) return []; // not an EAS build
  const project = PROJECTS[profile];
  if (!project) return [`Unknown build profile "${profile}". Add it to scripts/check-build-env.mjs.`];
  const url = env.EXPO_PUBLIC_SUPABASE_URL;
  const key = env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const found = [];
  if (!url) found.push('EXPO_PUBLIC_SUPABASE_URL is not set.');
  else if (url.replace(/\/+$/, '') !== `https://${project}.supabase.co`) {
    found.push(`EXPO_PUBLIC_SUPABASE_URL must be https://${project}.supabase.co for the "${profile}" profile.`);
  }
  if (!key) found.push('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY is not set.');
  else if (isSecretKey(key)) found.push('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY holds a secret key. Use the publishable key: it ships inside the app.');
  return found;
}

const found = problems(process.env);
if (found.length > 0) {
  console.error(`Build stopped:\n- ${found.join('\n- ')}`);
  process.exit(1);
}
console.log(process.env.EAS_BUILD_PROFILE ? 'Build environment OK.' : 'Not an EAS build; nothing to check.');
