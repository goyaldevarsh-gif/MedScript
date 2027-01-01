import { deskMsg, deskSubmitFull, type DirRow } from './desk';
import { toDeskIn, type CqAppt } from './clinicqLogic';

/* ClinicQ (patient booking app). The reception desk can read the clinic's bookings once the receptionist signs in with the clinic staff
   account of ClinicQ. It is a separate Firebase app (project clinic-q-e9460) and never touches MedScript's or OrthoVault's data.
   Staff rules in ClinicQ limit this account to ONE clinic. Sign-in is remembered by the browser. */
const CFG = {
  apiKey: 'AIzaSyDfG_ptDbvdDVuDso31bP4iof2-uENk6tg', authDomain: 'clinic-q-e9460.firebaseapp.com', projectId: 'clinic-q-e9460',
  storageBucket: 'clinic-q-e9460.firebasestorage.app', messagingSenderId: '141296157618', appId: '1:141296157618:web:7cc95546f3fa5c56c39aab',
};
type Boot = { auth: import('firebase/auth').Auth; fs: import('firebase/firestore').Firestore; A: typeof import('firebase/auth'); F: typeof import('firebase/firestore') };
let boot: Promise<Boot> | null = null;
function load() {
  if (!boot) boot = (async () => {
    const [{ initializeApp, getApps, getApp }, A, F] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')]);
    const app = getApps().some((a) => a.name === 'clinicq') ? getApp('clinicq') : initializeApp(CFG, 'clinicq');
    let fs: import('firebase/firestore').Firestore;
    try { fs = F.initializeFirestore(app, { experimentalAutoDetectLongPolling: true }); } catch { fs = F.getFirestore(app); }
    return { auth: A.getAuth(app), fs, A, F };
  })();
  return boot;
}
export const cqMsg = (e: unknown) => {
  const c = (e as { code?: string })?.code || '';
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found') || c.includes('invalid-email')) return 'Email or password is wrong.';
  if (c === 'not-staff') return 'This account is not a ClinicQ staff account.';
  if (c.includes('permission-denied')) return 'ClinicQ refused access (check the staff account).';
  if (c.includes('weak-password')) return 'Password must be at least 6 characters.';
  if (c.includes('email-already-in-use')) return 'This email already has an account with a different password.';
  if (c === 'cq-full') return 'That slot is full. Pick another time.';
  if (c === 'cq-duplicate') return 'This patient already has an appointment that day.';
  if (c.includes('timeout')) return 'Timed out. Check internet.';
  if (c.includes('unavailable') || c.includes('network')) return 'No internet.';
  return 'ClinicQ: ' + ((e as Error)?.message || 'unknown error');
};
async function clinicOf(b: Boot, uid: string): Promise<string> {
  const s = await b.F.getDoc(b.F.doc(b.fs, 'staff', uid));
  const id = s.exists() ? String(s.data().clinicId || '') : '';
  if (!id) { await b.A.signOut(b.auth); throw Object.assign(new Error('not staff'), { code: 'not-staff' }); }
  return id;
}
/** signed-in ClinicQ clinic (or null) */
export async function cqWho(): Promise<{ clinicId: string; clinicName: string; doctorName: string } | null> {
  const b = await load(); await b.auth.authStateReady();
  if (!b.auth.currentUser) return null;
  const clinicId = await clinicOf(b, b.auth.currentUser.uid);
  const c = await b.F.getDoc(b.F.doc(b.fs, 'clinics', clinicId));
  const d = c.data() as { name?: string; doctors?: { name?: string }[] } | undefined;
  return { clinicId, clinicName: d?.name || '', doctorName: d?.doctors?.[0]?.name || '' };
}
export async function cqSignIn(email: string, password: string) { const b = await load(); const c = await b.A.signInWithEmailAndPassword(b.auth, email.trim(), password); await clinicOf(b, c.user.uid); }
/** One step for a new doctor: create the appointments login and a blank clinic of their own (Mon-Sat 10:00-13:00, 15-min slots).
    If the login already exists it is signed in; if it has no clinic yet, one is created. Existing clinics are never touched. */
export async function cqRegister(email: string, password: string, clinicName: string, doctorName: string) {
  const b = await load();
  let uid = '';
  try { uid = (await b.A.createUserWithEmailAndPassword(b.auth, email.trim(), password)).user.uid; }
  catch (e) {
    if (!((e as { code?: string })?.code || '').includes('email-already-in-use')) throw e;
    uid = (await b.A.signInWithEmailAndPassword(b.auth, email.trim(), password)).user.uid;
  }
  await ensureClinic(b, uid, clinicName, doctorName);
}

