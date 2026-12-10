import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { uid } from './util';

export interface TestPackage { id: string; name: string; tests: string }
export interface CustomAdvice { id: string; en: string; hi: string }
const get = async <T,>(key: string, d: T): Promise<T> => ((await db.settings.get(key))?.value as T) ?? d;
export const usePackages = () => useLiveQuery(() => get<TestPackage[]>('packages', []), []) || [];
export const useCustomAdvice = () => useLiveQuery(() => get<CustomAdvice[]>('advicex', []), []) || [];
export const savePackages = (v: TestPackage[]) => db.settings.put({ key: 'packages', value: v });
export const saveCustomAdvice = (v: CustomAdvice[]) => db.settings.put({ key: 'advicex', value: v });
export const newId = uid;
/** append tests to the investigations text without repeating any */
export function addTests(cur: string, tests: string): string {
  const have = cur.split(/[,;\n]/).map((x) => x.trim().toLowerCase()).filter(Boolean);
  const add = tests.split(/[,;\n]/).map((x) => x.trim()).filter((x) => x && !have.includes(x.toLowerCase()));
  return [cur.trim().replace(/[,;]\s*$/, ''), ...add].filter(Boolean).join(', ');
}
