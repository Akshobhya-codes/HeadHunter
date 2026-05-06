export type RemoteType = "remote" | "hybrid" | "onsite" | "unknown";
export type FitCategory = "weak" | "possible" | "strong" | "excellent";

export interface Job {
  id: string;
  title: string;
  company: string;
  location: string;
  remoteType: RemoteType;
  source: string;
  sourceUrl: string;
  jobUrl: string;
  description: string;
  datePosted: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  seniority: string | null;
  employmentType: string | null;
  skills: string[];
  companyWebsite: string | null;
  rawData: unknown;
}

export interface UserProfile {
  userId: string;
  name?: string;
  email?: string;
  targetRoles: string[];
  targetCompanies: string[];
  excludedCompanies: string[];
  industries: string[];
  startupStages: string[];
  locations: string[];
  remotePreference: RemoteType | "any";
  seniority: string;
  skills: string[];
  interests: string[];
  compensationMin: number | null;
  visaNeeds: string;
  values: string[];
  notes: string;
  resume?: string;
  resumeFields?: ResumeFields;
  resumeFileName?: string;
}

export interface ResumeExperience {
  company: string;
  title: string;
  startDate?: string;
  endDate?: string;
  summary?: string;
}

export interface ResumeEducation {
  school: string;
  degree?: string;
  field?: string;
  startDate?: string;
  endDate?: string;
}

export interface ResumeFields {
  name?: string;
  email?: string;
  phone?: string;
  location?: string;
  summary?: string;
  yearsOfExperience?: number;
  seniorityGuess?: string;
  currentRole?: string;
  currentCompany?: string;
  skills: string[];
  experience: ResumeExperience[];
  education: ResumeEducation[];
  links: string[];
}

export interface JobRanking {
  jobId: string;
  fitScore: number;
  fitCategory: FitCategory;
  matchReasons: string[];
  concerns: string[];
  missingSkills: string[];
  companySignal: string;
  outreachAngle: string;
  suggestedNextStep: string;
}

export interface OutreachDraft {
  jobId: string;
  email: { subject: string; body: string };
  linkedinDM: string;
  recruiterNote: string;
  followUp: string;
  notes: string;
}

export interface ActorSpec {
  key: string;
  label: string;
  source: string;
  actorId: string;
  runMode: "sync" | "async";
  buildInput: (params: SearchParams) => Record<string, unknown>;
  adapter: (item: any) => Partial<Job>;
  enabled: boolean;
  cacheTtlMs?: number;
  timeoutSecs?: number;
  prefersCompanyTargeting?: boolean;
}

export interface SearchParams {
  roles: string[];
  locations: string[];
  remote?: RemoteType | "any";
  companies?: string[];
  keywords?: string[];
  limit?: number;
  query?: string;
}

export interface SearchQuery {
  text: string;
  role: string;
  location?: string;
  remote: boolean;
  industry?: string;
  stage?: string;
  company?: string;
  kind: "role-location" | "role-remote" | "role-industry" | "stage-role" | "company-role" | "company-careers";
}

export interface SearchRecord {
  id: string;
  userId: string;
  startedAt: string;
  status: "pending" | "running" | "complete" | "failed" | "demo";
  params: SearchParams;
  jobIds: string[];
  errors: string[];
  demoMode: boolean;
}

export interface StoredJob extends Job {
  ranking?: JobRanking;
  outreach?: OutreachDraft;
  saved?: boolean;
  applied?: boolean;
  appliedAt?: string;
  recruiters?: RecruiterContact[];
}

export interface RecruiterContact {
  name: string;
  title?: string;
  company?: string;
  linkedinUrl?: string;
  email?: string;
  emailConfidence?: "verified" | "guessed" | "unknown";
  source: "serper" | "apify" | "hunter" | "manual";
  snippet?: string;
}

export interface ChatAttachment {
  kind: "jobs" | "recruiters" | "outreach" | "profile_update";
  payload: any;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "tool";
  content: string;
  attachments?: ChatAttachment[];
  toolName?: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  userId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}
