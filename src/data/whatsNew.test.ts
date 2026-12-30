import { describe, expect, it } from 'vitest';
import { WHATS_NEW } from './whatsNew';
describe("what's new", () => {
  it('is newest first with unique ids and no empty items', () => {
    const ids = WHATS_NEW.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (let i = 1; i < WHATS_NEW.length; i++) expect(WHATS_NEW[i - 1].date > WHATS_NEW[i].date).toBe(true);
    for (const n of WHATS_NEW) { expect(n.items.length).toBeGreaterThan(0); expect(n.items.every((t) => t.trim().length > 5)).toBe(true); }
  });
});
