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
    primary_email TEXT,
    primary_phone TEXT,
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
    custom_fields_json TEXT NOT NULL DEFAULT '{}',
    external_cordelia_id TEXT,
    external_mrx_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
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
];

let bootstrapped = false;

export async function ensureDatabaseReady(db: D1Database): Promise<void> {
  if (bootstrapped) return;

  await db.batch(SCHEMA_STATEMENTS.map((sql) => db.prepare(sql)));

  const countRow = await db
    .prepare("SELECT COUNT(*) as count FROM programs")
    .first<{ count: number }>();

  if (!countRow || Number(countRow.count) === 0) {
    await seedDemoData(db);
  }

  bootstrapped = true;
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
