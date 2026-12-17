import { describe, it, expect } from 'vitest';
import { compareVisit, seriesOf } from '../src/lib/progress';
const R = (id: string, t: number, assess: any, status = 'final') => ({ id, status, createdAt: t, authorizedAt: t, assess } as any);
describe('visit progress', () => {
  const old = R('a', 1000, { vas: 7, score: { name: 'Lysholm', value: '50' } });
  it('compares only when both visits have the same measure', () => {
    const c = compareVisit({ vas: 4, score: { name: 'lysholm', value: '70' } }, [old], 2000);
    expect(c).toHaveLength(2); expect(c[0]).toMatchObject({ from: 7, to: 4, trend: 'better' }); expect(c[1]).toMatchObject({ diff: 20, trend: 'better' });
    expect(compareVisit({ vas: 4 }, [R('b', 1000, { score: { name: 'KOOS', value: '60' } })], 2000)).toHaveLength(0);
    expect(compareVisit({ score: { name: 'KOOS', value: '60' } }, [old], 2000)).toHaveLength(0);
  });
  it('DASH lower is better; drafts and later visits ignored', () => {
    expect(compareVisit({ score: { name: 'DASH', value: '30' } }, [R('c', 1000, { score: { name: 'DASH', value: '50' } })], 2000)[0].trend).toBe('better');
    expect(compareVisit({ vas: 5 }, [R('d', 1000, { vas: 2 }, 'draft'), R('e', 3000, { vas: 2 })], 2000)).toHaveLength(0);
  });
  it('series needs two readings', () => {
    expect(seriesOf([old])).toHaveLength(0);
    expect(seriesOf([old, R('f', 2000, { vas: 5 })])[0].values).toEqual([7, 5]);
  });
});
describe('ROM', () => {
  it('compares the same movement; higher degrees is better; shows in the text', async () => {
    const { assessText } = await import('../src/lib/assess');
    const p = R('r1', 1000, { rom: [{ move: 'Knee flexion', deg: '90' }, { move: 'Knee extension', deg: '10' }] });
    const c = compareVisit({ rom: [{ move: 'knee flexion', deg: '120' }, { move: 'Hip flexion', deg: '100' }] }, [p], 2000);
    expect(c).toHaveLength(1); expect(c[0]).toMatchObject({ from: 90, to: 120, trend: 'better', unit: '°' });
    expect(assessText({ rom: [{ move: 'Knee flexion', deg: '120' }, { move: '', deg: '5' }] }, 0)).toBe('ROM Knee flexion 120°');
  });
});
