import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { addDoctor, getSettings, removeBenchDoctor, switchDoctor, updateSettings } from '../src/lib/db';
import { makeSnapshot } from '../src/lib/snapshot';

describe('more than one doctor', () => {
  it('switching keeps each doctor\'s own profile, signature and seal apart', async () => {
    await updateSettings((s) => { s.doctor.fullName = 'Dr. Arjun Mehta'; s.doctor.regNo = 'R-1'; s.signature.dataUrl = 'sigA'; });
    await addDoctor('Dr. Neha Rao');
    let s = await getSettings();
    expect(s.doctor.fullName).toBe('Dr. Neha Rao'); expect(s.doctor.regNo).toBe(''); expect(s.signature.dataUrl).toBe('');
    expect(s.bench?.length).toBe(1); expect(s.bench![0].doctor.regNo).toBe('R-1'); expect(s.bench![0].signature.dataUrl).toBe('sigA');
    await updateSettings((x) => { x.doctor.regNo = 'R-2'; x.signature.dataUrl = 'sigB'; });
    await switchDoctor(s.bench![0].id);
    s = await getSettings();
    expect(s.doctor.fullName).toBe('Dr. Arjun Mehta'); expect(s.doctor.regNo).toBe('R-1'); expect(s.signature.dataUrl).toBe('sigA');
    expect(s.bench![0].doctor.fullName).toBe('Dr. Neha Rao'); expect(s.bench![0].doctor.regNo).toBe('R-2'); expect(s.bench![0].signature.dataUrl).toBe('sigB');
    await removeBenchDoctor(s.bench![0].id);
    expect((await getSettings()).bench?.length).toBe(0);
  });
  it('a prescription snapshot carries only the co-doctors chosen for it', async () => {
    await updateSettings((s) => { s.coDoctors = [{ id: 'c1', fullName: 'Dr. Kavya Nair', qualifications: 'MS Obs & Gynae', specialty: 'Gynaecology', regNo: '', regCouncil: '' }, { id: 'c2', fullName: 'Dr. X', qualifications: '', specialty: '', regNo: '', regCouncil: '' }]; });
    const s = await getSettings();
    expect(makeSnapshot(s, '').co).toBeUndefined();
    expect(makeSnapshot(s, '', ['c1']).co?.map((c) => c.fullName)).toEqual(['Dr. Kavya Nair']);
  });
});
