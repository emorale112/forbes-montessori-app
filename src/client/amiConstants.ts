export const AMI_CHOICE_CODES = [
  { code: "ic", label: "Independent Choice", short: "Indep. Choice" },
  { code: "gc", label: "Guided Choice", short: "Guided" },
  { code: "dc", label: "Directed Choice", short: "Directed" },
  { code: "ci", label: "Child Influence", short: "Child Infl." },
] as const;

export const AMI_TYPE_CODES = [
  { code: "iw", label: "Working Independently", short: "Solo" },
  { code: "pair", label: "With another child", short: "Pair" },
  { code: "sg", label: "Small Group", short: "Small Group" },
] as const;

export const AMI_WORK_CODES = [
  { code: "DC", label: "Deep Concentration", rank: 6, badge: "bg-emerald-100 text-emerald-800 border-emerald-200", dot: "#16A34A" },
  { code: "WC", label: "Working Concentrated", rank: 5, badge: "bg-teal-100 text-teal-800 border-teal-200", dot: "#0D9488" },
  { code: "wd", label: "Working Distracted", rank: 4, badge: "bg-amber-100 text-amber-900 border-amber-200", dot: "#D97706" },
  { code: "sd", label: "Slight Disorder", rank: 3, badge: "bg-orange-100 text-orange-900 border-orange-200", dot: "#EA580C" },
  { code: "d", label: "Disorder", rank: 2, badge: "bg-red-100 text-red-800 border-red-200", dot: "#DC2626" },
  { code: "u", label: "Uncontrollable", rank: 1, badge: "bg-rose-200 text-rose-950 border-rose-300", dot: "#9F1239" },
] as const;

export const AMI_COMPLETION_CODES = [
  { code: "i", label: "Independently completes work", short: "Indep. Done" },
  { code: "g", label: "Puts away with help", short: "Help w/ Put-Away" },
] as const;

export const AMI_PRESENTATION_CODES = [
  { code: "1", label: "First Presentation", short: "1st Pres." },
  { code: "rp", label: "Re-presentation", short: "Re-pres." },
  { code: "poi", label: "Point of Interest", short: "POI" },
] as const;

export const AMI_AREA_CODES = [
  { code: "EPL", label: "Exercises of Practical Life", short: "Practical Life" },
  { code: "SE", label: "Sensorial", short: "Sensorial" },
  { code: "LA", label: "Language", short: "Language" },
  { code: "MA", label: "Mathematics", short: "Math" },
  { code: "CE", label: "Cultural / Art / Music / Science", short: "Culture & Art" },
] as const;

export const AMI_RUBRIC_STATUSES = [
  { value: "NOT_YET", label: "Not Yet", cls: "bg-stone-100 text-stone-700 border-stone-200" },
  { value: "DEVELOPING", label: "Developing", cls: "bg-amber-100 text-amber-900 border-amber-200" },
  { value: "ABLE", label: "Able", cls: "bg-emerald-100 text-emerald-800 border-emerald-200" },
] as const;

export const WORK_CURVE_INTERVALS = [
  "08:30",
  "08:45",
  "09:00",
  "09:15",
  "09:30",
  "09:45",
  "10:00",
  "10:15",
  "10:30",
  "10:45",
  "11:00",
  "11:15",
  "11:30",
  "11:45",
] as const;

export const ROUTINE_PHASES = [
  "Arrival",
  "Work Cycle",
  "Transitions",
  "Lunch",
  "Rest / Nap",
  "Dismissal",
] as const;
