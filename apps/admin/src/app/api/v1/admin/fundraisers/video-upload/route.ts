import { NextResponse } from "next/server";

import { failureResponse, fundraiserSession, readJson } from "@/lib/fundraiser-api";
import { videoUploadRequestSchema } from "@/lib/fundraiser-contract";
import { createVideoUpload } from "@/lib/fundraisers";

export const dynamic = "force-dynamic";

// Returns a one-time signed link; the browser then uploads the video straight to storage.
export async function POST(request: Request) {
  const gate = await fundraiserSession();
  if (!gate.ok) return gate.response;

  const json = await readJson(request);
  if (!json.ok) return json.response;

  const parsed = videoUploadRequestSchema.safeParse(json.body);
  if (!parsed.success) return failureResponse("invalid", parsed.error.issues[0]?.message ?? "Invalid video.");

  const result = await createVideoUpload(parsed.data.contentType);
  if (!result.ok) return failureResponse(result.reason, result.message);
  return NextResponse.json({ uploadUrl: result.uploadUrl, publicUrl: result.publicUrl });
}
