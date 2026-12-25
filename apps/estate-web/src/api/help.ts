import clientRequest from "./client";
import { handleRequest } from "./client/request";
import { IS_DESIGN_PREVIEW, designPreviewResponse } from "./design-preview";
import type {
  EstateHelp,
  HelpSearchQuery,
  HelpSearchResponse,
} from "@/api/interfaces/help";
import { filterHelpTitles } from "@/utils/functions/help";

const HELP_CENTRE_URL = "https://gatepass.ng/help";

/* Design preview: the guides and questions drawn on 207 · Help & support. */
const DESIGN_PREVIEW_ESTATE_HELP: EstateHelp = {
  status: { ok: true, checkedAt: "2026-12-24T13:50:00Z" },
  categories: [
    {
      title: "Setting up gates and phones",
      description: "Enrol a phone, add guards and run your first shift.",
      articles: 6,
      url: `${HELP_CENTRE_URL}/estate-gates-and-phones`,
    },
    {
      title: "Inviting landlords",
      description: "How invites work and what landlords see.",
      articles: 4,
      url: `${HELP_CENTRE_URL}/estate-inviting-landlords`,
    },
    {
      title: "Levies and payments",
      description: "Billing, reminders, settlements and statements.",
      articles: 7,
      url: `${HELP_CENTRE_URL}/estate-levies-and-payments`,
    },
    {
      title: "Incidents and emergencies",
      description: "What happens when a guard raises an alert.",
      articles: 5,
      url: `${HELP_CENTRE_URL}/estate-incidents-and-emergencies`,
    },
  ],
  faqs: [
    {
      question: "A gate phone is lost or stolen. What do I do?",
      url: `${HELP_CENTRE_URL}/estate-lost-gate-phone`,
    },
    {
      question: "Can we add residents without their landlord?",
      url: `${HELP_CENTRE_URL}/estate-residents-without-landlord`,
    },
    {
      question: "Why can’t I see how much rent a tenant pays?",
      url: `${HELP_CENTRE_URL}/estate-rent-privacy`,
    },
    {
      question: "How do guards check passes without internet?",
      url: `${HELP_CENTRE_URL}/estate-offline-checks`,
    },
    {
      question: "How do I move service charge to a new bank account?",
      url: `${HELP_CENTRE_URL}/estate-change-bank-account`,
    },
  ],
  contact: [],
};

/** Guide categories, common questions and the system status. Any role. */
function getEstateHelpApi() {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(DESIGN_PREVIEW_ESTATE_HELP);
  }
  return handleRequest<EstateHelp>(() => clientRequest().get("estate/help"));
}

/** Guides and questions that match the words typed in the hero. */
function searchHelpApi({ search }: HelpSearchQuery) {
  if (IS_DESIGN_PREVIEW) {
    // The preview matches the titles the page already shows.
    return designPreviewResponse(
      filterHelpTitles(DESIGN_PREVIEW_ESTATE_HELP, search),
    );
  }
  return handleRequest<HelpSearchResponse>(() =>
    clientRequest().get("estate/help/search", { params: { q: search.trim() } }),
  );
}

export { getEstateHelpApi, searchHelpApi };
