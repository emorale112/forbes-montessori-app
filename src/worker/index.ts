import { Hono } from "hono";
import { and, asc, desc, eq, gt, inArray, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import {
  authTokens,
  classrooms,
  curriculumItems,
  households,
  LESSON_STATUSES,
  lessonTeksLinks,
  mediaAssets,
  newsletters,
  OBSERVATION_DOMAINS,
  OBSERVATION_VISIBILITIES,
  observations,
  observationStudents,
  programs,
  sessions,
  staffLoginLogs,
  studentLessonProgress,
  students,
  teksStandards,
  USER_ROLES,
  users,
  type LessonStatus,
  type ObservationVisibility,
  type UserRole,
} from "../db/schema.ts";
import { ensureDatabaseReady } from "../db/bootstrap.ts";
import {
  buildClearSessionCookie,
  buildSessionCookie,
  centralIsoDate,
  computeSessionTtlSeconds,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  INITIAL_ADMIN_EMAIL,
  parseCookie,
  SESSION_COOKIE_NAME,
  verifyPassword,
} from "./auth.ts";
import { sendInviteEmail } from "./email.ts";
import { amiRoutes } from "./ami.ts";
import { phase2 } from "./phase2.ts";

const INVITE_TTL_SECONDS = 60 * 60 * 48; // 48 hours

async function createInviteForUser(
  db: D1Database,
  requestUrl: string,
  userId: string
): Promise<{ inviteUrl: string; expiresAt: string }> {
  const drizzleDb = drizzle(db);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + INVITE_TTL_SECONDS * 1000).toISOString();

  // Invalidate any prior unused invite tokens for this user
  await drizzleDb
    .update(authTokens)
    .set({ usedAt: now.toISOString() })
    .where(
      and(
        eq(authTokens.userId, userId),
        eq(authTokens.purpose, "INVITE"),
        isNull(authTokens.usedAt)
      )
    );

  const rawToken = generateSessionToken();
  const tokenHash = await hashSessionToken(rawToken);

  await drizzleDb.insert(authTokens).values({
    id: tokenHash,
    userId,
    purpose: "INVITE",
    expiresAt,
    usedAt: null,
    createdAt: now.toISOString(),
  });

  const inviteUrl = new URL(`/?invite=${encodeURIComponent(rawToken)}`, requestUrl).toString();
  return { inviteUrl, expiresAt };
}

interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  householdId: string | null;
  defaultClassroomId: string | null;
}

const app = new Hono<{ Bindings: Env; Variables: { user: AuthUser } }>();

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

async function resolveSessionUser(db: D1Database, cookieHeader: string | undefined): Promise<AuthUser | null> {
  const token = parseCookie(cookieHeader, SESSION_COOKIE_NAME);
  if (!token) return null;

  const tokenHash = await hashSessionToken(token);
  const drizzleDb = drizzle(db);
  const nowIso = new Date().toISOString();

  const [session] = await drizzleDb
    .select()
    .from(sessions)
    .where(and(eq(sessions.id, tokenHash), gt(sessions.expiresAt, nowIso)))
    .limit(1);

  if (!session) return null;

  const [user] = await drizzleDb
    .select()
    .from(users)
    .where(and(eq(users.id, session.userId), eq(users.active, true)))
    .limit(1);

  if (!user) return null;

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role as UserRole,
    householdId: user.householdId,
    defaultClassroomId: user.defaultClassroomId ?? null,
  };
}

async function createSessionForUser(
  db: D1Database,
  userId: string,
  role: UserRole
): Promise<{ token: string; ttlSeconds: number }> {
  const token = generateSessionToken();
  const tokenHash = await hashSessionToken(token);
  const now = new Date();
  const ttlSeconds = computeSessionTtlSeconds(role, now);
  const expiresAt = new Date(now.getTime() + ttlSeconds * 1000);

  await drizzle(db).insert(sessions).values({
    id: tokenHash,
    userId,
    expiresAt: expiresAt.toISOString(),
    createdAt: now.toISOString(),
  });

  return { token, ttlSeconds };
}

async function recordStaffLogin(
  db: D1Database,
  user: { id: string; fullName: string; role: string; defaultClassroomId: string | null }
): Promise<void> {
  if (user.role !== "GUIDE" && user.role !== "ADMIN") return;
  const now = new Date();
  await drizzle(db).insert(staffLoginLogs).values({
    id: createId("log"),
    userId: user.id,
    userName: user.fullName,
    userRole: user.role,
    classroomId: user.defaultClassroomId ?? null,
    loginDate: centralIsoDate(now),
    loggedInAt: now.toISOString(),
  });
}

// ---------------------------------------------------------------------------
// Public Health Check (no student or school data exposed)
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

// ---------------------------------------------------------------------------
// Public Authentication Endpoints
// ---------------------------------------------------------------------------

app.get("/api/auth/me", async (c) => {
  await ensureDatabaseReady(c.env.DB);
  const countRow = await c.env.DB
    .prepare("SELECT COUNT(*) as count FROM users")
    .first<{ count: number }>();
  const needsSetup = !countRow || Number(countRow.count) === 0;
  const user = needsSetup ? null : await resolveSessionUser(c.env.DB, c.req.header("Cookie"));

  return c.json({
    needsSetup,
    initialAdminEmail: INITIAL_ADMIN_EMAIL,
    user,
  });
});

app.post("/api/auth/setup", async (c) => {
  await ensureDatabaseReady(c.env.DB);
  const countRow = await c.env.DB
    .prepare("SELECT COUNT(*) as count FROM users")
    .first<{ count: number }>();

  if (countRow && Number(countRow.count) > 0) {
    return c.json({ error: "Initial admin setup is already complete." }, 403);
  }

  const body = await c.req.json<{
    email?: string;
    fullName?: string;
    password?: string;
  }>();

  const email = (body.email ?? "").trim().toLowerCase();
  const fullName = (body.fullName ?? "").trim();
  const password = body.password ?? "";

  if (email !== INITIAL_ADMIN_EMAIL) {
    return c.json(
      { error: `Initial admin setup is restricted to ${INITIAL_ADMIN_EMAIL}.` },
      403
    );
  }
  if (!fullName) {
    return c.json({ error: "Full name is required." }, 400);
  }
  if (password.length < 10) {
    return c.json({ error: "Password must be at least 10 characters long." }, 400);
  }

  const id = createId("usr");
  const now = new Date().toISOString();
  const passwordHash = await hashPassword(password);

  await drizzle(c.env.DB).insert(users).values({
    id,
    email,
    fullName,
    role: "ADMIN",
    householdId: null,
    passwordHash,
    active: true,
    createdAt: now,
    updatedAt: now,
  });

  const { token, ttlSeconds } = await createSessionForUser(c.env.DB, id, "ADMIN");
  await recordStaffLogin(c.env.DB, {
    id,
    fullName,
    role: "ADMIN",
    defaultClassroomId: null,
  });
  c.header("Set-Cookie", buildSessionCookie(token, c.req.url, ttlSeconds));

  return c.json(
    {
      user: {
        id,
        email,
        fullName,
        role: "ADMIN" as UserRole,
        householdId: null,
        defaultClassroomId: null,
      },
    },
    201
  );
});

app.post("/api/auth/login", async (c) => {
  await ensureDatabaseReady(c.env.DB);
  const body = await c.req.json<{ email?: string; password?: string }>();
  const email = (body.email ?? "").trim().toLowerCase();
  const password = body.password ?? "";

  if (!email || !password) {
    return c.json({ error: "Email and password are required." }, 400);
  }

  const [user] = await drizzle(c.env.DB)
    .select()
    .from(users)
    .where(and(eq(users.email, email), eq(users.active, true)))
    .limit(1);

  if (!user) {
    return c.json({ error: "Invalid email or password." }, 401);
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    return c.json({ error: "Invalid email or password." }, 401);
  }

  const role = user.role as UserRole;
  const { token, ttlSeconds } = await createSessionForUser(c.env.DB, user.id, role);
  await recordStaffLogin(c.env.DB, {
    id: user.id,
    fullName: user.fullName,
    role,
    defaultClassroomId: user.defaultClassroomId ?? null,
  });
  c.header("Set-Cookie", buildSessionCookie(token, c.req.url, ttlSeconds));

  return c.json({
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role,
      householdId: user.householdId,
      defaultClassroomId: user.defaultClassroomId ?? null,
    },
  });
});

