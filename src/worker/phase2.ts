import { Hono } from "hono";
import { and, asc, desc, eq, inArray, isNull, or } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import {
  appFeedback,
  attendanceLogs,
  careLogs,
  classrooms,
  curriculumItems,
  dailyNonNegotiableLogs,
  dailyNonNegotiables,
  FEEDBACK_CATEGORIES,
  FEEDBACK_STATUSES,
  guideTodos,
  households,
  lessonTeksLinks,
  mediaAssets,
  medicationLogs,
  messageReads,
  messages,
  newsletters,
  OBSERVATION_VISIBILITIES,
  observations,
  observationStudents,
  programs,
  signupClaims,
  signupEvents,
  signupSlots,
  staffLoginLogs,
  studentEnrollments,
  studentLessonProgress,
  studentMedications,
  students,
  teksStandards,
  users,
  type FeedbackCategory,
  type FeedbackStatus,
  type MedicationLogStatus,
  type ObservationVisibility,
  type UserRole,
} from "../db/schema.ts";
import { centralIsoDate } from "./auth.ts";
import { sendSignupEmail } from "./email.ts";

export interface Phase2AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  householdId: string | null;
}

export const phase2 = new Hono<{ Bindings: Env; Variables: { user: Phase2AuthUser } }>();

function createId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// ---------------------------------------------------------------------------
// Daily Guide Dashboard (Staff Only)
// ---------------------------------------------------------------------------