async function ensureClinic(b: Boot, uid: string, clinicName: string, doctorName: string) {
  if ((await b.F.getDoc(b.F.doc(b.fs, 'staff', uid))).exists()) return;
  const id = 'c-' + uid;
  const days: Record<number, { start: string; end: string }[]> = {};
  for (let d = 1; d <= 6; d++) days[d] = [{ start: '10:00', end: '13:00' }];
  const batch = b.F.writeBatch(b.fs);
  batch.set(b.F.doc(b.fs, 'clinics', id), {
    id, name: clinicName.trim() || 'My Clinic', area: '', city: '', ownerUid: uid, openRequests: true, caps: { d1: 2 },
    doctors: [{ id: 'd1', name: doctorName.trim() || 'Doctor', qualification: '', speciality: '', schedule: { days, slotMinutes: 15, perSlot: 2, dressing: false } }],
  });
  batch.set(b.F.doc(b.fs, 'staff', uid), { clinicId: id });
  await batch.commit();
}



/** Google sign-in for the appointments account; the Google account must be the same one used for the sync account. */
export async function cqGoogle(email: string, clinicName: string, doctorName: string) {
  const b = await load();
  const p = new b.A.GoogleAuthProvider(); p.setCustomParameters({ login_hint: email });
  const r = await b.A.signInWithPopup(b.auth, p);
  if ((r.user.email || '').toLowerCase() !== email.toLowerCase()) { await b.A.signOut(b.auth); throw Object.assign(new Error('Please choose the same Google account both times.'), { code: 'wrong-google' }); }
  await ensureClinic(b, r.user.uid, clinicName, doctorName);
  await clinicOf(b, r.user.uid);
}

/* ---- appointment requests from patients without OTP (clinic opt-in) ---- */
export interface CqRequest { id: string; name: string; age: string; phone: string; when: string; reason: string; createdAt: number; status: string; doctorId?: string; date?: string; time?: string }
export interface CqSettings { openRequests: boolean; whatsapp: string }
export async function cqClinicSettings(clinicId: string): Promise<CqSettings> {
  const { fs, F } = await load(); const d = (await F.getDoc(F.doc(fs, 'clinics', clinicId))).data() as { openRequests?: boolean; whatsapp?: string } | undefined;
  return { openRequests: d?.openRequests !== false, whatsapp: d?.whatsapp || '' };
}
export async function cqClinicSetting(clinicId: string, patch: Partial<CqSettings>) { const { fs, F } = await load(); await F.updateDoc(F.doc(fs, 'clinics', clinicId), patch); }
export async function cqRequestsWatch(clinicId: string, cb: (r: CqRequest[]) => void, onErr: (e: unknown) => void): Promise<() => void> {
  const { fs, F } = await load();
  return F.onSnapshot(F.query(F.collection(fs, 'clinics', clinicId, 'requests'), F.where('status', '==', 'new')),
    (s) => cb(s.docs.map((d) => d.data() as CqRequest).sort((a, b) => b.createdAt - a.createdAt)), onErr);
}
export async function cqRequestDone(clinicId: string, id: string, status: 'done' | 'dismissed') { const { fs, F } = await load(); await F.updateDoc(F.doc(fs, 'clinics', clinicId, 'requests', id), { status }); }

/* ---- clinic details and timings, edited from inside MedScript ---- */
export interface CqClinicFull { name: string; area: string; city: string; doctors: { id: string; name: string; qualification?: string; speciality?: string; schedule: { days: Record<number, { start: string; end: string }[]>; slotMinutes: number; perSlot: number; dressing: boolean } }[] }
export async function cqClinicFull(clinicId: string): Promise<CqClinicFull | null> {
  const { fs, F } = await load(); const s = await F.getDoc(F.doc(fs, 'clinics', clinicId)); if (!s.exists()) return null;
  const d = s.data() as Partial<CqClinicFull>; return { name: d.name || '', area: d.area || '', city: d.city || '', doctors: d.doctors || [] };
}
/** only these fields change; patients' bookings and everything else in the clinic stay as they are */
export async function cqClinicUpdate(clinicId: string, c: CqClinicFull) {
  const { fs, F } = await load();
  const caps = Object.fromEntries(c.doctors.map((d) => [d.id, d.schedule.perSlot]));
  await F.updateDoc(F.doc(fs, 'clinics', clinicId), { name: c.name, area: c.area, city: c.city, doctors: c.doctors, caps });
}

