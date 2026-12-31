import { CalendarDays, Home, Sparkles, Star } from "lucide-react";
import type { NewsletterBlocks, NewsletterTemplateKey } from "../types.ts";

export interface NewsletterTemplateDef {
  key: NewsletterTemplateKey;
  label: string;
  description: string;
  headerClass: string;
  accentClass: string;
  tagLabel: string;
  starterTitle: string;
  starterBlocks: NewsletterBlocks;
}

export const NEWSLETTER_TEMPLATES: NewsletterTemplateDef[] = [
  {
    key: "forbes_classic",
    label: "Forbes Classic Monthly",
    description: "Signature purple & gold layout with welcome, highlights, dates & home tip.",
    headerClass: "bg-[#5D1694] text-white border-b-4 border-b-[#EDD015]",
    accentClass: "bg-[#FDF7CC] border-[#E0C304]/50 text-[#481278]",
    tagLabel: "Monthly Community Newsletter",
    starterTitle: "Monthly Classroom Reflections",
    starterBlocks: {
      welcome:
        "Dear Forbes Academy Families,\n\nWe are so grateful for the curiosity, kindness, and joyful concentration your children bring to our prepared environment each morning.",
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
      footer: "With warmth,\nYour Forbes Academy Montessori Team",
    },
  },
  {
    key: "montessori_spotlight",
    label: "Work-Cycle Spotlight",
    description: "Calm lavender & deep plum edition highlighting curriculum growth & home extensions.",
    headerClass: "bg-[#481278] text-white border-b-4 border-b-[#B992D8]",
    accentClass: "bg-[#F8F4FC] border-[#5D1694]/25 text-[#481278]",
    tagLabel: "Montessori Curriculum Spotlight",
    starterTitle: "Inside the Classroom Work Cycle",
    starterBlocks: {
      welcome:
        "Welcome inside our prepared environment! Here is a closer look at the materials and lessons capturing the children's interest this month.",
      highlights: [
        "Practical Life: building independence, focus, and peaceful order",
        "Language & Math: joyful concrete exploration following each child's readiness",
      ],
      dates: [{ date: "TBD", label: "Parent Coffee & Curriculum Chat" }],
      homeTip:
        "Ask open-ended questions like 'What work felt most exciting today?' rather than quizzing on specific skills.",
      footer: "Put heart, soul, and passion into everything you do.\nForbes Academy Montessori",
    },
  },
  {
    key: "celebration_gold",
    label: "Celebration & Events",
    description: "Warm gold-forward template ideal for conferences, seasonal events & reminders.",
    headerClass: "bg-[#EDD015] text-[#26133B] border-b-4 border-b-[#5D1694]",
    accentClass: "bg-amber-50 border-amber-200 text-amber-950",
    tagLabel: "Community Event & Celebration",
    starterTitle: "Upcoming Celebrations & Reminders",
    starterBlocks: {
      welcome:
        "We have wonderful moments ahead for our Forbes Academy community! Please save the dates below and reach out anytime in Messages with questions.",
      highlights: [
        "Check Community & Signups to reserve volunteer or conference time slots",
        "Label weather-appropriate extra clothes for outdoor garden exploration",
      ],
      dates: [
        { date: "TBD", label: "School-Wide Celebration" },
        { date: "TBD", label: "Sign-Up Deadline" },
      ],
      homeTip:
        "Share a favorite family photo or tradition with your child's guide to help celebrate our diverse school community.",
      footer: "See you soon!\nForbes Academy Montessori",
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
}: NewsletterCardProps) {
  const tpl =
    NEWSLETTER_TEMPLATES.find((t) => t.key === templateKey) ?? NEWSLETTER_TEMPLATES[0];

  const hasBlocks =
    Boolean(blocks) &&
    (Boolean(blocks?.welcome?.trim()) ||
      (blocks?.highlights?.filter((h) => h.trim()).length ?? 0) > 0 ||
      (blocks?.dates?.filter((d) => d.date.trim() || d.label.trim()).length ?? 0) > 0 ||
      Boolean(blocks?.homeTip?.trim()) ||
      Boolean(blocks?.footer?.trim()));

  return (
    <article className="rounded-2xl bg-white border border-stone-200 overflow-hidden shadow-xs">
      {/* Optional Uploaded Header Graphic / Classroom Banner */}
      {bannerUrl && (
        <div className="w-full h-44 sm:h-52 bg-stone-100 overflow-hidden">
          <img
            src={bannerUrl}
            alt={title}
            className="w-full h-full object-cover"
          />
        </div>
      )}

      {/* Branded Template Header */}
      <div className={`px-5 py-4 flex flex-wrap items-start justify-between gap-2 ${tpl.headerClass}`}>
        <div className="space-y-1">
          <p className="text-[10px] font-bold uppercase tracking-widest opacity-90 flex items-center gap-1.5">
            <Sparkles className="h-3 w-3" />
            Forbes Academy · {tpl.tagLabel}
          </p>
          <h3 className="text-lg sm:text-xl font-semibold leading-tight">{title || "Untitled Newsletter"}</h3>
          <p className="text-xs opacity-90">
            {monthLabel} · {classroomName}
          </p>
        </div>
        {statusBadge}
      </div>

      {/* Structured Content OR Fallback Plain Body */}
      <div className="p-5 space-y-4">
        {hasBlocks && blocks ? (
          <>
            {blocks.welcome?.trim() && (
              <p className="text-sm text-sage-900/90 whitespace-pre-wrap leading-relaxed">
                {blocks.welcome}
              </p>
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
                        className="flex items-start gap-2 text-sm text-sage-900/85 leading-relaxed"
                      >
                        <span className="mt-1.5 h-2 w-2 rounded-full bg-[#EDD015] shrink-0" />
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
                        <span className="rounded-lg bg-[#5D1694] text-white px-2 py-1 font-semibold shrink-0">
                          {d.date || "Soon"}
                        </span>
                        <span className="font-medium text-sage-900">{d.label}</span>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {blocks.homeTip?.trim() && (
              <div className={`rounded-xl border p-3.5 space-y-1 ${tpl.accentClass}`}>
                <p className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <Home className="h-3.5 w-3.5" />
                  Montessori at Home
                </p>
                <p className="text-xs leading-relaxed whitespace-pre-wrap">{blocks.homeTip}</p>
              </div>
            )}

            {blocks.footer?.trim() && (
              <p className="pt-2 border-t border-stone-100 text-xs italic text-sage-700 whitespace-pre-wrap">
                {blocks.footer}
              </p>
            )}
          </>
        ) : (
          <p className="text-sm text-sage-900/85 whitespace-pre-wrap leading-relaxed">{body}</p>
        )}
      </div>
    </article>
  );
}
