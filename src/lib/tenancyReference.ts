// Shared between the public reference form (TenancyReferenceForm.tsx) and
// its API routes, so the browser and the server agree on what's required.

export const REFERENCE_FILE_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;

export const REFERENCE_MAX_FILE_MB = 20;

/**
 * The only questions a previous agent must answer. Everything else on the
 * form is optional: these are busy property managers at other agencies
 * doing Home7 a favour, and a forced 30-question form was making them give
 * up (Hilton Parkes, 2026-11-30). Name, agency and email arrive pre-filled
 * from the request, so in practice only the two tenant questions need a
 * click.
 */
export const REFERENCE_REQUIRED_FIELDS = {
  agentName: "What is your name?",
  agencyName: "Name of Real Estate Agency",
  agentEmail: "Email of Agent",
  rentPaidOnTime: "Was rent paid on time?",
  wouldRentAgain: "Would you rent a property to the tenant again?",
} as const;

export type ReferenceFieldError = { field: string; message: string };