app.post("/api/auth/logout", async (c) => {
  await ensureDatabaseReady(c.env.DB);
  const token = parseCookie(c.req.header("Cookie"), SESSION_COOKIE_NAME);
  if (token) {
    const tokenHash = await hashSessionToken(token);
    await drizzle(c.env.DB).delete(sessions).where(eq(sessions.id, tokenHash));
  }
  c.header("Set-Cookie", buildClearSessionCookie(c.req.url));
  return c.json({ ok: true });
});

app.get("/api/auth/invite", async (c) => {
  await ensureDatabaseReady(c.env.DB);
  const rawToken = c.req.query("token")?.trim();
  if (!rawToken) {
    return c.json({ valid: false, error: "Invite token is missing." }, 400);
  }

  const tokenHash = await hashSessionToken(rawToken);
  const nowIso = new Date().toISOString();
  const db = drizzle(c.env.DB);

  const [inviteRow] = await db
    .select()
    .from(authTokens)
    .where(
      and(
        eq(authTokens.id, tokenHash),
        eq(authTokens.purpose, "INVITE"),
        isNull(authTokens.usedAt),
        gt(authTokens.expiresAt, nowIso)
      )
    )
    .limit(1);

  if (!inviteRow) {
    return c.json({ valid: false, error: "This invite link is invalid or has expired." }, 400);
  }

  const [user] = await db
    .select({
      email: users.email,
      fullName: users.fullName,
      role: users.role,
      active: users.active,
    })
    .from(users)
    .where(eq(users.id, inviteRow.userId))
    .limit(1);

  if (!user || !user.active) {
    return c.json({ valid: false, error: "This account is no longer active." }, 400);
  }

  return c.json({
    valid: true,
    email: user.email,
    fullName: user.fullName,
    role: user.role as UserRole,
  });
});

app.post("/api/auth/accept-invite", async (c) => {
  await ensureDatabaseReady(c.env.DB);
  const body = await c.req.json<{ token?: string; password?: string }>();
  const rawToken = body.token?.trim();
  const password = body.password ?? "";

  if (!rawToken) {
    return c.json({ error: "Invite token is missing." }, 400);
  }
  if (password.length < 8) {
    return c.json({ error: "Password must be at least 8 characters long." }, 400);
  }

  const tokenHash = await hashSessionToken(rawToken);
  const nowIso = new Date().toISOString();
  const db = drizzle(c.env.DB);

  const [inviteRow] = await db
    .select()
    .from(authTokens)
    .where(
      and(
        eq(authTokens.id, tokenHash),
        eq(authTokens.purpose, "INVITE"),
        isNull(authTokens.usedAt),
        gt(authTokens.expiresAt, nowIso)
      )
    )
    .limit(1);

  if (!inviteRow) {
    return c.json({ error: "This invite link is invalid or has expired." }, 400);
  }

  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, inviteRow.userId), eq(users.active, true)))
    .limit(1);

  if (!user) {
    return c.json({ error: "This account is no longer active." }, 400);
  }

  const passwordHash = await hashPassword(password);
  await db
    .update(users)
    .set({ passwordHash, updatedAt: nowIso })
    .where(eq(users.id, user.id));

  await db
    .update(authTokens)
    .set({ usedAt: nowIso })
    .where(eq(authTokens.id, tokenHash));

  const role = user.role as UserRole;
  const { token: sessionToken, ttlSeconds } = await createSessionForUser(c.env.DB, user.id, role);
  await recordStaffLogin(c.env.DB, {
    id: user.id,
    fullName: user.fullName,
    role,
    defaultClassroomId: user.defaultClassroomId ?? null,
  });
  c.header("Set-Cookie", buildSessionCookie(sessionToken, c.req.url, ttlSeconds));

  return c.json({
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role,
      householdId: user.householdId,
      defaultClassroomId: user.defaultClassroomId ?? null,
    },
  });
});

// ---------------------------------------------------------------------------
// Global Auth Middleware (protects ALL other /api/* routes)
// ---------------------------------------------------------------------------

app.use("/api/*", async (c, next) => {
  const path = c.req.path;
  if (path === "/api/health" || path.startsWith("/api/auth/")) {
    await next();
    return;
  }

  await ensureDatabaseReady(c.env.DB);
  const user = await resolveSessionUser(c.env.DB, c.req.header("Cookie"));
  if (!user) {
    return c.json({ error: "Authentication required" }, 401);
  }

  c.set("user", user);
  await next();
});

app.route("/api", phase2);
app.route("/api/ami", amiRoutes);

// ---------------------------------------------------------------------------
// Bootstrap (authenticated)
// ---------------------------------------------------------------------------

app.get("/api/bootstrap", async (c) => {
  const db = drizzle(c.env.DB);
  const currentUser = c.get("user");

  const [programList, classroomList, studentList, obsList, curList, teksList] = await Promise.all([
    db.select().from(programs).orderBy(asc(programs.sortOrder)),
    db.select().from(classrooms).orderBy(asc(classrooms.name)),
    db
      .select({
        id: students.id,
        allergy: students.allergyMedicalAlerts,
        householdId: students.householdId,
      })
      .from(students),
    db.select({ id: observations.id }).from(observations),
    db.select({ id: curriculumItems.id }).from(curriculumItems),
    db.select({ id: teksStandards.id }).from(teksStandards),
  ]);

  const scopedStudents =
    currentUser.role === "PARENT"
      ? studentList.filter((s) => Boolean(currentUser.householdId) && s.householdId === currentUser.householdId)
      : studentList;

  return c.json({
    programs: programList,
    classrooms: classroomList,
    domains: OBSERVATION_DOMAINS,
    stats: {
      students: scopedStudents.length,
      allergyAlerts:
        currentUser.role === "PARENT" ? 0 : scopedStudents.filter((s) => Boolean(s.allergy)).length,
      observations: currentUser.role === "PARENT" ? 0 : obsList.length,
      curriculumItems: curList.length,
      teksStandards: teksList.length,
    },
  });
});

// ---------------------------------------------------------------------------
// Admin Only: Team & Parent User Management
// ---------------------------------------------------------------------------

app.get("/api/users", async (c) => {
  const currentUser = c.get("user");
  if (currentUser.role !== "ADMIN") {
    return c.json({ error: "Admin access required" }, 403);
  }

  const db = drizzle(c.env.DB);
  const [userRows, householdRows] = await Promise.all([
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
      .from(users)
      .orderBy(asc(users.role), asc(users.fullName)),
    db
      .select({
        id: households.id,
        familyName: households.familyName,
        primaryGuardianName: households.primaryGuardianName,
        primaryEmail: households.primaryEmail,
        secondaryGuardianName: households.secondaryGuardianName,
        secondaryEmail: households.secondaryEmail,
      })
      .from(households)
      .orderBy(asc(households.familyName)),
  ]);

  return c.json({ users: userRows, households: householdRows });
});

