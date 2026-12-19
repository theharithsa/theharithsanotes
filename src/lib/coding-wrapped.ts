import snapshot from "../data/coding-wrapped-2026.json" with { type: "json" };

export const wrappedPath = "/wrapped/2026";
export const wrappedAudio = "/audio/coding-wrapped-2026.mp3";
export const wrappedStories = snapshot.stories;
export const wrappedRepositories = snapshot.repositories;
export const wrappedHistory = snapshot.history;
export const wrappedWindowsCodex = snapshot.windowsCodex;
export const wrappedDesktopPeriod =
  "December 17 through 19, 2026, ending at 9:38 a.m. IST on the 19th";

export function wrappedStoryScope(number: number, scope: string): string {
  return number >= 11 && number <= 18 ? "Mac mini, " + scope : scope;
}
export const wrappedGitHub = snapshot.github;
export const wrappedPeriod = "January 1–December 19, 2026";
export const formatCount = new Intl.NumberFormat("en-US").format;

export function storyId(number: number): string {
  return "story-" + String(number).padStart(2, "0");
}

export function storyPoster(number: number): string {
  return "/images/wrapped/2026/" + storyId(number) + ".png";
}

const dateLabel = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
}).format;
const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const weekdays = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
const counts: Readonly<Record<string, number>> = snapshot.daily;
const oneDay = 24 * 60 * 60 * 1000;
const start = Date.parse(snapshot.period[0]);
const end = Date.parse(snapshot.period[1]);
const monthTotals = months.map((label) => ({ label, count: 0 }));
const weekdayTotals = weekdays.map((label) => ({ label, count: 0 }));

let run = { start: "", end: "", length: 0, count: 0 };
let longest = { ...run };
let total = 0;
const days = Array.from({ length: 1 + (end - start) / oneDay }, (_, index) => {
  const date = new Date(start + index * oneDay);
  const iso = date.toISOString().slice(0, 10);
  const month = date.getUTCMonth();
  const weekday = (date.getUTCDay() + 6) % 7;
  const count = counts[iso] ?? 0;
  const label = dateLabel(date);
  monthTotals[month].count += count;
  weekdayTotals[weekday].count += count;
  total += count;
  if (count === 0) {
    run = { start: "", end: "", length: 0, count: 0 };
  } else {
    run.start ||= iso;
    run.end = iso;
    run.length += 1;
    run.count += count;
    if (run.length > longest.length) longest = { ...run };
  }
  return { iso, label, month, weekday, count };
});

const peakDays = [...days].sort((a, b) => b.count - a.count);
const topDays = peakDays.filter((day) => day.count >= peakDays[4].count);
const categoryNames = {
  commits: "Commits",
  issues: "Issues opened",
  pullRequests: "Pull requests opened",
  reviews: "PR reviews",
  created: "Repositories created",
} as const;
const categories = Object.entries(categoryNames).map(([key, label]) => ({
  label,
  count: wrappedRepositories.reduce(
    (sum, repo) => sum + repo[key as keyof typeof categoryNames],
    0,
  ),
}));

export const wrappedStats = {
  days,
  total,
  activeDays: days.filter((day) => day.count > 0).length,
  longest,
  topDays,
  months: monthTotals,
  weekdays: weekdayTotals,
  weekdaysTotal: weekdayTotals
    .slice(0, 5)
    .reduce((sum, day) => sum + day.count, 0),
  weekendsTotal: weekdayTotals
    .slice(5)
    .reduce((sum, day) => sum + day.count, 0),
  categories: [
    ...categories,
    { label: "Restricted contributions", count: snapshot.restricted },
  ],
};
