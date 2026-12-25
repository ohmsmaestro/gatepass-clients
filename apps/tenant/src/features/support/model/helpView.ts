import { copy } from "../../../copy/en";
import type { Help } from "../api/supportApi";

/** The platform's questions, or the design's five until they are loaded. */
export function helpQuestions(help: Help | undefined): readonly string[] {
  const serverQuestions = help?.faqs.map((faq) => faq.question) ?? [];
  return serverQuestions.length > 0
    ? serverQuestions
    : copy.support.help.defaultQuestions;
}

/** "Search help": the questions that contain every typed word, whatever the case. */
export function filterQuestions(
  questions: readonly string[],
  searchText: string,
): readonly string[] {
  const searchWords = searchText
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word.length > 0);
  if (searchWords.length === 0) {
    return questions;
  }
  return questions.filter((question) => {
    const lowerQuestion = question.toLowerCase();
    return searchWords.every((word) => lowerQuestion.includes(word));
  });
}
