import { createElement, useCallback, useState } from "react";

const STORAGE_KEY = "forbes_seen_features";

function readSeenSet(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((v): v is string => typeof v === "string")) : new Set();
  } catch {
    return new Set();
  }
}

export function useNewFeatureBadge(featureKey: string): [boolean, () => void] {
  const [isNew, setIsNew] = useState<boolean>(() => !readSeenSet().has(featureKey));

  const markSeen = useCallback(() => {
    setIsNew(false);
    if (typeof window === "undefined") return;
    try {
      const seen = readSeenSet();
      seen.add(featureKey);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(seen)));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }, [featureKey]);

  return [isNew, markSeen];
}

export function NewBadge() {
  return createElement(
    "span",
    {
      className:
        "ml-1 inline-flex items-center rounded-full bg-[#EDD015] text-[#26133B] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider leading-none shrink-0",
    },
    "New"
  );
}
