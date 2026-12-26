/** 194 · Levies & payments — bill a levy (WebBillLevy.dc.html): "Choose units" (not designed). */
import { plural } from "@gatepass/core";
import { useEffect } from "react";
import Checkbox from "@/components/ui/checkbox";
import { SkeletonRows } from "@/components/ui/skeleton";
import EstateContext from "@/context/estate-context";

interface ScopeGroup {
  id: string;
  name: string;
  /** Left out by a platform that does not count them. */
  units?: number;
}

interface ScopeChecklistProps {
  /** "Streets", "Blocks". */
  heading: string;
  /** Prefix of the checkbox ids: "levy-street". */
  idPrefix: string;
  groups: ScopeGroup[];
  chosenIds: string[];
  onChange: (chosenIds: string[]) => void;
}

const ScopeChecklist = ({
  heading,
  idPrefix,
  groups,
  chosenIds,
  onChange,
}: ScopeChecklistProps) => (
  <fieldset className="min-w-0">
    <legend className="text-sm font-semibold text-content-label">
      {heading}
    </legend>
    {groups.length === 0 ? (
      <p className="mt-2 text-sm text-content-muted">None added yet</p>
    ) : (
      <ul className="mt-2 space-y-2">
        {groups.map((group) => {
          const isChosen = chosenIds.includes(group.id);
          return (
            <li key={group.id}>
              <Checkbox
                id={`${idPrefix}-${group.id}`}
                checked={isChosen}
                onChange={() =>
                  onChange(
                    isChosen
                      ? chosenIds.filter((chosenId) => chosenId !== group.id)
                      : [...chosenIds, group.id],
                  )
                }
                label={group.name}
                labelDescription={
                  group.units === undefined
                    ? undefined
                    : plural(group.units, "unit")
                }
              />
            </li>
          );
        })}
      </ul>
    )}
  </fieldset>
);

interface LevyScopePickerProps {
  streetIds: string[];
  blockIds: string[];
  onStreetsChange: (streetIds: string[]) => void;
  onBlocksChange: (blockIds: string[]) => void;
  /** The estate's unit tags (`scopeOptions.tags` of the levy list). */
  unitTags: { tag: string; count: number }[];
  tags: string[];
  onTagsChange: (tags: string[]) => void;
  error?: string;
}

/**
 * The units a levy covers when "Choose units" is picked: checklists of
 * the estate's streets and blocks with their unit counts, and of its
 * unit tags when it has any. The summary
 * under it comes from the platform's preview, so a unit on a chosen
 * street and in a chosen block is counted once.
 */
const LevyScopePicker = ({
  streetIds,
  blockIds,
  onStreetsChange,
  onBlocksChange,
  unitTags,
  tags,
  onTagsChange,
  error,
}: LevyScopePickerProps) => {
  const { streets, blocks } = EstateContext.useContainer();
  const ensureStreets = streets.ensure;
  const ensureBlocks = blocks.ensure;
  useEffect(() => ensureStreets(), [ensureStreets]);
  useEffect(() => ensureBlocks(), [ensureBlocks]);

  return (
    <div
      role="group"
      aria-label="Units to bill"
      className="rounded-md border border-line p-4"
    >
      {streets.value === null || blocks.value === null ? (
        <SkeletonRows rows={3} label="Loading the streets and blocks" />
      ) : (
        <div className="grid grid-cols-2 gap-5">
          <ScopeChecklist
            heading="Streets"
            idPrefix="levy-street"
            groups={streets.value}
            chosenIds={streetIds}
            onChange={onStreetsChange}
          />
          <ScopeChecklist
            heading="Blocks"
            idPrefix="levy-block"
            groups={blocks.value}
            chosenIds={blockIds}
            onChange={onBlocksChange}
          />
          {unitTags.length > 0 ? (
            <ScopeChecklist
              heading="Tags"
              idPrefix="levy-tag"
              groups={unitTags.map((unitTag) => ({
                id: unitTag.tag,
                name: unitTag.tag,
                units: unitTag.count,
              }))}
              chosenIds={tags}
              onChange={onTagsChange}
            />
          ) : null}
        </div>
      )}
      {error ? (
        <p role="alert" className="mt-3 text-sm text-danger-fg">
          {error}
        </p>
      ) : null}
    </div>
  );
};

export default LevyScopePicker;