phase2.get("/dashboard/daily", async (c) => {
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }

  const db = drizzle(c.env.DB);
  const classroomId = c.req.query("classroomId")?.trim() || null;
  const date = c.req.query("date")?.trim() || todayIsoDate();

  const [
    nnRows,
    nnLogRows,
    todoRows,
    rawStudentRows,
    progressRows,
    curRows,
    attendanceRows,
    careRows,
    obsRows,
    obsLinkRows,
  ] = await Promise.all([
    classroomId
      ? db
          .select()
          .from(dailyNonNegotiables)
          .where(
            and(
              eq(dailyNonNegotiables.active, true),
              or(isNull(dailyNonNegotiables.classroomId), eq(dailyNonNegotiables.classroomId, classroomId))
            )
          )
          .orderBy(asc(dailyNonNegotiables.sortOrder), asc(dailyNonNegotiables.createdAt))
      : db
          .select()
          .from(dailyNonNegotiables)
          .where(eq(dailyNonNegotiables.active, true))
          .orderBy(asc(dailyNonNegotiables.sortOrder), asc(dailyNonNegotiables.createdAt)),
    db.select().from(dailyNonNegotiableLogs).where(eq(dailyNonNegotiableLogs.date, date)),
    classroomId
      ? db
          .select()
          .from(guideTodos)
          .where(or(isNull(guideTodos.classroomId), eq(guideTodos.classroomId, classroomId)))
          .orderBy(asc(guideTodos.completed), desc(guideTodos.createdAt))
      : db.select().from(guideTodos).orderBy(asc(guideTodos.completed), desc(guideTodos.createdAt)),
    classroomId
      ? db.select().from(students).where(eq(students.classroomId, classroomId)).orderBy(asc(students.firstName))
      : db.select().from(students).orderBy(asc(students.firstName)),
    db.select().from(studentLessonProgress).where(eq(studentLessonProgress.status, "PLANNED")),
    db.select().from(curriculumItems),
    db.select().from(attendanceLogs).where(eq(attendanceLogs.date, date)),
    db.select().from(careLogs).where(eq(careLogs.date, date)).orderBy(desc(careLogs.loggedAt)),
    db.select().from(observations).orderBy(desc(observations.observedAt)),
    db.select().from(observationStudents),
  ]);

  const studentRows = rawStudentRows.filter((s) => s.enrollmentStatus === "ACTIVE");

  const nnLogMap = new Map(nnLogRows.map((l) => [l.itemId, l]));
  const studentMap = new Map(studentRows.map((s) => [s.id, s]));
  const studentIdSet = new Set(studentRows.map((s) => s.id));
  const curMap = new Map(curRows.map((item) => [item.id, item]));
  const attMap = new Map(attendanceRows.map((a) => [a.studentId, a]));

  const nonNegotiables = nnRows.map((item) => {
    const log = nnLogMap.get(item.id);
    return {
      id: item.id,
      classroomId: item.classroomId,
      title: item.title,
      category: item.category,
      completed: Boolean(log),
      completedByName: log?.completedByName ?? null,
      completedAt: log?.completedAt ?? null,
    };
  });

  const plannedLessons = progressRows
    .filter((p) => studentIdSet.has(p.studentId))
    .map((p) => {
      const stu = studentMap.get(p.studentId);
      const lesson = curMap.get(p.curriculumItemId);
      if (!stu || !lesson) return null;
      return {
        studentId: stu.id,
        studentName: `${stu.preferredName ?? stu.firstName} ${stu.lastName}`,
        curriculumItemId: lesson.id,
        lessonTitle: lesson.title,
        area: lesson.area,
        guideNotes: p.guideNotes,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const attendance = studentRows.map((s) => {
    const log = attMap.get(s.id);
    return {
      studentId: s.id,
      status: log?.status ?? null,
      checkedInAt: log?.checkedInAt ?? null,
      notes: log?.notes ?? null,
    };
  });

  const filteredCareLogs = careRows
    .filter((row) => studentIdSet.has(row.studentId))
    .map((row) => {
      const stu = studentMap.get(row.studentId);
      return {
        id: row.id,
        studentId: row.studentId,
        studentName: stu ? `${stu.preferredName ?? stu.firstName} ${stu.lastName}` : row.studentId,
        date: row.date,
        category: row.category,
        summary: row.summary,
        loggedBy: row.loggedBy,
        loggedAt: row.loggedAt,
      };
    });

  // Smart "Follow the Child" nudges
  const obsById = new Map(obsRows.map((o) => [o.id, o]));
  const lastObsDateByStudent = new Map<string, string>();
  for (const link of obsLinkRows) {
    if (!studentIdSet.has(link.studentId)) continue;
    const obs = obsById.get(link.observationId);
    if (!obs) continue;
    const prev = lastObsDateByStudent.get(link.studentId);
    if (!prev || obs.observedAt > prev) {
      lastObsDateByStudent.set(link.studentId, obs.observedAt);
    }
  }

  const nowMs = Date.now();
  const staleObservationStudents = studentRows
    .map((s) => {
      const lastIso = lastObsDateByStudent.get(s.id);
      if (!lastIso) {
        return {
          id: s.id,
          firstName: s.firstName,
          lastName: s.lastName,
          daysSinceLast: null as number | null,
        };
      }
      const days = Math.floor((nowMs - new Date(lastIso).getTime()) / (1000 * 60 * 60 * 24));
      return {
        id: s.id,
        firstName: s.firstName,
        lastName: s.lastName,
        daysSinceLast: Math.max(0, days),
      };
    })
    .filter((s) => s.daysSinceLast === null || s.daysSinceLast >= 7);

  const draftObservationCount = obsRows.filter(
    (o) =>
      o.visibility === "DRAFT_PARENTS" &&
      (!classroomId || o.classroomId === classroomId)
  ).length;

  return c.json({
    date,
    nonNegotiables,
    todos: todoRows,
    plannedLessons,
    attendance,
    careLogs: filteredCareLogs,
    nudges: {
      staleObservationStudents,
      draftObservationCount,
    },
  });
});

phase2.post("/dashboard/non-negotiables", async (c) => {
  if (c.get("user").role !== "ADMIN") {
    return c.json({ error: "Admin access required" }, 403);
  }
  const body = await c.req.json<{
    title?: string;
    category?: string;
    classroomId?: string | null;
  }>();

  const title = body.title?.trim();
  if (!title) return c.json({ error: "Title is required" }, 400);

  const id = createId("nn");
  const now = new Date().toISOString();
  await drizzle(c.env.DB).insert(dailyNonNegotiables).values({
    id,
    classroomId: body.classroomId || null,
    title,
    category: body.category?.trim() || "Operations",
    sortOrder: 50,
    active: true,
    createdAt: now,
  });

  return c.json({ id, title, category: body.category?.trim() || "Operations" }, 201);
});

phase2.patch("/dashboard/non-negotiables/:id", async (c) => {
  if (c.get("user").role !== "ADMIN") {
    return c.json({ error: "Admin access required" }, 403);
  }
  const id = c.req.param("id");
  const db = drizzle(c.env.DB);
  const [existing] = await db
    .select()
    .from(dailyNonNegotiables)
    .where(eq(dailyNonNegotiables.id, id))
    .limit(1);

  if (!existing) {
    return c.json({ error: "Daily non-negotiable not found" }, 404);
  }

  const body = await c.req.json<{
    title?: string;
    category?: string;
    classroomId?: string | null;
    sortOrder?: number;
  }>();

  let nextTitle = existing.title;
  if (body.title !== undefined) {
    const trimmed = body.title.trim();
    if (!trimmed) {
      return c.json({ error: "Title cannot be empty" }, 400);
    }
    nextTitle = trimmed;
  }

  const nextCategory =
    body.category !== undefined ? body.category.trim() || "Operations" : existing.category;
  const nextClassroomId =
    body.classroomId !== undefined ? body.classroomId || null : existing.classroomId;
  const nextSortOrder =
    body.sortOrder !== undefined && Number.isFinite(Number(body.sortOrder))
      ? Number(body.sortOrder)
      : existing.sortOrder;

  const updatedValues = {
    title: nextTitle,
    category: nextCategory,
    classroomId: nextClassroomId,
    sortOrder: nextSortOrder,
  };

  await db
    .update(dailyNonNegotiables)
    .set(updatedValues)
    .where(eq(dailyNonNegotiables.id, id));

  return c.json({
    item: {
      ...existing,
      ...updatedValues,
    },
  });
});

phase2.delete("/dashboard/non-negotiables/:id", async (c) => {
  if (c.get("user").role !== "ADMIN") {
    return c.json({ error: "Admin access required" }, 403);
  }
  const id = c.req.param("id");
  await drizzle(c.env.DB)
    .update(dailyNonNegotiables)
    .set({ active: false })
    .where(eq(dailyNonNegotiables.id, id));
  return c.json({ ok: true });
});

phase2.post("/dashboard/non-negotiables/:id/toggle", async (c) => {
  const user = c.get("user");
  if (user.role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }
  const itemId = c.req.param("id");
  const body = await c.req.json<{ date?: string; completed?: boolean }>();
  const date = body.date?.trim() || todayIsoDate();
  const completed = Boolean(body.completed);
  const db = drizzle(c.env.DB);

  if (completed) {
    const now = new Date().toISOString();
    await db
      .insert(dailyNonNegotiableLogs)
      .values({
        itemId,
        date,
        completedBy: user.id,
        completedByName: user.fullName,
        completedAt: now,
      })
      .onConflictDoUpdate({
        target: [dailyNonNegotiableLogs.itemId, dailyNonNegotiableLogs.date],
        set: {
          completedBy: user.id,
          completedByName: user.fullName,
          completedAt: now,
        },
      });
    return c.json({ itemId, date, completed: true, completedByName: user.fullName, completedAt: now });
  } else {
    await db
      .delete(dailyNonNegotiableLogs)
      .where(and(eq(dailyNonNegotiableLogs.itemId, itemId), eq(dailyNonNegotiableLogs.date, date)));
    return c.json({ itemId, date, completed: false });
  }
});

phase2.post("/dashboard/todos", async (c) => {
  const user = c.get("user");
  if (user.role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }
  const body = await c.req.json<{
    title?: string;
    dueDate?: string | null;
    classroomId?: string | null;
  }>();
  const title = body.title?.trim();
  if (!title) return c.json({ error: "Task title is required" }, 400);

  const id = createId("todo");
  const now = new Date().toISOString();
  await drizzle(c.env.DB).insert(guideTodos).values({
    id,
    classroomId: body.classroomId || null,
    title,
    dueDate: body.dueDate?.trim() || null,
    completed: false,
    createdBy: user.id,
    createdAt: now,
    completedAt: null,
  });

  return c.json(
    {
      todo: {
        id,
        classroomId: body.classroomId || null,
        title,
        dueDate: body.dueDate?.trim() || null,
        completed: false,
        createdBy: user.id,
        createdAt: now,
        completedAt: null,
      },
    },
    201
  );
});

phase2.patch("/dashboard/todos/:id", async (c) => {
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }
  const id = c.req.param("id");
  const body = await c.req.json<{ completed?: boolean }>();
  const completed = Boolean(body.completed);
  const completedAt = completed ? new Date().toISOString() : null;

  await drizzle(c.env.DB)
    .update(guideTodos)
    .set({ completed, completedAt })
    .where(eq(guideTodos.id, id));

  return c.json({ id, completed, completedAt });
});

phase2.delete("/dashboard/todos/:id", async (c) => {
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }
  const id = c.req.param("id");
  await drizzle(c.env.DB).delete(guideTodos).where(eq(guideTodos.id, id));
  return c.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Daily Attendance & Infant/Toddler Care Logs
// ---------------------------------------------------------------------------

const ALLOWED_ATTENDANCE = ["PRESENT", "ABSENT", "EXTENDED_DAY", "LATE"] as const;
const ALLOWED_CARE_CATEGORIES = ["MEAL", "NAP", "DIAPER", "SUPPLIES_NEEDED", "MOOD"] as const;

phase2.post("/attendance", async (c) => {
  const user = c.get("user");
  if (user.role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }
  const body = await c.req.json<{
    studentId?: string;
    date?: string;
    status?: string;
    notes?: string;
  }>();

  if (!body.studentId) return c.json({ error: "studentId is required" }, 400);
  const status = (body.status ?? "PRESENT").toUpperCase();
  if (!ALLOWED_ATTENDANCE.includes(status as (typeof ALLOWED_ATTENDANCE)[number])) {
    return c.json({ error: `Invalid status. Allowed: ${ALLOWED_ATTENDANCE.join(", ")}` }, 400);
  }

  const date = body.date?.trim() || todayIsoDate();
  const now = new Date().toISOString();
  const checkedInAt = status === "PRESENT" || status === "LATE" || status === "EXTENDED_DAY" ? now : null;

  await drizzle(c.env.DB)
    .insert(attendanceLogs)
    .values({
      studentId: body.studentId,
      date,
      status,
      checkedInAt,
      checkedOutAt: null,
      notes: body.notes?.trim() || null,
      updatedBy: user.fullName,
    })
    .onConflictDoUpdate({
      target: [attendanceLogs.studentId, attendanceLogs.date],
      set: {
        status,
        checkedInAt,
        notes: body.notes?.trim() || null,
        updatedBy: user.fullName,
      },
    });

  return c.json({ studentId: body.studentId, date, status, checkedInAt });
});

phase2.post("/care-logs", async (c) => {
  const user = c.get("user");
  if (user.role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }
  const body = await c.req.json<{
    studentId?: string;
    date?: string;
    category?: string;
    summary?: string;
  }>();

  if (!body.studentId || !body.summary?.trim()) {
    return c.json({ error: "studentId and summary are required" }, 400);
  }
  const category = (body.category ?? "MEAL").toUpperCase();
  if (!ALLOWED_CARE_CATEGORIES.includes(category as (typeof ALLOWED_CARE_CATEGORIES)[number])) {
    return c.json({ error: `Invalid category. Allowed: ${ALLOWED_CARE_CATEGORIES.join(", ")}` }, 400);
  }

  const id = createId("care");
  const date = body.date?.trim() || todayIsoDate();
  const now = new Date().toISOString();

  await drizzle(c.env.DB).insert(careLogs).values({
    id,
    studentId: body.studentId,
    date,
    category,
    summary: body.summary.trim(),
    loggedBy: user.fullName,
    loggedAt: now,
  });

  return c.json(
    {
      careLog: {
        id,
        studentId: body.studentId,
        date,
        category,
        summary: body.summary.trim(),
        loggedBy: user.fullName,
        loggedAt: now,
      },
    },
    201
  );
});

phase2.get("/care-logs", async (c) => {
  const user = c.get("user");
  const db = drizzle(c.env.DB);
  const studentId = c.req.query("studentId")?.trim();
  const date = c.req.query("date")?.trim();

  if (user.role === "PARENT") {
    if (!user.householdId || !studentId) {
      return c.json({ careLogs: [], attendance: null });
    }
    const [stu] = await db.select().from(students).where(eq(students.id, studentId)).limit(1);
    if (!stu || stu.householdId !== user.householdId) {
      return c.json({ error: "Access denied" }, 403);
    }
  }

  const targetDate = date || todayIsoDate();
  const rows = studentId
    ? await db
        .select()
        .from(careLogs)
        .where(and(eq(careLogs.studentId, studentId), eq(careLogs.date, targetDate)))
        .orderBy(desc(careLogs.loggedAt))
    : await db.select().from(careLogs).where(eq(careLogs.date, targetDate)).orderBy(desc(careLogs.loggedAt));

  let attendance = null;
  if (studentId) {
    const [att] = await db
      .select()
      .from(attendanceLogs)
      .where(and(eq(attendanceLogs.studentId, studentId), eq(attendanceLogs.date, targetDate)))
      .limit(1);
    attendance = att ?? null;
  }

  return c.json({ careLogs: rows, attendance });
});

// ---------------------------------------------------------------------------
// Direct 1:1 Parent Messaging (with Guide Quiet Hours)
// ---------------------------------------------------------------------------

const QUIET_HOURS_NOTICE = "Mon–Fri 5:30 PM – 7:30 AM & Weekends";

phase2.get("/messages/unread", async (c) => {
  const user = c.get("user");
  const db = drizzle(c.env.DB);

  const [allMsgs, readRows] = await Promise.all([
    user.role === "PARENT"
      ? user.householdId
        ? db.select().from(messages).where(eq(messages.householdId, user.householdId))
        : Promise.resolve([])
      : db.select().from(messages),
    db.select().from(messageReads).where(eq(messageReads.userId, user.id)),
  ]);

  const readMap = new Map(readRows.map((r) => [r.householdId, r.lastReadAt]));
  const byHousehold: Record<string, number> = {};
  let totalUnread = 0;

  for (const m of allMsgs) {
    if (user.role === "PARENT") {
      if (m.senderUserId === user.id) continue;
    } else {
      if (m.senderRole !== "PARENT") continue;
    }
    const lastRead = readMap.get(m.householdId);
    if (!lastRead || m.createdAt > lastRead) {
      byHousehold[m.householdId] = (byHousehold[m.householdId] ?? 0) + 1;
      totalUnread += 1;
    }
  }

  return c.json({ totalUnread, byHousehold });
});

phase2.post("/messages/mark-read", async (c) => {
  const user = c.get("user");
  const body = (await c.req.json().catch(() => ({}))) as { householdId?: string };
  const householdId = user.role === "PARENT" ? user.householdId : body.householdId?.trim();
  if (!householdId) {
    return c.json({ error: "householdId is required." }, 400);
  }

  const lastReadAt = new Date().toISOString();
  await drizzle(c.env.DB)
    .insert(messageReads)
    .values({
      userId: user.id,
      householdId,
      lastReadAt,
    })
    .onConflictDoUpdate({
      target: [messageReads.userId, messageReads.householdId],
      set: { lastReadAt },
    });

  return c.json({ ok: true, householdId, lastReadAt });
});

phase2.get("/messages", async (c) => {
  const user = c.get("user");
  const db = drizzle(c.env.DB);
  const requestedHouseholdId = c.req.query("householdId")?.trim() || null;

  if (user.role === "PARENT") {
    if (!user.householdId) {
      return c.json({ threads: [], messages: [], quietHours: QUIET_HOURS_NOTICE });
    }
    const threadMessages = await db
      .select()
      .from(messages)
      .where(eq(messages.householdId, user.householdId))
      .orderBy(asc(messages.createdAt));

    return c.json({
      threads: [],
      messages: threadMessages,
      quietHours: QUIET_HOURS_NOTICE,
    });
  }

  const [hhRows, allMsgs, readRows] = await Promise.all([
    db.select().from(households).orderBy(asc(households.familyName)),
    db.select().from(messages).orderBy(asc(messages.createdAt)),
    db.select().from(messageReads).where(eq(messageReads.userId, user.id)),
  ]);

  const readMap = new Map(readRows.map((r) => [r.householdId, r.lastReadAt]));
  const countByHh = new Map<string, number>();
  const unreadByHh = new Map<string, number>();
  const lastByHh = new Map<string, { body: string; createdAt: string; senderName: string }>();
  for (const m of allMsgs) {
    countByHh.set(m.householdId, (countByHh.get(m.householdId) ?? 0) + 1);
    if (m.senderRole === "PARENT") {
      const lastRead = readMap.get(m.householdId);
      if (!lastRead || m.createdAt > lastRead) {
        unreadByHh.set(m.householdId, (unreadByHh.get(m.householdId) ?? 0) + 1);
      }
    }
    lastByHh.set(m.householdId, {
      body: m.body,
      createdAt: m.createdAt,
      senderName: m.senderName,
    });
  }

  const threads = hhRows.map((hh) => ({
    householdId: hh.id,
    familyName: hh.familyName,
    primaryEmail: hh.primaryEmail,
    messageCount: countByHh.get(hh.id) ?? 0,
    unreadCount: unreadByHh.get(hh.id) ?? 0,
    lastMessage: lastByHh.get(hh.id) ?? null,
  }));

  const activeHh = requestedHouseholdId || hhRows[0]?.id || null;
  const threadMessages = activeHh
    ? allMsgs.filter((m) => m.householdId === activeHh)
    : [];

  return c.json({
    threads,
    activeHouseholdId: activeHh,
    messages: threadMessages,
    quietHours: QUIET_HOURS_NOTICE,
  });
});

phase2.post("/messages", async (c) => {
  const user = c.get("user");
  const body = await c.req.json<{ householdId?: string; body?: string }>();
  const text = body.body?.trim();
  if (!text) return c.json({ error: "Message text is required." }, 400);

  const householdId = user.role === "PARENT" ? user.householdId : body.householdId?.trim();
  if (!householdId) {
    return c.json({ error: "householdId is required." }, 400);
  }

  const id = createId("msg");
  const now = new Date().toISOString();
  const db = drizzle(c.env.DB);

  await db.insert(messages).values({
    id,
    householdId,
    senderUserId: user.id,
    senderName: user.fullName,
    senderRole: user.role,
    body: text,
    createdAt: now,
  });

  await db
    .insert(messageReads)
    .values({
      userId: user.id,
      householdId,
      lastReadAt: now,
    })
    .onConflictDoUpdate({
      target: [messageReads.userId, messageReads.householdId],
      set: { lastReadAt: now },
    });

  return c.json(
    {
      message: {
        id,
        householdId,
        senderUserId: user.id,
        senderName: user.fullName,
        senderRole: user.role,
        body: text,
        createdAt: now,
      },
    },
    201
  );
});

// ---------------------------------------------------------------------------
// Newsletter Studio (Classroom-Scoped or School-Wide)
// ---------------------------------------------------------------------------

const ALLOWED_NEWSLETTER_TEMPLATES = [
  "forbes_classic",
  "montessori_spotlight",
  "celebration_gold",
  "nature_garden",
  "toddler_cozy",
  "editorial_letter",
] as const;

interface NewsletterBlocksPayload {
  subtitle?: string;
  welcome?: string;
  quote?: string;
  quoteAuthor?: string;
  highlights?: string[];
  dates?: Array<{ date: string; label: string }>;
  homeTip?: string;
  calloutTitle?: string;
  calloutBody?: string;
  footer?: string;
  galleryMediaIds?: string[];
  galleryUrls?: string[];
}

function summarizeBlocksToBody(blocks: NewsletterBlocksPayload | null, fallbackBody: string): string {
  if (fallbackBody.trim()) return fallbackBody.trim();
  if (!blocks) return "";
  const parts: string[] = [];
  if (blocks.subtitle?.trim()) parts.push(blocks.subtitle.trim());
  if (blocks.welcome?.trim()) parts.push(blocks.welcome.trim());
  if (blocks.quote?.trim()) {
    parts.push(`"${blocks.quote.trim()}"${blocks.quoteAuthor?.trim() ? ` — ${blocks.quoteAuthor.trim()}` : ""}`);
  }
  if ((blocks.highlights ?? []).length > 0) {
    parts.push("Highlights:\n" + (blocks.highlights ?? []).map((h) => `• ${h}`).join("\n"));
  }
  if ((blocks.dates ?? []).length > 0) {
    parts.push("Upcoming Dates:\n" + (blocks.dates ?? []).map((d) => `• ${d.date}: ${d.label}`).join("\n"));
  }
  if (blocks.homeTip?.trim()) parts.push(`Montessori at Home: ${blocks.homeTip.trim()}`);
  if (blocks.calloutBody?.trim()) {
    parts.push(`${blocks.calloutTitle?.trim() || "Reminder"}: ${blocks.calloutBody.trim()}`);
  }
  if (blocks.footer?.trim()) parts.push(blocks.footer.trim());
  return parts.join("\n\n");
}

phase2.get("/newsletters", async (c) => {
  const user = c.get("user");
  const db = drizzle(c.env.DB);
  const [nlRows, clsRows] = await Promise.all([
    db.select().from(newsletters).orderBy(desc(newsletters.createdAt)),
    db.select().from(classrooms),
  ]);
  const clsMap = new Map(clsRows.map((cls) => [cls.id, cls]));

  let visible = nlRows;
  if (user.role === "PARENT") {
    const familyStudents = user.householdId
      ? await db.select({ classroomId: students.classroomId }).from(students).where(eq(students.householdId, user.householdId))
      : [];
    const familyClassroomIds = new Set(
      familyStudents.map((s) => s.classroomId).filter((id): id is string => Boolean(id))
    );
    visible = nlRows.filter(
      (n) => n.status === "PUBLISHED" && (!n.classroomId || familyClassroomIds.has(n.classroomId))
    );
  }

  return c.json({
    newsletters: visible.map((n) => {
      const parsedBlocks = safeJsonParse<NewsletterBlocksPayload | null>(n.blocksJson, null);
      const enrichedBlocks = parsedBlocks
        ? {
            ...parsedBlocks,
            galleryUrls: Array.isArray(parsedBlocks.galleryMediaIds)
              ? parsedBlocks.galleryMediaIds.map((id) => `/api/media/${id}/file`)
              : [],
          }
        : null;
      return {
        id: n.id,
        classroomId: n.classroomId,
        classroomName: n.classroomId ? clsMap.get(n.classroomId)?.name ?? "Classroom" : "Whole School",
        title: n.title,
        monthLabel: n.monthLabel,
        body: n.body,
        templateKey: n.templateKey || "forbes_classic",
        bannerMediaId: n.bannerMediaId ?? null,
        bannerUrl: n.bannerMediaId ? `/api/media/${n.bannerMediaId}/file` : null,
        blocks: enrichedBlocks,
        status: n.status,
        publishedAt: n.publishedAt,
        createdAt: n.createdAt,
      };
    }),
  });
});

phase2.post("/newsletters", async (c) => {
  const user = c.get("user");
  if (user.role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }
  const body = await c.req.json<{
    title?: string;
    monthLabel?: string;
    body?: string;
    classroomId?: string | null;
    templateKey?: string;
    bannerMediaId?: string | null;
    blocks?: NewsletterBlocksPayload | null;
    status?: string;
  }>();

  const cleanBlocks = body.blocks
    ? {
        ...body.blocks,
        galleryMediaIds: Array.isArray(body.blocks.galleryMediaIds)
          ? body.blocks.galleryMediaIds.slice(0, 4)
          : [],
      }
    : null;
  if (cleanBlocks) delete cleanBlocks.galleryUrls;

  const plainBody = summarizeBlocksToBody(cleanBlocks, body.body ?? "");
  if (!body.title?.trim() || !plainBody) {
    return c.json({ error: "Title and at least one newsletter section are required." }, 400);
  }

  const templateKey = ALLOWED_NEWSLETTER_TEMPLATES.includes(
    body.templateKey as (typeof ALLOWED_NEWSLETTER_TEMPLATES)[number]
  )
    ? body.templateKey!
    : "forbes_classic";

  const status = body.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT";
  const id = createId("nl");
  const now = new Date().toISOString();

  await drizzle(c.env.DB).insert(newsletters).values({
    id,
    classroomId: body.classroomId?.trim() || null,
    title: body.title.trim(),
    monthLabel: body.monthLabel?.trim() || new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" }),
    body: plainBody,
    templateKey,
    bannerMediaId: body.bannerMediaId?.trim() || null,
    blocksJson: cleanBlocks ? JSON.stringify(cleanBlocks) : null,
    status,
    authorId: user.id,
    publishedAt: status === "PUBLISHED" ? now : null,
    createdAt: now,
    updatedAt: now,
  });

  return c.json({ id, status, templateKey }, 201);
});

phase2.patch("/newsletters/:id", async (c) => {
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }
  const id = c.req.param("id");
  const db = drizzle(c.env.DB);
  const [existing] = await db.select().from(newsletters).where(eq(newsletters.id, id)).limit(1);
  if (!existing) return c.json({ error: "Newsletter not found" }, 404);

  const body = await c.req.json<{
    title?: string;
    monthLabel?: string;
    classroomId?: string | null;
    body?: string;
    templateKey?: string;
    bannerMediaId?: string | null;
    blocks?: NewsletterBlocksPayload | null;
    status?: string;
  }>();
  const nextStatus = body.status === "PUBLISHED" ? "PUBLISHED" : body.status === "DRAFT" ? "DRAFT" : existing.status;
  const nextTemplate =
    body.templateKey &&
    ALLOWED_NEWSLETTER_TEMPLATES.includes(
      body.templateKey as (typeof ALLOWED_NEWSLETTER_TEMPLATES)[number]
    )
      ? body.templateKey
      : existing.templateKey;

  let nextBlocksJson = existing.blocksJson;
  let nextBody = existing.body;
  if (body.blocks !== undefined) {
    if (body.blocks) {
      const cleanBlocks = {
        ...body.blocks,
        galleryMediaIds: Array.isArray(body.blocks.galleryMediaIds)
          ? body.blocks.galleryMediaIds.slice(0, 4)
          : [],
      };
      delete cleanBlocks.galleryUrls;
      nextBlocksJson = JSON.stringify(cleanBlocks);
      nextBody = summarizeBlocksToBody(cleanBlocks, body.body ?? "") || existing.body;
    } else {
      nextBlocksJson = null;
    }
  } else if (body.body !== undefined && body.body.trim()) {
    nextBody = body.body.trim();
  }

  const now = new Date().toISOString();

  await db
    .update(newsletters)
    .set({
      title: body.title?.trim() || existing.title,
      monthLabel: body.monthLabel?.trim() || existing.monthLabel,
      classroomId:
        body.classroomId !== undefined
          ? body.classroomId?.trim() || null
          : existing.classroomId,
      body: nextBody,
      templateKey: nextTemplate,
      bannerMediaId:
        body.bannerMediaId !== undefined
          ? body.bannerMediaId?.trim() || null
          : existing.bannerMediaId,
      blocksJson: nextBlocksJson,
      status: nextStatus,
      publishedAt: nextStatus === "PUBLISHED" ? existing.publishedAt ?? now : null,
      updatedAt: now,
    })
    .where(eq(newsletters.id, id));

  return c.json({ id, status: nextStatus, templateKey: nextTemplate });
});

// ---------------------------------------------------------------------------
// Integrated Parent Signups (Conferences, Volunteering, Events)
// ---------------------------------------------------------------------------

async function resolveHouseholdRecipient(
  d1: D1Database,
  householdId: string
): Promise<{ email: string | null; familyName: string }> {
  const db = drizzle(d1);
  const [hhRows, parentUsers] = await Promise.all([
    db.select().from(households).where(eq(households.id, householdId)).limit(1),
    db
      .select({ email: users.email, fullName: users.fullName })
      .from(users)
      .where(and(eq(users.householdId, householdId), eq(users.role, "PARENT")))
      .limit(1),
  ]);
  const hh = hhRows[0];
  const parent = parentUsers[0];
  return {
    email: parent?.email || hh?.primaryEmail || null,
    familyName: hh?.familyName || parent?.fullName || "Family",
  };
}

phase2.get("/signups", async (c) => {
  const user = c.get("user");
  const db = drizzle(c.env.DB);
  const [eventRows, slotRows, claimRows, clsRows, studentRows] = await Promise.all([
    db.select().from(signupEvents).orderBy(desc(signupEvents.createdAt)),
    db.select().from(signupSlots).orderBy(asc(signupSlots.sortOrder)),
    db.select().from(signupClaims),
    db.select().from(classrooms),
    user.role === "PARENT" && user.householdId
      ? db
          .select({ classroomId: students.classroomId, enrollmentStatus: students.enrollmentStatus })
          .from(students)
          .where(eq(students.householdId, user.householdId))
      : Promise.resolve([]),
  ]);

  const clsMap = new Map(clsRows.map((cls) => [cls.id, cls]));
  const familyClassrooms = new Set(
    studentRows
      .filter((s) => s.enrollmentStatus === "ACTIVE" && s.classroomId)
      .map((s) => s.classroomId as string)
  );

  const visibleEvents =
    user.role === "PARENT"
      ? eventRows.filter((ev) => !ev.classroomId || familyClassrooms.has(ev.classroomId))
      : eventRows;

  const claimsBySlot = new Map<string, typeof claimRows>();
  for (const cl of claimRows) {
    const list = claimsBySlot.get(cl.slotId) ?? [];
    list.push(cl);
    claimsBySlot.set(cl.slotId, list);
  }

  const events = visibleEvents.map((ev) => {
    const slots = slotRows
      .filter((s) => s.eventId === ev.id)
      .map((s) => {
        const rawClaims = claimsBySlot.get(s.id) ?? [];
        const claimedByMe = Boolean(
          user.householdId && rawClaims.some((cl) => cl.householdId === user.householdId)
        );
        return {
          id: s.id,
          label: s.label,
          capacity: s.capacity,
          claimedCount: rawClaims.length,
          isFull: rawClaims.length >= s.capacity,
          claimedByMe,
          claims:
            user.role === "PARENT"
              ? rawClaims.map((cl) => ({
                  id: cl.id,
                  label: cl.householdId === user.householdId ? "Your Family" : "Reserved",
                  notes: cl.householdId === user.householdId ? cl.notes : null,
                  mine: cl.householdId === user.householdId,
                }))
              : rawClaims.map((cl) => ({
                  id: cl.id,
                  label: cl.claimedByName,
                  householdId: cl.householdId,
                  notes: cl.notes,
                  mine: false,
                })),
        };
      });
    return {
      id: ev.id,
      classroomId: ev.classroomId,
      classroomName: ev.classroomId ? clsMap.get(ev.classroomId)?.name ?? "Classroom" : "Whole School",
      title: ev.title,
      category: ev.category,
      description: ev.description,
      eventDate: ev.eventDate,
      slots,
    };
  });

  return c.json({ events });
});

phase2.post("/signups", async (c) => {
  const user = c.get("user");
  if (user.role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }
  const body = await c.req.json<{
    title?: string;
    category?: string;
    description?: string;
    eventDate?: string | null;
    classroomId?: string | null;
    slots?: Array<{ label: string; capacity?: number }>;
  }>();

  if (!body.title?.trim()) return c.json({ error: "Event title is required." }, 400);
  const validSlots = (body.slots ?? []).filter((s) => s.label?.trim());
  if (validSlots.length === 0) return c.json({ error: "Add at least one signup time slot." }, 400);

  const eventId = createId("evt");
  const now = new Date().toISOString();
  const stmts: D1PreparedStatement[] = [
    c.env.DB
      .prepare(
        "INSERT INTO signup_events (id, classroom_id, title, category, description, event_date, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .bind(
        eventId,
        body.classroomId?.trim() || null,
        body.title.trim(),
        body.category?.trim().toUpperCase() || "CONFERENCE",
        body.description?.trim() || null,
        body.eventDate?.trim() || null,
        user.id,
        now
      ),
  ];

  validSlots.forEach((slot, idx) => {
    stmts.push(
      c.env.DB
        .prepare("INSERT INTO signup_slots (id, event_id, label, capacity, sort_order) VALUES (?, ?, ?, ?, ?)")
        .bind(createId("slot"), eventId, slot.label.trim(), Math.max(1, Number(slot.capacity) || 1), idx + 1)
    );
  });

  await c.env.DB.batch(stmts);
  return c.json({ eventId }, 201);
});

phase2.delete("/signups/:eventId", async (c) => {
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }
  const eventId = c.req.param("eventId");
  const db = drizzle(c.env.DB);
  const [existing] = await db
    .select({ id: signupEvents.id })
    .from(signupEvents)
    .where(eq(signupEvents.id, eventId))
    .limit(1);
  if (!existing) return c.json({ error: "Signup event not found" }, 404);

  await db.delete(signupEvents).where(eq(signupEvents.id, eventId));
  return c.json({ ok: true });
});

