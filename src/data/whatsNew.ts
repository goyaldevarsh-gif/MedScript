/* What's new. Add a new entry at the TOP whenever a user-visible feature ships (date = release day, id unique).
   Plain, short, user-facing English. Never mention internal names or people. */
export type NewsEntry = { id: string; date: string; title: string; items: string[] };

export const WHATS_NEW: NewsEntry[] = [
  { id: '2027-01-02', date: '2027-01-02', title: 'UPI QR on bills, free follow-up, duplicate check', items: [
    'UPI QR: add your UPI ID in Masters → Fees & items. An unpaid bill shows a QR the patient scans to pay you directly. The printed bill and the WhatsApp reminder for pending bills carry it too.',
    'Free follow-up: set a number of days in Masters → Fees & items. A return visit within those days gets no OPD fee on its bill. You can still change any bill.',
    'Adding a patient who is already saved: MedScript now shows the saved patient first, so visits do not get split. A different person on the same phone is one tap away.',
  ] },
  { id: '2027-01-01', date: '2027-01-01', title: 'Two doctors on one prescription, several doctors on one device', items: [
    'Clinic with two doctors: add the other doctor in Settings → Doctor profile. Tap their name while writing a prescription to print it beside yours.',
    'Several doctors on one computer: add each doctor with their own registration, signature and seal, and switch from the bottom of the menu. Each prescription prints the right doctor.',
  ] },
  { id: '2026-12-31', date: '2026-12-31', title: 'Prescription link, invite a doctor, feedback', items: [
    'New "Prescription link" button on a finished prescription: the patient gets a WhatsApp link to a simple page with medicines by time of day (with tick boxes), advice and the next visit date. Needs ClinicQ connected; the link stays open for 90 days.',
    'Invite a doctor: your personal link is in Settings. When a colleague you invited starts, you get one free month.',
    'Send feedback straight from Settings. It reaches us directly, no email app needed.',
    'The What\'s new bell now sits small at the top left, next to the MedScript logo.',
  ] },
  { id: '2026-12-29', date: '2026-12-29', title: 'Welcome tour, automatic backup, privacy', items: [
    'New first-run setup: a guided, skippable walk through your profile, prescription look, language, signature, account, backup, booking QR and install.',
    'New "How MedScript works" tour with a voice-over: patient, prescription, bill, follow-up and online booking in one minute. Replay it from Help.',
    'Automatic Google Drive backup: connect once and MedScript backs up quietly in the background (Settings > Backup).',
    'Privacy and terms are now linked inside the app, and the privacy page explains consent, retention and your rights.',
  ] },
  { id: '2026-12-28', date: '2026-12-28', title: 'Live preview in Settings', items: [
    'Settings shows a live prescription preview as you change the style, colour and details.',
    'The backup reminder now counts Drive backups too and sits at the top.',
  ] },
  { id: '2026-12-27', date: '2026-12-27', title: 'Prescription style and side panel', items: [
    'Choose from 5 prescription styles and 8 colours.',
    'Optional left side panel: your services, special interests, QR codes and appointment number. Off by default.',
    '20 built-in text shortcuts, and Hindi service and interest chips.',
    'The side panel prints in the language of the prescription.',
  ] },
  { id: '2026-12-26', date: '2026-12-26', title: 'Drive backup, new dashboard, faster advice', items: [
    'Google Drive backup: one-tap backup, restore from Drive and a daily reminder.',
    'Dashboard rebuilt: Book Appointment first, highlighted Appointments and Follow-ups, and today\'s work on top.',
    'Advice in seven small boxes with tap-to-add lines, diagnosis packages, most-used memory, templates and Hindi print.',
    'Medicines print in columns: Medicine, Dosage, Timing and duration, Qty. Reports and tests come first on the prescription screen.',
    'Investigations are shown as reviewed and advised, with an instruction line. DOI and MOI for trauma, weekday for weekly medicines, injection route and an SOS instruction.',
    'Dates now follow Indian time for backup names, letters, documents and file names.',
  ] },
  { id: '2026-12-24', date: '2026-12-24', title: 'Quicker everyday work', items: [
    'Global search with Ctrl K or /, Repeat last Rx, and "Next patient" after you finalize.',
    'Patient row menu: Repeat, Bill and WhatsApp, with a follow-up tag.',
    'Mobile bottom bar, Analytics and Reports in tabs, and N and Ctrl+S shortcuts.',
  ] },
  { id: '2026-12-22', date: '2026-12-22', title: 'Prescription fits one page', items: [
    'Up to 10 medicines now fit on one page at a readable size.',
    'The salt name shows under the brand name in the builder, review and PDF.',
    'Remembered doses that look unsafe (for example PPIs after food) are ignored.',
    'The builder has balanced columns and jump chips, and the Dashboard has a Book Appointment button.',
  ] },
  { id: '2026-12-20', date: '2026-12-20', title: 'Analytics and a smarter safety check', items: [
    'Analytics dashboard: OPD numbers, new vs follow-up, top medicines, revenue and outstanding, booking turn-up, and a monthly Excel or PDF report.',
    'Drug safety now checks kidney, liver and child rules, with the evidence shown on every alert.',
    'Saved medicine sets and keyboard-first medicine search make the builder faster.',
    'Dosing and content corrections across common medicines.',
  ] },
];

export const LATEST_NEWS = WHATS_NEW[0].id;
export const fmtNewsDate = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
