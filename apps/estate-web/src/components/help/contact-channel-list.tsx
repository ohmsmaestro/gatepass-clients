/** 207 · Help & support (WebHelp.dc.html): the "Talk to us" rows. */
import {
  ChatBubbleLeftRightIcon,
  EnvelopeIcon,
  PhoneIcon,
} from "@heroicons/react/24/outline";
import type { ComponentType, ReactNode, SVGProps } from "react";
import type { PublicHelpContact } from "@/api/interfaces/public";
import {
  SUPPORT_EMAIL,
  SUPPORT_PHONE_LABEL,
  SUPPORT_WHATSAPP_LABEL,
} from "@/utils/functions/support";
import { track } from "@/utils/functions/track";

type ContactKind = PublicHelpContact["kind"];

interface ContactKindDefinition {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  /** Words after the number, as the design writes them. */
  detailSuffix: string;
  hrefOf: (value: string) => string;
  /** WhatsApp opens beside the console; a call or an email does not. */
  opensNewTab: boolean;
}

const CONTACT_KIND_DEFINITIONS: Record<ContactKind, ContactKindDefinition> = {
  WHATSAPP: {
    icon: ChatBubbleLeftRightIcon,
    title: "WhatsApp",
    detailSuffix: " · replies in about 5 min",
    hrefOf: (value) => `https://wa.me/${value.replace(/\D/g, "")}`,
    opensNewTab: true,
  },
  PHONE: {
    icon: PhoneIcon,
    title: "Call",
    detailSuffix: "",
    hrefOf: (value) => `tel:${value}`,
    opensNewTab: false,
  },
  EMAIL: {
    icon: EnvelopeIcon,
    title: "Email",
    detailSuffix: "",
    hrefOf: (value) => `mailto:${value}`,
    opensNewTab: false,
  },
};

/**
 * The channels of the design, used while `GET /public/help` has not
 * answered or cannot be reached: a help page never shows no way to reach
 * support.
 */
export const BUILT_IN_CONTACT_CHANNELS: PublicHelpContact[] = [
  { kind: "WHATSAPP", label: SUPPORT_WHATSAPP_LABEL, value: "+23470042837277" },
  { kind: "PHONE", label: SUPPORT_PHONE_LABEL, value: "070042837277" },
  { kind: "EMAIL", label: SUPPORT_EMAIL, value: SUPPORT_EMAIL },
];

export const CONTACT_ROW_CLASSES =
  "group -mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded px-2 py-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-focus";

interface ContactRowContentProps {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  detail: string;
}

/** Icon tile, title and detail line of one row. */
export const ContactRowContent = ({
  icon: RowIcon,
  title,
  detail,
}: ContactRowContentProps) => (
  <>
    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded bg-primary-100 text-primary-500">
      <RowIcon className="h-[18px] w-[18px]" aria-hidden="true" />
    </span>
    <span className="min-w-0">
      <span className="block text-base font-semibold text-content group-hover:underline">
        {title}
      </span>
      <span className="block break-words text-sm text-content-secondary">
        {detail}
      </span>
    </span>
  </>
);

interface ContactChannelListProps {
  contactChannels: PublicHelpContact[];
  /** Rows after the channels, e.g. "Book on-site training"; each an `<li>`. */
  children?: ReactNode;
}

/** WhatsApp, Call and Email as links that open the channel. */
const ContactChannelList = ({
  contactChannels,
  children,
}: ContactChannelListProps) => (
  <ul>
    {contactChannels.map((contactChannel) => {
      const kindDefinition = CONTACT_KIND_DEFINITIONS[contactChannel.kind];
      return (
        <li
          key={contactChannel.kind}
          className="border-b border-line-soft last:border-b-0"
        >
          <a
            href={kindDefinition.hrefOf(contactChannel.value)}
            target={kindDefinition.opensNewTab ? "_blank" : undefined}
            rel={kindDefinition.opensNewTab ? "noreferrer" : undefined}
            className={CONTACT_ROW_CLASSES}
            onClick={() =>
              track("help_contact_opened", { channel: contactChannel.kind })
            }
          >
            <ContactRowContent
              icon={kindDefinition.icon}
              title={kindDefinition.title}
              detail={`${contactChannel.label}${kindDefinition.detailSuffix}`}
            />
          </a>
        </li>
      );
    })}
    {children}
  </ul>
);

export default ContactChannelList;
