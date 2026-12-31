import { useEffect, useState } from 'react';
import { Gift, Copy, MessageCircle, Send, Sparkles, X } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Btn, Modal, useToast } from './ui';
import { getSettings } from '../lib/db';
import { inviteLink, inviteMessage } from '../lib/referral';
import { sendSupport } from '../lib/support';
import { LATEST_NEWS, WHATS_NEW } from '../data/whatsNew';

/** Settings card: personal invite link. When a doctor you invited starts, you get one free month (given by hand). */
export function InviteCard() {
  const toast = useToast(); const s = useLiveQuery(() => getSettings(), []); const [fb, setFb] = useState(false);
  const email = s?.ovEmail || ''; const link = email ? inviteLink(email) : ''; const msg = link ? inviteMessage(link) : '';
  return (
    <div className="rounded-xl bg-slate-50 p-4">
      <div className="flex items-center gap-2 font-bold"><Gift size={18} className="text-brand" /> Invite a doctor, get a month free</div>
      <p className="mt-1 text-sm text-slate-600">Share your link with a colleague. When they start using MedScript, you get one free month. Your link carries a short code, nothing about you or your patients.</p>
      {link ? (
        <>
          <div className="mt-2 break-all rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">{link}</div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Btn size="sm" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank')}><MessageCircle size={15} /> Send on WhatsApp</Btn>
            <Btn size="sm" variant="secondary" onClick={async () => { try { await navigator.clipboard.writeText(msg); toast('Invite message copied'); } catch { toast('Could not copy. Select the link and copy it'); } }}><Copy size={15} /> Copy</Btn>
          </div>
        </>
      ) : <p className="mt-2 text-sm font-semibold text-slate-500">Sign in to your MedScript account (Settings → Account) to get your link.</p>}
      <div className="mt-3 border-t border-slate-200 pt-3">
        <div className="font-bold">Feedback</div>
        <p className="mt-1 text-sm text-slate-600">Something missing or confusing? Tell us in a line. It reaches us directly.</p>
        <Btn size="sm" variant="secondary" className="mt-2" onClick={() => setFb(true)}><Send size={15} /> Send feedback</Btn>
      </div>
      {fb && <FeedbackModal onClose={() => setFb(false)} />}
    </div>
  );
}

export function FeedbackModal({ onClose }: { onClose: () => void }) {
  const s = useLiveQuery(() => getSettings(), []); const [text, setText] = useState(''); const [reply, setReply] = useState('');
  const [st, setSt] = useState<'' | 'busy' | 'ok' | 'fail' | 'need'>('');
  const who = (reply.trim() || s?.ovEmail || '').trim();
  const send = async () => {
    if (!text.trim()) return setSt('need'); if (!who) return setSt('fail'); setSt('busy');
    try { await sendSupport({ kind: 'Feedback', message: text.trim(), reply: who, diag: `MedScript ${typeof __BUILD__ === 'string' ? __BUILD__ : ''}\n${navigator.userAgent}` }); setSt('ok'); setText(''); } catch { setSt('fail'); }
  };
  return (
    <Modal title="Send feedback" onClose={onClose}>
      <div className="space-y-2">
        <textarea className="field min-h-28" autoFocus placeholder="What would make MedScript better for you? Do not write patient names." value={text} onChange={(e) => { setText(e.target.value); setSt(''); }} aria-label="Your feedback" />
        {!s?.ovEmail && <input className="field" placeholder="Your email or phone, so we can reply" value={reply} onChange={(e) => { setReply(e.target.value); setSt(''); }} />}
        {st === 'need' && <div className="text-xs font-bold text-red-600">Write your feedback first.</div>}
        {st === 'fail' && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm font-bold text-red-700">{who ? 'Could not send. Check your internet and try again.' : 'Add your email or phone above, then try again.'}</div>}
        {st === 'ok' && <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-800">Thank you. We read every message.</div>}
        <div className="flex justify-end gap-2"><Btn variant="secondary" onClick={onClose}>Close</Btn><Btn onClick={send} disabled={st === 'busy'}>{st === 'busy' ? 'Sending…' : 'Send'}</Btn></div>
      </div>
    </Modal>
  );
}

const KEY = 'ms-news-teaser';
/** Small card on the dashboard: the newest update in one line, with a way to open the full list. Hides once dismissed or the list was opened. */
export function NewsTeaser() {
  const [, tick] = useState(0);
  useEffect(() => { const f = () => tick((x) => x + 1); window.addEventListener('ms-whatsnew-seen', f); return () => window.removeEventListener('ms-whatsnew-seen', f); }, []);
  const dismissed = (() => { try { return localStorage.getItem(KEY) === LATEST_NEWS; } catch { return true; } })();
  const seen = (() => { try { return localStorage.getItem('ms-whatsnew-seen') === LATEST_NEWS; } catch { return true; } })();
  if (dismissed || seen) return null;
  const n = WHATS_NEW[0];
  return (
    <div className="flex items-start gap-3 rounded-xl border border-brand/30 bg-brand-50 p-3">
      <Sparkles size={20} className="mt-0.5 shrink-0 text-brand" />
      <div className="min-w-0 flex-1"><div className="text-sm font-extrabold text-navy">New: {n.title}</div><div className="mt-0.5 text-xs font-medium text-slate-600">{n.items[0]}</div>
        <button className="mt-1 text-xs font-bold text-brand underline" onClick={() => window.dispatchEvent(new Event('ms-whatsnew-open'))}>See what's new</button></div>
      <button aria-label="Dismiss" onClick={() => { try { localStorage.setItem(KEY, LATEST_NEWS); } catch { /* ignore */ } tick((x) => x + 1); }} className="rounded-full p-1 text-slate-500 hover:bg-white"><X size={16} /></button>
    </div>
  );
}