phase2.post("/signups/slots/:slotId/claim", async (c) => {
  const user = c.get("user");
  const slotId = c.req.param("slotId");
  const body = (await c.req.json().catch(() => ({}))) as { householdId?: string; notes?: string };
  const householdId = user.role === "PARENT" ? user.householdId : body.householdId?.trim() || user.householdId;

  if (!householdId) {
    return c.json({ error: "No linked household found to claim this slot." }, 400);
  }

  const db = drizzle(c.env.DB);
  const [slot] = await db.select().from(signupSlots).where(eq(signupSlots.id, slotId)).limit(1);
  if (!slot) return c.json({ error: "Signup slot not found" }, 404);

  const [ev] = await db.select().from(signupEvents).where(eq(signupEvents.id, slot.eventId)).limit(1);
  const existingClaims = await db.select().from(signupClaims).where(eq(signupClaims.slotId, slotId));
  if (existingClaims.some((cl) => cl.householdId === householdId)) {
    return c.json({ error: "This family has already claimed this slot." }, 409);
  }
  if (existingClaims.length >= slot.capacity) {
    return c.json({ error: "This slot is already full." }, 409);
  }

  const recipient = await resolveHouseholdRecipient(c.env.DB, householdId);
  const claimedByName =
    user.role === "PARENT" ? user.fullName : recipient.familyName || user.fullName;
  const noteText = body.notes?.trim() || null;

  const id = createId("clm");
  await db.insert(signupClaims).values({
    id,
    slotId,
    householdId,
    claimedByUserId: user.id,
    claimedByName,
    notes: noteText,
    createdAt: new Date().toISOString(),
  });

  let emailSent = false;
  if (recipient.email && ev) {
    const clsName = ev.classroomId
      ? (await db.select({ name: classrooms.name }).from(classrooms).where(eq(classrooms.id, ev.classroomId)).limit(1))[0]?.name ?? "Classroom"
      : "Whole School";
    const result = await sendSignupEmail(c.env, {
      kind: "CONFIRMED",
      to: recipient.email,
      familyName: recipient.familyName,
      eventTitle: ev.title,
      category: ev.category,
      classroomName: clsName,
      eventDate: ev.eventDate,
      description: ev.description,
      slotLabel: slot.label,
      notes: noteText,
    });
    emailSent = result.sent;
  }

  return c.json({ ok: true, id, emailSent });
});

phase2.delete("/signups/slots/:slotId/claim", async (c) => {
  const user = c.get("user");
  const slotId = c.req.param("slotId");
  const householdId = user.role === "PARENT" ? user.householdId : c.req.query("householdId")?.trim() || user.householdId;
  if (!householdId) return c.json({ error: "householdId required" }, 400);

  const db = drizzle(c.env.DB);
  const [slot] = await db.select().from(signupSlots).where(eq(signupSlots.id, slotId)).limit(1);
  const [existingClaim] = await db
    .select()
    .from(signupClaims)
    .where(and(eq(signupClaims.slotId, slotId), eq(signupClaims.householdId, householdId)))
    .limit(1);

  await db
    .delete(signupClaims)
    .where(and(eq(signupClaims.slotId, slotId), eq(signupClaims.householdId, householdId)));

  let emailSent = false;
  if (slot && existingClaim) {
    const [ev] = await db.select().from(signupEvents).where(eq(signupEvents.id, slot.eventId)).limit(1);
    const recipient = await resolveHouseholdRecipient(c.env.DB, householdId);
    if (recipient.email && ev) {
      const clsName = ev.classroomId
        ? (await db.select({ name: classrooms.name }).from(classrooms).where(eq(classrooms.id, ev.classroomId)).limit(1))[0]?.name ?? "Classroom"
        : "Whole School";
      const result = await sendSignupEmail(c.env, {
        kind: "CANCELLED",
        to: recipient.email,
        familyName: recipient.familyName,
        eventTitle: ev.title,
        category: ev.category,
        classroomName: clsName,
        eventDate: ev.eventDate,
        slotLabel: slot.label,
      });
      emailSent = result.sent;
    }
  }

  return c.json({ ok: true, emailSent });
});

