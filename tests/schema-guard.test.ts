import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Patient data lives in the browser's IndexedDB. Changing a table's keys or removing a version
 * would risk existing data, so this guard fails until the change is made on purpose:
 * add a NEW this.version(n) block, never edit an old one, then update EXPECTED here.
 */
const EXPECTED = [
  "1:patients: 'id,pid,name,phone,updatedAt'|prescriptions: 'id,rxNo,patientId,status,updatedAt,createdAt'|medicines: 'id,generic,brand'|meta: 'id,favourite,lastUsedAt'|templates: 'id,name,favourite'|settings: 'key'|audit: 'id,ts,rxId'",
  "2:invoices: 'id,invNo,patientId,date'",
  "3:files: 'id,patientId,addedAt'",
];

describe('database schema guard', () => {
  const src = readFileSync(new URL('../src/lib/db.ts', import.meta.url), 'utf8');
  const blocks = [...src.matchAll(/this\.version\((\d+)\)\.stores\(\{([\s\S]*?)\}\);/g)];
  const got = blocks.map((m) => m[1] + ':' + m[2].split(',\n').join('|').replace(/\s+/g, ' ').replace(/,\s*$/, '').replace(/\|\s+/g, '|').trim().replace(/,$/, ''));
  it('keeps every released version unchanged', () => {
    const norm = (s: string) => s.replace(/\s+/g, '').replace(/,/g, ';').replace(/;(?=')/g, ',');
    for (const e of EXPECTED) {
      const v = e.split(':')[0];
      const g = got.find((x) => x.startsWith(v + ':'));
      expect(g, 'version ' + v + ' is missing').toBeTruthy();
      expect(norm(g!).replace(/\|/g, ''), 'version ' + v + ' was edited').toContain(norm(e.slice(v.length + 1)).replace(/\|/g, ''));
    }
  });
  it('never has a lower version than the released ones', () => {
    expect(blocks.length).toBeGreaterThanOrEqual(EXPECTED.length);
  });
});
