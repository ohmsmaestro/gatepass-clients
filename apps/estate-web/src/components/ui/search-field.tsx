import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import Input from "./input";

interface SearchFieldProps {
  id: string;
  /** Names what the search matches: "House, landlord or tenant". */
  placeholder: string;
  value: string;
  onChange: (enteredText: string) => void;
  className?: string;
}

/**
 * The design's list search: a 240 px, 30 px high field with a magnifier.
 * The placeholder is also the accessible name. Debouncing is the caller's
 * job (`useListState`).
 */
export const SearchField = ({
  id,
  placeholder,
  value,
  onChange,
  className = "w-60",
}: SearchFieldProps) => (
  <Input
    id={id}
    type="search"
    dimension="sm"
    className={className}
    aria-label={placeholder}
    placeholder={placeholder}
    autoComplete="off"
    value={value}
    onChange={(event) => onChange(event.target.value)}
    leftSlot={() => (
      <MagnifyingGlassIcon className="h-4 w-4" aria-hidden="true" />
    )}
  />
);