phase2.post("/signups/:eventId/remind", async (c) => {
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }
  const eventId = c.req.param("eventId");
  const body = (await c.req.json().catch(() => ({}))) as { mode?: string };
  const mode = (body.mode ?? "SIGNED_UP").toUpperCase() === "UNSIGNED" ? "UNSIGNED" : "SIGNED_UP";

  const db = drizzle(c.env.DB);
  const [ev] = await db.select().from(signupEvents).where(eq(signupEvents.id, eventId)).limit(1);
  if (!ev) return c.json({ error: "Signup event not found" }, 404);

  const [slots, allClaims, clsRows, studentRows] = await Promise.all([
    db.select().from(signupSlots).where(eq(signupSlots.eventId, eventId)),
    db.select().from(signupClaims),
    db.select().from(classrooms),
    db.select().from(students),
  ]);

  const clsName = ev.classroomId
    ? clsRows.find((r) => r.id === ev.classroomId)?.name ?? "Classroom"
    : "Whole School";

  const slotMap = new Map(slots.map((s) => [s.id, s]));
  const eventClaims = allClaims.filter((cl) => slotMap.has(cl.slotId));

  let sentCount = 0;
  let failedCount = 0;
  let skippedNoEmail = 0;

  if (mode === "SIGNED_UP") {
    for (const cl of eventClaims) {
      const slot = slotMap.get(cl.slotId);
      const recipient = await resolveHouseholdRecipient(c.env.DB, cl.householdId);
      if (!recipient.email) {
        skippedNoEmail += 1;
        continue;
      }
      const res = await sendSignupEmail(c.env, {
        kind: "REMINDER",
        to: recipient.email,
        familyName: recipient.familyName,
        eventTitle: ev.title,
        category: ev.category,
        classroomName: clsName,
        eventDate: ev.eventDate,
        description: ev.description,
        slotLabel: slot?.label ?? null,
        notes: cl.notes,
      });
      if (res.sent) sentCount += 1;
      else failedCount += 1;
    }
    return c.json({ sentCount, failedCount, skippedNoEmail, totalTargets: eventClaims.length });
  }

  // UNSIGNED mode: notify active families in the target classroom (or whole school) who haven't claimed a slot yet
  const claimedHouseholdIds = new Set(eventClaims.map((cl) => cl.householdId));
  const targetHouseholdIds = new Set(
    studentRows
      .filter((s) => s.enrollmentStatus === "ACTIVE" && (!ev.classroomId || s.classroomId === ev.classroomId))
      .map((s) => s.householdId)
      .filter((hhId) => !claimedHouseholdIds.has(hhId))
  );

  for (const hhId of targetHouseholdIds) {
    const recipient = await resolveHouseholdRecipient(c.env.DB, hhId);
    if (!recipient.email) {
      skippedNoEmail += 1;
      continue;
    }
    const res = await sendSignupEmail(c.env, {
      kind: "UNSIGNED_REMINDER",
      to: recipient.email,
      familyName: recipient.familyName,
      eventTitle: ev.title,
      category: ev.category,
      classroomName: clsName,
      eventDate: ev.eventDate,
      description: ev.description,
    });
    if (res.sent) sentCount += 1;
    else failedCount += 1;
  }

  return c.json({ sentCount, failedCount, skippedNoEmail, totalTargets: targetHouseholdIds.size });
});

// ---------------------------------------------------------------------------
// Privacy-Safe Conference & TEKS Narrative Report Draft Generator (Staff Only)
// ---------------------------------------------------------------------------

phase2.post("/students/:id/report-draft", async (c) => {
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }
  const db = drizzle(c.env.DB);
  const studentId = c.req.param("id");

  const [stu] = await db.select().from(students).where(eq(students.id, studentId)).limit(1);
  if (!stu) return c.json({ error: "Student not found" }, 404);

  const [progressRows, curRows, linkRows, teksRows, obsLinkRows, obsRows] = await Promise.all([
    db.select().from(studentLessonProgress).where(eq(studentLessonProgress.studentId, studentId)),
    db.select().from(curriculumItems),
    db.select().from(lessonTeksLinks),
    db.select().from(teksStandards),
    db.select().from(observationStudents).where(eq(observationStudents.studentId, studentId)),
    db.select().from(observations).orderBy(desc(observations.observedAt)),
  ]);

  const curMap = new Map(curRows.map((i) => [i.id, i]));
  const teksMap = new Map(teksRows.map((t) => [t.id, t]));
  const obsIds = new Set(obsLinkRows.map((l) => l.observationId));
  const stuObs = obsRows.filter((o) => obsIds.has(o.id));

  const mastered = progressRows
    .filter((p) => p.status === "MASTERED")
    .map((p) => curMap.get(p.curriculumItemId)?.title)
    .filter((t): t is string => Boolean(t));
  const practicing = progressRows
    .filter((p) => p.status === "PRACTICED" || p.status === "PRESENTED")
    .map((p) => curMap.get(p.curriculumItemId)?.title)
    .filter((t): t is string => Boolean(t));

  const domainCounts = new Map<string, number>();
  for (const o of stuObs) {
    for (const d of safeJsonParse<string[]>(o.domainsJson, [])) {
      domainCounts.set(d, (domainCounts.get(d) ?? 0) + 1);
    }
  }
  const topDomains = Array.from(domainCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([d]) => d);

  const activeLessonIds = new Set(progressRows.map((p) => p.curriculumItemId));
  const touchedTeks = Array.from(
    new Set(
      linkRows
        .filter((l) => activeLessonIds.has(l.curriculumItemId))
        .map((l) => teksMap.get(l.teksStandardId)?.code)
        .filter((code): code is string => Boolean(code))
    )
  );

  const name = stu.preferredName ?? stu.firstName;
  const paragraphs: string[] = [];

  paragraphs.push(
    `It has been a joy guiding ${name} in our prepared Montessori environment. Across ${stuObs.length} recorded observation${stuObs.length === 1 ? "" : "s"}, ${name} has shown meaningful growth` +
      (topDomains.length > 0 ? ` especially in ${topDomains.join(", ")}.` : " in independence and classroom joy.")
  );

  if (mastered.length > 0) {
    paragraphs.push(
      `Works Mastered Independently (${mastered.length}): ${name} has demonstrated confident mastery with ${mastered.slice(0, 5).join(", ")}${mastered.length > 5 ? ", and more" : ""}. This reflects purposeful repetition, growing concentration, and pride in self-directed learning.`
    );
  }

  if (practicing.length > 0) {
    paragraphs.push(
      `Currently Exploring & Practicing (${practicing.length}): ${name} is actively engaged with ${practicing.slice(0, 5).join(", ")}${practicing.length > 5 ? ", and additional follow-up works" : ""}. Over the coming weeks, we will continue following ${name}'s readiness and interest at a calm, individualized pace.`
    );
  }

  if (touchedTeks.length > 0) {
    paragraphs.push(
      `Texas TEKS Alignment Summary: Through authentic, hands-on Montessori materials, ${name} has naturally engaged with ${touchedTeks.length} Texas standard${touchedTeks.length === 1 ? "" : "s"} (${touchedTeks.slice(0, 6).join(", ")}${touchedTeks.length > 6 ? ", etc." : ""}).`
    );
  }

  paragraphs.push(
    `Thank you for partnering with Forbes Academy Montessori. We look forward to celebrating ${name}'s continued curiosity and growth together during our conference!`
  );

  return c.json({
    draft: paragraphs.join("\n\n"),
    generatedAt: new Date().toISOString(),
    metrics: {
      masteredCount: mastered.length,
      practicingCount: practicing.length,
      observationCount: stuObs.length,
      teksCount: touchedTeks.length,
    },
  });
});

// ---------------------------------------------------------------------------
// Bulk Scope & Sequence Importer (CSV / Paste — Staff Only)
// ---------------------------------------------------------------------------

const ALLOWED_IMPORT_LAYERS = [
  "STANDARD_AMI",
  "STANDARD_NAMC",
  "FORBES_SHARED",
  "CUSTOM_STUDENT",
] as const;

phase2.post("/curriculum/import", async (c) => {
  if (c.get("user").role !== "ADMIN") {
    return c.json({ error: "Admin access required" }, 403);
  }

  const body = await c.req.json<{
    items?: Array<{
      title?: string;
      area?: string;
      album?: string;
      programId?: string | null;
      layer?: string;
      description?: string;
      parentFriendlySummary?: string;
    }>;
    defaults?: {
      area?: string;
      album?: string;
      programId?: string | null;
      layer?: string;
    };
  }>();

  const rawItems = body.items ?? [];
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return c.json({ error: "Provide at least one lesson item to import." }, 400);
  }
  if (rawItems.length > 2000) {
    return c.json({ error: "Please import up to 2,000 lessons at a time." }, 400);
  }

  const defaultArea = body.defaults?.area?.trim() || "Practical Life";
  const defaultAlbum = body.defaults?.album?.trim() || null;
  const defaultProgramId = body.defaults?.programId?.trim() || null;
  const defaultLayerRaw = (body.defaults?.layer ?? "FORBES_SHARED").toUpperCase();
  const defaultLayer = ALLOWED_IMPORT_LAYERS.includes(
    defaultLayerRaw as (typeof ALLOWED_IMPORT_LAYERS)[number]
  )
    ? defaultLayerRaw
    : "FORBES_SHARED";

  const db = drizzle(c.env.DB);
  const existingRows = await db
    .select({
      title: curriculumItems.title,
      area: curriculumItems.area,
      programId: curriculumItems.programId,
    })
    .from(curriculumItems);

  const dedupeKey = (title: string, area: string, programId: string | null) =>
    `${title.trim().toLowerCase()}|${area.trim().toLowerCase()}|${programId ?? ""}`;

  const seen = new Set(existingRows.map((r) => dedupeKey(r.title, r.area, r.programId)));
  const now = new Date().toISOString();
  const toInsert: D1PreparedStatement[] = [];
  let skippedDuplicates = 0;

  rawItems.forEach((raw, idx) => {
    const title = raw.title?.trim();
    if (!title) return;
    const area = raw.area?.trim() || defaultArea;
    const programId = raw.programId !== undefined ? raw.programId?.trim() || null : defaultProgramId;
    const key = dedupeKey(title, area, programId);
    if (seen.has(key)) {
      skippedDuplicates += 1;
      return;
    }
    seen.add(key);

    const layerRaw = (raw.layer ?? defaultLayer).toUpperCase();
    const layer = ALLOWED_IMPORT_LAYERS.includes(
      layerRaw as (typeof ALLOWED_IMPORT_LAYERS)[number]
    )
      ? layerRaw
      : defaultLayer;

    const album = raw.album?.trim() || defaultAlbum || `${area} Album`;
    const description = raw.description?.trim() || null;
    const parentFriendlySummary = raw.parentFriendlySummary?.trim() || null;

    toInsert.push(
      c.env.DB
        .prepare(
          "INSERT INTO curriculum_items (id, program_id, layer, area, album, title, description, parent_friendly_summary, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
        )
        .bind(createId("cur"), programId, layer, area, album, title, description, parentFriendlySummary, 100 + idx, now)
    );
  });

  // Insert in chunks of 50 to stay safely within D1 batch limits
  for (let i = 0; i < toInsert.length; i += 50) {
    await c.env.DB.batch(toInsert.slice(i, i + 50));
  }

  return c.json(
    {
      importedCount: toInsert.length,
      skippedDuplicates,
      totalReceived: rawItems.length,
    },
    201
  );
});

phase2.get("/curriculum/progress-grid", async (c) => {
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }
  const classroomId = c.req.query("classroomId")?.trim() || "";
  const db = drizzle(c.env.DB);

  const studentRows = classroomId
    ? await db
        .select({
          id: students.id,
          firstName: students.firstName,
          lastName: students.lastName,
          preferredName: students.preferredName,
          classroomId: students.classroomId,
        })
        .from(students)
        .where(and(eq(students.enrollmentStatus, "ACTIVE"), eq(students.classroomId, classroomId)))
        .orderBy(asc(students.firstName), asc(students.lastName))
    : await db
        .select({
          id: students.id,
          firstName: students.firstName,
          lastName: students.lastName,
          preferredName: students.preferredName,
          classroomId: students.classroomId,
        })
        .from(students)
        .where(eq(students.enrollmentStatus, "ACTIVE"))
        .orderBy(asc(students.firstName), asc(students.lastName));

  const studentIds = studentRows.map((s) => s.id);
  const progressRows =
    studentIds.length > 0
      ? await db
          .select({
            studentId: studentLessonProgress.studentId,
            curriculumItemId: studentLessonProgress.curriculumItemId,
            status: studentLessonProgress.status,
          })
          .from(studentLessonProgress)
          .where(inArray(studentLessonProgress.studentId, studentIds))
      : [];

  return c.json({
    students: studentRows.map((s) => ({
      id: s.id,
      firstName: s.firstName,
      lastName: s.lastName,
      preferredName: s.preferredName ?? s.firstName,
      classroomId: s.classroomId,
    })),
    progress: progressRows,
  });
});

phase2.post("/curriculum/bulk-update", async (c) => {
  if (c.get("user").role !== "ADMIN") {
    return c.json({ error: "Admin access required" }, 403);
  }

  const body = await c.req.json<{
    action?: "UPDATE" | "DELETE" | "REORDER";
    ids?: string[];
    orderedIds?: string[];
    layer?: string;
    area?: string;
    album?: string | null;
    programId?: string | null;
  }>();

  const action = (body.action ?? "UPDATE").toUpperCase();

  if (action === "REORDER") {
    const orderedIds = (body.orderedIds ?? []).map((id) => id.trim()).filter(Boolean);
    if (orderedIds.length === 0) {
      return c.json({ error: "orderedIds required" }, 400);
    }
    if (orderedIds.length > 500) {
      return c.json({ error: "Reorder up to 500 lessons at a time." }, 400);
    }
    const stmts = orderedIds.map((id, idx) =>
      c.env.DB.prepare("UPDATE curriculum_items SET sort_order = ? WHERE id = ?").bind(idx + 1, id)
    );
    for (let i = 0; i < stmts.length; i += 50) {
      await c.env.DB.batch(stmts.slice(i, i + 50));
    }
    return c.json({ ok: true, affectedCount: orderedIds.length });
  }

  const ids = (body.ids ?? []).map((id) => id.trim()).filter(Boolean);
  if (ids.length === 0) {
    return c.json({ error: "Select at least one lesson." }, 400);
  }
  if (ids.length > 500) {
    return c.json({ error: "Update up to 500 lessons at a time." }, 400);
  }

  if (action === "DELETE") {
    const stmts = ids.map((id) =>
      c.env.DB.prepare("DELETE FROM curriculum_items WHERE id = ?").bind(id)
    );
    for (let i = 0; i < stmts.length; i += 50) {
      await c.env.DB.batch(stmts.slice(i, i + 50));
    }
    return c.json({ ok: true, affectedCount: ids.length });
  }

  const sets: string[] = [];
  const params: Array<string | null> = [];

  if (body.layer !== undefined) {
    const layerUpper = body.layer.trim().toUpperCase();
    if (!ALLOWED_IMPORT_LAYERS.includes(layerUpper as (typeof ALLOWED_IMPORT_LAYERS)[number])) {
      return c.json({ error: "Invalid curriculum layer." }, 400);
    }
    sets.push("layer = ?");
    params.push(layerUpper);
  }
  if (body.area !== undefined && body.area.trim()) {
    sets.push("area = ?");
    params.push(body.area.trim());
  }
  if (body.album !== undefined) {
    sets.push("album = ?");
    params.push(body.album?.trim() || null);
  }
  if (body.programId !== undefined) {
    sets.push("program_id = ?");
    params.push(body.programId?.trim() || null);
  }

  if (sets.length === 0) {
    return c.json({ error: "Provide at least one field to update." }, 400);
  }

  const sql = `UPDATE curriculum_items SET ${sets.join(", ")} WHERE id = ?`;
  const stmts = ids.map((id) => c.env.DB.prepare(sql).bind(...params, id));
  for (let i = 0; i < stmts.length; i += 50) {
    await c.env.DB.batch(stmts.slice(i, i + 50));
  }

  return c.json({ ok: true, affectedCount: ids.length });
});

