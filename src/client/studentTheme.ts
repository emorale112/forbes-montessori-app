/**
 * Student Profile Accent Themes & Montessori Birthday Helpers
 *
 * Powers personalized student profile cards, private portrait rings,
 * and "Walk Around the Sun" birthday celebrations across the portal.
 */

export type ProfileThemeKey =
  | "lavender"
  | "gold"
  | "sage"
  | "terracotta"
  | "sky"
  | "berry";

export interface ProfileTheme {
  key: ProfileThemeKey;
  label: string;
  swatchHex: string;
  ringClass: string;
  avatarBgClass: string;
  avatarTextClass: string;
  headerBorderClass: string;
  accentBgClass: string;
}

export const PROFILE_THEMES: Record<ProfileThemeKey, ProfileTheme> = {
  lavender: {
    key: "lavender",
    label: "Lavender",
    swatchHex: "#7E57C2",
    ringClass: "ring-2 ring-[#7E57C2]/50",
    avatarBgClass: "bg-[#F3EDFB]",
    avatarTextClass: "text-[#481278]",
    headerBorderClass: "border-t-4 border-t-[#7E57C2]",
    accentBgClass: "bg-[#F8F4FC]",
  },
  gold: {
    key: "gold",
    label: "Sunflower",
    swatchHex: "#EDD015",
    ringClass: "ring-2 ring-[#EDD015]",
    avatarBgClass: "bg-[#FDF7CC]",
    avatarTextClass: "text-[#5C4A00]",
    headerBorderClass: "border-t-4 border-t-[#EDD015]",
    accentBgClass: "bg-[#FEFCE8]",
  },
  sage: {
    key: "sage",
    label: "Sage",
    swatchHex: "#6B8F71",
    ringClass: "ring-2 ring-[#6B8F71]/60",
    avatarBgClass: "bg-[#EEF4EF]",
    avatarTextClass: "text-[#2F4F35]",
    headerBorderClass: "border-t-4 border-t-[#6B8F71]",
    accentBgClass: "bg-[#F3F8F4]",
  },
  terracotta: {
    key: "terracotta",
    label: "Clay",
    swatchHex: "#C97A57",
    ringClass: "ring-2 ring-[#C97A57]/60",
    avatarBgClass: "bg-[#FBF0EA]",
    avatarTextClass: "text-[#7A3B1E]",
    headerBorderClass: "border-t-4 border-t-[#C97A57]",
    accentBgClass: "bg-[#FDF5F0]",
  },
  sky: {
    key: "sky",
    label: "Sky",
    swatchHex: "#4F93C9",
    ringClass: "ring-2 ring-[#4F93C9]/60",
    avatarBgClass: "bg-[#EBF4FC]",
    avatarTextClass: "text-[#1E4F78]",
    headerBorderClass: "border-t-4 border-t-[#4F93C9]",
    accentBgClass: "bg-[#F1F7FD]",
  },
  berry: {
    key: "berry",
    label: "Berry",
    swatchHex: "#B85284",
    ringClass: "ring-2 ring-[#B85284]/60",
    avatarBgClass: "bg-[#FBEEF4]",
    avatarTextClass: "text-[#6E2348]",
    headerBorderClass: "border-t-4 border-t-[#B85284]",
    accentBgClass: "bg-[#FDF3F8]",
  },
};

export const PROFILE_THEME_LIST: ProfileTheme[] = Object.values(PROFILE_THEMES);

export function getProfileTheme(raw?: string | null): ProfileTheme {
  if (raw && raw in PROFILE_THEMES) {
    return PROFILE_THEMES[raw as ProfileThemeKey];
  }
  return PROFILE_THEMES.lavender;
}

export function ordinalAge(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

export interface StudentBirthdayInfo {
  isToday: boolean;
  daysUntil: number;
  turningAge: number;
  label: string;
}

/**
 * Returns birthday info when a student's birthday is today or within the next 7 days
 * (using the device's local calendar date and handling Dec -> Jan year wraparound).
 */
export function getStudentBirthdayInfo(dob?: string | null): StudentBirthdayInfo | null {
  if (!dob) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dob.trim());
  if (!match) return null;
  const birthYear = Number(match[1]);
  const birthMonth = Number(match[2]) - 1;
  const birthDay = Number(match[3]);
  if (Number.isNaN(birthYear) || Number.isNaN(birthMonth) || Number.isNaN(birthDay)) return null;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let nextBday = new Date(today.getFullYear(), birthMonth, birthDay);
  if (nextBday.getTime() < today.getTime()) {
    nextBday = new Date(today.getFullYear() + 1, birthMonth, birthDay);
  }
  const diffDays = Math.round((nextBday.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0 || diffDays > 7) return null;

  const turningAge = Math.max(1, nextBday.getFullYear() - birthYear);
  const label =
    diffDays === 0
      ? "Today!"
      : diffDays === 1
      ? "Tomorrow"
      : `In ${diffDays} days`;

  return {
    isToday: diffDays === 0,
    daysUntil: diffDays,
    turningAge,
    label,
  };
}
