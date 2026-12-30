import { beforeAll, describe, expect, it } from 'vitest';
import { combGrain } from '../../app/engine/bark';
import { LOOKS } from '../../app/engine/looks';
import { atOnce } from '../../app/engine/pace';
import type { TreeModel } from '../../app/engine/views/tree';
import { loadTree } from './orchard';

interface Ways { getX(i: number): number; getY(i: number): number; getZ(i: number): number }

/** Part des arêtes du tronc dont les deux bouts n'ont pas le même sens de fibre, à plus de 30° près. Un demi-tour ne compte pas. */
function breaks({ wood, scale }: TreeModel, way: Ways): number {
  const at = wood.getAttribute('position');
  const corners = wood.getIndex()!.array;
  let [all, broken] = [0, 0];
  for (let i = 0; i < corners.length; i += 1) {
    const [a, b] = [corners[i]!, corners[i % 3 === 2 ? i - 2 : i + 1]!];
    if (at.getY(a) * scale > 6.5 || Math.hypot(at.getX(a), at.getZ(a)) * scale > 4) continue;
    const dot = way.getX(a) * way.getX(b) + way.getY(a) * way.getY(b) + way.getZ(a) * way.getZ(b);
    const long = Math.hypot(way.getX(a), way.getY(a), way.getZ(a)) * Math.hypot(way.getX(b), way.getY(b), way.getZ(b));
    all += 1;
    if (Math.abs(dot) < Math.cos(Math.PI / 6) * long) broken += 1;
  }
  return broken / all;
}

describe.each(LOOKS.map(({ tree, label }) => ({ tree, label })))('fibres du bois, $label', ({ tree }) => {
  let model: TreeModel;
  beforeAll(async () => { model = await loadTree(tree); });

  it('ne changent pas de sens d’un coup là où une racine rejoint le tronc', () => {
    const before = breaks(model, model.wood.getAttribute('flow'));
    const after = breaks(model, atOnce(combGrain(model.wood)));
    expect(before).toBeGreaterThan(0.02);
    expect(after).toBeLessThan(0.01);
  });
});
