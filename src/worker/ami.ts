import { Hono } from "hono";
import { and, asc, desc, eq, isNull, or } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import {
  amiRubricItems,
  classroomRoutines,
  curriculumItems,
  curriculumReviewFlags,
  guideTodos,
  materialUsageTallies,
  monthlyCurriculumPlans,
  programs,
  studentRubricScores,
  students,
  weeklyPresentationPlans,
  wholeClassActivityLogs,
  workCurveEntries,
  type UserRole,
} from "../db/schema.ts";

export interface AmiAuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  householdId: string | null;
  defaultClassroomId: string | null;
}

type AmiEnv = {
  Bindings: Env;
  Variables: { user: AmiAuthUser };
};

function createId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

const VALID_RUBRIC_STATUSES = ["NOT_YET", "DEVELOPING", "ABLE"] as const;

export const amiRoutes = new Hono<AmiEnv>();

// All AMI observation, telemetry, planning, and routine routes are staff-only
amiRoutes.use("*", async (c, next) => {
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }
  await next();
});

// ---------------------------------------------------------------------------
// OC 4 — 39-Item Individual Summary Rubric
// ---------------------------------------------------------------------------

amiRoutes.get("/rubric/:studentId", async (c) => {
  const studentId = c.req.param("studentId");
  const db = drizzle(c.env.DB);

  const [items, scores] = await Promise.all([
    db.select().from(amiRubricItems).orderBy(asc(amiRubricItems.sortOrder)),
    db
      .select()
      .from(studentRubricScores)
      .where(eq(studentRubricScores.studentId, studentId)),
  ]);

  const scoreMap = new Map(scores.map((s) => [s.itemId, s]));
  return c.json({
    items: items.map((item) => {
      const score = scoreMap.get(item.id);
      return {
        ...item,
        status: (score?.status ?? null) as "NOT_YET" | "DEVELOPING" | "ABLE" | null,
        notes: score?.notes ?? null,
        updatedAt: score?.updatedAt ?? null,
      };
    }),
  });
});

amiRoutes.post("/rubric/:studentId", async (c) => {
  const studentId = c.req.param("studentId");
  const user = c.get("user");
  const body = await c.req.json<{
    itemId?: string;
    status?: string;
    notes?: string | null;
  }>();

  const itemId = body.itemId?.trim();
  const status = (body.status ?? "").toUpperCase();
  if (!itemId) return c.json({ error: "itemId is required" }, 400);
  if (!VALID_RUBRIC_STATUSES.includes(status as (typeof VALID_RUBRIC_STATUSES)[number])) {
    return c.json({ error: "status must be NOT_YET, DEVELOPING, or ABLE" }, 400);
  }

  const db = drizzle(c.env.DB);
  const [stu] = await db
    .select({ id: students.id })
    .from(students)
    .where(eq(students.id, studentId))
    .limit(1);
  if (!stu) return c.json({ error: "Student not found" }, 404);

  const now = new Date().toISOString();
  await db
    .insert(studentRubricScores)
    .values({
      studentId,
      itemId,
      status,
      notes: body.notes?.trim() || null,
      updatedBy: user.id,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [studentRubricScores.studentId, studentRubricScores.itemId],
      set: {
        status,
        notes: body.notes !== undefined ? body.notes?.trim() || null : undefined,
        updatedBy: user.id,
        updatedAt: now,
      },
    });

  return c.json({ ok: true, studentId, itemId, status, updatedAt: now });
});

// ---------------------------------------------------------------------------
// OC 3 — Work Curve Telemetry (15-min intervals)
// ---------------------------------------------------------------------------

amiRoutes.get("/work-curve", async (c) => {
  const studentId = c.req.query("studentId")?.trim();
  const date = c.req.query("date")?.trim();
  const db = drizzle(c.env.DB);

  const rows =
    studentId && date
      ? await db
          .select()
          .from(workCurveEntries)
          .where(and(eq(workCurveEntries.studentId, studentId), eq(workCurveEntries.date, date)))
          .orderBy(asc(workCurveEntries.interval15m))
      : studentId
      ? await db
          .select()
          .from(workCurveEntries)
          .where(eq(workCurveEntries.studentId, studentId))
          .orderBy(desc(workCurveEntries.date), asc(workCurveEntries.interval15m))
      : date
      ? await db
          .select()
          .from(workCurveEntries)
          .where(eq(workCurveEntries.date, date))
          .orderBy(asc(workCurveEntries.interval15m))
      : await db
          .select()
          .from(workCurveEntries)
          .orderBy(desc(workCurveEntries.date), asc(workCurveEntries.interval15m))
          .limit(200);

  return c.json({ entries: rows });
});