app.post("/api/users", async (c) => {
  const currentUser = c.get("user");
  if (currentUser.role !== "ADMIN") {
    return c.json({ error: "Admin access required" }, 403);
  }

  const body = await c.req.json<{
    email?: string;
    fullName?: string;
    role?: string;
    householdId?: string | null;
    defaultClassroomId?: string | null;
    password?: string;
    sendInvite?: boolean;
  }>();

  const email = (body.email ?? "").trim().toLowerCase();
  const fullName = (body.fullName ?? "").trim();
  const roleRaw = (body.role ?? "GUIDE").toUpperCase();
  const providedPassword = body.password?.trim() ? body.password : "";
  const householdId = body.householdId?.trim() || null;
  const defaultClassroomId =
    roleRaw === "PARENT" ? null : body.defaultClassroomId?.trim() || null;

  if (!email || !email.includes("@")) {
    return c.json({ error: "A valid email address is required." }, 400);
  }
  if (!fullName) {
    return c.json({ error: "Full name is required." }, 400);
  }
  if (!USER_ROLES.includes(roleRaw as UserRole)) {
    return c.json({ error: `Invalid role. Allowed: ${USER_ROLES.join(", ")}` }, 400);
  }
  if (providedPassword && providedPassword.length < 8) {
    return c.json({ error: "Temporary password must be at least 8 characters long." }, 400);
  }
  if (roleRaw === "PARENT" && !householdId) {
    return c.json({ error: "Select a family household for parent accounts." }, 400);
  }

  const db = drizzle(c.env.DB);
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing) {
    return c.json({ error: "A user with this email already exists." }, 409);
  }

  if (householdId) {
    const [hh] = await db
      .select({ id: households.id })
      .from(households)
      .where(eq(households.id, householdId))
      .limit(1);
    if (!hh) {
      return c.json({ error: "Selected household not found." }, 404);
    }
  }

  if (defaultClassroomId) {
    const [cls] = await db
      .select({ id: classrooms.id })
      .from(classrooms)
      .where(eq(classrooms.id, defaultClassroomId))
      .limit(1);
    if (!cls) {
      return c.json({ error: "Selected home classroom not found." }, 404);
    }
  }

  const id = createId("usr");
  const now = new Date().toISOString();
  // When no password is supplied, store an unguessable random hash until the invite link is accepted
  const passwordHash = await hashPassword(providedPassword || generateSessionToken());

  await db.insert(users).values({
    id,
    email,
    fullName,
    role: roleRaw,
    householdId: roleRaw === "PARENT" ? householdId : null,
    defaultClassroomId,
    passwordHash,
    active: true,
    createdAt: now,
    updatedAt: now,
  });

  let inviteUrl: string | null = null;
  let emailSent = false;
  let emailReason: string | undefined;

  if (body.sendInvite !== false) {
    const invite = await createInviteForUser(c.env.DB, c.req.url, id);
    inviteUrl = invite.inviteUrl;
    const mailResult = await sendInviteEmail(c.env, {
      to: email,
      fullName,
      role: roleRaw,
      inviteUrl,
    });
    emailSent = mailResult.sent;
    emailReason = mailResult.reason;
  }

  return c.json(
    {
      user: {
        id,
        email,
        fullName,
        role: roleRaw,
        householdId: roleRaw === "PARENT" ? householdId : null,
        defaultClassroomId,
        active: true,
        createdAt: now,
        updatedAt: now,
      },
      inviteUrl,
      emailSent,
      emailReason,
    },
    201
  );
});

app.post("/api/users/:id/resend-invite", async (c) => {
  const currentUser = c.get("user");
  if (currentUser.role !== "ADMIN") {
    return c.json({ error: "Admin access required" }, 403);
  }

  const targetId = c.req.param("id");
  const db = drizzle(c.env.DB);
  const [target] = await db.select().from(users).where(eq(users.id, targetId)).limit(1);
  if (!target) {
    return c.json({ error: "User not found" }, 404);
  }
  if (!target.active) {
    return c.json({ error: "Cannot send an invite to a disabled account." }, 400);
  }

  const invite = await createInviteForUser(c.env.DB, c.req.url, target.id);
  const mailResult = await sendInviteEmail(c.env, {
    to: target.email,
    fullName: target.fullName,
    role: target.role,
    inviteUrl: invite.inviteUrl,
  });

  return c.json({
    inviteUrl: invite.inviteUrl,
    emailSent: mailResult.sent,
    emailReason: mailResult.reason,
  });
});

app.patch("/api/users/:id", async (c) => {
  const currentUser = c.get("user");
  if (currentUser.role !== "ADMIN") {
    return c.json({ error: "Admin access required" }, 403);
  }

  const targetId = c.req.param("id");
  const db = drizzle(c.env.DB);
  const [existing] = await db.select().from(users).where(eq(users.id, targetId)).limit(1);
  if (!existing) {
    return c.json({ error: "User not found" }, 404);
  }

  const body = await c.req.json<{
    active?: boolean;
    password?: string;
    defaultClassroomId?: string | null;
  }>();

  if (body.active === false && targetId === currentUser.id) {
    return c.json({ error: "You cannot deactivate your own admin account." }, 400);
  }

  const now = new Date().toISOString();
  const nextActive = body.active !== undefined ? Boolean(body.active) : existing.active;
  let nextPasswordHash = existing.passwordHash;
  let nextDefaultClassroomId = existing.defaultClassroomId ?? null;

  if (body.defaultClassroomId !== undefined) {
    if (existing.role === "PARENT") {
      nextDefaultClassroomId = null;
    } else {
      const candidate = body.defaultClassroomId?.trim() || null;
      if (candidate) {
        const [cls] = await db
          .select({ id: classrooms.id })
          .from(classrooms)
          .where(eq(classrooms.id, candidate))
          .limit(1);
        if (!cls) {
          return c.json({ error: "Selected home classroom not found." }, 404);
        }
      }
      nextDefaultClassroomId = candidate;
    }
  }

  if (body.password !== undefined) {
    if (body.password.length < 8) {
      return c.json({ error: "New password must be at least 8 characters long." }, 400);
    }
    nextPasswordHash = await hashPassword(body.password);
  }

  await db
    .update(users)
    .set({
      active: nextActive,
      passwordHash: nextPasswordHash,
      defaultClassroomId: nextDefaultClassroomId,
      updatedAt: now,
    })
    .where(eq(users.id, targetId));

  if (!nextActive) {
    await db.delete(sessions).where(eq(sessions.userId, targetId));
  }

  return c.json({
    user: {
      id: existing.id,
      email: existing.email,
      fullName: existing.fullName,
      role: existing.role,
      householdId: existing.householdId,
      defaultClassroomId: nextDefaultClassroomId,
      active: nextActive,
      createdAt: existing.createdAt,
      updatedAt: now,
    },
  });
});

// ---------------------------------------------------------------------------
// School Settings: Classrooms Management (ADMIN only)
// ---------------------------------------------------------------------------

const ALLOWED_FRAMEWORKS = ["AMI", "NAMC", "HYBRID"] as const;

app.post("/api/classrooms", async (c) => {
  if (c.get("user").role !== "ADMIN") {
    return c.json({ error: "Admin access required" }, 403);
  }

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

  const capacity =
    body.capacity !== undefined && body.capacity !== null && !Number.isNaN(Number(body.capacity))
      ? Number(body.capacity)
      : null;
  const ratioTarget =
    body.ratioTarget !== undefined && body.ratioTarget !== null && !Number.isNaN(Number(body.ratioTarget))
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
  if (c.get("user").role !== "ADMIN") {
    return c.json({ error: "Admin access required" }, 403);
  }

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

app.delete("/api/classrooms/:id", async (c) => {
  if (c.get("user").role !== "ADMIN") {
    return c.json({ error: "Admin access required" }, 403);
  }

  const classroomId = c.req.param("id");
  const db = drizzle(c.env.DB);
  const [existing] = await db
    .select({ id: classrooms.id, name: classrooms.name })
    .from(classrooms)
    .where(eq(classrooms.id, classroomId))
    .limit(1);
  if (!existing) {
    return c.json({ error: "Classroom not found" }, 404);
  }

  // Safely unassign references before deleting so zero student/observation/newsletter data is ever lost
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE students SET classroom_id = NULL WHERE classroom_id = ?").bind(classroomId),
    c.env.DB.prepare("UPDATE users SET default_classroom_id = NULL WHERE default_classroom_id = ?").bind(classroomId),
    c.env.DB.prepare("UPDATE observations SET classroom_id = NULL WHERE classroom_id = ?").bind(classroomId),
    c.env.DB.prepare("UPDATE newsletters SET classroom_id = NULL WHERE classroom_id = ?").bind(classroomId),
    c.env.DB.prepare("UPDATE signup_events SET classroom_id = NULL WHERE classroom_id = ?").bind(classroomId),
    c.env.DB.prepare("UPDATE student_enrollments SET classroom_id = NULL WHERE classroom_id = ?").bind(classroomId),
    c.env.DB.prepare("DELETE FROM daily_non_negotiables WHERE classroom_id = ?").bind(classroomId),
    c.env.DB.prepare("DELETE FROM guide_todos WHERE classroom_id = ?").bind(classroomId),
    c.env.DB.prepare("DELETE FROM classrooms WHERE id = ?").bind(classroomId),
  ]);

  return c.json({ ok: true, deletedId: classroomId });
});

// ---------------------------------------------------------------------------
// Households & Manual Student Management (Phase 1 SIS CRUD)
// ---------------------------------------------------------------------------

function extractLastName(fullName?: string | null): string {
  const parts = (fullName ?? "").trim().split(/\s+/).filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1] : "";
}

function buildDefaultFamilyName(
  studentLastName: string,
  primaryGuardianName?: string | null,
  secondaryGuardianName?: string | null
): string {
  const last1 = extractLastName(primaryGuardianName);
  const last2 = extractLastName(secondaryGuardianName);
  if (last1 && last2 && last1.toLowerCase() !== last2.toLowerCase()) {
    return `${last1} / ${last2} Family`;
  }
  const primary = last1 || last2 || studentLastName;
  return `${primary} Family`;
}

