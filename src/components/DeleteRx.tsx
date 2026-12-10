import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { deleteRx } from '../lib/db';
import type { Prescription } from '../lib/types';
import { Btn, Modal, useToast } from './ui';

/** Two steps on purpose: first the question, then a tick that says "I really want to delete". Undo for 9 seconds after. */
export default function DeleteRx({ rx, onClose, onDeleted }: { rx: Prescription; onClose: () => void; onDeleted?: () => void }) {
  const toast = useToast();
  const [step, setStep] = useState<1 | 2>(rx.status === 'draft' ? 2 : 1);
  const [sure, setSure] = useState(false);
  const final = rx.status === 'final';
  const label = `${final ? rx.rxNo : 'Draft'} · ${rx.patient.name || 'Unnamed'}${rx.clinical.diagnosis ? ' · ' + rx.clinical.diagnosis : ''}`;
  const go = async () => {
    const undo = await deleteRx(rx); onClose(); onDeleted?.();
    toast('Prescription deleted', { action: { label: 'Undo', onClick: () => { void undo().then(() => toast('Prescription restored')); } }, ms: 9000 });
  };
  return (
    <Modal title="Delete prescription?" onClose={onClose} footer={
      <div className="flex gap-2 [&>button]:flex-1 sm:justify-end sm:[&>button]:flex-none">
        <Btn variant="secondary" onClick={onClose}>Keep it</Btn>
        {step === 1 ? <Btn variant="danger" onClick={() => setStep(2)}>Continue</Btn> : <Btn variant="danger" disabled={!sure} onClick={go}><Trash2 size={15} /> Delete for good</Btn>}
      </div>}>
      <div className="space-y-3 text-sm text-slate-700">
        <p className="rounded-xl bg-slate-100 px-3 py-2 font-bold">{label}</p>
        {step === 1 && <p>{final ? 'This prescription is already finalized and may have been given to the patient. Deleting removes it from this device.' : 'This draft will be removed.'}</p>}
        {step === 2 && <>
          {final && <p className="rounded-xl bg-amber-50 px-3 py-2 font-semibold text-amber-900">Finalized prescriptions are medical records. A copy already sent to OrthoVault or the patient stays with them.</p>}
          <label className="flex cursor-pointer items-start gap-2 font-bold"><input type="checkbox" className="mt-1 h-4 w-4" checked={sure} onChange={(e) => setSure(e.target.checked)} /> Yes, I really want to delete this prescription.</label>
        </>}
      </div>
    </Modal>
  );
}
