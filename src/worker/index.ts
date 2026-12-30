import { Hono } from "hono";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import {
  classrooms,
  curriculumItems,
  households,
  LESSON_STATUSES,
  lessonTeksLinks,
  OBSERVATION_DOMAINS,
  OBSERVATION_VISIBILITIES,
  observations,
  observationStudents,
  programs,
  studentLessonProgress,
  students,
  teksStandards,
  type LessonStatus,
  type ObservationVisibility,
} from "../db/schema.ts";
import { ensureDatabaseReady } from "../db/bootstrap.ts";

const app = new Hono<{ Bindings: Env }>();

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const lines = [headers.map(csvEscape).join(",")];
  for (const row of rows) {
    lines.push(row.map(csvEscape).join(","));
  }
  return lines.join("\r\n") + "\r\n";
}

function createId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

// ---------------------------------------------------------------------------
// Health & Bootstrap
// ---------------------------------------------------------------------------

app.get("/api/health", (c) => {
  return c.json({
    status: "ok",
    app: "forbes-montessori-app",
    runtime: "cloudflare-workers",
    bindings: {
      db: Boolean(c.env.DB),
      media: Boolean(c.env.MEDIA),
    },
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/bootstrap", async (c) => {
  await ensureDatabaseReady(c.env.DB);
  const db = drizzle(c.env.DB);

  const [programList, classroomList, studentList, obsList, curList, teksList] = await Promise.all([
    db.select().from(programs).orderBy(asc(programs.sortOrder)),
    db.select().from(classrooms).orderBy(asc(classrooms.name)),
    db.select({ id: students.id, allergy: students.allergyMedicalAlerts }).from(students),
    db.select({ id: observations.id }).from(observations),
    db.select({ id: curriculumItems.id }).from(curriculumItems),
    db.select({ id: teksStandards.id }).from(teksStandards),
  ]);

  return c.json({
    programs: programList,
    classrooms: classroomList,
    domains: OBSERVATION_DOMAINS,
    stats: {
      students: studentList.length,
      allergyAlerts: studentList.filter((s) => Boolean(s.allergy)).length,
      observations: obsList.length,
      curriculumItems: curList.length,
      teksStandards: teksList.length,
    },
  });
});

// ---------------------------------------------------------------------------
// School Settings: Classrooms Management
// ---------------------------------------------------------------------------

const ALLOWED_FRAMEWORKS = ["AMI", "NAMC", "HYBRID"] as const;

app.post("/api/classrooms", async (c) => {
  await ensureDatabaseReady(c.env.DB);
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    name?: string;
    programId?: string;
    curriculumFramework?: string;
    capacity?: number | null;
    ratioTarget?: number | null;
  }>();

  const name = body.name?.trim();
  const programId = body.programId?.trim();
  if (!name) {
    return c.json({ error: "Classroom name is required" }, 400);
  }
  if (!programId) {
    return c.json({ error: "Program is required" }, 400);
  }

  const [program] = await db.select({ id: programs.id }).from(programs).where(eq(programs.id, programId)).limit(1);
  if (!program) {
    return c.json({ error: "Program not found" }, 404);
  }

  const frameworkRaw = (body.curriculumFramework ?? "AMI").toUpperCase();
  const curriculumFramework = ALLOWED_FRAMEWORKS.includes(frameworkRaw as (typeof ALLOWED_FRAMEWORKS)[number])
    ? frameworkRaw
    : "AMI";

  const capacity = body.capacity !== undefined && body.capacity !== null && !Number.isNaN(Number(body.capacity))
    ? Number(body.capacity)
    : null;
  const ratioTarget = body.ratioTarget !== undefined && body.ratioTarget !== null && !Number.isNaN(Number(body.ratioTarget))
    ? Number(body.ratioTarget)
    : null;

  const id = createId("cls");
  const now = new Date().toISOString();

  await db.insert(classrooms).values({
    id,
    programId,
    name,
    curriculumFramework,
    capacity,
    ratioTarget,
    active: true,
    createdAt: now,
  });

  const [created] = await db.select().from(classrooms).where(eq(classrooms.id, id)).limit(1);
  return c.json({ classroom: created }, 201);
});

app.patch("/api/classrooms/:id", async (c) => {
  await ensureDatabaseReady(c.env.DB);
  const db = drizzle(c.env.DB);
  const classroomId = c.req.param("id");

  const [existing] = await db.select().from(classrooms).where(eq(classrooms.id, classroomId)).limit(1);
  if (!existing) {
    return c.json({ error: "Classroom not found" }, 404);
  }

  const body = await c.req.json<{
    name?: string;
    programId?: string;
    curriculumFramework?: string;
    capacity?: number | null;
    ratioTarget?: number | null;
  }>();

  let nextName = existing.name;
  if (body.name !== undefined) {
    const trimmed = body.name.trim();
    if (!trimmed) {
      return c.json({ error: "Classroom name cannot be empty" }, 400);
    }
    nextName = trimmed;
  }

  let nextProgramId = existing.programId;
  if (body.programId !== undefined) {
    const trimmedProgram = body.programId.trim();
    const [program] = await db
      .select({ id: programs.id })
      .from(programs)
      .where(eq(programs.id, trimmedProgram))
      .limit(1);
    if (!program) {
      return c.json({ error: "Program not found" }, 404);
    }
    nextProgramId = trimmedProgram;
  }

  let nextFramework = existing.curriculumFramework;
  if (body.curriculumFramework !== undefined) {
    const frameworkRaw = body.curriculumFramework.toUpperCase();
    if (!ALLOWED_FRAMEWORKS.includes(frameworkRaw as (typeof ALLOWED_FRAMEWORKS)[number])) {
      return c.json({ error: `Invalid framework. Allowed: ${ALLOWED_FRAMEWORKS.join(", ")}` }, 400);
    }
    nextFramework = frameworkRaw;
  }

  const nextCapacity =
    body.capacity === undefined
      ? existing.capacity
      : body.capacity === null || Number.isNaN(Number(body.capacity))
      ? null
      : Number(body.capacity);

  const nextRatioTarget =
    body.ratioTarget === undefined
      ? existing.ratioTarget
      : body.ratioTarget === null || Number.isNaN(Number(body.ratioTarget))
      ? null
      : Number(body.ratioTarget);

  await db
    .update(classrooms)
    .set({
      name: nextName,
      programId: nextProgramId,
      curriculumFramework: nextFramework,
      capacity: nextCapacity,
      ratioTarget: nextRatioTarget,
    })
    .where(eq(classrooms.id, classroomId));

  const [updated] = await db.select().from(classrooms).where(eq(classrooms.id, classroomId)).limit(1);
  return c.json({ classroom: updated });
});

// ---------------------------------------------------------------------------
// Students & Full Student Breakdown (Guide + Parent views)
// ---------------------------------------------------------------------------

app.get("/api/students", async (c) => {
  await ensureDatabaseReady(c.env.DB);
  const db = drizzle(c.env.DB);

  const classroomId = c.req.query("classroomId")?.trim();
  const q = c.req.query("q")?.trim().toLowerCase();

  const [studentRows, householdRows, classroomRows, programRows, progressRows] = await Promise.all([
    classroomId
      ? db.select().from(students).where(eq(students.classroomId, classroomId)).orderBy(asc(students.firstName))
      : db.select().from(students).orderBy(asc(students.firstName)),
    db.select().from(households),
    db.select().from(classrooms),
    db.select().from(programs),
    db.select().from(studentLessonProgress),
  ]);

  const householdMap = new Map(householdRows.map((h) => [h.id, h]));
  const classroomMap = new Map(classroomRows.map((cls) => [cls.id, cls]));
  const programMap = new Map(programRows.map((p) => [p.id, p]));

  const progressByStudent = new Map<
    string,
    { planned: number; presented: number; practiced: number; mastered: number; review: number }
  >();

  for (const p of progressRows) {
    const counts = progressByStudent.get(p.studentId) ?? {
      planned: 0,
      presented: 0,
      practiced: 0,
      mastered: 0,
      review: 0,
    };
    if (p.status === "PLANNED") counts.planned += 1;
    else if (p.status === "PRESENTED") counts.presented += 1;
    else if (p.status === "PRACTICED") counts.practiced += 1;
    else if (p.status === "MASTERED") counts.mastered += 1;
    else if (p.status === "REVIEW") counts.review += 1;
    progressByStudent.set(p.studentId, counts);
  }

  let items = studentRows.map((s) => {
    const household = householdMap.get(s.householdId) ?? null;
    const classroom = s.classroomId ? classroomMap.get(s.classroomId) ?? null : null;
    const program = classroom ? programMap.get(classroom.programId) ?? null : null;
    return {
      id: s.id,
      householdId: s.householdId,
      householdName: household?.familyName ?? "Unknown Family",
      primaryEmail: household?.primaryEmail ?? null,
      primaryPhone: household?.primaryPhone ?? null,
      classroomId: s.classroomId,
      classroomName: classroom?.name ?? "Unassigned",
      curriculumFramework: classroom?.curriculumFramework ?? "AMI",
      programId: program?.id ?? null,
      programName: program?.name ?? "Unassigned",
      firstName: s.firstName,
      lastName: s.lastName,
      preferredName: s.preferredName ?? s.firstName,
      dateOfBirth: s.dateOfBirth,
      enrollmentStatus: s.enrollmentStatus,
      allergyMedicalAlerts: s.allergyMedicalAlerts,
      customFields: safeJsonParse<Record<string, string>>(s.customFieldsJson, {}),
      externalCordeliaId: s.externalCordeliaId,
      externalMrxId: s.externalMrxId,
      progressCounts: progressByStudent.get(s.id) ?? {
        planned: 0,
        presented: 0,
        practiced: 0,
        mastered: 0,
        review: 0,
      },
    };
  });

  if (q) {
    items = items.filter((s) => {
      const haystack = `${s.firstName} ${s.lastName} ${s.preferredName} ${s.householdName} ${s.classroomName} ${s.allergyMedicalAlerts ?? ""}`.toLowerCase();
      return haystack.includes(q);
    });
  }

  return c.json({ students: items });
});

app.get("/api/students/:id", async (c) => {
  await ensureDatabaseReady(c.env.DB);
  const db = drizzle(c.env.DB);
  const studentId = c.req.param("id");

  const [student] = await db.select().from(students).where(eq(students.id, studentId)).limit(1);
  if (!student) {
    return c.json({ error: "Student not found" }, 404);
  }

  const [
    [household],
    classroomRows,
    programRows,
    siblingRows,
    progressRows,
    allCurriculum,
    allTeks,
    allTeksLinks,
    obsLinkRows,
    allObs,
  ] = await Promise.all([
    db.select().from(households).where(eq(households.id, student.householdId)).limit(1),
    student.classroomId
      ? db.select().from(classrooms).where(eq(classrooms.id, student.classroomId)).limit(1)
      : Promise.resolve([]),
    db.select().from(programs),
    db.select().from(students).where(eq(students.householdId, student.householdId)),
    db.select().from(studentLessonProgress).where(eq(studentLessonProgress.studentId, studentId)),
    db.select().from(curriculumItems).orderBy(asc(curriculumItems.sortOrder), asc(curriculumItems.title)),
    db.select().from(teksStandards).orderBy(asc(teksStandards.code)),
    db.select().from(lessonTeksLinks),
    db.select().from(observationStudents).where(eq(observationStudents.studentId, studentId)),
    db.select().from(observations).orderBy(desc(observations.observedAt)),
  ]);

  const classroom = classroomRows[0] ?? null;
  const programMap = new Map(programRows.map((p) => [p.id, p]));
  const program = classroom ? programMap.get(classroom.programId) ?? null : null;
  const curriculumMap = new Map(allCurriculum.map((item) => [item.id, item]));
  const teksMap = new Map(allTeks.map((t) => [t.id, t]));

  const teksByLesson = new Map<
    string,
    Array<{ id: string; code: string; subject: string; gradeBand: string; description: string; alignmentNotes: string | null }>
  >();
  for (const link of allTeksLinks) {
    const std = teksMap.get(link.teksStandardId);
    if (!std) continue;
    const list = teksByLesson.get(link.curriculumItemId) ?? [];
    list.push({
      id: std.id,
      code: std.code,
      subject: std.subject,
      gradeBand: std.gradeBand,
      description: std.description,
      alignmentNotes: link.alignmentNotes ?? null,
    });
    teksByLesson.set(link.curriculumItemId, list);
  }

  const assignedIds = new Set<string>();
  const progress = progressRows
    .map((p) => {
      const lesson = curriculumMap.get(p.curriculumItemId);
      if (!lesson) return null;
      assignedIds.add(p.curriculumItemId);
      return {
        curriculumItemId: p.curriculumItemId,
        status: p.status as LessonStatus,
        lastPresentedAt: p.lastPresentedAt,
        masteredAt: p.masteredAt,
        guideNotes: p.guideNotes,
        updatedAt: p.updatedAt,
        lesson: {
          id: lesson.id,
          title: lesson.title,
          area: lesson.area,
          album: lesson.album,
          layer: lesson.layer,
          description: lesson.description,
          parentFriendlySummary: lesson.parentFriendlySummary,
          teks: teksByLesson.get(lesson.id) ?? [],
        },
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => a.lesson.area.localeCompare(b.lesson.area) || a.lesson.title.localeCompare(b.lesson.title));

  // Student-First Quick-Assign: prioritize classroom program + Forbes Shared + student custom lessons
  const availableLessons = allCurriculum
    .filter((item) => !assignedIds.has(item.id))
    .filter(
      (item) =>
        item.layer === "FORBES_SHARED" ||
        item.ownerStudentId === studentId ||
        !classroom ||
        item.programId === classroom.programId
    )
    .map((item) => ({
      id: item.id,
      title: item.title,
      area: item.area,
      album: item.album,
      layer: item.layer,
      programId: item.programId,
      parentFriendlySummary: item.parentFriendlySummary,
      teks: teksByLesson.get(item.id) ?? [],
    }));

  // Compute individualized Texas TEKS Coverage from Montessori progress
  const teksCoverageMap = new Map<
    string,
    {
      id: string;
      code: string;
      subject: string;
      gradeBand: string;
      strand: string | null;
      description: string;
      status: "MASTERED" | "IN_PROGRESS" | "PLANNED";
      lessons: Array<{ title: string; status: string }>;
    }
  >();

  const statusRank: Record<string, number> = {
    MASTERED: 3,
    PRACTICED: 2,
    PRESENTED: 2,
    REVIEW: 2,
    PLANNED: 1,
  };

  for (const p of progress) {
    for (const std of p.lesson.teks) {
      const fullStd = teksMap.get(std.id);
      if (!fullStd) continue;
      const mappedStatus: "MASTERED" | "IN_PROGRESS" | "PLANNED" =
        p.status === "MASTERED" ? "MASTERED" : p.status === "PLANNED" ? "PLANNED" : "IN_PROGRESS";

      const existing = teksCoverageMap.get(std.id);
      if (!existing) {
        teksCoverageMap.set(std.id, {
          id: fullStd.id,
          code: fullStd.code,
          subject: fullStd.subject,
          gradeBand: fullStd.gradeBand,
          strand: fullStd.strand,
          description: fullStd.description,
          status: mappedStatus,
          lessons: [{ title: p.lesson.title, status: p.status }],
        });
      } else {
        existing.lessons.push({ title: p.lesson.title, status: p.status });
        const existingRank = existing.status === "MASTERED" ? 3 : existing.status === "IN_PROGRESS" ? 2 : 1;
        if ((statusRank[p.status] ?? 1) > existingRank) {
          existing.status = mappedStatus;
        }
      }
    }
  }

  const obsIdsForStudent = new Set(obsLinkRows.map((row) => row.observationId));
  const studentObservations = allObs
    .filter((o) => obsIdsForStudent.has(o.id))
    .map((o) => {
      const lesson = o.curriculumItemId ? curriculumMap.get(o.curriculumItemId) ?? null : null;
      return {
        id: o.id,
        classroomId: o.classroomId,
        body: o.body,
        domains: safeJsonParse<string[]>(o.domainsJson, []),
        visibility: o.visibility as ObservationVisibility,
        observedAt: o.observedAt,
        authorId: o.authorId,
        lesson: lesson ? { id: lesson.id, title: lesson.title, area: lesson.area } : null,
      };
    });

  return c.json({
    student: {
      id: student.id,
      householdId: student.householdId,
      householdName: household?.familyName ?? "Unknown Family",
      primaryEmail: household?.primaryEmail ?? null,
      primaryPhone: household?.primaryPhone ?? null,
      classroomId: student.classroomId,
      classroomName: classroom?.name ?? "Unassigned",
      curriculumFramework: classroom?.curriculumFramework ?? "AMI",
      programId: program?.id ?? null,
      programName: program?.name ?? "Unassigned",
      firstName: student.firstName,
      lastName: student.lastName,
      preferredName: student.preferredName ?? student.firstName,
      dateOfBirth: student.dateOfBirth,
      enrollmentStatus: student.enrollmentStatus,
      allergyMedicalAlerts: student.allergyMedicalAlerts,
      customFields: safeJsonParse<Record<string, string>>(student.customFieldsJson, {}),
      externalCordeliaId: student.externalCordeliaId,
      externalMrxId: student.externalMrxId,
    },
    siblings: siblingRows
      .filter((s) => s.id !== student.id)
      .map((s) => ({ id: s.id, firstName: s.firstName, lastName: s.lastName })),
    progress,
    availableLessons,
    teksCoverage: Array.from(teksCoverageMap.values()).sort((a, b) => a.code.localeCompare(b.code)),
    observations: studentObservations,
  });
});

app.post("/api/students/:id/progress", async (c) => {
  await ensureDatabaseReady(c.env.DB);
  const db = drizzle(c.env.DB);
  const studentId = c.req.param("id");

  const body = await c.req.json<{
    curriculumItemId?: string;
    status?: string;
    guideNotes?: string;
  }>();

  if (!body.curriculumItemId) {
    return c.json({ error: "curriculumItemId is required" }, 400);
  }

  const nextStatus = (body.status ?? "PRESENTED").toUpperCase();
  if (!LESSON_STATUSES.includes(nextStatus as LessonStatus)) {
    return c.json({ error: `Invalid status. Allowed: ${LESSON_STATUSES.join(", ")}` }, 400);
  }

  const [student] = await db.select({ id: students.id }).from(students).where(eq(students.id, studentId)).limit(1);
  if (!student) {
    return c.json({ error: "Student not found" }, 404);
  }

  const [lesson] = await db
    .select({ id: curriculumItems.id })
    .from(curriculumItems)
    .where(eq(curriculumItems.id, body.curriculumItemId))
    .limit(1);
  if (!lesson) {
    return c.json({ error: "Curriculum item not found" }, 404);
  }

  const [existing] = await db
    .select()
    .from(studentLessonProgress)
    .where(
      and(
        eq(studentLessonProgress.studentId, studentId),
        eq(studentLessonProgress.curriculumItemId, body.curriculumItemId)
      )
    )
    .limit(1);

  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  const lastPresentedAt =
    nextStatus === "PRESENTED" || nextStatus === "PRACTICED" || nextStatus === "MASTERED"
      ? existing?.lastPresentedAt ?? today
      : existing?.lastPresentedAt ?? null;
  const masteredAt = nextStatus === "MASTERED" ? existing?.masteredAt ?? today : null;
  const guideNotes = body.guideNotes !== undefined ? body.guideNotes : existing?.guideNotes ?? null;

  await db
    .insert(studentLessonProgress)
    .values({
      studentId,
      curriculumItemId: body.curriculumItemId,
      status: nextStatus,
      lastPresentedAt,
      masteredAt,
      guideNotes,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [studentLessonProgress.studentId, studentLessonProgress.curriculumItemId],
      set: {
        status: nextStatus,
        lastPresentedAt,
        masteredAt,
        guideNotes,
        updatedAt: now,
      },
    });

  return c.json({
    studentId,
    curriculumItemId: body.curriculumItemId,
    status: nextStatus,
    lastPresentedAt,
    masteredAt,
    guideNotes,
    updatedAt: now,
  });
});

// ---------------------------------------------------------------------------
// Decoupled Multi-Space Observations
// ---------------------------------------------------------------------------

app.get("/api/observations", async (c) => {
  await ensureDatabaseReady(c.env.DB);
  const db = drizzle(c.env.DB);

  const classroomId = c.req.query("classroomId")?.trim();
  const studentId = c.req.query("studentId")?.trim();
  const domain = c.req.query("domain")?.trim();
  const visibility = c.req.query("visibility")?.trim();

  const [obsRows, linkRows, studentRows, classroomRows, curRows] = await Promise.all([
    classroomId
      ? db.select().from(observations).where(eq(observations.classroomId, classroomId)).orderBy(desc(observations.observedAt))
      : db.select().from(observations).orderBy(desc(observations.observedAt)),
    db.select().from(observationStudents),
    db.select().from(students),
    db.select().from(classrooms),
    db.select().from(curriculumItems),
  ]);

  const studentMap = new Map(studentRows.map((s) => [s.id, s]));
  const classroomMap = new Map(classroomRows.map((cls) => [cls.id, cls]));
  const curMap = new Map(curRows.map((item) => [item.id, item]));

  const studentsByObs = new Map<string, Array<{ id: string; firstName: string; lastName: string; preferredName: string }>>();
  for (const link of linkRows) {
    const stu = studentMap.get(link.studentId);
    if (!stu) continue;
    const list = studentsByObs.get(link.observationId) ?? [];
    list.push({
      id: stu.id,
      firstName: stu.firstName,
      lastName: stu.lastName,
      preferredName: stu.preferredName ?? stu.firstName,
    });
    studentsByObs.set(link.observationId, list);
  }

  let items = obsRows.map((o) => {
    const lesson = o.curriculumItemId ? curMap.get(o.curriculumItemId) ?? null : null;
    const cls = o.classroomId ? classroomMap.get(o.classroomId) ?? null : null;
    return {
      id: o.id,
      classroomId: o.classroomId,
      classroomName: cls?.name ?? "All Classrooms",
      body: o.body,
      domains: safeJsonParse<string[]>(o.domainsJson, []),
      visibility: o.visibility as ObservationVisibility,
      observedAt: o.observedAt,
      authorId: o.authorId,
      students: studentsByObs.get(o.id) ?? [],
      lesson: lesson ? { id: lesson.id, title: lesson.title, area: lesson.area } : null,
    };
  });

  if (studentId) {
    items = items.filter((o) => o.students.some((s) => s.id === studentId));
  }
  if (domain) {
    items = items.filter((o) => o.domains.includes(domain));
  }
  if (visibility) {
    items = items.filter((o) => o.visibility === visibility);
  }

  return c.json({ observations: items });
});

app.post("/api/observations", async (c) => {
  await ensureDatabaseReady(c.env.DB);
  const db = drizzle(c.env.DB);

  const payload = await c.req.json<{
    classroomId?: string | null;
    studentIds?: string[];
    curriculumItemId?: string | null;
    domains?: string[];
    body?: string;
    visibility?: string;
  }>();

  const text = payload.body?.trim();
  const uniqueStudentIds = Array.from(new Set(payload.studentIds ?? [])).filter(Boolean);

  if (!text) {
    return c.json({ error: "Observation note body is required" }, 400);
  }
  if (uniqueStudentIds.length === 0) {
    return c.json({ error: "Select at least one student to tag" }, 400);
  }

  const nextVisibility = (payload.visibility ?? "INTERNAL").toUpperCase();
  if (!OBSERVATION_VISIBILITIES.includes(nextVisibility as ObservationVisibility)) {
    return c.json({ error: `Invalid visibility. Allowed: ${OBSERVATION_VISIBILITIES.join(", ")}` }, 400);
  }

  const taggedStudents = await db
    .select()
    .from(students)
    .where(inArray(students.id, uniqueStudentIds));

  if (taggedStudents.length === 0) {
    return c.json({ error: "No matching students found" }, 404);
  }

  let linkedLesson: { id: string; title: string; area: string } | null = null;
  if (payload.curriculumItemId) {
    const [lesson] = await db
      .select({ id: curriculumItems.id, title: curriculumItems.title, area: curriculumItems.area })
      .from(curriculumItems)
      .where(eq(curriculumItems.id, payload.curriculumItemId))
      .limit(1);
    if (!lesson) {
      return c.json({ error: "Linked curriculum lesson not found" }, 404);
    }
    linkedLesson = lesson;
  }

  const id = createId("obs");
  const now = new Date().toISOString();
  const domains = Array.from(new Set(payload.domains ?? [])).filter(Boolean);
  const resolvedClassroomId = payload.classroomId || taggedStudents[0].classroomId || null;

  await db.insert(observations).values({
    id,
    classroomId: resolvedClassroomId,
    curriculumItemId: linkedLesson?.id ?? null,
    authorId: "guide-demo",
    body: text,
    domainsJson: JSON.stringify(domains),
    visibility: nextVisibility,
    observedAt: now,
    createdAt: now,
    updatedAt: now,
  });

  await c.env.DB.batch(
    taggedStudents.map((s) =>
      c.env.DB
        .prepare("INSERT OR IGNORE INTO observation_students (observation_id, student_id) VALUES (?, ?)")
        .bind(id, s.id)
    )
  );

  return c.json(
    {
      observation: {
        id,
        classroomId: resolvedClassroomId,
        body: text,
        domains,
        visibility: nextVisibility,
        observedAt: now,
        authorId: "guide-demo",
        students: taggedStudents.map((s) => ({
          id: s.id,
          firstName: s.firstName,
          lastName: s.lastName,
          preferredName: s.preferredName ?? s.firstName,
        })),
        lesson: linkedLesson,
      },
    },
    201
  );
});

// ---------------------------------------------------------------------------
// 3-Layer Montessori Curriculum & Shared Library
// ---------------------------------------------------------------------------

app.get("/api/curriculum", async (c) => {
  await ensureDatabaseReady(c.env.DB);
  const db = drizzle(c.env.DB);

  const layer = c.req.query("layer")?.trim();
  const area = c.req.query("area")?.trim();
  const q = c.req.query("q")?.trim().toLowerCase();

  const [itemRows, programRows, teksRows, linkRows] = await Promise.all([
    db.select().from(curriculumItems).orderBy(asc(curriculumItems.sortOrder), asc(curriculumItems.title)),
    db.select().from(programs),
    db.select().from(teksStandards),
    db.select().from(lessonTeksLinks),
  ]);

  const programMap = new Map(programRows.map((p) => [p.id, p]));
  const teksMap = new Map(teksRows.map((t) => [t.id, t]));
  const teksByItem = new Map<string, Array<{ id: string; code: string; subject: string; gradeBand: string; description: string }>>();

  for (const link of linkRows) {
    const std = teksMap.get(link.teksStandardId);
    if (!std) continue;
    const list = teksByItem.get(link.curriculumItemId) ?? [];
    list.push({
      id: std.id,
      code: std.code,
      subject: std.subject,
      gradeBand: std.gradeBand,
      description: std.description,
    });
    teksByItem.set(link.curriculumItemId, list);
  }

  let items = itemRows.map((item) => ({
    id: item.id,
    programId: item.programId,
    programName: item.programId ? programMap.get(item.programId)?.name ?? "All Programs" : "All Programs",
    layer: item.layer,
    area: item.area,
    album: item.album,
    title: item.title,
    description: item.description,
    parentFriendlySummary: item.parentFriendlySummary,
    ownerStudentId: item.ownerStudentId,
    teks: teksByItem.get(item.id) ?? [],
  }));

  if (layer) {
    items = items.filter((item) => item.layer === layer);
  }
  if (area) {
    items = items.filter((item) => item.area === area);
  }
  if (q) {
    items = items.filter((item) => {
      const teksCodes = item.teks.map((t) => t.code).join(" ");
      return `${item.title} ${item.area} ${item.album ?? ""} ${item.description ?? ""} ${teksCodes}`
        .toLowerCase()
        .includes(q);
    });
  }

  const areas = Array.from(new Set(itemRows.map((item) => item.area))).sort();
  return c.json({ items, areas, teksStandards: teksRows });
});

app.post("/api/curriculum", async (c) => {
  await ensureDatabaseReady(c.env.DB);
  const db = drizzle(c.env.DB);

  const payload = await c.req.json<{
    programId?: string | null;
    area?: string;
    album?: string;
    title?: string;
    description?: string;
    parentFriendlySummary?: string;
    shareToForbesLibrary?: boolean;
    ownerStudentId?: string | null;
  }>();

  const title = payload.title?.trim();
  const area = payload.area?.trim();

  if (!title || !area) {
    return c.json({ error: "Both title and area are required" }, 400);
  }

  const id = createId("cur");
  const now = new Date().toISOString();
  const layer = payload.shareToForbesLibrary ? "FORBES_SHARED" : "CUSTOM_STUDENT";

  await db.insert(curriculumItems).values({
    id,
    programId: payload.programId || null,
    layer,
    area,
    album: payload.album?.trim() || (payload.shareToForbesLibrary ? "Forbes Shared Library" : "Custom Supplemental"),
    title,
    description: payload.description?.trim() || null,
    parentFriendlySummary: payload.parentFriendlySummary?.trim() || null,
    ownerStudentId: payload.shareToForbesLibrary ? null : payload.ownerStudentId || null,
    sortOrder: 100,
    createdAt: now,
  });

  return c.json(
    {
      item: {
        id,
        programId: payload.programId || null,
        layer,
        area,
        album: payload.album?.trim() || (payload.shareToForbesLibrary ? "Forbes Shared Library" : "Custom Supplemental"),
        title,
        description: payload.description?.trim() || null,
        parentFriendlySummary: payload.parentFriendlySummary?.trim() || null,
        ownerStudentId: payload.shareToForbesLibrary ? null : payload.ownerStudentId || null,
        teks: [],
      },
    },
    201
  );
});

// ---------------------------------------------------------------------------
// One-Click CSV Exports (Excel / Google Sheets compatible)
// ---------------------------------------------------------------------------

app.get("/api/export/students.csv", async (c) => {
  await ensureDatabaseReady(c.env.DB);
  const db = drizzle(c.env.DB);

  const [studentRows, householdRows, classroomRows] = await Promise.all([
    db.select().from(students).orderBy(asc(students.lastName), asc(students.firstName)),
    db.select().from(households),
    db.select().from(classrooms),
  ]);

  const hhMap = new Map(householdRows.map((h) => [h.id, h]));
  const clsMap = new Map(classroomRows.map((cls) => [cls.id, cls]));

  const headers = [
    "Student ID",
    "First Name",
    "Last Name",
    "Preferred Name",
    "Date of Birth",
    "Classroom",
    "Framework",
    "Household",
    "Primary Email",
    "Primary Phone",
    "Status",
    "Allergy / Medical Alerts",
    "Custom Fields (JSON)",
    "Cordelia ID",
    "MRX ID",
  ];

  const rows = studentRows.map((s) => {
    const hh = hhMap.get(s.householdId);
    const cls = s.classroomId ? clsMap.get(s.classroomId) : undefined;
    return [
      s.id,
      s.firstName,
      s.lastName,
      s.preferredName ?? s.firstName,
      s.dateOfBirth ?? "",
      cls?.name ?? "Unassigned",
      cls?.curriculumFramework ?? "",
      hh?.familyName ?? "",
      hh?.primaryEmail ?? "",
      hh?.primaryPhone ?? "",
      s.enrollmentStatus,
      s.allergyMedicalAlerts ?? "",
      s.customFieldsJson,
      s.externalCordeliaId ?? "",
      s.externalMrxId ?? "",
    ];
  });

  const csv = buildCsv(headers, rows);
  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="forbes-students.csv"',
    },
  });
});

