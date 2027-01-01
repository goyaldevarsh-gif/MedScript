import AgeInput, { DobInput } from '../components/AgeInput';
import { ageOnDate } from '../lib/age';
import { ageYears } from '../lib/age';
import { ADVICE_CHIPS, shortAdvice, adviceChips } from '../data/advice';
import AdviceSections, { TestChips } from '../components/AdviceSections';
import { SECS, secGet } from '../data/adviceSecs';
import { saveCustomAdvice } from '../lib/masters';
import { eduUrl } from '../data/eduMap';
import { isOrtho } from '../lib/defaults';
import { markSent, ovMsg, sendRx } from '../lib/ovcloud';
import OvInbox from '../components/OvInbox';
import { matchPatient, mergeAllergy } from '../lib/desk';
import { decodeDesk, decodeOvIn, ovSaveUrl, ovSex, ovSide } from '../lib/orthovault';
import SiteCard from '../components/SiteCard';
import WoundCard from '../components/WoundCard';
import DeleteRx from '../components/DeleteRx';
import { addTests, useCustomAdvice, usePackages } from '../lib/masters';
import AssessCard from '../components/AssessCard';
import ReportsCard from '../components/ReportsCard';
import FollowUpCard from '../components/FollowUpCard';
import { medKey, shortDate, visitTs } from '../lib/followup';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Plus, Check, Eye, FilePlus2, Layers, Save, ShieldCheck, Copy, FileEdit, Lock, X, UserPlus, Loader2, ExternalLink, Receipt, Trash2, CalendarDays, ClipboardList, Stethoscope, Pill, ListChecks, ChevronDown, UserRound, FileSearch } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Clinical, Lang, Medicine, Patient, Prescription, RxItem, Side, Template } from '../lib/types';
import { blankRx, itemFromMedicine, usableReg } from '../lib/defaults';
import { db, deleteDraft, duplicateRx, peekPatientId, saveDraft, touchMedicines, updateSettings, useSettings } from '../lib/db';
import { Badge, Btn, Card, Chip, Field, Modal, Spinner, useToast, ModalFooter, PageLoading } from '../components/ui';
import { MedicineSearch } from '../components/MedicineLibrary';
import MedSets from '../components/MedSets';
import ItemEditor from '../components/ItemEditor';
import TemplatePicker from '../components/TemplatePicker';
import ExamPicker from '../components/ExamPicker';
import TestPicker from '../components/TestPicker';
import CondChips from '../components/CondChips';
import { dropWomenStatus } from '../lib/conditions';
import ProcedureNotes from '../components/ProcedureNote';
import { splitTests, testKey } from '../data/tests';
import PreviewModal from '../components/PreviewModal';
import LivePreview from '../components/LivePreview';
import ReviewModal from '../components/ReviewModal';
import { checkRx, disclaimer, fuDaysFor, isHidden, warnKey, type Warning } from '../lib/safety';
import WarnBanner from '../components/WarnBanner';
import { STARTERS, TOP10 } from '../data/templates';
import { DIAGNOSES } from '../data/diagnoses';
import ClassifyTool from '../components/ClassifyTool';
import { DEFAULT_SHORTCUTS, expandShortcut, type ShortcutScope } from '../data/shortcuts';
const DX_ALL = [...new Map([...STARTERS.map((s) => s.clinical.diagnosis), ...DIAGNOSES].map((x) => [x.toLowerCase(), x])).values()];
import { cx, fmtDateTime, norm, uid } from '../lib/util';

// a draft is only worth keeping once a medicine is added (stops empty duplicate drafts)
const hasContent = (r: Prescription) => r.items.length > 0;
const FU = [0, 3, 7, 14, 21, 28, 42, 90];
const startDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const isoDay = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** calendar value for the saved follow-up days ('' when none) */
const fuDate = (r: { followUpDays: number; visitAt?: number }) => (r.followUpDays > 0 ? isoDay(startDay(r.visitAt || Date.now()) + r.followUpDays * 86400000 + 3600000) : '');
/** days from the visit day to the picked calendar day (null when invalid) */
const fuDays = (iso: string, base: number): number | null => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso); if (!m) return null; const t = new Date(+m[1], +m[2] - 1, +m[3]).getTime(); return Math.max(0, Math.round((t - startDay(base)) / 86400000)); };
const fuLabel = (d: number) => (d === 0 ? 'None' : d % 7 === 0 ? `${d / 7} wk` : d === 90 ? '3 mo' : `${d} d`);

export default function BuilderRoute() { const l = useLocation(); return <Builder key={l.key} />; }

