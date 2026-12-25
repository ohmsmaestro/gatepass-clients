// 09 · Request sent (InviteRequested.dc.html)
import { formatPhone } from "@gatepass/core";
import { type KeyValueRow, ResultScreen } from "@gatepass/mobile-ui";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";

export function InviteRequested() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"InviteRequestSent">();
  const sentToPhone = route.params?.sentToPhone;

  const summaryRows: KeyValueRow[] = [
    // "Sent to" is shown only when a number was typed on 08.
    ...(sentToPhone
      ? [
          {
            label: copy.inviteRequested.sentTo,
            value: formatPhone(sentToPhone),
            isNumeric: true,
          },
        ]
      : []),
    {
      label: copy.inviteRequested.via,
      value: copy.inviteRequested.viaWhatsApp,
    },
    {
      label: copy.inviteRequested.codeLooksLike,
      value: copy.inviteRequested.codeExample,
      isNumeric: true,
    },
  ];

  return (
    <ResultScreen
      iconName="chat"
      heading={copy.inviteRequested.heading}
      body={copy.inviteRequested.body}
      summaryRows={summaryRows}
      primaryAction={{
        label: copy.inviteRequested.enterCode,
        onPress: () => navigation.popTo("JoinInvite"),
      }}
      secondaryAction={{
        label: copy.inviteRequested.backToStart,
        onPress: () =>
          navigation.reset({ index: 0, routes: [{ name: "Welcome" }] }),
      }}
    />
  );
}