amiRoutes.post("/work-curve", async (c) => {
  const user = c.get("user");
  const body = await c.req.json<{
    studentId?: string;
    classroomId?: string | null;
    date?: string;
    interval15m?: string;
    choice?: string | null;
    activityType?: string | null;
    workLevel?: string;
    completion?: string | null;
    presentation?: string | null;
    activityLabel?: string | null;
    notes?: string | null;
  }>();

  const studentId = body.studentId?.trim();
  const date = body.date?.trim() || new Date().toISOString().slice(0, 10);
  const interval15m = body.interval15m?.trim();
  const workLevel = body.workLevel?.trim();

  if (!studentId || !interval15m || !workLevel) {
    return c.json({ error: "studentId, interval15m, and workLevel are required" }, 400);
  }

  const db = drizzle(c.env.DB);
  const id = createId("wc");
  const now = new Date().toISOString();

  await db.insert(workCurveEntries).values({
    id,
    studentId,
    classroomId: body.classroomId || null,
    date,
    interval15m,
    choice: body.choice?.trim() || null,
    activityType: body.activityType?.trim() || null,
    workLevel,
    completion: body.completion?.trim() || null,
    presentation: body.presentation?.trim() || null,
    activityLabel: body.activityLabel?.trim() || null,
    notes: body.notes?.trim() || null,
    recordedBy: user.id,
    createdAt: now,
  });

  const [entry] = await db
    .select()
    .from(workCurveEntries)
    .where(eq(workCurveEntries.id, id))
    .limit(1);
  return c.json({ entry }, 201);
});

amiRoutes.delete("/work-curve/:id", async (c) => {
  const id = c.req.param("id");
  await drizzle(c.env.DB).delete(workCurveEntries).where(eq(workCurveEntries.id, id));
  return c.json({ ok: true });
});

// ---------------------------------------------------------------------------
// OM 1 — Whole-Class Activity Heatmap
// ---------------------------------------------------------------------------

amiRoutes.get("/whole-class", async (c) => {
  const classroomId = c.req.query("classroomId")?.trim();
  const date = c.req.query("date")?.trim();
  const db = drizzle(c.env.DB);

  const rows =
    classroomId && date
      ? await db
          .select()
          .from(wholeClassActivityLogs)
          .where(
            and(
              eq(wholeClassActivityLogs.classroomId, classroomId),
              eq(wholeClassActivityLogs.date, date)
            )
          )
          .orderBy(asc(wholeClassActivityLogs.timeSlot15m))
      : date
      ? await db
          .select()
          .from(wholeClassActivityLogs)
          .where(eq(wholeClassActivityLogs.date, date))
          .orderBy(asc(wholeClassActivityLogs.timeSlot15m))
      : classroomId
      ? await db
          .select()
          .from(wholeClassActivityLogs)
          .where(eq(wholeClassActivityLogs.classroomId, classroomId))
          .orderBy(desc(wholeClassActivityLogs.date), asc(wholeClassActivityLogs.timeSlot15m))
          .limit(200)
      : await db
          .select()
          .from(wholeClassActivityLogs)
          .orderBy(desc(wholeClassActivityLogs.date), asc(wholeClassActivityLogs.timeSlot15m))
          .limit(200);

  return c.json({ logs: rows });
});

amiRoutes.post("/whole-class", async (c) => {
  const user = c.get("user");
  const body = await c.req.json<{
    classroomId?: string | null;
    date?: string;
    period?: string;
    timeSlot15m?: string;
    areaCode?: string;
    studentCount?: number;
    reflection?: string | null;
  }>();

  const date = body.date?.trim() || new Date().toISOString().slice(0, 10);
  const timeSlot15m = body.timeSlot15m?.trim();
  const areaCode = body.areaCode?.trim();
  if (!timeSlot15m || !areaCode) {
    return c.json({ error: "timeSlot15m and areaCode are required" }, 400);
  }

  const count = Math.max(0, Number(body.studentCount ?? 0) || 0);
  const db = drizzle(c.env.DB);
  const id = createId("wca");
  const now = new Date().toISOString();

  await db.insert(wholeClassActivityLogs).values({
    id,
    classroomId: body.classroomId || null,
    date,
    period: body.period?.trim() || "Morning Work Cycle",
    timeSlot15m,
    areaCode,
    studentCount: count,
    reflection: body.reflection?.trim() || null,
    recordedBy: user.id,
    createdAt: now,
  });

  const [log] = await db
    .select()
    .from(wholeClassActivityLogs)
    .where(eq(wholeClassActivityLogs.id, id))
    .limit(1);
  return c.json({ log }, 201);
});