function Builder() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const pkgs = usePackages(); const myAdvice = useCustomAdvice();
  const [askDelRx, setAskDelRx] = useState(false);
  const toast = useToast();
  const settings = useSettings();
  const shortcuts = settings?.shortcuts ?? DEFAULT_SHORTCUTS;
  const ortho = isOrtho(settings);
  const [rx, setRx] = useState<Prescription | null>(null);
  async function saveToOv() {
    if (!rx) return;
    if (settings?.ovEmail) {
      try { await sendRx(rx, settings?.ovEmail); markSent(rx.id); toast('Sent to OrthoVault'); }
      catch (e) { toast(ovMsg(e), { tone: 'err' }); }
    } else if (settings?.orthovaultUrl && /^https:\/\//i.test(settings.orthovaultUrl.trim())) window.open(ovSaveUrl(settings.orthovaultUrl.trim(), rx), '_blank', 'noopener');
  }
  const [rev, setRev] = useState(0);
  const [status, setStatus] = useState<'saved' | 'saving' | 'idle'>('idle');
  const [openItem, setOpenItem] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [review, setReview] = useState(false);
  const [advMore, setAdvMore] = useState(false);
  const flowLayout = settings?.layout?.rxFlow === true;
  const [liveOpen, setLiveOpen] = useState(false);
  const togglePreview = () => { if (flowLayout && window.matchMedia('(min-width: 1536px)').matches) setLiveOpen((o) => !o); else setPreview(true); };
  const [moreOpen, setMoreOpen] = useState<boolean | null>(null);
  const jumpTo = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const calm = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
    el.classList.add('ring-2', 'ring-brand/40', 'transition');
    window.setTimeout(() => el.classList.remove('ring-2', 'ring-brand/40'), 1200);
  }, []);
  const [tplPicker, setTplPicker] = useState(false);
  const starterRank = (t: Template) => { const top = TOP10.indexOf(t.sourceKey || ''); if (top >= 0) return top; const i = STARTERS.findIndex((s) => s.key === t.sourceKey); return i < 0 ? 999 : 10 + i; };
  const pastRx = useLiveQuery(() => db.prescriptions.orderBy('updatedAt').reverse().limit(400).toArray(), []) || [];
  const favRank = (t: Template) => (t.favourite ? (t.favAt ? 0 : 1) : 2);
  const quickTpls = (useLiveQuery(() => db.templates.toArray(), []) || []).filter((t) => isOrtho(settings) || !t.builtIn).sort((a, b) => favRank(a) - favRank(b) || (favRank(a) === 0 ? (a.favAt || 0) - (b.favAt || 0) : 0) || Number(b.items.length > 0) - Number(a.items.length > 0) || starterRank(a) - starterRank(b) || a.name.localeCompare(b.name)).slice(0, 6);
  const [saveTpl, setSaveTpl] = useState(false);
  const [nextPid, setNextPid] = useState('');
  const rxRef = useRef<Prescription | null>(null);
  rxRef.current = rx;
  const initRef = useRef(false);

  /* ---------- load / init ---------- */
  useEffect(() => {
    if (!settings || initRef.current) return;
    initRef.current = true;
    (async () => {
      peekPatientId().then(setNextPid);
      if (id) {
        const r = await db.prescriptions.get(id);
        if (r) { setRx(r); return; }
        toast('Prescription not found', { tone: 'err' }); nav('/', { replace: true }); return;
      }
      const r = blankRx(settings.defaultClinicId, settings.defaultLang, settings.defaultFollowUpDays);
      const pid = sp.get('patient'); const tid = sp.get('template'); const mid = sp.get('med'); const ovq = sp.get('ov'); const dkq = sp.get('desk');
      if (pid) { const p = await db.patients.get(pid); if (p) { r.patient = { ...p }; r.patientId = p.id; } }
      if (tid) { const t = await db.templates.get(tid); if (t) applyTpl(r, t); }
      if (mid) {
        const idx = [...(await db.medicines.toArray())]; const { CATALOGUE } = await import('../data/catalogue');
        const m = [...idx, ...CATALOGUE].find((x) => x.id === mid);
        if (m) r.items.push(itemFromMedicine(m));
      }
      const ovb = sp.get('ovback');
      if (ovb && /^https:\/\//.test(ovb) && ovb !== settings.orthovaultUrl) updateSettings((s) => { s.orthovaultUrl = ovb; }).catch(() => {});
      if (ovq) {
        const o = decodeOvIn(ovq);
        if (o) {
          const d10 = (o.phone || '').replace(/\D/g, '').slice(-10);
          const all = await db.patients.toArray();
          const known = all.find((p) => o.id && p.ovId === o.id) || matchPatient(all, { name: o.name, phone: o.phone, age: o.age, sex: ovSex(o.sex) });
          if (known) { r.patient = { ...known, ovId: o.id || known.ovId }; r.patientId = known.id; }
          else r.patient = { ...r.patient, name: o.name.trim(), age: o.age || '', ageUnit: o.ageUnit === 'M' ? 'M' : 'Y', sex: ovSex(o.sex) as Prescription['patient']['sex'], phone: d10, weight: o.weight || '', ovId: o.id };
          r.ovId = o.id;
          r.clinical = { ...r.clinical, complaint: o.cc || '', diagnosis: o.dx || '', side: ovSide(o.side) as Prescription['clinical']['side'] };
          if (o.back && /^https:\/\//.test(o.back) && o.back !== settings.orthovaultUrl) updateSettings((s) => { s.orthovaultUrl = o.back; }).catch(() => {});
        }
      }
      if (dkq) {
        const o = decodeDesk(dkq);
        if (o) {
          const ph = (o.phone || '').replace(/\D/g, '').slice(-10);
          const known = matchPatient(await db.patients.toArray(), { name: o.name, phone: o.phone, age: o.age, sex: o.sex });
          if (known) r.patient = { ...known, weight: o.weight || known.weight, allergies: mergeAllergy(known.allergies, o.allergies) }; // today's weight wins; allergies are only ever added to
          else r.patient = { ...r.patient, name: o.name.trim(), age: o.age || '', ageUnit: o.ageUnit === 'M' ? 'M' : 'Y', sex: (['Male', 'Female', 'Other'].includes(o.sex) ? o.sex : '') as Prescription['patient']['sex'], phone: ph, weight: o.weight || '', allergies: mergeAllergy('', o.allergies) };
          if (known) r.patientId = known.id;
          if (o.toOv) r.sendToOv = true;
          { const pd = Number((o as unknown as Record<string, unknown>).paid); const pm = String((o as unknown as Record<string, unknown>).payMode || 'Cash'); if (pd > 0) r.deskPaid = { amount: Math.round(pd), mode: (['Cash', 'UPI', 'Card', 'Other'].includes(pm) ? pm : 'Other') as 'Cash' | 'UPI' | 'Card' | 'Other' }; }
          r.clinical = { ...r.clinical, complaint: o.reason || '', notes: [o.bp && `BP ${o.bp}`, o.sugar && `Sugar ${o.sugar}`].filter(Boolean).join(', ') && 'Vitals at reception: ' + [o.bp && `BP ${o.bp}`, o.sugar && `Sugar ${o.sugar}`].filter(Boolean).join(', ') };
        }
      }
      setRx(r);
      if (tid || pid || mid || ovq || dkq) setRev(1);
    })();
  }, [settings]); // eslint-disable-line

  const readOnly = rx?.status === 'final';
  const filled = (v?: string) => !!(v && v.trim());
  const moreFilled = !!rx && (filled(rx.clinical.comorbidities) || filled(rx.clinical.investigations) || filled(rx.clinical.notes) || (rx.reports?.items?.length ?? 0) > 0 || !!rx.assess);
  const moreShown = moreOpen ?? moreFilled;
  const moreSummary = rx ? [filled(rx.clinical.comorbidities) && 'Comorbidities', filled(rx.clinical.investigations) && 'Investigations', filled(rx.clinical.notes) && 'Notes'].filter(Boolean).join(' · ') || 'Comorbidities, assessment, reports, investigations, notes' : '';
  const update = useCallback((fn: (r: Prescription) => Prescription) => { setRx((r) => (r ? fn(r) : r)); setRev((v) => v + 1); setStatus('idle'); }, []);

  /* ---------- autosave ---------- */
  useEffect(() => {
    if (!rx || readOnly || rev === 0) return;
    const h = setTimeout(async () => {
      const cur = rxRef.current; if (!cur || !hasContent(cur)) return;
      setStatus('saving');
      try {
        const out = await saveDraft(cur);
        setRx((r) => (r && r.id === out.id ? { ...r, patient: { ...r.patient, pid: out.patient.pid }, patientId: out.patientId } : r));
        setStatus('saved');
        if (!id && window.location.hash.indexOf('/rx/') < 0) window.history.replaceState(null, '', `#/rx/${out.id}`);
      } catch (e: any) { toast(e.message, { tone: 'err' }); }
    }, 700);
    return () => clearTimeout(h);
  }, [rev]); // eslint-disable-line
  useEffect(() => {
    const flush = () => { const cur = rxRef.current; if (cur && cur.status === 'draft' && hasContent(cur)) saveDraft(cur).catch(() => {}); };
    const vis = () => document.visibilityState === 'hidden' && flush();
    document.addEventListener('visibilitychange', vis); window.addEventListener('pagehide', flush);
    return () => { document.removeEventListener('visibilitychange', vis); window.removeEventListener('pagehide', flush); flush(); };
  }, []);

  /* medicines run exactly until the next visit: their days follow the follow-up days, unless the doctor sets a medicine by hand */
  useEffect(() => {
    if (!rx || readOnly || !(rx.followUpDays > 0)) return;
    const d = rx.followUpDays;
    if (rx.items.some((i) => needsFuDays(i, d))) update((r) => ({ ...r, items: r.items.map((i) => (needsFuDays(i, d) ? { ...i, duration: fuDaysFor(i, d), durationUnit: 'days' as const } : i)) }));
  }, [rx?.followUpDays, rx?.items]); // eslint-disable-line

  // keyboard: Ctrl/Cmd + Enter opens Review & finalize, Ctrl/Cmd + S saves the draft now, Alt + P opens the preview
  useEffect(() => {
    if (!rx || readOnly) return;
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur?.(); setReview(true); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); const cur = rxRef.current; if (cur && hasContent(cur)) saveDraft(cur).then(() => { setStatus('saved'); toast('Draft saved'); }).catch((er: any) => toast(er.message, { tone: 'err' })); else toast('Nothing to save yet'); }
      else if (e.altKey && e.key.toLowerCase() === 'p') { e.preventDefault(); setPreview(true); }
    };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [rx?.id, readOnly]); // eslint-disable-line

  /* ---------- helpers ---------- */
  function applyTpl(r: Prescription, t: Template) {
    r.clinical = { ...r.clinical, complaint: t.clinical.complaint, diagnosis: t.clinical.diagnosis, side: t.clinical.side, examination: t.clinical.examination, advice: shortAdvice(t.clinical.advice), adviceSecs: t.clinical.adviceSecs?.map((x) => ({ ...x })), redFlags: t.clinical.redFlags, nextTests: t.clinical.nextTests || r.clinical.nextTests };
    r.followUpDays = t.followUpDays;
    if (t.items.length) r.items = [...r.items, ...t.items.map((i) => ({ ...i, id: uid() }))];
  }
  // a patient with a date of birth: the age follows the visit date by itself (new visit, new age)
  useEffect(() => {
    if (!rx || rx.status === 'final') return;
    const a = ageOnDate(rx.patient.dob, rx.visitDate ? new Date(rx.visitDate + 'T12:00:00') : new Date());
    if (a && (a.age !== rx.patient.age || a.ageUnit !== rx.patient.ageUnit)) update((r) => ({ ...r, patient: { ...r.patient, ...a } }));
  }, [rx?.patient.dob, rx?.visitDate, rx?.status, rx?.id]); // eslint-disable-line
  const setPatient = (p: Partial<Patient>) => update((r) => ({ ...r, patient: { ...r.patient, ...p } }));
  const setClin = (c: Partial<Clinical>) => update((r) => ({ ...r, clinical: { ...r.clinical, ...c } }));
  /** follow-up: bring over the chosen medicines (and, for 'full', the diagnosis, site, wound site and advice) from the last visit */
  const continueFrom = (prev: Prescription, picked: RxItem[], full: boolean) => update((r) => {
    const have = new Set(r.items.map(medKey)); const tag = shortDate(visitTs(prev));
    const add = picked.filter((i) => !have.has(medKey(i))).map((i) => ({ ...JSON.parse(JSON.stringify(i)), id: uid(), carried: tag } as RxItem));
    let next: Prescription = { ...r, items: [...r.items, ...add] };
    if (full) {
      const c = r.clinical; const pc = prev.clinical;
      next = { ...next, clinical: { ...c,
        diagnosis: c.diagnosis.trim() ? c.diagnosis : pc.diagnosis, side: c.side && c.side !== 'N/A' ? c.side : pc.side,
        comorbidities: c.comorbidities?.trim() ? c.comorbidities : dropWomenStatus(pc.comorbidities || ''), injury: c.injury || pc.injury, doi: c.doi || pc.doi, moi: c.moi || pc.moi,
        bodyParts: c.bodyParts?.length ? c.bodyParts : pc.bodyParts, advice: c.advice.length ? c.advice : pc.advice, adviceSecs: c.adviceSecs?.length ? c.adviceSecs : pc.adviceSecs, redFlags: c.redFlags?.trim() ? c.redFlags : pc.redFlags } };
      if (!r.wound?.on && prev.wound?.on) next.wound = { ...JSON.parse(JSON.stringify(prev.wound)), status: undefined, sutureDays: undefined, note: undefined };
    }
    return next;
  });
  /* weight for the small paediatric dose hint under each medicine (only for children) */
  const kidKg = useMemo(() => {
    const w = parseFloat((rx?.patient.weight || '').replace(/[^\d.]/g, '')); const a = ageYears(rx?.patient.age, rx?.patient.ageUnit);
    return w > 0 && (isNaN(a) ? w <= 40 : a < 15) ? w : undefined;
  }, [rx?.patient.weight, rx?.patient.age, rx?.patient.ageUnit]);
  const allWarnings = useMemo(() => (rx ? checkRx(rx, { muted: settings?.ixMuted, custom: settings?.ixCustom }) : []), [rx, settings?.ixMuted, settings?.ixCustom]);
  const warnings = useMemo(() => allWarnings.filter((w) => !isHidden(w, rx?.dismissedWarn)), [allWarnings, rx?.dismissedWarn]);
  const hiddenCount = allWarnings.length - warnings.length;
  const hideWarn = useCallback((w: Warning) => {
    const k = warnKey(w);
    update((r) => ({ ...r, dismissedWarn: [...new Set([...(r.dismissedWarn || []), k])] }));
    toast('Alert hidden for this prescription', { action: { label: 'Undo', onClick: () => update((r) => ({ ...r, dismissedWarn: (r.dismissedWarn || []).filter((x) => x !== k) })) }, ms: 6000 });
  }, [update, toast]);
  /* a new red / amber alert pops up as a toast the moment it appears. Not for alerts already there when the prescription was opened,
     and not while the doctor is still typing (age "6" then "62" is one alert, not two). */
  const seenWarn = useRef<Set<string> | null>(null);
  const seenKey = (w: Warning) => (w.ruleId ? `${w.ruleId}|${w.itemId || ''}` : w.text);
  useEffect(() => {
    if (!rx || !settings || readOnly) return;
    const live = warnings.filter((w) => w.level !== 'info' && !w.req);
    if (seenWarn.current === null) { seenWarn.current = new Set(live.map(seenKey)); return; }
    const t = setTimeout(() => {
      const fresh = live.filter((w) => !seenWarn.current!.has(seenKey(w)));
      live.forEach((w) => seenWarn.current!.add(seenKey(w)));
      if (!fresh.length) return;
      toast(fresh.length === 1 ? '⚠ ' + fresh[0].text : `⚠ ${fresh.length} new alerts. See the red box above the medicines.`, { tone: 'err', ms: 7000 });
    }, 700);
    return () => clearTimeout(t);
  }, [warnings, readOnly, !!settings]); // eslint-disable-line
  /* meds the doctor usually prescribes for this diagnosis (from own past prescriptions) */
  const usual = useMemo(() => {
    const dx = norm(rx?.clinical.diagnosis || '');
    if (!rx || dx.length < 3) return [] as { it: RxItem; n: number }[];
    const key = (i: RxItem) => norm(`${i.brand || i.generic} ${i.strength || ''}`);
    const have = new Set(rx.items.map(key));
    const tally = new Map<string, { it: RxItem; n: number }>();
    for (const p of pastRx) {
      if (p.id === rx.id || p.status !== 'final') continue;
      const pd = norm(p.clinical.diagnosis || ''); if (!pd || !(pd.includes(dx) || dx.includes(pd))) continue;
      for (const i of p.items) { const k = key(i); if (have.has(k)) continue; const e = tally.get(k); if (e) e.n++; else tally.set(k, { it: i, n: 1 }); }
    }
    return [...tally.values()].sort((a, b) => b.n - a.n).slice(0, 6);
  }, [rx, pastRx]);

  /* tests the doctor usually orders for this diagnosis (from own past prescriptions) */
  const usualTests = useMemo(() => {
    const dx = norm(rx?.clinical.diagnosis || '');
    if (!rx || dx.length < 3) return [] as string[];
    const tally = new Map<string, { t: string; n: number }>();
    for (const p of pastRx) {
      if (p.id === rx.id || p.status !== 'final') continue;
      const pd = norm(p.clinical.diagnosis || ''); if (!pd || !(pd.includes(dx) || dx.includes(pd))) continue;
      for (const t of splitTests(p.clinical.investigations || '')) { const k = testKey(t); const e = tally.get(k); if (e) e.n++; else tally.set(k, { t, n: 1 }); }
    }
    return [...tally.values()].filter((x) => x.n >= 2).sort((a, b) => b.n - a.n).slice(0, 4).map((x) => x.t);
  }, [rx?.clinical.diagnosis, pastRx]); // eslint-disable-line

  async function addMedicine(m: Medicine) {
    const it = itemFromMedicine(m);
    let remembered = false;
    try { const mm = m.id ? await db.meta.get(m.id) : undefined; const reg = usableReg(mm?.reg, m); if (reg) { Object.assign(it, reg); remembered = true; } } catch { /* ignore */ }
    update((r) => ({ ...r, items: [...r.items, it] }));
    setOpenItem(remembered ? null : it.id);
    if (m.source === 'catalogue' || m.source === 'brand') touchMedicines([{ ...it, medId: m.id }]).catch(() => {});
  }
  function applySet(items: RxItem[], name: string) {
    const have = new Set(rx!.items.map(medKey)); const add = items.filter((i) => !have.has(medKey(i)));
    update((r) => ({ ...r, items: [...r.items, ...add] }));
    toast(add.length ? `${name}: ${add.length} medicine${add.length > 1 ? 's' : ''} added. Check the doses.` : `${name}: already on this prescription`);
  }
  function removeItem(it: RxItem) {
    update((r) => ({ ...r, items: r.items.filter((x) => x.id !== it.id) }));
    toast(`${it.brand || it.generic} removed`, { action: { label: 'Undo', onClick: () => update((r) => ({ ...r, items: [...r.items, it] })) } });
  }
  function move(i: number, d: -1 | 1) { update((r) => { const a = [...r.items]; const j = i + d; if (j < 0 || j >= a.length) return r; [a[i], a[j]] = [a[j], a[i]]; return { ...r, items: a }; }); }
  function pickTemplate(t: Template) {
    const prev = rx!;
    update((r) => { const c = JSON.parse(JSON.stringify(r)); applyTpl(c, t); return c; });
    setTplPicker(false);
    toast(`Template applied: ${t.name}${t.items.length ? '. Review the medicines.' : ''}`, { action: { label: 'Undo', onClick: () => update(() => prev) } });
  }
  async function discard() { if (rx && rx.status === 'draft') { await deleteDraft(rx.id); toast('Draft discarded'); nav('/'); } }
  async function dupe(amend: boolean) { if (!rx) return; const c = await duplicateRx(rx.id, amend); toast(amend ? 'New version created as draft' : 'Duplicated as draft'); nav(`/rx/${c.id}`); }

  if (!rx || !settings) return <PageLoading label="Opening prescription…" />;
  const clinicOptions = settings.clinics;
  const p = rx.patient;
  const itemWarn = (id: string) => warnings.filter((w) => w.itemId === id);
  const topWarnRaw = warnings.filter((w) => w.level !== 'info' && !w.itemId && !w.req); // name / age / sex / diagnosis missing are shown when the doctor taps Review & finalize
  const missing = topWarnRaw.filter((w) => /^Patient (name|age|sex) is missing/.test(w.text));
  const topWarn = missing.length > 1
    ? [{ ...missing[0], text: 'Patient details missing: ' + missing.map((w) => w.text.replace(/^Patient (\w+) is missing.*/, '$1')).join(', ') + '.' }, ...topWarnRaw.filter((w) => !missing.includes(w))]
    : topWarnRaw;
  const itemWarnAll = warnings.filter((w) => w.level !== 'info' && w.itemId);
  const unsetProfile = !settings.doctor.fullName.trim() || !settings.doctor.regNo.trim();

  const jumpNav = (
    <nav aria-label="Jump to section">
      <div className={`mx-auto grid max-w-7xl gap-2 sm:flex sm:gap-2.5 sm:items-center ${flowLayout ? 'grid-cols-4' : 'grid-cols-5'}`}>
        {((flowLayout ? [['rx-complaint', 'Complaint', ClipboardList], ['rx-exam', 'Exam', Stethoscope], ['rx-meds', 'Medicines', Pill], ['rx-advice', 'Advice', ListChecks]] : [['rx-patient', 'Patient', UserRound], ['rx-complaint', 'Clinical', ClipboardList], ['rx-tests', 'Reports', FileSearch], ['rx-meds', 'Medicines', Pill], ['rx-advice', 'Advice', ListChecks]]) as [string, string, typeof Pill][]).map(([id, label, Icon]) => (
          <button key={id} type="button" onClick={() => jumpTo(id)}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2 text-[13px] font-bold text-navy shadow-sm transition hover:border-brand hover:text-brand active:scale-95 sm:min-h-[32px] sm:px-3.5">
            <Icon size={15} className="hidden text-slate-400 sm:block" aria-hidden />{label}
            {id === 'rx-meds' && rx.items.length > 0 && <span className="rounded-full bg-navy px-1.5 text-[11px] leading-[18px] text-white">{rx.items.length}</span>}
          </button>
        ))}
        <button type="button" onClick={togglePreview} className="hidden min-h-[32px] items-center gap-1.5 rounded-lg border border-brand bg-white px-3.5 text-[13px] font-bold text-brand shadow-sm transition hover:bg-brand hover:text-white active:scale-95 sm:ml-auto sm:inline-flex"><Eye size={15} aria-hidden />{liveOpen ? 'Hide preview' : 'Preview'}</button>
      </div>
    </nav>
  );

  return (
    <div className="mx-auto max-w-7xl p-3 pb-32 sm:p-5 md:pb-28">
      <div className={readOnly ? '' : 'md:sticky md:top-0 md:z-20 -mx-3 -mt-3 mb-3 px-3 pb-2 pt-3 md:border-b md:border-slate-200/70 md:bg-bg/95 md:backdrop-blur sm:-mx-5 sm:-mt-5 sm:px-5 sm:pt-4'}>
      {/* top bar */}
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto whitespace-nowrap text-lg font-extrabold sm:text-xl">{readOnly ? <span className="flex items-center gap-2"><Lock size={20} className="text-teal" /> {rx.rxNo}</span> : 'New Prescription'}</h1>
        {!readOnly && (
          <span className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
            {status === 'saving' ? <><Loader2 size={13} className="animate-spin" /> Saving…</> : status === 'saved' ? <><Check size={14} className="text-teal" /> Draft saved</> : hasContent(rx) ? 'Autosave on' : ''}
          </span>
        )}
        {!readOnly && clinicOptions.length > 1 && (
          <select className="field !w-auto !py-1.5 text-sm" value={rx.clinicId} onChange={(e) => update((r) => ({ ...r, clinicId: e.target.value }))} aria-label="Clinic">
            {clinicOptions.map((c) => <option key={c.id} value={c.id}>{c.name || 'Unnamed clinic'}</option>)}
          </select>
        )}
        {!readOnly && (settings?.coDoctors?.length || 0) > 0 && settings!.coDoctors!.map((c) => {
          const on = !!rx.coDoctorIds?.includes(c.id);
          return <button key={c.id} type="button" aria-pressed={on} title="Print this doctor's name on this prescription too" onClick={() => update((r) => ({ ...r, coDoctorIds: on ? (r.coDoctorIds || []).filter((x) => x !== c.id) : [...(r.coDoctorIds || []), c.id] }))} className={cx('flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold', on ? 'border-teal bg-teal/10 text-teal' : 'border-slate-300 bg-white text-slate-600')}>{on ? <Check size={13} /> : <Plus size={13} />} {/^dr/i.test(c.fullName) ? c.fullName : 'Dr. ' + c.fullName}</button>;
        })}
        {!readOnly && (
          <label className={cx('flex items-center gap-1.5 rounded-lg border bg-white px-2.5 py-1 text-xs font-bold', rx.visitDate ? 'border-amber-400 text-amber-800' : 'border-slate-300 text-slate-600')}>Visit date
            <input type="date" className="border-0 bg-transparent p-0 text-xs font-bold outline-none" value={rx.visitDate || ''} onChange={(e) => update((r) => ({ ...r, visitDate: e.target.value || undefined }))} aria-label="Visit date (empty means today)" />
            {rx.visitDate && <button type="button" className="text-slate-400 hover:text-slate-700" aria-label="Back to today" onClick={() => update((r) => ({ ...r, visitDate: undefined }))}>✕</button>}
          </label>
        )}
        {!readOnly && (
          <div className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white p-0.5" role="group" aria-label="Patient instruction language">
            {([['en', 'English'], ['hi', 'हिंदी']] as [Lang, string][]).map(([v, l]) => (
              <button key={v} onClick={() => update((r) => ({ ...r, lang: v }))} className={cx('rounded-md px-2.5 py-1 text-xs font-bold', (rx.lang === v || (v === 'hi' && rx.lang === 'both')) ? 'bg-navy text-white' : 'text-slate-600')}>{l}</button>
            ))}
          </div>
        )}
        {!readOnly && (
          <label className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-600"><input type="checkbox" checked={rx.showInstr !== false} onChange={(e) => update((r) => ({ ...r, showInstr: e.target.checked }))} /> Instruction line</label>
        )}
        {!readOnly && <Btn variant="secondary" size="sm" className="!px-3" aria-label="Templates" onClick={() => setTplPicker(true)}><Layers size={16} /><span className="hidden sm:inline">Template</span></Btn>}
      </div>

      {unsetProfile && !readOnly && (
        <div className="mb-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-900">
          Doctor name and registration number are required to authorise a prescription. <button className="underline" onClick={() => nav('/settings')}>Complete profile</button>
        </div>
      )}
      {readOnly && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-teal/30 bg-teal-50 px-4 py-3 text-sm font-semibold text-teal-700">
          <ShieldCheck size={18} /> Authorised {rx.authorizedAt ? fmtDateTime(rx.visitAt || rx.authorizedAt) : ''} · locked{rx.version > 1 ? ` · version ${rx.version}` : ''}
          <span className="ml-auto flex flex-wrap gap-2">
            <Btn size="sm" onClick={() => setPreview(true)}><Eye size={15} /> View / share PDF</Btn>
            {rx.patientId && <Btn size="sm" variant="secondary" onClick={async () => { const ex = (await db.invoices.where('patientId').equals(rx.patientId).toArray()).find((i) => i.rxId === rx.id); nav(ex ? `/bill/${ex.id}` : `/bill/new?patient=${rx.patientId}&rx=${rx.id}`); }}><Receipt size={15} /> Bill</Btn>}
            {(settings.orthovaultUrl || settings.ovEmail) && <Btn size="sm" variant="secondary" onClick={() => saveToOv()}><ExternalLink size={15} /> Save to OrthoVault</Btn>}
            <Btn size="sm" variant="secondary" onClick={() => dupe(false)}><Copy size={15} /> Duplicate as draft</Btn>
            <Btn size="sm" variant="secondary" onClick={() => dupe(true)}><FileEdit size={15} /> Amend (new version)</Btn>
            <Btn size="sm" variant="ghost" onClick={() => setAskDelRx(true)}><Trash2 size={15} /> Delete</Btn>
          </span>
        </div>
      )}

      {!readOnly && !rx.patient.name.trim() && !rx.items.length && <div className="mb-3"><OvInbox compact /></div>}
      {!readOnly && rx.patientId && <FollowUpCard patientId={rx.patientId} curId={rx.id} hasItems={rx.items.length > 0} clinicName={(cid) => settings.clinics.find((c) => c.id === cid)?.name || ''} onApply={continueFrom} />}
      {!readOnly && !rx.items.length && !rx.clinical.diagnosis.trim() && quickTpls.length > 0 && (
        <div className="mb-2 hidden md:flex items-center gap-1.5 overflow-x-auto scroll-thin" aria-label="Quick start">
          <span className="shrink-0 pr-1 text-xs font-bold text-slate-500">Quick start</span>
          {quickTpls.map((t) => <Chip key={t.id} className="shrink-0 whitespace-nowrap !min-h-0 !py-1 !text-[13px] !font-semibold" onClick={() => pickTemplate(t)}>{t.favourite ? '★ ' : ''}{t.name}{t.items.length ? ` · ${t.items.length} meds` : ''}</Chip>)}
          <Chip className="shrink-0 whitespace-nowrap !min-h-0 !border-dashed !py-1 !text-[13px] !font-semibold !text-slate-500" onClick={() => setTplPicker(true)}>All templates</Chip>
        </div>
      )}
      {!readOnly && <div className="hidden md:block">{jumpNav}</div>}
      </div>
      {!readOnly && <div className="sticky top-0 z-20 -mx-3 mb-3 border-b border-slate-200/70 bg-bg/95 px-3 pb-2 pt-2 backdrop-blur md:hidden">{jumpNav}</div>}
      {!readOnly && !rx.items.length && !rx.clinical.diagnosis.trim() && quickTpls.length > 0 && (
        <div className="mb-3 flex md:hidden items-center gap-1.5 overflow-x-auto scroll-thin" aria-label="Quick start">
          <span className="shrink-0 pr-1 text-xs font-bold text-slate-500">Quick start</span>
          {quickTpls.map((t) => <Chip key={t.id} className="shrink-0 whitespace-nowrap !min-h-0 !py-1 !text-[13px] !font-semibold" onClick={() => pickTemplate(t)}>{t.favourite ? '★ ' : ''}{t.name}{t.items.length ? ` · ${t.items.length} meds` : ''}</Chip>)}
          <Chip className="shrink-0 whitespace-nowrap !min-h-0 !border-dashed !py-1 !text-[13px] !font-semibold !text-slate-500" onClick={() => setTplPicker(true)}>All templates</Chip>
        </div>
      )}
      {flowLayout ? (
      <div className={`grid grid-cols-1 gap-6 ${liveOpen ? '2xl:grid-cols-[minmax(0,1fr)_420px]' : ''} 2xl:items-start`}>
        <div className="min-w-0 max-w-5xl space-y-4">
          <div className={`grid grid-cols-1 gap-4 ${ortho ? 'lg:grid-cols-2' : ''} lg:items-start`}>
          <PatientCard onTemplates={() => setTplPicker(true)} p={p} nextPid={nextPid} readOnly={!!readOnly} setPatient={setPatient} onClear={() => update((r) => ({ ...r, patient: { ...blankRxPatient(), id: uid() }, patientId: '', dismissedWarn: undefined }))} />
          {ortho && <SiteCard clin={rx.clinical} set={setClin} readOnly={!!readOnly} />}
          </div>

          <div id="rx-complaint" className="scroll-mt-40 rounded-2xl"><Card className="p-4 lg:p-5">
            <fieldset disabled={readOnly} className="space-y-3">
              <SectionHead icon={<ClipboardList size={15} />} title="Complaint and diagnosis" right={ortho && rx.clinical.side && rx.clinical.side !== 'N/A' ? <span className="text-xs font-bold normal-case tracking-normal text-slate-500">Side: {rx.clinical.side}</span> : undefined} />
              <Field label="Chief complaint"><textarea className="field min-h-[44px]" rows={2} value={rx.clinical.complaint} onChange={(e) => setClin({ complaint: e.target.value })} placeholder="One per line, e.g. Pain in right knee for 3 months" /></Field>
              <Field label="Diagnosis"><input list="dx-list" className="field" value={rx.clinical.diagnosis} onChange={(e) => setClin({ diagnosis: e.target.value })} placeholder="Start typing…" />{!readOnly && ortho && <div className="mt-1.5"><ClassifyTool patient={rx.patient} onDiagnosis={(t) => setClin({ diagnosis: rx.clinical.diagnosis.trim() ? `${rx.clinical.diagnosis.trim()} - ${t}` : t })} onNote={(t) => setClin({ notes: rx.clinical.notes.trim() ? `${rx.clinical.notes.trim()}\n${t}` : t })} /></div>}</Field>
              <datalist id="dx-list">{(ortho ? DX_ALL : []).map((d) => <option key={d} value={d} />)}</datalist>
              {ortho && <div>
                <span className="lbl">Side</span>
                <div className="flex flex-wrap gap-2">{(['Left', 'Right', 'Bilateral', 'N/A'] as Side[]).map((s) => <Chip key={s} active={rx.clinical.side === s || (rx.clinical.side === 'Bilateral' && (s === 'Left' || s === 'Right'))} onClick={() => setClin({ side: nextSide(rx.clinical.side, s) })}>{s}</Chip>)}</div>
              </div>}
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-600"><input type="checkbox" checked={rx.print.complaint} onChange={(e) => update((r) => ({ ...r, print: { ...r.print, complaint: e.target.checked } }))} /> Print chief complaint on prescription</label>
            </fieldset>
          </Card></div>

          <div id="rx-exam" className="scroll-mt-40 rounded-2xl"><Card className="p-4 lg:p-5">
            <fieldset disabled={readOnly} className="space-y-3">
              <SectionHead icon={<Stethoscope size={15} />} title="Examination" />
                <PrintField scope="exam" label="Examination findings" value={rx.clinical.examination} onChange={(v) => setClin({ examination: v })} on={rx.print.examination} setOn={(b) => update((r) => ({ ...r, print: { ...r.print, examination: b } }))} />
                {!readOnly && isOrtho(settings) && <ExamPicker clin={rx.clinical} value={rx.clinical.examination} onChange={(v) => setClin({ examination: v })} />}
            </fieldset>
          </Card></div>

          <div id="rx-meds" className="scroll-mt-40 rounded-2xl"><Card className="p-4 lg:p-5">
            <SectionHead icon={<Pill size={15} />} title="Medicines" right={rx.items.length > 0 ? <span className="rounded-full bg-navy px-2 py-0.5 text-xs font-bold normal-case tracking-normal text-white">{rx.items.length}</span> : undefined} />
            {!readOnly && <MedicineSearch onPick={addMedicine} />}
            {!readOnly && <MedSets sets={settings.medSets || []} items={rx.items} diagnosis={rx.clinical.diagnosis} onApply={applySet} />}
            {!readOnly && usual.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-extrabold uppercase tracking-wide text-slate-500">Usually for this</span>
                {usual.map(({ it, n }) => <Chip key={it.id} tone="teal" onClick={() => update((r) => ({ ...r, items: [...r.items, { ...JSON.parse(JSON.stringify(it)), id: uid() }] }))}>+ {it.brand || it.generic} {it.strength}{n > 1 ? ` ×${n}` : ''}</Chip>)}
              </div>
            )}
            {(topWarn.length > 0 || itemWarnAll.length > 0) && (
              <div className="mt-3 space-y-1.5">
                {[...topWarn, ...itemWarnAll].map((w, i) => <WarnBanner key={i} w={w} onHide={readOnly ? undefined : hideWarn} />)}
              </div>
            )}
            {hiddenCount > 0 && !readOnly && <p className="mt-2 text-xs font-semibold text-slate-500">{hiddenCount} alert{hiddenCount > 1 ? 's' : ''} hidden as not relevant. <button className="font-bold text-brand underline" onClick={() => update((r) => ({ ...r, dismissedWarn: undefined }))}>Show again</button></p>}
            <div className="mt-3 space-y-2.5">
              {rx.items.map((it, i) => (
                <ItemEditor key={it.id} it={it} index={i} total={rx.items.length} open={openItem === it.id} onToggle={() => setOpenItem(openItem === it.id ? null : it.id)}
                  onChange={(n) => update((r) => ({ ...r, items: r.items.map((x) => (x.id === n.id ? n : x)) }))} onRemove={() => removeItem(it)} onMove={(d) => move(i, d)}
                  lang={rx.lang} warnings={itemWarn(it.id)} onHideWarn={hideWarn} readOnly={!!readOnly} caps={settings.layout.genericCaps} nameMode={settings.layout.nameDisplay} weightKg={kidKg} />
              ))}
              {!rx.items.length && <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm font-medium text-slate-500">No medicines yet. Search above, tap a favourite, or open the Library.</div>}
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-slate-500">{disclaimer}</p>
          </Card></div>

          <div id="rx-advice" className="scroll-mt-40 rounded-2xl"><Card className="p-4 lg:p-5">
            <fieldset disabled={readOnly} className="space-y-3">
              <SectionHead icon={<ListChecks size={15} />} title="Advice and next visit" right={rx.followUpDays > 0 ? <span className="text-xs font-bold normal-case tracking-normal text-teal-700">Next visit {fuLabel(rx.followUpDays)}</span> : undefined} />
              <AdviceSections rx={rx} setClin={setClin} readOnly={readOnly} settings={settings} updateSettings={updateSettings} onType={(e, set) => typeWithShortcuts(e, shortcuts, 'advice', set)} />
              <Field label="General advice and notes">
                <textarea className="field min-h-[110px]" value={rx.clinical.advice.join('\n')} onChange={(e) => typeWithShortcuts(e, shortcuts, 'advice', (v) => setClin({ advice: v.split('\n') }))} placeholder={'Rest\nPhysiotherapy as advised\nHot fomentation'} />
                {!readOnly && ortho && (() => { const all = adviceChips({ use: settings?.adviceUse, builtIn: ADVICE_CHIPS, saved: myAdvice.map((x) => x.en), hidden: settings?.adviceHide }).filter((c) => !rx.clinical.advice.includes(c.text)); return <div className="mt-2 flex flex-wrap gap-1.5">{(advMore ? all : all.slice(0, 6)).map((c) => (
                  <span key={c.text} className={`inline-flex max-w-full items-stretch overflow-hidden rounded-full border text-[13px] font-semibold ${c.kind === 'new' ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-slate-300 bg-white text-slate-700'}`}>
                    <button type="button" className="min-w-0 px-3 py-1.5 text-left" onClick={() => setClin({ advice: [...rx.clinical.advice.filter((l) => l.trim()), c.text] })}>+ {c.text}</button>
                    <button type="button" aria-label={`Remove "${c.text}" from suggestions`} className="border-l border-black/10 px-2 text-slate-400 hover:bg-red-50 hover:text-red-600" onClick={() => { if (c.kind === 'saved') void saveCustomAdvice(myAdvice.filter((x) => x.en.trim() !== c.text)); else updateSettings((st) => { st.adviceHide = [...new Set([...(st.adviceHide || []), c.text])]; }); }}><X size={13} /></button>
                  </span>))}{all.length > 6 && <button type="button" className="rounded-full border border-dashed border-slate-300 px-3 py-1.5 text-[13px] font-bold text-slate-500" onClick={() => setAdvMore(!advMore)}>{advMore ? 'Fewer' : `More (${all.length - 6})`}</button>}</div>; })()}
              </Field>
              <Field label="Tests to bring on next visit (optional)"><input className="field" value={rx.clinical.nextTests || ''} onChange={(e) => setClin({ nextTests: e.target.value })} placeholder="e.g. CBC, ESR" />{!readOnly && <TestChips value={rx.clinical.nextTests || ''} use={settings?.secUse?.tests} onAdd={(v) => setClin({ nextTests: v })} />}</Field>
              <div>
                <span className="lbl">Next visit <span className="text-xs font-semibold normal-case text-slate-400">(medicines run until this day)</span></span>
                <div className="flex flex-wrap items-center gap-2">
                  {FU.map((d) => <Chip key={d} tone="teal" active={rx.followUpDays === d} onClick={() => update((r) => ({ ...r, followUpDays: d, followUpManual: true }))}>{fuLabel(d)}</Chip>)}
                  <input type="number" min="0" className="field !w-20" value={rx.followUpDays || ''} placeholder="days" onChange={(e) => update((r) => ({ ...r, followUpDays: Number(e.target.value) || 0, followUpManual: true }))} aria-label="Custom follow-up days" />
                  <label className="flex items-center gap-1.5 rounded-xl border border-teal-300 bg-teal-50 px-3 py-2 text-sm font-bold text-teal-800">
                    <CalendarDays size={16} /> Pick date
                    <input type="date" className="w-[7.5rem] bg-transparent text-sm font-bold outline-none" aria-label="Pick next visit date" min={isoDay(rx.visitAt || Date.now())} value={fuDate(rx)} onChange={(e) => { const d = fuDays(e.target.value, rx.visitAt || Date.now()); if (d != null) update((r) => ({ ...r, followUpDays: d, followUpManual: true })); }} />
                  </label>
                </div>
                {rx.followUpDays > 0 && <p className="mt-1.5 text-sm font-bold text-teal-700">Next visit: {new Date(startDay(rx.visitAt || Date.now()) + rx.followUpDays * 86400000).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}</p>}
              </div>
              <details><summary className="cursor-pointer text-xs font-bold text-slate-500">Advanced: QR link on this prescription</summary><div className="mt-2">
              <Field label="QR on prescription: patient education link (optional)" hint="Filled automatically from the diagnosis if your guide site is set. Edit to use a different link for this Rx; clear it for no QR."><input className="field" value={rx.qrUrl ?? (eduUrl(rx, settings?.doctor.eduBase) || settings?.doctor.eduBase || settings?.clinics.find((c) => c.id === rx.clinicId)?.qrUrl || settings?.doctor.qrUrl) ?? ''} onChange={(e) => update((r) => ({ ...r, qrUrl: e.target.value }))} placeholder="Paste a condition-guide link, leave empty for no QR" /></Field>
              </div></details>
            </fieldset>
          </Card></div>

          <div id="rx-more" className="scroll-mt-40 rounded-2xl"><Card className="p-4 lg:p-5">
            <button type="button" aria-expanded={moreShown} className="flex w-full items-center justify-between gap-2 text-left" onClick={() => setMoreOpen(!moreShown)}>
              <SectionHead icon={<ChevronDown size={15} className={moreShown ? '' : '-rotate-90'} />} title="More" className="!mb-0" />
              <span className="min-w-0 truncate text-xs font-semibold text-slate-500">{moreShown ? 'Hide' : moreSummary}</span>
            </button>
            {moreShown && (
              <fieldset disabled={readOnly} className="mt-3 space-y-3">
              <Field label="Comorbidities (optional)"><input className="field" value={rx.clinical.comorbidities || ''} onChange={(e) => setClin({ comorbidities: e.target.value })} placeholder="e.g. Diabetes, Hypertension, Anaemia" />
                <CondChips value={rx.clinical.comorbidities || ''} onChange={(v) => setClin({ comorbidities: v })} patient={rx.patient} /></Field>
                {!readOnly && isOrtho(settings) && <AssessCard rx={rx} update={update} />}
              {!readOnly && <ReportsCard rx={rx} update={update} />}
              <PrintField label="Investigations advised" value={rx.clinical.investigations} onChange={(v) => setClin({ investigations: v })} on={rx.print.investigations} setOn={(b) => update((r) => ({ ...r, print: { ...r.print, investigations: b } }))} />
              <Field label="Instructions for these tests (optional)"><input className="field" value={rx.clinical.invNote || ''} onChange={(e) => setClin({ invNote: e.target.value })} placeholder="e.g. fasting 8 hours, bring old films" /></Field>
              {!readOnly && pkgs.length > 0 && <div className="flex flex-wrap gap-1.5">{pkgs.map((k) => <Chip key={k.id} onClick={() => setClin({ investigations: addTests(rx.clinical.investigations, k.tests) })}>+ {k.name}</Chip>)}</div>}
              {!readOnly && <TestPicker clin={rx.clinical} value={rx.clinical.investigations} onChange={(v) => setClin({ investigations: v })} usual={usualTests} patient={rx.patient} />}
              <PrintField scope="notes" label="Clinical notes (private by default)" value={rx.clinical.notes} onChange={(v) => setClin({ notes: v })} on={rx.print.notes} setOn={(b) => update((r) => ({ ...r, print: { ...r.print, notes: b } }))} />
              </fieldset>
            )}
          </Card></div>
          {ortho && <WoundCard rx={rx} update={update} readOnly={!!readOnly} />}
          <ProcedureNotes rx={rx} update={update} readOnly={!!readOnly} />
        </div>
        {liveOpen && <LivePreview rx={rx} onClose={() => setLiveOpen(false)} />}
      </div>
      ) : (
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
        <div className="contents lg:col-span-5 lg:flex lg:flex-col lg:gap-4">
          <div id="rx-patient" className="order-1 scroll-mt-16 rounded-2xl lg:order-none">
          <PatientCard onTemplates={() => setTplPicker(true)} p={p} nextPid={nextPid} readOnly={!!readOnly} setPatient={setPatient} onClear={() => update((r) => ({ ...r, patient: { ...blankRxPatient(), id: uid() }, patientId: '', dismissedWarn: undefined }))} />
          </div>
          <div className="order-2 lg:order-none">
          {ortho && <SiteCard clin={rx.clinical} set={setClin} readOnly={!!readOnly} />}
          </div>
          <div id="rx-complaint" className="order-3 scroll-mt-16 rounded-2xl lg:order-none"><Card className="p-4 lg:p-5">
            <fieldset disabled={readOnly} className="space-y-3">
              <div className="text-sm font-extrabold uppercase tracking-wide text-slate-500">Clinical details</div>
              <div>
                <div className="mb-1 flex items-center justify-between"><span className="lbl !mb-0">Chief complaint</span>
                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500"><input type="checkbox" checked={rx.print.complaint} onChange={(e) => update((r) => ({ ...r, print: { ...r.print, complaint: e.target.checked } }))} /> Print</label></div>
                <textarea aria-label="Chief complaint" className="field min-h-[44px]" rows={2} value={rx.clinical.complaint} onChange={(e) => setClin({ complaint: e.target.value })} placeholder="One per line, e.g. Pain in right knee for 3 months" />
              </div>
              <Field label="Diagnosis"><input list="dx-list" className="field" value={rx.clinical.diagnosis} onChange={(e) => setClin({ diagnosis: e.target.value })} placeholder="Start typing…" />{!readOnly && ortho && <div className="mt-1.5"><ClassifyTool patient={rx.patient} onDiagnosis={(t) => setClin({ diagnosis: rx.clinical.diagnosis.trim() ? `${rx.clinical.diagnosis.trim()} - ${t}` : t })} onNote={(t) => setClin({ notes: rx.clinical.notes.trim() ? `${rx.clinical.notes.trim()}\n${t}` : t })} /></div>}</Field>
              <Field label="Comorbidities (optional)"><input className="field" value={rx.clinical.comorbidities || ''} onChange={(e) => setClin({ comorbidities: e.target.value })} placeholder="e.g. Diabetes, Hypertension, Anaemia" />
                <CondChips value={rx.clinical.comorbidities || ''} onChange={(v) => setClin({ comorbidities: v })} patient={rx.patient} /></Field>
              <datalist id="dx-list">{(ortho ? DX_ALL : []).map((d) => <option key={d} value={d} />)}</datalist>
              {ortho && <div>
                <span className="lbl">Side</span>
                <div className="flex flex-wrap gap-2">{(['Left', 'Right', 'Bilateral', 'N/A'] as Side[]).map((s) => <Chip key={s} active={rx.clinical.side === s || (rx.clinical.side === 'Bilateral' && (s === 'Left' || s === 'Right'))} onClick={() => setClin({ side: nextSide(rx.clinical.side, s) })}>{s}</Chip>)}</div>
              </div>}
              <div id="rx-exam" className="scroll-mt-16 space-y-3 rounded-xl">
                <PrintField scope="exam" label="Examination findings" value={rx.clinical.examination} onChange={(v) => setClin({ examination: v })} on={rx.print.examination} setOn={(b) => update((r) => ({ ...r, print: { ...r.print, examination: b } }))} />
                {!readOnly && isOrtho(settings) && <ExamPicker clin={rx.clinical} value={rx.clinical.examination} onChange={(v) => setClin({ examination: v })} />}
                {!readOnly && isOrtho(settings) && <AssessCard rx={rx} update={update} />}
              </div>
            </fieldset>
          </Card></div>
        </div>

        <div className="contents lg:col-span-7 lg:flex lg:flex-col lg:gap-4">
          <div id="rx-tests" className="order-4 scroll-mt-16 rounded-2xl lg:order-none"><Card className="p-4 lg:p-5">
            <fieldset disabled={readOnly} className="space-y-3">
              <div className="text-sm font-extrabold uppercase tracking-wide text-slate-500">Reports and tests</div>
              {!readOnly && <ReportsCard rx={rx} update={update} />}
              <PrintField label="Investigations advised" value={rx.clinical.investigations} onChange={(v) => setClin({ investigations: v })} on={rx.print.investigations} setOn={(b) => update((r) => ({ ...r, print: { ...r.print, investigations: b } }))} />
              <Field label="Instructions for these tests (optional)"><input className="field" value={rx.clinical.invNote || ''} onChange={(e) => setClin({ invNote: e.target.value })} placeholder="e.g. fasting 8 hours, bring old films" /></Field>
              {!readOnly && pkgs.length > 0 && <div className="flex flex-wrap gap-1.5">{pkgs.map((k) => <Chip key={k.id} onClick={() => setClin({ investigations: addTests(rx.clinical.investigations, k.tests) })}>+ {k.name}</Chip>)}</div>}
              {!readOnly && <TestPicker clin={rx.clinical} value={rx.clinical.investigations} onChange={(v) => setClin({ investigations: v })} usual={usualTests} patient={rx.patient} />}
            </fieldset>
          </Card></div>
          <div className="order-5 lg:order-none">
          <div id="rx-meds" className="scroll-mt-16 rounded-2xl"><Card className="p-4 lg:p-5">
            <div className="mb-3 flex items-center justify-between"><div className="text-sm font-extrabold uppercase tracking-wide text-slate-500">Medicines {rx.items.length > 0 && <span className="ml-1 rounded-full bg-navy px-2 py-0.5 text-xs text-white">{rx.items.length}</span>}</div></div>
            {!readOnly && <MedicineSearch onPick={addMedicine} />}
            {!readOnly && <MedSets sets={settings.medSets || []} items={rx.items} diagnosis={rx.clinical.diagnosis} onApply={applySet} />}
            {!readOnly && usual.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-extrabold uppercase tracking-wide text-slate-500">Usually for this</span>
                {usual.map(({ it, n }) => <Chip key={it.id} tone="teal" onClick={() => update((r) => ({ ...r, items: [...r.items, { ...JSON.parse(JSON.stringify(it)), id: uid() }] }))}>+ {it.brand || it.generic} {it.strength}{n > 1 ? ` ×${n}` : ''}</Chip>)}
              </div>
            )}
            {(topWarn.length > 0 || itemWarnAll.length > 0) && (
              <div className="mt-3 space-y-1.5">
                {[...topWarn, ...itemWarnAll].map((w, i) => <WarnBanner key={i} w={w} onHide={readOnly ? undefined : hideWarn} />)}
              </div>
            )}
            {hiddenCount > 0 && !readOnly && <p className="mt-2 text-xs font-semibold text-slate-500">{hiddenCount} alert{hiddenCount > 1 ? 's' : ''} hidden as not relevant. <button className="font-bold text-brand underline" onClick={() => update((r) => ({ ...r, dismissedWarn: undefined }))}>Show again</button></p>}
            <div className="mt-3 space-y-2.5">
              {rx.items.map((it, i) => (
                <ItemEditor key={it.id} it={it} index={i} total={rx.items.length} open={openItem === it.id} onToggle={() => setOpenItem(openItem === it.id ? null : it.id)}
                  onChange={(n) => update((r) => ({ ...r, items: r.items.map((x) => (x.id === n.id ? n : x)) }))} onRemove={() => removeItem(it)} onMove={(d) => move(i, d)}
                  lang={rx.lang} warnings={itemWarn(it.id)} onHideWarn={hideWarn} readOnly={!!readOnly} caps={settings.layout.genericCaps} nameMode={settings.layout.nameDisplay} weightKg={kidKg} />
              ))}
              {!rx.items.length && <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm font-medium text-slate-500">No medicines yet. Search above, tap a favourite, or open the Library.</div>}
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-slate-500">{disclaimer}</p>
          </Card></div>

          </div>
          <div className="order-6 lg:order-none">
          <div id="rx-advice" className="scroll-mt-16 rounded-2xl"><Card className="p-4 lg:p-5">
            <fieldset disabled={readOnly} className="space-y-3">
              <AdviceSections rx={rx} setClin={setClin} readOnly={readOnly} settings={settings} updateSettings={updateSettings} onType={(e, set) => typeWithShortcuts(e, shortcuts, 'advice', set)} />
              <Field label="General advice and notes">
                <textarea className="field min-h-[110px]" value={rx.clinical.advice.join('\n')} onChange={(e) => typeWithShortcuts(e, shortcuts, 'advice', (v) => setClin({ advice: v.split('\n') }))} placeholder={'Rest\nPhysiotherapy as advised\nHot fomentation'} />
                {!readOnly && ortho && (() => { const all = adviceChips({ use: settings?.adviceUse, builtIn: ADVICE_CHIPS, saved: myAdvice.map((x) => x.en), hidden: settings?.adviceHide }).filter((c) => !rx.clinical.advice.includes(c.text)); return <div className="mt-2 flex flex-wrap gap-1.5">{(advMore ? all : all.slice(0, 6)).map((c) => (
                  <span key={c.text} className={`inline-flex max-w-full items-stretch overflow-hidden rounded-full border text-[13px] font-semibold ${c.kind === 'new' ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-slate-300 bg-white text-slate-700'}`}>
                    <button type="button" className="min-w-0 px-3 py-1.5 text-left" onClick={() => setClin({ advice: [...rx.clinical.advice.filter((l) => l.trim()), c.text] })}>+ {c.text}</button>
                    <button type="button" aria-label={`Remove "${c.text}" from suggestions`} className="border-l border-black/10 px-2 text-slate-400 hover:bg-red-50 hover:text-red-600" onClick={() => { if (c.kind === 'saved') void saveCustomAdvice(myAdvice.filter((x) => x.en.trim() !== c.text)); else updateSettings((st) => { st.adviceHide = [...new Set([...(st.adviceHide || []), c.text])]; }); }}><X size={13} /></button>
                  </span>))}{all.length > 6 && <button type="button" className="rounded-full border border-dashed border-slate-300 px-3 py-1.5 text-[13px] font-bold text-slate-500" onClick={() => setAdvMore(!advMore)}>{advMore ? 'Fewer' : `More (${all.length - 6})`}</button>}</div>; })()}
              </Field>
              <Field label="Tests to bring on next visit (optional)"><input className="field" value={rx.clinical.nextTests || ''} onChange={(e) => setClin({ nextTests: e.target.value })} placeholder="e.g. CBC, ESR" />{!readOnly && <TestChips value={rx.clinical.nextTests || ''} use={settings?.secUse?.tests} onAdd={(v) => setClin({ nextTests: v })} />}</Field>
              <div>
                <span className="lbl">Next visit <span className="text-xs font-semibold normal-case text-slate-400">(medicines run until this day)</span></span>
                <div className="flex flex-wrap items-center gap-2">
                  {FU.map((d) => <Chip key={d} tone="teal" active={rx.followUpDays === d} onClick={() => update((r) => ({ ...r, followUpDays: d, followUpManual: true }))}>{fuLabel(d)}</Chip>)}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <input type="number" min="0" className="field !w-20" value={rx.followUpDays || ''} placeholder="days" onChange={(e) => update((r) => ({ ...r, followUpDays: Number(e.target.value) || 0, followUpManual: true }))} aria-label="Custom follow-up days" />
                  <label className="flex items-center gap-1.5 rounded-xl border border-teal-300 bg-teal-50 px-3 py-2 text-sm font-bold text-teal-800">
                    <CalendarDays size={16} /> Pick date
                    <input type="date" className="w-[7.5rem] bg-transparent text-sm font-bold outline-none" aria-label="Pick next visit date" min={isoDay(rx.visitAt || Date.now())} value={fuDate(rx)} onChange={(e) => { const d = fuDays(e.target.value, rx.visitAt || Date.now()); if (d != null) update((r) => ({ ...r, followUpDays: d, followUpManual: true })); }} />
                  </label>
                </div>
                {rx.followUpDays > 0 && <p className="mt-1.5 text-sm font-bold text-teal-700">Next visit: {new Date(startDay(rx.visitAt || Date.now()) + rx.followUpDays * 86400000).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}</p>}
              </div>
              <details><summary className="cursor-pointer text-xs font-bold text-slate-500">Advanced: QR link on this prescription</summary><div className="mt-2">
              <Field label="QR on prescription: patient education link (optional)" hint="Filled automatically from the diagnosis if your guide site is set. Edit to use a different link for this Rx; clear it for no QR."><input className="field" value={rx.qrUrl ?? (eduUrl(rx, settings?.doctor.eduBase) || settings?.doctor.eduBase || settings?.clinics.find((c) => c.id === rx.clinicId)?.qrUrl || settings?.doctor.qrUrl) ?? ''} onChange={(e) => update((r) => ({ ...r, qrUrl: e.target.value }))} placeholder="Paste a condition-guide link, leave empty for no QR" /></Field>
              </div></details>
            </fieldset>
          </Card></div>
          </div>
          <div className="order-7 space-y-4 lg:order-none">
            <Card className="p-4 lg:p-5"><fieldset disabled={readOnly}>
              <PrintField scope="notes" label="Clinical notes (private by default)" value={rx.clinical.notes} onChange={(v) => setClin({ notes: v })} on={rx.print.notes} setOn={(b) => update((r) => ({ ...r, print: { ...r.print, notes: b } }))} />
            </fieldset></Card>
          {ortho && <WoundCard rx={rx} update={update} readOnly={!!readOnly} />}
          <ProcedureNotes rx={rx} update={update} readOnly={!!readOnly} />
          </div>
        </div>
      </div>
      )}

      {/* sticky action bar */}
      <div className="safe-b fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-3 py-2.5 backdrop-blur md:left-64">
        <div className="mx-auto flex max-w-7xl items-center gap-2">
          {!readOnly ? (
            <>
              <Btn variant="ghost" size="sm" className="hidden sm:inline-flex" onClick={discard}><X size={15} /> Discard</Btn>
              <Btn variant="ghost" size="sm" className="hidden sm:inline-flex" disabled={!hasContent(rx)} onClick={() => setSaveTpl(true)}><Save size={15} /> Save as template</Btn>
              <Btn variant="ghost" size="sm" className="sm:hidden" title="Save as template" aria-label="Save as template" disabled={!hasContent(rx)} onClick={() => setSaveTpl(true)}><Save size={17} /></Btn>
              <span className="mr-auto" />
              <Btn variant="secondary" onClick={() => setPreview(true)}><Eye size={17} /> Preview</Btn>
              <Btn variant="success" onClick={() => setReview(true)}><ShieldCheck size={17} /> Review & finalize</Btn>
            </>
          ) : (
            <><span className="mr-auto" /><Btn onClick={() => setPreview(true)}><Eye size={17} /> View / share PDF</Btn></>
          )}
        </div>
      </div>

      {tplPicker && <TemplatePicker onClose={() => setTplPicker(false)} onPick={pickTemplate} />}
      {preview && <PreviewModal rx={rx} onNext={readOnly ? () => { setPreview(false); nav('/new', { state: { t: Date.now() } }); } : undefined} onClose={() => setPreview(false)} onFinalize={!readOnly ? () => { setPreview(false); setReview(true); } : undefined} />}
      {review && <ReviewModal rx={rx} settings={settings} onClose={() => setReview(false)} onChangeToggles={(t) => update((r) => ({ ...r, toggles: t }))}
        onDone={(done) => { setReview(false); setRx(done); window.history.replaceState(null, '', `#/rx/${done.id}`); setPreview(true); }} />}
      {askDelRx && <DeleteRx rx={rx} onClose={() => setAskDelRx(false)} onDeleted={() => nav(rx.patientId ? `/patients/${rx.patientId}` : '/')} />}
      {saveTpl && <SaveTemplateModal rx={rx} onClose={() => setSaveTpl(false)} />}
    </div>
  );
}

