import { db, getSettings, updateSettings } from './db';
import { startSync } from './sync';
import { ovGoogle, ovMsg, ovSignIn, ovSignUp } from './ovcloud';
import { cqGoogle, cqMsg, cqRegister, cqSignIn, cqWho } from './clinicq';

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
  await finishAccount();
}

/** point this clinic's booking link at the signed-in appointments clinic */
async function finishAccount() {
  const who = await cqWho();
  if (who && who.clinicId.startsWith('c-')) { // self-service clinic: point this clinic's booking link at it
    const s = await getSettings(); const id = s.defaultClinicId || s.clinics[0]?.id;
    if (id) { const ids = ((await db.settings.get('bookids'))?.value || {}) as Record<string, string>; await db.settings.put({ key: 'bookids', value: { ...ids, [id]: who.clinicId } }); }
  }
}

const gmsg = (e: unknown) => {
  const c = code(e);
  if (c.includes('popup-closed') || c.includes('cancelled-popup')) return 'Google sign-in was closed. Tap the button to try again.';
  if (c.includes('operation-not-allowed')) return 'Google sign-in is not turned on yet. Use your email and password.';
  if (c.includes('unauthorized-domain')) return 'Google sign-in is not allowed on this web address yet.';
  if (c.includes('popup-blocked')) return 'popup-blocked';
  if (c === 'wrong-google') return (e as Error).message;
  return 'Could not sign in with Google. Use your email and password instead.';
};
export const googleErr = (e: unknown) => gmsg(e);

/** Step 1 of Google sign-in: the sync account. Returns the email. */
export async function googleStep1(): Promise<string> {
  let em = '';
  try { em = await ovGoogle(); } catch (x) { throw Object.assign(new Error(gmsg(x)), { code: gmsg(x) === 'popup-blocked' ? 'popup-blocked' : 'msg' }); }
  await updateSettings((x) => { x.ovEmail = em; x.appointmentsOn = true; });
  startSync(em);
  return em;
}
/** Step 2: the appointments account (creates the clinic for a new doctor), same Google account. */
export async function googleStep2(email: string, clinicName: string, doctorName: string): Promise<void> {
  try { await cqGoogle(email, clinicName, doctorName); } catch (x) { throw Object.assign(new Error(gmsg(x)), { code: gmsg(x) === 'popup-blocked' ? 'popup-blocked' : 'msg' }); }
  await finishAccount();
}
