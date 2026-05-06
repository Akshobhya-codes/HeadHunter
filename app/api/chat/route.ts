import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { conversationStore, profileStore } from "@/lib/storage";
import { runChatTurn } from "@/lib/agent/runner";
import type { ChatMessage, Conversation } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    conversationId?: string;
    message?: string;
  };
  const text = (body.message || "").trim();
  if (!text) return NextResponse.json({ error: "message required" }, { status: 400 });

  const profile = await profileStore.get(s.userId);
  if (!profile) return NextResponse.json({ error: "profile required" }, { status: 400 });

  const now = new Date().toISOString();
  const id = body.conversationId;
  let conv: Conversation | null = id ? await conversationStore.get(s.userId, id) : null;
  if (!conv) {
    conv = {
      id: `c_${Date.now().toString(36)}`,
      userId: s.userId,
      title: text.slice(0, 60),
      createdAt: now,
      updatedAt: now,
      messages: [],
    };
  }

  const userMsg: ChatMessage = {
    id: `m_${Date.now().toString(36)}_u`,
    role: "user",
    content: text,
    createdAt: now,
  };
  conv.messages.push(userMsg);

  const result = await runChatTurn({ userId: s.userId, profile }, conv.messages.slice(0, -1), text).catch((e) => ({
    reply: `Something went wrong: ${e?.message || String(e)}`,
    attachments: [],
    usedTools: [],
  }));

  const assistantMsg: ChatMessage = {
    id: `m_${Date.now().toString(36)}_a`,
    role: "assistant",
    content: result.reply,
    attachments: result.attachments,
    toolName: result.usedTools[0],
    createdAt: new Date().toISOString(),
  };
  conv.messages.push(assistantMsg);
  conv.updatedAt = assistantMsg.createdAt;

  await conversationStore.upsert(conv);

  return NextResponse.json({
    conversation: conv,
    message: assistantMsg,
    usedTools: result.usedTools,
  });
}

export async function GET(req: NextRequest) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const id = req.nextUrl.searchParams.get("id");
  if (id) {
    const c = await conversationStore.get(s.userId, id);
    if (!c) return NextResponse.json({ error: "not found" }, { status: 404 });
    return NextResponse.json({ conversation: c });
  }
  const list = await conversationStore.list(s.userId);
  return NextResponse.json({ conversations: list });
}
