import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { jobStore } from "@/lib/storage";

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const job = await jobStore.getOne(s.userId, params.id);
  if (!job) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ job });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const patch: any = {};
  if (typeof body.saved === "boolean") patch.saved = body.saved;
  if (typeof body.applied === "boolean") {
    patch.applied = body.applied;
    patch.appliedAt = body.applied ? new Date().toISOString() : undefined;
  }
  const next = await jobStore.update(s.userId, params.id, patch);
  return NextResponse.json({ job: next });
}
