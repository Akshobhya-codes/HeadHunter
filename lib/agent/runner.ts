import OpenAI from "openai";
import { TOOL_DEFS, executeTool, type ToolContext } from "./tools";
import type { ChatAttachment, ChatMessage, UserProfile } from "../types";

const MODEL = process.env.LLM_MODEL || "gpt-4o-mini";
const MAX_TOOL_ROUNDS = 4;

type ChatCompletionMessage = OpenAI.Chat.Completions.ChatCompletionMessageParam;

function getClient(): OpenAI | null {
  const key = process.env.LLM_API_KEY || process.env.OPENAI_API_KEY;
  if (!key) return null;
  return new OpenAI({ apiKey: key });
}

function systemPrompt(profile: UserProfile): string {
  return `You are Headhunter — an AI recruiter that works for the candidate. You are warm, sharp, and concise. You proactively use tools when the user wants real action.

Use tools when the user asks to find jobs, find recruiters or hiring contacts, save or apply to a job, or draft outreach. Do not pretend to do those actions in prose — call the tool.

When the user asks general questions about jobs, careers, companies, or themselves, answer directly using the profile context. Keep replies short and useful.

Never fabricate jobs, recruiters, salaries, contacts, or referrals. If a tool returns nothing, say so honestly. If a tool fails because a key is missing, tell the user which key is missing on the server.

The candidate's profile is below. Use it as ground truth.

CANDIDATE PROFILE:
${JSON.stringify(
  {
    name: profile.name,
    targetRoles: profile.targetRoles,
    targetCompanies: profile.targetCompanies,
    excludedCompanies: profile.excludedCompanies,
    industries: profile.industries,
    startupStages: profile.startupStages,
    locations: profile.locations,
    remotePreference: profile.remotePreference,
    seniority: profile.seniority,
    skills: profile.skills,
    interests: profile.interests,
    compensationMin: profile.compensationMin,
    visaNeeds: profile.visaNeeds || "unknown",
    values: profile.values,
    notes: profile.notes,
    hasResume: !!profile.resume,
    resumeSummary: profile.resumeFields
      ? {
          currentRole: profile.resumeFields.currentRole ?? null,
          currentCompany: profile.resumeFields.currentCompany ?? null,
          yearsOfExperience: profile.resumeFields.yearsOfExperience ?? null,
          seniorityGuess: profile.resumeFields.seniorityGuess ?? null,
          topSkills: profile.resumeFields.skills.slice(0, 15),
          recentRoles: profile.resumeFields.experience.slice(0, 4).map((e) => ({
            company: e.company,
            title: e.title,
            startDate: e.startDate,
            endDate: e.endDate,
          })),
        }
      : null,
  },
  null,
  2,
)}

When you reference jobs that came back from a tool, refer to them by title and company in prose. The job cards are rendered alongside your message — don't duplicate every field.`;
}

export interface RunResult {
  reply: string;
  attachments: ChatAttachment[];
  usedTools: string[];
}

export async function runChatTurn(
  ctx: ToolContext,
  history: ChatMessage[],
  userMessage: string,
): Promise<RunResult> {
  const client = getClient();
  if (!client) {
    return {
      reply:
        "OpenAI isn't configured on the server (LLM_API_KEY missing). Add a key to .env.local and restart the dev server.",
      attachments: [],
      usedTools: [],
    };
  }

  const messages: ChatCompletionMessage[] = [
    { role: "system", content: systemPrompt(ctx.profile) },
  ];
  for (const m of history.slice(-20)) {
    if (m.role === "tool") continue;
    messages.push({
      role: m.role === "assistant" ? "assistant" : "user",
      content: m.content,
    } as ChatCompletionMessage);
  }
  messages.push({ role: "user", content: userMessage });

  const attachments: ChatAttachment[] = [];
  const usedTools: string[] = [];

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const completion = await client.chat.completions.create({
      model: MODEL,
      temperature: 0.4,
      max_tokens: 1200,
      tools: TOOL_DEFS,
      tool_choice: "auto",
      messages,
    });

    const choice = completion.choices[0];
    const msg = choice.message;
    messages.push({
      role: "assistant",
      content: msg.content ?? "",
      tool_calls: msg.tool_calls as any,
    } as ChatCompletionMessage);

    const toolCalls = msg.tool_calls ?? [];
    if (!toolCalls.length) {
      return {
        reply: msg.content?.trim() || "(no response)",
        attachments,
        usedTools,
      };
    }

    for (const call of toolCalls) {
      const fn = call.function;
      let parsed: any = {};
      try {
        parsed = fn.arguments ? JSON.parse(fn.arguments) : {};
      } catch {
        parsed = {};
      }
      usedTools.push(fn.name);
      const result = await executeTool(fn.name, parsed, ctx).catch((e) => ({
        text: `Tool ${fn.name} failed: ${e?.message || String(e)}`,
      }));
      if (result.attachment) attachments.push(result.attachment);
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: result.text,
      } as ChatCompletionMessage);
    }
  }

  return {
    reply: "I ran into a loop of tool calls and stopped. Try rephrasing your request.",
    attachments,
    usedTools,
  };
}
