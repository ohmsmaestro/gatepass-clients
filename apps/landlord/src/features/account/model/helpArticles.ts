import type { Schema } from "@gatepass/api-client";
import { copy } from "../../../shared/copy/en";

type LandlordHelp = Schema<"LandlordHelp">;

export interface HelpArticle {
  /** Route parameter of `HelpArticle`: the last part of the article's link. */
  id: string;
  question: string;
  /** Paragraphs separated by a blank line; `null` when only the website has it. */
  answer: string | null;
  /** The article on the public website, when the platform named one. */
  url: string | null;
}

export interface HelpContact {
  /** "Chat · replies in ~3 min". */
  chatReplyMinutes: number;
  /** "8 am – 8 pm daily". */
  callHours: string;
  /** E.164 support line; `null` when the platform gave none. */
  phone: string | null;
}

/** The numbers drawn on 146, used until the platform's are known. */
const DESIGNED_CHAT_REPLY_MINUTES = 3;

/** "When does rent reach my bank?" → `when-does-rent-reach-my-bank`. */
function slugFrom(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** `https://gatepass.ng/help/when-does-rent-reach-my-bank` → the last part. */
function lastPathPart(url: string): string {
  const pathParts = (url.split(/[?#]/)[0] ?? "")
    .split("/")
    .filter((pathPart) => pathPart !== "");
  return pathParts[pathParts.length - 1] ?? "";
}

/**
 * The five common questions of 146, bundled so the screen is never an error
 * wall. The questions are the design's; the answers are proposed copy.
 */
export const BUNDLED_HELP_ARTICLES: readonly HelpArticle[] = [
  copy.helpFallback.rentReachesBank,
  copy.helpFallback.automaticReminders,
  copy.helpFallback.paidInCash,
  copy.helpFallback.inviteNotReceived,
  copy.helpFallback.paymentDisputed,
].map((bundledArticle) => ({
  id: slugFrom(bundledArticle.question),
  question: bundledArticle.question,
  answer: bundledArticle.answer,
  url: null,
}));

function bundledAnswer(articleId: string, question: string): string | null {
  const questionSlug = slugFrom(question);
  return (
    BUNDLED_HELP_ARTICLES.find(
      (bundledArticle) =>
        bundledArticle.id === articleId || bundledArticle.id === questionSlug,
    )?.answer ?? null
  );
}

/**
 * The questions under "Common questions": the platform's list, or the
 * bundled five when there is none. The contract carries a question and a
 * link only, so the answer is the bundled one for a question the app knows
 * and otherwise stays on the website.
 */
export function helpArticlesFrom(
  help: LandlordHelp | undefined,
): readonly HelpArticle[] {
  if (help === undefined || help.faqs.length === 0) {
    return BUNDLED_HELP_ARTICLES;
  }
  return help.faqs.map((frequentQuestion) => {
    const articleId =
      lastPathPart(frequentQuestion.url) || slugFrom(frequentQuestion.question);
    return {
      id: articleId,
      question: frequentQuestion.question,
      answer: bundledAnswer(articleId, frequentQuestion.question),
      url: frequentQuestion.url,
    };
  });
}

export function findHelpArticle(
  articles: readonly HelpArticle[],
  articleId: string,
): HelpArticle | null {
  return articles.find((article) => article.id === articleId) ?? null;
}

/** The articles whose question or answer contains the typed words. */
export function searchHelpArticles(
  articles: readonly HelpArticle[],
  searchText: string,
): readonly HelpArticle[] {
  const wantedText = searchText.trim().toLowerCase();
  if (wantedText === "") {
    return articles;
  }
  return articles.filter(
    (article) =>
      article.question.toLowerCase().includes(wantedText) ||
      (article.answer ?? "").toLowerCase().includes(wantedText),
  );
}

/** Reply time, call hours and support line; the design's until the platform answers. */
export function helpContactFrom(help: LandlordHelp | undefined): HelpContact {
  return {
    chatReplyMinutes:
      help?.contact.chatReplyMinutes ?? DESIGNED_CHAT_REPLY_MINUTES,
    callHours: help?.contact.callHours ?? copy.s146.callHours,
    phone: help?.contact.phone ?? null,
  };
}

/** The paragraphs of an answer, for one text block each. */
export function answerParagraphs(answer: string): string[] {
  return answer
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph !== "");
}

/** `tel:+2347000428372` */
export function telephoneLink(phone: string): string {
  return `tel:${phone}`;
}

/** `https://wa.me/2347000428372?text=Payment%20GP-RNT-8K4Q2M` */
export function whatsAppLink(phone: string, messageText?: string): string {
  const chatLink = `https://wa.me/${phone.replace(/\D/g, "")}`;
  const trimmedText = messageText?.trim() ?? "";
  return trimmedText === ""
    ? chatLink
    : `${chatLink}?text=${encodeURIComponent(trimmedText)}`;
}
