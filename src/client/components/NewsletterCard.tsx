import {
  CalendarDays,
  Home,
  Megaphone,
  Printer,
  Quote,
  Sparkles,
  Star,
} from "lucide-react";
import type { NewsletterBlocks, NewsletterTemplateKey } from "../types.ts";

export interface NewsletterTemplateDef {
  key: NewsletterTemplateKey;
  label: string;
  description: string;
  swatchPrimary: string;
  swatchAccent: string;
  headerClass: string;
  accentClass: string;
  quoteBorderClass: string;
  calloutClass: string;
  dateBadgeClass: string;
  bulletClass: string;
  tagLabel: string;
  starterTitle: string;
  starterBlocks: NewsletterBlocks;
}

export const NEWSLETTER_TEMPLATES: NewsletterTemplateDef[] = [
  {
    key: "forbes_classic",
    label: "Forbes Classic Monthly",
    description: "Signature royal purple & gold layout with full sections.",
    swatchPrimary: "#5D1694",
    swatchAccent: "#EDD015",
    headerClass: "bg-[#5D1694] text-white border-b-4 border-b-[#EDD015]",
    accentClass: "bg-[#FDF7CC] border-[#E0C304]/50 text-[#481278]",
    quoteBorderClass: "border-l-[#EDD015] bg-[#F8F4FC] text-[#26133B]",
    calloutClass: "bg-[#5D1694]/8 border-[#5D1694]/25 text-[#26133B]",
    dateBadgeClass: "bg-[#5D1694] text-white",
    bulletClass: "bg-[#EDD015]",
    tagLabel: "Monthly Community Newsletter",
    starterTitle: "Monthly Classroom Reflections",
    starterBlocks: {
      subtitle: "Growing curiosity, independence, and joyful community",
      welcome:
        "Dear Forbes Academy Families,\n\nWe are so grateful for the curiosity, kindness, and joyful concentration your children bring to our prepared environment each morning.",
      quote: "The child is both a hope and a promise for mankind.",
      quoteAuthor: "Maria Montessori",
      highlights: [
        "Exploring hands-on Practical Life care of self and community routines",
        "Deepening concentration during our uninterrupted morning work cycle",
      ],
      dates: [
        { date: "TBD", label: "Classroom Observation Window" },
        { date: "TBD", label: "Family Community Gathering" },
      ],
      homeTip:
        "Invite your child to choose one simple home care task (like watering a plant or folding washcloths) and celebrate their growing independence.",
      calloutTitle: "Friendly Reminder",
      calloutBody: "Please check your child's cubby for weather-appropriate extra clothing.",
      footer: "With warmth,\nYour Forbes Academy Montessori Team",
    },
  },
  {
    key: "montessori_spotlight",
    label: "Work-Cycle Spotlight",
    description: "Deep plum & lavender edition focused on curriculum growth.",
    swatchPrimary: "#481278",
    swatchAccent: "#B992D8",
    headerClass: "bg-[#481278] text-white border-b-4 border-b-[#B992D8]",
    accentClass: "bg-[#F8F4FC] border-[#5D1694]/25 text-[#481278]",
    quoteBorderClass: "border-l-[#5D1694] bg-[#F8F4FC] text-[#26133B]",
    calloutClass: "bg-[#FDF7CC]/70 border-[#E0C304]/50 text-[#481278]",
    dateBadgeClass: "bg-[#481278] text-white",
    bulletClass: "bg-[#7E34B3]",
    tagLabel: "Montessori Curriculum Spotlight",
    starterTitle: "Inside the Classroom Work Cycle",
    starterBlocks: {
      subtitle: "A closer look at the materials inspiring our learners",
      welcome:
        "Welcome inside our prepared environment! Here is a closer look at the lessons and hands-on discoveries capturing the children's interest this month.",
      quote: "The hands are the instruments of man's intelligence.",
      quoteAuthor: "Maria Montessori",
      highlights: [
        "Practical Life: building independence, focus, and peaceful order",
        "Language & Math: joyful concrete exploration following each child's readiness",
      ],
      dates: [{ date: "TBD", label: "Parent Coffee & Curriculum Chat" }],
      homeTip:
        "Ask open-ended questions like 'What work felt most exciting today?' rather than quizzing on specific skills.",
      calloutTitle: "Classroom Note",
      calloutBody: "Browse your Parent Portal Montessori Journey tab anytime for lesson summaries.",
      footer: "Put heart, soul, and passion into everything you do.\nForbes Academy Montessori",
    },
  },
  {
    key: "celebration_gold",
    label: "Celebration & Events",
    description: "Festive gold header ideal for conferences & school events.",
    swatchPrimary: "#EDD015",
    swatchAccent: "#5D1694",
    headerClass: "bg-[#EDD015] text-[#26133B] border-b-4 border-b-[#5D1694]",
    accentClass: "bg-amber-50 border-amber-200 text-amber-950",
    quoteBorderClass: "border-l-[#5D1694] bg-amber-50/70 text-[#26133B]",
    calloutClass: "bg-[#5D1694] text-white border-[#481278]",
    dateBadgeClass: "bg-[#26133B] text-[#EDD015]",
    bulletClass: "bg-[#5D1694]",
    tagLabel: "Community Event & Celebration",
    starterTitle: "Upcoming Celebrations & Reminders",
    starterBlocks: {
      subtitle: "Save the dates & join our Forbes Academy community",
      welcome:
        "We have wonderful moments ahead for our Forbes Academy community! Please save the dates below and reach out anytime in Messages with questions.",
      highlights: [
        "Check Parent Signups to reserve volunteer or conference time slots",
        "Bring reusable water bottles labeled with your child's name",
      ],
      dates: [
        { date: "TBD", label: "School-Wide Celebration" },
        { date: "TBD", label: "RSVP / Sign-Up Deadline" },
      ],
      homeTip:
        "Share a favorite family photo or tradition with your child's guide to help celebrate our diverse school community.",
      calloutTitle: "Action Needed",
      calloutBody: "Reserve your family time slot inside Parent Portal → Community & Signups.",
      footer: "See you soon!\nForbes Academy Montessori",
    },
  },
  {
    key: "nature_garden",
    label: "Nature & Outdoor",
    description: "Calm botanical sage & emerald theme for garden & science notes.",
    swatchPrimary: "#1E5643",
    swatchAccent: "#B7DFC8",
    headerClass: "bg-[#1E5643] text-white border-b-4 border-b-[#B7DFC8]",
    accentClass: "bg-emerald-50 border-emerald-200 text-emerald-950",
    quoteBorderClass: "border-l-emerald-600 bg-emerald-50/60 text-emerald-950",
    calloutClass: "bg-stone-100 border-stone-300 text-stone-900",
    dateBadgeClass: "bg-[#1E5643] text-white",
    bulletClass: "bg-emerald-600",
    tagLabel: "Garden & Outdoor Classroom",
    starterTitle: "Seasonal Discoveries Outdoors",
    starterBlocks: {
      subtitle: "Botany, stewardship, and fresh-air wonder in Texas",
      welcome:
        "Our outdoor classroom has been buzzing with curiosity as the children observe seasonal shifts, care for plants, and practice stewardship.",
      quote: "Let the children be free; encourage them; let them run outside when it is raining.",
      quoteAuthor: "Maria Montessori",
      highlights: [
        "Watering, weeding, and observing native Texas pollinator plants",
        "Recording leaf shapes and weather patterns in nature journals",
      ],
      dates: [{ date: "TBD", label: "Saturday Garden Workday" }],
      homeTip:
        "Take a slow 10-minute listening walk together—pause to count how many different bird or wind sounds you hear.",
      calloutTitle: "Outdoor Gear Check",
      calloutBody: "Closed-toe shoes and a labeled sun hat help keep outdoor work joyful.",
      footer: "Warmly from the courtyard,\nForbes Academy Guides",
    },
  },
  {
    key: "toddler_cozy",
    label: "Toddler Cozy Notes",
    description: "Soft lavender-rose aesthetic crafted for Infant & Toddler families.",
    swatchPrimary: "#8B5A8E",
    swatchAccent: "#F7D9E3",
    headerClass: "bg-gradient-to-r from-[#7B3FA0] to-[#9E5A88] text-white border-b-4 border-b-[#FDF7CC]",
    accentClass: "bg-rose-50/70 border-rose-200 text-[#481278]",
    quoteBorderClass: "border-l-[#9E5A88] bg-[#F8F4FC] text-[#26133B]",
    calloutClass: "bg-[#FDF7CC] border-[#E0C304]/40 text-[#481278]",
    dateBadgeClass: "bg-[#7B3FA0] text-white",
    bulletClass: "bg-[#9E5A88]",
    tagLabel: "Infant & Toddler Community",
    starterTitle: "Sweet Moments in Our Toddler Room",
    starterBlocks: {
      subtitle: "Little hands, growing voices, and peaceful routines",
      welcome:
        "Hello Toddler Families! This month has been filled with first words, proud pouring practice, cozy reading nooks, and sweet friendships.",
      quote: "Help me to do it myself.",
      quoteAuthor: "Montessori Guiding Principle",
      highlights: [
        "Practicing self-feeding, two-hand pouring, and gentle hand washing",
        "Singing daily movement songs and exploring real-object vocabulary baskets",
      ],
      dates: [{ date: "TBD", label: "Family Muffins & Morning Song" }],
      homeTip:
        "Offer two simple choices during transitions (e.g., 'red cup or blue cup?') to honor growing independence calmly.",
      calloutTitle: "Daily Supplies Reminder",
      calloutBody: "Watch your Daily Feed for gentle diaper, wipe, or spare-clothing notes.",
      footer: "With love and care,\nYour Toddler Guide Team",
    },
  },
  {
    key: "editorial_letter",
    label: "Head of School Letter",
    description: "Crisp magazine-style letter with white masthead & gold rule.",
    swatchPrimary: "#FFFFFF",
    swatchAccent: "#5D1694",
    headerClass: "bg-white text-[#26133B] border-b-4 border-b-[#EDD015] border-t-4 border-t-[#5D1694]",
    accentClass: "bg-stone-50 border-stone-200 text-[#26133B]",
    quoteBorderClass: "border-l-[#5D1694] bg-[#F8F4FC] text-[#26133B]",
    calloutClass: "bg-[#F8F4FC] border-[#5D1694]/25 text-[#481278]",
    dateBadgeClass: "bg-[#5D1694] text-white",
    bulletClass: "bg-[#5D1694]",
    tagLabel: "From the Head of School",
    starterTitle: "A Note from Forbes Academy Leadership",
    starterBlocks: {
      subtitle: "Reflecting on our mission, community, and the season ahead",
      welcome:
        "Dear Forbes Academy Community,\n\nThank you for entrusting us with your child's early years. Every calm moment in our classrooms grows from our shared partnership.",
      quote: "Education is a natural process carried out by the child.",
      quoteAuthor: "Maria Montessori",
      highlights: [
        "Celebrating authentic Montessori fidelity across every classroom",
        "Strengthening family partnership through our private portal",
      ],
      dates: [{ date: "TBD", label: "School-Wide Community Town Hall" }],
      homeTip:
        "Take a quiet five-minute evening check-in to celebrate one act of kindness your child noticed today.",
      calloutTitle: "Open Door",
      calloutBody: "Reply anytime in Portal Messages or stop by the office—we are always glad to connect.",
      footer: "With gratitude,\nForbes Academy Montessori Leadership",
    },
  },
];

