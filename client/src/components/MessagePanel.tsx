import { useEffect, useRef, useState } from "react";
import type { BriefField, EditableQuestion, MessageOptions } from "../types";
import { composeMessage, selectQuestions } from "../lib/message";
import { splitEmail } from "../lib/emailParts";
import CopyButton from "./CopyButton";

/** More questions than this in one message is a lot to ask of a client. */
const LONG_LIST = 5;

interface Props {
  questions: EditableQuestion[];
  brief: BriefField[];
  options: MessageOptions;
  onOptionsChange: (options: MessageOptions) => void;
  /** Called with the ids of the questions in the message, when the user says they sent it. */
  onMarkAsked: (ids: string[]) => void;
}

function Choice<T extends string>({
  legend,
  name,
  value,
  choices,
  onChange,
}: {
  legend: string;
  name: string;
  value: T;
  choices: Array<{ value: T; label: string }>;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-sm font-medium text-slate-700">{legend}</legend>
      <div className="inline-flex overflow-hidden rounded-lg border border-slate-300">
        {choices.map((c) => {
          const checked = value === c.value;
          return (
            <label
              key={c.value}
              className={`cursor-pointer px-3 py-1.5 text-sm font-medium focus-within:ring-2 focus-within:ring-inset focus-within:ring-blue-600 ${
                checked ? "bg-blue-600 text-white" : "bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              <input
                type="radio"
                name={name}
                value={c.value}
                checked={checked}
                onChange={() => onChange(c.value)}
                className="sr-only"
              />
              {checked ? "✓ " : ""}
              {c.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export default function MessagePanel({ questions, brief, options, onOptionsChange, onMarkAsked }: Props) {
  const message = composeMessage({ questions, brief, options });
  const included = selectQuestions(questions, options.scope);
  const openCount = selectQuestions(questions, "all").length;
  const email = options.format === "email" ? splitEmail(message) : null;
  const tooLong = options.scope === "all" && included.length > LONG_LIST;

  const [marked, setMarked] = useState<number | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function markAsked() {
    onMarkAsked(included.map((q) => q.id));
    setMarked(included.length);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMarked(null), 4000);
  }

  return (
    <section aria-labelledby="message-heading" className="rounded-lg border border-slate-200 bg-white p-4">
      <h3 id="message-heading" className="text-lg font-semibold text-slate-900">
        Message to the client
      </h3>
      <p className="mt-1 text-sm text-slate-600">
        Built only from the details in your brief and your open questions. Nothing is added that is not there. Add your
        name at the end before you send it.
      </p>

      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-3">
        <Choice
          legend="Where are you sending it?"
          name="msg-format"
          value={options.format}
          choices={[
            { value: "chat", label: "Chat" },
            { value: "email", label: "Email" },
          ]}
          onChange={(format) => onOptionsChange({ ...options, format })}
        />
        <Choice
          legend="Tone"
          name="msg-tone"
          value={options.tone}
          choices={[
            { value: "friendly", label: "Friendly" },
            { value: "formal", label: "Formal" },
          ]}
          onChange={(tone) => onOptionsChange({ ...options, tone })}
        />
        <Choice
          legend="Questions"
          name="msg-scope"
          value={options.scope}
          choices={[
            { value: "all", label: `All (${openCount})` },
            { value: "top3", label: "Top 3 first" },
          ]}
          onChange={(scope) => onOptionsChange({ ...options, scope })}
        />
      </div>

      {tooLong && (
        <p role="note" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-2 text-sm text-amber-900">
          That is a long list for one message. “Top 3 first” is easier for the client to answer, and you can send the
          rest afterwards.
        </p>
      )}

      <h4 className="mt-4 text-sm font-semibold text-slate-900">Preview</h4>
      {message === "" ? (
        <p className="mt-1 rounded-lg border border-dashed border-slate-300 p-3 text-sm text-slate-600">
          Nothing to send yet. Add a question, or fill in a brief field.
        </p>
      ) : (
        <div
          id="message-preview"
          role="region"
          aria-label="Message preview"
          tabIndex={0}
          className="mt-1 max-h-96 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900"
        >
          {message}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {message === "" ? (
          <button
            type="button"
            disabled
            className="rounded-lg bg-slate-300 px-3 py-1.5 text-sm font-medium text-white"
          >
            Copy message
          </button>
        ) : (
          <CopyButton primary label={email ? "Copy email" : "Copy message"} getText={() => message} />
        )}
        {email && <CopyButton label="Copy subject" getText={() => email.subject} />}
        {email && <CopyButton label="Copy body" getText={() => email.body} />}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={markAsked}
          disabled={included.length === 0}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
        >
          I sent this: mark these {included.length} as asked
        </button>
        <span role="status" aria-live="polite" className="text-sm text-green-800">
          {marked !== null && `✓ ${marked} question${marked === 1 ? "" : "s"} marked as asked.`}
        </span>
      </div>
    </section>
  );
}