// ---------------------------------------------------------------------------
// Stylus Handwriting-to-Text OCR (Cloudflare Workers AI — Private Edge)
// ---------------------------------------------------------------------------

phase2.post("/ocr/handwriting", async (c) => {
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }

  if (!c.env.AI) {
    return c.json(
      {
        error:
          "Handwriting-to-text OCR requires the live Cloudflare Workers AI binding. You can still attach your handwritten note as an image.",
      },
      503
    );
  }

  const body = await c.req.json<{ imageDataUrl?: string }>();
  const dataUrl = body.imageDataUrl?.trim() ?? "";
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return c.json({ error: "Invalid image data URL." }, 400);
  }

  const base64 = match[2];
  if (base64.length > 7_000_000) {
    return c.json({ error: "Handwriting image is too large (max ~5 MB)." }, 400);
  }

  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }

  const extractAiText = (result: unknown): string => {
    if (typeof result === "string") return result.trim();
    if (result && typeof result === "object") {
      const obj = result as { response?: unknown; description?: unknown; text?: unknown };
      if (typeof obj.response === "string") return obj.response.trim();
      if (typeof obj.description === "string") return obj.description.trim();
      if (typeof obj.text === "string") return obj.text.trim();
    }
    return "";
  };

  const ocrPrompt =
    "Transcribe the handwritten classroom observation note in this image into clean, accurate plain text. Fix obvious spacing, keep the author's exact meaning, and return ONLY the transcribed text with no preamble or commentary.";
  const imageBytes = Array.from(bytes);

  const runLlamaVision = async () =>
    c.env.AI!.run("@cf/meta/llama-3.2-11b-vision-instruct", {
      prompt: ocrPrompt,
      image: imageBytes,
      max_tokens: 512,
    });

  let llamaErrMsg = "";
  try {
    let result: unknown;
    try {
      result = await runLlamaVision();
    } catch (firstErr) {
      const msg = firstErr instanceof Error ? firstErr.message : String(firstErr);
      // One-time automatic acceptance for Meta Llama 3.2 Vision license agreement (code 5016)
      if (/5016|agree|license/i.test(msg)) {
        await c.env.AI.run("@cf/meta/llama-3.2-11b-vision-instruct", { prompt: "agree" });
        result = await runLlamaVision();
      } else {
        throw firstErr;
      }
    }

    const text = extractAiText(result);
    if (text) return c.json({ text, model: "llama-3.2-11b-vision" });
  } catch (err) {
    llamaErrMsg = err instanceof Error ? err.message : String(err);
  }

  // Automatic fallback to LLaVA 1.5 if Llama 3.2 Vision is unavailable or errors
  try {
    const fallbackResult = await c.env.AI.run("@cf/llava-hf/llava-1.5-7b-hf", {
      prompt: ocrPrompt,
      image: imageBytes,
      max_tokens: 512,
    });
    const text = extractAiText(fallbackResult);
    if (!text) {
      return c.json({ error: "No handwriting text detected. Try writing slightly larger." }, 422);
    }
    return c.json({ text, model: "llava-1.5-7b" });
  } catch (fallbackErr) {
    const fallbackMsg = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
    return c.json(
      {
        error: `Handwriting conversion failed (${llamaErrMsg || fallbackMsg}). You can still attach your note as an image.`,
      },
      502
    );
  }
});

// ---------------------------------------------------------------------------
// Medication Schedules & Daily Administration Audit Log (Staff Only)
// ---------------------------------------------------------------------------

const TIME_HHMM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const WEEKDAY_CODES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"] as const;
const ALLOWED_MED_STATUSES: readonly MedicationLogStatus[] = [
  "GIVEN",
  "SKIPPED",
  "REFUSED",
  "ABSENT",
];

function isScheduledForDate(daysOfWeek: string, isoDate: string): boolean {
  const normalized = daysOfWeek.trim().toUpperCase();
  if (!normalized || normalized === "ALL") return true;
  const dt = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(dt.getTime())) return true;
  const code = WEEKDAY_CODES[dt.getUTCDay()];
  const parts = normalized.split(",").map((s) => s.trim());
  return parts.includes(code);
}

phase2.get("/medications/today", async (c) => {
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }

  const db = drizzle(c.env.DB);
  const classroomId = c.req.query("classroomId")?.trim() || null;
  const date = c.req.query("date")?.trim() || todayIsoDate();

  const [medRows, logRows, studentRows, clsRows] = await Promise.all([
    db
      .select()
      .from(studentMedications)
      .where(eq(studentMedications.active, true))
      .orderBy(asc(studentMedications.scheduledTime), asc(studentMedications.createdAt)),
    db.select().from(medicationLogs).where(eq(medicationLogs.date, date)),
    db.select().from(students),
    db.select().from(classrooms),
  ]);

  const studentMap = new Map(studentRows.map((s) => [s.id, s]));
  const clsMap = new Map(clsRows.map((cls) => [cls.id, cls]));
  const logMap = new Map(logRows.map((l) => [l.medicationId, l]));

  const items = medRows
    .filter((med) => {
      const stu = studentMap.get(med.studentId);
      if (!stu || stu.enrollmentStatus !== "ACTIVE") return false;
      if (classroomId && stu.classroomId !== classroomId) return false;
      return isScheduledForDate(med.daysOfWeek, date);
    })
    .map((med) => {
      const stu = studentMap.get(med.studentId)!;
      const cls = stu.classroomId ? clsMap.get(stu.classroomId) : null;
      const log = logMap.get(med.id);
      return {
        id: med.id,
        studentId: med.studentId,
        studentName: `${stu.preferredName ?? stu.firstName} ${stu.lastName}`,
        classroomId: stu.classroomId,
        classroomName: cls?.name ?? "Unassigned",
        medicationName: med.medicationName,
        dosage: med.dosage,
        scheduledTime: med.scheduledTime,
        daysOfWeek: med.daysOfWeek,
        instructions: med.instructions,
        active: med.active,
        createdBy: med.createdBy,
        createdAt: med.createdAt,
        log: log
          ? {
              medicationId: log.medicationId,
              date: log.date,
              status: log.status as MedicationLogStatus,
              administeredBy: log.administeredBy,
              administeredByName: log.administeredByName,
              administeredAt: log.administeredAt,
              notes: log.notes,
            }
          : null,
      };
    });

  return c.json({ date, medications: items });
});

phase2.get("/students/:id/medications", async (c) => {
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }

  const db = drizzle(c.env.DB);
  const studentId = c.req.param("id");
  const date = c.req.query("date")?.trim() || todayIsoDate();

  const [stu] = await db.select().from(students).where(eq(students.id, studentId)).limit(1);
  if (!stu) return c.json({ error: "Student not found" }, 404);

  const [medRows, logRows, clsRows] = await Promise.all([
    db
      .select()
      .from(studentMedications)
      .where(eq(studentMedications.studentId, studentId))
      .orderBy(desc(studentMedications.active), asc(studentMedications.scheduledTime)),
    db.select().from(medicationLogs).where(eq(medicationLogs.date, date)),
    db.select().from(classrooms),
  ]);

  const clsMap = new Map(clsRows.map((cls) => [cls.id, cls]));
  const logMap = new Map(logRows.map((l) => [l.medicationId, l]));

  const medications = medRows.map((med) => {
    const log = logMap.get(med.id);
    return {
      id: med.id,
      studentId: med.studentId,
      studentName: `${stu.preferredName ?? stu.firstName} ${stu.lastName}`,
      classroomId: stu.classroomId,
      classroomName: stu.classroomId ? clsMap.get(stu.classroomId)?.name ?? "Unassigned" : "Unassigned",
      medicationName: med.medicationName,
      dosage: med.dosage,
      scheduledTime: med.scheduledTime,
      daysOfWeek: med.daysOfWeek,
      instructions: med.instructions,
      active: med.active,
      createdBy: med.createdBy,
      createdAt: med.createdAt,
      log: log
        ? {
            medicationId: log.medicationId,
            date: log.date,
            status: log.status as MedicationLogStatus,
            administeredBy: log.administeredBy,
            administeredByName: log.administeredByName,
            administeredAt: log.administeredAt,
            notes: log.notes,
          }
        : null,
    };
  });

  return c.json({ date, medications });
});

phase2.post("/students/:id/medications", async (c) => {
  const user = c.get("user");
  if (user.role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }

  const db = drizzle(c.env.DB);
  const studentId = c.req.param("id");
  const [stu] = await db.select().from(students).where(eq(students.id, studentId)).limit(1);
  if (!stu) return c.json({ error: "Student not found" }, 404);

  const body = await c.req.json<{
    medicationName?: string;
    dosage?: string;
    scheduledTime?: string;
    daysOfWeek?: string;
    instructions?: string | null;
  }>();

  const medicationName = body.medicationName?.trim();
  const dosage = body.dosage?.trim();
  const scheduledTime = body.scheduledTime?.trim();
  if (!medicationName || !dosage || !scheduledTime) {
    return c.json(
      { error: "medicationName, dosage, and scheduledTime are required." },
      400
    );
  }
  if (!TIME_HHMM_REGEX.test(scheduledTime)) {
    return c.json({ error: "scheduledTime must be in 24-hour HH:MM format." }, 400);
  }

  const daysOfWeek = body.daysOfWeek?.trim().toUpperCase() || "MON,TUE,WED,THU,FRI";
  const instructions = body.instructions?.trim() || null;
  const id = createId("med");
  const now = new Date().toISOString();

  await db.insert(studentMedications).values({
    id,
    studentId,
    medicationName,
    dosage,
    scheduledTime,
    daysOfWeek,
    instructions,
    active: true,
    createdBy: user.fullName,
    createdAt: now,
  });

  return c.json(
    {
      medication: {
        id,
        studentId,
        studentName: `${stu.preferredName ?? stu.firstName} ${stu.lastName}`,
        classroomId: stu.classroomId,
        medicationName,
        dosage,
        scheduledTime,
        daysOfWeek,
        instructions,
        active: true,
        createdBy: user.fullName,
        createdAt: now,
        log: null,
      },
    },
    201
  );
});

phase2.patch("/medications/:id", async (c) => {
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }

  const db = drizzle(c.env.DB);
  const id = c.req.param("id");
  const [existing] = await db
    .select()
    .from(studentMedications)
    .where(eq(studentMedications.id, id))
    .limit(1);
  if (!existing) return c.json({ error: "Medication schedule not found" }, 404);

  const body = await c.req.json<{
    medicationName?: string;
    dosage?: string;
    scheduledTime?: string;
    daysOfWeek?: string;
    instructions?: string | null;
    active?: boolean;
  }>();

  const nextTime = body.scheduledTime !== undefined ? body.scheduledTime.trim() : existing.scheduledTime;
  if (!TIME_HHMM_REGEX.test(nextTime)) {
    return c.json({ error: "scheduledTime must be in 24-hour HH:MM format." }, 400);
  }

  const updated = {
    medicationName: body.medicationName?.trim() || existing.medicationName,
    dosage: body.dosage?.trim() || existing.dosage,
    scheduledTime: nextTime,
    daysOfWeek: body.daysOfWeek?.trim().toUpperCase() || existing.daysOfWeek,
    instructions:
      body.instructions !== undefined
        ? body.instructions?.trim() || null
        : existing.instructions,
    active: typeof body.active === "boolean" ? body.active : existing.active,
  };

  await db
    .update(studentMedications)
    .set(updated)
    .where(eq(studentMedications.id, id));

  return c.json({ medication: { ...existing, ...updated } });
});

phase2.post("/medications/:id/log", async (c) => {
  const user = c.get("user");
  if (user.role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }

  const db = drizzle(c.env.DB);
  const medicationId = c.req.param("id");
  const [med] = await db
    .select()
    .from(studentMedications)
    .where(eq(studentMedications.id, medicationId))
    .limit(1);
  if (!med) return c.json({ error: "Medication schedule not found" }, 404);

  const body = await c.req.json<{
    date?: string;
    status?: string;
    notes?: string | null;
  }>();

  const status = (body.status ?? "GIVEN").toUpperCase() as MedicationLogStatus;
  if (!ALLOWED_MED_STATUSES.includes(status)) {
    return c.json(
      { error: `Invalid status. Allowed: ${ALLOWED_MED_STATUSES.join(", ")}` },
      400
    );
  }

  const date = body.date?.trim() || todayIsoDate();
  const administeredAt = new Date().toISOString();
  const notes = body.notes?.trim() || null;

  await db
    .insert(medicationLogs)
    .values({
      medicationId,
      date,
      status,
      administeredBy: user.id,
      administeredByName: user.fullName,
      administeredAt,
      notes,
    })
    .onConflictDoUpdate({
      target: [medicationLogs.medicationId, medicationLogs.date],
      set: {
        status,
        administeredBy: user.id,
        administeredByName: user.fullName,
        administeredAt,
        notes,
      },
    });

  return c.json({
    log: {
      medicationId,
      date,
      status,
      administeredBy: user.id,
      administeredByName: user.fullName,
      administeredAt,
      notes,
    },
  });
});