/* ---- licence (trial, paid, free). Rules: a doctor reads only licenses/{own email}; only admins write. ---- */
export interface Licence { email: string; plan: string; until: number }
export async function cqAuthInfo(): Promise<{ uid: string; email: string; created: number } | null> {
  const b = await load(); await b.auth.authStateReady();
  const u = b.auth.currentUser; if (!u) return null;
  return { uid: u.uid, email: (u.email || '').toLowerCase(), created: Date.parse(u.metadata.creationTime || '') || 0 };
}
export async function cqLicenceRead(email: string): Promise<Licence | null> {
  const b = await load(); const d = await b.F.getDoc(b.F.doc(b.fs, 'licenses', email.toLowerCase()));
  return d.exists() ? (d.data() as Licence) : null;
}
export async function cqIsAdmin(uid: string): Promise<boolean> {
  const b = await load();
  try { if ((await b.F.getDoc(b.F.doc(b.fs, 'admins', uid))).exists()) return true; } catch { /* fall through */ }
  try { await b.F.getDocs(b.F.query(b.F.collection(b.fs, 'licenses'), b.F.limit(1))); return true; } catch { return false; }
}
/** why the admin check failed, in plain words (shown only on the private admin page) */
export async function cqAdminWhy(): Promise<string> {
  const b = await load(); await b.auth.authStateReady(); const u = b.auth.currentUser;
  if (!u) return 'The app is not signed in to the appointments login. Sign out in Settings and sign in again.';
  try { const d = await b.F.getDoc(b.F.doc(b.fs, 'admins', u.uid)); return d.exists() ? 'Admin found.' : 'Signed in as ' + u.email + ' (UID ' + u.uid + '). No admins document has this UID.'; }
  catch (e) { return 'Signed in as ' + u.email + ' (UID ' + u.uid + '). Firebase refused the read: ' + ((e as { code?: string }).code || 'unknown') + '. The newest rules are probably not published in this project.'; }
}
export async function cqLicenceList(): Promise<Licence[]> {
  const b = await load(); const s = await b.F.getDocs(b.F.collection(b.fs, 'licenses'));
  return s.docs.map((d) => d.data() as Licence).sort((x, y) => y.until - x.until);
}
export async function cqLicenceSave(email: string, plan: string, until: number) {
  const b = await load(); const e = email.trim().toLowerCase();
  await b.F.setDoc(b.F.doc(b.fs, 'licenses', e), { email: e, plan, until, source: 'admin', updatedAt: Date.now() });
}
export async function cqLicenceRemove(email: string) { const b = await load(); await b.F.deleteDoc(b.F.doc(b.fs, 'licenses', email.trim().toLowerCase())); }
export async function cqSignOut() { const b = await load(); await b.A.signOut(b.auth); }

/** live bookings of one day (a single equality filter: no index needed) */
export async function cqWatch(clinicId: string, date: string, cb: (a: CqAppt[]) => void, onErr: (e: unknown) => void): Promise<() => void> {
  const { fs, F } = await load();
  return F.onSnapshot(F.query(F.collection(fs, 'clinics', clinicId, 'appts'), F.where('date', '==', date)),
    (s) => cb(s.docs.map((d) => d.data() as CqAppt).sort((x, y) => x.time.localeCompare(y.time) || x.token - y.token)), onErr);
}
async function patch(a: CqAppt, p: Record<string, unknown>) { const { fs, F } = await load(); await F.updateDoc(F.doc(fs, 'clinics', a.clinicId, 'appts', a.id), p); }

/** patient is at the clinic: mark Arrived in ClinicQ, add to the waiting list (the same list the doctor works from), remember which entry it is */
export async function cqArrive(a: CqAppt, deskId: string, dir: DirRow[] | null) {
  if (!a.arrivedAt) await patch(a, { arrivedAt: Date.now() });
  await cqSendToDesk(a, deskId, dir);
}
export async function cqSendToDesk(a: CqAppt, deskId: string, dir: DirRow[] | null) {
  if (a.deskDocId) return;
  try {
    const r = await deskSubmitFull(deskId, toDeskIn(a, dir));
    await patch(a, { deskDocId: r.docId, deskToken: r.n, deskErr: null });
  } catch (e) { await patch(a, { deskErr: deskMsg(e) }).catch(() => {}); throw e; }
}
/** doctor's status on the desk entry → the booking (so the patient's phone shows it) */
export const cqSetStatus = (a: CqAppt, status: 'waiting' | 'seen') => patch(a, { status });

