export type Sex = 'Male' | 'Female' | 'Other' | '';
export type Side = 'Left' | 'Right' | 'Bilateral' | 'N/A';
export type Freq = 'OD' | 'BD' | 'TDS' | 'QID' | 'HS' | 'SOS' | 'WEEKLY' | 'CUSTOM';
export type Timing = '' | 'before' | 'after' | 'with' | 'empty' | 'bedtime' | 'asreq';
export type Lang = 'en' | 'hi' | 'both';

export interface Patient {
  id: string; pid: string; name: string; age: string; ageUnit: 'Y' | 'M';
  sex: Sex; phone: string; weight: string; allergies: string; ovId?: string; /** who sent the patient (doctor, friend, camp...) and where they live: both optional */ referredBy?: string; locality?: string; /** date of birth (YYYY-MM-DD), optional: when set, the age is worked out from it on every visit */ dob?: string;
  createdAt: number; updatedAt: number;
}
export interface Ingredient { name: string; strength: string }
export interface Medicine {
  id: string; brand: string; generic: string; ingredients: Ingredient[];
  strength: string; form: string; route: string; manufacturer: string;
  verified: boolean; source: 'catalogue' | 'brand' | 'custom' | 'import'; category?: string;
  /** set for medicines imported from a medical shop's stock list */
  shop?: string;
}
export interface MedMeta { id: string; favourite: boolean; lastUsedAt: number; useCount: number; reg?: Partial<RxItem> }
export interface TaperStep { id: string; dose: number; timesPerDay: number; days: number }
export interface RxItem {
  id: string; medId?: string; brand: string; generic: string; ingredients: Ingredient[];
  strength: string; form: string; route: string; manufacturer: string; verified: boolean; src?: Medicine['source'];
  doseQty: number | null; doseText: string; doseUnit: string;
  freq: Freq; freqCustom: string; timesPerDay: number; odSlot: 'morning' | 'afternoon' | 'night';
  timing: Timing; duration: number; durationUnit: 'days' | 'weeks' | 'months';
  sosMax: number | null; useTaper: boolean; taper: TaperStep[];
  qtyOverride: string; instructionOverride: string; notes: string;
  /** set when copied from an earlier visit, e.g. '12 Nov' (shown as a review badge) */
  carried?: string;
  /** the doctor set this medicine's duration by hand: it no longer follows the next-visit days */
  durManual?: boolean;
  /** days of the week for a weekly or custom medicine: 0 = Sunday ... 6 = Saturday */
  weekDays?: number[];
  /** SOS / PRN medicines: what it is for (e.g. pain, fever) and the least hours between two doses */
  prnFor?: string; prnGapHrs?: number | null;
}
export interface Clinical {
  complaint: string; diagnosis: string; side: Side; notes: string;
  examination: string; investigations: string; advice: string[]; /** structured advice lines (activity, weight-bearing, brace, physio, home exercises, wound care) */ adviceSecs?: { k: string; t: string }[]; /** when to come back at once */ redFlags?: string;
  comorbidities?: string; nextTests?: string; injury?: 'trauma' | 'nontrauma' | ''; bodyParts?: string[];
  /** trauma only: date of injury (ISO yyyy-mm-dd) and mechanism of injury */
  doi?: string; moi?: string;
  /** instructions for the advised investigations, e.g. fasting, bring old films */
  invNote?: string;
}
export interface PrintOpts { complaint: boolean; examination: boolean; investigations: boolean; notes: boolean }
export interface PdfToggles { signature: boolean; stamp: boolean; logo: boolean }
export interface Doctor {
  fullName: string; qualifications: string; specialty: string; regNo: string; regCouncil: string;
  phone: string; email: string; morePhones?: string[]; qrUrl?: string;
  /** base link of the doctor's own patient-guide site; when set, the Rx QR opens the page matching the diagnosis (falls back to qrUrl) */
  eduBase?: string;
  /** which QR codes to print on the Rx (guide defaults on, location and WhatsApp default off) */
  qrShow?: { guide?: boolean; map?: boolean; wa?: boolean; book?: boolean; custom?: boolean };
  /** booking link printed as a QR, and the doctor's own link with its caption */ qrBookUrl?: string; qrCustom?: { url: string; caption: string };
  /** print a small "Made with MedScript" line in the prescription footer (default on) */
  showBrand?: boolean;
}
/** another doctor of the clinic whose name may also be printed on a prescription (e.g. a visiting obs and gynae) */
export interface CoDoctor { id: string; fullName: string; qualifications: string; specialty: string; regNo: string; regCouncil: string }
/** a colleague's own profile kept on this device: switching doctor swaps these with the active ones */
export interface BenchDoctor { id: string; doctor: Doctor; signature: SignatureCfg; seal: SealCfg }
export interface Letterhead { on: boolean; top: number; bottom: number }
export interface Clinic { /** optional narrow panel on the left of the prescription: services the clinic offers, special interests, a note */ side?: { on: boolean; services: string; interest: string; note: string }; letterhead?: Letterhead; logoSize?: 'S' | 'M' | 'L'; id: string; name: string; address: string; phone: string; email: string; timings: string; logo: string; whatsapp?: string; appointmentNote?: string; morePhones?: string[]; qrUrl?: string; /** optional Google Maps link; otherwise made from the address */ mapsUrl?: string }
export interface SignatureCfg { dataUrl: string; source: 'upload' | 'draw' | ''; widthMm: number; offsetX: number; offsetY: number }
export interface SealCfg {
  mode: 'none' | 'generated' | 'uploaded'; style: 'circle' | 'rect' | 'classic'; ink: 'blue' | 'black' | 'red';
  showName: boolean; showQuals: boolean; showSpecialty: boolean; showReg: boolean; showClinic: boolean; showSymbol?: boolean;
  uploaded: string; widthMm: number; offsetX: number; offsetY: number;
}
export interface LayoutCfg {
  nameDisplay: 'generic' | 'brand'; nameV2?: boolean; /** New Rx screen: true = one-flow layout with on-demand live preview, otherwise the classic columns */ rxFlow?: boolean; genericCaps: boolean; fontScale: 'normal' | 'large';
  showPhone: boolean; showComposition: boolean; footerBranding: boolean; headerBrand: boolean;
  footerNote: string; sealLeft: boolean;
  /** the prescription's accent colour as #rrggbb; empty keeps the standard sky blue */ accent?: string;
  /** page style: classic (standard), modern, minimal, sidebar, compact */ style?: 'classic' | 'modern' | 'minimal' | 'sidebar' | 'compact';
}
export type SpecialtyKey = 'ortho' | 'general' | 'other';
export interface IxCustom { id: string; a: string; b: string; level: 'danger' | 'warn' | 'info'; note: string }
/** a doctor's saved group of medicines with doses, applied in one tap (optionally linked to a diagnosis) */
export interface MedSet { id: string; name: string; dx?: string; items: RxItem[] }
export interface AppSettings {
  /** the doctor's saved medicine sets */ medSets?: MedSet[];
  /** the doctor's own text shortcuts (type ;key + space); the built-in set is used until the doctor changes it */ shortcuts?: { id: string; key: string; text: string; scope: 'all' | 'advice' | 'exam' | 'notes' }[];
  /** how often each advice line has been used on a finished prescription: the doctor's most used lines come first */ adviceUse?: Record<string, number>; /** how often each line has been used in each structured advice box (activity, weight-bearing ...): the most used come first */ secUse?: Record<string, Record<string, number>>; /** structured advice lines the doctor removed from the chips of a box */ secHide?: Record<string, string[]>; /** advice lines the doctor removed from the chips with the cross; they stay hidden */ adviceHide?: string[];
  doctor: Doctor; clinics: Clinic[]; defaultClinicId: string;
  /** other doctors whose names can be added to a prescription */ coDoctors?: CoDoctor[];
  /** id of the doctor now active, and the clinic's other doctor profiles kept on this device */ activeDoctorId?: string; bench?: BenchDoctor[];
  signature: SignatureCfg; seal: SealCfg; layout: LayoutCfg;
  defaultLang: Lang; defaultFollowUpDays: number; lastBackupAt: number; /** Google Drive backup: when the last copy went, and the daily reminder switch */ driveBackupAt?: number; driveRemind?: boolean; /** Drive backup runs by itself (the doctor allowed Google once) */ driveAuto?: boolean;
  /** doctor's own interaction rules and the built-in rule ids switched off */ ixCustom?: IxCustom[]; ixMuted?: string[];
  rxCounter: number; patientCounter: number; seeded: boolean; /** first-run setup wizard finished or skipped */ setupDone?: boolean; specialtyKey?: SpecialtyKey; orthovaultUrl?: string; ovEmail?: string; /** Appointments menu + page; undefined = on */ appointmentsOn?: boolean; /** secret id of this doctor's reception desk link; empty = desk off */ deskId?: string; /** secret key (in the desk link only) that unlocks the encrypted patient directory */ deskKey?: string; /** the ten most common templates were starred once */ top10Done?: boolean;
  /** a return visit within this many days of the last visit has no OPD fee on the bill; 0 or empty = off */ freeFollowUpDays?: number; /** the clinic's UPI id (like name@bank): bills show a pay-by-scan QR */ upiId?: string;
}
export interface DoctorSnapshot {
  doctor: Doctor; clinic: Clinic; signature: SignatureCfg; sealDataUrl: string; seal: SealCfg; layout: LayoutCfg;
  /** other doctors whose names the doctor chose to print on this prescription */ co?: CoDoctor[];
}
/** structured findings kept with the visit (power, sensation, 2PD, scores, surgery date). Stored always, printed only when `print` is on. */
export interface Assessment {
  limb?: 'upper' | 'lower'; motor?: Record<string, string>; sens?: Record<string, string>; twopd?: Record<string, string>;
  /** range of motion in degrees, one entry per movement (e.g. Knee flexion 120) */ rom?: { move: string; deg: string }[];
  vas?: number; score?: { name: string; value: string }; surgery?: { date: string; what: string; implant?: string }; print?: boolean;
}
/** a report the patient brought (X-ray, MRI, blood...). Blood reports keep numbers in `vals`; the rest is free text. */
export interface RepItem { id: string; kind: 'xray' | 'mri' | 'ct' | 'usg' | 'blood' | 'other'; date: string; text: string; vals?: Record<string, string> }
export interface Reports { items: RepItem[]; print?: boolean }
export interface Wound {
  on: boolean; type?: string; status?: string; site?: string; autoSite?: string; dressing?: string; sutureDays?: number; note?: string; /** size in cm: length, width, depth */ len?: string; wid?: string; dep?: string;
  pins?: { v: string; x: number; y: number; f?: 'hand' | 'foot'; side?: 'R' | 'L' }[];
}
export interface ProcNote { id: string; kind: 'plaster' | 'injection' | 'dressing' | 'aspiration' | 'other'; site: string; side: Side; drug: string; dose: string; consent: boolean; note: string; print: boolean; ts: number }
export interface Prescription {
  /** reports the patient brought to this visit, with what the doctor found */ reports?: Reports;
  /** fee already collected at the reception desk for this visit; fills the payment when the bill is made */ deskPaid?: { amount: number; mode: 'Cash' | 'UPI' | 'Card' | 'Other' };
  wound?: Wound; assess?: Assessment; /** procedures done at this visit (plaster, injection, dressing, aspiration) */ procedures?: ProcNote[];
  id: string; rxNo: string; status: 'draft' | 'final'; version: number; parentId?: string;
  /** doctor picked a visit date other than today (YYYY-MM-DD, draft only) */ visitDate?: string; /** the visit date of a finished prescription when it is not the day it was authorised. authorizedAt stays the real moment. */ visitAt?: number;
  patientId: string; patient: Patient; clinicId: string;
  clinical: Clinical; print: PrintOpts; items: RxItem[];
  followUpDays: number; followUpDate: string; lang: Lang; toggles: PdfToggles;
  showInstr?: boolean; followUpManual?: boolean; qrUrl?: string; ovId?: string;
  createdAt: number; updatedAt: number; authorizedAt?: number; hash?: string; /** doctor asked for this patient to go to OrthoVault: it follows automatically once the Rx is authorised */ sendToOv?: boolean;
  /** co-doctors chosen for this prescription (ids from settings.coDoctors) */ coDoctorIds?: string[];
  doctorSnapshot?: DoctorSnapshot; warningsAtAuth?: string[]; /** alerts the doctor hid as not relevant for this prescription (kept with the record) */ dismissedWarn?: string[];
}
export interface Template {
  id: string; name: string; builtIn: boolean; sourceKey?: string; icon: string; favourite: boolean; /** when the doctor starred it: the Quick start row shows the doctor's own stars first, in this order */ favAt?: number;
  clinical: Clinical; followUpDays: number; items: RxItem[]; createdAt: number; updatedAt: number;
}
export interface AuditEntry { id: string; ts: number; event: string; rxId: string; rxNo: string; details: string; hash?: string }