/** one header style for every card: icon, title, small status on the right */
function SectionHead({ icon, title, right, className = '' }: { icon: React.ReactNode; title: string; right?: React.ReactNode; className?: string }) {
  return (
    <div className={`mb-3 flex items-center justify-between gap-2 text-sm font-extrabold uppercase tracking-wide text-slate-500 ${className}`}>
      <span className="flex items-center gap-1.5">{icon}{title}</span>{right}
    </div>
  );
}

/** a medicine that should run until the next visit: not SOS, not a taper, not set by hand */
const needsFuDays = (i: RxItem, d: number) => !i.durManual && !i.useTaper && i.freq !== 'SOS' && (i.duration !== fuDaysFor(i, d) || i.durationUnit !== 'days');
/** Left and Right can both be switched on: the second one makes it Bilateral; tapping one of the two again takes it off */
const nextSide = (cur: Side | undefined, tap: Side): Side => {
  if (tap === 'N/A' || tap === 'Bilateral') return cur === tap ? 'N/A' : tap;
  if (cur === 'Bilateral') return tap === 'Left' ? 'Right' : 'Left';
  if ((cur === 'Left' && tap === 'Right') || (cur === 'Right' && tap === 'Left')) return 'Bilateral';
  return cur === tap ? 'N/A' : tap;
};
const blankRxPatient = (): Patient => ({ id: '', pid: '', name: '', age: '', ageUnit: 'Y', sex: '', phone: '', weight: '', allergies: '', createdAt: Date.now(), updatedAt: Date.now() });