/** reception cancels a booking that has not arrived: frees the slot and the person's place, never reuses the token */
export async function cqCancel(a: CqAppt) {
  const { fs, F } = await load();
  const dayRef = F.doc(fs, 'clinics', a.clinicId, 'days', `${a.doctorId}_${a.date}`);
  await F.runTransaction(fs, async (tx) => {
    const snap = a.walkIn ? null : await tx.get(dayRef);
    tx.update(F.doc(fs, 'clinics', a.clinicId, 'appts', a.id), { status: 'cancelled', cancelledBy: 'clinic' });
    if (snap?.exists()) { const d = snap.data() as { last: number; slots: Record<string, number> }; tx.set(dayRef, { last: d.last, slots: { ...d.slots, [a.time]: Math.max(0, (d.slots[a.time] ?? 0) - 1) } }); }
    if (!a.walkIn && a.phone && a.memberId) tx.delete(F.doc(dayRef, 'people', `${a.phone}_${a.memberId}`));
  });
}
/** public "who is checked in" list, so patients see how many are ahead */
export async function cqPublishLive(clinicId: string, rows: Record<string, { t: number; time: string }[]>) {
  const { fs, F } = await load();
  await Promise.all(Object.entries(rows).map(([k, arrived]) => F.setDoc(F.doc(fs, 'clinics', clinicId, 'live', k), { arrived })));
}

/** doctor sends one finished prescription to the patient's ClinicQ Records (the patient sees it only if the clinic has switched sharing on, and only after logging in with this phone) */
export async function cqSendRecord(rec: import('./clinicqLogic').CqRecord) {
  const { fs, F } = await load();
  await F.setDoc(F.doc(fs, 'clinics', rec.clinicId, 'records', rec.id), rec);
}

/** Optional, per device: every newly authorised prescription goes to the patient's Records with no extra tap. Silent and best-effort (does nothing unless ClinicQ is connected on this device). */
const AUTO = 'ms-cq-auto';
export const cqAuto = () => { try { return localStorage.getItem(AUTO) === '1'; } catch { return false; } };
export const setCqAuto = (on: boolean) => { try { on ? localStorage.setItem(AUTO, '1') : localStorage.removeItem(AUTO); } catch { /* ignore */ } };
export async function cqAutoSend(rx: import('./types').Prescription) {
  if (!cqAuto()) return;
  try {
    const { recordFromRx } = await import('./clinicqLogic'); const w = await cqWho(); if (!w) return;
    const rec = recordFromRx(rx, w.clinicId); if (rec) await cqSendRecord(rec);
  } catch { /* the manual button is still there */ }
}

