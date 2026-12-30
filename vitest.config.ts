import { defineConfig } from 'vitest/config';

// Logique pure seulement : pas de DOM, pas d'isolation entre fichiers, donc tout tient en une seconde ou deux.
// Le rendu se vérifie dans un vrai navigateur (scripts/look.mjs).
// 20 s par test : les plongées en prennent 1 à 3, et le double quand la machine se bride.
export default defineConfig({
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node', pool: 'threads', isolate: false, testTimeout: 20_000 },
});
