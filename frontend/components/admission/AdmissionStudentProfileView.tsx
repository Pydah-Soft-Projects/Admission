'use client';

import type { ReactNode } from 'react';
import {
  Award,
  BookOpen,
  GraduationCap,
  MapPin,
  MessageSquareText,
  User,
  Users,
} from 'lucide-react';
import type { Admission } from '@/types';
import type { CleanRegistrationFieldEntry } from '@/lib/registrationFieldsDisplay';
import {
  formatRegistrationFieldDisplayValue,
  formatRegistrationFieldLabel,
  isRegistrationImageDataUrl,
} from '@/lib/registrationFieldsDisplay';
import { pickStudentPortraitForAdmitCard } from '@/components/joining/PrintableAdmitCard';
import { normalizeAddressFieldForDisplay, formatRelativeAddressBlock } from '@/lib/formatJoiningAddressDisplay';
import {
  formatJoiningQualificationMediums,
  formatJoiningQualifiedExams,
  formatJoiningReservationGeneral,
} from '@/lib/joiningApplicationViewDisplay';
import { maskPhone } from '@/lib/maskSensitiveDisplay';
import { cn } from '@/lib/utils';

type AdmissionLeadData = Record<string, unknown> & {
  enquiryNumber?: string;
  academicYear?: number | string;
  email?: string;
  hallTicketNumber?: string;
  admissionPhase?: string;
};

type Props = {
  admission: Admission;
  lead?: AdmissionLeadData;
  collegeName?: string;
  courseName?: string;
  branchName?: string;
  categoryName?: string;
  casteName?: string;
  reference1?: string;
  studentProfileRegistrationEntries: CleanRegistrationFieldEntry[];
  courseQuotaRegistrationEntries: CleanRegistrationFieldEntry[];
  revealedAadhaars: { student: boolean; father: boolean; mother: boolean };
  onToggleAadhaar: (type: 'student' | 'father' | 'mother') => void;
  maskAadhaar: (value?: string) => string;
  revealedPhones: Record<string, boolean>;
  onTogglePhone: (key: string) => void;
};

