/** 196 · Announcements (WebAnnouncements.dc.html): the "Send to" chips. */
import { CheckIcon } from "@heroicons/react/20/solid";
import classNames from "classnames";
import type {
  AnnouncementAudiences,
  AudienceRole,
} from "@/api/interfaces/announcements";
import {
  AUDIENCE_ROLES,
  audienceRoleCount,
  audienceRoleLabel,
} from "@/utils/functions/announcements";

/** Any mix of the roles, or one street, or one house. */
export type AudienceKind = "roles" | "street" | "house";

interface AudienceChipsProps {
  /** The live counts; left out while they load. */
  audiences: AnnouncementAudiences | undefined;
  audienceKind: AudienceKind;
  audienceRoles: AudienceRole[];
  /** "Palm Avenue · 61", once a street is chosen. */
  streetChipLabel: string | null;
  /** "House 12 · 3", once a house is chosen. */
  houseChipLabel: string | null;
  onToggleRole: (audienceRole: AudienceRole) => void;
  onChooseKind: (audienceKind: "street" | "house") => void;
  error?: string;
}

function chipClasses(isSelected: boolean): string {
  return classNames(
    "inline-flex h-chip items-center gap-1.5 whitespace-nowrap rounded-pill border px-3 text-base font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
    isSelected
      ? "border-primary-500 bg-success-bg text-success-fg"
      : "border-line bg-white text-content-secondary hover:bg-paper-hover",
  );
}

interface AudienceChipProps {
  label: string;
  isSelected: boolean;
  disabled?: boolean;
  onPress: () => void;
}

const AudienceChip = ({
  label,
  isSelected,
  disabled = false,
  onPress,
}: AudienceChipProps) => (
  <button
    type="button"
    aria-pressed={isSelected}
    disabled={disabled}
    onClick={onPress}
    className={chipClasses(isSelected)}
  >
    {isSelected ? (
      <CheckIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    ) : null}
    {label}
  </button>
);

/**
 * "Residents · 212", "Landlords · 41", "Guards · 14", "One street", "One
 * house". The three roles can be mixed; a street or a house is chosen on
 * its own and clears the roles, and choosing a role clears the street or
 * house. A role the signed-in person cannot reach (no one behind it)
 * cannot be chosen.
 */
const AudienceChips = ({
  audiences,
  audienceKind,
  audienceRoles,
  streetChipLabel,
  houseChipLabel,
  onToggleRole,
  onChooseKind,
  error,
}: AudienceChipsProps) => (
  <div>
    <p
      id="announcement-send-to"
      className="text-sm font-semibold text-content-label"
    >
      Send to
    </p>
    <div
      role="group"
      aria-labelledby="announcement-send-to"
      aria-describedby={error ? "announcement-send-to-error" : undefined}
      className="mt-1.5 flex flex-wrap gap-2"
    >
      {AUDIENCE_ROLES.map((audienceRole) => {
        const roleCount = audiences
          ? audienceRoleCount(audiences, audienceRole)
          : undefined;
        return (
          <AudienceChip
            key={audienceRole}
            label={
              roleCount === undefined
                ? audienceRoleLabel(audienceRole)
                : `${audienceRoleLabel(audienceRole)} · ${roleCount}`
            }
            isSelected={
              audienceKind === "roles" && audienceRoles.includes(audienceRole)
            }
            disabled={roleCount === undefined || roleCount === 0}
            onPress={() => onToggleRole(audienceRole)}
          />
        );
      })}
      <AudienceChip
        label={
          audienceKind === "street" && streetChipLabel
            ? streetChipLabel
            : "One street"
        }
        isSelected={audienceKind === "street"}
        disabled={audiences === undefined || audiences.streets.length === 0}
        onPress={() => onChooseKind("street")}
      />
      <AudienceChip
        label={
          audienceKind === "house" && houseChipLabel
            ? houseChipLabel
            : "One house"
        }
        isSelected={audienceKind === "house"}
        disabled={audiences === undefined}
        onPress={() => onChooseKind("house")}
      />
    </div>
    {error ? (
      <p
        id="announcement-send-to-error"
        role="alert"
        className="mt-1.5 text-sm text-danger-fg"
      >
        {error}
      </p>
    ) : null}
  </div>
);

export default AudienceChips;