// ---------------------------------------------------------------------------
// Admin Only: Daily Staff Sign-In & Usage Activity Report
// ---------------------------------------------------------------------------

function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function computeStaffActivity(d1: D1Database, targetDate: string) {
  const db = drizzle(d1);

  // Build YYYY-MM-DD set for last 7 days (Central Time)
  const last7Dates = new Set<string>();
  const base = new Date(`${targetDate}T12:00:00Z`);
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(base.getTime() - i * 86_400_000);
    last7Dates.add(centralIsoDate(d));
  }

  const [
    staffRows,
    clsRows,
    studentRows,
    loginRows,
    obsRows,
    mediaRows,
    progressRows,
    nnRows,
    nnLogRows,
    attRows,
    careRows,
    activeMedRows,
    medLogRows,
    msgRows,
  ] = await Promise.all([
    db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        role: users.role,
        defaultClassroomId: users.defaultClassroomId,
        active: users.active,
      })
      .from(users)
      .where(and(eq(users.active, true), or(eq(users.role, "GUIDE"), eq(users.role, "ADMIN"))))
      .orderBy(asc(users.role), asc(users.fullName)),
    db.select().from(classrooms),
    db.select().from(students),
    db.select().from(staffLoginLogs).orderBy(desc(staffLoginLogs.loggedInAt)),
    db.select().from(observations).orderBy(desc(observations.createdAt)),
    db.select().from(mediaAssets),
    db.select().from(studentLessonProgress),
    db.select().from(dailyNonNegotiables),
    db.select().from(dailyNonNegotiableLogs).where(eq(dailyNonNegotiableLogs.date, targetDate)),
    db.select().from(attendanceLogs).where(eq(attendanceLogs.date, targetDate)),
    db.select().from(careLogs).where(eq(careLogs.date, targetDate)),
    db.select().from(studentMedications).where(eq(studentMedications.active, true)),
    db.select().from(medicationLogs).where(eq(medicationLogs.date, targetDate)),
    db.select().from(messages).orderBy(desc(messages.createdAt)),
  ]);

  const clsMap = new Map(clsRows.map((cls) => [cls.id, cls]));
  const studentMap = new Map(studentRows.map((s) => [s.id, s]));
  const userMap = new Map(staffRows.map((u) => [u.id, u]));
  const nnMap = new Map(nnRows.map((n) => [n.id, n]));
  const medMap = new Map(activeMedRows.map((m) => [m.id, m]));

  const isTargetDateIso = (iso: string | null | undefined) => {
    if (!iso) return false;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return false;
    return centralIsoDate(d) === targetDate;
  };

  const obsTodayAll = obsRows.filter((o) => isTargetDateIso(o.createdAt));
  const mediaTodayAll = mediaRows.filter((m) => isTargetDateIso(m.createdAt));
  const progressTodayAll = progressRows.filter((p) => isTargetDateIso(p.updatedAt));
  const msgTodayStaff = msgRows.filter(
    (m) => (m.senderRole === "GUIDE" || m.senderRole === "ADMIN") && isTargetDateIso(m.createdAt)
  );
  const medsScheduledToday = activeMedRows.filter((m) =>
    isScheduledForDate(m.daysOfWeek, targetDate)
  );

  const staff = staffRows.map((member) => {
    const memberLoginsToday = loginRows.filter(
      (l) => l.userId === member.id && l.loginDate === targetDate
    );
    const daysLast7 = new Set(
      loginRows
        .filter((l) => l.userId === member.id && last7Dates.has(l.loginDate))
        .map((l) => l.loginDate)
    );
    const firstToday = memberLoginsToday.length
      ? memberLoginsToday[memberLoginsToday.length - 1].loggedInAt
      : null;
    const lastToday = memberLoginsToday.length ? memberLoginsToday[0].loggedInAt : null;

    const memberObs = obsTodayAll.filter((o) => o.authorId === member.id);
    const publishedToday = memberObs.filter((o) => o.visibility === "PUBLISHED").length;
    const draftsToday = memberObs.filter((o) => o.visibility === "DRAFT_PARENTS").length;

    const mediaToday = mediaTodayAll.filter(
      (m) => m.uploadedBy === member.id || m.uploadedBy === member.fullName
    ).length;
    const nnToday = nnLogRows.filter((n) => n.completedBy === member.id).length;
    const careToday = careRows.filter(
      (r) => r.loggedBy === member.fullName || r.loggedBy === member.id
    ).length;
    const medsToday = medLogRows.filter((m) => m.administeredBy === member.id).length;
    const msgsToday = msgTodayStaff.filter((m) => m.senderUserId === member.id).length;

    const clsStudents = member.defaultClassroomId
      ? studentRows.filter((s) => s.classroomId === member.defaultClassroomId)
      : [];
    const clsStudentIds = new Set(clsStudents.map((s) => s.id));
    const clsAttendanceCount = attRows.filter((a) => clsStudentIds.has(a.studentId)).length;
    const clsLessonUpdatesToday = progressTodayAll.filter((p) =>
      clsStudentIds.has(p.studentId)
    ).length;

    return {
      id: member.id,
      fullName: member.fullName,
      email: member.email,
      role: member.role as UserRole,
      defaultClassroomId: member.defaultClassroomId ?? null,
      defaultClassroomName: member.defaultClassroomId
        ? clsMap.get(member.defaultClassroomId)?.name ?? "Unknown"
        : "Not assigned",
      loggedInToday: memberLoginsToday.length > 0,
      firstLoginToday: firstToday,
      lastLoginToday: lastToday,
      loginCountToday: memberLoginsToday.length,
      daysLoggedInLast7: daysLast7.size,
      observationsToday: memberObs.length,
      publishedToday,
      draftsToday,
      mediaToday,
      nonNegotiablesToday: nnToday,
      careLogsToday: careToday,
      medicationsLoggedToday: medsToday,
      messagesToday: msgsToday,
      classroomStudentCount: clsStudents.length,
      classroomAttendanceCount: clsAttendanceCount,
      classroomLessonUpdatesToday: clsLessonUpdatesToday,
    };
  });

  const activeGuides = staff.filter((s) => s.role === "GUIDE").length;
  const guidesSignedInToday = staff.filter((s) => s.role === "GUIDE" && s.loggedInToday).length;

  const schoolTotals = {
    activeGuides,
    guidesSignedInToday,
    observationsToday: obsTodayAll.length,
    publishedObservationsToday: obsTodayAll.filter((o) => o.visibility === "PUBLISHED").length,
    draftObservationsWaiting: obsRows.filter((o) => o.visibility === "DRAFT_PARENTS").length,
    mediaUploadedToday: mediaTodayAll.length,
    lessonUpdatesToday: progressTodayAll.length,
    attendanceCheckedToday: attRows.length,
    totalStudents: studentRows.length,
    careLogsToday: careRows.length,
    medicationsLoggedToday: medLogRows.length,
    medicationsScheduledToday: medsScheduledToday.length,
    parentMessagesToday: msgTodayStaff.length,
  };

  type FeedEvent = {
    id: string;
    type: "LOGIN" | "OBSERVATION" | "CHECKLIST" | "CARE_LOG" | "MEDICATION" | "MESSAGE";
    actorId: string;
    actorName: string;
    classroomName: string;
    summary: string;
    badge: string;
    timestamp: string;
  };

  const events: FeedEvent[] = [];

  for (const l of loginRows.filter((row) => row.loginDate === targetDate)) {
    events.push({
      id: `ev-login-${l.id}`,
      type: "LOGIN",
      actorId: l.userId,
      actorName: l.userName,
      classroomName: l.classroomId
        ? clsMap.get(l.classroomId)?.name ?? "Unassigned"
        : "All Classrooms",
      summary: `Signed in for the day (${l.userRole})`,
      badge: "Sign-In",
      timestamp: l.loggedInAt,
    });
  }

  for (const o of obsTodayAll) {
    const author = userMap.get(o.authorId);
    const snippet = o.body.length > 90 ? `${o.body.slice(0, 90)}…` : o.body;
    events.push({
      id: `ev-obs-${o.id}`,
      type: "OBSERVATION",
      actorId: o.authorId,
      actorName: author?.fullName ?? o.authorId,
      classroomName: o.classroomId ? clsMap.get(o.classroomId)?.name ?? "Classroom" : "School",
      summary: snippet,
      badge:
        o.visibility === "PUBLISHED"
          ? "Published"
          : o.visibility === "DRAFT_PARENTS"
          ? "Draft"
          : "Internal",
      timestamp: o.createdAt,
    });
  }

  for (const n of nnLogRows) {
    const item = nnMap.get(n.itemId);
    events.push({
      id: `ev-nn-${n.itemId}-${n.date}`,
      type: "CHECKLIST",
      actorId: n.completedBy,
      actorName: n.completedByName,
      classroomName: item?.classroomId
        ? clsMap.get(item.classroomId)?.name ?? "Classroom"
        : "All Classrooms",
      summary: `Completed: ${item?.title ?? "Daily non-negotiable"}`,
      badge: item?.category ?? "Checklist",
      timestamp: n.completedAt,
    });
  }

  for (const r of careRows) {
    const stu = studentMap.get(r.studentId);
    const actor = staffRows.find((u) => u.fullName === r.loggedBy || u.id === r.loggedBy);
    events.push({
      id: `ev-care-${r.id}`,
      type: "CARE_LOG",
      actorId: actor?.id ?? r.loggedBy,
      actorName: r.loggedBy,
      classroomName: stu?.classroomId
        ? clsMap.get(stu.classroomId)?.name ?? "Classroom"
        : "Classroom",
      summary: `${stu ? stu.preferredName ?? stu.firstName : "Student"}: ${r.summary}`,
      badge: r.category.replace("_", " "),
      timestamp: r.loggedAt,
    });
  }

  for (const m of medLogRows) {
    const med = medMap.get(m.medicationId);
    const stu = med ? studentMap.get(med.studentId) : null;
    events.push({
      id: `ev-med-${m.medicationId}-${m.date}`,
      type: "MEDICATION",
      actorId: m.administeredBy,
      actorName: m.administeredByName,
      classroomName: stu?.classroomId
        ? clsMap.get(stu.classroomId)?.name ?? "Classroom"
        : "Classroom",
      summary: `${stu ? stu.preferredName ?? stu.firstName : "Student"} — ${med?.medicationName ?? "Medication"} (${m.status})`,
      badge: m.status,
      timestamp: m.administeredAt,
    });
  }

  for (const msg of msgTodayStaff) {
    const snippet = msg.body.length > 90 ? `${msg.body.slice(0, 90)}…` : msg.body;
    events.push({
      id: `ev-msg-${msg.id}`,
      type: "MESSAGE",
      actorId: msg.senderUserId,
      actorName: msg.senderName,
      classroomName: "Parent Thread",
      summary: snippet,
      badge: "Message",
      timestamp: msg.createdAt,
    });
  }

  events.sort((a, b) => (a.timestamp < b.timestamp ? 1 : a.timestamp > b.timestamp ? -1 : 0));

  const recentLogins = loginRows.slice(0, 20).map((l) => ({
    id: l.id,
    userId: l.userId,
    userName: l.userName,
    userRole: l.userRole as UserRole,
    classroomName: l.classroomId ? clsMap.get(l.classroomId)?.name ?? "Unassigned" : "All Classrooms",
    loginDate: l.loginDate,
    loggedInAt: l.loggedInAt,
  }));

  return {
    date: targetDate,
    schoolTotals,
    staff,
    liveFeed: events.slice(0, 40),
    recentLogins,
  };
}

phase2.get("/admin/staff-activity", async (c) => {
  if (c.get("user").role !== "ADMIN") {
    return c.json({ error: "Admin access required" }, 403);
  }
  const targetDate = c.req.query("date")?.trim() || centralIsoDate();
  const report = await computeStaffActivity(c.env.DB, targetDate);
  return c.json(report);
});

