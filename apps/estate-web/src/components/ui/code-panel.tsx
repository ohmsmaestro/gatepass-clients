import classNames from "classnames";
import type { ReactNode } from "react";

interface CodePanelProps {
  /** Above the code: "One-time setup code · expires in 24 hours". */
  caption: string;
  /** The code as it is read out: "CHK-4821". Left out until it exists. */
  code?: string;
  /** Shown in the code's place while there is none yet. */
  placeholder?: string;
  /** Under the code: "Works once · expires in 14:32". */
  note?: ReactNode;
  /** `left` is the two-column panel of 176 · Enrol a gate phone. */
  alignment?: "center" | "left";
  className?: string;
}

/**
 * The grey panel that shows a one-time code large enough to read out
 * (175 · Guard added, 176 · Enrol a gate phone, 177 · Reset guard PIN):
 * a caption, the code in the numeric face with wide tracking, and a note.
 * The code is announced when it appears. A code is never put in the
 * address bar or in storage; the panel only draws what it is given.
 */
export const CodePanel = ({
  caption,
  code,
  placeholder,
  note,
  alignment = "center",
  className,
}: CodePanelProps) => (
  <div
    className={classNames(
      "rounded-xl bg-paper px-5 py-4",
      alignment === "center" && "text-center",
      className,
    )}
  >
    <p className="text-sm text-content-secondary">{caption}</p>
    <div aria-live="polite">
      {code ? (
        <p className="mt-1.5 select-all font-figure text-[32px] font-bold leading-10 tracking-[0.12em] text-content">
          {code}
        </p>
      ) : (
        <p className="mt-1.5 flex min-h-10 items-center text-base text-content-muted">
          <span className={classNames(alignment === "center" && "mx-auto")}>
            {placeholder ?? "—"}
          </span>
        </p>
      )}
    </div>
    {note ? (
      <p className="mt-1.5 text-sm text-content-secondary">{note}</p>
    ) : null}
  </div>
);
