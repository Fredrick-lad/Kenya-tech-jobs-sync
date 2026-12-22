import { env } from "./config.js";

// Tip: if the repo is public, set CANDIDATE_PROFILE as a GitHub secret instead of committing personal details.
const DEFAULT_PROFILE = `
Name: Fredrick Mwangangi
Location: Nakuru / Machakos, Kenya (Available for Global Remote Contracts & Kenyan Remote/On-site Roles)
Email: ${env.DRAFT_TO_EMAIL}
GitHub: https://github.com/Fredrick-lad

EDUCATION:
- Bachelor of Business Information Technology (BBIT), Kabarak University, Nakuru (2022 – Expected Dec 2027)
- Kenya Certificate of Secondary Education (KCSE), Mukaa Boys High School (2017 – 2021)

EXPERIENCE:
- ICT Attaché (Industrial Attachment), ICT Authority (ICTA), Nyeri County (Sep 2026 – Nov 2026)
  - Executed structured hardware/software quality inspections, visual/functional acceptance testing, and deployment of laptops and interactive boards across schools in Mathira East, Mathira West, and Nyeri Town under the Digital Literacy Programme (DLP).
  - Entered, audited, and maintained high-accuracy digital asset inventories, serial-number databases, and technical acceptance checklists.
  - Authored clear, standardized defect logs and support resolution documentation.

CORE EVALUATION & DATA SKILLS:
- AI & Multimodal Evaluation: LLM prompt/response evaluation, code debugging & rubric grading, visual/UI consistency inspection, RLHF preference ranking, edge-case testing, strict adherence to annotation guidelines, fluent English technical writing.
- Data Entry & Processing: High-accuracy structured data entry, SQL/MySQL database querying & validation, spreadsheet/CSV cleanup, catalog & inventory record management, automated web/API data extraction.
- Programming & Technical Stack: JavaScript (ES6+), TypeScript, Python, Java, SQL, HTML5, CSS3, React.js, Node.js, Express.js, MySQL, MariaDB, PocketBase, Docker, Git/GitHub, GitHub Actions, REST APIs, Gemini API, Notion API.

KEY PROJECTS:
- Automated Job & AI Evaluation Pipeline: Built a Node.js and GitHub Actions workflow integrating Firecrawl web search and public job feeds, Gemini structured JSON filtering/scoring, Notion API database syncing, and Gmail/Drive OAuth2.
- Clear View (Personal Finance & Envelope Budgeting App): Full-stack web and Android application built with React, TypeScript, Node.js, Express.js, MySQL, and Capacitor featuring automated M-Pesa SMS/transaction parsing and structured ledger records.
- Dockerized Inventory CRUD Microservice: Containerized Python Flask and MySQL backend service for structured inventory record entry and validation.
`.trim();

export const CANDIDATE_PROFILE = process.env.CANDIDATE_PROFILE || DEFAULT_PROFILE;
