// 80 · Event pass (GuardEvent.dc.html)
import { formatTime } from "@gatepass/core";
import { AppText, Icon, useTheme } from "@gatepass/mobile-ui";
import { guardDarkColors, guardDarkSizes } from "@gatepass/tokens";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { gateCache } from "../../../data/repositories/gateCacheRepository";
import { normaliseName } from "../../../domain/watchlist/watchlist";
import { copy } from "../../../i18n/en";
import { useSyncStatus } from "../../../services/sync/useSyncStatus";
import { GuardIcon } from "../../../ui/GuardIcon";
import {
  NoteStrip,
  VerdictButton,
  VerdictHero,
  VisitorCard,
} from "../../../ui/verdict/VerdictLayout";
import { VerdictScreen } from "../components/VerdictScreen";
import { StaleStrip } from "../components/StaleStrip";
import { useCheckIn, useVerdict } from "../hooks/useVerdict";

const HERO_ICON_DIAMETER = 96;
const STEPPER_BUTTON_EDGE = 48;

/**
 * Allow for an event pass with places left. A shared code is counted per
 * person with the stepper (1 up to the places left); a guest list is
 * ticked by name. The count includes this phone's check-ins that are still
 * waiting to upload, and says so when the last sync is over a minute old.
 */
export function GuardEvent() {
  const theme = useTheme();
  const { navigation, verification, goToScanner } = useVerdict();
  const { checkIn, state, isSaving } = useCheckIn();
  const syncStatus = useSyncStatus();
  const [peopleInCar, setPeopleInCar] = useState(1);
  const [tickedPositions, setTickedPositions] = useState<number[]>([]);
  const [searchText, setSearchText] = useState("");

  const result = verification?.result ?? null;
  const pass = result?.pass ?? null;
  const passId = pass?.id ?? null;
  const isGuestList = pass?.event?.mode === "GUEST_LIST";
  const guests = useMemo(
    () => (passId !== null && isGuestList ? gateCache.eventGuests(passId) : []),
    [passId, isGuestList],
  );

  if (verification === null || result === null || pass === null) {
    return null;
  }
  const event = pass.event;
  const eventName = event?.name ?? copy.event.defaultName;
  const limit = event?.guestLimit ?? pass.partySize;
  const admitted = result.eventAdmitted ?? event?.admitted ?? 0;
  const placesLeft = Math.max(1, limit - admitted);
  const tickedGuests = guests.filter((guest) =>
    tickedPositions.includes(guest.position),
  );
  const partySize = isGuestList
    ? tickedGuests.reduce((total, guest) => total + guest.partySize, 0)
    : peopleInCar;
  const normalisedSearch = normaliseName(searchText);
  const shownGuests =
    normalisedSearch === ""
      ? guests
      : guests.filter((guest) =>
          normaliseName(guest.name).includes(normalisedSearch),
        );

  function toggleGuest(position: number) {
    setTickedPositions((ticked) =>
      ticked.includes(position)
        ? ticked.filter((tickedPosition) => tickedPosition !== position)
        : [...ticked, position],
    );
  }

  async function handleLetIn() {
    if (verification === null) {
      return;
    }
    const summary = await checkIn({
      verification,
      partySize,
      eventGuests: tickedGuests.map((guest) => ({
        position: guest.position,
        name: guest.name,
      })),
      plate: null,
      isIdHeld: false,
    });
    if (summary !== null) {
      navigation.replace("GuardCheckedIn", { summary });
    }
  }

  return (
    <VerdictScreen
      tone="allow"
      closeIcon="chevronLeft"
      closeLabel={copy.pass.backToScanner}
      onClose={goToScanner}
      footer={
        <>
          {state === "failed" ? (
            <NoteStrip tone="amber" text={copy.pass.couldNotSave} />
          ) : null}
          <VerdictButton
            tone="allow"
            label={copy.event.letPeopleIn(
              partySize,
              admitted + partySize,
              limit,
            )}
            isLoading={isSaving}
            isDisabled={partySize < 1 || partySize > placesLeft}
            onPress={() => void handleLetIn()}
          />
        </>
      }
    >
      <VerdictHero
        layout="centred"
        iconDiameter={HERO_ICON_DIAMETER}
        icon={
          <GuardIcon
            name="people"
            size={48}
            color={guardDarkColors.text.primary}
          />
        }
        word={copy.event.letIn}
        reason={
          isGuestList
            ? copy.event.reasonGuestList(eventName, pass.unitLabel)
            : copy.event.reason(eventName, pass.unitLabel)
        }
      />
      <StaleStrip />
      <VisitorCard
        name={eventName}
        line={copy.event.passLine(
          formatTime(pass.validUntilMilliseconds),
          pass.hostName,
        )}
      >
        <View style={styles.counterRow}>
          <View style={styles.counterText}>
            {isGuestList ? null : (
              <AppText
                weight="bold"
                style={{ color: guardDarkColors.verdict.cardText }}
              >
                {copy.event.peopleInCar}
              </AppText>
            )}
            <AppText
              variant="bodySmall"
              accessibilityLiveRegion="polite"
              style={{ color: guardDarkColors.verdict.cardTextSecondary }}
            >
              {copy.event.alreadyIn(admitted, limit, syncStatus.isCountBehind)}
            </AppText>
          </View>
          {isGuestList ? null : (
            <View style={styles.stepper}>
              <StepperButton
                label={copy.event.fewer}
                icon="minus"
                isDisabled={peopleInCar <= 1}
                onPress={() => setPeopleInCar((people) => people - 1)}
              />
              <AppText
                align="center"
                accessibilityLiveRegion="polite"
                style={[
                  styles.stepperValue,
                  {
                    color: guardDarkColors.verdict.cardText,
                    fontFamily: theme.fonts.numeric.bold,
                    fontVariant: ["tabular-nums"],
                    fontSize: theme.fontSizes.heading,
                  },
                ]}
              >
                {String(peopleInCar)}
              </AppText>
              <StepperButton
                label={copy.event.more}
                icon="plus"
                isDisabled={peopleInCar >= placesLeft}
                onPress={() => setPeopleInCar((people) => people + 1)}
              />
            </View>
          )}
        </View>
        {isGuestList ? (
          <View style={styles.guestList}>
            <TextInput
              accessibilityLabel={copy.event.searchGuests}
              value={searchText}
              onChangeText={setSearchText}
              placeholder={copy.event.searchGuests}
              placeholderTextColor={guardDarkColors.verdict.cardTextSecondary}
              autoCorrect={false}
              maxFontSizeMultiplier={guardDarkSizes.maximumFontSizeMultiplier}
              style={[
                styles.search,
                {
                  minHeight: guardDarkSizes.minimumHit,
                  borderRadius: theme.radii.tile,
                  backgroundColor: guardDarkColors.verdict.cardTile,
                  color: guardDarkColors.verdict.cardText,
                  fontFamily: theme.fonts.interface.medium,
                  fontSize: theme.fontSizes.body,
                },
              ]}
            />
            {shownGuests.length === 0 && searchText !== "" ? (
              <AppText
                variant="bodySmall"
                style={{ color: guardDarkColors.verdict.cardTextSecondary }}
              >
                {copy.event.noGuestMatch(searchText)}
              </AppText>
            ) : null}
            {shownGuests.map((guest) => {
              const isTicked = tickedPositions.includes(guest.position);
              return (
                <Pressable
                  key={guest.position}
                  accessibilityRole="checkbox"
                  accessibilityLabel={guest.name}
                  accessibilityState={{
                    checked: isTicked || guest.hasArrived,
                    disabled: guest.hasArrived,
                  }}
                  disabled={guest.hasArrived}
                  onPress={() => toggleGuest(guest.position)}
                  style={[
                    styles.guestRow,
                    { minHeight: guardDarkSizes.minimumHit },
                  ]}
                >
                  <View
                    style={[
                      styles.tick,
                      {
                        borderRadius: theme.radii.small,
                        borderColor: guardDarkColors.verdict.allowBackground,
                        backgroundColor:
                          isTicked || guest.hasArrived
                            ? guardDarkColors.verdict.allowBackground
                            : guardDarkColors.verdict.cardBackground,
                      },
                    ]}
                  >
                    {isTicked || guest.hasArrived ? (
                      <Icon
                        name="check"
                        size={16}
                        color={guardDarkColors.text.primary}
                      />
                    ) : null}
                  </View>
                  <AppText
                    weight="semiBold"
                    style={[
                      styles.guestName,
                      { color: guardDarkColors.verdict.cardText },
                    ]}
                  >
                    {copy.onSite.nameWithOthers(
                      guest.name,
                      guest.partySize - 1,
                    )}
                  </AppText>
                  {guest.hasArrived ? (
                    <AppText
                      variant="meta"
                      style={{
                        color: guardDarkColors.verdict.cardTextSecondary,
                      }}
                    >
                      {copy.event.guestArrived}
                    </AppText>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </VisitorCard>
    </VerdictScreen>
  );
}

interface StepperButtonProps {
  label: string;
  icon: "minus" | "plus";
  isDisabled: boolean;
  onPress: () => void;
}

function StepperButton({
  label,
  icon,
  isDisabled,
  onPress,
}: StepperButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={[
        styles.stepperButton,
        {
          borderRadius: theme.radii.pill,
          backgroundColor: guardDarkColors.verdict.cardTile,
          opacity: isDisabled ? 0.4 : 1,
        },
      ]}
    >
      <Icon name={icon} size={20} color={guardDarkColors.verdict.cardText} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  counterRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  counterText: { flex: 1, gap: 2 },
  stepper: { flexDirection: "row", alignItems: "center", gap: 6 },
  stepperValue: { minWidth: 36 },
  stepperButton: {
    width: STEPPER_BUTTON_EDGE,
    height: STEPPER_BUTTON_EDGE,
    alignItems: "center",
    justifyContent: "center",
  },
  guestList: { gap: 6 },
  search: { paddingHorizontal: 12 },
  guestRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  guestName: { flex: 1 },
  tick: {
    width: 24,
    height: 24,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
});
