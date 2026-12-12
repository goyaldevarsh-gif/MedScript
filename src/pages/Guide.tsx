import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, ChevronDown } from 'lucide-react';
import { Card } from '../components/ui';

/** User guide: plain English, only what the app really does. Same text as the shared "MedScript User Guide" doc. */
interface Sec { id: string; t: string; intro?: string; steps?: string[]; bullets?: string[]; rows?: [string, string][]; note?: string }

export const GUIDE: Sec[] = [
  { id: 'quick', t: 'Start in 3 steps', intro: 'This is all a new doctor needs. The rest of this guide is for later.',
    steps: ['Open MedScript and fill in your name, registration number and clinic when it asks.', 'Settings > Application > Your account: enter your email and a password, press Continue. This one login keeps your data safe, works on every device and turns on appointments.', 'Menu > Booking link & QR: print the QR or send the link on WhatsApp. Patients book, you see them in Appointments.'],
    note: 'Appointments can be switched off in Settings > Application > Your account.' },
  { id: 'what', t: '1. What MedScript is', intro: 'One app for your clinic\'s prescriptions, bills, stock and appointments. It opens in a browser on a laptop or phone. Your patients are only in your account; other doctors never see them.',
    rows: [['MedScript', 'Patients, prescriptions, bills, fees, stock, reports. Kept on your device, and copied to your own private account if you turn on the Your account.'], ['ClinicQ', 'The booking page patients open from the QR or link, and the Appointments list. Holds only name, age, mobile, time, token and reason.'], ['Reception desk (optional)', 'A small page for a receptionist to check patients in. Shows no patient history.']] },
  { id: 'setup', t: '2. One-time setup (about 10 minutes)', intro: 'Do these once, in this order. Help & support ticks each step when it is done.',
    steps: ['Your details: Settings > Doctor profile. Name and registration number print on every prescription.', 'Your clinic: Settings > Clinic profile. Clinic name, address, logo.', 'Signature and seal: Settings > Signature & seal.', 'Your fees: Masters > Fees & items. Enter OPD fee, brace, plaster and procedure charges once; every bill then fills itself.', 'Stock (optional): Stock. Add splints, braces, bandages with count and price.', 'Booking QR: Booking link & QR. Print the poster for the wall, or send the link on WhatsApp.', 'Appointments sign-in: Appointments. Sign in once with the ClinicQ staff login for your clinic (your MedScript contact gives you this).', 'Phone and laptop together (optional): Settings > Application > Your account. Sign in on every device you use.', 'First backup: Settings > Backup & restore. Download a backup and keep it safe.'] },
  { id: 'daily', t: '3. Every patient: the daily workflow', intro: 'Open Appointments. Each patient is one card, and the card always shows the next step as one button.',
    steps: ['Booked: patients who booked by QR or link are already listed. To add one yourself press New appointment.', 'Arrived: press it when the patient reaches the clinic.', 'Start prescription: opens a prescription for that patient. Add diagnosis, medicines, advice, then Review & finalize.', 'Create bill: appears once the prescription is final. Fees and stock items fill in by themselves.', 'Paid or Due: the card shows Paid, or what is still due. Press it to take payment.', 'Seen: the booking turns to Seen on its own when the prescription is final.'],
    note: 'Walk-in with no appointment: use New Prescription in the menu. On a Booked card you can also Move (change time) or Cancel; a WhatsApp message to the patient is then one tap away.' },
  { id: 'book', t: '4. How patients book with the QR or link', intro: 'Patients book on their own phone. They install nothing and do not need MedScript.',
    steps: ['Scan the QR on the wall, or open the link you sent on WhatsApp.', 'Sign in once with the mobile number and an OTP (a code by SMS). Choose doctor, OPD or Dressing, date and a free slot. Full slots are not offered. If someone takes a slot a moment earlier, the patient picks another.', 'Confirm name and age, then book.', 'The patient gets a token number. It is saved in the ClinicQ cloud at once, even if your laptop is off.', 'It appears in your Appointments as Booked.'],
    note: 'Appointments you add or move yourself use the same list, so the patient page shows those slots as taken. A patient can cancel from their phone; the card then shows Cancelled. On the day, after you press Arrived, the patient\'s phone shows their queue number and how many are ahead.' },
  { id: 'rx', t: '5. Prescriptions', intro: 'Start from an appointment card, or New Prescription in the menu.',
    bullets: ['Patient: details come from the appointment. A saved patient is found by mobile number.', 'Diagnosis and medicines: type or pick from your lists. My Templates holds ready-made sets. Favourite medicines are set in Settings.', 'Assessment: opens with only what that diagnosis needs. Tap the + chips to add more. It prints only if you switch printing on.', 'Advice: pick chips or type your own. Lines you type come back as chips next time.', 'Drug safety checks: warns about allergy and interaction problems before you finalize. Choose the checks in Settings > Drug safety checks.', 'Review & finalize: locks the prescription so the record stays true. Then print it or share the PDF on WhatsApp.', 'To change a finalized prescription: open the patient, press the copy icon, edit the copy, finalize again.', 'Delete: bin icon, Continue, tick the confirmation, confirm. Undo shows for a few seconds.', 'Language: Settings > Default language (English or Hindi).'] },
  { id: 'bill', t: '6. Billing, fees and stock', bullets: ['Make a bill: Create bill on the appointment card, or Billing > new bill. It can hold OPD fee, medicines, braces and stock items, plaster, procedures, surgery and other charges.', 'Fees: set once in Masters > Fees & items. If clinics charge differently, pick the clinic at the top and change only what differs. A rate you type on a bill is remembered.', 'Payment: Cash, UPI, Card or Other. Part payments are allowed and the bill shows what is still due. Bills can be back-dated and payments refunded.', 'Stock: add items with count, low-stock number and price. Add one to a bill with Brace / stock item. The count goes down when the bill is saved and back up if the bill is cancelled or changed. Items at or below the low number are flagged. Medicines on a prescription are not stock items.', 'Reports: Billed, Collected and Pending for a day or range, split by type, payment mode and who referred the patient.'] },
  { id: 'msg', t: '7. Follow-ups and WhatsApp messages', intro: 'Every message opens in WhatsApp with the text already written. You only press send. Nothing goes out by itself.',
    rows: [['New patient added', 'Tick "Open a welcome WhatsApp" when saving, or press Welcome on the patient page.'], ['Appointment booked', 'The prompt after booking, or the message icon on the card.'], ['Appointment moved or cancelled', 'The prompt after you move or cancel.'], ['Follow-up due', 'Remind on the Dashboard follow-up list.'], ['Finished prescription', 'The PDF share button on the prescription.']],
    note: 'Messages carry only who, where and when, never a diagnosis, apart from the prescription PDF you choose to send.' },
  { id: 'desk', t: '8. Reception desk (optional)', intro: 'Only if a receptionist checks patients in. If you work alone, skip this.',
    steps: ['Settings > Application > Reception desk: switch it on.', 'Press Copy link and send it to the receptionist\'s phone. Anyone with the link can use the desk, so share it only with staff.', 'The receptionist adds each arriving patient: name, age, mobile, reason.', 'On your Dashboard, Waiting at reception lists them. Press one to open a prescription with the details filled.'],
    note: 'The desk shows no prescriptions or medical history.' },
  { id: 'sync', t: '9. Using phone and laptop together', intro: 'By default data stays on the device where you made it, so a second device starts empty. To share it:',
    steps: ['On every device open Settings > Application > Your account.', 'Sign in with the same email and password.', 'Press Sync now. Patients, prescriptions, bills, fees, stock, templates, logo and signature then match on both devices.'],
    note: 'Data goes only to your own account. The first time two devices meet nothing is deleted; both sides are kept. After that the newest change wins. If two devices change the stock count within the same minute, one change can overwrite the other. The Appointments list is separate and works on any device after the ClinicQ sign-in.' },
  { id: 'safe', t: '10. Backup and safety', bullets: ['Backup: Settings > Backup & restore > download. Do it every week and keep the file somewhere safe. To move to a new device, restore it there.', 'Privacy: patient records stay on your devices and in your own account. The ClinicQ cloud holds only name, age, mobile, time, token and reason.', 'One ClinicQ login belongs to one clinic. To switch clinic, sign out and sign in with the other clinic\'s login.', 'An appointment needs the patient\'s 10-digit mobile number.', 'The app updates itself. If a new feature is missing, close the app fully and open it again.', 'Install: Android Chrome menu > Install app. iPhone Safari Share > Add to Home Screen.'] },
  { id: 'map', t: '11. Where to find things (menu map)',
    rows: [['Clinic > Dashboard', 'Today\'s patients, follow-ups due, waiting at reception'], ['Clinic > New Prescription', 'Prescription for a walk-in'], ['Clinic > Appointments', 'Daily hub: Booked, Arrived, Prescription, Bill, Paid'], ['Clinic > Patients', 'Search a patient, history, Welcome'], ['Money & stock > Billing', 'Bills, payments, refunds'], ['Money & stock > Reports', 'Billed, Collected, Pending'], ['Money & stock > Stock', 'Items, counts, low-stock flags'], ['Set up > Booking link & QR', 'Patient booking link and poster'], ['Set up > Masters', 'Fees & items, Test packages, My advice lines'], ['Set up > My Templates', 'Ready-made prescription sets'], ['Set up > Settings', 'Profile, clinic, signature, layout, language, backup, Your account, reception desk'], ['Set up > Help & support', 'Setup checklist, answers, contact']],
    note: 'Menu groups open and close. Money & stock and Set up are closed at first; tap the group name.' },
  { id: 'faq', t: '12. Common questions',
    bullets: ['Expected appointment is missing: check you are signed in to the right clinic and the date is correct.', '"Mobile number needed": enter the patient\'s 10-digit mobile.', 'A slot shows full: pick another time or move another patient first.', 'Mistake in a finalized prescription: duplicate it as a draft, fix it, finalize again.', 'Phone is empty: sign in to Your account on that phone and press Sync now.', 'WhatsApp opens but nothing sends: expected, press send yourself.', 'Need help: Help & support > Question, Problem or Idea > Email (goes to orthovault1@gmail.com).', 'To test safely add a patient named "TEST Patient", try the whole flow, then delete it.'] },
];

