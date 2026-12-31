import { afterEach, describe, expect, it, vi } from 'vitest';
import { askEarly, take } from '../../app/engine/early';

afterEach(() => { vi.unstubAllGlobals(); });

describe('fichiers demandés d’avance', () => {
  it('ne télécharge pas deux fois ce qui est déjà en route', async () => {
    const fetch = vi.fn(async (url: string) => new Response(url));
    vi.stubGlobal('fetch', fetch);
    askEarly(['/arbre']);
    expect(await (await take('/arbre')).text()).toBe('/arbre');
    expect(fetch).toHaveBeenCalledTimes(1);
    // Une réponse ne se lit qu'une fois : revenir à cet arbre plus tard le redemande.
    expect(await (await take('/arbre')).text()).toBe('/arbre');
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('dit l’échec à qui prend le fichier', async () => {
    vi.stubGlobal('fetch', async () => new Response('', { status: 404 }));
    askEarly(['/absent']);
    await expect(take('/absent')).rejects.toThrow('/absent : 404');
  });
});
