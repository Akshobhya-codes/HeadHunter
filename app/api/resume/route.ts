import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { profileStore } from "@/lib/storage";
import { extractText, parseResume, MAX_RESUME_BYTES } from "@/lib/resume";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart/form-data" }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "file field is required" }, { status: 400 });
  }
  if (file.size > MAX_RESUME_BYTES) {
    return NextResponse.json({ error: "file too large (max 8 MB)" }, { status: 413 });
  }

  let text: string;
  try {
    const extracted = await extractText(file);
    text = extracted.text;
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Could not read file" }, { status: 400 });
  }

  if (!text.trim()) {
    return NextResponse.json({ error: "Could not extract any text from this file." }, { status: 400 });
  }

  const fields = await parseResume(text);

  const persist = formData.get("persist") !== "false";
  if (persist) {
    const existing = (await profileStore.get(s.userId)) || {
      userId: s.userId,
      targetRoles: [],
      targetCompanies: [],
      excludedCompanies: [],
      industries: [],
      startupStages: [],
      locations: [],
      remotePreference: "any" as const,
      seniority: "",
      skills: [],
      interests: [],
      compensationMin: null,
      visaNeeds: "",
      values: [],
      notes: "",
    };
    await profileStore.set({
      ...existing,
      resume: text,
      resumeFields: fields,
      resumeFileName: file.name,
    });
  }

  return NextResponse.json({
    text,
    fields,
    fileName: file.name,
    bytes: file.size,
  });
}