/* ---------- Billing ---------- */
export type InvCat = 'opd' | 'medicine' | 'brace' | 'plaster' | 'procedure' | 'surgery' | 'other';
export interface InvLine { id: string; cat: InvCat; name: string; qty: number; rate: number; /** linked stock item: its count goes down when the bill is saved */ stockId?: string }
/** a negative amount is a refund */
export interface InvPayment { id: string; date: string; amount: number; mode: 'Cash' | 'UPI' | 'Card' | 'Other' }
export interface Invoice {
  id: string; invNo: string; patientId: string; patient: { name: string; phone: string; pid: string; age: string; sex: string };
  rxId?: string; clinicId?: string; /** bill date YYYY-MM-DD, can be a past date */ date: string;
  lines: InvLine[]; discount: number; payments: InvPayment[]; note?: string; cancelled?: boolean; createdAt: number; updatedAt: number;
}

/** A document kept with a patient for the doctor's own use (X-ray, MRI, CT, report). Stays on this device; never printed on a prescription. */
export type DocKind = 'xray' | 'mri' | 'ct' | 'report' | 'photo' | 'other';
export interface PatientFile { id: string; patientId: string; name: string; kind: DocKind; mime: string; size: number; /** date of the study, YYYY-MM-DD */ date: string; note: string; blob: Blob; addedAt: number }
