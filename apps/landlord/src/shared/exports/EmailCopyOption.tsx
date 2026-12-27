import { AppText, Checkbox } from "@gatepass/mobile-ui";
import { copy } from "../copy/en";

interface EmailCopyOptionProps {
  isChecked: boolean;
  onChangeChecked: (isChecked: boolean) => void;
  isDisabled?: boolean;
}

/**
 * "Also email me a copy" beside a statement export (`emailCopy` of
 * `POST /landlord/statements/export`): the file is attached to an email
 * to the person's own address as well as handed to the share sheet.
 */
export function EmailCopyOption({
  isChecked,
  onChangeChecked,
  isDisabled = false,
}: EmailCopyOptionProps) {
  return (
    <Checkbox
      isChecked={isChecked}
      onChangeChecked={onChangeChecked}
      accessibilityLabel={copy.exports.emailCopy}
      isDisabled={isDisabled}
    >
      <AppText variant="body">{copy.exports.emailCopy}</AppText>
    </Checkbox>
  );
}
