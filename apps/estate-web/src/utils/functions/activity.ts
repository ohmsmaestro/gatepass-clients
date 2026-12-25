import { formatRelativeDay, formatTime } from "./format";

const NOW_WINDOW_MILLISECONDS = 5 * 60 * 1000;
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * "Last active" of a team member: "Now", a time today ("7:04 am"),
 * "Yesterday", an earlier day, or "—" for someone who has never signed in.
 */
export function lastActiveLabel(
  lastActiveAt: string | null,
  now: Date = new Date(),
): string {
  if (lastActiveAt === null) {
    return "—";
  }
  const ageMilliseconds = now.getTime() - new Date(lastActiveAt).getTime();
  if (ageMilliseconds < NOW_WINDOW_MILLISECONDS) {
    return "Now";
  }
  const relativeDay = formatRelativeDay(lastActiveAt, now);
  return relativeDay === "Today" ? formatTime(lastActiveAt) : relativeDay;
}

/** "now", "2 days ago", "3 months ago": how long since a session was used. */
export function timeAgoLabel(
  timestamp: string,
  now: Date = new Date(),
): string {
  const ageMilliseconds = now.getTime() - new Date(timestamp).getTime();
  if (ageMilliseconds < NOW_WINDOW_MILLISECONDS) {
    return "now";
  }
  const ageDays = Math.floor(ageMilliseconds / MILLISECONDS_PER_DAY);
  if (ageDays < 1) {
    return "today";
  }
  if (ageDays < 31) {
    return `${ageDays} ${ageDays === 1 ? "day" : "days"} ago`;
  }
  const ageMonths = Math.floor(ageDays / 30.44);
  if (ageMonths < 12) {
    return `${ageMonths} ${ageMonths === 1 ? "month" : "months"} ago`;
  }
  const ageYears = Math.floor(ageMonths / 12);
  return `${ageYears} ${ageYears === 1 ? "year" : "years"} ago`;
}
