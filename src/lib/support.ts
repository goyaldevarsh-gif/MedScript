/** Sends a message from inside the app to the support inbox, so the doctor never has to open their own mail. */
export const SUPPORT_ENDPOINT = 'https://formsubmit.co/ajax/support@medscript.co.in';
export async function sendSupport(p: { kind: string; message: string; reply: string; diag: string }): Promise<void> {
  const r = await fetch(SUPPORT_ENDPOINT, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ _subject: `MedScript ${p.kind.toLowerCase()}`, _template: 'table', _captcha: 'false', name: p.kind, email: p.reply.includes('@') ? p.reply : 'noreply@medscript.co.in', reply_contact: p.reply, message: p.message, details: p.diag, _honey: '' }),
  });
  const j = await r.json().catch(() => ({} as { success?: string | boolean }));
  if (!r.ok || (j.success !== true && j.success !== 'true')) throw new Error('send failed');
}
