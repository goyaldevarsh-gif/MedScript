import { db, getSettings } from './db';
import type { Patient } from './types';
import { welcomeMessage } from './share';
import { fixBase, bookLink, guessCqId } from '../pages/Booking';

/** welcome text for a patient: uses the clinic's booking link when there is one */
export async function welcomeFor(p: Patient, clinicId?: string): Promise<string> {
  const s = await getSettings();
  const c = s.clinics.find((x) => x.id === (clinicId || s.defaultClinicId)) || s.clinics[0];
  const base = fixBase((await db.settings.get('bookbase'))?.value as string);
  const ids = ((await db.settings.get('bookids'))?.value || {}) as Record<string, string>;
  const link = c ? bookLink(base, ids[c.id] || guessCqId(c)) : '';
  return welcomeMessage(p.name, p.pid || '', c?.name || '', s.doctor.fullName || '', link);
}
