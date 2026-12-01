"use client";

import { useRef, useState } from "react";
import PhoneLink from "@/components/lp/PhoneLink";
import { COMPANY, SITE_URL } from "@/lib/constants";
import DateInput from "@/components/DateInput";
import {
  REFERENCE_FILE_TYPES,
  REFERENCE_MAX_FILE_MB,
  REFERENCE_REQUIRED_FIELDS,
  type ReferenceFieldError,
} from "@/lib/tenancyReference";

type YesNoNA = "Yes" | "No" | "Not Applicable" | "";

interface Props {
  token: string;
  tenantName: string;
  // The rental this agent manages, i.e. the only address they need. The
  // address the tenant is applying for with Home7 is deliberately NOT a
  // prop: the old agent has no need to know where the tenant is moving,
  // and client-component props end up in the page source even if unused.
  // Missing on requests made before the field was added.
  tenantCurrentAddress?: string;
  requestedAt: string;
  // Captured up front by Home7 staff when the request was created (same
  // fields the old Laravel admin form collected) — pre-filled here so the
  // previous agent filling this out isn't re-typing their own details,
  // matching propertyReferenceAgentForm.blade.php's `old('agent_name',
  // $reference->agent_name ?? '')` pattern.
  agentName: string;
  jobPosition?: string;
  agencyName: string;
  agentEmail: string;
}

const YES_NO_NA_OPTIONS = ["Yes", "No", "Not Applicable"] as const;

/** Clickable pill options standing in for the live site's radio buttons —
 * same pattern as AppraisalForm.tsx's PillGroup. Kept local rather than
 * shared since this form's needs (typed to YesNoNA specifically) are
 * narrower than that one's generic string options. */