phase2.get("/admin/staff-activity.csv", async (c) => {
  if (c.get("user").role !== "ADMIN") {
    return c.json({ error: "Admin access required" }, 403);
  }
  const targetDate = c.req.query("date")?.trim() || centralIsoDate();
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(targetDate) ? targetDate : centralIsoDate();
  const report = await computeStaffActivity(c.env.DB, safeDate);

  const headers = [
    "Date (CT)",
    "Staff Name",
    "Email",
    "Role",
    "Home Classroom",
    "Signed In Today",
    "First Sign-In (CT)",
    "Sign-In Count",
    "Days Active (Last 7d)",
    "Observations Today",
    "Published Observations",
    "Draft Observations",
    "Media Uploaded",
    "Non-Negotiables Completed",
    "Attendance Checked",
    "Classroom Students",
    "Lesson Updates",
    "Care Logs",
    "Medications Logged",
    "Parent Messages Sent",
  ];

  const fmtCt = (iso: string | null) =>
    iso
      ? new Date(iso).toLocaleTimeString("en-US", {
          timeZone: "America/Chicago",
          hour: "numeric",
          minute: "2-digit",
        })
      : "";

  const lines = [headers.map(csvEscape).join(",")];
  for (const s of report.staff) {
    lines.push(
      [
        safeDate,
        s.fullName,
        s.email,
        s.role,
        s.defaultClassroomName,
        s.loggedInToday ? "Yes" : "No",
        fmtCt(s.firstLoginToday),
        s.loginCountToday,
        s.daysLoggedInLast7,
        s.observationsToday,
        s.publishedToday,
        s.draftsToday,
        s.mediaToday,
        s.nonNegotiablesToday,
        s.classroomAttendanceCount,
        s.classroomStudentCount,
        s.classroomLessonUpdatesToday,
        s.careLogsToday,
        s.medicationsLoggedToday,
        s.messagesToday,
      ]
        .map(csvEscape)
        .join(",")
    );
  }

  return new Response(lines.join("\r\n") + "\r\n", {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="forbes-lead-activity-${safeDate}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});

// ---------------------------------------------------------------------------
// In-App Lead & Staff Feedback Tracker (Staff Only)
// ---------------------------------------------------------------------------

phase2.get("/feedback", async (c) => {
  const user = c.get("user");
  if (user.role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }

  const db = drizzle(c.env.DB);
  const rows =
    user.role === "ADMIN"
      ? await db.select().from(appFeedback).orderBy(desc(appFeedback.createdAt))
      : await db
          .select()
          .from(appFeedback)
          .where(eq(appFeedback.userId, user.id))
          .orderBy(desc(appFeedback.createdAt));

  const openCount = rows.filter((r) => r.status === "OPEN").length;
  return c.json({ feedback: rows, openCount });
});

phase2.post("/feedback", async (c) => {
  const user = c.get("user");
  if (user.role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }

  const body = await c.req.json<{
    category?: string;
    title?: string;
    details?: string;
    pageContext?: string;
    classroomId?: string | null;
  }>();

  const title = body.title?.trim();
  const details = body.details?.trim();
  if (!title || !details) {
    return c.json({ error: "Please include both a short title and details." }, 400);
  }

  const rawCat = (body.category ?? "IDEA").toUpperCase();
  const category = (FEEDBACK_CATEGORIES as readonly string[]).includes(rawCat)
    ? (rawCat as FeedbackCategory)
    : "IDEA";

  const id = createId("fb");
  const now = new Date().toISOString();
  const entry = {
    id,
    userId: user.id,
    userName: user.fullName,
    userRole: user.role,
    classroomId: body.classroomId?.trim() || null,
    pageContext: body.pageContext?.trim() || "General",
    category,
    title,
    details,
    status: "OPEN" as FeedbackStatus,
    adminNotes: null,
    createdAt: now,
    updatedAt: now,
  };

  await drizzle(c.env.DB).insert(appFeedback).values(entry);
  return c.json({ feedback: entry }, 201);
});

phase2.patch("/feedback/:id", async (c) => {
  if (c.get("user").role !== "ADMIN") {
    return c.json({ error: "Admin access required" }, 403);
  }

  const id = c.req.param("id");
  const db = drizzle(c.env.DB);
  const [existing] = await db.select().from(appFeedback).where(eq(appFeedback.id, id)).limit(1);
  if (!existing) return c.json({ error: "Feedback entry not found" }, 404);

  const body = await c.req.json<{ status?: string; adminNotes?: string | null }>();
  const nextStatus =
    body.status && (FEEDBACK_STATUSES as readonly string[]).includes(body.status.toUpperCase())
      ? (body.status.toUpperCase() as FeedbackStatus)
      : (existing.status as FeedbackStatus);
  const nextNotes =
    body.adminNotes !== undefined ? body.adminNotes?.trim() || null : existing.adminNotes;
  const now = new Date().toISOString();

  await db
    .update(appFeedback)
    .set({ status: nextStatus, adminNotes: nextNotes, updatedAt: now })
    .where(eq(appFeedback.id, id));

  return c.json({
    feedback: { ...existing, status: nextStatus, adminNotes: nextNotes, updatedAt: now },
  });
});

// ---------------------------------------------------------------------------
// Observation Visibility Update (1-Tap Publish / Move to Internal)
// ---------------------------------------------------------------------------

phase2.patch("/observations/:id", async (c) => {
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }

  const id = c.req.param("id");
  const body = await c.req.json<{ visibility?: string }>();
  const rawVis = (body.visibility ?? "").toUpperCase();
  if (!(OBSERVATION_VISIBILITIES as readonly string[]).includes(rawVis)) {
    return c.json(
      { error: `Invalid visibility. Expected one of: ${OBSERVATION_VISIBILITIES.join(", ")}` },
      400
    );
  }
  const visibility = rawVis as ObservationVisibility;

  const db = drizzle(c.env.DB);
  const [existing] = await db
    .select({ id: observations.id })
    .from(observations)
    .where(eq(observations.id, id))
    .limit(1);
  if (!existing) {
    return c.json({ error: "Observation not found" }, 404);
  }

  const now = new Date().toISOString();
  await db
    .update(observations)
    .set({ visibility, updatedAt: now })
    .where(eq(observations.id, id));

  return c.json({ observation: { id, visibility, updatedAt: now } });
});

// ---------------------------------------------------------------------------
// Longitudinal Student Lifecycle, Enrollment History & Archives (Staff Only)
// ---------------------------------------------------------------------------

const ALLOWED_STUDENT_STATUSES = ["ACTIVE", "ALUMNI", "WITHDRAWN", "ARCHIVED"] as const;
type StudentLifecycleStatus = (typeof ALLOWED_STUDENT_STATUSES)[number];

function slugifyFilename(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "student"
  );
}

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value).replace(/\r?\n/g, " ");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

phase2.patch("/students/:id/status", async (c) => {
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }

  const studentId = c.req.param("id");
  const body = await c.req.json<{
    enrollmentStatus?: string;
    endDate?: string;
    note?: string;
  }>();

  const rawStatus = (body.enrollmentStatus ?? "").toUpperCase();
  if (!(ALLOWED_STUDENT_STATUSES as readonly string[]).includes(rawStatus)) {
    return c.json(
      { error: `Invalid enrollmentStatus. Expected one of: ${ALLOWED_STUDENT_STATUSES.join(", ")}` },
      400
    );
  }
  const enrollmentStatus = rawStatus as StudentLifecycleStatus;

  const db = drizzle(c.env.DB);
  const [existing] = await db
    .select()
    .from(students)
    .where(eq(students.id, studentId))
    .limit(1);
  if (!existing) {
    return c.json({ error: "Student not found" }, 404);
  }

  const now = new Date().toISOString();
  const effectiveEndDate = body.endDate?.trim() || todayIsoDate();

  await db
    .update(students)
    .set({ enrollmentStatus, updatedAt: now })
    .where(eq(students.id, studentId));

  if (enrollmentStatus !== "ACTIVE") {
    const activeEnrollments = await db
      .select()
      .from(studentEnrollments)
      .where(
        and(eq(studentEnrollments.studentId, studentId), eq(studentEnrollments.status, "ACTIVE"))
      );
    const nextEnrollmentStatus = enrollmentStatus === "ALUMNI" ? "COMPLETED" : "WITHDRAWN";
    for (const row of activeEnrollments) {
      const nextNotes = body.note?.trim()
        ? row.notes
          ? `${row.notes} | ${body.note.trim()}`
          : body.note.trim()
        : row.notes;
      await db
        .update(studentEnrollments)
        .set({
          endDate: row.endDate || effectiveEndDate,
          status: nextEnrollmentStatus,
          notes: nextNotes,
        })
        .where(eq(studentEnrollments.id, row.id));
    }
  }

  return c.json({ student: { id: studentId, enrollmentStatus } });
});

phase2.get("/students/:id/enrollments", async (c) => {
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }

  const studentId = c.req.param("id");
  const db = drizzle(c.env.DB);
  const [existing] = await db
    .select({ id: students.id })
    .from(students)
    .where(eq(students.id, studentId))
    .limit(1);
  if (!existing) {
    return c.json({ error: "Student not found" }, 404);
  }

  const [rows, clsRows, progRows] = await Promise.all([
    db
      .select()
      .from(studentEnrollments)
      .where(eq(studentEnrollments.studentId, studentId))
      .orderBy(desc(studentEnrollments.schoolYear), desc(studentEnrollments.createdAt)),
    db.select().from(classrooms),
    db.select().from(programs),
  ]);

  const clsMap = new Map(clsRows.map((cls) => [cls.id, cls]));
  const progMap = new Map(progRows.map((p) => [p.id, p]));

  const enrollments = rows.map((row) => {
    const cls = row.classroomId ? clsMap.get(row.classroomId) ?? null : null;
    const progId = row.programId ?? cls?.programId ?? null;
    const prog = progId ? progMap.get(progId) ?? null : null;
    return {
      id: row.id,
      studentId: row.studentId,
      schoolYear: row.schoolYear,
      classroomId: row.classroomId,
      classroomName: cls?.name ?? "Unassigned",
      programId: progId,
      programName: prog?.name ?? "Unassigned",
      startDate: row.startDate,
      endDate: row.endDate,
      status: row.status,
      notes: row.notes,
      createdAt: row.createdAt,
    };
  });

  return c.json({ enrollments });
});

phase2.post("/students/:id/enrollments", async (c) => {
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }

  const studentId = c.req.param("id");
  const body = await c.req.json<{
    schoolYear?: string;
    classroomId?: string | null;
    startDate?: string | null;
    endDate?: string | null;
    status?: string;
    notes?: string | null;
    setAsCurrentClassroom?: boolean;
  }>();

  const schoolYear = body.schoolYear?.trim();
  if (!schoolYear) {
    return c.json({ error: "School year is required (e.g. 2026-2027)." }, 400);
  }

  const db = drizzle(c.env.DB);
  const [stu] = await db
    .select()
    .from(students)
    .where(eq(students.id, studentId))
    .limit(1);
  if (!stu) {
    return c.json({ error: "Student not found" }, 404);
  }

  const classroomId = body.classroomId?.trim() || null;
  let programId: string | null = null;
  let classroomName = "Unassigned";
  let programName = "Unassigned";

  if (classroomId) {
    const [cls] = await db
      .select()
      .from(classrooms)
      .where(eq(classrooms.id, classroomId))
      .limit(1);
    if (cls) {
      programId = cls.programId;
      classroomName = cls.name;
      const [prog] = await db
        .select()
        .from(programs)
        .where(eq(programs.id, cls.programId))
        .limit(1);
      if (prog) programName = prog.name;
    }
  }

  const allowedEnrollmentStatuses = ["ACTIVE", "COMPLETED", "PROMOTED", "WITHDRAWN"];
  const rawStatus = (body.status ?? "ACTIVE").toUpperCase();
  const status = allowedEnrollmentStatuses.includes(rawStatus) ? rawStatus : "ACTIVE";
  const now = new Date().toISOString();
  const shouldUpdateCurrent = body.setAsCurrentClassroom !== false && Boolean(classroomId);

  if (shouldUpdateCurrent) {
    const priorActives = await db
      .select()
      .from(studentEnrollments)
      .where(
        and(eq(studentEnrollments.studentId, studentId), eq(studentEnrollments.status, "ACTIVE"))
      );
    for (const row of priorActives) {
      await db
        .update(studentEnrollments)
        .set({ status: "PROMOTED", endDate: row.endDate || body.startDate?.trim() || todayIsoDate() })
        .where(eq(studentEnrollments.id, row.id));
    }

    await db
      .update(students)
      .set({
        classroomId,
        enrollmentStatus: status === "ACTIVE" ? "ACTIVE" : stu.enrollmentStatus,
        updatedAt: now,
      })
      .where(eq(students.id, studentId));
  }

  const id = createId("enr");
  const record = {
    id,
    studentId,
    schoolYear,
    classroomId,
    programId,
    startDate: body.startDate?.trim() || null,
    endDate: body.endDate?.trim() || null,
    status,
    notes: body.notes?.trim() || null,
    createdAt: now,
  };

  await db.insert(studentEnrollments).values(record);

  return c.json(
    {
      enrollment: {
        ...record,
        classroomName,
        programName,
      },
    },
    201
  );
});

