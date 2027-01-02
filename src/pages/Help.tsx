import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, ChevronDown, Copy, LifeBuoy, Mail, MessageCircle, Search } from 'lucide-react';
import { db, useSettings } from '../lib/db';
import { sendSupport } from '../lib/support';
import { cqWho } from '../lib/clinicq';
import { Btn, Card } from '../components/ui';
import { cx } from '../lib/util';

declare const __BUILD__: string;

interface Q { g: string; q: string; a: string }
/** Plain answers to what people ask most. Only things the app really does. */

export const FAQ: Q[] = [
  { g: 'Getting started', q: 'How do I make a prescription quickly?', a: 'New Prescription → pick the patient (or add one) → type the diagnosis → add medicines from your templates or chips → Finalize. Each finished prescription can be shared as a PDF on WhatsApp.' },
  { g: 'Getting started', q: 'I do not see a new feature or my change', a: 'Close the app completely (swipe it away) and open it again. The app updates itself in the background and shows the new version on the next open.' },
  { g: 'Getting started', q: 'How do I put it on my phone like an app?', a: 'Android Chrome: menu → Install app. iPhone Safari: Share → Add to Home Screen. After that it opens full screen and works without internet.' },
  { g: 'Prescriptions', q: 'Can I edit a prescription after finalizing?', a: 'A finalized prescription is locked so the record stays true. Open the patient, tap the copy icon on that prescription ("Duplicate as draft"), change what you need and finalize the new one.' },
  { g: 'Prescriptions', q: 'How do I delete a prescription or a patient?', a: 'Prescription: tap the bin icon, press Continue, tick "Yes, I really want to delete" and confirm. Patient: bin icon in the Patients list or on the patient page. Both show an Undo for a few seconds.' },
  { g: 'Prescriptions', q: 'What is the Assessment card?', a: 'Power, sensation, 2PD, pain VAS, range of motion, outcome score and surgery date for the visit. It shows only what the diagnosis needs (hand shows 2PD, knee shows power). Tap "+ Power", "+ Sensation" or "+ Score" to add more. It prints only if you switch print on.' },
  { g: 'Prescriptions', q: 'A patient is back. What can I do quickly?', a: 'Open New Prescription for that patient. The Last visit card shows how the last visit went and where each medicine course stands. Press Continue same treatment to copy the diagnosis, advice and medicines, or Full summary to read all earlier visits in one place. Next visit has a calendar: press Pick date.' },
  { g: 'Prescriptions', q: 'What is the Full summary button?', a: 'It opens every earlier visit of this patient in one list: diagnosis, complaint, examination, assessment, medicines, advice, tests and follow-up, plus allergies, surgery and the pain / score trend. Copy puts it on the clipboard. It is for you only and is never printed.' },
  { g: 'Prescriptions', q: 'How do I see if the patient is getting better?', a: 'In the Assessment card record pain VAS, an outcome score or range of motion in degrees. At the next visit, if the same measure was recorded before, a small line shows the change (for example Knee flexion ROM 90 to 120, better). Nothing shows when only one visit has it.' },
  { g: 'Prescriptions', q: 'The prescription page is long. How do I get to the medicines quickly?', a: 'Use the buttons at the top of the New prescription page: Patient, Clinical, Medicines, Advice and Tests. They stay in view while you scroll. Tap one and the page moves to that part.' },
  { g: 'Prescriptions', q: 'Can a template add my medicines too?', a: 'Yes. My Templates > pencil on any template > Medicines: search a medicine, set the dose, how often and how long, then Save template. Every time you use that template those medicines are added to the prescription and you can still change them there. Starter templates come with no medicines until you add yours. Reset to default on a starter removes the medicines you added.' },
  { g: 'Prescriptions', q: 'How do I add a usual group of medicines in one tap?', a: 'Add the medicines and set their doses, then tap "Save these as a set" under the medicine search and give it a name. The set is saved with the diagnosis, so it is suggested first when you see that diagnosis again. Tap its chip to add all the medicines at once; medicines already on the prescription are skipped. Always check the doses after applying a set. Use Manage to delete a set.' },
  { g: 'Prescriptions', q: 'How do I write a medicine that is taken on one day of the week, like methotrexate?', a: 'Open the medicine, set How often to Weekly and tap the day (Sun to Sat). The prescription prints Weekly, every Sun, and the patient instruction says every Sunday in English and Hindi. For days like Monday, Wednesday and Friday, choose Custom and tap those days. The quantity is worked out from the number of days.' },
  { g: 'Prescriptions', q: 'Where do I write the date and mechanism of injury (DOI and MOI)?', a: 'In the Site card, tap Trauma. DOI (date of injury) and MOI (mechanism, with quick chips like RTA or Fall from height) appear. They print under the Trauma tick with how many days ago, and carry over to the next visit.' },
  { g: 'Prescriptions', q: 'How do I write an injection or an as-needed (SOS) medicine properly?', a: 'For an injection, pick the route (IM, IV, SC, intra-articular) right under the frequency. It prints under Dosage and in the patient line, and authorising is blocked until a route is set. For SOS, tap what it is for (pain, fever and so on), set the maximum doses per day and the gap between doses. The line then reads: only if needed for pain, at least 6 hours between doses, up to 3 times a day.' },
  { g: 'Prescriptions', q: 'Which duplicate and overlap alerts does the app give?', a: 'The same medicine added twice (red), the same active ingredient in two different medicines, two NSAIDs together (red), and two different muscle relaxants together (amber). They are shown in Review before authorising, and you tick to confirm after you have checked. Nothing is removed for you.' },
  { g: 'Booking & desk', q: 'Where do I see today\'s appointments?', a: 'Right on the Dashboard, under the big Book Appointment button. You can book, mark Arrived, start the prescription and create the bill from there. It shows once you are signed in to your account. Appointments in the menu still opens the full page with the week view.' },
  { g: 'Getting started', q: 'Settings has sections inside sections. How do I open one?', a: 'Tap a page name on the left (Profile, Prescription, Safety and data, App). It opens a list under it. Tap the section you want. Tap the page name again to close the list.' },
  { g: 'Data & safety', q: 'How do I back up to Google Drive?', a: 'Settings, then Safety and data, then Backup and restore. Tap Back up to Drive now and accept the Google window. The copy goes to a hidden folder in your own Drive and the latest 7 are kept. Restore from Drive lists them. Tick the daily reminder to get a one-tap prompt when you open the app. It needs the Google account you signed in with.' },
  { g: 'Prescriptions', q: 'Where do the tests for the next visit print?', a: 'Type them in Tests before the next visit. They print in a box below the next visit date.' },
  { g: 'Prescriptions', q: 'How do I write the advice quickly?', a: 'In the Advice card the lines are split into small boxes: Activity, Weight-bearing, Brace / splint, Physiotherapy, Home exercises, Wound care and Come back at once if (red flags). Tap a button such as + Activity to open a box, then tap the lines under it to add them. Each box shows your most used lines first; a cross removes a line you never use. Or choose a diagnosis under Fill from diagnosis (operated fracture, cast, ACL, disc, knee OA, TKR or THR) and the empty boxes fill in; edit any line after. A box you leave empty does not print. The older free advice box is now General advice and notes. Hindi prescriptions print every built-in line in Hindi, and templates keep these boxes too.' },
  { g: 'Prescriptions', q: 'Can I list my services on the prescription?', a: 'Yes. First tap the services you offer in Settings > Clinic profile (Services on the prescription). You can add special interests and a short note too. Then open Settings > Prescription layout and choose the Sidebar style. A narrow panel then prints down the left side with your services, the QR codes and the appointment number. The tapped services print in Hindi on a Hindi prescription and in English on an English one; lines you type yourself print as typed. It does not print on your own pre-printed letterhead. From the second page the prescription goes back to full width. Choose Classic to switch the panel off.' },
  { g: 'Prescriptions', q: 'Can I change the colour and look of my prescription?', a: 'Yes. Open Settings > Prescription layout. Pick a Prescription style (Classic, Modern, Minimal, Sidebar or Compact) and a Prescription colour (eight to choose from). A small live preview below the pickers shows the change as you tap, in English or Hindi. It applies to prescriptions you make from then on. Classic with Sky blue is the standard. Minimal is a good choice if you print in black and white. Sidebar shows your services on the left, which you set in Clinic profile. On your own pre-printed letterhead the header stays blank, as before.' },
  { g: 'Prescriptions', q: 'Which keyboard shortcuts are there?', a: 'Press / to jump to the medicine search. Use the up and down arrow keys to move through the results and Enter to add the highlighted medicine; the cursor returns to the search so you can add the next one. Ctrl + Enter (Cmd + Enter on Mac) opens Review and finalize. Alt + P opens the preview. Ctrl + S (Cmd + S on Mac) saves the draft right now. Outside the prescription screen: Ctrl + K or / searches everything, and N starts a new prescription.' },
  { g: 'Patients', q: 'How do I find a patient, a bill or a prescription quickly?', a: 'Tap the Search button (top of the menu on a computer, top right on a phone) or press Ctrl + K or /. Type a name, mobile number, patient ID, bill number or prescription number. Use the arrow keys and Enter, or tap a result. Next to a patient there is a New Rx button.' },
  { g: 'Patients', q: 'What if I add a patient who is already saved?', a: 'When you save a new patient, MedScript checks your list. If someone has the same mobile number (or the same name with no conflicting number), it shows them first. Tap Open to continue with the saved patient, so all visits stay in one place. If it is a different person, for example a family member on the same phone, tap Save as a new patient.' },
  { g: 'Patients', q: 'What is the three-dot menu on each patient in the list?', a: 'Tap the three dots beside a patient for Repeat last Rx, Create bill and WhatsApp, without opening the patient first. A red or amber tag under the name means the follow-up date from the last prescription is overdue or today.' },
  { g: 'Patients', q: 'How do I repeat the last prescription for a follow-up?', a: 'Open the patient and tap Repeat last Rx. The last prescription is copied as a new draft with today\'s date, so you only change what is different and finalize.' },
  { g: 'Prescriptions', q: 'Can I start the next patient straight after finalizing?', a: 'Yes. After you finalize, the prescription opens with Download, WhatsApp, Print and Share. Tap Next patient there to open a fresh prescription.' },
  { g: 'Prescriptions', q: 'How are the starting doses chosen, and will my corrections be remembered?', a: 'Each medicine starts with a usual dose for its type: pantoprazole and PPI combinations once daily before food, gels and sprays with no meal timing, injections with the dose taken from the strength, weekly drugs once a week. If you change a dose on a prescription and authorise it, MedScript remembers your version for that medicine and uses it next time. Only your own corrections are remembered, never the built-in default.' },
  { g: 'Prescriptions', q: 'I typed the patient\'s WhatsApp number. Where does the PDF go?', a: 'The WhatsApp button opens that patient\'s chat and saves the PDF to your phone. WhatsApp cannot attach it for you, so tap the clip icon, choose Document and pick the saved PDF. Without a number, the normal share sheet opens.' },
  { g: 'Prescriptions', q: 'Can I change how the New prescription screen looks?', a: 'Yes. Go to Settings, Prescription layout, New prescription screen. Classic shows two columns: Patient, Site of complaint and Clinical details on the left; Medicines, Advice, Reports and tests, notes, wound and procedure on the right. One flow shows everything top to bottom (Patient, Complaint, Exam, Medicines, Advice, More) and gives a Preview button at the top. On a large screen it opens a live preview beside the form; on a laptop or phone it opens the full preview. You can switch back any time. Your prescriptions are not affected.' },
  { g: 'Prescriptions', q: 'How do I choose the templates shown at the top of a new prescription?', a: 'The Quick start row shows up to 6 starred templates. Tap All templates (or Template) on the new prescription page and tap the star on any template, or use the star in My Templates. Your own stars come first, in the order you starred them, and the ready-made favourites follow. Tap the star again to remove one.' },
  { g: 'Prescriptions', q: 'What are text shortcuts?', a: 'Type ; and a name, then Space or Enter, inside Advice (the seven small boxes too), Examination or Notes (for example ;nwb). The saved text replaces it. There are 20 built in: ;nwb ;ttwb ;pwb ;wb ;ice ;hf ;rom ;elev ;sling ;quads ;suture ;cast ;postop ;physio ;kneeoa ;lbp for advice, and ;kneeex ;lbpex ;shoulderex ;hipex for examination. If you changed your list earlier, tap Reset to built-in to get the new ones. Edit or add your own in Settings > Text shortcuts. Ctrl+Z undoes it on a laptop.' },
  { g: 'Prescriptions', q: 'How do I keep my own advice lines?', a: 'Masters > Advice: add your lines. Your top 12 show first as chips under the Advice box, in the order you saved them. Lines you type freely show as yellow chips, at most 4 at a time. Tap the cross on any chip to remove it; removed lines do not come back.' },
  { g: 'Prescriptions', q: 'Which QR codes can print on the prescription?', a: 'Settings > QR codes. Choose up to 3: patient guide, clinic location, WhatsApp, booking link or your own link. A preview shows how they will look.' },
  { g: 'Booking & desk', q: 'A patient did not answer or will not come. What do I do?', a: 'On the Dashboard follow-up list tap Update. Choose a new date, No answer (hidden for 2 days, closed after 3 tries) or Not coming / done. Closed ones can be reopened with Show closed.' },
  { g: 'Booking & desk', q: 'I switched on requests without OTP but nothing changes', a: 'Requests without OTP are ON by default. If you switched them off, tick Accept requests without OTP in Appointments again. You should see Saving, then a message that it is ON. If a red message appears, check the internet and try again. The box shows on the booking page only when you open the clinic-specific link or QR from Appointments.' },
  { g: 'Prescriptions', q: 'How do I make a medical certificate or referral letter?', a: 'Open the patient and press Certificate / letter. Choose the type from the list: medical or sick leave certificate, fitness certificate, referral letter or your own text. Fill the few boxes shown (the diagnosis is filled from the last visit) and press Make PDF. It prints on your clinic header with signature and stamp.' },
  { g: 'Prescriptions', q: 'Patient brought an X-ray, MRI or blood report. Where do I write what I found?', a: 'In the prescription tap Investigations reviewed, then + X-ray, MRI, CT, USG, Blood or Other. Tap finding phrases or type your own. For blood, tap the tests and type the values: Low or High shows against a typical adult range and a short summary is made. It is saved with the visit and appears on the next follow-up. It prints only if you tick Print on prescription. If your lab range differs, trust the lab.' },
  { g: 'Prescriptions', q: 'Are there calculators for local anaesthetic dose, blood loss or child dose?', a: 'Yes. In the prescription tap Classification & calculators, then Calculators, and pick one from the list. OPD scores: DAS28 (with ESR or CRP), CDAI, Beighton hypermobility, Ottawa ankle, foot and knee X-ray rules, Insall-Salvati patella height. Outcome scores: Oxford, Oswestry (ODI), WOMAC, Harris Hip Score, QuickDASH (you enter the section scores from the patient\'s form). X-ray measurements: type the angle you measured (HKA, MAD, mLDFA, MPTA, JLCA, patella height ratios, TT-TG, tibial slope, Q angle, LCEA, Tönnis, alpha angle, SVA, pelvic incidence and more) and see if it is normal. Body and surgery: BSA, ideal and lean weight, BMR, blood lost from the Hb fall, tourniquet time, child final height. Dose and other: BMI, kidney function, local anaesthetic maximum dose, allowable blood loss, TXA and cefazolin by weight, child paracetamol or ibuprofen dose, days since injury or surgery. The weight and age are taken from the patient. The Classifications tab has over 80 (knee, hip, shoulder, hand, foot, spine, paediatric, tumour and trauma); search by name or area. Add to notes puts one line in your clinical notes; nothing prints unless you switch notes printing on.' },
  { g: 'Prescriptions', q: 'Where did the body figure, red flags and QR link go on the New Prescription screen?', a: 'They are all still there. The body figure stays open under Patient; tap its heading to fold it away. Red flags is one line with None present and Check. The QR link is under Advanced at the bottom. Age shows years first, tap + mo / day for babies. Missing patient details show when you tap Review & finalize.' },
  { g: 'Prescriptions', q: 'Why does a painkiller show 7 days when my next visit is later?', a: 'Medicines run until the next visit, but a tablet NSAID (like aceclofenac or diclofenac) stops at 7 days by default, so a long gap never gives a long painkiller course. Open the medicine and change the days if you want more. Gels, patches and other medicines still follow the next visit.' },
  { g: 'Data & safety', q: 'Can I get my patient list in Excel?', a: 'Yes. Patients > the download icon next to Import. Choose all patients, the ones in your current search, or tick the ones you want, and choose the list or the list with every visit. On one patient page the small download icon exports just that patient. Private notes are not included, and this is not a backup.' },
  { g: 'Booking & desk', q: 'Can my receptionist collect the fee and mark emergencies?', a: 'Yes, on the reception desk. Tap the rupee icon on a waiting row, enter the amount and choose Cash, UPI or Card. You see a Paid badge, and the payment is filled in when you make that bill. Tick Priority (or tap the triangle) to move an emergency or elderly patient to the top. Send summary shares the day\'s count and collection on WhatsApp. If these buttons give a rules error, copy the rules again from Settings > Reception desk and publish them in Firebase once.' },
  { g: 'Data & safety', q: 'Can I add my old patients from Excel?', a: 'Yes. Patients > Import, pick the Excel or CSV file, check the columns it matched, then import. People with the same name and mobile already in the app are skipped.' },
  { g: 'Data & safety', q: 'Where do patient documents go?', a: 'On the patient page add photos or PDFs (X-ray, report, consent). They stay on this device only and are not in the backup or sync, so keep the originals safe.' },
  { g: 'Billing & stock', q: 'How do I make a bill?', a: 'From a finalized prescription tap the Bill button, or open Billing → New bill. OPD fee, medicines, braces, plaster, procedures and surgery all go on one bill. You can set an earlier date, take part payments and make refunds.' },
  { g: 'Billing & stock', q: 'How do I give free follow-up visits?', a: 'Masters → Fees & items → Free follow-up. Type the number of days, for example 7. A return visit within that many days of the last visit gets an OPD fee of 0 on its bill, and the bill shows a note. You can still change the rate on any bill. Leave it empty to charge as usual.' },
  { g: 'Billing & stock', q: 'How do I take payment by UPI QR?', a: 'Masters → Fees & items → UPI ID for payments: type your UPI ID, like name@bank. On an unpaid bill tap Show UPI QR. The patient scans it with any UPI app with the amount already filled, and the money goes straight to your account. MedScript cannot see the payment, so tap Payment received once you see it in your UPI app or SMS. Your printed bill and the WhatsApp reminder for a pending bill also carry your UPI details.' },
  { g: 'Billing & stock', q: 'Where do I set my fees?', a: 'Masters → Fees. Fill the common items once. If two clinics charge differently, choose the clinic at the top and change only what differs.' },
  { g: 'Billing & stock', q: 'How does stock work?', a: 'Open Stock and add items with counts. When a bill uses a stock item, the count goes down by itself, and comes back if you cancel the bill. Items below the "low at" number are flagged.' },
  { g: 'Booking & desk', q: 'How do patients book an appointment?', a: 'Menu → Booking link & QR. Print the QR poster for the clinic or send the link on WhatsApp. Bookings show on the reception desk, where you mark Arrived and start the prescription.' },
  { g: 'Booking & desk', q: 'What is the welcome message?', a: 'When you add a new patient with a mobile number, a tick opens a ready WhatsApp message (registered, patient ID, booking link). You only press send. Untick it any time.' },
  { g: 'Booking & desk', q: 'How do I remind patients about follow-up?', a: 'The Dashboard lists follow-ups due. Tap the reminder on a row and WhatsApp opens with the message ready.' },
  { g: 'Billing & stock', q: 'Where do I see my OPD numbers, top medicines and outstanding bills?', a: 'Open Analytics from the menu. Pick a month with the arrows, or a quick range such as 30 days. It shows visits and patients per day, week or month, new vs follow-up, money billed and collected, everything still outstanding (by how old the bill is, and who owes the most), the most prescribed medicines and diagnoses, and booking numbers (came, cancelled, turn-up) when your booking account is signed in. Excel and PDF give the same report for the month. All of it is worked out on this device from your authorised prescriptions and bills.' },
  { g: 'Data & safety', q: 'What do the red and amber alerts mean, and where do they come from?', a: 'Red (Serious) is a combination or dose that is usually avoided. Amber (Caution) needs a decision from you. Each alert has a "Basis" line under it naming the source, such as the BNF, the product label or an FDA / EMA / India MoHFW notice. For kidney and liver rules, type the problem under Comorbidities: for example CKD, cirrhosis, "eGFR 38" or "creatinine 2.4". A normal value such as eGFR 95 does not raise an alert. For a child, enter the weight so the per-kg limits can run. The alerts cover common orthopaedic medicines and never replace your judgement; tap Not relevant to hide one for that prescription.' },
  { g: 'Getting started', q: 'Where is the privacy policy, and what about patient consent?', a: 'Settings > App > Privacy and terms, or medscript.co.in/privacy.html. Your records stay on your device (and in your private account if you turn on sync). You are responsible for taking your patients\' consent. Patients who book online see a privacy notice and tick a consent box before booking.' },
  { g: 'Getting started', q: 'How do I see what is new in the app?', a: 'Tap the bell icon at the top (on a computer, under Search in the left menu). A red dot means there are updates you have not seen. The list shows each update by date.' },
  { g: 'Getting started', q: 'Where can I see the quick tour again?', a: 'Help & support, top card: Watch the 1-minute tour. It plays a sample patient from adding the patient to the prescription, the bill, the follow-up reminder and online booking. A voice reads each step in a female voice; the speaker button turns it off. It uses sample data only and never touches your records.' },
  { g: 'Getting started', q: 'What does the first-run setup ask for?', a: 'Specialty, your name (the only required item), qualifications, registration number, clinic details and logo, prescription layout and colour, language, signature, and optionally an account, Google Drive backup, your booking link and installing the app. Every step except your name can be skipped and filled in later in Settings. As you type, the prescription pad on the left fills in.' },
  { g: 'Data & safety', q: 'Can the Google Drive backup run by itself?', a: 'Yes. In Settings > Backup & restore, tap Turn on automatic backup under Google Drive backup and allow Google once. After that, MedScript makes a copy in your own Drive once a day when you open the app, with no tap and no popup. It can only use its own hidden app folder. Turn it off in the same place any time. The app or site has to be open for it to run.' },
  { g: 'Data & safety', q: 'Will the app remind me to back up?', a: 'Yes. If your last backup (a downloaded file or a Google Drive copy, whichever is newer) is older than 7 days, or you have never backed up, a yellow bar shows at the top of the Dashboard. Tap Back up now. For a daily automatic copy, switch on Google Drive backup in Settings > Backup & restore.' },
  { g: 'Data & safety', q: 'Where is my data stored?', a: 'On this device, in the app itself. Clearing browser data or losing the phone deletes it. Download a backup regularly: Settings → Backup & restore.' },
  { g: 'Booking & desk', q: 'What is the Prescription link?', a: 'On a finished prescription, tap "Prescription link". WhatsApp opens with a message and a link. The patient sees a simple page: medicines by time of day with tick boxes, advice and the next visit date. It needs ClinicQ connected (Appointments page) and the patient\'s mobile number. The page holds only the first name, medicines, advice and dates, no phone number, and stays open for 90 days. Tell patients not to forward it.' },
  { g: 'Getting started', q: 'Two doctors share my clinic. Can both names be on the prescription?', a: 'Yes. Settings → Doctor profile → "Another doctor\'s name on the prescription" → Add. While writing a prescription, tap that doctor\'s name at the top to print it beside yours on that prescription only. Signature and seal stay yours.' },
  { g: 'Getting started', q: 'Several doctors use one computer. How does each get their own name on the prescription?', a: 'Settings → Doctor profile → "Doctors using this device" → Add doctor. Fill in their name, registration, signature and seal. Switch doctor from the name at the bottom of the menu. Each prescription prints the doctor who was active when it was made. Patients, bills and stock stay common. The switch applies to every device signed in to this account.' },
  { g: 'Getting started', q: 'How do I invite another doctor?', a: 'Settings > Invite a doctor. Send your link on WhatsApp. When the colleague you invited starts using MedScript, you get one free month. Use "Send feedback" in the same card to tell us what is missing.' },
  { g: 'Data & safety', q: 'How do I move to a new phone or laptop?', a: 'On the old device: Settings → Backup & restore → download the backup file. On the new device open the app, same page, and restore that file.' },
  { g: 'Problems', q: 'The PDF or print looks wrong', a: 'Use "Ask or report" below. Say what looked wrong and the phone model. Leave patient names out.' },
  { g: 'Problems', q: 'The app is slow or stuck', a: 'Close it fully and reopen. If it still happens, use "Ask or report". It adds the app version for you.' },
];