app.get("/api/households", async (c) => {
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }
  const db = drizzle(c.env.DB);
  const rows = await db
    .select({
      id: households.id,
      familyName: households.familyName,
      primaryGuardianName: households.primaryGuardianName,
      primaryEmail: households.primaryEmail,
      primaryPhone: households.primaryPhone,
      secondaryGuardianName: households.secondaryGuardianName,
      secondaryEmail: households.secondaryEmail,
      secondaryPhone: households.secondaryPhone,
    })
    .from(households)
    .orderBy(asc(households.familyName));

  return c.json({ households: rows });
});

app.post("/api/students", async (c) => {
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }

  const db = drizzle(c.env.DB);
  const body = await c.req.json<{
    firstName?: string;
    lastName?: string;
    preferredName?: string;
    dateOfBirth?: string | null;
    gender?: string | null;
    classroomId?: string | null;
    allergyMedicalAlerts?: string | null;
    customFields?: Record<string, string>;
    householdId?: string;
    newHousehold?: {
      familyName?: string;
      primaryGuardianName?: string | null;
      primaryEmail?: string | null;
      primaryPhone?: string | null;
      secondaryGuardianName?: string | null;
      secondaryEmail?: string | null;
      secondaryPhone?: string | null;
    };
  }>();

  const firstName = body.firstName?.trim();
  const lastName = body.lastName?.trim();
  if (!firstName || !lastName) {
    return c.json({ error: "First name and last name are required." }, 400);
  }

  const now = new Date().toISOString();
  let householdId = body.householdId?.trim() || "";

  if (householdId) {
    const [hh] = await db
      .select({ id: households.id })
      .from(households)
      .where(eq(households.id, householdId))
      .limit(1);
    if (!hh) {
      return c.json({ error: "Selected family household not found." }, 404);
    }
  } else {
    householdId = createId("hh");
    const primaryGuardianName = body.newHousehold?.primaryGuardianName?.trim() || null;
    const secondaryGuardianName = body.newHousehold?.secondaryGuardianName?.trim() || null;
    const familyName =
      body.newHousehold?.familyName?.trim() ||
      buildDefaultFamilyName(lastName, primaryGuardianName, secondaryGuardianName);
    await db.insert(households).values({
      id: householdId,
      familyName,
      primaryGuardianName,
      primaryEmail: body.newHousehold?.primaryEmail?.trim() || null,
      primaryPhone: body.newHousehold?.primaryPhone?.trim() || null,
      secondaryGuardianName,
      secondaryEmail: body.newHousehold?.secondaryEmail?.trim() || null,
      secondaryPhone: body.newHousehold?.secondaryPhone?.trim() || null,
      createdAt: now,
      updatedAt: now,
    });
  }

  let classroomId: string | null = body.classroomId?.trim() || null;
  if (classroomId) {
    const [cls] = await db
      .select({ id: classrooms.id })
      .from(classrooms)
      .where(eq(classrooms.id, classroomId))
      .limit(1);
    if (!cls) classroomId = null;
  }

  const id = createId("stu");
  const cleanCustomFields: Record<string, string> = {};
  for (const [k, v] of Object.entries(body.customFields ?? {})) {
    const key = k.trim();
    const val = String(v ?? "").trim();
    if (key && val) cleanCustomFields[key] = val;
  }

  await db.insert(students).values({
    id,
    householdId,
    classroomId,
    firstName,
    lastName,
    preferredName: body.preferredName?.trim() || firstName,
    dateOfBirth: body.dateOfBirth?.trim() || null,
    gender: body.gender?.trim() || null,
    enrollmentStatus: "ACTIVE",
    allergyMedicalAlerts: body.allergyMedicalAlerts?.trim() || null,
    customFieldsJson: JSON.stringify(cleanCustomFields),
    createdAt: now,
    updatedAt: now,
  });

  const [created] = await db.select().from(students).where(eq(students.id, id)).limit(1);
  return c.json({ student: created }, 201);
});

app.patch("/api/students/:id", async (c) => {
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }

  const db = drizzle(c.env.DB);
  const studentId = c.req.param("id");
  const [existing] = await db.select().from(students).where(eq(students.id, studentId)).limit(1);
  if (!existing) {
    return c.json({ error: "Student not found" }, 404);
  }

  const body = await c.req.json<{
    firstName?: string;
    lastName?: string;
    preferredName?: string;
    dateOfBirth?: string | null;
    gender?: string | null;
    classroomId?: string | null;
    enrollmentStatus?: string;
    allergyMedicalAlerts?: string | null;
    avatarMediaId?: string | null;
    customFields?: Record<string, string>;
    household?: {
      familyName?: string;
      primaryGuardianName?: string | null;
      primaryEmail?: string | null;
      primaryPhone?: string | null;
      secondaryGuardianName?: string | null;
      secondaryEmail?: string | null;
      secondaryPhone?: string | null;
    };
  }>();

  const now = new Date().toISOString();
  const nextFirstName = body.firstName !== undefined ? body.firstName.trim() : existing.firstName;
  const nextLastName = body.lastName !== undefined ? body.lastName.trim() : existing.lastName;
  if (!nextFirstName || !nextLastName) {
    return c.json({ error: "First name and last name cannot be empty." }, 400);
  }

  let nextCustomFieldsJson = existing.customFieldsJson;
  if (body.customFields !== undefined) {
    const cleanCustomFields: Record<string, string> = {};
    for (const [k, v] of Object.entries(body.customFields)) {
      const key = k.trim();
      const val = String(v ?? "").trim();
      if (key && val) cleanCustomFields[key] = val;
    }
    nextCustomFieldsJson = JSON.stringify(cleanCustomFields);
  }

  await db
    .update(students)
    .set({
      firstName: nextFirstName,
      lastName: nextLastName,
      preferredName:
        body.preferredName !== undefined ? body.preferredName.trim() || nextFirstName : existing.preferredName,
      dateOfBirth:
        body.dateOfBirth !== undefined ? body.dateOfBirth?.trim() || null : existing.dateOfBirth,
      gender:
        body.gender !== undefined ? body.gender?.trim() || null : existing.gender,
      classroomId:
        body.classroomId !== undefined ? body.classroomId?.trim() || null : existing.classroomId,
      enrollmentStatus:
        body.enrollmentStatus !== undefined ? body.enrollmentStatus.trim() || "ACTIVE" : existing.enrollmentStatus,
      allergyMedicalAlerts:
        body.allergyMedicalAlerts !== undefined
          ? body.allergyMedicalAlerts?.trim() || null
          : existing.allergyMedicalAlerts,
      avatarMediaId:
        body.avatarMediaId !== undefined
          ? body.avatarMediaId?.trim() || null
          : existing.avatarMediaId,
      customFieldsJson: nextCustomFieldsJson,
      updatedAt: now,
    })
    .where(eq(students.id, studentId));

  if (body.household) {
    const [hh] = await db
      .select()
      .from(households)
      .where(eq(households.id, existing.householdId))
      .limit(1);
    if (hh) {
      await db
        .update(households)
        .set({
          familyName: body.household.familyName?.trim() || hh.familyName,
          primaryGuardianName:
            body.household.primaryGuardianName !== undefined
              ? body.household.primaryGuardianName?.trim() || null
              : hh.primaryGuardianName,
          primaryEmail:
            body.household.primaryEmail !== undefined
              ? body.household.primaryEmail?.trim() || null
              : hh.primaryEmail,
          primaryPhone:
            body.household.primaryPhone !== undefined
              ? body.household.primaryPhone?.trim() || null
              : hh.primaryPhone,
          secondaryGuardianName:
            body.household.secondaryGuardianName !== undefined
              ? body.household.secondaryGuardianName?.trim() || null
              : hh.secondaryGuardianName,
          secondaryEmail:
            body.household.secondaryEmail !== undefined
              ? body.household.secondaryEmail?.trim() || null
              : hh.secondaryEmail,
          secondaryPhone:
            body.household.secondaryPhone !== undefined
              ? body.household.secondaryPhone?.trim() || null
              : hh.secondaryPhone,
          updatedAt: now,
        })
        .where(eq(households.id, hh.id));
    }
  }

  const [updated] = await db.select().from(students).where(eq(students.id, studentId)).limit(1);
  return c.json({ student: updated });
});

