import classNames from "classnames";
import {
  type ClipboardEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
} from "react";

interface OtpInputProps {
  /** Prefix of the box ids: `${id}-0` … */
  id: string;
  /** The digits entered so far, left to right. */
  value: string;
  onChange: (code: string) => void;
  /** Names the group for screen readers, e.g. "6-digit code". */
  label: string;
  length?: number;
  hasError?: boolean;
  disabled?: boolean;
  /** Plays the wrong-code shake once; reset it in `onShakeEnd`. */
  isShaking?: boolean;
  onShakeEnd?: () => void;
  autoFocus?: boolean;
  describedBy?: string;
}

const DEFAULT_CODE_LENGTH = 6;

/**
 * One-time code boxes (56 × 62 px, radius 12, 26 px / 700 digits). Typing
 * moves to the next box, Backspace to the previous one, and a pasted or
 * auto-filled code fills every box.
 */
export const OtpInput = ({
  id,
  value,
  onChange,
  label,
  length = DEFAULT_CODE_LENGTH,
  hasError = false,
  disabled = false,
  isShaking = false,
  onShakeEnd,
  autoFocus = false,
  describedBy,
}: OtpInputProps) => {
  const boxReferences = useRef<(HTMLInputElement | null)[]>([]);
  const previousValue = useRef(value);
  const isFocusPending = useRef(false);

  function focusBox(boxIndex: number) {
    const boundedIndex = Math.min(Math.max(boxIndex, 0), length - 1);
    const box = boxReferences.current[boundedIndex];
    box?.focus();
    box?.select();
  }

  // When the code is cleared from outside (a wrong code), start again at
  // the first box, as soon as the boxes can take focus.
  useEffect(() => {
    if (value === "" && previousValue.current !== "") {
      isFocusPending.current = true;
    }
    previousValue.current = value;
    if (isFocusPending.current && !disabled) {
      isFocusPending.current = false;
      boxReferences.current[0]?.focus();
    }
  }, [value, disabled]);

  function enterDigits(boxIndex: number, enteredText: string) {
    const previousDigit = value[boxIndex] ?? "";
    let enteredDigits = enteredText.replace(/\D/g, "");

    // A filled box that was typed into holds the old and the new digit.
    if (
      previousDigit &&
      enteredDigits.length === 2 &&
      enteredDigits.includes(previousDigit)
    ) {
      enteredDigits = enteredDigits.replace(previousDigit, "");
    }

    if (enteredDigits === "") {
      onChange(`${value.slice(0, boxIndex)}${value.slice(boxIndex + 1)}`);
      return;
    }

    const insertIndex = Math.min(boxIndex, value.length);
    const digitsAfter =
      enteredDigits.length === 1 ? value.slice(insertIndex + 1) : "";
    const nextValue =
      `${value.slice(0, insertIndex)}${enteredDigits}${digitsAfter}`.slice(
        0,
        length,
      );
    onChange(nextValue);
    focusBox(insertIndex + enteredDigits.length);
  }

  function handleKeyDown(
    boxIndex: number,
    keyboardEvent: KeyboardEvent<HTMLInputElement>,
  ) {
    if (keyboardEvent.key === "Backspace" && !value[boxIndex]) {
      keyboardEvent.preventDefault();
      if (boxIndex > 0) {
        onChange(`${value.slice(0, boxIndex - 1)}${value.slice(boxIndex)}`);
        focusBox(boxIndex - 1);
      }
      return;
    }
    if (keyboardEvent.key === "ArrowLeft") {
      keyboardEvent.preventDefault();
      focusBox(boxIndex - 1);
      return;
    }
    if (keyboardEvent.key === "ArrowRight") {
      keyboardEvent.preventDefault();
      focusBox(Math.min(boxIndex + 1, value.length));
    }
  }

  function handlePaste(
    boxIndex: number,
    clipboardEvent: ClipboardEvent<HTMLInputElement>,
  ) {
    clipboardEvent.preventDefault();
    const pastedDigits = clipboardEvent.clipboardData
      .getData("text")
      .replace(/\D/g, "");
    if (pastedDigits === "") {
      return;
    }
    const insertIndex = Math.min(boxIndex, value.length);
    const nextValue = `${value.slice(0, insertIndex)}${pastedDigits}`.slice(
      0,
      length,
    );
    onChange(nextValue);
    focusBox(nextValue.length);
  }

  return (
    <div
      role="group"
      aria-label={label}
      aria-describedby={describedBy}
      onAnimationEnd={onShakeEnd}
      className={classNames(
        "flex gap-2 min-[420px]:gap-3",
        isShaking && "animate-shake",
      )}
    >
      {Array.from({ length }, (_, boxIndex) => (
        <input
          key={boxIndex}
          ref={(box) => {
            boxReferences.current[boxIndex] = box;
          }}
          id={`${id}-${boxIndex}`}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={boxIndex === 0 ? "one-time-code" : "off"}
          aria-label={`Digit ${boxIndex + 1} of ${length}`}
          aria-invalid={hasError}
          autoFocus={autoFocus && boxIndex === 0}
          disabled={disabled}
          value={value[boxIndex] ?? ""}
          onChange={(changeEvent) =>
            enterDigits(boxIndex, changeEvent.target.value)
          }
          onKeyDown={(keyboardEvent) => handleKeyDown(boxIndex, keyboardEvent)}
          onPaste={(clipboardEvent) => handlePaste(boxIndex, clipboardEvent)}
          onFocus={(focusEvent) => focusEvent.target.select()}
          className={classNames(
            "h-[62px] w-full min-w-0 max-w-[56px] flex-1 rounded-lg border bg-white text-center text-[26px] font-bold tabular-nums text-content caret-primary-500 transition ease-gp duration-150 focus:border-2 focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 disabled:cursor-not-allowed disabled:bg-paper disabled:text-content-muted",
            hasError
              ? "border-danger-badge focus:border-danger-strong"
              : "border-line focus:border-primary-500",
          )}
        />
      ))}
    </div>
  );
};