function YesNoPills({
  value,
  onChange,
  options = YES_NO_NA_OPTIONS,
}: {
  value: YesNoNA;
  onChange: (v: YesNoNA) => void;
  options?: readonly string[];
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          onClick={() => onChange(opt as YesNoNA)}
          className={`rounded-full px-4 py-1.5 text-sm font-medium border transition-colors cursor-pointer ${
            value === opt
              ? "bg-brand-navy text-white border-brand-navy"
              : "bg-white text-slate-600 border-slate-300 hover:border-brand-gold-dark"
          }`}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

const inputClass = "w-full border border-slate-300 rounded px-3 py-2 text-sm bg-white";
const labelClass = "block text-sm font-medium text-brand-navy mb-1.5";

const Req = () => <span className="text-red-600">*</span>;

// Question text for every field that can come back with an error, so the
// error list names the question exactly as the agent sees it on screen.
const FIELD_LABELS: Record<string, string> = {
  ...REFERENCE_REQUIRED_FIELDS,
  tenancyAgreementCommencedDate: "Date tenancy agreement commenced",
  tenancyAgreementExpiresDate: "Date tenancy agreement expires",
  rentPaidTo: "When is their rent paid to?",
  lastRoutineInspectionDate: "When was the last routine inspection conducted?",
  tenantRating: "How would you rate this tenant?",
  tenantLedger: "Tenant Ledger",
  inspectionReport: "Inspection Report",
};

function labelFor(field: string) {
  return (
    FIELD_LABELS[field] ??
    field.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase())
  );
}

/** Questions shown as required (red *) that don't actually block
 * submission. If any are left blank, the agent gets a "are you sure?"
 * popup listing them, so they're nudged to complete the reference but
 * never stuck. Follow-ups only count when their parent answer makes them
 * appear (they aren't in the DOM otherwise). */
const RECOMMENDED_FIELDS: Array<{ name: string; label: string }> = [
  { name: "jobPosition", label: "What is your job position?" },
  { name: "leaseholderOrApprovedOccupant", label: "Is/was the tenant a leaseholder or approved occupant?" },
  { name: "propertyType", label: "What kind of property were/are they renting?" },
  { name: "leaseType", label: "Lease Type" },
  { name: "tenancyAgreementCommencedDate", label: "Date tenancy agreement commenced" },
  { name: "tenancyAgreementExpiresDate", label: "Date tenancy agreement expires" },
  { name: "tenancyTerminatedByOffice", label: "Did your office terminate the tenancy?" },
  { name: "weeklyRentPaid", label: "Can you confirm the weekly rent paid?" },
  { name: "rentPaidTo", label: "When is their rent paid to?" },
  { name: "rentPaidLateCount", label: "How often was the rent paid late?" },
  { name: "rentLateFrequency", label: "Max. period of arrears in days" },
  { name: "rentDefaultNoticeIssued", label: "During their tenancy was a Rent Default Notice issued?" },
  { name: "rentDefaultNoticeIssuedReason", label: "Rent Default Notice: reason" },
  { name: "noticesIssuedByOffice", label: "Were any Notices ever issued by your office?" },
  { name: "noticesIssuedByOfficeReason", label: "Notices issued by your office: reason" },
  { name: "tenantServedNotices", label: "Has the tenant served any Notices on the landlord?" },
  { name: "tenantServedNoticesReason", label: "Notices served by the tenant: reason" },
  { name: "routineInspectionsConducted", label: "Did you carry out periodic/routine inspections?" },
  { name: "lastRoutineInspectionDate", label: "When was the last routine inspection conducted?" },
  { name: "routineInspectionFeedback", label: "How did you find the routine inspections?" },
  { name: "propertyCleanAndWellMaintained", label: "Was the property found to be clean, undamaged and well maintained?" },
  { name: "tenantCaredForProperty", label: "Did they care for the property?" },
  { name: "gardensKeptNeat", label: "Were the gardens kept neat and tidy?" },
  { name: "complaintsReceived", label: "Did you receive any complaints during the tenancy?" },
  { name: "tenantKeptPets", label: "Did the tenant keep any pets on the property?" },
  { name: "petDetails", label: "Pet details (kind/breed, how many, behaviour)" },
  { name: "fullBondRefundReceived", label: "Did they/will they receive a full bond refund?" },
  { name: "whyNotListDeductions", label: "Why not? List deductions" },
  { name: "vacateInspectionDone", label: "Has the Vacate Inspection been done?" },
  { name: "propertyConditionOnVacate", label: "Condition of the property when they vacated" },
  { name: "tenantCooperative", label: "Was/is the tenant co-operative and pleasant to deal with?" },
  { name: "tenantRating", label: "How would you rate this tenant?" },
  { name: "wouldRentAgainWhyNot", label: "Would you rent again: why not?" },
  { name: "tenantLeavingReason", label: "What is/was the reason for the tenant leaving this property?" },
  { name: "listedAsDefaulter", label: "Do you have plans to list or have you listed this person as a defaulter?" },
  { name: "socialMediaNegativePosts", label: "Have the tenants posted damaging comments on social media?" },
  { name: "socialMediaNegativePostsExample", label: "Social media: please provide an example" },
  { name: "tenantLedger", label: "Tenant Ledger (file upload)" },
];

const FILE_FIELDS = [
  { input: "tenantLedger", urlField: "tenantLedgerUrl" },
  { input: "inspectionReport", urlField: "inspectionReportUrl" },
] as const;

/** A friendly message for a failed response, even when the body isn't JSON
 * (e.g. a proxy's HTML error page), which is what used to collapse into a
 * bare "Submission failed" with no way to tell what was wrong. */
function messageForStatus(status: number) {
  if (status === 413) return "The files attached are too large to send. Please attach smaller files, or leave them out and email them to us instead.";
  if (status === 409) return "This reference has already been submitted or closed. Thank you.";
  if (status === 404) return "This reference link is no longer valid. Please contact Home7 Real Estate.";
  return `We couldn't save your answers (error ${status}). Please try again, or call Home7 Real Estate and we'll help.`;
}

export function TenancyReferenceForm({
  token,
  tenantName,
  tenantCurrentAddress,
  requestedAt,
  agentName,
  jobPosition,
  agencyName,
  agentEmail,
}: Props) {
  const [screen, setScreen] = useState<"intro" | "form" | "declined" | "submitted">("intro");
  const [status, setStatus] = useState<"idle" | "submitting" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  // Every problem found on the last submit attempt, all at once, so the
  // agent gets one list of exactly what to fix instead of discovering
  // problems one bounce at a time. Each is also ringed red in the form.
  const [fieldErrors, setFieldErrors] = useState<ReferenceFieldError[]>([]);
  // File -> uploaded URL, so a retry after a failed submit doesn't upload
  // the same file again.
  const uploadedFiles = useRef(new Map<File, string>());
  // Validated answers waiting on the "some questions are unanswered, submit
  // anyway?" popup. Null when the popup is closed.
  const [pending, setPending] = useState<{
    data: Record<string, string>;
    files: Array<{ urlField: string; field: string; file: File }>;
    missing: Array<{ name: string; label: string }>;
  } | null>(null);

  function errorFor(name: string) {
    return fieldErrors.find((e) => e.field === name);
  }

  function fieldHighlightClass(name: string) {
    return errorFor(name) ? "rounded-lg ring-2 ring-red-400 ring-offset-2 -mx-2 px-2 py-1" : "";
  }

  function fieldError(name: string) {
    const err = errorFor(name);
    return err ? <p className="mt-1.5 text-sm text-red-600">{err.message}</p> : null;
  }

  function scrollToField(name: string) {
    // Pills have a wrapper id; dates scroll to their visible text box; any
    // other field scrolls to the input itself.
    const el =
      document.getElementById(`field-${name}`) ??
      document.querySelector<HTMLElement>(`[data-date-for="${name}"]`) ??
      document.querySelector<HTMLElement>(`form [name="${name}"]:not([type="hidden"])`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (el && "focus" in el && el.tagName !== "DIV") (el as HTMLInputElement).focus({ preventScroll: true });
  }

  function showErrors(errors: ReferenceFieldError[], message: string) {
    setFieldErrors(errors);
    setErrorMsg(message);
    setStatus("error");
    if (errors[0]) scrollToField(errors[0].field);
  }

  async function uploadFile(file: File): Promise<string> {
    const cached = uploadedFiles.current.get(file);
    if (cached) return cached;
    const presign = await fetch(`/api/property-reference-request/${token}/upload`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filename: file.name, contentType: file.type }),
    });
    const body = await presign.json().catch(() => null);
    if (!presign.ok || !body?.uploadUrl) {
      throw new Error(body?.error ?? "We couldn't upload this file. Please try again.");
    }
    const put = await fetch(body.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
    });
    if (!put.ok) throw new Error("We couldn't upload this file. Please try again.");
    uploadedFiles.current.set(file, body.publicUrl);
    return body.publicUrl as string;
  }

  // Only the fields that drive a conditional section need to be controlled
  // state — everything else is read straight out of FormData on submit.
  const [rentPaidOnTime, setRentPaidOnTime] = useState<YesNoNA>("");
  const [rentDefaultNoticeIssued, setRentDefaultNoticeIssued] = useState<YesNoNA>("");
  const [noticesIssuedByOffice, setNoticesIssuedByOffice] = useState<YesNoNA>("");
  const [tenantServedNotices, setTenantServedNotices] = useState<YesNoNA>("");
  const [routineInspectionsConducted, setRoutineInspectionsConducted] = useState<YesNoNA>("");
  const [complaintsReceived, setComplaintsReceived] = useState<YesNoNA>("");
  const [tenantKeptPets, setTenantKeptPets] = useState<YesNoNA>("");
  const [fullBondRefundReceived, setFullBondRefundReceived] = useState<YesNoNA>("");
  const [vacateInspectionDone, setVacateInspectionDone] = useState<YesNoNA>("");
  const [wouldRentAgain, setWouldRentAgain] = useState<YesNoNA>("");
  const [socialMediaNegativePosts, setSocialMediaNegativePosts] = useState<YesNoNA>("");
  // A handful of top-level pills also need controlled state simply because
  // a hidden input has to carry their value into FormData (no native name
  // attribute on a <button>).
  const [leaseholder, setLeaseholder] = useState<YesNoNA>("");
  const [terminatedByOffice, setTerminatedByOffice] = useState<YesNoNA>("");
  const [tenantCared, setTenantCared] = useState<YesNoNA>("");
  const [gardensNeat, setGardensNeat] = useState<YesNoNA>("");
  const [tenantCooperative, setTenantCooperative] = useState<YesNoNA>("");

  async function handleDecline(reason: "call_me_instead" | "unknown_contact") {
    setStatus("submitting");
    try {
      const res = await fetch(`/api/property-reference-request/${token}/decline`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      if (!res.ok) throw new Error();
      setScreen("declined");
    } catch {
      setErrorMsg("Something went wrong - please try again.");
      setStatus("error");
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setErrorMsg("");
    setFieldErrors([]);

    // Plain strings only; files are uploaded separately below.
    const data: Record<string, string> = {};
    for (const [key, value] of new FormData(form).entries()) {
      if (typeof value === "string") data[key] = value.trim();
    }

    // Only a handful of questions are mandatory (see
    // REFERENCE_REQUIRED_FIELDS). Everything else may be left blank, but
    // anything that IS filled in must make sense, e.g. a full date.
    const errors: ReferenceFieldError[] = [];
    const requiredMessages: Record<keyof typeof REFERENCE_REQUIRED_FIELDS, string> = {
      agentName: "Please enter your name.",
      agencyName: "Please enter your agency's name.",
      agentEmail: "Please enter your email address.",
      rentPaidOnTime: "Please choose Yes, No or Not Applicable.",
      wouldRentAgain: "Please choose Yes, No or Not Applicable.",
    };
    for (const [field, message] of Object.entries(requiredMessages)) {
      if (!data[field]) errors.push({ field, message });
    }
    if (data.agentEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.agentEmail)) {
      errors.push({ field: "agentEmail", message: "Please enter a valid email address." });
    }
    form.querySelectorAll<HTMLInputElement>("input[data-date-for]").forEach((input) => {
      if (input.value && !input.validity.valid) {
        errors.push({ field: input.dataset.dateFor!, message: "Please enter the full date as DD/MM/YYYY, or leave it blank." });
      }
    });
    if (data.tenantRating) {
      const n = Number(data.tenantRating);
      if (!Number.isInteger(n) || n < 1 || n > 5) {
        errors.push({ field: "tenantRating", message: "Please enter a number from 1 to 5, or leave it blank." });
      }
    }
    const files: Array<{ urlField: string; field: string; file: File }> = [];
    for (const { input, urlField } of FILE_FIELDS) {
      const file = (form.elements.namedItem(input) as HTMLInputElement | null)?.files?.[0];
      if (!file) continue;
      if (!(REFERENCE_FILE_TYPES as readonly string[]).includes(file.type)) {
        errors.push({ field: input, message: `"${file.name}" isn't a supported file. Please use PDF, JPG, PNG, DOC or DOCX.` });
      } else if (file.size > REFERENCE_MAX_FILE_MB * 1024 * 1024) {
        errors.push({ field: input, message: `"${file.name}" is larger than ${REFERENCE_MAX_FILE_MB}MB. Please attach a smaller file, or leave it out and email it to us.` });
      } else {
        files.push({ urlField, field: input, file });
      }
    }
    if (errors.length) {
      showErrors(errors, errors.length === 1 ? "Please fix 1 thing before submitting:" : `Please fix these ${errors.length} things before submitting:`);
      return;
    }

    // Not blocking, but worth a nudge: list the unanswered questions that
    // are on screen and let the agent choose to finish them or submit.
    const missing = RECOMMENDED_FIELDS.filter(({ name }) => {
      const el = form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement | null;
      if (!el) return false; // follow-up question not shown
      if (el instanceof HTMLInputElement && el.type === "file") return !el.files?.length;
      return !el.value.trim();
    });
    if (missing.length) {
      setPending({ data, files, missing });
      return;
    }

    await sendReference(data, files);
  }

  async function sendReference(
    data: Record<string, string>,
    files: Array<{ urlField: string; field: string; file: File }>
  ) {
    setPending(null);
    setStatus("submitting");

    for (const { urlField, field, file } of files) {
      try {
        data[urlField] = await uploadFile(file);
      } catch (err) {
        showErrors(
          [{ field, message: err instanceof Error ? err.message : "We couldn't upload this file. Please try again." }],
          "Please fix 1 thing before submitting:"
        );
        return;
      }
    }

    try {
      const res = await fetch(`/api/property-reference-request/${token}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        const serverErrors: ReferenceFieldError[] = (body?.fieldErrors ?? []).map((fe: ReferenceFieldError) => ({
          ...fe,
          field: fe.field.replace(/Url$/, ""),
        }));
        if (serverErrors.length) {
          showErrors(serverErrors, body.error ?? "Please fix these things before submitting:");
        } else {
          showErrors([], typeof body?.error === "string" ? body.error : messageForStatus(res.status));
        }
        return;
      }
      // Confirmation in place rather than a redirect: this is a one-off
      // form for someone at another agency, so they need a clear "done".
      setScreen("submitted");
    } catch {
      showErrors([], "We couldn't reach Home7 to save your answers. Please check your internet connection and press Submit again.");
    }
  }

  if (screen === "declined") {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-8 text-center">
        <p className="font-display text-xl text-brand-navy">Thank you</p>
        <p className="mt-2 text-slate-500">We&apos;ve recorded your response.</p>
      </div>
    );
  }

  if (screen === "submitted") {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-8 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-green-100">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M20 6 9 17l-5-5" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <p className="font-display text-xl text-brand-navy">Reference submitted</p>
        <p className="mt-2 text-slate-500">
          Thank you for your assistance - {tenantName}&apos;s reference has been sent to Home7 Real
          Estate.
        </p>
      </div>
    );
  }

  if (screen === "intro") {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-6 sm:p-8">
        {/* "Visible to Agents only" notice — same icon/meaning as the old
            Laravel site's div-note block (folder-lock.svg, stroke #333333,
            reproduced inline below rather than as a static asset since it's
            the only place this icon is used), but split into a proper
            label + sentence: the old site's own copy ran "Visible to
            Agents only" straight into "Please note, ..." with no
            punctuation between them — a genuine grammar bug there, not
            something worth reproducing just to match exactly. */}
        <div className="flex items-start gap-4 pb-4">
          <svg width="28" height="28" viewBox="0 0 50 50" fill="none" className="shrink-0 mt-0.5" aria-hidden="true">
            <path d="M41.0715 30.357V17.857C41.0715 16.9098 40.6952 16.0014 40.0254 15.3317C39.3556 14.6619 38.4472 14.2856 37.5 14.2856H21.4286L17.8572 8.92847H8.92861C7.9814 8.92847 7.073 9.30474 6.40322 9.97451C5.73345 10.6443 5.35718 11.5527 5.35718 12.4999V37.4999C5.35718 38.4471 5.73345 39.3555 6.40322 40.0253C7.073 40.6951 7.9814 41.0713 8.92861 41.0713H20.5358" stroke="#333333" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M26.0205 29.9802V25.3884C26.0191 23.965 26.5466 22.5918 27.5007 21.5355C28.4548 20.4791 29.7673 19.8149 31.1835 19.6719C32.5997 19.5288 34.0185 19.9171 35.1646 20.7613C36.3106 21.6056 37.1021 22.8455 37.3853 24.2404V29.9802M37.3853 29.9802H23.7246C22.4566 29.9802 21.4287 31.0082 21.4287 32.2762V40.3119C21.4287 41.5799 22.4566 42.6078 23.7246 42.6078H39.7961C41.0641 42.6078 42.092 41.5799 42.092 40.3119V32.2762C42.092 31.0082 41.0641 29.9802 39.7961 29.9802H37.3853Z" stroke="#333333" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div>
            <p className="text-sm font-semibold text-[#333333]">Visible to Agents only</p>
            <p className="text-sm text-slate-700">
              Please note, your reference response is only visible to agents and will{" "}
              <u>not</u> be visible to the applicant.
            </p>
          </div>
        </div>

        {/* Matches the old Laravel site's intro sentence — present there,
            missing from this rebuild's first pass, restored per the user's
            direct comparison request. Uses COMPANY.address (the correct
            current address) rather than copying the old site's own slightly
            wrong "Suite – 7" text verbatim. */}
        <p className="mb-4 text-sm text-slate-600">
          Please complete this property reference request from Home7 Real Estate | {COMPANY.address}:
        </p>

        {/* main-section box: old CSS is background:#F5F5F5; border:1px solid
            #CED4DA; border-radius:5px — same values here via arbitrary
            classes rather than the Tailwind slate-50/200 approximation this
            previously used. */}
        <div className="rounded-[5px] bg-[#F5F5F5] border border-[#CED4DA] p-5 grid gap-3">
          <div>
            <p className="text-sm text-slate-700">Applicant Name</p>
            <p className="text-[16px] font-semibold text-[#333333]">{tenantName}</p>
          </div>
          {/* Older requests have no current address; the row is left out
              rather than falling back to the new (applying-for) address. */}
          {tenantCurrentAddress && (
            <div>
              <p className="text-sm text-slate-700">Address</p>
              <p className="text-[16px] font-semibold text-[#333333]">{tenantCurrentAddress}</p>
            </div>
          )}
          <div>
            <p className="text-sm text-slate-700">Date Requested</p>
            <p className="text-[16px] font-semibold text-[#333333]">{requestedAt}</p>
          </div>
        </div>

        {/* div-info box: old CSS is background: rgba(208,98,41,0.1);
            color: #D06229 — reproduced exactly, with the lightball.svg
            lightbulb icon (fill #D06229) inline. */}
        <div className="mt-5 flex items-center gap-2.5 rounded-[5px] bg-[#D06229]/10 px-6 py-3 text-[#D06229] text-sm">
          <svg width="20" height="23" viewBox="0 0 29 33" fill="none" className="shrink-0" aria-hidden="true">
            <path d="M14.5252 7.11279C9.85449 7.11279 6.03857 10.9287 6.03857 15.5994C6.03857 18.0416 7.10703 20.3922 8.90814 21.9796C10.2513 23.3228 10.1292 26.1924 10.0987 26.2229C10.0987 26.3755 10.1292 26.4976 10.2513 26.6197C10.3429 26.7113 10.4956 26.7724 10.6177 26.7724H18.4021C18.5548 26.7724 18.6769 26.7113 18.7685 26.6197C18.86 26.5282 18.9211 26.3755 18.9211 26.2229C18.9211 26.1924 18.7685 23.3228 20.1117 21.9796C20.1422 21.9491 20.1727 21.9185 20.2032 21.888C21.9738 20.2701 23.0117 17.9805 23.0117 15.5994C23.0117 10.9287 19.1958 7.11279 14.5252 7.11279ZM19.4095 21.1859C19.379 21.2164 19.3179 21.2775 19.3179 21.308C18.1274 22.5901 17.9137 24.6965 17.8832 25.7039H11.1366C11.1061 24.6965 10.8924 22.4986 9.61027 21.1859C7.99232 19.7816 7.04597 17.7363 7.04597 15.5689C7.04597 11.4477 10.3734 8.12019 14.4946 8.12019C18.6158 8.12019 21.9433 11.4477 21.9433 15.5689C21.9433 17.7363 21.0275 19.7816 19.4095 21.1859Z" fill="#D06229" />
            <path d="M14.4946 9.28027C14.2198 9.28027 13.9756 9.52449 13.9756 9.79924C13.9756 10.074 14.2198 10.3182 14.4946 10.3182C17.5778 10.3182 20.0505 12.8214 20.0505 15.8742C20.0505 16.1489 20.2947 16.3931 20.5695 16.3931C20.8442 16.3931 21.0884 16.1489 21.0884 15.8742C21.119 12.2414 18.1578 9.28027 14.4946 9.28027Z" fill="#D06229" />
            <path d="M17.8832 27.3525H11.1061C10.404 27.3525 9.82397 27.9326 9.82397 28.6347C9.82397 29.3368 10.404 29.9168 11.1061 29.9168H17.8526C18.5853 29.8863 19.1653 29.3368 19.1653 28.6347C19.1653 27.9326 18.5853 27.3525 17.8832 27.3525ZM17.8832 28.8484H11.1061C10.984 28.8484 10.8619 28.7568 10.8619 28.6042C10.8619 28.4515 10.9535 28.3599 11.1061 28.3599H17.8526C17.9748 28.3599 18.0969 28.4515 18.0969 28.6042C18.0969 28.7568 18.0053 28.8484 17.8832 28.8484Z" fill="#D06229" />
            <path d="M16.8757 30.4358H12.1134C11.4113 30.4358 10.8313 31.0158 10.8313 31.7179C10.8313 32.4201 11.4113 33.0001 12.1134 33.0001H16.8757C17.5778 33.0001 18.1578 32.4201 18.1578 31.7179C18.1578 30.9853 17.5778 30.4358 16.8757 30.4358ZM16.8757 31.9316H12.1134C11.9913 31.9316 11.8692 31.84 11.8692 31.6874C11.8692 31.5348 11.9608 31.4432 12.1134 31.4432H16.8757C16.9978 31.4432 17.1199 31.5348 17.1199 31.6874C17.1199 31.84 16.9978 31.9316 16.8757 31.9316Z" fill="#D06229" />
            <path d="M14.4946 4.5791C14.7998 4.5791 15.0135 4.33488 15.0135 4.06013V0.518964C15.0135 0.244218 14.7693 0 14.4946 0C14.2198 0 13.9756 0.244218 13.9756 0.518964V4.06013C13.9756 4.33488 14.2198 4.5791 14.4946 4.5791Z" fill="#D06229" />
            <path d="M23.1339 2.62531C22.8897 2.44214 22.5845 2.53372 22.4318 2.74742L20.4781 5.67804C20.2949 5.92225 20.356 6.25805 20.6002 6.41069C20.6918 6.47175 20.7834 6.50227 20.8749 6.50227C21.0581 6.50227 21.2107 6.41069 21.3023 6.25805L23.2561 3.32743C23.4392 3.11374 23.3782 2.77794 23.1339 2.62531Z" fill="#D06229" />
            <path d="M8.29759 6.38012C8.38917 6.38012 8.48075 6.3496 8.57233 6.28854C8.81655 6.13591 8.87761 5.80011 8.72497 5.55589L6.83228 2.59474C6.67964 2.35052 6.34384 2.28947 6.09962 2.4421C5.8554 2.59474 5.79435 2.93054 5.94699 3.17476L7.83968 6.13591C7.96179 6.31907 8.11442 6.38012 8.29759 6.38012Z" fill="#D06229" />
            <path d="M4.60379 9.61615L1.52053 7.93715C1.27631 7.81504 0.940512 7.90663 0.818403 8.15084C0.665767 8.39506 0.757349 8.73086 1.03209 8.85297L4.11535 10.532C4.20693 10.5625 4.26799 10.593 4.35957 10.593C4.54273 10.593 4.7259 10.5014 4.81748 10.3183C4.93959 10.0741 4.84801 9.73826 4.60379 9.61615Z" fill="#D06229" />
            <path d="M28.2014 8.15084C28.0793 7.90663 27.7435 7.81504 27.4992 7.93715L24.3855 9.61615C24.1412 9.73826 24.0497 10.0741 24.1718 10.3183C24.2634 10.5014 24.4465 10.593 24.6297 10.593C24.7213 10.593 24.8128 10.5625 24.8739 10.532L27.9877 8.85297C28.2319 8.73086 28.3235 8.39506 28.2014 8.15084Z" fill="#D06229" />
          </svg>
          <p>
            The information you provide will be used in assessing <span className="font-medium">{tenantName}</span>&apos;s
            application for rental with{" "}
            <span className="font-medium">Home7 Real Estate | {COMPANY.address}</span>
          </p>
        </div>

        {/* Button row: colors match the old site's actual rendered buttons —
            Start Reference is Bootstrap's .btn-info (#0dcaf0, white text via
            .text-light) since .btn-green (also on that element) was never a
            defined class there; "I don't know" is Bootstrap's .bg-light +
            .border-black + .text-dark; "Call Me instead" is a bare,
            unstyled .btn (its own .btn-callMe class was likewise never
            defined) — i.e. plain dark text with the call.svg icon, no
            background or border. */}
        <div className="mt-6 text-center">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setScreen("form")}
              className="rounded px-6 py-2.5 font-medium text-white bg-[#0dcaf0] hover:bg-[#31d2f2] transition cursor-pointer"
            >
              Start Reference
            </button>
            <button
              type="button"
              disabled={status === "submitting"}
              onClick={() => handleDecline("call_me_instead")}
              className="inline-flex items-center gap-1.5 rounded px-3 py-2.5 font-semibold text-[#333333] hover:text-brand-navy transition cursor-pointer disabled:opacity-50"
            >
              <svg width="14" height="13" viewBox="0 0 14 13" fill="none" aria-hidden="true">
                <path fillRule="evenodd" clipRule="evenodd" d="M9.50893 8.84036C9.50893 8.84036 4.60646 13.0746 1.8435 11.7398C1.8435 11.7398 1.07991 11.1479 1.00596 10.5664C0.932 9.98485 1.5664 9.59482 1.81156 9.46229C2.39849 9.14354 3.00219 8.84654 3.60109 8.5441C3.79035 8.44827 3.99557 8.34021 4.21917 8.39322C4.34853 8.42448 4.48189 8.45846 4.60007 8.51148C5.0217 8.69906 5.36747 8.87576 5.82424 9.05179C5.82424 9.05179 6.29046 8.9228 8.02968 7.4242C9.87751 5.83181 9.62779 5.23973 9.62779 5.23973C9.38743 4.94953 9.16863 4.64573 8.98656 4.32562C8.9083 4.18765 8.8005 4.05444 8.75498 3.90424C8.70867 3.75337 8.80369 3.6453 8.88355 3.51277C9.06082 3.21645 9.25008 2.92557 9.44652 2.63808C9.7851 2.14127 10.1309 1.62338 10.5629 1.17958C10.6084 1.13336 10.7146 0.994718 10.8016 1.00016C11.7623 1.05521 12.7086 1.87281 12.7086 1.87281C14.1955 4.18629 9.50893 8.84036 9.50893 8.84036Z" stroke="#333333" />
              </svg>
              Call Me instead
            </button>
          </div>

          {/* "OR" divider: matches the old .line-seperator (two 125px lines
              flanking centered text) via flex instead of the original's
              absolutely-positioned pseudo-elements — same visual result. */}
          <div className="flex items-center gap-4 my-4 max-w-xs mx-auto">
            <div className="flex-1 h-px bg-[#CED4DA]" />
            <span className="text-sm font-semibold text-slate-500">OR</span>
            <div className="flex-1 h-px bg-[#CED4DA]" />
          </div>

          <button
            type="button"
            disabled={status === "submitting"}
            onClick={() => handleDecline("unknown_contact")}
            className="rounded px-6 py-2.5 font-medium text-[#212529] bg-[#f8f9fa] border border-black hover:bg-slate-100 transition cursor-pointer disabled:opacity-50"
          >
            I don&apos;t know {tenantName}
          </button>

          {errorMsg && <p className="mt-3 text-sm text-red-600">{errorMsg}</p>}
        </div>

        {/* Matches the old Laravel site's "requested by" footer — present
            there, missing from this rebuild's first pass. Gives the agent
            filling this out somewhere to go if they have a question about
            the request itself, rather than no contact info at all. */}
        <div className="mt-8 pt-6 border-t border-slate-200 text-sm text-slate-500 space-y-1">
          <p>
            This reference is requested by: <span className="text-slate-700">Home7 Real Estate | {COMPANY.address}</span>
          </p>
          <p>
            From: <span className="text-slate-700">Home7 Real Estate</span>
          </p>
          <p>
            Email: <a href={`mailto:${COMPANY.email}`} className="text-brand-gold-dark hover:underline">{COMPANY.email}</a>
          </p>
          <p>
            Phone: <PhoneLink location="tenancy-reference" className="text-brand-gold-dark hover:underline" />
          </p>
          <p>
            Website: <a href={SITE_URL} className="text-brand-gold-dark hover:underline">{SITE_URL.replace(/^https?:\/\//, "")}</a>
          </p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="rounded-lg border border-slate-200 bg-white p-6 sm:p-8 space-y-8">
      <section className="space-y-4">
        <p className="text-red-600 text-sm font-medium">Mandatory Questions</p>

        <div id="field-agentName" className={fieldHighlightClass("agentName")}>
          <label className={labelClass}>What is your name? <Req /></label>
          <input name="agentName" defaultValue={agentName} className={inputClass} />
          {fieldError("agentName")}
        </div>
        <div>
          <label className={labelClass}>What is your job position? <Req /></label>
          <input name="jobPosition" defaultValue={jobPosition} className={inputClass} />
        </div>
        <div id="field-leaseholderOrApprovedOccupant" className={fieldHighlightClass("leaseholderOrApprovedOccupant")}>
          <label className={labelClass}>
            Can you confirm that this tenant is/was a leaseholder or an approved occupant at the
            mentioned property? <Req />
          </label>
          <YesNoPills value={leaseholder} onChange={setLeaseholder} />
          <input type="hidden" name="leaseholderOrApprovedOccupant" value={leaseholder} />
        </div>
        <div id="field-agencyName" className={fieldHighlightClass("agencyName")}>
          <label className={labelClass}>Name of Real Estate Agency <Req /></label>
          <input name="agencyName" defaultValue={agencyName} className={inputClass} />
          {fieldError("agencyName")}
        </div>
        <div id="field-agentEmail" className={fieldHighlightClass("agentEmail")}>
          <label className={labelClass}>Email of Agent <Req /></label>
          <input name="agentEmail" type="email" defaultValue={agentEmail} className={inputClass} />
          {fieldError("agentEmail")}
        </div>
        <div>
          <label className={labelClass}>
            What kind of property were/are they renting? (house/apartment/any gardens/old/new) <Req />
          </label>
          <input name="propertyType" className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Lease Type <Req /></label>
          <select name="leaseType" className={inputClass}>
            <option value="">Select…</option>
            <option value="Fixed Term">Fixed Term</option>
            <option value="Periodic">Periodic</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div id="field-tenancyAgreementCommencedDate" className={fieldHighlightClass("tenancyAgreementCommencedDate")}>
            <label className={labelClass}>Date tenancy agreement commenced <Req /></label>
            <DateInput name="tenancyAgreementCommencedDate" />
            {fieldError("tenancyAgreementCommencedDate")}
          </div>
          <div id="field-tenancyAgreementExpiresDate" className={fieldHighlightClass("tenancyAgreementExpiresDate")}>
            <label className={labelClass}>Date tenancy agreement expires <Req /></label>
            <DateInput name="tenancyAgreementExpiresDate" />
            {fieldError("tenancyAgreementExpiresDate")}
          </div>
        </div>
        <div id="field-tenancyTerminatedByOffice" className={fieldHighlightClass("tenancyTerminatedByOffice")}>
          <label className={labelClass}>Did your office terminate the tenancy? <Req /></label>
          <YesNoPills value={terminatedByOffice} onChange={setTerminatedByOffice} />
          <input type="hidden" name="tenancyTerminatedByOffice" value={terminatedByOffice} />
        </div>
      </section>

      <section className="space-y-4 pt-6 border-t border-slate-100">
        <div>
          <label className={labelClass}>Can you confirm the weekly rent paid? <Req /></label>
          <input name="weeklyRentPaid" className={inputClass} />
        </div>
        <div id="field-rentPaidTo" className={fieldHighlightClass("rentPaidTo")}>
          <label className={labelClass}>When is their rent paid to? <Req /></label>
          <DateInput name="rentPaidTo" />
          {fieldError("rentPaidTo")}
        </div>
        <div id="field-rentPaidOnTime" className={fieldHighlightClass("rentPaidOnTime")}>
          <label className={labelClass}>Was rent paid on time? <Req /></label>
          <YesNoPills value={rentPaidOnTime} onChange={setRentPaidOnTime} />
          {fieldError("rentPaidOnTime")}
          <input type="hidden" name="rentPaidOnTime" value={rentPaidOnTime} />
          {rentPaidOnTime === "No" && (
            <div className="mt-3 ml-2 space-y-3">
              <div>
                <label className={labelClass}>How often was the rent paid late? <Req /></label>
                <input name="rentPaidLateCount" className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Max. period of arrears in days <Req /></label>
                <input name="rentLateFrequency" className={inputClass} />
              </div>
            </div>
          )}
        </div>
        <div id="field-rentDefaultNoticeIssued" className={fieldHighlightClass("rentDefaultNoticeIssued")}>
          <label className={labelClass}>During their tenancy was a Rent Default Notice issued? <Req /></label>
          <YesNoPills value={rentDefaultNoticeIssued} onChange={setRentDefaultNoticeIssued} />
          <input type="hidden" name="rentDefaultNoticeIssued" value={rentDefaultNoticeIssued} />
          {rentDefaultNoticeIssued === "Yes" && (
            <div className="mt-3 ml-2">
              <label className={labelClass}>Reason <Req /></label>
              <input name="rentDefaultNoticeIssuedReason" className={inputClass} />
            </div>
          )}
        </div>
      </section>

      <section className="space-y-4 pt-6 border-t border-slate-100">
        <div id="field-noticesIssuedByOffice" className={fieldHighlightClass("noticesIssuedByOffice")}>
          <label className={labelClass}>Were any Notices ever issued by your office? <Req /></label>
          <YesNoPills value={noticesIssuedByOffice} onChange={setNoticesIssuedByOffice} />
          <input type="hidden" name="noticesIssuedByOffice" value={noticesIssuedByOffice} />
          {noticesIssuedByOffice === "Yes" && (
            <div className="mt-3 ml-2">
              <label className={labelClass}>Reason <Req /></label>
              <input name="noticesIssuedByOfficeReason" className={inputClass} />
            </div>
          )}
        </div>
        <div id="field-tenantServedNotices" className={fieldHighlightClass("tenantServedNotices")}>
          <label className={labelClass}>Has the tenant served any Notices on the landlord? <Req /></label>
          <YesNoPills value={tenantServedNotices} onChange={setTenantServedNotices} />
          <input type="hidden" name="tenantServedNotices" value={tenantServedNotices} />
          {tenantServedNotices === "Yes" && (
            <div className="mt-3 ml-2">
              <label className={labelClass}>Reason <Req /></label>
              <input name="tenantServedNoticesReason" className={inputClass} />
            </div>
          )}
        </div>
        <div id="field-routineInspectionsConducted" className={fieldHighlightClass("routineInspectionsConducted")}>
          <label className={labelClass}>Did you carry out periodic/routine inspections? <Req /></label>
          <YesNoPills value={routineInspectionsConducted} onChange={setRoutineInspectionsConducted} />
          <input type="hidden" name="routineInspectionsConducted" value={routineInspectionsConducted} />
          {routineInspectionsConducted === "Yes" && (
            <div className="mt-3 ml-2 space-y-3">
              <div id="field-lastRoutineInspectionDate" className={fieldHighlightClass("lastRoutineInspectionDate")}>
                <label className={labelClass}>When was the last routine inspection conducted? <Req /></label>
                <DateInput name="lastRoutineInspectionDate" />
                {fieldError("lastRoutineInspectionDate")}
              </div>
              <div>
                <label className={labelClass}>How did you find the routine inspections? <Req /></label>
                <input name="routineInspectionFeedback" className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Was the property found to be clean, undamaged and well maintained? <Req /></label>
                <select name="propertyCleanAndWellMaintained" className={inputClass}>
                  <option value="">Select…</option>
                  {YES_NO_NA_OPTIONS.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Comments</label>
                <input name="routineInspectionsComments" className={inputClass} />
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="space-y-4 pt-6 border-t border-slate-100">
        <div id="field-tenantCaredForProperty" className={fieldHighlightClass("tenantCaredForProperty")}>
          <label className={labelClass}>Did they care for the property? <Req /></label>
          <YesNoPills value={tenantCared} onChange={setTenantCared} />
          <input type="hidden" name="tenantCaredForProperty" value={tenantCared} />
          <div className="mt-3">
            <label className={labelClass}>Comments</label>
            <input name="tenantCaredForPropertyComments" className={inputClass} />
          </div>
        </div>
        <div id="field-gardensKeptNeat" className={fieldHighlightClass("gardensKeptNeat")}>
          <label className={labelClass}>Were the gardens kept neat and tidy? <Req /></label>
          <YesNoPills value={gardensNeat} onChange={setGardensNeat} />
          <input type="hidden" name="gardensKeptNeat" value={gardensNeat} />
        </div>
        <div id="field-complaintsReceived" className={fieldHighlightClass("complaintsReceived")}>
          <label className={labelClass}>Did you receive any complaints during the tenancy? <Req /></label>
          <YesNoPills value={complaintsReceived} onChange={setComplaintsReceived} />
          <input type="hidden" name="complaintsReceived" value={complaintsReceived} />
          {complaintsReceived === "Yes" && (
            <div className="mt-3 ml-2">
              <label className={labelClass}>Comments</label>
              <input name="complaintsReceivedComments" className={inputClass} />
            </div>
          )}
        </div>
        <div id="field-tenantKeptPets" className={fieldHighlightClass("tenantKeptPets")}>
          <label className={labelClass}>Did the tenant keep any pets on the property? <Req /></label>
          <YesNoPills value={tenantKeptPets} onChange={setTenantKeptPets} />
          <input type="hidden" name="tenantKeptPets" value={tenantKeptPets} />
          {tenantKeptPets === "Yes" && (
            <div className="mt-3 ml-2 space-y-3">
              <div>
                <label className={labelClass}>If yes, what kind/breed, how many, and how was/is the behaviour of the pet/s? <Req /></label>
                <input name="petDetails" className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Did the pets cause damage?</label>
                <select name="petsCausedDamage" className={inputClass}>
                  <option value="">Select…</option>
                  {YES_NO_NA_OPTIONS.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="space-y-4 pt-6 border-t border-slate-100">
        <div id="field-fullBondRefundReceived" className={fieldHighlightClass("fullBondRefundReceived")}>
          <label className={labelClass}>Did they/will they receive a full bond refund? <Req /></label>
          <YesNoPills value={fullBondRefundReceived} onChange={setFullBondRefundReceived} />
          <input type="hidden" name="fullBondRefundReceived" value={fullBondRefundReceived} />
          {fullBondRefundReceived === "No" && (
            <div className="mt-3 ml-2">
              <label className={labelClass}>Why not? List deductions <Req /></label>
              <input name="whyNotListDeductions" className={inputClass} />
            </div>
          )}
        </div>
        <div id="field-vacateInspectionDone" className={fieldHighlightClass("vacateInspectionDone")}>
          <label className={labelClass}>Has the Vacate Inspection been done? <Req /></label>
          <YesNoPills value={vacateInspectionDone} onChange={setVacateInspectionDone} />
          <input type="hidden" name="vacateInspectionDone" value={vacateInspectionDone} />
          {vacateInspectionDone === "Yes" && (
            <div className="mt-3 ml-2">
              <label className={labelClass}>What was the condition of the property when they vacated? <Req /></label>
              <input name="propertyConditionOnVacate" className={inputClass} />
            </div>
          )}
        </div>
        <div id="field-tenantCooperative" className={fieldHighlightClass("tenantCooperative")}>
          <label className={labelClass}>Was/is the tenant co-operative and pleasant to deal with? <Req /></label>
          <YesNoPills value={tenantCooperative} onChange={setTenantCooperative} />
          <input type="hidden" name="tenantCooperative" value={tenantCooperative} />
          <div className="mt-3">
            <label className={labelClass}>Comments</label>
            <input name="tenantCooperativeComments" className={inputClass} />
          </div>
        </div>
      </section>

      <section className="space-y-4 pt-6 border-t border-slate-100">
        <div id="field-tenantRating" className={fieldHighlightClass("tenantRating")}>
          <label className={labelClass}>How would you rate this tenant? 1 (Poor) to 5 (Great) <Req /></label>
          <input name="tenantRating" type="number" min={1} max={5} className={inputClass} />
          {fieldError("tenantRating")}
        </div>
        <div id="field-wouldRentAgain" className={fieldHighlightClass("wouldRentAgain")}>
          <label className={labelClass}>Would you rent a property to the tenant again? <Req /></label>
          <YesNoPills value={wouldRentAgain} onChange={setWouldRentAgain} />
          {fieldError("wouldRentAgain")}
          <input type="hidden" name="wouldRentAgain" value={wouldRentAgain} />
          {wouldRentAgain === "No" && (
            <div className="mt-3 ml-2">
              <label className={labelClass}>Why not? <Req /></label>
              <input name="wouldRentAgainWhyNot" className={inputClass} />
            </div>
          )}
        </div>
        <div>
          <label className={labelClass}>What is/was the reason for the tenant leaving this property? <Req /></label>
          <input name="tenantLeavingReason" className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Do you have plans to list or have you listed this person as a defaulter? <Req /></label>
          <input name="listedAsDefaulter" className={inputClass} />
        </div>
        <div id="field-socialMediaNegativePosts" className={fieldHighlightClass("socialMediaNegativePosts")}>
          <label className={labelClass}>
            Have the tenants been known to post comments on social media that could damage the
            landlord or agent&apos;s reputation? <Req />
          </label>
          <YesNoPills value={socialMediaNegativePosts} onChange={setSocialMediaNegativePosts} />
          <input type="hidden" name="socialMediaNegativePosts" value={socialMediaNegativePosts} />
          {socialMediaNegativePosts === "Yes" && (
            <div className="mt-3 ml-2">
              <label className={labelClass}>Please provide an example <Req /></label>
              <input name="socialMediaNegativePostsExample" className={inputClass} />
            </div>
          )}
        </div>
      </section>

      <section className="space-y-4 pt-6 border-t border-slate-100">
        <p className="text-red-600 text-sm font-medium">Please provide the following</p>
        <p className="text-xs text-slate-500">PDF, JPG, PNG, DOC or DOCX, up to {REFERENCE_MAX_FILE_MB}MB each.</p>
        <div id="field-tenantLedger" className={fieldHighlightClass("tenantLedger")}>
          <label className={labelClass}>Tenant Ledger <Req /></label>
          <input name="tenantLedger" type="file" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" className={inputClass} />
          {fieldError("tenantLedger")}
        </div>
        <div id="field-inspectionReport" className={fieldHighlightClass("inspectionReport")}>
          <label className={labelClass}>Inspection Report</label>
          <input name="inspectionReport" type="file" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" className={inputClass} />
          {fieldError("inspectionReport")}
        </div>
      </section>

      <section className="space-y-4 pt-6 border-t border-slate-100">
        <p className="text-slate-400 text-sm font-medium">Non-mandatory</p>
        <div>
          <label className={labelClass}>Additional Comments</label>
          <textarea name="additionalComments" rows={3} className={inputClass} />
        </div>
      </section>

      {errorMsg && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <p className="font-medium">{errorMsg}</p>
          {fieldErrors.length > 0 && (
            <ul className="mt-2 space-y-1.5 list-disc pl-5">
              {fieldErrors.map((fe) => (
                <li key={fe.field}>
                  <button
                    type="button"
                    onClick={() => scrollToField(fe.field)}
                    className="text-left underline underline-offset-2 hover:text-red-900 cursor-pointer"
                  >
                    {labelFor(fe.field)}
                  </button>
                  : {fe.message}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-red-600/80">Your answers are still here, nothing has been lost.</p>
        </div>
      )}

      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={() => setScreen("intro")}
          className="text-sm text-slate-500 hover:text-brand-navy cursor-pointer"
        >
          ← Back
        </button>
        <button
          type="submit"
          disabled={status === "submitting"}
          className="bg-brand-gold text-brand-navy rounded px-8 py-3 font-semibold hover:brightness-95 transition disabled:opacity-50 cursor-pointer"
        >
          {status === "submitting" ? "Submitting, please wait..." : "Submit"}
        </button>
      </div>

      {pending && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="missing-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
          onClick={() => setPending(null)}
        >
          <div
            className="w-full max-w-lg max-h-[85vh] flex flex-col rounded-lg bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 pt-6">
              <p id="missing-title" className="font-display text-lg text-brand-navy">
                {pending.missing.length === 1
                  ? "1 question hasn't been answered"
                  : `${pending.missing.length} questions haven't been answered`}
              </p>
              <p className="mt-1 text-sm text-slate-600">
                A complete reference helps us assess {tenantName}&apos;s application. Would you like to
                complete these, or submit as it is?
              </p>
            </div>
            <ul className="mt-4 flex-1 overflow-y-auto px-6 space-y-1.5 text-sm">
              {pending.missing.map((m) => (
                <li key={m.name}>
                  <button
                    type="button"
                    onClick={() => {
                      setPending(null);
                      setTimeout(() => scrollToField(m.name), 0);
                    }}
                    className="text-left text-brand-navy underline underline-offset-2 hover:text-brand-gold-dark cursor-pointer"
                  >
                    {m.label}
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 px-6 py-5 mt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => sendReference(pending.data, pending.files)}
                className="rounded px-5 py-2.5 text-sm font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 cursor-pointer"
              >
                Submit anyway
              </button>
              <button
                type="button"
                onClick={() => {
                  const first = pending.missing[0]?.name;
                  setPending(null);
                  if (first) setTimeout(() => scrollToField(first), 0);
                }}
                className="bg-brand-gold text-brand-navy rounded px-5 py-2.5 text-sm font-semibold hover:brightness-95 cursor-pointer"
              >
                Complete these questions
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}

export default TenancyReferenceForm;
