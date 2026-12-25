import { EyeIcon, EyeSlashIcon } from "@heroicons/react/24/outline";
import type { ComponentProps } from "react";
import { useToggle } from "@/components/hooks/use-toggle";
import Input from "@/components/ui/input";

type PasswordInputProps = Omit<
  ComponentProps<typeof Input>,
  "type" | "rightSlot" | "dimension"
>;

/** Password field with the design's trailing eye to show or hide it. */
const PasswordInput = (inputProps: PasswordInputProps) => {
  const passwordVisibility = useToggle(false);

  return (
    <Input
      {...inputProps}
      dimension="md"
      type={passwordVisibility.isOn ? "text" : "password"}
      rightSlot={() => (
        <button
          type="button"
          onClick={passwordVisibility.toggle}
          aria-label={
            passwordVisibility.isOn ? "Hide password" : "Show password"
          }
          aria-pressed={passwordVisibility.isOn}
          className="inline-flex h-7 w-7 items-center justify-center rounded-sm text-content-muted hover:text-content focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          {passwordVisibility.isOn ? (
            <EyeSlashIcon className="h-4 w-4" aria-hidden="true" />
          ) : (
            <EyeIcon className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      )}
    />
  );
};

export default PasswordInput;