/** a text box change: when ;key + space was just typed, the saved text goes in and the caret stays after it */
function typeWithShortcuts(e: React.ChangeEvent<HTMLTextAreaElement>, list: typeof DEFAULT_SHORTCUTS, scope: ShortcutScope, set: (v: string) => void) {
  const t = e.target; const r = expandShortcut(t.value, t.selectionStart ?? t.value.length, list, scope);
  if (!r) return set(t.value);
  set(r.value); requestAnimationFrame(() => { try { t.setSelectionRange(r.caret, r.caret); } catch { /* ignore */ } });
}
function PrintField({ label, value, onChange, on, setOn, scope }: { label: string; value: string; onChange: (v: string) => void; on: boolean; setOn: (b: boolean) => void; scope?: ShortcutScope }) {
  const list = useSettings()?.shortcuts ?? DEFAULT_SHORTCUTS;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between"><span className="lbl !mb-0">{label}</span>
        <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500"><input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} /> Print</label></div>
      <textarea aria-label={label} className="field min-h-[56px]" rows={2} value={value} onChange={(e) => typeWithShortcuts(e, list, scope || 'all', onChange)} />
    </div>
  );
}

function PatientCard({ onTemplates, p, nextPid, readOnly, setPatient, onClear }: { onTemplates: () => void; p: Patient; nextPid: string; readOnly: boolean; setPatient: (p: Partial<Patient>) => void; onClear: () => void }) {
  return (
    <Card className="p-4 lg:p-5">
      <fieldset disabled={readOnly} className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="text-sm font-extrabold uppercase tracking-wide text-slate-500">Patient</div>
          <div className="flex items-center gap-2"><Badge tone="blue">{p.pid || nextPid || 'P-…'}{!p.pid && ' (new)'}</Badge>
            {p.pid && !readOnly && <button className="flex items-center gap-1 text-xs font-bold text-brand" onClick={onClear}><UserPlus size={13} /> New patient</button>}</div>
        </div>
        <Field label="Patient name *"><input className="field" value={p.name} onChange={(e) => setPatient({ name: e.target.value })} placeholder="Full name" autoComplete="off" /></Field>
        <div className="grid grid-cols-5 gap-2">
          <Field label="Age" className="col-span-5"><AgeInput age={p.age} unit={p.ageUnit} onChange={(v) => setPatient({ ...v, dob: undefined })} compact /></Field>
          <div className="col-span-5"><DobInput block dob={p.dob} onChange={(dob) => setPatient({ dob, ...(ageOnDate(dob) ?? {}) })} /></div>
          <div className="col-span-5"><span className="lbl">Sex</span><div className="flex gap-1.5">{(['Male', 'Female', 'Other'] as const).map((s) => <Chip key={s} className="flex-1 !px-2" active={p.sex === s} onClick={() => setPatient({ sex: s })}>{s}</Chip>)}</div></div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Phone"><input className="field" type="tel" inputMode="tel" value={p.phone} onChange={(e) => setPatient({ phone: e.target.value })} placeholder="Mobile" /></Field>
          <Field label="Weight (kg)"><input className="field" type="number" min="0" inputMode="decimal" value={p.weight} onChange={(e) => setPatient({ weight: e.target.value })} /></Field>
        </div>
        <Field label="Known allergies">
          <input className="field" value={p.allergies} onChange={(e) => setPatient({ allergies: e.target.value })} placeholder="e.g. Penicillin, NSAIDs" />
          <div className="mt-1.5"><Chip tone="teal" active={/^no known/i.test(p.allergies)} onClick={() => setPatient({ allergies: /^no known/i.test(p.allergies) ? '' : 'No known drug allergies' })}>No known allergies</Chip></div>
        </Field>
      </fieldset>
    </Card>
  );
}

