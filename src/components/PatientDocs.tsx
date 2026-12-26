import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { FileText, ImagePlus, Trash2, X } from 'lucide-react';
import { db } from '../lib/db';
import { addFiles, KINDS, kindLabel, removeFile, sizeText, updateFile } from '../lib/patientFiles';
import type { DocKind, PatientFile } from '../lib/types';
import { Btn, Modal, useToast } from './ui';
import { toISODate } from '../lib/util';

/** The doctor's own folder for one patient: X-rays, MRI, CT, reports. Not on the prescription, not shared. */
export default function PatientDocs({ patientId }: { patientId: string }) {
  const toast = useToast(); const input = useRef<HTMLInputElement>(null);
  const files = useLiveQuery(() => db.files.where('patientId').equals(patientId).toArray().then((a) => a.sort((x, y) => y.date.localeCompare(x.date) || y.addedAt - x.addedAt)), [patientId]) || [];
  const [view, setView] = useState<PatientFile | null>(null); const [busy, setBusy] = useState(false);
  async function pick(list: FileList | null) {
    if (!list?.length) return; setBusy(true);
    try { const r = await addFiles(patientId, [...list]); if (r.added) toast(`${r.added} document${r.added > 1 ? 's' : ''} added`); if (r.skipped.length) toast(`Not added: ${r.skipped.join(', ')}`, { tone: 'err', ms: 7000 }); }
    catch { toast('Could not save. The phone may be out of space.', { tone: 'err' }); }
    setBusy(false);
  }
  return (
    <div>
      <div className="mb-2 flex items-center gap-2"><div className="mr-auto text-sm font-extrabold uppercase tracking-wide text-slate-500">Documents ({files.length})</div>
        <input ref={input} type="file" multiple accept="image/*,application/pdf" hidden onChange={(e) => { pick(e.target.files); e.target.value = ''; }} />
        <Btn size="sm" variant="secondary" disabled={busy} onClick={() => input.current?.click()}><ImagePlus size={15} /> {busy ? 'Saving…' : 'Add X-ray / MRI / report'}</Btn></div>
      {files.length === 0 ? <div className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-500">Keep this patient's X-rays, MRI, CT or reports here for your own reference. They are never printed on the prescription. Photos and PDFs only.</div> : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{files.map((f) => <Thumb key={f.id} f={f} onOpen={() => setView(f)} />)}</div>)}
      {files.length > 0 && <div className="mt-1.5 text-[11px] text-slate-500">Documents stay on this device. They are not in the backup file or the cross-device sync.</div>}
      {view && <Viewer f={view} onClose={() => setView(null)} />}
    </div>
  );
}
function useUrl(b: Blob) { const [u, setU] = useState(''); useEffect(() => { const x = URL.createObjectURL(b); setU(x); return () => URL.revokeObjectURL(x); }, [b]); return u; }
function Thumb({ f, onOpen }: { f: PatientFile; onOpen: () => void }) {
  const isImg = f.mime.startsWith('image/'); const url = useUrl(f.blob);
  return (
    <button type="button" onClick={onOpen} className="overflow-hidden rounded-xl border border-slate-200 bg-white text-left hover:border-brand">
      <div className="flex h-24 items-center justify-center bg-slate-100">{isImg && url ? <img src={url} alt={f.name} className="h-full w-full object-cover" /> : <FileText size={32} className="text-slate-400" />}</div>
      <div className="p-2"><div className="truncate text-xs font-extrabold">{kindLabel(f.kind)} · {f.date}</div><div className="truncate text-[11px] text-slate-500">{f.note || f.name}</div></div>
    </button>
  );
}
function Viewer({ f, onClose }: { f: PatientFile; onClose: () => void }) {
  const url = useUrl(f.blob); const isImg = f.mime.startsWith('image/'); const [note, setNote] = useState(f.note); const [name, setName] = useState(f.name);
  const live = useLiveQuery(() => db.files.get(f.id), [f.id]) ?? f; const [ask, setAsk] = useState(false);
  const patch = useMemo(() => (p: Parameters<typeof updateFile>[1]) => updateFile(f.id, p), [f.id]);
  return (
    <Modal title={<span className="flex items-center gap-2">{kindLabel(live.kind)} · {live.date}</span>} onClose={onClose} wide
      footer={<div className="flex items-center justify-between gap-2">{ask ? <div className="flex items-center gap-2 text-sm font-semibold">Delete this document? <Btn size="sm" variant="danger" onClick={async () => { await removeFile(f.id); onClose(); }}>Yes, delete</Btn><Btn size="sm" variant="secondary" onClick={() => setAsk(false)}>No</Btn></div> : <Btn size="sm" variant="danger" onClick={() => setAsk(true)}><Trash2 size={14} /> Delete</Btn>}
        <div className="flex gap-2">{url && <a className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-bold" href={url} target="_blank" rel="noreferrer">Open full size</a>}<Btn size="sm" variant="secondary" onClick={onClose}><X size={14} /> Close</Btn></div></div>}>
      <div className="space-y-3">
        <div className="flex max-h-[55vh] items-center justify-center overflow-auto rounded-xl bg-slate-900">{isImg ? <img src={url} alt={live.name} className="max-h-[55vh] max-w-full object-contain" /> : <iframe title={live.name} src={url} className="h-[55vh] w-full bg-white" />}</div>
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="block"><span className="lbl">Type</span><select className="field" value={live.kind} onChange={(e) => patch({ kind: e.target.value as DocKind })}>{KINDS.map((k) => <option key={k.k} value={k.k}>{k.label}</option>)}</select></label>
          <label className="block"><span className="lbl">Date of study</span><input type="date" className="field" value={live.date} max={toISODate(new Date())} onChange={(e) => e.target.value && patch({ date: e.target.value })} /></label>
          <label className="block"><span className="lbl">File name</span><input className="field" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && patch({ name: name.trim() })} /></label>
        </div>
        <label className="block"><span className="lbl">Your note (private)</span><textarea className="field min-h-[64px]" value={note} placeholder="e.g. Pre-op, 3 months post ORIF, healed" onChange={(e) => setNote(e.target.value)} onBlur={() => patch({ note })} /></label>
        <div className="text-[11px] text-slate-500">{sizeText(live.size)}</div>
      </div>
    </Modal>
  );
}