amiRoutes.delete("/whole-class/:id", async (c) => {
  const id = c.req.param("id");
  await drizzle(c.env.DB)
    .delete(wholeClassActivityLogs)
    .where(eq(wholeClassActivityLogs.id, id));
  return c.json({ ok: true });
});

// ---------------------------------------------------------------------------
// OM 2 — Material Usage Tallies
// ---------------------------------------------------------------------------

amiRoutes.get("/material-tallies", async (c) => {
  const classroomId = c.req.query("classroomId")?.trim();
  const date = c.req.query("date")?.trim();
  const db = drizzle(c.env.DB);

  const rows =
    classroomId && date
      ? await db
          .select()
          .from(materialUsageTallies)
          .where(
            and(
              eq(materialUsageTallies.classroomId, classroomId),
              eq(materialUsageTallies.date, date)
            )
          )
          .orderBy(desc(materialUsageTallies.tally), asc(materialUsageTallies.activity))
      : date
      ? await db
          .select()
          .from(materialUsageTallies)
          .where(eq(materialUsageTallies.date, date))
          .orderBy(desc(materialUsageTallies.tally), asc(materialUsageTallies.activity))
      : await db
          .select()
          .from(materialUsageTallies)
          .orderBy(desc(materialUsageTallies.date), desc(materialUsageTallies.tally))
          .limit(200);

  return c.json({ tallies: rows });
});

amiRoutes.post("/material-tallies", async (c) => {
  const user = c.get("user");
  const body = await c.req.json<{
    id?: string;
    classroomId?: string | null;
    date?: string;
    areaCode?: string;
    activity?: string;
    delta?: number;
  }>();

  const db = drizzle(c.env.DB);
  const now = new Date().toISOString();

  if (body.id) {
    const [existing] = await db
      .select()
      .from(materialUsageTallies)
      .where(eq(materialUsageTallies.id, body.id))
      .limit(1);
    if (!existing) return c.json({ error: "Tally not found" }, 404);
    const nextTally = Math.max(0, existing.tally + (Number(body.delta ?? 1) || 0));
    await db
      .update(materialUsageTallies)
      .set({ tally: nextTally, updatedBy: user.id, updatedAt: now })
      .where(eq(materialUsageTallies.id, existing.id));
    return c.json({ tally: { ...existing, tally: nextTally, updatedAt: now } });
  }

  const areaCode = body.areaCode?.trim();
  const activity = body.activity?.trim();
  const date = body.date?.trim() || new Date().toISOString().slice(0, 10);
  if (!areaCode || !activity) {
    return c.json({ error: "areaCode and activity are required" }, 400);
  }

  const id = createId("mt");
  await db.insert(materialUsageTallies).values({
    id,
    classroomId: body.classroomId || null,
    date,
    areaCode,
    activity,
    tally: Math.max(1, Number(body.delta ?? 1) || 1),
    updatedBy: user.id,
    updatedAt: now,
  });

  const [created] = await db
    .select()
    .from(materialUsageTallies)
    .where(eq(materialUsageTallies.id, id))
    .limit(1);
  return c.json({ tally: created }, 201);
});

amiRoutes.delete("/material-tallies/:id", async (c) => {
  const id = c.req.param("id");
  await drizzle(c.env.DB)
    .delete(materialUsageTallies)
    .where(eq(materialUsageTallies.id, id));
  return c.json({ ok: true });
});

// ---------------------------------------------------------------------------
// PP 4.2 — Weekly Individual Presentation Planner
// ---------------------------------------------------------------------------

