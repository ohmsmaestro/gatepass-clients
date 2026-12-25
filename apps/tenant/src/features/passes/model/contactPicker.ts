import { Contact, requestPermissionsAsync } from "expo-contacts";

export type PickedContact =
  | { outcome: "picked"; name: string }
  | { outcome: "cancelled" }
  | { outcome: "denied" };

async function pickName(): Promise<PickedContact> {
  const contact = await Contact.presentPicker();
  if (contact === null) {
    return { outcome: "cancelled" };
  }
  const fullName = (await contact.getFullName()).trim();
  return fullName ? { outcome: "picked", name: fullName } : { outcome: "cancelled" };
}

/**
 * Opens the system contact picker and answers the chosen contact's name;
 * nothing else is read and nothing is uploaded. The system picker needs no
 * permission where the OS shows it itself; when reading the choice is
 * refused, the contacts permission is asked for once and the picker shown
 * again.
 */
export async function pickContactName(): Promise<PickedContact> {
  try {
    return await pickName();
  } catch {
    try {
      const permission = await requestPermissionsAsync();
      if (!permission.granted) {
        return { outcome: "denied" };
      }
      return await pickName();
    } catch {
      return { outcome: "denied" };
    }
  }
}
