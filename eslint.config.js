// https://docs.expo.dev/guides/using-eslint/
const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

const HEX = '#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})';
const colorMessage =
  'Colour literals are not allowed. Use approved tokens from src/theme (tokens.ts or Tailwind token classes).';

module.exports = defineConfig([
  // admin/ is a separate web app with its own build (admin/README.md).
  globalIgnores(['dist/*', '.expo/*', 'admin/**', 'supabase/functions/**']),
  expoConfig,
  {
    // Test-only helpers run in Node under Jest.
    files: ['src/test-utils/**/*.js'],
    languageOptions: { globals: { __dirname: 'readonly', require: 'readonly', module: 'writable' } },
  },
  {
    // Icons come from the registry (per-icon imports). Root value imports bundle all of Lucide.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/__tests__/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'lucide-react-native',
              allowTypeImports: true,
              message: "Import icons from '@/components/ui/icons' (the approved icon registry).",
            },
          ],
        },
      ],
    },
  },
  {
    // Tomo: only the eight approved colours, sourced from src/theme/tokens.json.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/theme/**', 'src/app/nativewind-spike.tsx', 'src/__tests__/nativewind-spike-test.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: `Literal[value=/${HEX}\\b/]`, message: colorMessage },
        { selector: `TemplateElement[value.raw=/${HEX}\\b/]`, message: colorMessage },
        { selector: 'Literal[value=/rgba?\\(|hsla?\\(/]', message: colorMessage },
        { selector: 'Literal[value=/-\\[#/]', message: colorMessage },
        {
          // NativeWind ignores a function `style` on a className'd Pressable on web (found in F6).
          selector: "JSXAttribute[name.name='style'] > JSXExpressionContainer > ArrowFunctionExpression",
          message: 'Do not pass a style function; use PressableOpacity (static style + tracked pressed state).',
        },
      ],
    },
  },
]);