amiRoutes.get("/weekly-plan", async (c) => {
  const classroomId = c.req.query("classroomId")?.trim();
  const weekStart = c.req.query("weekStart")?.trim();
  const db = drizzle(c.env.DB);

  const studentRows = classroomId
    ? await db
        .select({
          id: students.id,
          firstName: students.firstName,
          lastName: students.lastName,
          preferredName: students.preferredName,
          dateOfBirth: students.dateOfBirth,
          classroomId: students.classroomId,
        })
        .from(students)
        .where(and(eq(students.enrollmentStatus, "ACTIVE"), eq(students.classroomId, classroomId)))
        .orderBy(asc(students.dateOfBirth), asc(students.firstName))
    : await db
        .select({
          id: students.id,
          firstName: students.firstName,
          lastName: students.lastName,
          preferredName: students.preferredName,
          dateOfBirth: students.dateOfBirth,
          classroomId: students.classroomId,
        })
        .from(students)
        .where(eq(students.enrollmentStatus, "ACTIVE"))
        .orderBy(asc(students.dateOfBirth), asc(students.firstName));

  const planRows = weekStart
    ? await db
        .select()
        .from(weeklyPresentationPlans)
        .where(eq(weeklyPresentationPlans.weekStart, weekStart))
    : await db.select().from(weeklyPresentationPlans).limit(200);

  return c.json({
    students: studentRows.map((s) => ({
      ...s,
      preferredName: s.preferredName ?? s.firstName,
    })),
    plans: planRows,
  });
});

amiRoutes.post("/weekly-plan", async (c) => {
  const user = c.get("user");
  const body = await c.req.json<{
    classroomId?: string | null;
    weekStart?: string;
    studentId?: string;
    guideName?: string | null;
    epl?: string | null;
    sensorial?: string | null;
    language?: string | null;
    math?: string | null;
    artCulture?: string | null;
    prepNotes?: string | null;
  }>();

  const weekStart = body.weekStart?.trim();
  const studentId = body.studentId?.trim();
  if (!weekStart || !studentId) {
    return c.json({ error: "weekStart and studentId are required" }, 400);
  }

  const db = drizzle(c.env.DB);
  const now = new Date().toISOString();
  const [existing] = await db
    .select()
    .from(weeklyPresentationPlans)
    .where(
      and(
        eq(weeklyPresentationPlans.weekStart, weekStart),
        eq(weeklyPresentationPlans.studentId, studentId)
      )
    )
    .limit(1);

  if (existing) {
    const next = {
      classroomId: body.classroomId !== undefined ? body.classroomId || null : existing.classroomId,
      guideName: body.guideName !== undefined ? body.guideName?.trim() || null : existing.guideName,
      epl: body.epl !== undefined ? body.epl?.trim() || null : existing.epl,
      sensorial: body.sensorial !== undefined ? body.sensorial?.trim() || null : existing.sensorial,
      language: body.language !== undefined ? body.language?.trim() || null : existing.language,
      math: body.math !== undefined ? body.math?.trim() || null : existing.math,
      artCulture: body.artCulture !== undefined ? body.artCulture?.trim() || null : existing.artCulture,
      prepNotes: body.prepNotes !== undefined ? body.prepNotes?.trim() || null : existing.prepNotes,
      updatedBy: user.id,
      updatedAt: now,
    };
    await db
      .update(weeklyPresentationPlans)
      .set(next)
      .where(eq(weeklyPresentationPlans.id, existing.id));
    return c.json({ plan: { ...existing, ...next } });
  }

  const id = createId("wp");
  await db.insert(weeklyPresentationPlans).values({
    id,
    classroomId: body.classroomId || null,
    weekStart,
    studentId,
    guideName: body.guideName?.trim() || user.fullName,
    epl: body.epl?.trim() || null,
    sensorial: body.sensorial?.trim() || null,
    language: body.language?.trim() || null,
    math: body.math?.trim() || null,
    artCulture: body.artCulture?.trim() || null,
    prepNotes: body.prepNotes?.trim() || null,
    updatedBy: user.id,
    updatedAt: now,
  });

  const [plan] = await db
    .select()
    .from(weeklyPresentationPlans)
    .where(eq(weeklyPresentationPlans.id, id))
    .limit(1);
  return c.json({ plan });
});

// ---------------------------------------------------------------------------
// PP 1 — Monthly Curriculum Planner
// ---------------------------------------------------------------------------

