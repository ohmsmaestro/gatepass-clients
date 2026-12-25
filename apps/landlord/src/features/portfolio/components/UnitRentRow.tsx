import { AppText, ListRow, ProgressLine } from "@gatepass/mobile-ui";
import { copy } from "../../../shared/copy/en";
import type { RentStatusPresentation } from "../model/rentStatus";
import { UnitCodeTile } from "./UnitCodeTile";

interface UnitRentRowProps {
  code: string;
  unitName: string;
  /** "Tunde Bakare · Palm Estate" on 111, "Ngozi Eze · 2-bed" on 115. */
  detail: string;
  rent: RentStatusPresentation;
  onPress: () => void;
}

/**
 * One occupied unit in a list card: code tile coloured by status, name,
 * detail line, status and note on the right, and the 4 pt percent-paid bar.
 */
export function UnitRentRow({
  code,
  unitName,
  detail,
  rent,
  onPress,
}: UnitRentRowProps) {
  const spokenParts = [unitName, detail, rent.statusText, rent.note].filter(
    (spokenPart) => spokenPart.length > 0,
  );
  return (
    <ListRow
      leading={<UnitCodeTile code={code} tone={rent.key} />}
      title={unitName}
      subtitle={detail}
      accessibilityLabel={spokenParts.join(", ")}
      onPress={onPress}
      trailing={
        <>
          <AppText variant="bodySmall" weight="semiBold" tone={rent.statusTone}>
            {rent.statusText}
          </AppText>
          {rent.note.length > 0 ? (
            <AppText variant="meta" tone="secondary">
              {rent.note}
            </AppText>
          ) : null}
        </>
      }
      footer={
        <ProgressLine
          percent={rent.percentPaid}
          tone={rent.barTone}
          accessibilityLabel={copy.rentStatus.percentPaid(rent.percentPaid)}
        />
      }
    />
  );
}
