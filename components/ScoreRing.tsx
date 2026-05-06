import type { FitCategory } from "@/lib/types";

const COLORS: Record<FitCategory, string> = {
  excellent: "#7cf0c6",
  strong: "#7c5cff",
  possible: "#ffd58a",
  weak: "#ff6b6b",
};

export function ScoreRing({
  score,
  category,
  size = 56,
}: {
  score: number;
  category: FitCategory;
  size?: number;
}) {
  const ringColor = COLORS[category] || "#7c5cff";
  return (
    <div
      className="score-ring relative grid place-items-center rounded-full"
      style={{
        width: size,
        height: size,
        // @ts-ignore custom CSS vars
        "--p": Math.max(0, Math.min(100, score)),
        "--ring-color": ringColor,
      }}
    >
      <div className="absolute inset-[3px] rounded-full bg-ink-925" />
      <div className="relative text-center">
        <div className="text-sm font-semibold leading-none tracking-tight">{score}</div>
        <div className="mt-0.5 text-[8px] uppercase tracking-[0.18em] text-white/45">{category}</div>
      </div>
    </div>
  );
}
