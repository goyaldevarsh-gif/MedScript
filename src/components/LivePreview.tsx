import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Prescription } from '../lib/types';
import PdfPreview from './PdfPreview';
import { buildPdf } from '../lib/pdf';
import { makeSnapshot } from '../lib/snapshot';
import { getSettings } from '../lib/db';


/** Draft prescription as it will print, rebuilt a moment after you stop typing. Shown on wide screens only. */
export default function LivePreview({ rx, onClose }: { rx: Prescription; onClose: () => void }) {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [pages, setPages] = useState(1);
  const final = rx.status === 'final';
  useEffect(() => {
    let gone = false;
    const t = setTimeout(async () => {
      try {
        const snap = final && rx.doctorSnapshot ? rx.doctorSnapshot : makeSnapshot(await getSettings(), rx.clinicId, rx.coDoctorIds);
        const r = await buildPdf(rx, snap, { draft: !final, showLogo: rx.toggles.logo, showSignature: rx.toggles.signature, showStamp: rx.toggles.stamp });
        if (!gone) { setBlob(r.blob); setPages(r.pages); }
      } catch (e) { console.error(e); }
    }, 900);
    return () => { gone = true; clearTimeout(t); };
  }, [rx, final]);
  return (
    <aside aria-label="Live preview" className="hidden 2xl:sticky 2xl:top-44 2xl:block">
      <div className="rounded-2xl border border-slate-300 bg-white p-3 shadow-sm">
        <div className="mb-2 flex items-center justify-between">
          <div className="text-sm font-extrabold uppercase tracking-wide text-slate-500">Live preview</div>
          <button type="button" onClick={onClose} aria-label="Close preview" className="text-slate-500 hover:text-slate-800"><X size={16} /></button>
        </div>
        <>
            <div className="scroll-thin max-h-[calc(100vh-14rem)] overflow-y-auto rounded-lg bg-slate-100 p-2"><PdfPreview blob={blob} /></div>
            <p className="mt-2 text-center text-[11px] font-semibold text-slate-500">Draft · {pages} page{pages > 1 ? 's' : ''} · updates as you type</p>
        </>
      </div>
    </aside>
  );
}
