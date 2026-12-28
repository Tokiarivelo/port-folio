import withNuxt from './.nuxt/eslint.config.mjs';

export default withNuxt(
  { ignores: ['blender/**', 'references/**', '.claude/**'] },
  {
    files: ['app/engine/**/*.ts'],
    rules: {
      // Le moteur ne connaît ni Vue ni Nuxt, et reste déterministe (.claude/rules/moteur-3d.md).
      'no-restricted-imports': ['error', { patterns: ['vue', 'vue-router', '#imports', '#app', '~/components/*', '~/composables/*'] }],
      'no-restricted-properties': ['error', { object: 'Math', property: 'random', message: 'Utiliser engine/prng.ts.' }],
    },
  },
);