app.delete("/api/students/:id", async (c) => {
  if (c.get("user").role !== "ADMIN") {
    return c.json({ error: "Admin access required" }, 403);
  }
  const db = drizzle(c.env.DB);
  const studentId = c.req.param("id");
  const [existing] = await db.select({ id: students.id }).from(students).where(eq(students.id, studentId)).limit(1);
  if (!existing) {
    return c.json({ error: "Student not found" }, 404);
  }

  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM observation_students WHERE student_id = ?").bind(studentId),
    c.env.DB.prepare("DELETE FROM student_lesson_progress WHERE student_id = ?").bind(studentId),
    c.env.DB.prepare("DELETE FROM students WHERE id = ?").bind(studentId),
  ]);

  return c.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Admin Only: Clear Synthetic Demo Data (Preserves Real Data, Classrooms & Curriculum)
// ---------------------------------------------------------------------------

const DEMO_OBS_IDS = ["obs-1", "obs-2", "obs-3", "obs-4", "obs-5", "obs-6"];
const DEMO_STUDENT_IDS = [
  "stu-sofia",
  "stu-leo",
  "stu-maya",
  "stu-noah",
  "stu-ava",
  "stu-elijah",
  "stu-zara",
  "stu-owen",
];
const DEMO_HOUSEHOLD_IDS = [
  "hh-alvarez",
  "hh-brooks",
  "hh-chen",
  "hh-dawson",
  "hh-okafor",
  "hh-reid",
];

app.post("/api/admin/clear-demo-data", async (c) => {
  if (c.get("user").role !== "ADMIN") {
    return c.json({ error: "Admin access required" }, 403);
  }

  const db = drizzle(c.env.DB);
  const [existingObs, existingStu] = await Promise.all([
    db.select({ id: observations.id }).from(observations).where(inArray(observations.id, DEMO_OBS_IDS)),
    db.select({ id: students.id }).from(students).where(inArray(students.id, DEMO_STUDENT_IDS)),
  ]);

  const stmts: D1PreparedStatement[] = [];
  for (const id of DEMO_OBS_IDS) {
    stmts.push(c.env.DB.prepare("DELETE FROM observation_students WHERE observation_id = ?").bind(id));
    stmts.push(c.env.DB.prepare("DELETE FROM observations WHERE id = ?").bind(id));
  }
  for (const id of DEMO_STUDENT_IDS) {
    stmts.push(c.env.DB.prepare("DELETE FROM observation_students WHERE student_id = ?").bind(id));
    stmts.push(c.env.DB.prepare("DELETE FROM student_lesson_progress WHERE student_id = ?").bind(id));
    stmts.push(c.env.DB.prepare("DELETE FROM students WHERE id = ?").bind(id));
  }

  if (stmts.length > 0) {
    await c.env.DB.batch(stmts);
  }

  // Delete demo households only if no real students or users still reference them
  let clearedHouseholds = 0;
  for (const hhId of DEMO_HOUSEHOLD_IDS) {
    const stuCount = await c.env.DB
      .prepare("SELECT COUNT(*) as count FROM students WHERE household_id = ?")
      .bind(hhId)
      .first<{ count: number }>();
    const usrCount = await c.env.DB
      .prepare("SELECT COUNT(*) as count FROM users WHERE household_id = ?")
      .bind(hhId)
      .first<{ count: number }>();
    if ((stuCount?.count ?? 0) === 0 && (usrCount?.count ?? 0) === 0) {
      const hhExists = await c.env.DB
        .prepare("SELECT id FROM households WHERE id = ?")
        .bind(hhId)
        .first<{ id: string }>();
      if (hhExists) {
        await c.env.DB.prepare("DELETE FROM households WHERE id = ?").bind(hhId).run();
        clearedHouseholds += 1;
      }
    }
  }

  return c.json({
    ok: true,
    cleared: {
      students: existingStu.length,
      observations: existingObs.length,
      households: clearedHouseholds,
    },
  });
});

// ---------------------------------------------------------------------------
// Private R2 Photo & Video Uploads (Strict Auth + Parent Household Scoping)
// ---------------------------------------------------------------------------

const MAX_MEDIA_BYTES = 25 * 1024 * 1024; // 25 MB per file

app.post("/api/media/upload", async (c) => {
  const currentUser = c.get("user");
  if (currentUser.role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }

  const formData = await c.req.formData();
  const fileEntry = formData.get("file");
  const observationId = String(formData.get("observationId") ?? "").trim() || null;
  const caption = String(formData.get("caption") ?? "").trim() || null;

  if (!fileEntry || typeof fileEntry === "string") {
    return c.json({ error: "A photo or video file is required." }, 400);
  }

  const file = fileEntry as File;
  if (!file.type || (!file.type.startsWith("image/") && !file.type.startsWith("video/"))) {
    return c.json({ error: "Only image and video files are allowed." }, 400);
  }
  if (file.size <= 0 || file.size > MAX_MEDIA_BYTES) {
    return c.json({ error: "File size must be between 1 byte and 25 MB." }, 400);
  }

  if (observationId) {
    const [obs] = await drizzle(c.env.DB)
      .select({ id: observations.id })
      .from(observations)
      .where(eq(observations.id, observationId))
      .limit(1);
    if (!obs) {
      return c.json({ error: "Observation not found." }, 404);
    }
  }

  const id = createId("med");
  const extMatch = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "");
  const fallbackExt = file.type.startsWith("video/") ? "mp4" : "jpg";
  const ext = extMatch && extMatch.length <= 5 ? extMatch : fallbackExt;
  const monthPrefix = new Date().toISOString().slice(0, 7);
  const r2Key = `media/${monthPrefix}/${id}.${ext}`;
  const now = new Date().toISOString();

  await c.env.MEDIA.put(r2Key, await file.arrayBuffer(), {
    httpMetadata: { contentType: file.type },
  });

  const mediaType = file.type.startsWith("video/") ? "VIDEO" : "PHOTO";

  await drizzle(c.env.DB).insert(mediaAssets).values({
    id,
    observationId,
    r2Key,
    mediaType,
    mimeType: file.type,
    sizeBytes: file.size,
    caption,
    uploadedBy: currentUser.id,
    createdAt: now,
  });

  return c.json(
    {
      asset: {
        id,
        observationId,
        mediaType,
        mimeType: file.type,
        sizeBytes: file.size,
        caption,
        url: `/api/media/${id}/file`,
      },
    },
    201
  );
});

app.get("/api/media/:id/file", async (c) => {
  const currentUser = c.get("user");
  const mediaId = c.req.param("id");
  const db = drizzle(c.env.DB);

  const [asset] = await db
    .select()
    .from(mediaAssets)
    .where(eq(mediaAssets.id, mediaId))
    .limit(1);

  if (!asset) {
    return c.json({ error: "Media file not found" }, 404);
  }

  if (currentUser.role === "PARENT") {
    if (!currentUser.householdId) {
      return c.json({ error: "Access denied" }, 403);
    }

    if (!asset.observationId) {
      // 1. Allow viewing own child's student profile avatar photo
      const matchingAvatars = await db
        .select({ id: students.id })
        .from(students)
        .where(
          and(
            eq(students.householdId, currentUser.householdId),
            eq(students.avatarMediaId, asset.id)
          )
        )
        .limit(1);

      if (matchingAvatars.length === 0) {
        // 2. Otherwise allow viewing published newsletter header banners OR inline gallery photos scoped to the family's classrooms
        const pubNewsletters = await db
          .select({
            classroomId: newsletters.classroomId,
            status: newsletters.status,
            bannerMediaId: newsletters.bannerMediaId,
            blocksJson: newsletters.blocksJson,
          })
          .from(newsletters)
          .where(eq(newsletters.status, "PUBLISHED"));

        const matchingNewsletters = pubNewsletters.filter((n) => {
          if (n.bannerMediaId === asset.id) return true;
          if (!n.blocksJson) return false;
          const parsed = safeJsonParse<{ galleryMediaIds?: string[] }>(n.blocksJson, {});
          return Array.isArray(parsed.galleryMediaIds) && parsed.galleryMediaIds.includes(asset.id);
        });

        if (matchingNewsletters.length === 0) {
          return c.json({ error: "Access denied" }, 403);
        }
        const familyStudents = await db
          .select({ classroomId: students.classroomId })
          .from(students)
          .where(eq(students.householdId, currentUser.householdId));
        const familyClassrooms = new Set(
          familyStudents.map((s) => s.classroomId).filter((id): id is string => Boolean(id))
        );
        const allowedBanner = matchingNewsletters.some(
          (n) => !n.classroomId || familyClassrooms.has(n.classroomId)
        );
        if (!allowedBanner) {
          return c.json({ error: "Access denied" }, 403);
        }
      }
    } else {
      const [obs] = await db
        .select({ id: observations.id, visibility: observations.visibility })
        .from(observations)
        .where(eq(observations.id, asset.observationId))
        .limit(1);

      if (!obs || obs.visibility !== "PUBLISHED") {
        return c.json({ error: "Access denied" }, 403);
      }

      const obsLinks = await db
        .select({ studentId: observationStudents.studentId })
        .from(observationStudents)
        .where(eq(observationStudents.observationId, obs.id));

      if (obsLinks.length === 0) {
        return c.json({ error: "Access denied" }, 403);
      }

      const taggedStudents = await db
        .select({ householdId: students.householdId })
        .from(students)
        .where(inArray(students.id, obsLinks.map((l) => l.studentId)));

      const belongsToFamily = taggedStudents.some(
        (s) => s.householdId === currentUser.householdId
      );
      if (!belongsToFamily) {
        return c.json({ error: "Access denied" }, 403);
      }
    }
  }

  const object = await c.env.MEDIA.get(asset.r2Key);
  if (!object) {
    return c.json({ error: "Media object missing in storage" }, 404);
  }

  return new Response(object.body, {
    status: 200,
    headers: {
      "Content-Type": asset.mimeType,
      "Cache-Control": "private, max-age=3600",
    },
  });
});

