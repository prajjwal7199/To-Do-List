import type { StreakData } from "../types";

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getPreviousDateKey(dateKey: string): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  return getLocalDateKey(new Date(year, month - 1, day - 1));
}

export function getStreakStatus(
  streaks: StreakData | undefined,
  date: Date = new Date(),
): { count: number; isExtendedToday: boolean } {
  if (!streaks?.lastCompletionDate) {
    return { count: 0, isExtendedToday: false };
  }

  const today = getLocalDateKey(date);
  const yesterday = getPreviousDateKey(today);
  const isExtendedToday = streaks.lastCompletionDate === today;

  if (isExtendedToday || streaks.lastCompletionDate === yesterday) {
    return { count: Math.max(0, streaks.current), isExtendedToday };
  }

  return { count: 0, isExtendedToday: false };
}
