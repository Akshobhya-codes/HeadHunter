import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { profileStore } from "@/lib/storage";
import type { UserProfile } from "@/lib/types";

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const p = await profileStore.get(s.userId);
  return NextResponse.json({ profile: p });
}

export async function PUT(req: NextRequest) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = (await req.json()) as Partial<UserProfile>;
  const profile: UserProfile = {
    userId: s.userId,
    name: body.name || s.name,
    email: body.email || s.email,
    targetRoles: arr(body.targetRoles),
    targetCompanies: arr(body.targetCompanies),
    excludedCompanies: arr(body.excludedCompanies),
    industries: arr(body.industries),
    startupStages: arr(body.startupStages),
    locations: arr(body.locations),
    remotePreference: (body.remotePreference as any) || "any",
    seniority: body.seniority || "",
    skills: arr(body.skills),
    interests: arr(body.interests),
    compensationMin: body.compensationMin ?? null,
    visaNeeds: body.visaNeeds || "",
    values: arr(body.values),
    notes: body.notes || "",
    resume: typeof body.resume === "string" ? body.resume : undefined,
    resumeFields: body.resumeFields && typeof body.resumeFields === "object" ? body.resumeFields : undefined,
    resumeFileName: typeof body.resumeFileName === "string" ? body.resumeFileName : undefined,
  };
  await profileStore.set(profile);
  return NextResponse.json({ profile });
}

function arr(v: unknown): string[] {
  if (!v) return [];
  if (Array.isArray(v)) return v.map(String).map((x) => x.trim()).filter(Boolean);
  if (typeof v === "string") return v.split(",").map((x) => x.trim()).filter(Boolean);
  return [];
}