// ---------------------------------------------------------------------------
// Students & Full Student Breakdown (strictly scoped for PARENT)
// ---------------------------------------------------------------------------

app.get("/api/students", async (c) => {
  const db = drizzle(c.env.DB);
  const currentUser = c.get("user");

  if (currentUser.role === "PARENT" && !currentUser.householdId) {
    return c.json({ students: [] });
  }

  const classroomId = c.req.query("classroomId")?.trim();
  const statusFilter = (c.req.query("status")?.trim() || "ACTIVE").toUpperCase();
  const q = c.req.query("q")?.trim().toLowerCase();

  const [rawStudentRows, householdRows, classroomRows, programRows, progressRows] = await Promise.all([
    currentUser.role === "PARENT"
      ? db
          .select()
          .from(students)
          .where(eq(students.householdId, currentUser.householdId!))
          .orderBy(asc(students.firstName))
      : classroomId
      ? db.select().from(students).where(eq(students.classroomId, classroomId)).orderBy(asc(students.firstName))
      : db.select().from(students).orderBy(asc(students.firstName)),
    db.select().from(households),
    db.select().from(classrooms),
    db.select().from(programs),
    db.select().from(studentLessonProgress),
  ]);

  const studentRows = rawStudentRows.filter((s) => {
    if (currentUser.role === "PARENT" && classroomId && s.classroomId !== classroomId) {
      return false;
    }
    if (statusFilter === "ARCHIVED") {
      return s.enrollmentStatus !== "ACTIVE";
    }
    if (statusFilter === "ALL") {
      return true;
    }
    return s.enrollmentStatus === "ACTIVE";
  });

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
      primaryGuardianName: household?.primaryGuardianName ?? null,
      primaryEmail: household?.primaryEmail ?? null,
      primaryPhone: household?.primaryPhone ?? null,
      secondaryGuardianName: household?.secondaryGuardianName ?? null,
      secondaryEmail: household?.secondaryEmail ?? null,
      secondaryPhone: household?.secondaryPhone ?? null,
      classroomId: s.classroomId,
      classroomName: classroom?.name ?? "Unassigned",
      curriculumFramework: classroom?.curriculumFramework ?? "AMI",
      programId: program?.id ?? null,
      programName: program?.name ?? "Unassigned",
      firstName: s.firstName,
      lastName: s.lastName,
      preferredName: s.preferredName ?? s.firstName,
      dateOfBirth: s.dateOfBirth,
      gender: s.gender ?? null,
      enrollmentStatus: s.enrollmentStatus,
      allergyMedicalAlerts: s.allergyMedicalAlerts,
      avatarMediaId: s.avatarMediaId ?? null,
      avatarUrl: s.avatarMediaId ? `/api/media/${encodeURIComponent(s.avatarMediaId)}/file` : null,
      customFields: safeJsonParse<Record<string, string>>(s.customFieldsJson, {}),
      externalCordeliaId: currentUser.role === "PARENT" ? null : s.externalCordeliaId,
      externalMrxId: currentUser.role === "PARENT" ? null : s.externalMrxId,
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
      const haystack = `${s.firstName} ${s.lastName} ${s.preferredName} ${s.householdName} ${s.primaryGuardianName ?? ""} ${s.secondaryGuardianName ?? ""} ${s.primaryEmail ?? ""} ${s.secondaryEmail ?? ""} ${s.classroomName} ${s.allergyMedicalAlerts ?? ""}`.toLowerCase();
      return haystack.includes(q);
    });
  }

  return c.json({ students: items });
});

