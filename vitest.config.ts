import { defineConfig } from 'vitest/config';

// Logique pure seulement : pas de DOM, pas d'isolation entre fichiers, donc tout tient en une seconde ou deux.
// Le rendu se vérifie dans un vrai navigateur (scripts/look.mjs).
export default defineConfig({
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node', pool: 'threads', isolate: false },
});
