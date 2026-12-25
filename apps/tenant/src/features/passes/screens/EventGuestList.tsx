// Not designed (G-06) · Guest list editor, opened by "Guest list · n names" on 25 · Event pass (EventPass.dc.html)
import {
  AppText,
  Banner,
  Button,
  EmptyState,
  HeaderBar,
  ListCard,
  ListRow,
  Screen,
  Stepper,
  TextField,
  useTheme,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import {
  MAXIMUM_GUEST_PARTY_SIZE,
  guestListPeopleCount,
} from "../model/eventForm";
import { NAME_MAXIMUM_LENGTH } from "../model/passForm";
import { MINIMUM_PARTY_SIZE } from "../model/passWindow";
import { useEventGuestDraftStore } from "../state/eventGuestDraft";

const guestListCopy = copy.staffAndEventPasses.guestList;
const PLATE_MAXIMUM_LENGTH = 12;

/**
 * The names that may use an event's shared code (TEN-157). The list is a
 * draft held with the event form and saved with the event on "Create
 * event pass"; guards tick names off as guests arrive.
 */
export function EventGuestList() {
  const navigation = useTenantNavigation();
  const theme = useTheme();
  const guests = useEventGuestDraftStore((guestDraft) => guestDraft.guests);
  const guestLimit = useEventGuestDraftStore(
    (guestDraft) => guestDraft.guestLimit,
  );
  const addGuest = useEventGuestDraftStore((guestDraft) => guestDraft.addGuest);
  const removeGuestAt = useEventGuestDraftStore(
    (guestDraft) => guestDraft.removeGuestAt,
  );

  const [name, setName] = useState("");
  const [plate, setPlate] = useState("");
  const [partySize, setPartySize] = useState(MINIMUM_PARTY_SIZE);
  const [nameError, setNameError] = useState<string | undefined>(undefined);

  const peopleCount = guestListPeopleCount(guests);
  const isOverLimit = guestLimit > 0 && peopleCount > guestLimit;

  function add() {
    const trimmedName = name.trim();
    if (trimmedName.length === 0) {
      setNameError(guestListCopy.nameMissing);
      return;
    }
    addGuest({
      name: trimmedName,
      plate: plate.trim().toUpperCase(),
      partySize,
    });
    setName("");
    setPlate("");
    setPartySize(MINIMUM_PARTY_SIZE);
    setNameError(undefined);
  }

  return (
    <Screen
      footer={
        <Button label={guestListCopy.done} onPress={() => navigation.goBack()} />
      }
    >
      <HeaderBar
        title={guestListCopy.title}
        onBackPress={() => navigation.goBack()}
      />
      <View style={styles.body}>
        <View style={styles.form}>
          <TextField
            label={guestListCopy.nameLabel}
            value={name}
            onChangeText={(newName) => {
              setName(newName);
              setNameError(undefined);
            }}
            error={nameError}
            autoCapitalize="words"
            autoCorrect={false}
            maxLength={NAME_MAXIMUM_LENGTH}
            returnKeyType="done"
            onSubmitEditing={add}
          />
          <TextField
            label={guestListCopy.plateLabel}
            value={plate}
            onChangeText={setPlate}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={PLATE_MAXIMUM_LENGTH}
          />
          <Stepper
            label={guestListCopy.peopleLabel}
            value={partySize}
            onChangeValue={setPartySize}
            minimum={MINIMUM_PARTY_SIZE}
            maximum={MAXIMUM_GUEST_PARTY_SIZE}
            decreaseAccessibilityLabel={guestListCopy.fewerPeople}
            increaseAccessibilityLabel={guestListCopy.morePeople}
          />
          <Button
            label={guestListCopy.add}
            variant="secondary"
            dimension="medium"
            onPress={add}
          />
        </View>
        {guests.length === 0 ? (
          <EmptyState
            icon="people"
            title={guestListCopy.emptyTitle}
            body={guestListCopy.emptyBody}
            variant="inline"
          />
        ) : (
          <>
            <AppText
              variant="meta"
              tone="secondary"
              accessibilityLiveRegion="polite"
            >
              {guestListCopy.total(guests.length, peopleCount)}
            </AppText>
            {isOverLimit ? (
              <Banner
                tone="check"
                icon="warning"
                announce="status"
                message={guestListCopy.overLimit(guestLimit)}
              />
            ) : null}
            <ListCard accessibilityLabel={guestListCopy.listLabel}>
              {guests.map((guest, position) => (
                <ListRow
                  // Names can repeat; a row is known by its place in the list.
                  key={`${position}-${guest.name}`}
                  title={
                    guest.partySize > 1
                      ? `${guest.name} ${guestListCopy.extraPeople(guest.partySize - 1)}`
                      : guest.name
                  }
                  subtitle={guest.plate || undefined}
                  trailing={
                    <Button
                      label={guestListCopy.remove}
                      accessibilityLabel={guestListCopy.removeLabel(guest.name)}
                      variant="secondary"
                      dimension="small"
                      isBlock={false}
                      onPress={() => removeGuestAt(position)}
                    />
                  }
                />
              ))}
            </ListCard>
          </>
        )}
        <View style={{ height: theme.spacing.small }} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16 },
  form: { gap: 12 },
});
