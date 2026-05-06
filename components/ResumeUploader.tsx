"use client";

import { useRef, useState } from "react";
import type { ResumeFields } from "@/lib/types";

interface Props {
  initialText?: string;
  initialFileName?: string;
  initialFields?: ResumeFields;
  onText: (text: string) => void;
  onFields?: (fields: ResumeFields, fileName: string) => void;
}

export default function ResumeUploader({ initialText, initialFileName, initialFields, onText, onFields }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(initialText || "");
  const [fileName, setFileName] = useState<string | null>(initialFileName || null);
  const [fields, setFields] = useState<ResumeFields | null>(initialFields ?? null);
  const [parsing, setParsing] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setError("File is too large (max 8 MB).");
      return;
    }
    setError(null);
    setParsing(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("persist", "false");
      const res = await fetch("/api/resume", { method: "POST", body: fd });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Could not parse the file");
      }
      const data = await res.json();
      setText(data.text || "");
      setFields(data.fields || null);
      setFileName(data.fileName || file.name);
      onText(data.text || "");
      if (data.fields) onFields?.(data.fields, data.fileName || file.name);
    } catch (e: any) {
      setError(e.message || "Upload failed");
    } finally {
      setParsing(false);
    }
  }

  function clear() {
    setText("");
    setFileName(null);
    setFields(null);
    setError(null);
    onText("");
  }

  return (
    <div className="space-y-3">
      {/* Dropzone */}
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const f = e.dataTransfer.files?.[0];
          if (f) handleFile(f);
        }}
        className={`flex cursor-pointer items-center gap-4 rounded-xl border border-dashed px-4 py-4 transition ${
          dragOver
            ? "border-accent/60 bg-accent/5"
            : "border-white/[0.1] bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.03]"
        }`}
      >
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white/[0.04] text-white/65">
          <UploadIcon />
        </div>
        <div className="min-w-0 flex-1">
          {fileName && !parsing ? (
            <>
              <div className="truncate text-sm font-medium text-white/90">{fileName}</div>
              <div className="text-[11px] text-white/45">
                {fields?.skills?.length
                  ? `Parsed: ${fields.skills.length} skills · ${fields.experience.length} roles`
                  : "Parsed"}
              </div>
            </>
          ) : parsing ? (
            <>
              <div className="flex items-center gap-2 text-sm text-white/85">
                <Spinner /> Extracting and parsing…
              </div>
              <div className="text-[11px] text-white/45">Reading PDF, then extracting structured fields.</div>
            </>
          ) : (
            <>
              <div className="text-sm text-white/85">Drop a resume or click to upload</div>
              <div className="text-[11px] text-white/45">PDF, DOCX, or TXT. Up to 8 MB.</div>
            </>
          )}
        </div>
        {fileName && !parsing ? (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              clear();
            }}
            className="btn-ghost text-xs"
          >
            Clear
          </button>
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              inputRef.current?.click();
            }}
            className="btn-ghost text-xs"
          >
            Browse
          </button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
          }}
        />
      </label>

      {error && <div className="rounded-lg border border-signal-red/30 bg-signal-red/10 px-3 py-2 text-xs text-signal-red">{error}</div>}

      {/* Parsed preview */}
      {fields && (
        <div className="panel-tight p-3 text-xs">
          <div className="mb-2 flex items-center justify-between">
            <div className="text-[11px] uppercase tracking-[0.18em] text-accent-soft">Parsed</div>
            {fields.yearsOfExperience != null && (
              <span className="text-[11px] text-white/50">~{fields.yearsOfExperience}y experience</span>
            )}
          </div>
          <div className="grid gap-1.5">
            {fields.currentRole && (
              <Row label="Current">
                <span className="text-white/85">{fields.currentRole}</span>
                {fields.currentCompany && <span className="text-white/45"> · {fields.currentCompany}</span>}
              </Row>
            )}
            {fields.seniorityGuess && <Row label="Seniority"><span className="text-white/85">{fields.seniorityGuess}</span></Row>}
            {fields.location && <Row label="Location"><span className="text-white/85">{fields.location}</span></Row>}
            {fields.email && <Row label="Email"><span className="text-white/85">{fields.email}</span></Row>}
            {fields.skills.length > 0 && (
              <Row label="Skills">
                <div className="flex flex-wrap gap-1">
                  {fields.skills.slice(0, 12).map((s) => (
                    <span key={s} className="chip text-[10px]">{s}</span>
                  ))}
                  {fields.skills.length > 12 && (
                    <span className="text-[10px] text-white/40">+{fields.skills.length - 12} more</span>
                  )}
                </div>
              </Row>
            )}
            {fields.experience.length > 0 && (
              <Row label="History">
                <div className="text-white/75">
                  {fields.experience.slice(0, 3).map((e, i) => (
                    <div key={i} className="truncate">
                      {e.title} <span className="text-white/45">@ {e.company}</span>
                      {e.endDate && <span className="text-white/30"> · {e.startDate || ""} – {e.endDate}</span>}
                    </div>
                  ))}
                </div>
              </Row>
            )}
          </div>
        </div>
      )}

      {/* Editable text */}
      <details className="group">
        <summary className="cursor-pointer text-[11px] uppercase tracking-[0.18em] text-white/45 hover:text-white/70">
          Show extracted text · {text.length.toLocaleString()} chars
        </summary>
        <textarea
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            onText(e.target.value);
          }}
          className="field mt-2 min-h-[160px] font-mono text-[12px]"
          placeholder="Paste your resume here, or upload a file above."
        />
      </details>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className="w-20 shrink-0 text-[10px] uppercase tracking-[0.18em] text-white/35">{label}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function UploadIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  );
}

function Spinner() {
  return (
    <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-white/30 border-t-accent" />
  );
}
