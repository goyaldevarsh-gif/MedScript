import { db, getSettings, updateSettings } from './db';
import { startSync } from './sync';
import { ovMsg, ovSignIn, ovSignUp } from './ovcloud';
import { cqMsg, cqRegister, cqSignIn, cqWho } from './clinicq';

const code = (e: unknown) => (e as { code?: string })?.code || '';
const isNoAccount = (e: unknown) => /user-not-found|invalid-credential/.test(code(e));

/** ONE login for everything: the sync account and the appointments account use the same email + password.
    New email → both are created (plus a blank clinic). Existing email → both sign in. */
export async function accountContinue(email: string, pw: string, clinicName: string, doctorName: string): Promise<void> {
  let e = '';
  try { e = await ovSignIn(email, pw); }
  catch (x) {
    if (!isNoAccount(x)) throw Object.assign(new Error(ovMsg(x)), { code: 'msg' });
    try { e = await ovSignUp(email, pw); }
    catch (y) { throw Object.assign(new Error(/email-already-in-use/.test(code(y)) ? 'Email or password is wrong.' : ovMsg(y)), { code: 'msg' }); }
  }
  await updateSettings((x) => { x.ovEmail = e; x.appointmentsOn = true; });
  startSync(e);
  try { await cqSignIn(email, pw); }
  catch (x) {
    if (!(isNoAccount(x) || code(x) === 'not-staff')) throw Object.assign(new Error(cqMsg(x)), { code: 'msg' });
    try { await cqRegister(email, pw, clinicName, doctorName); }
    catch (y) { throw Object.assign(new Error(cqMsg(y)), { code: 'msg' }); }
  }
  const who = await cqWho();
  if (who && who.clinicId.startsWith('c-')) { // self-service clinic: point this clinic's booking link at it
    const s = await getSettings(); const id = s.defaultClinicId || s.clinics[0]?.id;
    if (id) { const ids = ((await db.settings.get('bookids'))?.value || {}) as Record<string, string>; await db.settings.put({ key: 'bookids', value: { ...ids, [id]: who.clinicId } }); }
  }
}
