/** 207 · Help & support (WebHelp.dc.html) */
import { AcademicCapIcon } from "@heroicons/react/24/outline";
import classNames from "classnames";
import { getPublicHelpApi, getPublicStatusApi } from "@/api/public";
import { createTrainingRequestApi } from "@/api/settings";
import ContactChannelList, {
  BUILT_IN_CONTACT_CHANNELS,
  CONTACT_ROW_CLASSES,
  ContactRowContent,
} from "@/components/help/contact-channel-list";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useRequest } from "@/components/hooks/use-request";
import PageHeader from "@/components/layout/page-header";
import {
  NotifyError,
  NotifySuccess,
  NotifyWarning,
} from "@/components/toast/toast";
import { Card } from "@/components/ui/card";
import { formatTime } from "@/utils/functions/format";
import { SUPPORT_HOURS_LABEL } from "@/utils/functions/support";
import { summarizeSystemStatus } from "@/utils/functions/system-status";
import type { StatusTone } from "@/utils/functions/status";

/** The dot of the hero's status pill, on the dark banner. */
const STATUS_DOT_CLASSES: Partial<Record<StatusTone, string>> = {
  success: "bg-success-dot",
  warning: "bg-warning-dot",
  danger: "bg-danger-badge",
};

/** "All systems working · checked 2:50 pm"; nothing while it is unknown. */
const HeroStatusPill = () => {
  const statusRequest = useFetcher(getPublicStatusApi, {});
  const publicStatus = statusRequest.response;

  if (!publicStatus) {
    return null;
  }

  const statusSummary = summarizeSystemStatus(publicStatus);
  return (
    <p className="inline-flex items-center gap-2 rounded-pill bg-white/10 px-3 py-1.5 text-sm font-medium text-white">
      <span
        className={classNames(
          "h-2 w-2 rounded-pill",
          STATUS_DOT_CLASSES[statusSummary.tone] ?? "bg-white",
        )}
        aria-hidden="true"
      />
      {statusSummary.label} · checked {formatTime(publicStatus.checkedAt)}
    </p>
  );
};

/**
 * The support team's channels, on-site training and the system status.
 * The design also draws guide categories, common questions and a guide
 * search: they come from `GET /estate/help`, which the platform does not
 * serve yet, so this page shows only what it can back with data.
 */
const Help = () => {
  const helpRequest = useFetcher(getPublicHelpApi, {});
  const trainingRequest = useRequest(createTrainingRequestApi);

  const contactChannels =
    helpRequest.response?.contact ?? BUILT_IN_CONTACT_CHANNELS;
  const supportHours =
    contactChannels.find((contactChannel) => contactChannel.hours)?.hours ??
    SUPPORT_HOURS_LABEL;

  async function bookTraining() {
    const [, error] = await trainingRequest.makeRequest({});
    if (error) {
      if (error.code === "TRAINING_ALREADY_REQUESTED") {
        NotifyWarning(
          "You’ve already asked for on-site training. We’ll call you to book it.",
        );
        return;
      }
      NotifyError(error.message);
      return;
    }
    NotifySuccess("We’ll call you to book on-site training.");
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Help & support"
        subtitle="Guides for your team, and a Lagos support team when you need people"
      />

      <section
        aria-labelledby="help-hero-title"
        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-night px-7 py-8 text-white"
      >
        <h2 id="help-hero-title" className="text-title font-semibold">
          How can we help?
        </h2>
        <HeroStatusPill />
      </section>

      <Card className="max-w-[560px]">
        <h2 className="text-md font-semibold text-content">Talk to us</h2>
        <p className="mt-0.5 text-sm text-content-secondary">
          Lagos team · {supportHours}
        </p>
        <div className="mt-2">
          <ContactChannelList contactChannels={contactChannels}>
            <li className="border-b border-line-soft last:border-b-0">
              <button
                type="button"
                onClick={bookTraining}
                disabled={trainingRequest.isLoading}
                aria-busy={trainingRequest.isLoading}
                className={classNames(
                  CONTACT_ROW_CLASSES,
                  "disabled:cursor-progress disabled:opacity-60",
                )}
              >
                <ContactRowContent
                  icon={AcademicCapIcon}
                  title="Book on-site training"
                  detail="For new guards · free twice a year"
                />
              </button>
            </li>
          </ContactChannelList>
        </div>
      </Card>
    </div>
  );
};

export default Help;