export default function Guide() {
  const [open, setOpen] = useState<string>('daily');
  return (
    <div className="mx-auto max-w-2xl space-y-3 p-4 pb-10">
      <h1 className="flex items-center gap-2 text-2xl font-extrabold"><BookOpen size={24} /> User guide</h1>
      <p className="text-sm text-slate-600">Start with 3, the daily workflow. Tap a heading to open it. Questions? <Link to="/help" className="font-bold text-teal-700 underline">Help & support</Link></p>
      {GUIDE.map((s) => {
        const on = open === s.id;
        return (
          <Card key={s.id} className="p-0">
            <button className="flex w-full items-center justify-between gap-2 px-3 py-3 text-left text-sm font-extrabold" aria-expanded={on} onClick={() => setOpen(on ? '' : s.id)}>
              {s.t}<ChevronDown size={16} className={on ? 'rotate-180' : ''} />
            </button>
            {on && (
              <div className="space-y-2 border-t border-slate-100 px-3 py-3 text-sm leading-relaxed text-slate-700">
                {s.intro && <p>{s.intro}</p>}
                {s.steps && <ol className="list-decimal space-y-1 pl-5">{s.steps.map((x) => <li key={x}>{x}</li>)}</ol>}
                {s.bullets && <ul className="list-disc space-y-1 pl-5">{s.bullets.map((x) => <li key={x}>{x}</li>)}</ul>}
                {s.rows && <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">{s.rows.map(([a, b]) => <div key={a} className="grid gap-0.5 px-2 py-1.5 sm:grid-cols-[11rem_1fr]"><b>{a}</b><span>{b}</span></div>)}</div>}
                {s.note && <p className="rounded-lg bg-slate-50 px-2 py-1.5 text-slate-600">{s.note}</p>}
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}
