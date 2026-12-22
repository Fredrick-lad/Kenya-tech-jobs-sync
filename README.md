# Kenya Tech Jobs Sync

Finds remote contract/gig roles for an entry-level candidate in Kenya, verifies they are still open, scores them,
saves them to Notion, and drafts a tailored CV + email for the best matches.

## Pipeline
`public feeds + company ATS boards` -> dedupe + keyword prefilter -> verify public API listings -> Gemini classify/score -> rules in code -> Notion -> CV + Gmail draft

## Structure
| File | Job |
|---|---|
| `src/config.js` | Env vars, **tuning knobs**, categories, ATS board slugs |
| `src/profile.js` | Candidate profile (set `CANDIDATE_PROFILE` secret to keep it out of a public repo) |
| `src/sources/` | `feeds.js` (Remotive, RemoteOK, WWR, Jobicy, Himalayas), `ats.js` (Greenhouse/Lever/Ashby) |
| `src/rules.js` | Free prefilter + final eligibility rules (deadlines, age, Kenya, red flags) |
| `src/verify.js` | Opens the real job page and detects closed/dead listings |
| `src/classify.js` | Gemini batch classification with a strict JSON schema |
| `src/gemini.js` | Gemini client with retries and model fallback |
| `src/notion.js` | Schema sync, dedupe, create rows, close rows |
| `src/google.js`, `format.js`, `materials.js` | Drive CV upload, Gmail draft, application writing |
| `src/index.js` | Orchestrator | 
| `src/recheck.js` | Closes rows whose deadline passed or link died |

## Setup
1. Copy these files into your repo (keep your existing `.github` secrets). Remove the old `index.js`.
2. Required secrets: `GEMINI_API_KEY`, `NOTION_TOKEN`, `NOTION_DATABASE_ID`.
3. Optional company ATS board slugs: `GREENHOUSE_BOARDS`, `LEVER_BOARDS`, and `ASHBY_BOARDS` (comma-separated). For example, set `GREENHOUSE_BOARDS=company-one,company-two`. These public listing APIs do not need API keys; use the board token/slug from the company's careers URL.
4. Optional (CV + drafts): `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `DRAFT_TO_EMAIL`, `DRIVE_FOLDER_ID`, `CANDIDATE_PROFILE`.
5. Run locally: `node src/index.js` (Node 20+). Tests: `npm test`.
6. The workflow runs daily at 05:00 UTC and can be started manually from the Actions tab.

## Tuning (env vars or `SETTINGS` in `config.js`)
`MIN_SCORE_SAVE` (6), `MIN_SCORE_MATERIALS` (7), `MAX_MATERIALS_PER_RUN` (5), `MAX_CANDIDATES` (60),
`MAX_POSTING_AGE_DAYS` (45), `ALLOW_FULL_TIME` (false), `GEMINI_MODELS`.

## Extending
- New company board: add its slug to the matching GitHub Actions variable (Greenhouse, Lever, or Ashby).
- New category: add an entry to `CATEGORIES` (the Gemini schema and Notion options follow automatically).

## Things to check on first run
- The WeWorkRemotely feed names and Ashby/Lever/Greenhouse endpoints are skipped with a warning if wrong.
- Remotive asks API users to poll sparingly; once a day is fine.
- Jobicy and Himalayas are public remote-job APIs; their data may be cached and may include geographic restrictions in each listing.
- Greenhouse, Lever, and Ashby board APIs are queried only for slugs supplied in the matching environment variable.
- New Notion columns (Deadline, Score, Kenya Eligible, Beginner Friendly, Red Flags, Rolling) are created automatically.