amiRoutes.get("/monthly-plan", async (c) => {
  const classroomId = c.req.query("classroomId")?.trim();
  const month = c.req.query("month")?.trim();
  const db = drizzle(c.env.DB);

  const rows =
    month && classroomId
      ? await db
          .select()
          .from(monthlyCurriculumPlans)
          .where(
            and(
              eq(monthlyCurriculumPlans.monthKey, month),
              or(
                isNull(monthlyCurriculumPlans.classroomId),
                eq(monthlyCurriculumPlans.classroomId, classroomId)
              )
            )
          )
          .orderBy(asc(monthlyCurriculumPlans.areaCode), asc(monthlyCurriculumPlans.topic))
      : month
      ? await db
          .select()
          .from(monthlyCurriculumPlans)
          .where(eq(monthlyCurriculumPlans.monthKey, month))
          .orderBy(asc(monthlyCurriculumPlans.areaCode), asc(monthlyCurriculumPlans.topic))
      : await db
          .select()
          .from(monthlyCurriculumPlans)
          .orderBy(desc(monthlyCurriculumPlans.monthKey), asc(monthlyCurriculumPlans.areaCode));

  return c.json({ plans: rows });
});

amiRoutes.post("/monthly-plan", async (c) => {
  const user = c.get("user");
  const body = await c.req.json<{
    id?: string;
    classroomId?: string | null;
    monthKey?: string;
    areaCode?: string;
    topic?: string;
    prepNotes?: string | null;
    communityNotes?: string | null;
    familyEngagement?: string | null;
  }>();

  const monthKey = body.monthKey?.trim();
  const areaCode = body.areaCode?.trim();
  const topic = body.topic?.trim();
  if (!monthKey || !areaCode || !topic) {
    return c.json({ error: "monthKey, areaCode, and topic are required" }, 400);
  }

  const db = drizzle(c.env.DB);
  const now = new Date().toISOString();

  if (body.id) {
    await db
      .update(monthlyCurriculumPlans)
      .set({
        areaCode,
        topic,
        prepNotes: body.prepNotes?.trim() || null,
        communityNotes: body.communityNotes?.trim() || null,
        familyEngagement: body.familyEngagement?.trim() || null,
        updatedBy: user.id,
        updatedAt: now,
      })
      .where(eq(monthlyCurriculumPlans.id, body.id));
    const [updated] = await db
      .select()
      .from(monthlyCurriculumPlans)
      .where(eq(monthlyCurriculumPlans.id, body.id))
      .limit(1);
    return c.json({ plan: updated });
  }

  const id = createId("mp");
  await db.insert(monthlyCurriculumPlans).values({
    id,
    classroomId: body.classroomId || null,
    monthKey,
    areaCode,
    topic,
    prepNotes: body.prepNotes?.trim() || null,
    communityNotes: body.communityNotes?.trim() || null,
    familyEngagement: body.familyEngagement?.trim() || null,
    updatedBy: user.id,
    updatedAt: now,
  });

  const [created] = await db
    .select()
    .from(monthlyCurriculumPlans)
    .where(eq(monthlyCurriculumPlans.id, id))
    .limit(1);
  return c.json({ plan: created }, 201);
});

amiRoutes.delete("/monthly-plan/:id", async (c) => {
  const id = c.req.param("id");
  await drizzle(c.env.DB)
    .delete(monthlyCurriculumPlans)
    .where(eq(monthlyCurriculumPlans.id, id));
  return c.json({ ok: true });
});

// ---------------------------------------------------------------------------
// OE 3 — Routines & Environment Protocols
// ---------------------------------------------------------------------------

amiRoutes.get("/routines", async (c) => {
  const classroomId = c.req.query("classroomId")?.trim();
  const db = drizzle(c.env.DB);

  const rows = classroomId
    ? await db
        .select()
        .from(classroomRoutines)
        .where(
          or(isNull(classroomRoutines.classroomId), eq(classroomRoutines.classroomId, classroomId))
        )
        .orderBy(asc(classroomRoutines.sortOrder), asc(classroomRoutines.phase))
    : await db
        .select()
        .from(classroomRoutines)
        .orderBy(asc(classroomRoutines.sortOrder), asc(classroomRoutines.phase));

  return c.json({ routines: rows });
});

