import { NextResponse } from "next/server";
import { z } from "zod";
import dbConnect from "@/lib/db";
import PropertyReference from "@/models/PropertyReference";
import { buildImageKey, createPresignedUpload } from "@/lib/s3";
import { REFERENCE_FILE_TYPES } from "@/lib/tenancyReference";

const BodySchema = z.object({
  filename: z.string().min(1).max(200),
  contentType: z.enum(REFERENCE_FILE_TYPES),
});

/**
 * Hands the previous agent's browser a presigned S3 URL so the ledger /
 * inspection report go straight to S3 instead of through this server.
 *
 * Files used to ride along in the submit POST as multipart form data. A
 * ledger plus an inspection report full of photos easily passes the
 * reverse proxy's request-size limit, which answers with an HTML 413 page
 * the form couldn't parse, so the agent only ever saw "Submission failed"
 * and their answers were lost (reported by Hilton Parkes, 2026-11-30).
 * With the files off the submit request, that request is a few KB of JSON.
 *
 * Gated by the same unguessable token as the form itself, and only while
 * the request is still pending.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;

  const body = await request.json().catch(() => null);
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Unsupported file type. Please use PDF, JPG, PNG, DOC or DOCX." },
      { status: 400 }
    );
  }

  await dbConnect();
  const reference = await PropertyReference.findOne({ token }).select("status").lean();
  if (!reference) {
    return NextResponse.json({ error: "This reference link is not valid." }, { status: 404 });
  }
  if (reference.status !== "pending") {
    return NextResponse.json({ error: "This reference check is already closed." }, { status: 409 });
  }

  try {
    const key = buildImageKey("tenancy-references", token, parsed.data.filename);
    const { uploadUrl, publicUrl } = await createPresignedUpload(key, parsed.data.contentType);
    return NextResponse.json({ uploadUrl, publicUrl });
  } catch {
    return NextResponse.json({ error: "Could not prepare the file upload." }, { status: 500 });
  }
}
