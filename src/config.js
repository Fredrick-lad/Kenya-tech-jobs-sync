const num = (v, fallback) =>
  v !== undefined && v !== "" && !Number.isNaN(Number(v)) ? Number(v) : fallback;

export const env = {
  JINA_API_KEY: process.env.JINA_API_KEY,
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
  jinaResultsPerQuery: num(process.env.JINA_RESULTS_PER_QUERY, 8),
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

// ---- Sources ----
const YEAR = new Date().getFullYear();

const AI_PLATFORM_SITES = [
  "micro1.ai", "outlier.ai", "dataannotation.tech", "mindrift.ai", "alignerr.com",
  "mercor.com", "toloka.ai", "telusinternational.ai", "appen.com", "oneforma.com",
  "welocalize.com", "rws.com",
];
const KENYA_BOARD_SITES = ["brightermonday.co.ke", "myjobmag.co.ke", "fuzu.com"];
const AI_TERMS = '("AI Trainer" OR "AI Evaluator" OR "Annotator" OR "Rater" OR "RLHF" OR "Data Labeling")';
const BOARD_TERMS =
  '("Data Entry" OR "AI Trainer" OR "Data Annotator" OR "QA Tester" OR "Technical Writer" OR "Virtual Assistant")';

// One small query per site works far better than one giant OR-query.
export const SEARCH_QUERIES = [
  ...AI_PLATFORM_SITES.map((site) => ({ label: site, q: `site:${site} ${AI_TERMS} remote` })),
  ...KENYA_BOARD_SITES.map((site) => ({ label: site, q: `site:${site} ${BOARD_TERMS} remote` })),
  { label: "web: AI training", q: `("AI Trainer" OR "LLM Evaluator" OR "RLHF") remote contractor Worldwide OR Kenya ${YEAR}` },
  { label: "web: coding AI", q: `("Coding AI Trainer" OR "Python AI Trainer" OR "AI Code Reviewer") remote Worldwide ${YEAR}` },
  { label: "web: QA", q: `("QA Tester" OR "Software Tester" OR "Bug Bounty Triage") remote contract Worldwide OR Africa ${YEAR}` },
  { label: "web: junior dev", q: `("Junior Developer" OR "Junior React Developer" OR "Junior Node.js Developer") remote contract Worldwide OR Africa ${YEAR}` },
  { label: "web: tech writing", q: `("Technical Writer" OR "Documentation Writer") remote contract entry level Worldwide OR Africa ${YEAR}` },
  { label: "web: VA / data entry", q: `("Virtual Assistant" OR "Data Entry") remote contract Worldwide OR Kenya ${YEAR}` },
];

// Add company board slugs here to pull live, authoritative listings.
// Greenhouse: boards.greenhouse.io/<slug>   Lever: jobs.lever.co/<slug>   Ashby: jobs.ashbyhq.com/<slug>
// A wrong slug just logs a warning; it never breaks the run.
export const ATS_BOARDS = {
  greenhouse: [],
  lever: [],
  ashby: [],
};

export const WWR_FEEDS = [
  "remote-programming-jobs",
  "remote-full-stack-programming-jobs",
  "remote-customer-support-jobs",
  "all-other-remote-jobs",
];
