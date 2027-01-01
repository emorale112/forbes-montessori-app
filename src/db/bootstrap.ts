/**
 * Idempotent D1 Schema Bootstrap & Realistic Forbes Academy Seed Data
 *
 * Runs safely against a fresh local Miniflare D1 or remote Cloudflare D1 database.
 * Uses only synthetic, anonymized demo records — zero real student PII.
 */

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS programs (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    age_range TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS classrooms (
    id TEXT PRIMARY KEY NOT NULL,
    program_id TEXT NOT NULL REFERENCES programs(id) ON DELETE restrict,
    name TEXT NOT NULL,
    curriculum_framework TEXT NOT NULL DEFAULT 'AMI',
    capacity INTEGER,
    ratio_target INTEGER,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS households (
    id TEXT PRIMARY KEY NOT NULL,
    family_name TEXT NOT NULL,
    primary_guardian_name TEXT,
    primary_email TEXT,
    primary_phone TEXT,
    secondary_guardian_name TEXT,
    secondary_email TEXT,
    secondary_phone TEXT,
    address_json TEXT,
    external_cordelia_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS students (
    id TEXT PRIMARY KEY NOT NULL,
    household_id TEXT NOT NULL REFERENCES households(id) ON DELETE restrict,
    classroom_id TEXT REFERENCES classrooms(id) ON DELETE set null,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    preferred_name TEXT,
    date_of_birth TEXT,
    enrollment_status TEXT NOT NULL DEFAULT 'ACTIVE',
    allergy_medical_alerts TEXT,
    avatar_media_id TEXT,
    custom_fields_json TEXT NOT NULL DEFAULT '{}',
    external_cordelia_id TEXT,
    external_mrx_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS student_enrollments (
    id TEXT PRIMARY KEY NOT NULL,
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE cascade,
    school_year TEXT NOT NULL,
    classroom_id TEXT REFERENCES classrooms(id) ON DELETE set null,
    program_id TEXT REFERENCES programs(id) ON DELETE set null,
    start_date TEXT,
    end_date TEXT,
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    notes TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_student_enrollments_student ON student_enrollments(student_id)`,
  `CREATE TABLE IF NOT EXISTS curriculum_items (
    id TEXT PRIMARY KEY NOT NULL,
    program_id TEXT REFERENCES programs(id) ON DELETE set null,
    parent_id TEXT,
    layer TEXT NOT NULL DEFAULT 'STANDARD_AMI',
    area TEXT NOT NULL,
    album TEXT,
    title TEXT NOT NULL,
    description TEXT,
    parent_friendly_summary TEXT,
    owner_student_id TEXT REFERENCES students(id) ON DELETE cascade,
    created_by TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    external_source_id TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS teks_standards (
    id TEXT PRIMARY KEY NOT NULL,
    code TEXT NOT NULL UNIQUE,
    grade_band TEXT NOT NULL,
    subject TEXT NOT NULL,
    strand TEXT,
    description TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS lesson_teks_links (
    curriculum_item_id TEXT NOT NULL REFERENCES curriculum_items(id) ON DELETE cascade,
    teks_standard_id TEXT NOT NULL REFERENCES teks_standards(id) ON DELETE cascade,
    alignment_notes TEXT,
    PRIMARY KEY (curriculum_item_id, teks_standard_id)
  )`,
  `CREATE TABLE IF NOT EXISTS student_lesson_progress (
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE cascade,
    curriculum_item_id TEXT NOT NULL REFERENCES curriculum_items(id) ON DELETE cascade,
    status TEXT NOT NULL DEFAULT 'PLANNED',
    last_presented_at TEXT,
    mastered_at TEXT,
    guide_notes TEXT,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (student_id, curriculum_item_id)
  )`,
  `CREATE TABLE IF NOT EXISTS observations (
    id TEXT PRIMARY KEY NOT NULL,
    classroom_id TEXT REFERENCES classrooms(id) ON DELETE set null,
    curriculum_item_id TEXT REFERENCES curriculum_items(id) ON DELETE set null,
    author_id TEXT NOT NULL,
    body TEXT NOT NULL,
    domains_json TEXT NOT NULL DEFAULT '[]',
    visibility TEXT NOT NULL DEFAULT 'INTERNAL',
    observed_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS observation_students (
    observation_id TEXT NOT NULL REFERENCES observations(id) ON DELETE cascade,
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE cascade,
    PRIMARY KEY (observation_id, student_id)
  )`,
  `CREATE TABLE IF NOT EXISTS media_assets (
    id TEXT PRIMARY KEY NOT NULL,
    observation_id TEXT REFERENCES observations(id) ON DELETE set null,
    r2_key TEXT NOT NULL UNIQUE,
    media_type TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER,
    caption TEXT,
    uploaded_by TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY NOT NULL,
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'GUIDE',
    household_id TEXT REFERENCES households(id) ON DELETE set null,
    default_classroom_id TEXT REFERENCES classrooms(id) ON DELETE set null,
    password_hash TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE cascade,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS auth_tokens (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE cascade,
    purpose TEXT NOT NULL DEFAULT 'INVITE',
    expires_at TEXT NOT NULL,
    used_at TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS daily_non_negotiables (
    id TEXT PRIMARY KEY NOT NULL,
    classroom_id TEXT REFERENCES classrooms(id) ON DELETE cascade,
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Operations',
    sort_order INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS daily_non_negotiable_logs (
    item_id TEXT NOT NULL REFERENCES daily_non_negotiables(id) ON DELETE cascade,
    date TEXT NOT NULL,
    completed_by TEXT NOT NULL,
    completed_by_name TEXT NOT NULL,
    completed_at TEXT NOT NULL,
    PRIMARY KEY (item_id, date)
  )`,
  `CREATE TABLE IF NOT EXISTS guide_todos (
    id TEXT PRIMARY KEY NOT NULL,
    classroom_id TEXT REFERENCES classrooms(id) ON DELETE cascade,
    title TEXT NOT NULL,
    due_date TEXT,
    completed INTEGER NOT NULL DEFAULT 0,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    completed_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS attendance_logs (
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE cascade,
    date TEXT NOT NULL,
    status TEXT NOT NULL,
    checked_in_at TEXT,
    checked_out_at TEXT,
    notes TEXT,
    updated_by TEXT NOT NULL,
    PRIMARY KEY (student_id, date)
  )`,
  `CREATE TABLE IF NOT EXISTS care_logs (
    id TEXT PRIMARY KEY NOT NULL,
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE cascade,
    date TEXT NOT NULL,
    category TEXT NOT NULL,
    summary TEXT NOT NULL,
    logged_by TEXT NOT NULL,
    logged_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY NOT NULL,
    household_id TEXT NOT NULL REFERENCES households(id) ON DELETE cascade,
    sender_user_id TEXT NOT NULL,
    sender_name TEXT NOT NULL,
    sender_role TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS message_reads (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE cascade,
    household_id TEXT NOT NULL REFERENCES households(id) ON DELETE cascade,
    last_read_at TEXT NOT NULL,
    PRIMARY KEY (user_id, household_id)
  )`,
  `CREATE TABLE IF NOT EXISTS newsletters (
    id TEXT PRIMARY KEY NOT NULL,
    classroom_id TEXT REFERENCES classrooms(id) ON DELETE set null,
    title TEXT NOT NULL,
    month_label TEXT NOT NULL,
    body TEXT NOT NULL,
    template_key TEXT NOT NULL DEFAULT 'forbes_classic',
    banner_media_id TEXT,
    blocks_json TEXT,
    status TEXT NOT NULL DEFAULT 'DRAFT',
    author_id TEXT NOT NULL,
    published_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS signup_events (
    id TEXT PRIMARY KEY NOT NULL,
    classroom_id TEXT REFERENCES classrooms(id) ON DELETE set null,
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'CONFERENCE',
    description TEXT,
    event_date TEXT,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS signup_slots (
    id TEXT PRIMARY KEY NOT NULL,
    event_id TEXT NOT NULL REFERENCES signup_events(id) ON DELETE cascade,
    label TEXT NOT NULL,
    capacity INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS signup_claims (
    id TEXT PRIMARY KEY NOT NULL,
    slot_id TEXT NOT NULL REFERENCES signup_slots(id) ON DELETE cascade,
    household_id TEXT NOT NULL REFERENCES households(id) ON DELETE cascade,
    claimed_by_user_id TEXT NOT NULL,
    claimed_by_name TEXT NOT NULL,
    notes TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS student_medications (
    id TEXT PRIMARY KEY NOT NULL,
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE cascade,
    medication_name TEXT NOT NULL,
    dosage TEXT NOT NULL,
    scheduled_time TEXT NOT NULL,
    days_of_week TEXT NOT NULL DEFAULT 'MON,TUE,WED,THU,FRI',
    instructions TEXT,
    active INTEGER NOT NULL DEFAULT 1,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS medication_logs (
    medication_id TEXT NOT NULL REFERENCES student_medications(id) ON DELETE cascade,
    date TEXT NOT NULL,
    status TEXT NOT NULL,
    administered_by TEXT NOT NULL,
    administered_by_name TEXT NOT NULL,
    administered_at TEXT NOT NULL,
    notes TEXT,
    PRIMARY KEY (medication_id, date)
  )`,
  `CREATE TABLE IF NOT EXISTS staff_login_logs (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE cascade,
    user_name TEXT NOT NULL,
    user_role TEXT NOT NULL,
    classroom_id TEXT,
    login_date TEXT NOT NULL,
    logged_in_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS app_feedback (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE cascade,
    user_name TEXT NOT NULL,
    user_role TEXT NOT NULL,
    classroom_id TEXT,
    page_context TEXT NOT NULL DEFAULT 'General',
    category TEXT NOT NULL DEFAULT 'IDEA',
    title TEXT NOT NULL,
    details TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'OPEN',
    admin_notes TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
];

let bootstrapped = false;

export async function ensureDatabaseReady(db: D1Database): Promise<void> {
  if (bootstrapped) return;

  await db.batch(SCHEMA_STATEMENTS.map((sql) => db.prepare(sql)));

  // Safe idempotent migration for existing production D1 databases
  const userCols = await db.prepare("PRAGMA table_info(users)").all<{ name: string }>();
  const hasDefaultClassroom = (userCols.results ?? []).some(
    (col) => col.name === "default_classroom_id"
  );
  if (!hasDefaultClassroom) {
    await db
      .prepare(
        "ALTER TABLE users ADD COLUMN default_classroom_id TEXT REFERENCES classrooms(id) ON DELETE set null"
      )
      .run();
  }

  // Safe idempotent migration for rich newsletter columns on existing production D1
  const nlCols = await db.prepare("PRAGMA table_info(newsletters)").all<{ name: string }>();
  const nlColNames = new Set((nlCols.results ?? []).map((col) => col.name));
  if (!nlColNames.has("template_key")) {
    await db
      .prepare("ALTER TABLE newsletters ADD COLUMN template_key TEXT NOT NULL DEFAULT 'forbes_classic'")
      .run();
  }
  if (!nlColNames.has("banner_media_id")) {
    await db.prepare("ALTER TABLE newsletters ADD COLUMN banner_media_id TEXT").run();
  }
  if (!nlColNames.has("blocks_json")) {
    await db.prepare("ALTER TABLE newsletters ADD COLUMN blocks_json TEXT").run();
  }

  // Safe idempotent migration for student profile photo column on existing production D1
  const studentCols = await db.prepare("PRAGMA table_info(students)").all<{ name: string }>();
  const hasAvatarMediaId = (studentCols.results ?? []).some(
    (col) => col.name === "avatar_media_id"
  );
  if (!hasAvatarMediaId) {
    await db.prepare("ALTER TABLE students ADD COLUMN avatar_media_id TEXT").run();
  }

  // Safe idempotent migration for curriculum ownership column on existing production D1
  const curCols = await db.prepare("PRAGMA table_info(curriculum_items)").all<{ name: string }>();
  const hasCurCreatedBy = (curCols.results ?? []).some((col) => col.name === "created_by");
  if (!hasCurCreatedBy) {
    await db.prepare("ALTER TABLE curriculum_items ADD COLUMN created_by TEXT").run();
  }

  // Safe idempotent migration for two-parent / blended-surname household columns
  const hhCols = await db.prepare("PRAGMA table_info(households)").all<{ name: string }>();
  const hhColNames = new Set((hhCols.results ?? []).map((col) => col.name));
  for (const colName of [
    "primary_guardian_name",
    "secondary_guardian_name",
    "secondary_email",
    "secondary_phone",
  ]) {
    if (!hhColNames.has(colName)) {
      await db.prepare(`ALTER TABLE households ADD COLUMN ${colName} TEXT`).run();
    }
  }

  // Safe idempotent migrations for AMI Montessori toolkit columns
  const stuCols2 = await db.prepare("PRAGMA table_info(students)").all<{ name: string }>();
  if (!(stuCols2.results ?? []).some((col) => col.name === "gender")) {
    await db.prepare("ALTER TABLE students ADD COLUMN gender TEXT").run();
  }
  const obsCols = await db.prepare("PRAGMA table_info(observations)").all<{ name: string }>();
  if (!(obsCols.results ?? []).some((col) => col.name === "ami_codes_json")) {
    await db.prepare("ALTER TABLE observations ADD COLUMN ami_codes_json TEXT").run();
  }

  const amiTables = [
    `CREATE TABLE IF NOT EXISTS ami_rubric_items (
      id TEXT PRIMARY KEY NOT NULL,
      domain TEXT NOT NULL,
      subdomain TEXT NOT NULL,
      description TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS student_rubric_scores (
      student_id TEXT NOT NULL REFERENCES students(id) ON DELETE cascade,
      item_id TEXT NOT NULL REFERENCES ami_rubric_items(id) ON DELETE cascade,
      status TEXT NOT NULL DEFAULT 'NOT_YET',
      notes TEXT,
      updated_by TEXT,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (student_id, item_id)
    )`,
    `CREATE TABLE IF NOT EXISTS work_curve_entries (
      id TEXT PRIMARY KEY NOT NULL,
      student_id TEXT NOT NULL REFERENCES students(id) ON DELETE cascade,
      classroom_id TEXT REFERENCES classrooms(id) ON DELETE set null,
      date TEXT NOT NULL,
      interval_15m TEXT NOT NULL,
      choice TEXT,
      activity_type TEXT,
      work_level TEXT NOT NULL,
      completion TEXT,
      presentation TEXT,
      activity_label TEXT,
      notes TEXT,
      recorded_by TEXT,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS whole_class_activity_logs (
      id TEXT PRIMARY KEY NOT NULL,
      classroom_id TEXT REFERENCES classrooms(id) ON DELETE set null,
      date TEXT NOT NULL,
      period TEXT NOT NULL DEFAULT 'Morning Work Cycle',
      time_slot_15m TEXT NOT NULL,
      area_code TEXT NOT NULL,
      student_count INTEGER NOT NULL DEFAULT 0,
      reflection TEXT,
      recorded_by TEXT,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS material_usage_tallies (
      id TEXT PRIMARY KEY NOT NULL,
      classroom_id TEXT REFERENCES classrooms(id) ON DELETE set null,
      date TEXT NOT NULL,
      area_code TEXT NOT NULL,
      activity TEXT NOT NULL,
      tally INTEGER NOT NULL DEFAULT 1,
      updated_by TEXT,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS weekly_presentation_plans (
      id TEXT PRIMARY KEY NOT NULL,
      classroom_id TEXT REFERENCES classrooms(id) ON DELETE set null,
      week_start TEXT NOT NULL,
      student_id TEXT NOT NULL REFERENCES students(id) ON DELETE cascade,
      guide_name TEXT,
      epl TEXT,
      sensorial TEXT,
      language TEXT,
      math TEXT,
      art_culture TEXT,
      prep_notes TEXT,
      updated_by TEXT,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS monthly_curriculum_plans (
      id TEXT PRIMARY KEY NOT NULL,
      classroom_id TEXT REFERENCES classrooms(id) ON DELETE set null,
      month_key TEXT NOT NULL,
      area_code TEXT NOT NULL,
      topic TEXT NOT NULL,
      prep_notes TEXT,
      community_notes TEXT,
      family_engagement TEXT,
      updated_by TEXT,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS classroom_routines (
      id TEXT PRIMARY KEY NOT NULL,
      classroom_id TEXT REFERENCES classrooms(id) ON DELETE set null,
      phase TEXT NOT NULL,
      protocol_question TEXT NOT NULL,
      current_standard TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      updated_by TEXT,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS curriculum_review_flags (
      curriculum_item_id TEXT PRIMARY KEY NOT NULL REFERENCES curriculum_items(id) ON DELETE cascade,
      status TEXT NOT NULL DEFAULT 'CONFIRMED',
      suggested_program_id TEXT,
      note TEXT,
      reviewed_by TEXT,
      reviewed_by_name TEXT,
      updated_at TEXT NOT NULL
    )`,
  ];
  await db.batch(amiTables.map((sql) => db.prepare(sql)));

  const countRow = await db
    .prepare("SELECT COUNT(*) as count FROM programs")
    .first<{ count: number }>();

  if (!countRow || Number(countRow.count) === 0) {
    await seedDemoData(db);
  }

  // Safe idempotent expansion for existing & new databases
  await seedExpandedCatalogAndDefaults(db);
  await seedAmiData(db);

  bootstrapped = true;
}

async function seedAmiData(db: D1Database): Promise<void> {
  const now = new Date().toISOString();
  const stmts: D1PreparedStatement[] = [];

  // 39-Item AMI Individual Summary Rubric (OC 4)
  const rubricItems: Array<[string, string, string, string, number]> = [
    ["PHYS-01", "Physical Development", "Gross & Fine Motor", "Moves with coordination and flexibility (hop, skip, gallop, run)", 1],
    ["PHYS-02", "Physical Development", "Gross & Fine Motor", "Demonstrates body/spatial awareness", 2],
    ["PHYS-03", "Physical Development", "Fine Motor", "Displays small muscle control (pouring, scissors, drawing tools)", 3],
    ["PHYS-04", "Physical Development", "Motor Control", "Voluntary control of body movements", 4],
    ["PHYS-05", "Physical Development", "Motor Control", "Visual-motor coordination", 5],
    ["PHYS-06", "Physical Development", "Fine Motor", "Development of pencil grasp", 6],
    ["COG-01", "Cognitive Development", "Patterning, Sequencing & Ordering", "Identifies basic qualities in the environment", 7],
    ["COG-02", "Cognitive Development", "Patterning, Sequencing & Ordering", "Sorts and classifies objects/information", 8],
    ["COG-03", "Cognitive Development", "Patterning, Sequencing & Ordering", "Adapts and applies learned skills in new situations", 9],
    ["COG-04", "Cognitive Development", "Patterning, Sequencing & Ordering", "Applies a variety of strategies to solve problems", 10],
    ["LANG-S-01", "Spoken Language", "Oral", "Participates in vocabulary enrichment activities", 11],
    ["LANG-S-02", "Spoken Language", "Oral", "Listens and responds to direct sequential instructions", 12],
    ["LANG-S-03", "Spoken Language", "Oral", "Uses complete sentences to communicate", 13],
    ["LANG-S-04", "Spoken Language", "Oral", "Participates in group conversations", 14],
    ["LANG-S-05", "Spoken Language", "Oral", "Sequentially retells main elements of a story", 15],
    ["LANG-S-06", "Spoken Language", "Phonological", "Distinguishes individual sounds of language", 16],
    ["LANG-W-01", "Written Language", "Phonics", "Associates sound and symbol through Sandpaper Letters", 17],
    ["LANG-W-02", "Written Language", "Phonics", "Isolates sequential sounds in words", 18],
    ["LANG-W-03", "Written Language", "Moveable Alphabet", "Lays out symbols for sequential sounds in words using Moveable Alphabet", 19],
    ["LANG-W-04", "Written Language", "Moveable Alphabet", "Writes complete sentences with Moveable Alphabet", 20],
    ["LANG-W-05", "Written Language", "Moveable Alphabet", "Writes a narrative using the Moveable Alphabet", 21],
    ["LANG-H-01", "Written Language", "Handwriting", "Uses appropriate pencil grasp and lightness of touch", 22],
    ["LANG-H-02", "Written Language", "Handwriting", "Uses left-to-right and top-to-bottom formatting", 23],
    ["LANG-H-03", "Written Language", "Handwriting", "Appropriately forms numerals and letters", 24],
    ["LANG-H-04", "Written Language", "Handwriting", "Writes full name using lowercase with initial capital", 25],
    ["LANG-H-05", "Written Language", "Handwriting", "Writes independently on paper using phonetic spelling", 26],
    ["LANG-H-06", "Written Language", "Handwriting", "Beginning to integrate conventional spellings", 27],
    ["LANG-R-01", "Written Language", "Reading", "Decodes phonetic words", 28],
    ["LANG-R-02", "Written Language", "Reading", "Decodes non-phonetic words", 29],
    ["LANG-R-03", "Written Language", "Reading", "Reads basic sight words", 30],
    ["LANG-R-04", "Written Language", "Reading", "Uses a variety of cues to decode printed words", 31],
    ["LANG-R-05", "Written Language", "Reading", "Gains meaning from written words and/or stories", 32],
    ["MATH-01", "Mathematics", "Numeration", "Counts objects (0-10)", 33],
    ["MATH-02", "Mathematics", "Numeration", "Identifies numerals (0-10)", 34],
    ["MATH-03", "Mathematics", "Numeration", "Matches numerals to correct number of objects (1-10)", 35],
    ["MATH-04", "Mathematics", "Decimal System", "Does hierarchy work with decimal system material", 36],
    ["MATH-05", "Mathematics", "Decimal System", "Does operations with decimal system material", 37],
    ["MATH-06", "Mathematics", "Linear Counting", "Does linear counting 1-100", 38],
    ["MATH-07", "Mathematics", "Math Facts", "Basic math facts with materials: Addition, Subtraction, Multiplication, Division", 39],
  ];

  for (const [id, domain, subdomain, description, sortOrder] of rubricItems) {
    stmts.push(
      db
        .prepare(
          "INSERT OR IGNORE INTO ami_rubric_items (id, domain, subdomain, description, sort_order) VALUES (?, ?, ?, ?, ?)"
        )
        .bind(id, domain, subdomain, description, sortOrder)
    );
  }

  // Ellie's Lesson & Activity Catalog + Color Box 1 & Color Box 3 (Primary Sensorial)
  const eebCatalog: Array<[string, string, string, string, string, string, string, number]> = [
    // Missing Color Boxes requested by Ellie (fb-a1be0318)
    ["cur-eeb-se-cb1", "prog-primary", "Sensorial", "AMI Primary Sensorial", "Color Box 1 (Primary Pairs)", "Matching red, yellow, and blue color tablets in identical pairs.", "Builds visual color discrimination and early matching vocabulary.", 11],
    ["cur-eeb-se-cb3", "prog-primary", "Sensorial", "AMI Primary Sensorial", "Color Box 3 (Color Gradations)", "Grading 9 hues across 7 shades from darkest to lightest.", "Refines visual sensitivity to subtle shade gradations and aesthetic awareness.", 13],
    // EPL
    ["cur-eeb-epl-1", "prog-primary", "Practical Life", "EPL Catalog", "Preliminary Exercises", "Carrying chairs, rolling mats, opening/closing containers, and classroom grace.", "Builds calm movement, independence, and respect for shared space.", 201],
    ["cur-eeb-epl-2", "prog-primary", "Practical Life", "EPL Catalog", "Food Preparation", "Washing, peeling, slicing, spreading, and serving snacks independently.", "Strengthens fine motor control and pride in caring for self and friends.", 202],
    ["cur-eeb-epl-3", "prog-primary", "Practical Life", "EPL Catalog", "Cooking", "Multi-step measuring, mixing, and baking projects with sequence cards.", "Integrates math, sequencing, patience, and joy in shared food.", 203],
    ["cur-eeb-epl-4", "prog-primary", "Practical Life", "EPL Catalog", "Seasonal Practical Life", "Seasonal flower arranging, polishing, weather gear care, and holiday prep.", "Connects daily care routines to nature and community rhythms.", 204],
    // Sensorial
    ["cur-eeb-se-1", "prog-primary", "Sensorial", "AMI Primary Sensorial", "Stereognostic Exercises", "Identifying geometric solids and paired objects by touch alone.", "Deepens tactile memory and spatial visualization.", 205],
    ["cur-eeb-se-2", "prog-primary", "Sensorial", "AMI Primary Sensorial", "Smell Bottles", "Pairing matching natural scents using calm inhalation.", "Sharpens olfactory awareness and descriptive language.", 206],
    ["cur-eeb-se-3", "prog-primary", "Sensorial", "AMI Primary Sensorial", "Mystery Bag", "Feeling and naming hidden classroom objects without looking.", "Strengthens mental imagery, touch sensitivity, and confidence.", 207],
    // Language
    ["cur-eeb-la-1", "prog-primary", "Language", "Spoken & Enrichment", "Vocabulary Cards (Home & Social Environment)", "Classified nomenclature cards naming familiar home, kitchen, and social items.", "Expands spoken vocabulary and real-world concept categories.", 208],
    ["cur-eeb-la-2", "prog-primary", "Language", "Spoken & Enrichment", "Poems & Recitation", "Listening to, enjoying, and reciting rhythmic short poems.", "Develops phonological memory, cadence, and love of expressive language.", 209],
    ["cur-eeb-la-3", "prog-primary", "Language", "Spoken & Enrichment", "Stories & Sequential Retelling", "Oral storytelling and true stories with beginning, middle, and end.", "Builds comprehension, sequencing, and narrative imagination.", 210],
    ["cur-eeb-la-4", "prog-primary", "Language", "Spoken & Enrichment", "Guided Conversations", "Small-group dialogue practicing turn-taking and complete sentences.", "Strengthens active listening and social confidence.", 211],
    ["cur-eeb-la-5", "prog-primary", "Language", "Spoken & Enrichment", "Books & Independent Reading Corner", "Curated non-fiction and rich picture books rotated seasonally.", "Fosters lifelong curiosity and joyful early reading habits.", 212],
    // Art
    ["cur-eeb-art-1", "prog-primary", "Culture", "Art & Expression", "Cutting", "Progressive scissor work from snips to curved and geometric shapes.", "Develops bilateral hand coordination and precision.", 213],
    ["cur-eeb-art-2", "prog-primary", "Culture", "Art & Expression", "Pasting & Gluing", "Controlled adhesive application using brush or glue stick.", "Builds spatial planning, neatness, and fine motor restraint.", 214],
    ["cur-eeb-art-3", "prog-primary", "Culture", "Art & Expression", "Folding", "Paper folding from simple halves to geometric origami shapes.", "Introduces geometry, symmetry, and step-by-step focus.", 215],
    ["cur-eeb-art-4", "prog-primary", "Culture", "Art & Expression", "Sewing", "Threading, lacing, running stitch, and button sewing on cloth/cardstock.", "Strengthens pincer grasp, hand-eye coordination, and perseverance.", 216],
    ["cur-eeb-art-5", "prog-primary", "Culture", "Art & Expression", "Sculpting", "Hand-building forms with clay, beeswax, or natural modeling media.", "Encourages three-dimensional creativity and finger strength.", 217],
    ["cur-eeb-art-6", "prog-primary", "Culture", "Art & Expression", "Painting", "Easel tempera, watercolor washes, and color-mixing explorations.", "Invites personal expression and discovery of color relationships.", 218],
    // Music
    ["cur-eeb-mus-1", "prog-primary", "Culture", "Music & Movement", "Songs to Sing", "Group and solo melodies honoring seasonal and cultural songs.", "Cultivates pitch, breath, community belonging, and joy.", 219],
    ["cur-eeb-mus-2", "prog-primary", "Culture", "Music & Movement", "Songs to Play", "Playing simple melodies on Montessori Bells or tone bars.", "Links ear training to musical patterns and notation.", 220],
    ["cur-eeb-mus-3", "prog-primary", "Culture", "Music & Movement", "Instruments to Play", "Exploring rhythm sticks, tambourines, xylophones, and classroom instruments.", "Builds beat awareness, self-control, and listening skills.", 221],
    ["cur-eeb-mus-4", "prog-primary", "Culture", "Music & Movement", "Music to Listen (Composer / Instrument / Genre)", "Quiet listening sessions exploring composers, orchestra families, and genres.", "Expands cultural literacy and calm focused listening.", 222],
    ["cur-eeb-mus-5", "prog-primary", "Culture", "Music & Movement", "Rhythm Activities", "Clapping, echoing, and walking the line to changing tempos.", "Internalizes steady beat, impulse control, and body coordination.", 223],
    ["cur-eeb-mus-6", "prog-primary", "Culture", "Music & Movement", "Movement Activities", "Creative movement and expressive dance paired with live or recorded music.", "Supports gross motor balance and emotional expression.", 224],
    // History & Art Cards
    ["cur-eeb-his-1", "prog-primary", "Culture", "History & Art Cards", "Composers", "Classified cards and listening stories introducing diverse composers.", "Connects music children hear to the people who created it.", 225],
    ["cur-eeb-his-2", "prog-primary", "Culture", "History & Art Cards", "Authors", "Author spotlight cards paired with classroom read-aloud collections.", "Helps children appreciate the human craft behind beloved books.", 226],
    ["cur-eeb-his-3", "prog-primary", "Culture", "History & Art Cards", "Artists", "Artist biography cards matched with fine art reproductions.", "Builds visual literacy and curiosity about creative traditions.", 227],
    ["cur-eeb-his-4", "prog-primary", "Culture", "History & Art Cards", "Inventors", "Stories and cards highlighting everyday tools and the inventors behind them.", "Inspires problem-solving and appreciation for human ingenuity.", 228],
    ["cur-eeb-his-5", "prog-primary", "Culture", "History & Art Cards", "Famous People & Community Helpers", "Portrait cards honoring historical figures and community changemakers.", "Sparks empathy, curiosity, and awareness of how people help others.", 229],
    ["cur-eeb-his-6", "prog-primary", "Culture", "History & Art Cards", "Art Cards & Wall Pictures", "Matching and rotating framed reproductions around the prepared environment.", "Refines visual observation and aesthetic appreciation.", 230],
    // Geography & Culture
    ["cur-eeb-geo-1", "prog-primary", "Culture", "Geography & Culture", "Continent Folders (7 Continents)", "Photo folders exploring daily life, landmarks, and people on all 7 continents.", "Nurtures global respect, belonging, and cultural wonder.", 231],
    ["cur-eeb-geo-2", "prog-primary", "Culture", "Geography & Culture", "Landforms", "Water and land form models (island/lake, cape/bay, peninsula/gulf).", "Makes physical geography concrete and hands-on.", 232],
    ["cur-eeb-geo-3", "prog-primary", "Culture", "Geography & Culture", "Biomes", "Exploring desert, forest, grassland, ocean, and polar ecosystems.", "Builds understanding of how plants, animals, and climates connect.", 233],
    ["cur-eeb-geo-4", "prog-primary", "Culture", "Geography & Culture", "Culture Folders (Celebrations, Objects, Crafts, Food)", "Hands-on cultural folders highlighting traditions, arts, foods, and festivals.", "Celebrates human diversity with warmth and authenticity.", 234],
    // Science
    ["cur-eeb-sci-1", "prog-primary", "Culture", "Science & Nature", "Zoology (Insects, Fish, Amphibians, Reptiles, Birds, Mammals)", "Vertebrate and invertebrate classification, life cycles, and parts cards.", "Teaches careful observation and respect for all living creatures.", 235],
    ["cur-eeb-sci-2", "prog-primary", "Culture", "Science & Nature", "Botany (Trees, Flowers, Vegetables, Fruits)", "Real plant dissection, leaf shapes, and botany nomenclature cards.", "Connects children to growth cycles, nutrition, and gardening.", 236],
    ["cur-eeb-sci-3", "prog-primary", "Culture", "Science & Nature", "Physical Science (Air, Water, Light, Sound, Magnetism, Measurement, Combining)", "Simple hands-on experiments observing everyday physical properties.", "Sparks scientific inquiry, prediction, and cause-and-effect thinking.", 237],
    // Outdoor & Movement
    ["cur-eeb-out-1", "prog-primary", "Motor & Movement", "Outdoor & Movement", "Nature Walks & Gardening", "Guided outdoor observation walks, planting, watering, and harvesting.", "Strengthens gross motor stamina and stewardship of nature.", 238],
    ["cur-eeb-out-2", "prog-primary", "Motor & Movement", "Outdoor & Movement", "Cooperative Games", "Group outdoor games practicing turn-taking, spatial awareness, and rules.", "Builds teamwork, fairness, and joyful social play.", 239],
    ["cur-eeb-out-3", "prog-primary", "Motor & Movement", "Outdoor & Movement", "Sport Skills", "Rolling, bouncing, throwing, catching, balancing, and hopping progressions.", "Refines agility, confidence, and whole-body coordination.", 240],
  ];

  for (const [id, programId, area, album, title, description, parentSummary, sortOrder] of eebCatalog) {
    stmts.push(
      db
        .prepare(
          "INSERT OR IGNORE INTO curriculum_items (id, program_id, layer, area, album, title, description, parent_friendly_summary, sort_order, created_at) VALUES (?, ?, 'STANDARD_AMI', ?, ?, ?, ?, ?, ?, ?)"
        )
        .bind(id, programId, area, album, title, description, parentSummary, sortOrder, now)
    );
  }

  // Default Routines & Protocols prompts (OE 3) — school-wide (classroom_id NULL)
  const defaultRoutines: Array<[string, string, string, string, number]> = [
    ["rtn-arr-1", "Arrival", "How are children greeted, signed in, and transitioned to putting belongings away?", "Warm greeting at eye level, cubby check, wash hands, invite first work.", 1],
    ["rtn-arr-2", "Arrival", "How do guides handle late arrivals or sensitive morning separations?", "Offer quiet comfort spot, brief parent goodbye ritual, gentle hand-off.", 2],
    ["rtn-wc-1", "Work Cycle", "How is the uninterrupted 3-hour work cycle protected from distractions?", "No scheduled pull-outs; quiet voices; individual/small-group presentations.", 3],
    ["rtn-wc-2", "Work Cycle", "What is the protocol for snack, water, and restroom independence?", "Open snack table for 1–2 children at a time; independent cleanup.", 4],
    ["rtn-tr-1", "Transitions", "How are children cued calmly to wrap up work and gather?", "Soft bell/chime, 5-minute verbal heads-up, unhurried mat rolling.", 5],
    ["rtn-lun-1", "Lunch", "How is grace & courtesy practiced during lunch setup and cleanup?", "Place settings, thank-you blessing/moment, scrape/rinse/sweep independently.", 6],
    ["rtn-nap-1", "Rest / Nap", "What are the safe rest, lighting, and wake-up procedures?", "Individual labeled cots spaced cleanly, dim lighting, soft music, quiet checks.", 7],
    ["rtn-dis-1", "Dismissal", "How are backpacks, daily notes, and authorized pickups verified?", "Check authorized pickup list, warm end-of-day hand-off note with parent.", 8],
  ];

  for (const [id, phase, question, standard, sortOrder] of defaultRoutines) {
    stmts.push(
      db
        .prepare(
          "INSERT OR IGNORE INTO classroom_routines (id, classroom_id, phase, protocol_question, current_standard, sort_order, updated_at) VALUES (?, NULL, ?, ?, ?, ?, ?)"
        )
        .bind(id, phase, question, standard, sortOrder, now)
    );
  }

  for (let i = 0; i < stmts.length; i += 50) {
    await db.batch(stmts.slice(i, i + 50));
  }
}

async function seedExpandedCatalogAndDefaults(db: D1Database): Promise<void> {
  const now = new Date().toISOString();
  const stmts: D1PreparedStatement[] = [];

  // Expanded clean standard Montessori Scope & Sequence (titles + original summaries)
  const extraCurriculum = [
    // Infant / Toddler (0–3)
    ["cur-exp-t-pl-1", "prog-toddler", "STANDARD_NAMC", "Practical Life", "Toddler Practical Life", "Sponge Squeezing", "Transferring water between small bowls using a natural sponge.", "Strengthens hand muscles and introduces calm cleanup habits.", 50],
    ["cur-exp-t-pl-2", "prog-toddler", "STANDARD_NAMC", "Practical Life", "Toddler Practical Life", "Hand Washing Basin", "Wet, lather, scrub, rinse, and dry hands independently at a low station.", "Builds self-care pride and healthy daily routines.", 51],
    ["cur-exp-t-pl-3", "prog-toddler", "STANDARD_NAMC", "Practical Life", "Toddler Practical Life", "Plant Care & Leaf Dusting", "Gently misting and wiping indoor classroom leaves.", "Nurtures care for living things and gentle touch.", 52],
    ["cur-exp-t-pl-4", "prog-toddler", "STANDARD_NAMC", "Practical Life", "Toddler Practical Life", "Banana Slicing (Child-Safe)", "Slicing a peeled banana for snack and serving a friend.", "Encourages independence and joyful grace & courtesy during meals.", 53],
    ["cur-exp-t-sen-1", "prog-toddler", "STANDARD_NAMC", "Sensorial", "Toddler Sensorial", "Imbucare Box (Geometric Shapes)", "Matching wooden cylinder, prism, and cube into fitted slots.", "Develops early spatial reasoning and persistent problem solving.", 54],
    ["cur-exp-t-sen-2", "prog-toddler", "STANDARD_NAMC", "Sensorial", "Toddler Sensorial", "Color Sorting Bowls (Primary)", "Sorting wooden discs into red, yellow, and blue bowls.", "Introduces visual classification and early color vocabulary.", 55],
    ["cur-exp-t-lang-1", "prog-toddler", "STANDARD_NAMC", "Language", "Toddler Language", "Kitchen Object-to-Card Matching", "Pairing real spoons, cups, and whisks with matching photo cards.", "Bridges concrete daily life objects to visual symbols.", 56],
    ["cur-exp-t-lang-2", "prog-toddler", "STANDARD_NAMC", "Language", "Toddler Language", "Sound Basket (Real Objects)", "Exploring everyday objects while naming sounds and rhymes.", "Enriches early spoken vocabulary and listening skills.", 57],
    ["cur-exp-t-mov-1", "prog-toddler", "STANDARD_NAMC", "Motor & Movement", "Toddler Movement", "Ring Stacker & Vertical Dowel", "Placing graded wooden rings onto a dowel with two-hand coordination.", "Refines wrist rotation and visual depth judgment.", 58],

    // Primary / Children's House (3–6)
    ["cur-exp-p-pl-1", "prog-primary", "STANDARD_AMI", "Practical Life", "Primary Care of Self", "Dressing Frame — Zipper", "Opening, separating, and zipping a coat zipper on a wooden frame.", "Builds dressing independence and morning confidence.", 60],
    ["cur-exp-p-pl-2", "prog-primary", "STANDARD_AMI", "Practical Life", "Primary Care of Self", "Dressing Frame — Bow Tying", "Looping and tying contrasting ribbons into a neat bow.", "Coordinates both hands for shoe tying and fine-motor focus.", 61],
    ["cur-exp-p-pl-3", "prog-primary", "STANDARD_AMI", "Practical Life", "Primary Grace & Courtesy", "Rolling & Carrying a Work Rug", "Carrying a rug vertically, unrolling smoothly, and walking around mats.", "Establishes peaceful shared classroom boundaries.", 62],
    ["cur-exp-p-pl-4", "prog-primary", "STANDARD_AMI", "Practical Life", "Primary Care of Environment", "Flower Arranging", "Trimming stems, filling small vases, and placing blossoms around the room.", "Cultivates beauty, order, and caring for our community space.", 63],
    ["cur-exp-p-sen-1", "prog-primary", "STANDARD_AMI", "Sensorial", "Primary Visual", "Brown Stair (Broad Stair)", "Ordering ten prisms from thickest to thinnest.", "Refines visual comparison of width and reinforces base-10 patterns.", 64],
    ["cur-exp-p-sen-2", "prog-primary", "STANDARD_AMI", "Sensorial", "Primary Visual", "Red Rods", "Gradating ten red rods from 10 cm to 1 meter in length.", "Directly prepares the child for length comparison and Number Rods.", 65],
    ["cur-exp-p-sen-3", "prog-primary", "STANDARD_AMI", "Sensorial", "Primary Visual", "Color Box 2 (11 Pairs)", "Matching primary, secondary, pink, brown, gray, black, and white tablets.", "Sharpens color discrimination and descriptive language.", 66],
    ["cur-exp-p-sen-4", "prog-primary", "STANDARD_AMI", "Sensorial", "Primary Visual", "Binomial Cube", "Assembling color-coded cubes and prisms into a 3D puzzle box.", "Offers a tactile sensory seed for future algebra.", 67],
    ["cur-exp-p-math-1", "prog-primary", "STANDARD_AMI", "Mathematics", "Primary Numbers 1–10", "Spindle Box (0–9)", "Bundling wooden spindles into numbered compartments, discovering zero.", "Reinforces counting and the concrete concept of zero.", 68],
    ["cur-exp-p-math-2", "prog-primary", "STANDARD_AMI", "Mathematics", "Primary Numbers 1–10", "Cards & Counters (Odd & Even)", "Laying numerals 1–10 and pairing red counters below each number.", "Reveals visual patterns of odd and even quantities.", 69],
    ["cur-exp-p-math-3", "prog-primary", "STANDARD_AMI", "Mathematics", "Primary Linear Counting", "Teen Boards (Seguin Board A)", "Constructing 11–19 using ten bars, colored beads, and numeral slides.", "Makes teen number names and place value crystal clear.", 70],
    ["cur-exp-p-math-4", "prog-primary", "STANDARD_AMI", "Mathematics", "Primary Linear Counting", "Hundred Board", "Placing numeral tiles 1–100 sequentially across a gridded wooden board.", "Builds number-order fluency and joyful pattern spotting.", 71],
    ["cur-exp-p-lang-1", "prog-primary", "STANDARD_AMI", "Language", "Primary Writing Preparation", "Metal Insets", "Tracing geometric frames and shading with parallel pencil strokes.", "Develops pencil lightness, control, and stamina for writing.", 72],
    ["cur-exp-p-lang-2", "prog-primary", "STANDARD_AMI", "Language", "Primary Reading", "Pink Series Object & Word Boxes", "Sounding out three-letter phonetic words and matching to miniature objects.", "Celebrates a child's exciting leap into independent reading.", 73],
    ["cur-exp-p-lang-3", "prog-primary", "STANDARD_AMI", "Language", "Primary Reading", "Blue Series Consonant Blends", "Reading and building words with consonant blends (e.g., frog, lamp).", "Extends decoding fluency smoothly into longer phonetic words.", 74],
    ["cur-exp-p-cult-1", "prog-primary", "STANDARD_AMI", "Culture", "Primary Geography", "Continent Puzzle Map", "Lifting and naming the seven continents by color-coded puzzle pieces.", "Builds global awareness and fine-motor map skills.", 75],
    ["cur-exp-p-cult-2", "prog-primary", "STANDARD_AMI", "Culture", "Primary Science", "Living & Non-Living Sorting", "Classifying photo cards into living and non-living categories.", "Introduces core scientific observation and reasoning.", 76],

    // Lower Elementary (6–9)
    ["cur-exp-el-math-1", "prog-lower-el", "STANDARD_AMI", "Mathematics", "Elementary Operations", "Bead Frame — Small (Addition & Subtraction)", "Sliding color-coded beads for 4-digit regrouping calculations.", "Moves students smoothly from concrete stamps toward mental math.", 80],
    ["cur-exp-el-math-2", "prog-lower-el", "STANDARD_AMI", "Mathematics", "Elementary Operations", "Checkerboard Multiplication", "Multiplying multi-digit numbers visually across hierarchical squares.", "Demystifies place value and partial products in multiplication.", 81],
    ["cur-exp-el-math-3", "prog-lower-el", "STANDARD_AMI", "Mathematics", "Elementary Operations", "Racks & Tubes (Long Division)", "Sharing beads evenly across skittles to explore division with remainders.", "Turns long division into an understandable hands-on story.", 82],
    ["cur-exp-el-math-4", "prog-lower-el", "STANDARD_AMI", "Mathematics", "Elementary Measurement", "Telling Time to Five Minutes", "Matching analog clock hands to daily schedules and elapsed time.", "Applies skip-counting by 5s to practical everyday timekeeping.", 83],
    ["cur-exp-el-lang-1", "prog-lower-el", "STANDARD_AMI", "Language", "Elementary Writing", "Paragraph Frame & Research Report", "Organizing facts into a topic sentence, details, and closing thought.", "Builds confident structured nonfiction writing.", 84],
    ["cur-exp-el-lang-2", "prog-lower-el", "STANDARD_AMI", "Language", "Elementary Word Study", "Compound Words & Synonyms", "Exploring how root words combine and vary in meaning.", "Expands vocabulary precision for reading and storytelling.", 85],
    ["cur-exp-el-cult-1", "prog-lower-el", "STANDARD_AMI", "Culture", "Elementary History", "Clock of Eras & Great Lessons", "Mapping Earth's natural history and early life timelines.", "Ignites big-picture curiosity across science and history.", 86],
    ["cur-exp-el-cult-2", "prog-lower-el", "STANDARD_AMI", "Culture", "Elementary Geography", "States & Texas Regions Map Study", "Exploring landforms, climate, and capitals across Texas and the U.S.", "Connects local community geography to national studies.", 87],

    // Upper Elementary (9–12)
    ["cur-exp-uel-math-1", "prog-upper-el", "STANDARD_AMI", "Mathematics", "Upper El Fractions & Ratios", "Multiplying & Dividing Fractions", "Modeling fraction operations concretely before recording algorithms.", "Secures deep conceptual understanding for middle-school math.", 90],
    ["cur-exp-uel-math-2", "prog-upper-el", "STANDARD_AMI", "Mathematics", "Upper El Geometry", "Area & Volume of Prisms", "Calculating surface area and volume using wooden cubes and formulas.", "Connects geometry formulas directly to real 3D space.", 91],
    ["cur-exp-uel-lang-1", "prog-upper-el", "STANDARD_AMI", "Language", "Upper El Literature", "Literature Circle & Evidence Essays", "Discussing novels and citing textual evidence in written reflections.", "Develops analytical reading, empathy, and persuasive writing.", 92],
    ["cur-exp-uel-cult-1", "prog-upper-el", "STANDARD_AMI", "Culture", "Upper El Science", "Ecosystems & Food Web Investigation", "Researching local Texas habitats, producers, consumers, and decomposers.", "Applies scientific inquiry and environmental stewardship.", 93],
  ] as const;

  for (const [id, programId, layer, area, album, title, description, parentSummary, sortOrder] of extraCurriculum) {
    stmts.push(
      db
        .prepare(
          "INSERT OR IGNORE INTO curriculum_items (id, program_id, layer, area, album, title, description, parent_friendly_summary, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
        )
        .bind(id, programId, layer, area, album, title, description, parentSummary, sortOrder, now)
    );
  }

  // Expanded official public TEA Texas Pre-K Guidelines & K–6 TEKS
  const extraTeks = [
    ["teks-pk-v-a-3", "PK4.V.A.3", "Pre-K", "Math", "Cardinality", "Child counts 1–10 items, with one count per item."],
    ["teks-pk-v-a-5", "PK4.V.A.5", "Pre-K", "Math", "Zero & Counting", "Child counts up to 10 items and demonstrates the last count indicates how many."],
    ["teks-pk-v-c-1", "PK4.V.C.1", "Pre-K", "Math", "Geometry", "Child names common shapes and compares size and attributes."],
    ["teks-pk-vi-b-1", "PK4.VI.B.1", "Pre-K", "Science", "Life Sciences", "Child observes, investigates, describes, and discusses characteristics of organisms."],
    ["teks-pk-iv-c-2", "PK4.IV.C.2", "Pre-K", "ELAR", "Writing", "Child moves from scribbles to some letter-sound correspondence using emergent writing."],
    ["teks-k-2-b", "K.2(B)", "K", "Math", "Number & Operations", "Read, write, and represent whole numbers from 0 to at least 20 with and without objects."],
    ["teks-1-5-a", "1.5(A)", "1-3", "Math", "Number Patterns", "Recite numbers forward and backward from any given number between 1 and 120."],
    ["teks-2-9-g", "2.9(G)", "1-3", "Math", "Measurement", "Read and write time to the nearest one-minute increment using analog and digital clocks."],
    ["teks-3-4-k", "3.4(K)", "1-3", "Math", "Multiplication & Division", "Solve one-step and two-step problems involving multiplication and division within 100."],
    ["teks-3-9-a", "3.9(A)", "1-3", "Science", "Ecosystems", "Observe and describe the physical characteristics of environments and how they support populations."],
    ["teks-4-7-a", "4.7(A)", "4-6", "Social Studies", "Texas History", "Explain the geographic regions and natural resources of Texas."],
    ["teks-5-3-l", "5.3(L)", "4-6", "Math", "Fractions", "Divide whole numbers by unit fractions and unit fractions by whole numbers."],
    ["teks-5-4-h", "5.4(H)", "4-6", "Math", "Geometry & Measurement", "Represent and solve problems related to perimeter, area, and volume."],
    ["teks-5-12-b", "5.12(B)", "4-6", "ELAR", "Composition", "Compose informational texts, including brief compositions that convey information clearly."],
  ] as const;

  for (const [id, code, gradeBand, subject, strand, description] of extraTeks) {
    stmts.push(
      db
        .prepare(
          "INSERT OR IGNORE INTO teks_standards (id, code, grade_band, subject, strand, description, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
        )
        .bind(id, code, gradeBand, subject, strand, description, now)
    );
  }

  const extraTeksLinks = [
    ["cur-exp-p-math-1", "teks-pk-v-a-5", "Spindle Box reinforces cardinality and zero."],
    ["cur-exp-p-math-2", "teks-pk-v-a-3", "One-to-one counter pairing 1–10."],
    ["cur-exp-p-math-3", "teks-k-2-b", "Builds concrete teen representations 11–19."],
    ["cur-exp-p-math-4", "teks-1-5-a", "Sequential fluency 1–100."],
    ["cur-exp-p-sen-1", "teks-pk-v-c-1", "Comparing prism thickness and geometric attributes."],
    ["cur-exp-p-sen-4", "teks-pk-v-c-1", "Spatial 3D geometric comparison."],
    ["cur-exp-p-lang-1", "teks-pk-iv-c-2", "Fine-motor control supporting emergent writing."],
    ["cur-exp-p-cult-2", "teks-pk-vi-b-1", "Distinguishing living organisms from non-living matter."],
    ["cur-exp-el-math-2", "teks-3-4-k", "Concrete multi-digit multiplication."],
    ["cur-exp-el-math-3", "teks-3-4-k", "Concrete equal-sharing division."],
    ["cur-exp-el-math-4", "teks-2-9-g", "Reading analog clocks and elapsed time."],
    ["cur-exp-el-lang-1", "teks-5-12-b", "Structured informational writing."],
    ["cur-exp-el-cult-2", "teks-4-7-a", "Texas geographic regions study."],
    ["cur-exp-uel-math-1", "teks-5-3-l", "Fraction division and multiplication models."],
    ["cur-exp-uel-math-2", "teks-5-4-h", "Area and volume of rectangular prisms."],
    ["cur-exp-uel-cult-1", "teks-3-9-a", "Ecosystems and Texas habitats inquiry."],
    ["cur-ami-uel-cult-1", "teks-4-7-a", "Primary-source Texas history & geography."],
  ] as const;

  for (const [itemId, teksId, notes] of extraTeksLinks) {
    stmts.push(
      db
        .prepare(
          "INSERT OR IGNORE INTO lesson_teks_links (curriculum_item_id, teks_standard_id, alignment_notes) VALUES (?, ?, ?)"
        )
        .bind(itemId, teksId, notes)
    );
  }

  // Default Daily Non-Negotiables (only if empty)
  const nnCount = await db
    .prepare("SELECT COUNT(*) as count FROM daily_non_negotiables")
    .first<{ count: number }>();

  if (!nnCount || Number(nnCount.count) === 0) {
    const defaults = [
      ["nn-allergy", null, "Verify allergy list & EpiPen / rescue inhaler cabinet", "Safety", 1],
      ["nn-attendance", null, "Complete morning attendance & licensing ratio check", "Compliance", 2],
      ["nn-observations", null, "Record morning work-cycle observations (standalone or lesson)", "Pedagogy", 3],
      ["nn-care-logs", null, "Update Toddler meal, nap, diaper & supply logs", "Daily Care", 4],
      ["nn-parent-share", null, "Review draft moments & publish approved parent updates", "Families", 5],
      ["nn-reset", null, "End-of-day shelf reset & Extended Day handoff notes", "Closing", 6],
    ] as const;

    for (const [id, classroomId, title, category, sortOrder] of defaults) {
      stmts.push(
        db
          .prepare(
            "INSERT OR IGNORE INTO daily_non_negotiables (id, classroom_id, title, category, sort_order, active, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)"
          )
          .bind(id, classroomId, title, category, sortOrder, now)
      );
    }
  }

  // Default Sample Parent Signup Event (only if empty)
  const signupCount = await db
    .prepare("SELECT COUNT(*) as count FROM signup_events")
    .first<{ count: number }>();

  if (!signupCount || Number(signupCount.count) === 0) {
    stmts.push(
      db
        .prepare(
          "INSERT OR IGNORE INTO signup_events (id, classroom_id, title, category, description, event_date, created_by, created_at) VALUES (?, NULL, ?, 'CONFERENCE', ?, ?, 'admin-seed', ?)"
        )
        .bind(
          "evt-spring-conf",
          "Spring Parent-Teacher Conferences",
          "Reserve a 20-minute individual conference slot with your child's Lead Guide.",
          "2027-03-19",
          now
        )
    );
    const sampleSlots = [
      ["slot-conf-1", "evt-spring-conf", "Fri Mar 19 · 8:30 AM – 8:50 AM", 1, 1],
      ["slot-conf-2", "evt-spring-conf", "Fri Mar 19 · 9:00 AM – 9:20 AM", 1, 2],
      ["slot-conf-3", "evt-spring-conf", "Fri Mar 19 · 10:00 AM – 10:20 AM", 1, 3],
      ["slot-conf-4", "evt-spring-conf", "Fri Mar 19 · 1:30 PM – 1:50 PM", 1, 4],
    ] as const;
    for (const [id, eventId, label, capacity, sortOrder] of sampleSlots) {
      stmts.push(
        db
          .prepare(
            "INSERT OR IGNORE INTO signup_slots (id, event_id, label, capacity, sort_order) VALUES (?, ?, ?, ?, ?)"
          )
          .bind(id, eventId, label, capacity, sortOrder)
      );
    }
  }

  if (stmts.length > 0) {
    await db.batch(stmts);
  }
}

async function seedDemoData(db: D1Database): Promise<void> {
  const now = new Date().toISOString();
  const stmts: D1PreparedStatement[] = [];

  // 1. Programs
  const programRows = [
    ["prog-toddler", "Infant / Toddler", "0–3", 1],
    ["prog-primary", "Primary / Children's House", "3–6", 2],
    ["prog-lower-el", "Lower Elementary", "6–9", 3],
    ["prog-upper-el", "Upper Elementary", "9–12", 4],
    ["prog-extended", "Extended Day / Camps", "All Ages", 5],
  ] as const;

  for (const [id, name, ageRange, sortOrder] of programRows) {
    stmts.push(
      db
        .prepare(
          "INSERT OR IGNORE INTO programs (id, name, age_range, sort_order, created_at) VALUES (?, ?, ?, ?, ?)"
        )
        .bind(id, name, ageRange, sortOrder, now)
    );
  }

  // 2. Classrooms
  const classroomRows = [
    ["cls-acorn", "prog-toddler", "Acorn Toddler", "NAMC", 12, 4],
    ["cls-olive", "prog-primary", "Olive Primary", "AMI", 24, 12],
    ["cls-cedar", "prog-lower-el", "Cedar Lower El", "AMI", 22, 11],
    ["cls-oak", "prog-upper-el", "Oak Upper El", "AMI", 20, 12],
  ] as const;

  for (const [id, programId, name, framework, capacity, ratioTarget] of classroomRows) {
    stmts.push(
      db
        .prepare(
          "INSERT OR IGNORE INTO classrooms (id, program_id, name, curriculum_framework, capacity, ratio_target, active, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)"
        )
        .bind(id, programId, name, framework, capacity, ratioTarget, now)
    );
  }

  // 3. Households (6 demo families)
  const householdRows = [
    ["hh-alvarez", "Alvarez Family", "alvarez.demo@example.com", "(512) 555-0141", "COR-1001"],
    ["hh-brooks", "Brooks Family", "brooks.demo@example.com", "(512) 555-0142", "COR-1002"],
    ["hh-chen", "Chen-Patel Family", "chenpatel.demo@example.com", "(512) 555-0143", "COR-1003"],
    ["hh-dawson", "Dawson Family", "dawson.demo@example.com", "(512) 555-0144", "COR-1004"],
    ["hh-okafor", "Okafor Family", "okafor.demo@example.com", "(512) 555-0145", "COR-1005"],
    ["hh-reid", "Reid Family", "reid.demo@example.com", "(512) 555-0146", "COR-1006"],
  ] as const;

  for (const [id, familyName, email, phone, cordeliaId] of householdRows) {
    stmts.push(
      db
        .prepare(
          "INSERT OR IGNORE INTO households (id, family_name, primary_email, primary_phone, external_cordelia_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
        )
        .bind(id, familyName, email, phone, cordeliaId, now, now)
    );
  }

  // 4. Students (8 demo students including siblings in Toddler + Primary)
  const studentRows = [
    [
      "stu-sofia",
      "hh-alvarez",
      "cls-olive",
      "Sofia",
      "Alvarez",
      "Sofia",
      "2022-04-14",
      "Peanut & Tree Nut Allergy — EpiPen in classroom cabinet",
      JSON.stringify({ extended_day: "Full Week (until 5:30 PM)", nap_mat: "Not needed", pickup_authorized: "Elena Alvarez, Mateo Alvarez, Rosa Gomez" }),
      "COR-S-01",
      "MRX-101",
    ],
    [
      "stu-leo",
      "hh-alvarez",
      "cls-acorn",
      "Leo",
      "Alvarez",
      "Leo",
      "2024-09-03",
      null,
      JSON.stringify({ extended_day: "Tue / Thu", nap_mat: "Cubby 4", milk_preference: "Whole milk", pickup_authorized: "Elena Alvarez, Mateo Alvarez" }),
      "COR-S-02",
      "MRX-102",
    ],
    [
      "stu-maya",
      "hh-brooks",
      "cls-olive",
      "Maya",
      "Brooks",
      "Maya",
      "2021-11-22",
      "Dairy-free — Oat milk substitute approved",
      JSON.stringify({ extended_day: "School Day (3:00 PM)", photo_permission: "Yes — Internal & Newsletter", pickup_authorized: "Jordan Brooks, Taylor Brooks" }),
      "COR-S-03",
      "MRX-103",
    ],
    [
      "stu-noah",
      "hh-chen",
      "cls-acorn",
      "Noah",
      "Chen-Patel",
      "Noah",
      "2024-05-19",
      null,
      JSON.stringify({ extended_day: "Full Week (until 5:30 PM)", nap_mat: "Cubby 2", comfort_item: "Blue knit blanket" }),
      "COR-S-04",
      "MRX-104",
    ],
    [
      "stu-ava",
      "hh-chen",
      "cls-cedar",
      "Ava",
      "Chen-Patel",
      "Ava",
      "2019-08-08",
      null,
      JSON.stringify({ extended_day: "Wed Art Club", reading_level_note: "Loves chapter biographies", pickup_authorized: "Priya Patel, Daniel Chen" }),
      "COR-S-05",
      "MRX-105",
    ],
    [
      "stu-elijah",
      "hh-dawson",
      "cls-cedar",
      "Elijah",
      "Dawson",
      "Eli",
      "2018-02-27",
      "Mild asthma — Rescue inhaler in office & field bag",
      JSON.stringify({ extended_day: "Full Week (until 5:30 PM)", instrument_club: "Recorder", pickup_authorized: "Marcus Dawson, Hannah Dawson" }),
      "COR-S-06",
      "MRX-106",
    ],
    [
      "stu-zara",
      "hh-okafor",
      "cls-olive",
      "Zara",
      "Okafor",
      "Zara",
      "2022-01-10",
      null,
      JSON.stringify({ extended_day: "Mon / Wed / Fri", bilingual_home: "English & Igbo", pickup_authorized: "Ngozi Okafor, Chidi Okafor" }),
      "COR-S-07",
      "MRX-107",
    ],
    [
      "stu-owen",
      "hh-reid",
      "cls-oak",
      "Owen",
      "Reid",
      "Owen",
      "2016-10-05",
      null,
      JSON.stringify({ extended_day: "School Day (3:00 PM)", stewardship_role: "Garden Compost Lead", pickup_authorized: "Claire Reid, Sam Reid" }),
      "COR-S-08",
      "MRX-108",
    ],
  ] as const;

  for (const [id, householdId, classroomId, first, last, preferred, dob, allergy, customFields, corId, mrxId] of studentRows) {
    stmts.push(
      db
        .prepare(
          "INSERT OR IGNORE INTO students (id, household_id, classroom_id, first_name, last_name, preferred_name, date_of_birth, enrollment_status, allergy_medical_alerts, custom_fields_json, external_cordelia_id, external_mrx_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?, ?, ?, ?, ?)"
        )
        .bind(id, householdId, classroomId, first, last, preferred, dob, allergy, customFields, corId, mrxId, now, now)
    );
  }

  // 5. 3-Layer Montessori Curriculum (AMI + NAMC Toddler + Forbes Shared Library)
  const curriculumRows = [
    // NAMC Toddler (0-3)
    ["cur-namc-pl-1", "prog-toddler", "STANDARD_NAMC", "Practical Life", "NAMC Toddler Practical Life", "Dry Pouring (Pitcher to Pitcher)", "Transferring dry beans or oats between two small glass pitchers using two hands.", "Builds wrist control, hand-eye coordination, and early independence at snack time.", 1],
    ["cur-namc-pl-2", "prog-toddler", "STANDARD_NAMC", "Practical Life", "NAMC Toddler Practical Life", "Spooning Work", "Using a small metal spoon to transfer pom-poms or large beans left to right.", "Prepares the child's dominant hand for self-feeding and future pencil grip.", 2],
    ["cur-namc-pl-3", "prog-toddler", "STANDARD_NAMC", "Practical Life", "NAMC Toddler Practical Life", "Dressing Frame — Large Buttons", "Opening and fastening large wooden buttons on a fabric frame.", "Encourages independence with coats, shirts, and morning routines.", 3],
    ["cur-namc-sen-1", "prog-toddler", "STANDARD_NAMC", "Sensorial", "NAMC Toddler Sensorial", "Object Permanence Box", "Dropping a wooden sphere into an opening and discovering it reappears in the tray.", "Strengthens early memory, focus, and understanding of cause and effect.", 4],
    ["cur-namc-lang-1", "prog-toddler", "STANDARD_NAMC", "Language", "NAMC Toddler Language", "Three-Period Vocabulary Basket (Animals)", "Naming and matching realistic miniature animals with photo cards.", "Expands spoken vocabulary and connects real objects to picture symbols.", 5],
    ["cur-namc-mov-1", "prog-toddler", "STANDARD_NAMC", "Motor & Movement", "NAMC Toddler Movement", "Balance Beam Walking", "Walking slowly heel-to-toe along a low classroom balance beam.", "Supports core strength, spatial awareness, and calm body control.", 6],

    // AMI Primary (3-6)
    ["cur-ami-pl-1", "prog-primary", "STANDARD_AMI", "Practical Life", "AMI Primary Preliminary", "Pouring Water (Equally into Glasses)", "Controlled pouring from a glass pitcher into two marked glasses and wiping spills.", "Develops concentration, coordination, order, and graceful self-correction.", 10],
    ["cur-ami-pl-2", "prog-primary", "STANDARD_AMI", "Practical Life", "AMI Primary Care of Environment", "Table Washing", "Multi-step sequence: wetting, lathering, scrubbing in circles, rinsing, and drying.", "Builds stamina for multi-step work and pride in caring for the community space.", 11],
    ["cur-ami-sen-1", "prog-primary", "STANDARD_AMI", "Sensorial", "AMI Primary Visual", "Pink Tower", "Gradating ten pink wooden cubes from largest (10 cm³) to smallest (1 cm³).", "Refines visual discrimination of size and indirectly introduces the base-10 math system.", 12],
    ["cur-ami-sen-2", "prog-primary", "STANDARD_AMI", "Sensorial", "AMI Primary Visual", "Cylinder Blocks (1–4)", "Matching ten wooden cylinders by diameter and height into fitted sockets.", "Strengthens the pincer grip for writing and sharpens visual comparison skills.", 13],
    ["cur-ami-math-1", "prog-primary", "STANDARD_AMI", "Mathematics", "AMI Primary Numbers 1–10", "Number Rods & Numeral Cards", "Associating red-and-blue quantity rods with wooden numeral cards 1–10.", "Connects concrete quantity to written numerals so math feels tangible and joyful.", 14],
    ["cur-ami-math-2", "prog-primary", "STANDARD_AMI", "Mathematics", "AMI Primary Decimal System", "Golden Bead Tray (1, 10, 100, 1000)", "Introduction to unit beads, ten bars, hundred squares, and thousand cubes.", "Gives children a physical feel for place value long before abstract worksheets.", 15],
    ["cur-ami-lang-1", "prog-primary", "STANDARD_AMI", "Language", "AMI Primary Writing & Reading", "Sandpaper Letters (Initial Sounds)", "Tracing cursive sandpaper letters while saying the phonetic sound.", "Links touch, movement, and sound so children naturally absorb letter-sound mastery.", 16],
    ["cur-ami-lang-2", "prog-primary", "STANDARD_AMI", "Language", "AMI Primary Writing & Reading", "Moveable Alphabet — CVC Word Building", "Encoding three-letter phonetic words using wooden letter cutouts.", "Allows children to express written ideas even before hand muscles master a pencil.", 17],
    ["cur-ami-cult-1", "prog-primary", "STANDARD_AMI", "Culture", "AMI Primary Geography", "Sandpaper Globe (Land & Water)", "Feeling smooth oceans and rough continents to distinguish land from water.", "Sparks early curiosity about Earth, maps, and our shared global community.", 18],

    // AMI Lower Elementary (6-9)
    ["cur-ami-el-math-1", "prog-lower-el", "STANDARD_AMI", "Mathematics", "AMI Elementary Operations", "Stamp Game — Dynamic Addition", "Adding 4-digit numbers with exchanging using color-coded hierarchy stamps.", "Bridges hands-on bead work into confident multi-digit regrouping and mental math.", 20],
    ["cur-ami-el-math-2", "prog-lower-el", "STANDARD_AMI", "Mathematics", "AMI Elementary Fractions", "Fraction Insets — Equivalent Fractions", "Exploring halves, quarters, and eighths using red metal fraction circles.", "Builds deep visual intuition for why fractions like 1/2 and 2/4 are equal.", 21],
    ["cur-ami-el-lang-1", "prog-lower-el", "STANDARD_AMI", "Language", "AMI Elementary Grammar", "Grammar Boxes — Noun & Verb Symbols", "Analyzing sentences using Montessori black triangles (nouns) and red circles (verbs).", "Makes parts of speech visual, active, and memorable in student writing.", 22],
    ["cur-ami-el-cult-1", "prog-lower-el", "STANDARD_AMI", "Culture", "AMI Elementary Botany", "Parts of a Plant Research Card", "Observing real classroom plants and writing labeled botanical definitions.", "Combines scientific observation with structured nonfiction research skills.", 23],

    // AMI Upper Elementary (9-12)
    ["cur-ami-uel-math-1", "prog-upper-el", "STANDARD_AMI", "Mathematics", "AMI Upper El Decimals & Percents", "Decimal Checkerboard Multiplication", "Multiplying decimal numbers concretely on the hierarchical checkerboard.", "Shows *why* decimal placement works instead of relying solely on rote rules.", 30],
    ["cur-ami-uel-cult-1", "prog-upper-el", "STANDARD_AMI", "Culture", "AMI Upper El History", "Texas History Primary Source Inquiry", "Comparing historical maps, journals, and timelines of Texas regions.", "Develops critical thinking and evidence-based research writing.", 31],

    // Forbes Shared Supplemental Library
    ["cur-forbes-1", "prog-primary", "FORBES_SHARED", "Culture", "Forbes Garden & Nature", "Texas Wildflower Seed Observation", "Identifying native bluebonnets and Indian paintbrush seeds in the courtyard garden.", "Connects our outdoor classroom to Texas ecology and seasonal care.", 40],
    ["cur-forbes-2", "prog-lower-el", "FORBES_SHARED", "Grace & Courtesy", "Forbes Community Peacework", "Peace Table Restorative Check-In", "Guiding peers through 'I feel / I need' statements to resolve playground conflicts.", "Builds lifelong empathy, self-advocacy, and calm conflict resolution.", 41],
  ] as const;

  for (const [id, programId, layer, area, album, title, description, parentSummary, sortOrder] of curriculumRows) {
    stmts.push(
      db
        .prepare(
          "INSERT OR IGNORE INTO curriculum_items (id, program_id, layer, area, album, title, description, parent_friendly_summary, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
        )
        .bind(id, programId, layer, area, album, title, description, parentSummary, sortOrder, now)
    );
  }

  // 6. Texas TEKS Standards (Pre-K Guidelines + K-6 TEKS)
  const teksRows = [
    ["teks-pk-v-a-1", "PK4.V.A.1", "Pre-K", "Math", "Counting", "Child knows that objects, or parts of an object, can be counted."],
    ["teks-pk-v-a-9", "PK4.V.A.9", "Pre-K", "Math", "Numerals", "Child recognizes one-digit numerals, 0–9."],
    ["teks-pk-iii-b-7", "PK4.III.B.7", "Pre-K", "ELAR", "Phonological Awareness", "Child produces a word that begins with the same sound as a given pair of words."],
    ["teks-pk-iii-c-1", "PK4.III.C.1", "Pre-K", "ELAR", "Alphabet Knowledge", "Child names at least 20 upper and at least 20 lower case letters in English."],
    ["teks-pk-vii-c-1", "PK4.VII.C.1", "Pre-K", "Social Studies", "Geography", "Child identifies and creates common features in the natural environment."],
    ["teks-2-4-b", "2.4(B)", "1-3", "Math", "Number & Operations", "Add up to four two-digit numbers and subtract two-digit numbers using mental strategies and algorithms."],
    ["teks-3-3-f", "3.3(F)", "1-3", "Math", "Fractions", "Represent equivalent fractions with denominators of 2, 3, 4, 6, and 8 using objects and pictorial models."],
    ["teks-2-11-d", "2.11(D)", "1-3", "ELAR", "Composition", "Edit drafts using standard English conventions including singular/plural nouns and complete sentences."],
  ] as const;

  for (const [id, code, gradeBand, subject, strand, description] of teksRows) {
    stmts.push(
      db
        .prepare(
          "INSERT OR IGNORE INTO teks_standards (id, code, grade_band, subject, strand, description, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
        )
        .bind(id, code, gradeBand, subject, strand, description, now)
    );
  }

  // 7. Lesson ↔ TEKS Crosswalk Links
  const teksLinks = [
    ["cur-ami-math-1", "teks-pk-v-a-1", "Direct concrete counting correspondence 1–10."],
    ["cur-ami-math-1", "teks-pk-v-a-9", "Matches quantity rods directly to wooden numerals."],
    ["cur-ami-math-2", "teks-pk-v-a-1", "Extends grouping and decimal counting concepts."],
    ["cur-ami-lang-1", "teks-pk-iii-c-1", "Tactile phonetic mastery of lowercase letters."],
    ["cur-ami-lang-2", "teks-pk-iii-b-7", "Segmenting and blending initial/medial/final sounds."],
    ["cur-ami-cult-1", "teks-pk-vii-c-1", "Distinguishing natural land and water landforms."],
    ["cur-forbes-1", "teks-pk-vii-c-1", "Observing local Texas natural environment features."],
    ["cur-ami-el-math-1", "teks-2-4-b", "Concrete regrouping aligns directly to Grade 2 multi-digit addition."],
    ["cur-ami-el-math-2", "teks-3-3-f", "Hands-on equivalence using metal fraction circles."],
    ["cur-ami-el-lang-1", "teks-2-11-d", "Identifying nouns/verbs visually to strengthen drafting."],
  ] as const;

  for (const [itemId, teksId, notes] of teksLinks) {
    stmts.push(
      db
        .prepare(
          "INSERT OR IGNORE INTO lesson_teks_links (curriculum_item_id, teks_standard_id, alignment_notes) VALUES (?, ?, ?)"
        )
        .bind(itemId, teksId, notes)
    );
  }

  // 8. Student Lesson Progress
  const progressRows = [
    // Sofia (Primary - AMI)
    ["stu-sofia", "cur-ami-pl-1", "MASTERED", "2026-10-12", "2026-11-02", "Pours evenly with zero spills and independently resets tray."],
    ["stu-sofia", "cur-ami-sen-1", "MASTERED", "2026-10-20", "2026-11-18", "Self-corrected cube 7 placement without adult cue."],
    ["stu-sofia", "cur-ami-math-1", "PRACTICED", "2026-12-01", null, "Counts 1–10 smoothly; working on card match for 7 and 9."],
    ["stu-sofia", "cur-ami-lang-1", "PRACTICED", "2026-12-05", null, "Knows s, m, a, t, c, p, f, r sounds consistently."],
    ["stu-sofia", "cur-ami-lang-2", "PRESENTED", "2026-12-18", null, "Built 'cat' and 'mat' enthusiastically during morning cycle."],
    ["stu-sofia", "cur-ami-cult-1", "MASTERED", "2026-11-10", "2026-12-04", "Loves showing younger friends land vs. water."],

    // Leo (Toddler - NAMC)
    ["stu-leo", "cur-namc-pl-1", "PRACTICED", "2026-12-08", null, "Uses both hands steadily; enjoys returning pitcher to shelf."],
    ["stu-leo", "cur-namc-sen-1", "MASTERED", "2026-11-05", "2026-11-28", "Focused 10-minute repetition cycle."],
    ["stu-leo", "cur-namc-lang-1", "PRESENTED", "2026-12-15", null, "Spoke 'cow' and 'horse' clearly during matching."],

    // Maya (Primary - AMI)
    ["stu-maya", "cur-ami-pl-2", "MASTERED", "2026-10-08", "2026-10-30", "Takes great care rinsing sponge thoroughly."],
    ["stu-maya", "cur-ami-math-1", "MASTERED", "2026-10-22", "2026-11-25", "Ready for Golden Bead Tray next week."],
    ["stu-maya", "cur-ami-math-2", "PRESENTED", "2026-12-14", null, "Eagerly counted the thousand cube with peer."],
    ["stu-maya", "cur-ami-lang-1", "MASTERED", "2026-10-15", "2026-11-20", "All initial phonetic sandpaper letters mastered."],
    ["stu-maya", "cur-ami-lang-2", "PRACTICED", "2026-12-02", null, "Composes 4–5 CVC words independently per session."],

    // Zara (Primary - AMI)
    ["stu-zara", "cur-ami-pl-1", "PRACTICED", "2026-12-03", null, "Carefully wipes small drips with cloth."],
    ["stu-zara", "cur-ami-sen-2", "PRESENTED", "2026-12-16", null, "Completed Cylinder Block 1 with delight."],
    ["stu-zara", "cur-forbes-1", "PRESENTED", "2026-12-19", null, "Sketched bluebonnet seed pod in nature journal."],

    // Noah (Toddler - NAMC)
    ["stu-noah", "cur-namc-pl-2", "PRACTICED", "2026-12-10", null, "Switching reliably to three-finger grasp on spoon."],
    ["stu-noah", "cur-namc-mov-1", "MASTERED", "2026-11-12", "2026-12-01", "Balances smoothly without stepping off beam."],

    // Ava (Lower El - AMI)
    ["stu-ava", "cur-ami-el-math-1", "MASTERED", "2026-10-25", "2026-11-30", "Exchanges tens and hundreds accurately without reminder."],
    ["stu-ava", "cur-ami-el-math-2", "PRACTICED", "2026-12-09", null, "Discovered 1/2 = 2/4 = 4/8 on her own."],
    ["stu-ava", "cur-ami-el-lang-1", "PRACTICED", "2026-12-04", null, "Checks her own story drafts with grammar symbols."],

    // Elijah (Lower El - AMI)
    ["stu-elijah", "cur-ami-el-math-1", "PRACTICED", "2026-12-06", null, "Strong accuracy; building fluency in recording exchanges."],
    ["stu-elijah", "cur-forbes-2", "MASTERED", "2026-11-02", "2026-12-01", "Modeled calm restorative language during recess."],

    // Owen (Upper El - AMI)
    ["stu-owen", "cur-ami-uel-math-1", "PRACTICED", "2026-12-11", null, "Working through tenths × hundredths confidently."],
    ["stu-owen", "cur-ami-uel-cult-1", "PRESENTED", "2026-12-17", null, "Started comparative map study of Texas rivers."],
  ] as const;

  for (const [studentId, itemId, status, presentedAt, masteredAt, notes] of progressRows) {
    stmts.push(
      db
        .prepare(
          "INSERT OR IGNORE INTO student_lesson_progress (student_id, curriculum_item_id, status, last_presented_at, mastered_at, guide_notes, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
        )
        .bind(studentId, itemId, status, presentedAt, masteredAt, notes, now)
    );
  }

  // 9. Decoupled Multi-Space Observations (standalone + lesson-linked + multi-child)
  const obsRows = [
    {
      id: "obs-1",
      classroomId: "cls-olive",
      curriculumItemId: null, // Standalone! No lesson required.
      authorId: "guide-lead-1",
      body: "During the morning work cycle, Sofia calmly invited Zara to share the corner rug, helped roll out her mat, and returned to her own work without prompting. Wonderful peer kindness and independence.",
      domains: ["Social-Emotional", "Peer Interactions", "Grace & Courtesy"],
      visibility: "PUBLISHED",
      observedAt: "2026-12-28T15:10:00.000Z",
      studentIds: ["stu-sofia", "stu-zara"],
    },
    {
      id: "obs-2",
      classroomId: "cls-olive",
      curriculumItemId: "cur-ami-math-1",
      authorId: "guide-lead-1",
      body: "Sofia worked with the Number Rods for 22 uninterrupted minutes, lining up rods 1–10 and verifying length differences before placing numeral cards. Ready to introduce teens board next week.",
      domains: ["Concentration", "Work Habits"],
      visibility: "PUBLISHED",
      observedAt: "2026-12-27T16:25:00.000Z",
      studentIds: ["stu-sofia"],
    },
    {
      id: "obs-3",
      classroomId: "cls-acorn",
      curriculumItemId: null,
      authorId: "guide-lead-3",
      body: "Leo and Noah independently put away their water cups and walked gently toward circle time when the chime sounded. Both showed noticeably calmer transitions today.",
      domains: ["Independence", "Behavior", "Overall Development"],
      visibility: "PUBLISHED",
      observedAt: "2026-12-29T14:40:00.000Z",
      studentIds: ["stu-leo", "stu-noah"],
    },
    {
      id: "obs-4",
      classroomId: "cls-olive",
      curriculumItemId: null,
      authorId: "guide-lead-1",
      body: "Internal note: Maya felt briefly frustrated when transitioning out of outdoor garden time, but regulated quickly after taking three deep breaths on the quiet bench.",
      domains: ["Social-Emotional", "Behavior"],
      visibility: "INTERNAL",
      observedAt: "2026-12-29T17:05:00.000Z",
      studentIds: ["stu-maya"],
    },
    {
      id: "obs-5",
      classroomId: "cls-cedar",
      curriculumItemId: "cur-ami-el-math-2",
      authorId: "guide-lead-2",
      body: "Ava spontaneously sketched her equivalent fraction discoveries in her math journal and offered to verify Elijah's exchanges during Stamp Game work.",
      domains: ["Work Habits", "Peer Interactions", "Concentration"],
      visibility: "PUBLISHED",
      observedAt: "2026-12-28T18:00:00.000Z",
      studentIds: ["stu-ava", "stu-elijah"],
    },
    {
      id: "obs-6",
      classroomId: "cls-oak",
      curriculumItemId: null,
      authorId: "guide-lead-2",
      body: "Draft for parents: Owen led the courtyard compost check with two Lower El visitors, patiently explaining how soil microbes break down leaves.",
      domains: ["Independence", "Grace & Courtesy", "Overall Development"],
      visibility: "DRAFT_PARENTS",
      observedAt: "2026-12-29T19:15:00.000Z",
      studentIds: ["stu-owen"],
    },
  ];

  for (const obs of obsRows) {
    stmts.push(
      db
        .prepare(
          "INSERT OR IGNORE INTO observations (id, classroom_id, curriculum_item_id, author_id, body, domains_json, visibility, observed_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
        )
        .bind(
          obs.id,
          obs.classroomId,
          obs.curriculumItemId,
          obs.authorId,
          obs.body,
          JSON.stringify(obs.domains),
          obs.visibility,
          obs.observedAt,
          now,
          now
        )
    );
    for (const studentId of obs.studentIds) {
      stmts.push(
        db
          .prepare(
            "INSERT OR IGNORE INTO observation_students (observation_id, student_id) VALUES (?, ?)"
          )
          .bind(obs.id, studentId)
      );
    }
  }

  await db.batch(stmts);
}