amiRoutes.post("/routines", async (c) => {
  const user = c.get("user");
  const body = await c.req.json<{
    classroomId?: string | null;
    phase?: string;
    protocolQuestion?: string;
    currentStandard?: string | null;
  }>();

  const phase = body.phase?.trim();
  const protocolQuestion = body.protocolQuestion?.trim();
  if (!phase || !protocolQuestion) {
    return c.json({ error: "phase and protocolQuestion are required" }, 400);
  }

  const db = drizzle(c.env.DB);
  const id = createId("rtn");
  const now = new Date().toISOString();

  await db.insert(classroomRoutines).values({
    id,
    classroomId: body.classroomId || null,
    phase,
    protocolQuestion,
    currentStandard: body.currentStandard?.trim() || null,
    sortOrder: 50,
    updatedBy: user.id,
    updatedAt: now,
  });

  const [created] = await db
    .select()
    .from(classroomRoutines)
    .where(eq(classroomRoutines.id, id))
    .limit(1);
  return c.json({ routine: created }, 201);
});

amiRoutes.patch("/routines/:id", async (c) => {
  const user = c.get("user");
  const id = c.req.param("id");
  const body = await c.req.json<{
    phase?: string;
    protocolQuestion?: string;
    currentStandard?: string | null;
  }>();

  const db = drizzle(c.env.DB);
  const [existing] = await db
    .select()
    .from(classroomRoutines)
    .where(eq(classroomRoutines.id, id))
    .limit(1);
  if (!existing) return c.json({ error: "Routine not found" }, 404);

  const now = new Date().toISOString();
  const next = {
    phase: body.phase !== undefined ? body.phase.trim() || existing.phase : existing.phase,
    protocolQuestion:
      body.protocolQuestion !== undefined
        ? body.protocolQuestion.trim() || existing.protocolQuestion
        : existing.protocolQuestion,
    currentStandard:
      body.currentStandard !== undefined
        ? body.currentStandard?.trim() || null
        : existing.currentStandard,
    updatedBy: user.id,
    updatedAt: now,
  };

  await db.update(classroomRoutines).set(next).where(eq(classroomRoutines.id, id));
  return c.json({ routine: { ...existing, ...next } });
});

