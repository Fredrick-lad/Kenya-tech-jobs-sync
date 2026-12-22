const num = (v, fallback) =>
  v !== undefined && v !== "" && !Number.isNaN(Number(v)) ? Number(v) : fallback;

export const env = {
  FIRECRAWL_API_KEY: process.env.FIRECRAWL_API_KEY,
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  NOTION_TOKEN: process.env.NOTION_TOKEN,
  NOTION_DATABASE_ID: process.env.NOTION_DATABASE_ID,
  GMAIL_CLIENT_ID: process.env.GMAIL_CLIENT_ID,
  GMAIL_CLIENT_SECRET: process.env.GMAIL_CLIENT_SECRET,
  GMAIL_REFRESH_TOKEN: process.env.GMAIL_REFRESH_TOKEN,
  DRAFT_TO_EMAIL: process.env.DRAFT_TO_EMAIL || "",
  DRIVE_FOLDER_ID: process.env.DRIVE_FOLDER_ID || "",
};

export const googleEnabled = () =>
  Boolean(
    env.GMAIL_CLIENT_ID &&
      env.GMAIL_CLIENT_SECRET &&
      env.GMAIL_REFRESH_TOKEN &&
      env.DRAFT_TO_EMAIL
  );

// ---- Tuning knobs (change these first when results feel off) ----
export const SETTINGS = {
  geminiModels: (process.env.GEMINI_MODELS || "gemini-3.5-flash-lite,gemini-2.5-flash")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  maxCandidates: num(process.env.MAX_CANDIDATES, 60), // sent to Gemini per run
  batchSize: num(process.env.CLASSIFY_BATCH_SIZE, 6),
  minScoreSave: num(process.env.MIN_SCORE_SAVE, 6), // saved to Notion
  minScoreMaterials: num(process.env.MIN_SCORE_MATERIALS, 7), // CV + Gmail draft
  maxMaterialsPerRun: num(process.env.MAX_MATERIALS_PER_RUN, 5),
  maxPostingAgeDays: num(process.env.MAX_POSTING_AGE_DAYS, 45),
  allowFullTime: process.env.ALLOW_FULL_TIME === "true",
};

// ---- Target categories. Order = priority (earlier = ranked first) ----
export const CATEGORIES = [
  {
    name: "AI Trainer / Evaluator",
    keywords:
      /\b(ai trainer|ai evaluator|ai tutor|llm|rlhf|model evaluator|prompt evaluator|content evaluator|visual evaluator|quality rater|search rater|ads rater|rubric|ai data|generalist)\b/i,
  },
  {
    name: "Coding AI Trainer",
    keywords:
      /\b(coding (ai )?(trainer|evaluator|expert)|code (reviewer|evaluator|annotation)|ai code|python ai|javascript ai)\b/i,
  },
  {
    name: "Data Annotation / Rater",
    keywords: /\b(annotator|annotation|data label(l)?ing|labeler|labeller|transcription|transcriber|rater)\b/i,
  },
  {
    name: "Data Entry",
    keywords: /\b(data entry|data processor|data clerk|catalog(ue)? (entry|specialist)|record entry)\b/i,
  },
  {
    name: "QA / Software Testing",
    keywords:
      /\b(qa|quality assurance|software tester|tester|test engineer|manual test(ing)?|bug (bounty|triage)|usability test(er|ing)?)\b/i,
  },
  {
    name: "Technical Writing / Docs",
    keywords: /\b(technical writer|documentation|docs writer|content writer|copy ?editor|proofread(er|ing)?)\b/i,
  },
  {
    name: "Virtual Assistant / Ops",
    keywords: /\b(virtual assistant|technical assistant|operations assistant|admin(istrative)? assistant|crm|data ops|spreadsheet)\b/i,
  },
  {
    name: "Support (Remote)",
    keywords: /\b(technical support|customer support|support specialist|help ?desk|community moderator|moderator)\b/i,
  },
  {
    name: "Junior Dev Contract",
    keywords: /\b(developer|front-?end|react|node\.?js|typescript|javascript|web dev(eloper)?|full[- ]?stack)\b/i,
  },
];
export const CATEGORY_NAMES = CATEGORIES.map((c) => c.name);

// ---- Firecrawl web searches ----
export const FIRECRAWL_SEARCHES = [
  { label: "AI training / annotation", query: 'remote AI trainer evaluator annotator rater jobs Kenya worldwide contract' },
  { label: "junior development", query: 'remote junior developer software engineering contract jobs Africa Kenya entry level' },
  { label: "QA / technical writing", query: 'remote contract QA tester technical writer jobs Africa Kenya entry level' },
  { label: "support / data / operations", query: 'remote virtual assistant data entry customer support contract jobs Kenya worldwide' },
];

export const WWR_FEEDS = [
  "remote-programming-jobs",
  "remote-full-stack-programming-jobs",
  "remote-customer-support-jobs",
  "all-other-remote-jobs",
];