/* ---- Appointments page (staff of ONE clinic; same rules as ClinicQ's own staff screen) ---- */
import type { CqClinic, Day } from './cqAppts';
const clean = <T extends object>(o: T): T => JSON.parse(JSON.stringify(o));
const memberKey = (n: string) => 'x' + n.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
/** clinic name, doctors and their slot timings (public document) */
export async function cqClinic(clinicId: string): Promise<CqClinic | null> {
  const { fs, F } = await load(); const s = await F.getDoc(F.doc(fs, 'clinics', clinicId));
  if (!s.exists()) return null; const d = s.data() as { name?: string; doctors?: CqClinic['doctors'] };
  return { id: clinicId, name: d.name || '', doctors: d.doctors || [] };
}
/** public counter of one day: how many are booked in each slot */
export async function cqDay(clinicId: string, doctorId: string, date: string): Promise<Day | null> {
  const { fs, F } = await load(); const s = await F.getDoc(F.doc(fs, 'clinics', clinicId, 'days', `${doctorId}_${date}`));
  return s.exists() ? (s.data() as Day) : null;
}
/** live bookings between two dates (one field, so no index is needed) */
export async function cqWatchRange(clinicId: string, from: string, to: string, cb: (a: CqAppt[]) => void, onErr: (e: unknown) => void): Promise<() => void> {
  const { fs, F } = await load();
  return F.onSnapshot(F.query(F.collection(fs, 'clinics', clinicId, 'appts'), F.where('date', '>=', from), F.where('date', '<=', to)),
    (s) => cb(s.docs.map((d) => d.data() as CqAppt).sort((x, y) => x.date.localeCompare(y.date) || x.time.localeCompare(y.time) || x.token - y.token)), onErr);
}
export interface StaffBook { doctorId: string; date: string; time: string; type: string; name: string; age: string; phone: string; reason?: string }
/** Staff books (or moves) a patient. One transaction: takes the slot, hands out the next token, and, when moving, frees the old place and marks the old booking rescheduled. */
export async function cqStaffBook(clinicId: string, cap: number, inp: StaffBook, old?: CqAppt): Promise<CqAppt> {
  const { fs, F } = await load();
  const id = globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36);
  const mk = memberKey(inp.name); const col = (...p: string[]) => F.doc(fs, 'clinics', clinicId, ...(p as [string, ...string[]]));
  const dayRef = col('days', `${inp.doctorId}_${inp.date}`); const peopleRef = F.doc(dayRef, 'people', `${inp.phone}_${mk}`); const apptRef = col('appts', id);
  const oldDayRef = old ? col('days', `${old.doctorId}_${old.date}`) : null; const sameDay = !!oldDayRef && oldDayRef.path === dayRef.path;
  const oldPid = old?.memberId ? `${old.phone}_${old.memberId}` : '';
  return F.runTransaction(fs, async (tx) => {
    const daySnap = await tx.get(dayRef); const pSnap = await tx.get(peopleRef); const oldSnap = oldDayRef && !sameDay ? await tx.get(oldDayRef) : null;
    const day: Day = daySnap.exists() ? (daySnap.data() as Day) : { last: 0, slots: {} }; const slots = { ...day.slots };
    if (old && !old.walkIn) {
      if (sameDay) slots[old.time] = Math.max(0, (slots[old.time] ?? 0) - 1);
      else if (oldSnap?.exists() && oldDayRef) { const od = oldSnap.data() as Day; tx.set(oldDayRef, { last: od.last, slots: { ...od.slots, [old.time]: Math.max(0, (od.slots[old.time] ?? 0) - 1) } }); }
    }
    if (pSnap.exists() && pSnap.data().apptId !== old?.id) throw Object.assign(new Error('dup'), { code: 'cq-duplicate' });
    if ((slots[inp.time] ?? 0) >= cap) throw Object.assign(new Error('full'), { code: 'cq-full' });
    const token = day.last + 1; slots[inp.time] = (slots[inp.time] ?? 0) + 1;
    const appt = clean({ ...inp, clinicId, memberId: mk, id, token, status: 'waiting', createdAt: Date.now() }) as unknown as CqAppt;
    tx.set(dayRef, { last: token, slots }); tx.set(peopleRef, { apptId: id }); tx.set(apptRef, appt);
    if (old) { tx.update(col('appts', old.id), { status: 'cancelled', cancelledBy: 'rescheduled' }); if (oldPid && oldPid !== `${inp.phone}_${mk}`) tx.delete(F.doc(oldDayRef!, 'people', oldPid)); }
    return appt;
  });
}

/** the patient is at the clinic (no reception desk needed): mark Arrived */
export const cqMarkArrived = (a: CqAppt) => patch(a, { arrivedAt: Date.now() });

/* Anonymous usage counts, one document per signed-in doctor (usage/{uid}). Only the owner can read them all. */
export async function cqUsagePut(uid: string, u: object) { const b = await load(); await b.F.setDoc(b.F.doc(b.fs, 'usage', uid), u); }
export async function cqUsageList(): Promise<import('./usage').Usage[]> {
  const b = await load(); const s = await b.F.getDocs(b.F.collection(b.fs, 'usage'));
  return s.docs.map((d) => d.data() as import('./usage').Usage).sort((x, y) => y.lastSeen - x.lastSeen);
}

/* ---- "Prescription link": a finished prescription as a page the patient opens from WhatsApp (public by a long random id, expires, no phone number) ---- */
export async function cqRxLinkCreate(token: string, doc: Record<string, unknown>): Promise<boolean> {
  const { auth, fs, F } = await load(); await auth.authStateReady();
  if (!auth.currentUser) return false;
  await F.setDoc(F.doc(fs, 'rxlinks', token), { ...clean(doc), by: auth.currentUser.uid });
  return true;
}
export async function cqRxLinkDelete(token: string) { const { fs, F } = await load(); await F.deleteDoc(F.doc(fs, 'rxlinks', token)); }