amiRoutes.delete("/routines/:id", async (c) => {
  if (c.get("user").role !== "ADMIN") {
    return c.json({ error: "Admin access required" }, 403);
  }
  const id = c.req.param("id");
  await drizzle(c.env.DB).delete(classroomRoutines).where(eq(classroomRoutines.id, id));
  return c.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Temporary Lead Curriculum Audit / Review Flags
// ---------------------------------------------------------------------------

const VALID_REVIEW_STATUSES = ["CONFIRMED", "MOVE_SUGGESTED", "FLAG_EDIT"] as const;

amiRoutes.get("/curriculum-review", async (c) => {
  const rows = await drizzle(c.env.DB).select().from(curriculumReviewFlags);
  return c.json({ flags: rows });
});

amiRoutes.post("/curriculum-review", async (c) => {
  const user = c.get("user");
  const body = await c.req.json<{
    curriculumItemId?: string;
    status?: string;
    suggestedProgramId?: string | null;
    note?: string | null;
  }>();

  const curriculumItemId = body.curriculumItemId?.trim();
  const status = (body.status ?? "").toUpperCase();
  if (!curriculumItemId) return c.json({ error: "curriculumItemId is required" }, 400);
  if (!VALID_REVIEW_STATUSES.includes(status as (typeof VALID_REVIEW_STATUSES)[number])) {
    return c.json({ error: "Invalid review status" }, 400);
  }

  const db = drizzle(c.env.DB);
  const now = new Date().toISOString();
  const suggestedProgramId =
    status === "MOVE_SUGGESTED" ? body.suggestedProgramId?.trim() || null : null;
  const note = body.note?.trim() || null;

  await db
    .insert(curriculumReviewFlags)
    .values({
      curriculumItemId,
      status,
      suggestedProgramId,
      note,
      reviewedBy: user.id,
      reviewedByName: user.fullName,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: curriculumReviewFlags.curriculumItemId,
      set: {
        status,
        suggestedProgramId,
        note,
        reviewedBy: user.id,
        reviewedByName: user.fullName,
        updatedAt: now,
      },
    });

  // Sync suggested moves & flags into school-wide To-Dos for Admin approval
  const todoId = `todo-rev-${curriculumItemId}`;
  const todoSynced = status === "MOVE_SUGGESTED" || status === "FLAG_EDIT";
  if (todoSynced) {
    const [lessonRow] = await db
      .select({ title: curriculumItems.title })
      .from(curriculumItems)
      .where(eq(curriculumItems.id, curriculumItemId))
      .limit(1);
    const lessonTitle = lessonRow?.title ?? curriculumItemId;
    let targetProgramName = "another level";
    if (suggestedProgramId) {
      const [progRow] = await db
        .select({ name: programs.name })
        .from(programs)
        .where(eq(programs.id, suggestedProgramId))
        .limit(1);
      if (progRow?.name) targetProgramName = progRow.name;
    }

    const todoTitle =
      status === "MOVE_SUGGESTED"
        ? `Admin Approval: Move "${lessonTitle}" → ${targetProgramName} (${user.fullName}${note ? `: ${note}` : ""})`
        : `Curriculum Flag: "${lessonTitle}" (${user.fullName}${note ? ` — ${note}` : ""})`;

    await db
      .insert(guideTodos)
      .values({
        id: todoId,
        classroomId: null,
        title: todoTitle,
        dueDate: null,
        completed: false,
        createdBy: user.id,
        createdAt: now,
        completedAt: null,
      })
      .onConflictDoUpdate({
        target: guideTodos.id,
        set: {
          title: todoTitle,
          completed: false,
          completedAt: null,
          createdBy: user.id,
          createdAt: now,
        },
      });
  } else {
    await db
      .update(guideTodos)
      .set({ completed: true, completedAt: now })
      .where(eq(guideTodos.id, todoId));
  }

  return c.json({
    flag: {
      curriculumItemId,
      status,
      suggestedProgramId,
      note,
      reviewedBy: user.id,
      reviewedByName: user.fullName,
      updatedAt: now,
    },
    todoSynced,
  });
});

amiRoutes.delete("/curriculum-review/:itemId", async (c) => {
  const itemId = c.req.param("itemId");
  const db = drizzle(c.env.DB);
  const now = new Date().toISOString();
  await db
    .delete(curriculumReviewFlags)
    .where(eq(curriculumReviewFlags.curriculumItemId, itemId));
  await db
    .update(guideTodos)
    .set({ completed: true, completedAt: now })
    .where(eq(guideTodos.id, `todo-rev-${itemId}`));
  return c.json({ ok: true });
});

amiRoutes.post("/curriculum-review/:itemId/apply", async (c) => {
  const user = c.get("user");
  if (user.role !== "ADMIN") {
    return c.json({ error: "Admin access required" }, 403);
  }

  const itemId = c.req.param("itemId");
  const db = drizzle(c.env.DB);
  const body = (await c.req.json().catch(() => ({}))) as { programId?: string | null };

  const [flag] = await db
    .select()
    .from(curriculumReviewFlags)
    .where(eq(curriculumReviewFlags.curriculumItemId, itemId))
    .limit(1);

  const targetProgramId =
    body.programId !== undefined ? body.programId || null : flag?.suggestedProgramId ?? null;

  if (!targetProgramId && body.programId === undefined) {
    return c.json({ error: "No target level specified for move" }, 400);
  }

  const [existingItem] = await db
    .select({ id: curriculumItems.id })
    .from(curriculumItems)
    .where(eq(curriculumItems.id, itemId))
    .limit(1);
  if (!existingItem) return c.json({ error: "Lesson not found" }, 404);

  const now = new Date().toISOString();
  await db
    .update(curriculumItems)
    .set({ programId: targetProgramId })
    .where(eq(curriculumItems.id, itemId));

  await db
    .insert(curriculumReviewFlags)
    .values({
      curriculumItemId: itemId,
      status: "CONFIRMED",
      suggestedProgramId: null,
      note: flag?.note ? `Moved · ${flag.note}` : "Move applied by Admin",
      reviewedBy: user.id,
      reviewedByName: user.fullName,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: curriculumReviewFlags.curriculumItemId,
      set: {
        status: "CONFIRMED",
        suggestedProgramId: null,
        note: flag?.note ? `Moved · ${flag.note}` : "Move applied by Admin",
        reviewedBy: user.id,
        reviewedByName: user.fullName,
        updatedAt: now,
      },
    });

  await db
    .update(guideTodos)
    .set({ completed: true, completedAt: now })
    .where(eq(guideTodos.id, `todo-rev-${itemId}`));

  return c.json({ ok: true, curriculumItemId: itemId, programId: targetProgramId });
});