async function buildStudentArchivePayload(d1: D1Database, studentId: string) {
  const db = drizzle(d1);
  const [stu] = await db.select().from(students).where(eq(students.id, studentId)).limit(1);
  if (!stu) return null;

  const [
    householdRows,
    clsRows,
    progRows,
    enrollmentRows,
    progressRows,
    curRows,
    teksRows,
    teksLinkRows,
    obsLinks,
    allObs,
    allMedia,
    attRows,
    careRows,
    medRows,
    medLogRows,
  ] = await Promise.all([
    db.select().from(households).where(eq(households.id, stu.householdId)).limit(1),
    db.select().from(classrooms),
    db.select().from(programs),
    db
      .select()
      .from(studentEnrollments)
      .where(eq(studentEnrollments.studentId, studentId))
      .orderBy(desc(studentEnrollments.schoolYear), desc(studentEnrollments.createdAt)),
    db.select().from(studentLessonProgress).where(eq(studentLessonProgress.studentId, studentId)),
    db.select().from(curriculumItems),
    db.select().from(teksStandards),
    db.select().from(lessonTeksLinks),
    db.select().from(observationStudents).where(eq(observationStudents.studentId, studentId)),
    db.select().from(observations).orderBy(desc(observations.observedAt)),
    db.select().from(mediaAssets),
    db
      .select()
      .from(attendanceLogs)
      .where(eq(attendanceLogs.studentId, studentId))
      .orderBy(desc(attendanceLogs.date)),
    db
      .select()
      .from(careLogs)
      .where(eq(careLogs.studentId, studentId))
      .orderBy(desc(careLogs.loggedAt)),
    db.select().from(studentMedications).where(eq(studentMedications.studentId, studentId)),
    db.select().from(medicationLogs).orderBy(desc(medicationLogs.date)),
  ]);

  const clsMap = new Map(clsRows.map((c) => [c.id, c]));
  const progMap = new Map(progRows.map((p) => [p.id, p]));
  const curMap = new Map(curRows.map((item) => [item.id, item]));
  const teksMap = new Map(teksRows.map((t) => [t.id, t]));
  const household = householdRows[0] ?? null;
  const currentClassroom = stu.classroomId ? clsMap.get(stu.classroomId) ?? null : null;
  const currentProgram = currentClassroom ? progMap.get(currentClassroom.programId) ?? null : null;

  const teksByLesson = new Map<string, Array<{ code: string; subject: string; gradeBand: string; description: string }>>();
  for (const link of teksLinkRows) {
    const t = teksMap.get(link.teksStandardId);
    if (!t) continue;
    const list = teksByLesson.get(link.curriculumItemId) ?? [];
    list.push({ code: t.code, subject: t.subject, gradeBand: t.gradeBand, description: t.description });
    teksByLesson.set(link.curriculumItemId, list);
  }

  const lessonMastery = progressRows.map((p) => {
    const lesson = curMap.get(p.curriculumItemId);
    return {
      curriculumItemId: p.curriculumItemId,
      area: lesson?.area ?? "Unassigned",
      album: lesson?.album ?? null,
      title: lesson?.title ?? p.curriculumItemId,
      layer: lesson?.layer ?? null,
      status: p.status,
      lastPresentedAt: p.lastPresentedAt,
      masteredAt: p.masteredAt,
      guideNotes: p.guideNotes,
      teks: teksByLesson.get(p.curriculumItemId) ?? [],
      updatedAt: p.updatedAt,
    };
  });

  // Aggregate TEKS coverage
  const teksStatusMap = new Map<
    string,
    { code: string; subject: string; gradeBand: string; strand: string | null; description: string; status: string; lessons: string[] }
  >();
  for (const p of progressRows) {
    const lesson = curMap.get(p.curriculumItemId);
    const linked = teksByLesson.get(p.curriculumItemId) ?? [];
    for (const t of linked) {
      const existing = teksStatusMap.get(t.code) ?? {
        code: t.code,
        subject: t.subject,
        gradeBand: t.gradeBand,
        strand: teksRows.find((x) => x.code === t.code)?.strand ?? null,
        description: t.description,
        status: "PLANNED",
        lessons: [],
      };
      if (lesson) existing.lessons.push(`${lesson.title} (${p.status})`);
      if (p.status === "MASTERED") existing.status = "MASTERED";
      else if (existing.status !== "MASTERED" && (p.status === "PRESENTED" || p.status === "PRACTICED")) {
        existing.status = "IN_PROGRESS";
      }
      teksStatusMap.set(t.code, existing);
    }
  }

  const obsIdSet = new Set(obsLinks.map((l) => l.observationId));
  const mediaByObs = new Map<string, Array<{ id: string; mediaType: string; mimeType: string; caption: string | null; r2Key: string; createdAt: string }>>();
  for (const m of allMedia) {
    if (!m.observationId || !obsIdSet.has(m.observationId)) continue;
    const list = mediaByObs.get(m.observationId) ?? [];
    list.push({
      id: m.id,
      mediaType: m.mediaType,
      mimeType: m.mimeType,
      caption: m.caption,
      r2Key: m.r2Key,
      createdAt: m.createdAt,
    });
    mediaByObs.set(m.observationId, list);
  }

  const studentObservations = allObs
    .filter((o) => obsIdSet.has(o.id))
    .map((o) => {
      const lesson = o.curriculumItemId ? curMap.get(o.curriculumItemId) : null;
      const cls = o.classroomId ? clsMap.get(o.classroomId) : null;
      return {
        id: o.id,
        observedAt: o.observedAt,
        classroom: cls?.name ?? null,
        lessonTitle: lesson?.title ?? null,
        domains: safeJsonParse<string[]>(o.domainsJson, []),
        visibility: o.visibility,
        body: o.body,
        authorId: o.authorId,
        media: mediaByObs.get(o.id) ?? [],
      };
    });

  const medIdSet = new Set(medRows.map((m) => m.id));
  const medMap = new Map(medRows.map((m) => [m.id, m]));
  const medicationAuditLogs = medLogRows
    .filter((l) => medIdSet.has(l.medicationId))
    .map((l) => ({
      date: l.date,
      medicationName: medMap.get(l.medicationId)?.medicationName ?? l.medicationId,
      dosage: medMap.get(l.medicationId)?.dosage ?? "",
      status: l.status,
      administeredByName: l.administeredByName,
      administeredAt: l.administeredAt,
      notes: l.notes,
    }));

  const attendanceSummary = attRows.reduce(
    (acc, row) => {
      acc.totalDays += 1;
      if (row.status === "PRESENT") acc.present += 1;
      else if (row.status === "ABSENT") acc.absent += 1;
      else if (row.status === "LATE") acc.late += 1;
      else if (row.status === "EXTENDED_DAY") acc.extendedDay += 1;
      return acc;
    },
    { totalDays: 0, present: 0, absent: 0, late: 0, extendedDay: 0 }
  );

  return {
    exportedAt: new Date().toISOString(),
    school: "Forbes Academy Montessori",
    student: {
      id: stu.id,
      firstName: stu.firstName,
      lastName: stu.lastName,
      preferredName: stu.preferredName ?? stu.firstName,
      dateOfBirth: stu.dateOfBirth,
      enrollmentStatus: stu.enrollmentStatus,
      currentClassroom: currentClassroom?.name ?? "Unassigned",
      currentProgram: currentProgram?.name ?? "Unassigned",
      allergyMedicalAlerts: stu.allergyMedicalAlerts,
      customFields: safeJsonParse<Record<string, string>>(stu.customFieldsJson, {}),
      household: household
        ? {
            familyName: household.familyName,
            primaryEmail: household.primaryEmail,
            primaryPhone: household.primaryPhone,
          }
        : null,
      createdAt: stu.createdAt,
      updatedAt: stu.updatedAt,
    },
    enrollmentHistory: enrollmentRows.map((row) => {
      const cls = row.classroomId ? clsMap.get(row.classroomId) ?? null : null;
      const progId = row.programId ?? cls?.programId ?? null;
      const prog = progId ? progMap.get(progId) ?? null : null;
      return {
        schoolYear: row.schoolYear,
        classroom: cls?.name ?? "Unassigned",
        program: prog?.name ?? "Unassigned",
        startDate: row.startDate,
        endDate: row.endDate,
        status: row.status,
        notes: row.notes,
      };
    }),
    lessonMastery,
    teksCoverage: Array.from(teksStatusMap.values()),
    observations: studentObservations,
    attendanceSummary,
    attendanceRecords: attRows.map((a) => ({
      date: a.date,
      status: a.status,
      checkedInAt: a.checkedInAt,
      checkedOutAt: a.checkedOutAt,
      notes: a.notes,
    })),
    careLogs: careRows.map((cRow) => ({
      date: cRow.date,
      category: cRow.category,
      summary: cRow.summary,
      loggedBy: cRow.loggedBy,
      loggedAt: cRow.loggedAt,
    })),
    medications: medRows.map((m) => ({
      medicationName: m.medicationName,
      dosage: m.dosage,
      scheduledTime: m.scheduledTime,
      daysOfWeek: m.daysOfWeek,
      instructions: m.instructions,
      active: m.active,
    })),
    medicationAuditLogs,
  };
}

phase2.get("/students/:id/archive.json", async (c) => {
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }
  const archive = await buildStudentArchivePayload(c.env.DB, c.req.param("id"));
  if (!archive) {
    return c.json({ error: "Student not found" }, 404);
  }
  const slug = slugifyFilename(`${archive.student.firstName}-${archive.student.lastName}`);
  return new Response(JSON.stringify(archive, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slug}-complete-archive.json"`,
    },
  });
});

phase2.get("/students/:id/archive.csv", async (c) => {
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }
  const archive = await buildStudentArchivePayload(c.env.DB, c.req.param("id"));
  if (!archive) {
    return c.json({ error: "Student not found" }, 404);
  }

  const lines: string[] = [];
  const pushRow = (cols: unknown[]) => lines.push(cols.map(csvCell).join(","));

  pushRow(["Forbes Academy Montessori — Complete Longitudinal Student Archive"]);
  pushRow(["Exported At", archive.exportedAt]);
  pushRow([]);

  pushRow(["SECTION: STUDENT PROFILE"]);
  pushRow(["Student ID", "First Name", "Last Name", "Preferred Name", "DOB", "Status", "Current Classroom", "Current Program", "Family", "Email", "Phone", "Allergy/Medical Alerts"]);
  pushRow([
    archive.student.id,
    archive.student.firstName,
    archive.student.lastName,
    archive.student.preferredName,
    archive.student.dateOfBirth ?? "",
    archive.student.enrollmentStatus,
    archive.student.currentClassroom,
    archive.student.currentProgram,
    archive.student.household?.familyName ?? "",
    archive.student.household?.primaryEmail ?? "",
    archive.student.household?.primaryPhone ?? "",
    archive.student.allergyMedicalAlerts ?? "",
  ]);
  pushRow([]);

  pushRow(["SECTION: SCHOOL-YEAR ENROLLMENT HISTORY"]);
  pushRow(["School Year", "Classroom", "Program", "Start Date", "End Date", "Status", "Notes"]);
  for (const e of archive.enrollmentHistory) {
    pushRow([e.schoolYear, e.classroom, e.program, e.startDate ?? "", e.endDate ?? "", e.status, e.notes ?? ""]);
  }
  pushRow([]);

  pushRow(["SECTION: MONTESSORI LESSON MASTERY"]);
  pushRow(["Area", "Album", "Lesson Title", "Status", "Last Presented", "Mastered Date", "TEKS Codes", "Guide Notes"]);
  for (const l of archive.lessonMastery) {
    pushRow([
      l.area,
      l.album ?? "",
      l.title,
      l.status,
      l.lastPresentedAt ?? "",
      l.masteredAt ?? "",
      l.teks.map((t) => t.code).join("; "),
      l.guideNotes ?? "",
    ]);
  }
  pushRow([]);

  pushRow(["SECTION: TEXAS TEKS COVERAGE"]);
  pushRow(["Code", "Subject", "Grade Band", "Status", "Description", "Linked Lessons"]);
  for (const t of archive.teksCoverage) {
    pushRow([t.code, t.subject, t.gradeBand, t.status, t.description, t.lessons.join("; ")]);
  }
  pushRow([]);

  pushRow(["SECTION: OBSERVATIONS"]);
  pushRow(["Date", "Classroom", "Visibility", "Lesson", "Domains", "Observation Text", "Media Count"]);
  for (const o of archive.observations) {
    pushRow([
      o.observedAt,
      o.classroom ?? "",
      o.visibility,
      o.lessonTitle ?? "General Observation",
      o.domains.join("; "),
      o.body,
      o.media.length,
    ]);
  }
  pushRow([]);

  pushRow(["SECTION: ATTENDANCE SUMMARY"]);
  pushRow(["Total Days", "Present", "Absent", "Late", "Extended Day"]);
  pushRow([
    archive.attendanceSummary.totalDays,
    archive.attendanceSummary.present,
    archive.attendanceSummary.absent,
    archive.attendanceSummary.late,
    archive.attendanceSummary.extendedDay,
  ]);
  pushRow([]);

  pushRow(["SECTION: CARE LOGS"]);
  pushRow(["Date", "Category", "Summary", "Logged By", "Logged At"]);
  for (const r of archive.careLogs) {
    pushRow([r.date, r.category, r.summary, r.loggedBy, r.loggedAt]);
  }
  pushRow([]);

  pushRow(["SECTION: MEDICATION AUDIT LOGS"]);
  pushRow(["Date", "Medication", "Dosage", "Status", "Administered By", "Administered At", "Notes"]);
  for (const m of archive.medicationAuditLogs) {
    pushRow([m.date, m.medicationName, m.dosage, m.status, m.administeredByName, m.administeredAt, m.notes ?? ""]);
  }

  const slug = slugifyFilename(`${archive.student.firstName}-${archive.student.lastName}`);
  return new Response(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slug}-complete-archive.csv"`,
    },
  });
});

// ---------------------------------------------------------------------------
// Admin-Only Full School JSON Backup Snapshot
// ---------------------------------------------------------------------------

phase2.get("/admin/backup.json", async (c) => {
  if (c.get("user").role !== "ADMIN") {
    return c.json({ error: "Admin access required" }, 403);
  }

  const db = drizzle(c.env.DB);
  const [
    programRows,
    classroomRows,
    householdRows,
    studentRows,
    enrollmentRows,
    curriculumRows,
    teksRows,
    teksLinkRows,
    progressRows,
    obsRows,
    obsStudentRows,
    mediaRows,
    attendanceRows,
    careRows,
    medRows,
    medLogRows,
    newsletterRows,
    signupEventRows,
    signupSlotRows,
    signupClaimRows,
    messageRows,
    feedbackRows,
    safeUsers,
  ] = await Promise.all([
    db.select().from(programs),
    db.select().from(classrooms),
    db.select().from(households),
    db.select().from(students),
    db.select().from(studentEnrollments),
    db.select().from(curriculumItems),
    db.select().from(teksStandards),
    db.select().from(lessonTeksLinks),
    db.select().from(studentLessonProgress),
    db.select().from(observations),
    db.select().from(observationStudents),
    db.select().from(mediaAssets),
    db.select().from(attendanceLogs),
    db.select().from(careLogs),
    db.select().from(studentMedications),
    db.select().from(medicationLogs),
    db.select().from(newsletters),
    db.select().from(signupEvents),
    db.select().from(signupSlots),
    db.select().from(signupClaims),
    db.select().from(messages),
    db.select().from(appFeedback),
    db
      .select({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        role: users.role,
        householdId: users.householdId,
        defaultClassroomId: users.defaultClassroomId,
        active: users.active,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
      })
      .from(users),
  ]);

  const dateStr = todayIsoDate();
  const payload = {
    school: "Forbes Academy Montessori",
    exportedAt: new Date().toISOString(),
    exportedBy: c.get("user").email,
    schemaVersion: 1,
    counts: {
      programs: programRows.length,
      classrooms: classroomRows.length,
      households: householdRows.length,
      students: studentRows.length,
      studentEnrollments: enrollmentRows.length,
      curriculumItems: curriculumRows.length,
      teksStandards: teksRows.length,
      observations: obsRows.length,
      mediaAssets: mediaRows.length,
      messages: messageRows.length,
    },
    tables: {
      programs: programRows,
      classrooms: classroomRows,
      households: householdRows,
      students: studentRows,
      student_enrollments: enrollmentRows,
      curriculum_items: curriculumRows,
      teks_standards: teksRows,
      lesson_teks_links: teksLinkRows,
      student_lesson_progress: progressRows,
      observations: obsRows,
      observation_students: obsStudentRows,
      media_assets: mediaRows,
      attendance_logs: attendanceRows,
      care_logs: careRows,
      student_medications: medRows,
      medication_logs: medLogRows,
      newsletters: newsletterRows,
      signup_events: signupEventRows,
      signup_slots: signupSlotRows,
      signup_claims: signupClaimRows,
      messages: messageRows,
      app_feedback: feedbackRows,
      users: safeUsers,
    },
  };

  return new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="forbes-academy-backup-${dateStr}.json"`,
    },
  });
});

export { inArray };
