import { describe, expect, it } from 'vitest';
import { PACKAGES, SECS, adviceAll, packageFill, secGet, secHi, secSet, secText } from '../src/data/adviceSecs';
import { chipsFor } from '../src/components/AdviceSections';
import type { Clinical } from '../src/lib/types';

const clin = (o: Partial<Clinical> = {}): Clinical => ({ complaint: '', diagnosis: '', side: 'N/A', examination: '', investigations: '', advice: [], notes: '', ...o } as Clinical);

describe('structured advice', () => {
  it('every built-in line and package line prints in Hindi', () => {
    for (const s of SECS) for (const [en] of s.chips) expect(/[\u0900-\u097F]/.test(secHi(en)), en).toBe(true);
    for (const p of PACKAGES) for (const [k, ls] of Object.entries(p.sec)) for (const l of ls!) expect(/[\u0900-\u097F]/.test(secHi(l)), `${p.key}/${k}: ${l}`).toBe(true);
  });
  it('joins lines into one short sentence block, red flags with semicolons', () => {
    expect(secText('activity', 'Avoid stairs and uneven ground\nLight walking indoors is fine', false)).toBe('Avoid stairs and uneven ground. Light walking indoors is fine.');
    expect(secText('red', 'Sudden severe pain\nCalf pain or swelling', false)).toBe('Sudden severe pain; Calf pain or swelling');
    expect(secText('wound', 'Keep the dressing dry', true)).toBe('ड्रेसिंग सूखी रखें।');
    expect(secText('wound', '', true)).toBe('');
  });
  it('free text with no Hindi version is kept as written', () => { expect(secText('home', 'Swim twice a week', true)).toBe('Swim twice a week।'); });
  it('stores boxes in order and removes an emptied box', () => {
    let c = clin(); c = { ...c, ...secSet(c, 'wound', 'Keep the dressing dry') }; c = { ...c, ...secSet(c, 'activity', 'Avoid stairs and uneven ground') };
    expect(c.adviceSecs!.map((x) => x.k)).toEqual(['activity', 'wound']);
    c = { ...c, ...secSet(c, 'wound', '') }; expect(c.adviceSecs!.map((x) => x.k)).toEqual(['activity']);
    c = { ...c, ...secSet(c, 'red', 'Sudden severe pain') }; expect(secGet(c, 'red')).toBe('Sudden severe pain');
  });
  it('a package fills the boxes and red flags', () => {
    const f = packageFill(PACKAGES[0]); expect(f.adviceSecs!.some((x) => x.k === 'wb')).toBe(true); expect(f.redFlags).toContain('Fever above 100.4 F');
  });
  it('adviceAll flattens boxes and the general advice for history and exports', () => {
    const c = clin({ advice: ['Rest'], adviceSecs: [{ k: 'wb', t: 'Walk with a walker' }], redFlags: 'Sudden severe pain' });
    expect(adviceAll(c)).toEqual(['Weight-bearing: Walk with a walker', 'Come back at once if: Sudden severe pain', 'Rest']);
    expect(adviceAll(clin())).toEqual([]);
  });
  it('chips put the most used line first and leave out lines already in the box', () => {
    const top = chipsFor('physio', '', { 'Physiotherapy 3 times a week': 5 })[0]; expect(top.text).toBe('Physiotherapy 3 times a week');
    expect(chipsFor('physio', 'Physiotherapy 3 times a week').some((c) => c.text === 'Physiotherapy 3 times a week')).toBe(false);
    expect(chipsFor('physio', '', undefined, ['Physiotherapy as advised']).some((c) => c.text === 'Physiotherapy as advised')).toBe(false);
    expect(chipsFor('physio', '', { 'My own line': 3 })[0]).toMatchObject({ text: 'My own line', fresh: true });
  });
});
