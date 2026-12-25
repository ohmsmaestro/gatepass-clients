// Not designed · "Which landlord?" (TICKETS LND-206, SYSTEM_DESIGN 3.2).
import { useSessionStore } from "@gatepass/mobile-shell";
import {
  AppText,
  BottomSheet,
  Icon,
  ListCard,
  ListRow,
  Screen,
  StatusPill,
  useTheme,
} from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { navigationRef } from "../../navigation/navigationRef";
import { useLandlordContext } from "../access/can";
import { copy } from "../copy/en";
import { useActiveLandlordProfileStore } from "./activeLandlordProfile";
import { type LandlordContext, listLandlordContexts } from "./landlordContext";

function contextTitle(landlordContext: LandlordContext): string {
  return landlordContext.role === "LANDLORD"
    ? copy.landlordChooser.ownProfile(landlordContext.estateName)
    : copy.landlordChooser.caretakerFor(
        landlordContext.landlordName,
        landlordContext.estateName,
      );
}

interface LandlordContextListProps {
  /** Called after a context was chosen. */
  onChosen?: () => void;
}

/** One row per landlord profile or caretaker membership of the account. */
function LandlordContextList({ onChosen }: LandlordContextListProps) {
  const theme = useTheme();
  const memberships = useSessionStore((session) => session.memberships);
  const activeContext = useLandlordContext();
  const selectProfile = useActiveLandlordProfileStore(
    (activeProfile) => activeProfile.select,
  );
  const landlordContexts = listLandlordContexts(memberships);

  function choose(landlordContext: LandlordContext) {
    const isChange =
      landlordContext.landlordProfileId !== activeContext?.landlordProfileId;
    selectProfile(landlordContext.landlordProfileId);
    onChosen?.();
    // Screens of the previous landlord are dropped: back to the Overview.
    if (isChange && navigationRef.isReady()) {
      const currentRouteNames = navigationRef.getRootState()?.routeNames ?? [];
      if (currentRouteNames.includes("MainTabs")) {
        navigationRef.reset({ index: 0, routes: [{ name: "MainTabs" }] });
      }
    }
  }

  return (
    <ListCard>
      {landlordContexts.map((landlordContext) => {
        const isCurrent =
          landlordContext.landlordProfileId ===
          activeContext?.landlordProfileId;
        return (
          <ListRow
            key={`${landlordContext.role}-${landlordContext.landlordProfileId}`}
            title={contextTitle(landlordContext)}
            subtitle={
              landlordContext.role === "LANDLORD"
                ? copy.landlordChooser.landlordRole
                : copy.landlordChooser.caretakerRole
            }
            leading={
              <Icon
                name={landlordContext.role === "LANDLORD" ? "home" : "people"}
                size={theme.sizes.icon}
                color={theme.colors.accent}
              />
            }
            trailing={
              isCurrent ? (
                <StatusPill tone="allow" label={copy.landlordChooser.current} />
              ) : undefined
            }
            onPress={() => choose(landlordContext)}
          />
        );
      })}
    </ListCard>
  );
}

/**
 * Full-screen "Which landlord?" shown after sign-in to a caretaker who
 * works for several landlords and has not chosen yet. Choosing swaps this
 * screen for the main app; there is nothing to go back to.
 */
export function LandlordChooserScreen() {
  return (
    <Screen margin="flow">
      <View style={styles.content}>
        <AppText variant="flowHeading">{copy.landlordChooser.title}</AppText>
        <AppText tone="secondary">{copy.landlordChooser.body}</AppText>
        <LandlordContextList />
      </View>
    </Screen>
  );
}

interface LandlordContextSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * The same list in a sheet, opened from the estate pill on 137 by an
 * account with more than one context.
 */
export function LandlordContextSheet({
  isOpen,
  onClose,
}: LandlordContextSheetProps) {
  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={copy.landlordChooser.switchTitle}
    >
      <LandlordContextList onChosen={onClose} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingTop: 24 },
});
