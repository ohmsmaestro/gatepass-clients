import {
  AppText,
  Avatar,
  ListRow,
  initialsOf,
} from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";
import {
  type Visit,
  visitAvatarTone,
  visitDisplayName,
  visitMetaLine,
  visitTimes,
} from "../model/visitLogView";

/**
 * One visit in the log (28): type-coloured initials, name, the grey meta
 * line, and "In 2:14 pm" over "Out 3:05 pm" / "On site" — or "Denied
 * 8:15 pm" in red. The row does not open anything.
 */
export function VisitRow({ visit }: { visit: Visit }) {
  const displayName = visitDisplayName(visit);
  const metaLine = visitMetaLine(visit);
  const times = visitTimes(visit);
  const timesText = [times.first, times.second].filter(Boolean).join(", ");
  return (
    <ListRow
      leading={
        <Avatar
          initials={initialsOf(displayName)}
          tone={visitAvatarTone(visit)}
        />
      }
      title={displayName}
      subtitle={metaLine}
      trailing={
        <>
          {times.first ? (
            <AppText
              variant="meta"
              weight="semiBold"
              tone={times.isDenied ? "deny" : "primary"}
            >
              {times.first}
            </AppText>
          ) : null}
          {times.second ? (
            <AppText
              variant="meta"
              weight={times.isOnSite ? "semiBold" : undefined}
              tone={times.isOnSite ? "allow" : "secondary"}
            >
              {times.second}
            </AppText>
          ) : null}
        </>
      }
      accessibilityLabel={copy.gate.visitLog.rowLabel(
        displayName,
        metaLine,
        timesText,
      )}
    />
  );
}
