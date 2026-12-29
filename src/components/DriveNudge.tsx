import { useEffect, useState } from 'react';
import { Cloud } from 'lucide-react';
import { driveBackupNow, driveMsg, hasDriveToken } from '../lib/drive';
import { useSettings } from '../lib/db';
import { Btn, useToast } from './ui';

/** once a day, when the app is opened: backs up by itself if Google permission is still fresh, otherwise a one-tap reminder */
export default function DriveNudge() {
  const s = useSettings(); const toast = useToast();
  const [hide, setHide] = useState(() => { try { return sessionStorage.getItem('ms_drive_later') === '1'; } catch { return false; } });
  const [busy, setBusy] = useState(false);
  const due = !!s && (s.driveRemind === true || s.driveAuto === true) && !!s.ovEmail && Date.now() - (s.driveBackupAt || 0) > 20 * 3600 * 1000;
  useEffect(() => {
    if (due && (hasDriveToken() || s?.driveAuto)) driveBackupNow(false).then(() => toast('Backed up to Google Drive')).catch(() => {});
  }, [due]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!due || hide || hasDriveToken()) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-semibold text-sky-900">
      <Cloud size={18} /> <span className="mr-auto">Daily Google Drive backup is due.</span>
      <Btn size="sm" disabled={busy} onClick={async () => { setBusy(true); try { await driveBackupNow(); toast('Backed up to Google Drive'); } catch (e) { toast(driveMsg(e), { tone: 'err', ms: 7000 }); } setBusy(false); }}>{busy ? 'Backing up…' : 'Back up now'}</Btn>
      <Btn size="sm" variant="secondary" onClick={() => { try { sessionStorage.setItem('ms_drive_later', '1'); } catch { /* ignore */ } setHide(true); }}>Later</Btn>
    </div>
  );
}