app.get("/api/students/:id", async (c) => {
  const db = drizzle(c.env.DB);
  const currentUser = c.get("user");
  const studentId = c.req.param("id");

  const [student] = await db.select().from(students).where(eq(students.id, studentId)).limit(1);
  if (!student) {
    return c.json({ error: "Student not found" }, 404);
  }

  if (currentUser.role === "PARENT" && student.householdId !== currentUser.householdId) {
    return c.json({ error: "Access denied" }, 403);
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
    allMediaRows,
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
    db.select().from(mediaAssets).orderBy(asc(mediaAssets.createdAt)),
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
        guideNotes: currentUser.role === "PARENT" ? null : p.guideNotes,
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

  const availableLessons =
    currentUser.role === "PARENT"
      ? []
      : allCurriculum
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

  const mediaByObsDetail = new Map<
    string,
    Array<{ id: string; mediaType: string; mimeType: string; caption: string | null; url: string }>
  >();
  for (const m of allMediaRows) {
    if (!m.observationId) continue;
    const list = mediaByObsDetail.get(m.observationId) ?? [];
    list.push({
      id: m.id,
      mediaType: m.mediaType,
      mimeType: m.mimeType,
      caption: m.caption,
      url: `/api/media/${m.id}/file`,
    });
    mediaByObsDetail.set(m.observationId, list);
  }

  const obsIdsForStudent = new Set(obsLinkRows.map((row) => row.observationId));
  const studentObservations = allObs
    .filter((o) => obsIdsForStudent.has(o.id))
    .filter((o) => (currentUser.role === "PARENT" ? o.visibility === "PUBLISHED" : true))
    .map((o) => {
      const lesson = o.curriculumItemId ? curriculumMap.get(o.curriculumItemId) ?? null : null;
      return {
        id: o.id,
        classroomId: o.classroomId,
        body: o.body,
        domains: safeJsonParse<string[]>(o.domainsJson, []),
        amiCodes: currentUser.role === "PARENT" ? null : safeJsonParse<Record<string, string | null> | null>(o.amiCodesJson, null),
        visibility: o.visibility as ObservationVisibility,
        observedAt: o.observedAt,
        authorId: o.authorId,
        lesson: lesson
          ? {
              id: lesson.id,
              title: lesson.title,
              area: lesson.area,
              parentFriendlySummary: lesson.parentFriendlySummary ?? null,
            }
          : null,
        media: mediaByObsDetail.get(o.id) ?? [],
      };
    });

  return c.json({
    student: {
      id: student.id,
      householdId: student.householdId,
      householdName: household?.familyName ?? "Unknown Family",
      primaryGuardianName: household?.primaryGuardianName ?? null,
      primaryEmail: household?.primaryEmail ?? null,
      primaryPhone: household?.primaryPhone ?? null,
      secondaryGuardianName: household?.secondaryGuardianName ?? null,
      secondaryEmail: household?.secondaryEmail ?? null,
      secondaryPhone: household?.secondaryPhone ?? null,
      classroomId: student.classroomId,
      classroomName: classroom?.name ?? "Unassigned",
      curriculumFramework: classroom?.curriculumFramework ?? "AMI",
      programId: program?.id ?? null,
      programName: program?.name ?? "Unassigned",
      firstName: student.firstName,
      lastName: student.lastName,
      preferredName: student.preferredName ?? student.firstName,
      dateOfBirth: student.dateOfBirth,
      gender: student.gender ?? null,
      enrollmentStatus: student.enrollmentStatus,
      allergyMedicalAlerts: student.allergyMedicalAlerts,
      avatarMediaId: student.avatarMediaId ?? null,
      avatarUrl: student.avatarMediaId
        ? `/api/media/${encodeURIComponent(student.avatarMediaId)}/file`
        : null,
      customFields: safeJsonParse<Record<string, string>>(student.customFieldsJson, {}),
      externalCordeliaId: currentUser.role === "PARENT" ? null : student.externalCordeliaId,
      externalMrxId: currentUser.role === "PARENT" ? null : student.externalMrxId,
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
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }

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

app.delete("/api/students/:id/progress/:curriculumItemId", async (c) => {
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }

  const studentId = c.req.param("id");
  const curriculumItemId = c.req.param("curriculumItemId");
  const db = drizzle(c.env.DB);

  await db
    .delete(studentLessonProgress)
    .where(
      and(
        eq(studentLessonProgress.studentId, studentId),
        eq(studentLessonProgress.curriculumItemId, curriculumItemId)
      )
    );

  return c.json({ ok: true, studentId, curriculumItemId });
});

// ---------------------------------------------------------------------------
// Decoupled Multi-Space Observations
// ---------------------------------------------------------------------------

app.get("/api/observations", async (c) => {
  const db = drizzle(c.env.DB);
  const currentUser = c.get("user");

  if (currentUser.role === "PARENT" && !currentUser.householdId) {
    return c.json({ observations: [] });
  }

  const classroomId = c.req.query("classroomId")?.trim();
  const studentId = c.req.query("studentId")?.trim();
  const domain = c.req.query("domain")?.trim();
  const visibility = c.req.query("visibility")?.trim();

  const [obsRows, linkRows, studentRows, classroomRows, curRows, mediaRows] = await Promise.all([
    classroomId
      ? db.select().from(observations).where(eq(observations.classroomId, classroomId)).orderBy(desc(observations.observedAt))
      : db.select().from(observations).orderBy(desc(observations.observedAt)),
    db.select().from(observationStudents),
    db.select().from(students),
    db.select().from(classrooms),
    db.select().from(curriculumItems),
    db.select().from(mediaAssets).orderBy(asc(mediaAssets.createdAt)),
  ]);

  const mediaByObs = new Map<
    string,
    Array<{ id: string; mediaType: string; mimeType: string; caption: string | null; url: string }>
  >();
  for (const m of mediaRows) {
    if (!m.observationId) continue;
    const list = mediaByObs.get(m.observationId) ?? [];
    list.push({
      id: m.id,
      mediaType: m.mediaType,
      mimeType: m.mimeType,
      caption: m.caption,
      url: `/api/media/${m.id}/file`,
    });
    mediaByObs.set(m.observationId, list);
  }

  const studentMap = new Map(studentRows.map((s) => [s.id, s]));
  const classroomMap = new Map(classroomRows.map((cls) => [cls.id, cls]));
  const curMap = new Map(curRows.map((item) => [item.id, item]));

  const allowedStudentIds =
    currentUser.role === "PARENT"
      ? new Set(
          studentRows
            .filter((s) => s.householdId === currentUser.householdId)
            .map((s) => s.id)
        )
      : null;

  const studentsByObs = new Map<string, Array<{ id: string; firstName: string; lastName: string; preferredName: string }>>();
  for (const link of linkRows) {
    const stu = studentMap.get(link.studentId);
    if (!stu) continue;
    if (allowedStudentIds && !allowedStudentIds.has(stu.id)) continue;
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
      amiCodes: currentUser.role === "PARENT" ? null : safeJsonParse<Record<string, string | null> | null>(o.amiCodesJson, null),
      visibility: o.visibility as ObservationVisibility,
      observedAt: o.observedAt,
      authorId: o.authorId,
      students: studentsByObs.get(o.id) ?? [],
      lesson: lesson ? { id: lesson.id, title: lesson.title, area: lesson.area } : null,
      media: mediaByObs.get(o.id) ?? [],
    };
  });

  if (currentUser.role === "PARENT") {
    items = items.filter((o) => o.visibility === "PUBLISHED" && o.students.length > 0);
  }
  if (studentId) {
    items = items.filter((o) => o.students.some((s) => s.id === studentId));
  }
  if (domain) {
    items = items.filter((o) => o.domains.includes(domain));
  }
  if (visibility && currentUser.role !== "PARENT") {
    items = items.filter((o) => o.visibility === visibility);
  }

  return c.json({ observations: items });
});

app.post("/api/observations", async (c) => {
  const currentUser = c.get("user");
  if (currentUser.role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }

  const db = drizzle(c.env.DB);
  const payload = await c.req.json<{
    classroomId?: string | null;
    studentIds?: string[];
    curriculumItemId?: string | null;
    domains?: string[];
    amiCodes?: Record<string, string | null> | null;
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
    authorId: currentUser.id,
    body: text,
    domainsJson: JSON.stringify(domains),
    amiCodesJson: payload.amiCodes ? JSON.stringify(payload.amiCodes) : null,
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
        authorId: currentUser.id,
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
    createdBy: item.createdBy ?? null,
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
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }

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
  const authorId = c.get("user").id;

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
    createdBy: authorId,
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
        createdBy: authorId,
        teks: [],
      },
    },
    201
  );
});

app.get("/api/curriculum/:id", async (c) => {
  const db = drizzle(c.env.DB);
  const currentUser = c.get("user");
  const itemId = c.req.param("id");
  const classroomId = c.req.query("classroomId")?.trim();

  const [item] = await db
    .select()
    .from(curriculumItems)
    .where(eq(curriculumItems.id, itemId))
    .limit(1);

  if (!item) {
    return c.json({ error: "Curriculum lesson not found" }, 404);
  }

  const [programRows, teksRows, linkRows] = await Promise.all([
    db.select().from(programs),
    db.select().from(teksStandards).orderBy(asc(teksStandards.code)),
    db.select().from(lessonTeksLinks).where(eq(lessonTeksLinks.curriculumItemId, itemId)),
  ]);

  const programMap = new Map(programRows.map((p) => [p.id, p]));
  const teksMap = new Map(teksRows.map((t) => [t.id, t]));
  const linkedTeks = linkRows
    .map((l) => teksMap.get(l.teksStandardId))
    .filter((t): t is NonNullable<typeof t> => Boolean(t))
    .map((t) => ({
      id: t.id,
      code: t.code,
      subject: t.subject,
      gradeBand: t.gradeBand,
      description: t.description,
    }));

  const responseItem = {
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
    createdBy: item.createdBy ?? null,
    teks: linkedTeks,
  };

  if (currentUser.role === "PARENT") {
    return c.json({
      item: responseItem,
      teks: linkedTeks,
      allTeks: [],
      roster: [],
    });
  }

  const [studentRows, classroomRows, progressRows] = await Promise.all([
    classroomId
      ? db.select().from(students).where(eq(students.classroomId, classroomId)).orderBy(asc(students.firstName))
      : db.select().from(students).orderBy(asc(students.firstName)),
    db.select().from(classrooms),
    db.select().from(studentLessonProgress).where(eq(studentLessonProgress.curriculumItemId, itemId)),
  ]);

  const classroomMap = new Map(classroomRows.map((cls) => [cls.id, cls]));
  const progressMap = new Map(progressRows.map((p) => [p.studentId, p]));

  const roster = studentRows.map((s) => {
    const p = progressMap.get(s.id);
    const cls = s.classroomId ? classroomMap.get(s.classroomId) : undefined;
    return {
      studentId: s.id,
      firstName: s.firstName,
      lastName: s.lastName,
      preferredName: s.preferredName ?? s.firstName,
      classroomId: s.classroomId,
      classroomName: cls?.name ?? "Unassigned",
      status: (p?.status ?? "NOT_STARTED") as LessonStatus | "NOT_STARTED",
      lastPresentedAt: p?.lastPresentedAt ?? null,
      masteredAt: p?.masteredAt ?? null,
      guideNotes: p?.guideNotes ?? null,
    };
  });

  return c.json({
    item: responseItem,
    teks: linkedTeks,
    allTeks: teksRows,
    roster,
  });
});