function MaskedPhoneField({
  label,
  value,
  phoneKey,
  revealed,
  onToggle,
  className,
}: {
  label: string;
  value?: string;
  phoneKey: string;
  revealed: boolean;
  onToggle: (key: string) => void;
  className?: string;
}) {
  const trimmed = String(value ?? '').trim();
  return (
    <div className={cn('min-w-0', className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
          {label}
        </p>
        {trimmed ? (
          <button
            type="button"
            onClick={() => onToggle(phoneKey)}
            className="shrink-0 text-[10px] font-medium text-[var(--primary)] hover:opacity-80"
          >
            {revealed ? 'Hide' : 'Show'}
          </button>
        ) : null}
      </div>
      <p className="mt-0.5 truncate font-mono text-[13px] font-medium text-slate-900 dark:text-slate-100">
        {!trimmed ? '—' : revealed ? trimmed : maskPhone(trimmed)}
      </p>
    </div>
  );
}

function MaskedAadhaarField({
  label,
  value,
  revealed,
  onToggle,
  maskAadhaar,
  className,
}: {
  label: string;
  value?: string;
  revealed: boolean;
  onToggle: () => void;
  maskAadhaar: (value?: string) => string;
  className?: string;
}) {
  const trimmed = String(value ?? '').trim();
  return (
    <div className={cn('min-w-0', className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
          {label}
        </p>
        {trimmed ? (
          <button
            type="button"
            onClick={onToggle}
            className="shrink-0 text-[10px] font-medium text-[var(--primary)] hover:opacity-80"
          >
            {revealed ? 'Hide' : 'Show'}
          </button>
        ) : null}
      </div>
      <p className="mt-0.5 truncate font-mono text-[13px] font-medium text-slate-900 dark:text-slate-100">
        {revealed ? trimmed || '—' : maskAadhaar(trimmed || undefined)}
      </p>
    </div>
  );
}

function formatDobDisplay(value?: string | null): string {
  if (!value) return '—';
  const raw = String(value).trim();
  const ymd = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (ymd) {
    const [, year, month, day] = ymd;
    return `${day.padStart(2, '0')}-${month.padStart(2, '0')}-${year}`;
  }
  const dmy = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmy) {
    const [, day, month, year] = dmy;
    return `${day.padStart(2, '0')}-${month.padStart(2, '0')}-${year}`;
  }
  return raw;
}

function safeProfilePhotoSrc(url?: string | null): string | null {
  const s = String(url ?? '').trim();
  if (!s) return null;
  if (/^data:image\//i.test(s)) return s;
  if (/^https?:\/\//i.test(s)) return s;
  if (s.startsWith('/')) return s;
  if (s.startsWith('blob:')) return s;
  return null;
}

function pickParentPhotoFromRegistration(
  registrationFormData: unknown,
  parent: 'father' | 'mother'
): string | null {
  if (!registrationFormData || typeof registrationFormData !== 'object') return null;
  const reg = registrationFormData as Record<string, unknown>;
  const preferredKeys =
    parent === 'father'
      ? ['father_photo', 'fatherPhoto', 'father_picture', 'fatherPicture']
      : ['mother_photo', 'motherPhoto', 'mother_picture', 'motherPicture'];
  for (const key of preferredKeys) {
    const ok = safeProfilePhotoSrc(typeof reg[key] === 'string' ? reg[key] : null);
    if (ok) return ok;
  }
  for (const [key, value] of Object.entries(reg)) {
    if (typeof value !== 'string' || !value.trim()) continue;
    const normalized = key.toLowerCase().replace(/\s+/g, '_');
    if (!normalized.includes(parent)) continue;
    if (
      !(
        normalized.includes('photo') ||
        normalized.includes('picture') ||
        normalized.includes('image')
      )
    ) {
      continue;
    }
    const ok = safeProfilePhotoSrc(value);
    if (ok) return ok;
  }
  return null;
}

function CompactPhoto({
  src,
  label,
  variant = 'student',
}: {
  src?: string | null;
  label: string;
  variant?: 'student' | 'parent';
}) {
  const boxClass =
    variant === 'student'
      ? 'h-24 w-20 sm:h-28 sm:w-24'
      : 'h-20 w-16 sm:h-22 sm:w-[70px]';
  return (
    <div className="flex shrink-0 flex-col items-center gap-1">
      <div
        className={cn(
          'overflow-hidden rounded-xl border border-slate-200 bg-slate-100 shadow-xs dark:border-slate-700 dark:bg-slate-800',
          boxClass
        )}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={label} className="h-full w-full object-cover object-top" />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-0.5 px-1 text-slate-400">
            <User className={variant === 'student' ? 'h-6 w-6' : 'h-5 w-5'} aria-hidden />
            <span className="text-center text-[8px] font-medium uppercase tracking-wide">
              No photo
            </span>
          </div>
        )}
      </div>
      <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
        {label}
      </span>
    </div>
  );
}

function ProfileField({
  label,
  value,
  className,
  mono,
}: {
  label: string;
  value?: ReactNode;
  className?: string;
  mono?: boolean;
}) {
  return (
    <div className={cn('min-w-0', className)}>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
        {label}
      </p>
      <p
        className={cn(
          'mt-0.5 break-words text-[13px] font-medium leading-snug text-slate-900 dark:text-slate-100',
          mono && 'font-mono'
        )}
      >
        {value === undefined || value === null || value === '' ? '—' : value}
      </p>
    </div>
  );
}

function ProfileDetailCard({
  title,
  icon,
  children,
  className,
  bodyClassName,
}: {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-xs dark:border-slate-700/80 dark:bg-slate-900/60',
        className
      )}
    >
      <div className="flex items-center gap-2 border-b border-slate-100 pb-2 dark:border-slate-800">
        {icon ? (
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--primary-light)]/60 text-[var(--primary)] dark:bg-[var(--primary-light)]/20">
            {icon}
          </div>
        ) : null}
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--primary)]">
          {title}
        </h3>
      </div>
      <div className={cn('mt-2.5', bodyClassName)}>{children}</div>
    </div>
  );
}

function resolveRegistrationValue(
  entries: CleanRegistrationFieldEntry[],
  matchers: string[]
): string {
  const want = new Set(matchers.map((m) => m.toLowerCase()));
  for (const [key, raw] of entries) {
    const n = String(key).trim().toLowerCase().replace(/\s+/g, '_');
    if (!want.has(n)) continue;
    const text = formatRegistrationFieldDisplayValue(key, raw);
    if (text && text !== '—') return text;
  }
  return '';
}