interface NewsletterCardProps {
  title: string;
  monthLabel: string;
  classroomName: string;
  body: string;
  templateKey?: NewsletterTemplateKey;
  bannerUrl?: string | null;
  blocks?: NewsletterBlocks | null;
  statusBadge?: React.ReactNode;
  allowPrint?: boolean;
}

export function NewsletterCard({
  title,
  monthLabel,
  classroomName,
  body,
  templateKey = "forbes_classic",
  bannerUrl,
  blocks,
  statusBadge,
  allowPrint = false,
}: NewsletterCardProps) {
  const tpl =
    NEWSLETTER_TEMPLATES.find((t) => t.key === templateKey) ?? NEWSLETTER_TEMPLATES[0];

  const galleryUrls = blocks?.galleryUrls ?? [];
  const hasBlocks =
    Boolean(blocks) &&
    (Boolean(blocks?.subtitle?.trim()) ||
      Boolean(blocks?.welcome?.trim()) ||
      Boolean(blocks?.quote?.trim()) ||
      (blocks?.highlights?.filter((h) => h.trim()).length ?? 0) > 0 ||
      (blocks?.dates?.filter((d) => d.date.trim() || d.label.trim()).length ?? 0) > 0 ||
      galleryUrls.length > 0 ||
      Boolean(blocks?.homeTip?.trim()) ||
      Boolean(blocks?.calloutBody?.trim()) ||
      Boolean(blocks?.footer?.trim()));

  return (
    <article className="rounded-2xl bg-white border border-stone-200 overflow-hidden shadow-xs">
      {/* Optional Uploaded Header Graphic / Classroom Banner */}
      {bannerUrl && (
        <div className="w-full h-48 sm:h-56 bg-stone-100 overflow-hidden">
          <img src={bannerUrl} alt={title} className="w-full h-full object-cover" />
        </div>
      )}

      {/* Branded Template Header */}
      <div className={`px-6 py-5 flex flex-wrap items-start justify-between gap-3 ${tpl.headerClass}`}>
        <div className="space-y-1">
          <p className="text-[10px] font-bold uppercase tracking-widest opacity-85 flex items-center gap-1.5">
            <Sparkles className="h-3 w-3" />
            Forbes Academy · {tpl.tagLabel}
          </p>
          <h3 className="text-xl sm:text-2xl font-semibold leading-tight tracking-tight">
            {title || "Untitled Newsletter"}
          </h3>
          {blocks?.subtitle?.trim() && (
            <p className="text-xs sm:text-sm opacity-90 italic">{blocks.subtitle}</p>
          )}
          <p className="text-[11px] font-medium opacity-80 pt-0.5">
            {monthLabel} · {classroomName}
          </p>
        </div>
        {statusBadge}
      </div>

      {/* Structured Content OR Fallback Plain Body */}
      <div className="p-5 sm:p-6 space-y-5">
        {hasBlocks && blocks ? (
          <>
            {blocks.welcome?.trim() && (
              <p className="text-sm text-sage-900/90 whitespace-pre-wrap leading-relaxed">
                {blocks.welcome}
              </p>
            )}

            {blocks.quote?.trim() && (
              <blockquote
                className={`rounded-r-xl border-l-4 px-4 py-3.5 space-y-1 ${tpl.quoteBorderClass}`}
              >
                <Quote className="h-4 w-4 opacity-50" />
                <p className="text-sm sm:text-base font-serif italic leading-relaxed">
                  &ldquo;{blocks.quote}&rdquo;
                </p>
                {blocks.quoteAuthor?.trim() && (
                  <p className="text-xs font-semibold opacity-75">
                    — {blocks.quoteAuthor}
                  </p>
                )}
              </blockquote>
            )}

            {galleryUrls.length > 0 && (
              <div
                className={`grid gap-2.5 ${
                  galleryUrls.length === 1
                    ? "grid-cols-1"
                    : "grid-cols-2"
                }`}
              >
                {galleryUrls.map((url, idx) => (
                  <img
                    key={`${url}-${idx}`}
                    src={url}
                    alt={`Classroom moment ${idx + 1}`}
                    className={`w-full rounded-xl object-cover border border-stone-200 ${
                      galleryUrls.length === 1 ? "h-56 sm:h-64" : "h-36 sm:h-44"
                    }`}
                  />
                ))}
              </div>
            )}

            {(blocks.highlights ?? []).filter((h) => h.trim()).length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#481278] flex items-center gap-1.5">
                  <Star className="h-3.5 w-3.5 text-[#5D1694]" />
                  Classroom Highlights
                </h4>
                <ul className="space-y-1.5">
                  {(blocks.highlights ?? [])
                    .filter((h) => h.trim())
                    .map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 text-sm text-sage-900/85 leading-relaxed"
                      >
                        <span className={`mt-2 h-2 w-2 rounded-full shrink-0 ${tpl.bulletClass}`} />
                        <span>{item}</span>
                      </li>
                    ))}
                </ul>
              </div>
            )}

            {(blocks.dates ?? []).filter((d) => d.date.trim() || d.label.trim()).length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#481278] flex items-center gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5 text-[#5D1694]" />
                  Upcoming Dates
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(blocks.dates ?? [])
                    .filter((d) => d.date.trim() || d.label.trim())
                    .map((d, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 flex items-center gap-2.5 text-xs"
                      >
                        <span className={`rounded-lg px-2 py-1 font-semibold shrink-0 ${tpl.dateBadgeClass}`}>
                          {d.date || "Soon"}
                        </span>
                        <span className="font-medium text-sage-900">{d.label}</span>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {blocks.homeTip?.trim() && (
              <div className={`rounded-xl border p-4 space-y-1 ${tpl.accentClass}`}>
                <p className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <Home className="h-3.5 w-3.5" />
                  Montessori at Home
                </p>
                <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap">
                  {blocks.homeTip}
                </p>
              </div>
            )}

            {blocks.calloutBody?.trim() && (
              <div className={`rounded-xl border p-4 space-y-1 ${tpl.calloutClass}`}>
                <p className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <Megaphone className="h-3.5 w-3.5" />
                  {blocks.calloutTitle?.trim() || "Reminder"}
                </p>
                <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap">
                  {blocks.calloutBody}
                </p>
              </div>
            )}

            <div className="pt-3 border-t border-stone-100 flex flex-wrap items-end justify-between gap-2">
              {blocks.footer?.trim() ? (
                <p className="text-xs italic text-sage-700 whitespace-pre-wrap">{blocks.footer}</p>
              ) : (
                <span />
              )}
              {allowPrint && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="no-print inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-semibold text-sage-800 hover:bg-stone-100 cursor-pointer"
                >
                  <Printer className="h-3 w-3" />
                  Print / PDF
                </button>
              )}
            </div>
          </>
        ) : (
          <p className="text-sm text-sage-900/85 whitespace-pre-wrap leading-relaxed">{body}</p>
        )}
      </div>
    </article>
  );
}