app.patch("/api/curriculum/:id", async (c) => {
  const currentUser = c.get("user");
  if (currentUser.role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }

  const db = drizzle(c.env.DB);
  const itemId = c.req.param("id");

  const [existing] = await db
    .select()
    .from(curriculumItems)
    .where(eq(curriculumItems.id, itemId))
    .limit(1);

  if (!existing) {
    return c.json({ error: "Curriculum lesson not found" }, 404);
  }

  if (currentUser.role !== "ADMIN" && existing.createdBy !== currentUser.id) {
    return c.json(
      {
        error:
          "Only administrators can edit master school albums. You can edit supplemental lessons you created.",
      },
      403
    );
  }

  const body = await c.req.json<{
    title?: string;
    area?: string;
    album?: string | null;
    programId?: string | null;
    description?: string | null;
    parentFriendlySummary?: string | null;
    layer?: string;
    teksStandardIds?: string[];
  }>();

  let nextTitle = existing.title;
  if (body.title !== undefined) {
    const trimmed = body.title.trim();
    if (!trimmed) return c.json({ error: "Title cannot be empty" }, 400);
    nextTitle = trimmed;
  }

  let nextArea = existing.area;
  if (body.area !== undefined) {
    const trimmed = body.area.trim();
    if (!trimmed) return c.json({ error: "Area cannot be empty" }, 400);
    nextArea = trimmed;
  }

  const allowedLayers = ["STANDARD_AMI", "STANDARD_NAMC", "FORBES_SHARED", "CUSTOM_STUDENT"];
  const nextLayer =
    body.layer && allowedLayers.includes(body.layer) ? body.layer : existing.layer;

  const nextProgramId = body.programId === undefined ? existing.programId : body.programId || null;
  const nextAlbum = body.album === undefined ? existing.album : body.album?.trim() || null;
  const nextDescription =
    body.description === undefined ? existing.description : body.description?.trim() || null;
  const nextParentSummary =
    body.parentFriendlySummary === undefined
      ? existing.parentFriendlySummary
      : body.parentFriendlySummary?.trim() || null;

  await db
    .update(curriculumItems)
    .set({
      title: nextTitle,
      area: nextArea,
      album: nextAlbum,
      programId: nextProgramId,
      description: nextDescription,
      parentFriendlySummary: nextParentSummary,
      layer: nextLayer,
      ownerStudentId: nextLayer === "FORBES_SHARED" ? null : existing.ownerStudentId,
    })
    .where(eq(curriculumItems.id, itemId));

  if (Array.isArray(body.teksStandardIds)) {
    const uniqueTeksIds = Array.from(new Set(body.teksStandardIds)).filter(Boolean);
    const stmts: D1PreparedStatement[] = [
      c.env.DB.prepare("DELETE FROM lesson_teks_links WHERE curriculum_item_id = ?").bind(itemId),
    ];
    for (const teksId of uniqueTeksIds) {
      stmts.push(
        c.env.DB
          .prepare(
            "INSERT OR IGNORE INTO lesson_teks_links (curriculum_item_id, teks_standard_id) VALUES (?, ?)"
          )
          .bind(itemId, teksId)
      );
    }
    await c.env.DB.batch(stmts);
  }

  const [updated] = await db
    .select()
    .from(curriculumItems)
    .where(eq(curriculumItems.id, itemId))
    .limit(1);
  const [linkRows, teksRows] = await Promise.all([
    db.select().from(lessonTeksLinks).where(eq(lessonTeksLinks.curriculumItemId, itemId)),
    db.select().from(teksStandards).orderBy(asc(teksStandards.code)),
  ]);
  const teksMap = new Map(teksRows.map((t) => [t.id, t]));
  const teks = linkRows
    .map((l) => teksMap.get(l.teksStandardId))
    .filter((t): t is NonNullable<typeof t> => Boolean(t))
    .map((t) => ({
      id: t.id,
      code: t.code,
      subject: t.subject,
      gradeBand: t.gradeBand,
      description: t.description,
    }));

  return c.json({
    item: {
      id: updated.id,
      programId: updated.programId,
      layer: updated.layer,
      area: updated.area,
      album: updated.album,
      title: updated.title,
      description: updated.description,
      parentFriendlySummary: updated.parentFriendlySummary,
      ownerStudentId: updated.ownerStudentId,
      teks,
    },
    teks,
  });
});

app.delete("/api/curriculum/:id", async (c) => {
  const currentUser = c.get("user");
  if (currentUser.role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }

  const db = drizzle(c.env.DB);
  const itemId = c.req.param("id");
  const [existing] = await db
    .select({ id: curriculumItems.id, createdBy: curriculumItems.createdBy })
    .from(curriculumItems)
    .where(eq(curriculumItems.id, itemId))
    .limit(1);

  if (!existing) {
    return c.json({ error: "Curriculum lesson not found" }, 404);
  }

  if (currentUser.role !== "ADMIN" && existing.createdBy !== currentUser.id) {
    return c.json(
      {
        error:
          "Only administrators can delete master school lessons. You can delete supplemental lessons you created.",
      },
      403
    );
  }

  await db.delete(curriculumItems).where(eq(curriculumItems.id, itemId));
  return c.json({ ok: true, deletedId: itemId });
});

app.post("/api/curriculum/:id/batch-progress", async (c) => {
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }

  const db = drizzle(c.env.DB);
  const itemId = c.req.param("id");
  const body = await c.req.json<{
    studentIds?: string[];
    status?: string;
    guideNotes?: string;
  }>();

  const uniqueStudentIds = Array.from(new Set(body.studentIds ?? [])).filter(Boolean);
  if (uniqueStudentIds.length === 0) {
    return c.json({ error: "Select at least one student." }, 400);
  }

  const nextStatus = (body.status ?? "PRESENTED").toUpperCase();
  if (!LESSON_STATUSES.includes(nextStatus as LessonStatus)) {
    return c.json({ error: `Invalid status. Allowed: ${LESSON_STATUSES.join(", ")}` }, 400);
  }

  const [lesson] = await db
    .select({ id: curriculumItems.id })
    .from(curriculumItems)
    .where(eq(curriculumItems.id, itemId))
    .limit(1);
  if (!lesson) {
    return c.json({ error: "Curriculum lesson not found" }, 404);
  }

  const validStudents = await db
    .select({ id: students.id })
    .from(students)
    .where(inArray(students.id, uniqueStudentIds));

  if (validStudents.length === 0) {
    return c.json({ error: "No matching students found" }, 404);
  }

  const existingRows = await db
    .select()
    .from(studentLessonProgress)
    .where(
      and(
        eq(studentLessonProgress.curriculumItemId, itemId),
        inArray(studentLessonProgress.studentId, validStudents.map((s) => s.id))
      )
    );
  const existingMap = new Map(existingRows.map((r) => [r.studentId, r]));

  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  const stmts: D1PreparedStatement[] = validStudents.map((stu) => {
    const existing = existingMap.get(stu.id);
    const lastPresentedAt =
      nextStatus === "PRESENTED" || nextStatus === "PRACTICED" || nextStatus === "MASTERED"
        ? existing?.lastPresentedAt ?? today
        : existing?.lastPresentedAt ?? null;
    const masteredAt = nextStatus === "MASTERED" ? existing?.masteredAt ?? today : null;
    const guideNotes =
      body.guideNotes !== undefined ? body.guideNotes : existing?.guideNotes ?? null;

    return c.env.DB
      .prepare(
        `INSERT INTO student_lesson_progress (student_id, curriculum_item_id, status, last_presented_at, mastered_at, guide_notes, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(student_id, curriculum_item_id) DO UPDATE SET
           status = excluded.status,
           last_presented_at = excluded.last_presented_at,
           mastered_at = excluded.mastered_at,
           guide_notes = excluded.guide_notes,
           updated_at = excluded.updated_at`
      )
      .bind(stu.id, itemId, nextStatus, lastPresentedAt, masteredAt, guideNotes, now);
  });

  await c.env.DB.batch(stmts);

  return c.json({
    updatedCount: validStudents.length,
    status: nextStatus,
  });
});

// ---------------------------------------------------------------------------
// One-Click CSV Exports (Staff only: ADMIN or GUIDE)
// ---------------------------------------------------------------------------

app.get("/api/export/students.csv", async (c) => {
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }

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
  if (c.get("user").role === "PARENT") {
    return c.json({ error: "Staff access required" }, 403);
  }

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
