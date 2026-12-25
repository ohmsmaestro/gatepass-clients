/** not designed: signed-out Help (EST-031). Contact rows and status pill as on 207 · Help & support (WebHelp.dc.html). */
import { getPublicHelpApi, getPublicStatusApi } from "@/api/public";
import AuthColumn from "@/components/auth/auth-column";
import AuthHeading from "@/components/auth/auth-heading";
import BackToSignIn from "@/components/auth/back-to-sign-in";
import ContactChannelList, {
  BUILT_IN_CONTACT_CHANNELS,
} from "@/components/help/contact-channel-list";
import { useDocumentTitle } from "@/components/hooks/use-document-title";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatTime } from "@/utils/functions/format";
import { SUPPORT_HOURS_LABEL } from "@/utils/functions/support";
import { summarizeSystemStatus } from "@/utils/functions/system-status";

/** "All systems working · checked 2:50 pm"; nothing while it is unknown. */
const SystemStatusPill = () => {
  const statusRequest = useFetcher(getPublicStatusApi, {});
  const publicStatus = statusRequest.response;

  if (!publicStatus) {
    return null;
  }

  const statusSummary = summarizeSystemStatus(publicStatus);
  return (
    <StatusBadge
      status={publicStatus.ok ? "OPERATIONAL" : "DEGRADED"}
      tone={statusSummary.tone}
      label={`${statusSummary.label} · checked ${formatTime(publicStatus.checkedAt)}`}
      hasDot
      className="self-start"
    />
  );
};

/**
 * Contact channels and the system status only: no articles and no estate
 * data, because the visitor is not signed in.
 */
const PublicHelp = () => {
  useDocumentTitle("Help & support");
  const helpRequest = useFetcher(getPublicHelpApi, {});
  const contactChannels =
    helpRequest.response?.contact ?? BUILT_IN_CONTACT_CHANNELS;
  const supportHours =
    contactChannels.find((contactChannel) => contactChannel.hours)?.hours ??
    SUPPORT_HOURS_LABEL;

  return (
    <AuthColumn>
      <BackToSignIn />
      <AuthHeading title="Help & support">
        Lagos team · {supportHours}
      </AuthHeading>
      <SystemStatusPill />

      <div className="rounded-2xl border border-line bg-white px-4">
        <ContactChannelList contactChannels={contactChannels} />
      </div>
    </AuthColumn>
  );
};

export default PublicHelp;
