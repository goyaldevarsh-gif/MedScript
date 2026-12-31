/** "Invite a doctor": each doctor's link carries a short code made from their own sign-in email. The code is not secret and says nothing about the person.
    A new doctor who opens the link has the code remembered; it is sent with their anonymous counts, so the owner can see who brought whom and gives a month by hand. */
export const APP_URL = 'https://app.medscript.co.in/';
const KEY = 'ms-ref';
export function refCode(email: string): string {
  let h = 2166136261; const s = email.trim().toLowerCase();
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(36).toUpperCase().padStart(6, '0').slice(0, 7);
}
export const inviteLink = (email: string) => `${APP_URL}#/?ref=${refCode(email)}`;
export const inviteMessage = (link: string) => `I use MedScript for prescriptions, bills and follow-ups in my orthopaedic practice. It is quick and keeps all data with me. You get a free trial from my link:\n${link}`;
/** call once at start: remember a ?ref= code from the opening link (first one wins) */
export function captureRef(): void {
  try {
    const m = /[?&]ref=([A-Za-z0-9]{4,10})/.exec(window.location.href); if (!m) return;
    if (!localStorage.getItem(KEY)) localStorage.setItem(KEY, m[1].toUpperCase());
  } catch { /* ignore */ }
}
export const storedRef = (): string => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
