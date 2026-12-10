import { useLiveQuery } from 'dexie-react-hooks';
import { Trash2 } from 'lucide-react';
import { db, deletePatientCascade } from '../lib/db';
import type { Patient } from '../lib/types';
import { Btn, Modal, useToast } from './ui';

/** One clear question, one button. Nothing to type; Undo stays on screen for a few seconds after. */
export default function DeletePatient({ p, onClose, onDeleted }: { p: Patient; onClose: () => void; onDeleted?: () => void }) {
  const toast = useToast();
  const rxs = useLiveQuery(() => db.prescriptions.where('patientId').equals(p.id).toArray(), [p.id]) || [];
  const finals = rxs.filter((r) => r.status === 'final').length;
  const go = async () => {
    const r = await deletePatientCascade(p);
    onClose(); onDeleted?.();
    toast(`${p.name} deleted`, { action: { label: 'Undo', onClick: () => { void r.restore().then(() => toast('Patient restored')); } }, ms: 9000 });
  };
  return (
    <Modal title={`Delete ${p.name}?`} onClose={onClose} footer={<div className="flex gap-2 [&>button]:flex-1 sm:justify-end sm:[&>button]:flex-none"><Btn variant="secondary" onClick={onClose}>Keep</Btn><Btn variant="danger" onClick={go}><Trash2 size={15} /> Delete</Btn></div>}>
      <div className="space-y-2 text-sm text-slate-700">
        <p>This removes the patient and {rxs.length === 0 ? 'no prescriptions' : `${rxs.length} prescription${rxs.length === 1 ? '' : 's'}`}{finals > 0 ? <> (<b>{finals} finalized</b>)</> : ''} from this device. You get 9 seconds to Undo.</p>
        {finals > 0 && <p className="rounded-xl bg-amber-50 px-3 py-2 font-semibold text-amber-900">Finalized prescriptions are medical records. Take a backup first if you may need them.</p>}
      </div>
    </Modal>
  );
}