function SaveTemplateModal({ rx, onClose }: { rx: Prescription; onClose: () => void }) {
  const toast = useToast();
  const mine = useLiveQuery(() => db.templates.filter((t) => !t.builtIn).toArray(), []) || [];
  const [name, setName] = useState(rx.clinical.diagnosis || '');
  const [withMeds, setWithMeds] = useState(true);
  const same = mine.find((t) => t.name.trim().toLowerCase() === name.trim().toLowerCase());
  const clin = { ...rx.clinical, notes: '', advice: rx.clinical.advice.filter(Boolean) };
  const meds = () => (withMeds ? rx.items.map((i) => ({ ...i, id: uid() })) : []);
  async function save(mode: 'new' | 'update') {
    if (!name.trim()) return;
    const now = Date.now();
    if (mode === 'update' && same) { await db.templates.put({ ...same, clinical: clin, followUpDays: rx.followUpDays, items: meds(), updatedAt: now }); toast(`Template "${same.name}" updated`); onClose(); return; }
    let nm = name.trim(); for (let n = 2; mine.some((t) => t.name.trim().toLowerCase() === nm.toLowerCase()); n++) nm = `${name.trim()} (${n})`;
    await db.templates.put({ id: 'tpl-' + uid(), name: nm, builtIn: false, icon: 'bone', favourite: false, clinical: clin, followUpDays: rx.followUpDays, items: meds(), createdAt: now, updatedAt: now });
    toast('Saved to My Templates'); onClose();
  }
  const diff = same ? [
    `Medicines: ${same.items.length} → ${withMeds ? rx.items.length : 0}`,
    `Advice lines: ${same.clinical.advice.filter(Boolean).length} → ${clin.advice.length}`,
    SECS.some((x) => secGet(same.clinical, x.k) !== secGet(clin, x.k)) ? `Advice boxes: ${SECS.filter((x) => secGet(same.clinical, x.k).trim()).length} → ${SECS.filter((x) => secGet(clin, x.k).trim()).length} filled` : '',
    same.clinical.diagnosis !== clin.diagnosis ? `Diagnosis: ${same.clinical.diagnosis || '-'} → ${clin.diagnosis || '-'}` : '',
    same.followUpDays !== rx.followUpDays ? `Follow-up: ${same.followUpDays} → ${rx.followUpDays} days` : '',
  ].filter(Boolean) : [];
  return (
    <Modal title="Save as my template" onClose={onClose} footer={<ModalFooter><Btn variant="secondary" onClick={onClose}>Cancel</Btn>{same ? <><Btn variant="secondary" onClick={() => save('new')}>Save as new copy</Btn><Btn onClick={() => save('update')}>Update it</Btn></> : <Btn onClick={() => save('new')} disabled={!name.trim()}>Save template</Btn>}</ModalFooter>}>
      <div className="space-y-3">
        <Field label="Template name"><input autoFocus className="field" value={name} onChange={(e) => setName(e.target.value)} /></Field>
        {same && <div className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900"><b>You already have a template called "{same.name}".</b> Update it with this prescription, or keep both?<ul className="mt-1 list-disc pl-5 text-xs font-semibold">{diff.map((d) => <li key={d}>{d}</li>)}</ul></div>}
        <label className="flex items-start gap-2 text-sm font-semibold"><input type="checkbox" className="mt-1" checked={withMeds} onChange={(e) => setWithMeds(e.target.checked)} /> Include the {rx.items.length} medicine(s) with doses (you will still review them on every use)</label>
        <p className="text-xs text-slate-500">Patient details and private clinical notes are never saved into a template.</p>
      </div>
    </Modal>
  );
}
export { FilePlus2 };
