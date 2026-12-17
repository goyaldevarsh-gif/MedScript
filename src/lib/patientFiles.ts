import { db } from './db';
import { toISODate, uid } from './util';
import type { DocKind, PatientFile } from './types';

export const KINDS: { k: DocKind; label: string }[] = [{ k: 'xray', label: 'X-ray' }, { k: 'mri', label: 'MRI' }, { k: 'ct', label: 'CT' }, { k: 'report', label: 'Report' }, { k: 'photo', label: 'Photo' }, { k: 'other', label: 'Other' }];
export const MAX_PDF = 15 * 1024 * 1024;
export const kindLabel = (k: DocKind) => KINDS.find((x) => x.k === k)?.label || 'Other';
/** a guess from the file name: "knee_xray.jpg" -> X-ray */
export function guessKind(name: string): DocKind { const n = name.toLowerCase(); return /x-?ray|xr\b|radiograph/.test(n) ? 'xray' : /mri/.test(n) ? 'mri' : /\bct\b|ct-?scan/.test(n) ? 'ct' : /report|lab|blood|test/.test(n) ? 'report' : /\.(jpe?g|png|webp|heic)$/.test(n) ? 'photo' : 'other'; }

/** photos are shrunk (long side 2200 px, JPEG) so a patient's scans do not fill the phone; PDFs are kept as they are */
async function shrink(f: File): Promise<Blob> {
  if (!/^image\//.test(f.type) || f.type === 'image/gif') return f;
  try {
    const bmp = await createImageBitmap(f); const sc = Math.min(1, 2200 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    const out: Blob | null = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.88));
    return out && out.size < f.size ? out : f;
  } catch { return f; }
}
export async function addFiles(patientId: string, files: File[]): Promise<{ added: number; skipped: string[] }> {
  const skipped: string[] = []; let added = 0;
  for (const f of files) {
    const img = /^image\//.test(f.type), pdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
    if (!img && !pdf) { skipped.push(`${f.name} (only photos and PDFs)`); continue; }
    if (pdf && f.size > MAX_PDF) { skipped.push(`${f.name} (PDF over 15 MB)`); continue; }
    const blob = pdf ? f : await shrink(f);
    const row: PatientFile = { id: uid(), patientId, name: f.name || 'document', kind: guessKind(f.name), mime: blob.type || (pdf ? 'application/pdf' : 'image/jpeg'), size: blob.size, date: toISODate(new Date()), note: '', blob, addedAt: Date.now() };
    await db.files.put(row); added++;
  }
  return { added, skipped };
}
export const updateFile = (id: string, patch: Partial<Pick<PatientFile, 'kind' | 'date' | 'note' | 'name'>>) => db.files.update(id, patch);
export const removeFile = (id: string) => db.files.delete(id);
export const sizeText = (n: number) => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