const SETUP: { id: string; t: string; d: string; to: string }[] = [
  { id: 'me', t: 'Your name, registration no. and clinic', d: 'These print on every prescription. Add your signature too.', to: '/settings' },
  { id: 'fees', t: 'Your fees', d: 'OPD fee, brace, plaster, procedures. Set once, the bill fills itself.', to: '/masters' },
  { id: 'stock', t: 'Stock you keep (optional)', d: 'Splints, braces, bandages. Counts go down as you bill.', to: '/stock' },
  { id: 'book', t: 'Booking link and QR', d: 'Print the QR for the clinic wall or send the link on WhatsApp.', to: '/booking' },
  { id: 'appt', t: 'Appointments: sign in once', d: 'Open Appointments and enter your email and a password. A new email creates your account and your clinic.', to: '/appointments' },
  { id: 'backup', t: 'Take your first backup', d: 'Data lives on this device. A backup file keeps it safe.', to: '/settings' },
];
const DAY: { t: string; d: string }[] = [
  { t: 'Appointments', d: 'Patient bookings from the QR or link appear here by themselves. Walk-in or phone booking: tap Book Appointment on the Dashboard (the big button at the top) or New appointment here.' },
  { t: 'Arrived', d: 'When the patient reaches the clinic, tap Arrived on their card.' },
  { t: 'Start prescription', d: 'The next button on the same card. Diagnosis, medicines, advice, then Finalize.' },
  { t: 'Create bill', d: 'After the prescription is final the same card shows Create bill. Fees and stock fill in by themselves.' },
  { t: 'Paid or Due', d: 'The card shows Paid or the amount due. Tap it to take payment.' },
  { t: 'Follow-up', d: 'Dashboard lists who is due. Tap Remind and WhatsApp opens with the message ready.' },
];
function StartHere() {
  const s = useSettings(); const [open, setOpen] = useState(true); const [cq, setCq] = useState(false);
  useEffect(() => { cqWho().then((w) => setCq(!!w)).catch(() => setCq(false)); }, []);
  const prices = useLiveQuery(async () => Object.keys(((await db.settings.get('prices'))?.value as Record<string, number>) || {}).length, [], 0);
  const stock = useLiveQuery(async () => (((await db.settings.get('stock'))?.value as unknown[]) || []).length, [], 0);
  const c = s?.clinics.find((x) => x.id === s.defaultClinicId) || s?.clinics[0];
  let seenBook = false; try { seenBook = localStorage.getItem('ms-booking-seen') === '1'; } catch { /* ignore */ }
  const done: Record<string, boolean> = {
    me: !!(s && s.doctor.fullName.trim() && s.doctor.regNo.trim() && c?.name.trim() && c?.address.trim() && s.signature.dataUrl),
    fees: (prices || 0) > 0, stock: (stock || 0) > 0, book: seenBook, appt: cq, backup: !!s?.lastBackupAt,
  };
  const left = SETUP.filter((x) => !done[x.id]); const n = SETUP.length - left.length;
  return (
    <Card className="p-0">
      <button className="flex w-full items-center gap-2 border-b border-slate-100 px-3 py-2.5 text-left text-sm font-extrabold text-brand" onClick={() => window.dispatchEvent(new Event('ms-tour'))}>▶ Watch the 1-minute tour: patient, prescription, bill, follow-up</button>
      <button className="flex w-full items-center justify-between gap-2 px-3 py-3 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span><span className="block text-base font-extrabold">{left.length ? 'Start here: new to MedScript?' : 'Setup complete ✓'}</span>
          <span className="block text-xs font-semibold text-slate-500">{left.length ? `Setup ${n} of ${SETUP.length} done · ${left.length} left` : 'Everything is set. The daily flow is below.'}</span></span>
        <ChevronDown size={18} className={cx('shrink-0 text-slate-400 transition', open && 'rotate-180')} />
      </button>
      <div className="mx-3 mb-2 h-1.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-brand transition-all" style={{ width: `${(n / SETUP.length) * 100}%` }} /></div>
      {open && (
        <div className="space-y-4 border-t border-slate-100 px-3 pb-4 pt-3">
          {left.length > 0 && (
            <div>
              <div className="mb-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-500">Still to do</div>
              <ol className="space-y-1.5">{left.map((x) => <li key={x.id}><Link to={x.to} className="flex gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 active:bg-slate-50"><span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-slate-300" /><span><span className="block text-sm font-bold">{x.t}</span><span className="block text-xs text-slate-500">{x.d}</span></span></Link></li>)}</ol>
            </div>
          )}
          {n > 0 && <div className="space-y-0.5">{SETUP.filter((x) => done[x.id]).map((x) => <div key={x.id} className="flex items-center gap-2 px-1 text-xs font-semibold text-emerald-700"><Check size={14} /> {x.t.replace(' (optional)', '')}</div>)}</div>}
          <div>
            <div className="mb-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-500">Every patient, one flow</div>
            <ol className="space-y-1.5">{DAY.map((x, i) => <li key={x.t} className="flex gap-3 rounded-xl bg-slate-50 px-3 py-2"><span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-800 text-xs font-extrabold text-white">{i + 1}</span><span><span className="block text-sm font-bold">{x.t}</span><span className="block text-xs text-slate-600">{x.d}</span></span></li>)}</ol>
            <p className="mt-2 text-xs text-slate-500">No appointment (walk-in)? Use New Prescription directly. The bill and follow-up work the same.</p>
          </div>
        </div>
      )}
    </Card>
  );
}

type Contact = { wa: string; email: string };
/** Where problems and questions land unless the doctor sets another address. */
const DEFAULT_SUPPORT_EMAIL = 'support@medscript.co.in';
const waDigits = (v: string) => { const d = (v || '').replace(/\D/g, '').replace(/^0+/, ''); return d.length === 10 ? '91' + d : d; };

export default function Help() {
  const s = useSettings();
  const [q, setQ] = useState(''); const [open, setOpen] = useState<number | null>(null);
  const [kind, setKind] = useState<'Question' | 'Problem' | 'Idea'>('Question'); const [text, setText] = useState(''); const [copied, setCopied] = useState(''); const [need, setNeed] = useState(false); const [reply, setReply] = useState(''); const [sent, setSent] = useState<'' | 'busy' | 'ok' | 'fail'>('');
  const saved = useLiveQuery(async () => ((await db.settings.get('support'))?.value || {}) as Partial<Contact>, []) || {};
  const contact: Contact = { wa: saved.wa || '', email: (saved.email || "").trim() || DEFAULT_SUPPORT_EMAIL };
  const counts = useLiveQuery(async () => ({ pt: await db.patients.count(), rx: await db.prescriptions.count() }), []);
  const list = useMemo(() => { const t = q.trim().toLowerCase(); return FAQ.map((f, i) => ({ ...f, i })).filter((f) => !t || (f.q + ' ' + f.a + ' ' + f.g).toLowerCase().includes(t)); }, [q]);
  const groups = [...new Set(list.map((f) => f.g))];
  const diag = `MedScript ${typeof __BUILD__ === 'string' ? __BUILD__ : ''}\n${navigator.userAgent}\nOnline: ${navigator.onLine ? 'yes' : 'no'} · Screen: ${innerWidth}x${innerHeight}${counts ? ` · Patients ${counts.pt}, Rx ${counts.rx}` : ''}${s?.doctor.fullName ? `\nDoctor: ${s.doctor.fullName}` : ''}`;
  const body = `[${kind}] ${text.trim() || '(write here)'}\n\n--\n${diag}\n(No patient details are included.)`;
  const subject = 'MedScript ' + kind.toLowerCase();
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  // Phones have a mail app; most desktops do not, so open Gmail's compose window there.
  const mailHref = mobile ? `mailto:${contact.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` : `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(contact.email)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const copy = async (t: string, tag: string) => { try { await navigator.clipboard.writeText(t); setCopied(tag); setTimeout(() => setCopied(''), 1800); } catch { /* ignore */ } };
  const send = async () => {
    if (!text.trim()) return setNeed(true);
    const who = (reply.trim() || s?.ovEmail || '').trim();
    if (!who) return setSent('fail');
    setSent('busy');
    try { await sendSupport({ kind, message: text.trim(), reply: who, diag }); setSent('ok'); setText(''); } catch { setSent('fail'); }
  };
  const save = (c: Partial<Contact>) => db.settings.put({ key: 'support', value: { ...contact, ...c } });
  return (
    <div className="mx-auto max-w-2xl space-y-3 p-4 pb-10">
      <h1 className="flex items-center gap-2 text-2xl font-extrabold"><LifeBuoy size={24} /> Help & support</h1>
      <StartHere />
      <Link to="/guide" className="block rounded-xl border border-teal-200 bg-teal-50 px-3 py-2.5 text-sm font-bold text-teal-900">Read the full user guide, step by step →</Link>
      <div className="relative"><Search size={16} className="absolute left-3 top-3 text-slate-400" /><input className="field !pl-9" placeholder="Search, e.g. bill, backup, delete" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search help" /></div>
      {groups.map((g) => (
        <Card key={g} className="p-0">
          <div className="border-b border-slate-100 px-3 py-2 text-xs font-extrabold uppercase tracking-wide text-slate-500">{g}</div>
          {list.filter((f) => f.g === g).map((f) => (
            <div key={f.i} className="border-b border-slate-100 last:border-0">
              <button className="flex w-full items-center justify-between gap-2 px-3 py-3 text-left text-sm font-bold" aria-expanded={open === f.i || !!q.trim()} onClick={() => setOpen(open === f.i ? null : f.i)}>{f.q}<ChevronDown size={16} className={cx('shrink-0 text-slate-400 transition', (open === f.i || q.trim()) && 'rotate-180')} /></button>
              {(open === f.i || q.trim()) && <p className="px-3 pb-3 text-sm leading-relaxed text-slate-600">{f.a}</p>}
            </div>
          ))}
        </Card>
      ))}
      {!list.length && <Card className="p-4 text-sm text-slate-500">Nothing matches "{q}". Ask below and it can be added here.</Card>}
      <Card className="space-y-2 p-3">
        <div className="text-base font-extrabold">Still stuck? Ask or report</div>
        <div className="flex gap-1.5">{(['Question', 'Problem', 'Idea'] as const).map((k) => <button key={k} onClick={() => setKind(k)} className={cx('rounded-full border px-3 py-1 text-xs font-bold', kind === k ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white text-slate-600')}>{k}</button>)}</div>
        <textarea className="field min-h-24" placeholder="What happened, or what do you want to know? Do not write patient names." value={text} onChange={(e) => { setText(e.target.value); setNeed(false); }} aria-label="Your message" />
        {need && <div className="text-xs font-bold text-red-600">Write your message above first.</div>}
        {!s?.ovEmail && <input className="field" placeholder="Your email or phone, so we can reply" value={reply} onChange={(e) => { setReply(e.target.value); if (sent === 'fail') setSent(''); }} />}
        <Btn onClick={send} disabled={sent === 'busy'}>{sent === 'busy' ? 'Sending…' : 'Send message'}</Btn>
        {sent === 'ok' && <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-800">Sent. We will reply within a working day.</div>}
        {sent === 'fail' && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm font-bold text-red-700">Could not send. {!(reply.trim() || s?.ovEmail) ? 'Add your email or phone above, then try again.' : 'Check your internet and try again, or email support@medscript.co.in.'}</div>}
        <div className="flex flex-wrap gap-2">
          {waDigits(contact.wa).length >= 10 && (<Btn size="sm" onClick={() => text.trim() ? window.open(`https://wa.me/${waDigits(contact.wa)}?text=${encodeURIComponent(body)}`, '_blank') : setNeed(true)}><MessageCircle size={15} /> WhatsApp</Btn>)}
          <a href={mailHref} target={mobile ? '_self' : '_blank'} rel="noopener noreferrer" onClick={(e) => { if (!text.trim()) { e.preventDefault(); setNeed(true); } }} className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-800 transition active:scale-[.98]"><Mail size={15} /> Email</a>
          <Btn size="sm" variant="ghost" onClick={() => copy(body, 'msg')}><Copy size={15} /> {copied === 'msg' ? 'Copied' : 'Copy message'}</Btn>
        </div>
        <details className="text-xs text-slate-500"><summary className="cursor-pointer font-bold">Where do these go?</summary>
          <div className="mt-1 flex flex-wrap items-center gap-2"><span className="font-semibold text-slate-700">{contact.email}</span><button className="font-bold text-brand underline" onClick={() => copy(contact.email, 'addr')}>{copied === 'addr' ? 'Copied' : 'Copy address'}</button></div>
          <div className="mt-1 grid gap-2 sm:grid-cols-2"><input key={contact.wa} className="field" inputMode="tel" placeholder="WhatsApp number (optional)" defaultValue={contact.wa} onBlur={(e) => save({ wa: e.target.value.trim(), email: contact.email })} aria-label="Support WhatsApp number" /><input key={contact.email} className="field" type="email" placeholder="Email" defaultValue={contact.email} onBlur={(e) => save({ wa: contact.wa, email: e.target.value.trim() })} aria-label="Support email" /></div>
          <p className="mt-1">Email goes to the address above by default. Add a WhatsApp number too if you want that button. Messages open in your own mail or WhatsApp app, ready to send. The app version and phone details go along, never patient information.</p></details>
      </Card>
    </div>
  );
}
