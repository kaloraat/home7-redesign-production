import { NextResponse } from "next/server";
import { z } from "zod";
import dbConnect from "@/lib/db";
import PropertyReference from "@/models/PropertyReference";
import { notifyReferenceOutcome } from "@/lib/notifyTenancyReference";
import { REFERENCE_REQUIRED_FIELDS, type ReferenceFieldError } from "@/lib/tenancyReference";

// Blank inputs arrive as "" - treat them as "not answered" so every
// optional question can simply be skipped.
const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

const optText = z.preprocess(blank, z.string().trim().max(5000).optional());
const reqText = z.preprocess(blank, z.string({ error: "This question is required." }).trim().max(5000));
const optYesNo = z.preprocess(
  blank,
  z.enum(["Yes", "No", "Not Applicable"], { error: "Please choose Yes, No or Not Applicable." }).optional()
);
const reqYesNo = z.preprocess(
  blank,
  z.enum(["Yes", "No", "Not Applicable"], { error: "Please choose Yes, No or Not Applicable." })
);
const optDate = z.preprocess(
  blank,
  z.coerce.date({ error: "Please enter the date as DD/MM/YYYY." }).optional()
);

// Only the questions in REFERENCE_REQUIRED_FIELDS are mandatory; the rest
// can be left blank. Keep the two in sync.
const FieldsSchema = z.object({
  agentName: reqText,
  jobPosition: optText,
  leaseholderOrApprovedOccupant: optYesNo,
  agencyName: reqText,
  agentEmail: z.preprocess(
    blank,
    z.string({ error: "This question is required." }).trim().email({ error: "Please enter a valid email address." })
  ),
  propertyType: optText,
  leaseType: z.preprocess(blank, z.enum(["Fixed Term", "Periodic"]).optional()),
  tenancyAgreementCommencedDate: optDate,
  tenancyAgreementExpiresDate: optDate,
  tenancyTerminatedByOffice: optYesNo,
  weeklyRentPaid: optText,
  rentPaidTo: optDate,
  rentPaidOnTime: reqYesNo,
  rentPaidLateCount: optText,
  rentLateFrequency: optText,
  rentDefaultNoticeIssued: optYesNo,
  rentDefaultNoticeIssuedReason: optText,
  noticesIssuedByOffice: optYesNo,
  noticesIssuedByOfficeReason: optText,
  tenantServedNotices: optYesNo,
  tenantServedNoticesReason: optText,
  routineInspectionsConducted: optYesNo,
  lastRoutineInspectionDate: optDate,
  routineInspectionFeedback: optText,
  propertyCleanAndWellMaintained: optYesNo,
  routineInspectionsComments: optText,
  tenantCaredForProperty: optYesNo,
  tenantCaredForPropertyComments: optText,
  gardensKeptNeat: optYesNo,
  complaintsReceived: optYesNo,
  complaintsReceivedComments: optText,
  tenantKeptPets: optYesNo,
  petDetails: optText,
  petsCausedDamage: optYesNo,
  fullBondRefundReceived: optYesNo,
  whyNotListDeductions: optText,
  vacateInspectionDone: optYesNo,
  propertyConditionOnVacate: optText,
  tenantCooperative: optYesNo,
  tenantCooperativeComments: optText,
  tenantRating: z.preprocess(
    blank,
    z.coerce
      .number({ error: "Please enter a number from 1 to 5." })
      .int({ error: "Please enter a whole number from 1 to 5." })
      .min(1, { error: "Please enter a number from 1 to 5." })
      .max(5, { error: "Please enter a number from 1 to 5." })
      .optional()
  ),
  wouldRentAgain: reqYesNo,
  wouldRentAgainWhyNot: optText,
  tenantLeavingReason: optText,
  listedAsDefaulter: optText,
  socialMediaNegativePosts: optYesNo,
  socialMediaNegativePostsExample: optText,
  additionalComments: optText,
  tenantLedgerUrl: optText,
  inspectionReportUrl: optText,
});

// Compile-time check that every required field exists in the schema.
type _RequiredFieldsExist = keyof typeof REFERENCE_REQUIRED_FIELDS extends keyof z.infer<typeof FieldsSchema>
  ? true
  : never;
const _requiredFieldsExist: _RequiredFieldsExist = true;
void _requiredFieldsExist;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;

  await dbConnect();
  const reference = await PropertyReference.findOne({ token });
  if (!reference) {
    return NextResponse.json({ error: "This reference link is not valid." }, { status: 404 });
  }
  if (reference.status !== "pending") {
    return NextResponse.json(
      { error: "This reference has already been submitted or closed. Thank you." },
      { status: 409 }
    );
  }

  const raw = await request.json().catch(() => null);
  if (!raw || typeof raw !== "object") {
    return NextResponse.json({ error: "Your answers didn't reach us. Please try again." }, { status: 400 });
  }

  const parsed = FieldsSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: ReferenceFieldError[] = parsed.error.issues.map((i) => ({
      field: String(i.path[0] ?? ""),
      message: i.message,
    }));
    return NextResponse.json(
      { error: "Please fix the questions listed below.", fieldErrors },
      { status: 400 }
    );
  }

  // Uploaded files must be ones we presigned for THIS request, not any URL.
  const cdn = process.env.NEXT_PUBLIC_CLOUDFRONT_DOMAIN;
  const allowedPrefix = `https://${cdn}/tenancy-references/${token}/`;
  for (const key of ["tenantLedgerUrl", "inspectionReportUrl"] as const) {
    const url = parsed.data[key];
    if (url && !url.startsWith(allowedPrefix)) {
      return NextResponse.json(
        {
          error: "Please fix the questions listed below.",
          fieldErrors: [{ field: key, message: "This file didn't upload properly. Please choose it again." }],
        },
        { status: 400 }
      );
    }
  }

  reference.status = "completed";
  reference.submittedAt = new Date();
  reference.response = parsed.data as NonNullable<typeof reference.response>;
  await reference.save();

  try {
    await notifyReferenceOutcome(reference, "submitted");
  } catch (err) {
    // The answers are saved; a failed notification email shouldn't tell
    // the agent their submission failed.
    console.error("Tenancy reference notification failed", err);
  }

  return NextResponse.json({ ok: true });
}
