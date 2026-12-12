/** Sends a message from inside the app to the support inbox, so the doctor never has to open their own mail.
    The access key only lets people send messages to the support inbox; it cannot read anything. */
const KEY = '9d94ea4f-69ab-4527-a81f-e375a3d4a22c';
export async function sendSupport(p: { kind: string; message: string; reply: string; diag: string }): Promise<void> {
  const ac = new AbortController(); const timer = setTimeout(() => ac.abort(), 20000);
  try {
    const r = await fetch('https://api.web3forms.com/submit', {
      signal: ac.signal, method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        access_key: KEY, subject: `MedScript ${p.kind.toLowerCase()}`, from_name: 'MedScript app',
        ...(p.reply.includes('@') ? { email: p.reply.trim() } : {}),
        message: `${p.message}\n\nReply to: ${p.reply}\n\n--\n${p.diag}`, botcheck: '',
      }),
    });
    const j = (await r.json().catch(() => ({}))) as { success?: boolean };
    if (!r.ok || j.success !== true) throw new Error('send failed');
  } finally { clearTimeout(timer); }
}