app.get("/api/export/progress.csv", async (c) => {
  await ensureDatabaseReady(c.env.DB);
  const db = drizzle(c.env.DB);

  const [progressRows, studentRows, clsRows, curRows, linkRows, teksRows] = await Promise.all([
    db.select().from(studentLessonProgress),
    db.select().from(students),
    db.select().from(classrooms),
    db.select().from(curriculumItems),
    db.select().from(lessonTeksLinks),
    db.select().from(teksStandards),
  ]);

  const stuMap = new Map(studentRows.map((s) => [s.id, s]));
  const clsMap = new Map(clsRows.map((cls) => [cls.id, cls]));
  const curMap = new Map(curRows.map((item) => [item.id, item]));
  const teksMap = new Map(teksRows.map((t) => [t.id, t]));

  const teksCodesByLesson = new Map<string, string[]>();
  for (const link of linkRows) {
    const std = teksMap.get(link.teksStandardId);
    if (!std) continue;
    const list = teksCodesByLesson.get(link.curriculumItemId) ?? [];
    list.push(std.code);
    teksCodesByLesson.set(link.curriculumItemId, list);
  }

  const headers = [
    "Student",
    "Classroom",
    "Curriculum Layer",
    "Area",
    "Album",
    "Lesson",
    "Status",
    "Last Presented",
    "Mastered Date",
    "Aligned TEKS Codes",
    "Guide Notes",
  ];

  const rows = progressRows.map((p) => {
    const stu = stuMap.get(p.studentId);
    const cls = stu?.classroomId ? clsMap.get(stu.classroomId) : undefined;
    const cur = curMap.get(p.curriculumItemId);
    return [
      stu ? `${stu.firstName} ${stu.lastName}` : p.studentId,
      cls?.name ?? "Unassigned",
      cur?.layer ?? "",
      cur?.area ?? "",
      cur?.album ?? "",
      cur?.title ?? p.curriculumItemId,
      p.status,
      p.lastPresentedAt ?? "",
      p.masteredAt ?? "",
      (teksCodesByLesson.get(p.curriculumItemId) ?? []).join("; "),
      p.guideNotes ?? "",
    ];
  });

  const csv = buildCsv(headers, rows);
  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="forbes-montessori-progress.csv"',
    },
  });
});

export default app;
