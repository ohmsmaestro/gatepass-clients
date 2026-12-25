/** not designed: signed-out Help (EST-031). Contact rows and status pill as on 207 · Help & support (WebHelp.dc.html). */
import {
  ChatBubbleLeftRightIcon,
  EnvelopeIcon,
  PhoneIcon,
} from "@heroicons/react/24/outline";
import type { ComponentType, SVGProps } from "react";
import type { PublicStatus } from "@/api/interfaces/public";
import { getPublicStatusApi } from "@/api/public";
import AuthColumn from "@/components/auth/auth-column";
import AuthHeading from "@/components/auth/auth-heading";
import BackToSignIn from "@/components/auth/back-to-sign-in";
import { useDocumentTitle } from "@/components/hooks/use-document-title";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatTime } from "@/utils/functions/format";
import type { StatusTone } from "@/utils/functions/status";
import {
  SUPPORT_EMAIL,
  SUPPORT_EMAIL_HREF,
  SUPPORT_PHONE_HREF,
  SUPPORT_PHONE_LABEL,
  SUPPORT_WHATSAPP_HREF,
  SUPPORT_WHATSAPP_LABEL,
} from "@/utils/functions/support";

interface ContactChannel {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  detail: string;
  href: string;
  /** WhatsApp opens beside the console; a call or an email does not. */
  opensNewTab: boolean;
}

const CONTACT_CHANNELS: ContactChannel[] = [
  {
    icon: ChatBubbleLeftRightIcon,
    title: "WhatsApp",
    detail: `${SUPPORT_WHATSAPP_LABEL} · replies in about 5 min`,
    href: SUPPORT_WHATSAPP_HREF,
    opensNewTab: true,
  },
  {
    icon: PhoneIcon,
    title: "Call",
    detail: SUPPORT_PHONE_LABEL,
    href: SUPPORT_PHONE_HREF,
    opensNewTab: false,
  },
  {
    icon: EnvelopeIcon,
    title: "Email",
    detail: SUPPORT_EMAIL,
    href: SUPPORT_EMAIL_HREF,
    opensNewTab: false,
  },
];

interface SystemStatusSummary {
  tone: StatusTone;
  label: string;
}

/** One line for the whole system: the worst component decides it. */
function summarizeSystemStatus(
  publicStatus: PublicStatus,
): SystemStatusSummary {
  const componentStatuses = publicStatus.components.map(
    (statusComponent) => statusComponent.status,
  );
  if (componentStatuses.includes("DOWN")) {
    return { tone: "danger", label: "Some services are down" };
  }
  if (componentStatuses.includes("DEGRADED") || !publicStatus.ok) {
    return { tone: "warning", label: "Some services are slow" };
  }
  return { tone: "success", label: "All systems working" };
}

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

const PublicHelp = () => {
  useDocumentTitle("Help & support");

  return (
    <AuthColumn>
      <BackToSignIn />
      <AuthHeading title="Help & support">
        Lagos team · 7 am – 10 pm every day, emergencies 24/7
      </AuthHeading>
      <SystemStatusPill />

      <ul className="rounded-2xl border border-line bg-white px-4">
        {CONTACT_CHANNELS.map((contactChannel) => {
          const ChannelIcon = contactChannel.icon;
          return (
            <li
              key={contactChannel.title}
              className="border-b border-line-soft last:border-b-0"
            >
              <a
                href={contactChannel.href}
                target={contactChannel.opensNewTab ? "_blank" : undefined}
                rel={contactChannel.opensNewTab ? "noreferrer" : undefined}
                className="group -mx-2 flex items-center gap-3 rounded px-2 py-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded bg-primary-100 text-primary-500">
                  <ChannelIcon
                    className="h-[18px] w-[18px]"
                    aria-hidden="true"
                  />
                </span>
                <span className="min-w-0">
                  <span className="block text-base font-semibold text-content group-hover:underline">
                    {contactChannel.title}
                  </span>
                  <span className="block break-words text-sm text-content-secondary">
                    {contactChannel.detail}
                  </span>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </AuthColumn>
  );
};

export default PublicHelp;