function statusBadgeStyle(status?: string) {
  if (status === 'active') {
    return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300';
  }
  if (status === 'Admission Cancelled') {
    return 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300';
  }
  return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
}

export function AdmissionStudentProfileView({
  admission,
  lead,
  collegeName,
  courseName,
  branchName,
  categoryName,
  casteName,
  reference1,
  studentProfileRegistrationEntries,
  courseQuotaRegistrationEntries,
  revealedAadhaars,
  onToggleAadhaar,
  maskAadhaar,
  revealedPhones,
  onTogglePhone,
}: Props) {
  const studentPhoto = pickStudentPortraitForAdmitCard(admission);
  const fatherPhoto =
    safeProfilePhotoSrc(admission.parents?.father?.photo) ||
    pickParentPhotoFromRegistration(admission.registrationFormData, 'father');
  const motherPhoto =
    safeProfilePhotoSrc(admission.parents?.mother?.photo) ||
    pickParentPhotoFromRegistration(admission.registrationFormData, 'mother');

  const comm = admission.address?.communication;
  const doorOrStreet = normalizeAddressFieldForDisplay(comm?.doorOrStreet);
  const landmark = normalizeAddressFieldForDisplay(comm?.landmark);
  const villageOrCity = normalizeAddressFieldForDisplay(comm?.villageOrCity);
  const mandal = normalizeAddressFieldForDisplay(comm?.mandal);
  const district = normalizeAddressFieldForDisplay(comm?.district);
  const state = normalizeAddressFieldForDisplay(comm?.state);
  const pinCode = normalizeAddressFieldForDisplay(comm?.pinCode);

  const academicYear =
    resolveRegistrationValue(courseQuotaRegistrationEntries, [
      'academic_year',
      'current_academic_year',
      'admission_academic_year',
      'application_academic_year',
    ]) || String(lead?.academicYear ?? '').trim();
  const semester = resolveRegistrationValue(courseQuotaRegistrationEntries, [
    'current_semester',
    'semester',
    'semister',
  ]);
  const extraCourseQuotaEntries = courseQuotaRegistrationEntries
    .filter(([key]) => {
      const n = String(key).trim().toLowerCase().replace(/\s+/g, '_');
      return ![
        'academic_year',
        'current_academic_year',
        'admission_academic_year',
        'application_academic_year',
        'current_semester',
        'semester',
        'semister',
      ].includes(n);
    })
    .map(([key, raw]) => ({
      key,
      label: formatRegistrationFieldLabel(key),
      value: formatRegistrationFieldDisplayValue(key, raw),
    }))
    .filter((entry) => entry.value && entry.value !== '—');

  const rollNo = resolveRegistrationValue(studentProfileRegistrationEntries, [
    'roll_no',
    'roll_number',
    'rollnumber',
  ]);
  const apaarId = resolveRegistrationValue(studentProfileRegistrationEntries, [
    'apaar_id',
    'apaarid',
    'apaar',
  ]);

  const isAdmissionDetailRegistrationKey = (normalizedKey: string) => {
    const n = normalizedKey;
    return (
      n === 'created_from' ||
      n === 'createdfrom' ||
      n === 'student_status' ||
      n === 'studentstatus' ||
      n === 'admission_date' ||
      n === 'admissiondate' ||
      n === 'scholar_status' ||
      n === 'scholarstatus' ||
      n === 'certificates_status' ||
      n === 'certificatesstatus' ||
      n === 'certification_status' ||
      n === 'certificationstatus' ||
      n === 'program_total_years' ||
      n === 'programtotalyears'
    );
  };

  const registrationDetailEntries = studentProfileRegistrationEntries
    .filter(([key, raw]) => {
      if (isRegistrationImageDataUrl(raw)) return false;
      const n = String(key).trim().toLowerCase().replace(/\s+/g, '_');
      if (
        n.includes('aadhaar') ||
        n.includes('aadhar') ||
        n.includes('phone') ||
        n.includes('mobile') ||
        n === 'father_name' ||
        n === 'fathername' ||
        n === 'roll_no' ||
        n === 'roll_number' ||
        n === 'rollnumber' ||
        n === 'apaar_id' ||
        n === 'apaarid' ||
        n === 'apaar' ||
        n === 'date_of_birth' ||
        n === 'dob' ||
        n === 'gender'
      ) {
        return false;
      }
      return true;
    })
    .map(([key, raw]) => ({
      key,
      normalizedKey: String(key).trim().toLowerCase().replace(/\s+/g, '_'),
      label: formatRegistrationFieldLabel(key),
      value: formatRegistrationFieldDisplayValue(key, raw),
    }))
    .filter((entry) => entry.value && entry.value !== '—');

  const admissionDetailExtras = registrationDetailEntries.filter(
    (entry) =>
      isAdmissionDetailRegistrationKey(entry.normalizedKey) &&
      entry.normalizedKey !== 'admission_date' &&
      entry.normalizedKey !== 'admissiondate'
  );
  const additionalStudentInfoDetails = registrationDetailEntries.filter(
    (entry) => !isAdmissionDetailRegistrationKey(entry.normalizedKey)
  );

  const fatherName =
    admission.parents?.father?.name ||
    resolveRegistrationValue(studentProfileRegistrationEntries, ['father_name', 'fathername']);

  const admissionDateFormatted =
    admission.admissionDate || admission.createdAt
      ? new Date(admission.admissionDate || admission.createdAt!).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : '—';

  const resolvedCategory = formatJoiningReservationGeneral(
    categoryName || admission.reservation?.general
  );
  const resolvedCaste = casteName || '';
  const otherReservations = admission.reservation?.other ?? [];
  const admissionPhase = String(
    admission.admissionPhase ||
      (lead?.admissionPhase as string | undefined) ||
      ''
  ).trim();
  const resolvedReference = String(reference1 || admission.referenceName || '').trim();
  const leadEmail = String(lead?.email || '').trim();
  const hasEmailInExtras = additionalStudentInfoDetails.some(
    (e) => e.normalizedKey === 'email' || e.normalizedKey === 'email_id'
  );
  const leadHallTicket = String(lead?.hallTicketNumber || '').trim();
  const hasHallTicketInExtras = additionalStudentInfoDetails.some(
    (e) => e.normalizedKey === 'hall_ticket_number' || e.normalizedKey === 'hallticketnumber'
  );

  const educationHistory = admission.educationHistory ?? [];
  const siblings = admission.siblings ?? [];
  const relatives = admission.address?.relatives ?? [];

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-50/60 shadow-sm dark:border-slate-700 dark:bg-slate-900/40">
      {/* Compact Top Identity & Photos Banner */}
      <div className="border-b border-slate-200/80 bg-white px-4 py-3.5 dark:border-slate-700/80 dark:bg-slate-900/70">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3.5 sm:items-center">
            <CompactPhoto src={studentPhoto} label="Student" variant="student" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-xl">
                  {admission.studentInfo?.name || '—'}
                </h2>
                <span
                  className={cn(
                    'inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize',
                    statusBadgeStyle(admission.status)
                  )}
                >
                  {admission.status === 'active' ? 'Active' : admission.status || '—'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                <span className="font-mono font-semibold text-slate-800 dark:text-slate-100">
                  Adm #{admission.admissionNumber || '—'}
                </span>
                {rollNo ? (
                  <span className="font-mono text-slate-600 dark:text-slate-300">
                    Roll #{rollNo}
                  </span>
                ) : null}
                {lead?.enquiryNumber ? (
                  <span className="font-mono text-slate-500 dark:text-slate-400">
                    Enq #{lead.enquiryNumber}
                  </span>
                ) : null}
                <span>Joined {admissionDateFormatted}</span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {[
                  collegeName,
                  admission.courseInfo?.programLevel,
                  courseName || admission.courseInfo?.course,
                  branchName || admission.courseInfo?.branch,
                  admission.courseInfo?.quota,
                  academicYear ? `Year ${academicYear}` : null,
                  semester ? `Sem ${semester}` : null,
                ]
                  .filter(Boolean)
                  .map((chip, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {chip}
                    </span>
                  ))}
              </div>
            </div>
          </div>

          {/* Father & Mother compact portraits */}
          <div className="flex items-center gap-3 self-start border-t border-slate-100 pt-2.5 dark:border-slate-800 lg:self-center lg:border-t-0 lg:border-l lg:pl-4 lg:pt-0">
            <CompactPhoto src={fatherPhoto} label="Father" variant="parent" />
            <CompactPhoto src={motherPhoto} label="Mother" variant="parent" />
          </div>
        </div>
      </div>

      {/* Single-Glance Multi-Column Data Grid */}
      <div className="p-3.5 sm:p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {/* Card 1: Admission & Course / Intake */}
          <ProfileDetailCard
            title="Admission & Course"
            icon={<GraduationCap className="h-3.5 w-3.5" aria-hidden />}
            bodyClassName="grid grid-cols-2 gap-x-3 gap-y-2.5"
          >
            <ProfileField label="Admission #" value={admission.admissionNumber} mono />
            <ProfileField label="Roll no" value={rollNo || '—'} mono />
            <ProfileField label="Program level" value={admission.courseInfo?.programLevel} />
            <ProfileField label="Quota" value={admission.courseInfo?.quota} />
            <ProfileField label="College" value={collegeName} className="col-span-2" />
            <ProfileField
              label="Course / Program"
              value={courseName || admission.courseInfo?.course}
            />
            <ProfileField label="Branch" value={branchName || admission.courseInfo?.branch} />
            <ProfileField label="Academic year" value={academicYear || '—'} />
            <ProfileField label="Semester" value={semester || '—'} />
            <ProfileField label="Admission date" value={admissionDateFormatted} />
            <ProfileField label="Reference" value={resolvedReference || '—'} />
            {admissionPhase ? (
              <ProfileField label="Admission phase" value={`Phase ${admissionPhase}`} />
            ) : null}
            {admission.leadSource ? (
              <ProfileField label="Lead source" value={admission.leadSource} />
            ) : null}
            {extraCourseQuotaEntries.map((entry) => (
              <ProfileField key={entry.key} label={entry.label} value={entry.value} />
            ))}
            {admissionDetailExtras.map((entry) => (
              <ProfileField
                key={entry.key}
                label={entry.label}
                value={entry.value}
                className={entry.value.length > 36 ? 'col-span-2' : undefined}
              />
            ))}
          </ProfileDetailCard>

          {/* Card 2: Student Profile & Contact */}
          <ProfileDetailCard
            title="Student Profile & Contact"
            icon={<User className="h-3.5 w-3.5" aria-hidden />}
            bodyClassName="grid grid-cols-2 gap-x-3 gap-y-2.5"
          >
            <MaskedPhoneField
              label="Mobile number"
              value={admission.studentInfo?.phone}
              phoneKey="student"
              revealed={!!revealedPhones.student}
              onToggle={onTogglePhone}
            />
            <MaskedPhoneField
              label="Preferred mobile"
              value={admission.studentInfo?.preferredMobileNumber}
              phoneKey="preferred"
              revealed={!!revealedPhones.preferred}
              onToggle={onTogglePhone}
            />
            <ProfileField
              label="Date of birth"
              value={formatDobDisplay(admission.studentInfo?.dateOfBirth)}
            />
            <ProfileField label="Gender" value={admission.studentInfo?.gender} />
            <MaskedAadhaarField
              label="Aadhaar number"
              value={admission.studentInfo?.aadhaarNumber}
              revealed={revealedAadhaars.student}
              onToggle={() => onToggleAadhaar('student')}
              maskAadhaar={maskAadhaar}
            />
            <ProfileField label="APAAR ID" value={apaarId || '—'} mono />
            <ProfileField
              label="Scholar applicable"
              value={
                admission.studentInfo?.isScholarApplicable !== undefined
                  ? admission.studentInfo.isScholarApplicable
                    ? 'Yes'
                    : 'No'
                  : '—'
              }
            />
            {leadEmail && !hasEmailInExtras ? (
              <ProfileField label="Email" value={leadEmail} />
            ) : null}
            {leadHallTicket && !hasHallTicketInExtras ? (
              <ProfileField label="Hall ticket #" value={leadHallTicket} mono />
            ) : null}
            {additionalStudentInfoDetails.map((entry) => (
              <ProfileField
                key={entry.key}
                label={entry.label}
                value={entry.value}
                className={entry.value.length > 36 ? 'col-span-2' : undefined}
              />
            ))}
          </ProfileDetailCard>

          {/* Card 3: Reservation & Qualifications */}
          <ProfileDetailCard
            title="Reservation & Qualifications"
            icon={<Award className="h-3.5 w-3.5" aria-hidden />}
            bodyClassName="grid grid-cols-2 gap-x-3 gap-y-2.5"
          >
            <ProfileField label="Category" value={resolvedCategory} />
            <ProfileField label="Caste" value={resolvedCaste || '—'} />
            <ProfileField
              label="EWS"
              value={
                admission.reservation?.isEws === true
                  ? 'Yes'
                  : admission.reservation?.isEws === false
                    ? 'No'
                    : '—'
              }
            />
            <ProfileField
              label="Merit"
              value={
                admission.qualifications?.merit === true
                  ? 'Yes'
                  : admission.qualifications?.merit === false
                    ? 'No'
                    : '—'
              }
            />
            <ProfileField
              label="AC / Non-AC"
              value={
                admission.qualifications?.ac === true
                  ? 'AC'
                  : admission.qualifications?.ac === false
                    ? 'Non-AC'
                    : '—'
              }
            />
            <ProfileField
              label="Qualified exams"
              value={formatJoiningQualifiedExams(admission.qualifications)}
            />
            <ProfileField
              label="Medium of instruction"
              value={formatJoiningQualificationMediums(
                admission.qualifications?.mediums,
                admission.qualifications?.otherMediumLabel
              )}
              className="col-span-2"
            />
            <div className="col-span-2">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                Other reservations
              </p>
              {otherReservations.length > 0 ? (
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {otherReservations.map((item) => (
                    <span
                      key={item}
                      className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-700 ring-1 ring-inset ring-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:ring-blue-800"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-0.5 text-[13px] font-medium text-slate-900 dark:text-slate-100">
                  —
                </p>
              )}
            </div>
          </ProfileDetailCard>

          {/* Card 4: Parents Information */}
          <ProfileDetailCard
            title="Parents Information"
            icon={<Users className="h-3.5 w-3.5" aria-hidden />}
            className="xl:col-span-2"
            bodyClassName="grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 rounded-lg border border-slate-100 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-800/30">
              <p className="col-span-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Father
              </p>
              <ProfileField label="Name" value={fatherName} />
              <MaskedPhoneField
                label="Mobile"
                value={admission.parents?.father?.phone}
                phoneKey="father"
                revealed={!!revealedPhones.father}
                onToggle={onTogglePhone}
              />
              <MaskedAadhaarField
                label="Aadhaar"
                value={admission.parents?.father?.aadhaarNumber}
                revealed={revealedAadhaars.father}
                onToggle={() => onToggleAadhaar('father')}
                maskAadhaar={maskAadhaar}
              />
              <ProfileField
                label="Occupation"
                value={admission.parents?.father?.occupation || '—'}
              />
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 rounded-lg border border-slate-100 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-800/30">
              <p className="col-span-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Mother
              </p>
              <ProfileField label="Name" value={admission.parents?.mother?.name} />
              <MaskedPhoneField
                label="Mobile"
                value={admission.parents?.mother?.phone}
                phoneKey="mother"
                revealed={!!revealedPhones.mother}
                onToggle={onTogglePhone}
              />
              <MaskedAadhaarField
                label="Aadhaar"
                value={admission.parents?.mother?.aadhaarNumber}
                revealed={revealedAadhaars.mother}
                onToggle={() => onToggleAadhaar('mother')}
                maskAadhaar={maskAadhaar}
              />
              <ProfileField
                label="Occupation"
                value={admission.parents?.mother?.occupation || '—'}
              />
            </div>
          </ProfileDetailCard>

          {/* Card 5: Communication Address */}
          <ProfileDetailCard
            title="Communication Address"
            icon={<MapPin className="h-3.5 w-3.5" aria-hidden />}
            bodyClassName="grid grid-cols-2 gap-x-3 gap-y-2.5"
          >
            <ProfileField label="Door / Street" value={doorOrStreet} className="col-span-2" />
            <ProfileField label="Landmark" value={landmark} />
            <ProfileField label="Village / City" value={villageOrCity} />
            <ProfileField label="Mandal" value={mandal} />
            <ProfileField label="District" value={district} />
            <ProfileField label="State" value={state} />
            <ProfileField label="PIN code" value={pinCode} mono />
          </ProfileDetailCard>

          {/* Card 6: Education History (all fields) */}
          {educationHistory.length > 0 ? (
            <ProfileDetailCard
              title="Education History"
              icon={<BookOpen className="h-3.5 w-3.5" aria-hidden />}
              className="md:col-span-2 xl:col-span-3"
            >
              <div className="overflow-x-auto rounded-lg border border-slate-200/80 dark:border-slate-800">
                <table className="min-w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                      <th className="px-3 py-2 whitespace-nowrap">Level</th>
                      <th className="px-3 py-2 whitespace-nowrap">Course / Branch</th>
                      <th className="px-3 py-2 whitespace-nowrap">Year</th>
                      <th className="px-3 py-2">Institution</th>
                      <th className="px-3 py-2">Institution Address</th>
                      <th className="px-3 py-2 whitespace-nowrap">Hall Ticket #</th>
                      <th className="px-3 py-2 whitespace-nowrap">Marks / Grade</th>
                      <th className="px-3 py-2 whitespace-nowrap">CET Rank</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {educationHistory.map((edu, idx) => {
                      const label =
                        edu.level === 'other' && edu.otherLevelLabel?.trim()
                          ? edu.otherLevelLabel
                          : edu.level?.replace(/_/g, ' ') || '—';
                      return (
                        <tr key={idx} className="bg-white dark:bg-slate-900/40">
                          <td className="px-3 py-2 font-semibold uppercase text-slate-800 dark:text-slate-100 whitespace-nowrap">
                            {label}
                          </td>
                          <td className="px-3 py-2 text-slate-700 dark:text-slate-300">
                            {edu.courseOrBranch || '—'}
                          </td>
                          <td className="px-3 py-2 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {edu.yearOfPassing || '—'}
                          </td>
                          <td className="px-3 py-2 text-slate-800 dark:text-slate-200">
                            {edu.institutionName || '—'}
                          </td>
                          <td className="px-3 py-2 text-slate-600 dark:text-slate-400">
                            {edu.institutionAddress || '—'}
                          </td>
                          <td className="px-3 py-2 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {edu.hallTicketNumber || '—'}
                          </td>
                          <td className="px-3 py-2 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                            {edu.totalMarksOrGrade || '—'}
                          </td>
                          <td className="px-3 py-2 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {edu.cetRank || '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </ProfileDetailCard>
          ) : null}

          {/* Card 7: Siblings */}
          {siblings.length > 0 ? (
            <ProfileDetailCard
              title="Siblings"
              icon={<Users className="h-3.5 w-3.5" aria-hidden />}
              bodyClassName="grid gap-2 sm:grid-cols-2"
            >
              {siblings.map((sibling, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                    {sibling.name || '—'}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {[sibling.relation, sibling.studyingStandard, sibling.institutionName]
                      .filter(Boolean)
                      .join(' · ') || '—'}
                  </p>
                </div>
              ))}
            </ProfileDetailCard>
          ) : null}

          {/* Card 8: Relatives / Guardians */}
          {relatives.length > 0 ? (
            <ProfileDetailCard
              title="Relatives & Guardians"
              icon={<Users className="h-3.5 w-3.5" aria-hidden />}
              className={siblings.length > 0 ? 'xl:col-span-2' : 'md:col-span-2 xl:col-span-3'}
              bodyClassName="grid gap-2 sm:grid-cols-2"
            >
              {relatives.map((relative, idx) => {
                const block = formatRelativeAddressBlock(relative);
                return (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                        {block.header}
                        {relative.isGuardian ? (
                          <span className="ml-2 rounded bg-[var(--primary-light)]/60 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-[var(--primary)] dark:bg-[var(--primary-light)]/20">
                            Guardian
                          </span>
                        ) : null}
                      </p>
                    </div>
                    {block.addressLine ? (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {block.addressLine}
                      </p>
                    ) : null}
                    {block.mobile ? (
                      <MaskedPhoneField
                        label="Mobile"
                        value={block.mobile}
                        phoneKey={`relative-${idx}`}
                        revealed={!!revealedPhones[`relative-${idx}`]}
                        onToggle={onTogglePhone}
                        className="mt-1.5"
                      />
                    ) : null}
                  </div>
                );
              })}
            </ProfileDetailCard>
          ) : null}

          {/* Card 9: Admission Remarks */}
          {admission.remarks ? (
            <ProfileDetailCard
              title="Admission Remarks"
              icon={<MessageSquareText className="h-3.5 w-3.5" aria-hidden />}
              className="md:col-span-2 xl:col-span-3"
            >
              <p className="whitespace-pre-wrap text-[13px] text-slate-800 dark:text-slate-200">
                {admission.remarks}
              </p>
            </ProfileDetailCard>
          ) : null}
        </div>
      </div>
    </div>
  );
}
