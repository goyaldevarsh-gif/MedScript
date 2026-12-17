/* Pure rules for syncing the key/value rows kept next to the settings: fees, stock, packages, advice, booking links.
   On the very first meeting of two devices nothing is thrown away: both sides' entries are kept and this device wins a clash.
   After that the newest edit wins, like every other record. */
export const K_KEYS = ['stock', 'prices', 'pricenames', 'packages', 'advicex', 'bookbase', 'bookids', 'fuout'] as const;
export const isKKey = (k: string) => (K_KEYS as readonly string[]).includes(k);

const byId = (v: unknown): v is { id: string }[] => Array.isArray(v) && v.every((x) => x && typeof x === 'object' && 'id' in x);
export function mergeFirst(local: unknown, remote: unknown): unknown {
  if (local == null || local === '') return remote;
  if (remote == null || remote === '') return local;
  if (byId(local) && byId(remote)) { const ids = new Set(local.map((x) => x.id)); return [...local, ...remote.filter((x) => !ids.has(x.id))]; }
  if (typeof local === 'object' && typeof remote === 'object' && !Array.isArray(local) && !Array.isArray(remote)) return { ...(remote as object), ...(local as object) };
  return local;
}
