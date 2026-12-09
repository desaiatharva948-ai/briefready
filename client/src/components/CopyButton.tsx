import { useEffect, useRef, useState } from "react";
import { copyToClipboard } from "../lib/export";

interface Props {
  label: string;
  getText: () => string;
  primary?: boolean;
}

export default function CopyButton({ label, getText, primary = false }: Props) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function handleClick() {
    const ok = await copyToClipboard(getText());
    setState(ok ? "copied" : "failed");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 2000);
  }

  const base = "rounded-lg px-3 py-1.5 text-sm font-medium";
  const style = primary
    ? `${base} bg-blue-600 text-white hover:bg-blue-700`
    : `${base} border border-slate-300 bg-white text-slate-700 hover:bg-slate-100`;

  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" onClick={handleClick} className={style}>
        {label}
      </button>
      <span role="status" aria-live="polite" className="text-sm">
        {state === "copied" && <span className="text-green-800">✓ Copied</span>}
        {state === "failed" && <span className="text-red-800">✕ Copy failed. Select the text and copy it by hand.</span>}
      </span>
    </span>
  );
}