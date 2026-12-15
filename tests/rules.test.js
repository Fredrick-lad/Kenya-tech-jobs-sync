import test from "node:test";
import assert from "node:assert/strict";
import { prefilter, isEligible, isSeniorTitle } from "../src/rules.js";
import { normalizeUrl } from "../src/utils.js";

const feed = (title, description = "", extra = {}) => ({
  title,
  description,
  sourceType: "feed",
  location: "Worldwide",
  ...extra,
});

test("normalizeUrl strips tracking params and trailing slash", () => {
  assert.equal(normalizeUrl("https://a.com/job/1/?utm_source=x&id=2#top"), "https://a.com/job/1?id=2");
});

test("senior titles are rejected unless clearly entry-level", () => {
  assert.equal(isSeniorTitle("Senior Backend Engineer"), true);
  assert.equal(isSeniorTitle("Principal Architect"), true);
  assert.equal(isSeniorTitle("Senior AI Evaluator"), false);
});

test("prefilter keeps target roles and drops the rest", () => {
  assert.ok(prefilter(feed("AI Trainer - Coding")));
  assert.ok(prefilter(feed("Junior React Developer")));
  assert.equal(prefilter(feed("Software Developer")), null);
  assert.equal(prefilter(feed("Senior QA Lead")), null);
  assert.equal(prefilter(feed("AI Trainer", "Remote, US only")), null);
  assert.equal(prefilter(feed("AI Trainer (Physics)")), null);
});

const good = {
  category: "AI Trainer / Evaluator",
  contractType: "contract/freelance/gig",
  kenyaEligible: "yes",
  experienceRequired: "none",
  beginnerFriendly: true,
  domainLocked: false,
  isRolling: false,
  deadlineISO: "",
  redFlags: [],
  score: 7,
};

test("isEligible accepts a strong open listing", () => {
  assert.equal(isEligible({ postedISO: "2026-12-10" }, good, "2026-12-15").ok, true);
});

test("isEligible enforces deadlines, age and flags in code", () => {
  const today = "2026-12-15";
  assert.equal(isEligible({}, { ...good, deadlineISO: "2026-12-01" }, today).reason, "deadline passed");
  assert.equal(isEligible({ postedISO: "2026-09-01" }, good, today).reason, "posting too old");
  assert.equal(isEligible({ postedISO: "2026-09-01" }, { ...good, isRolling: true }, today).ok, true);
  assert.equal(isEligible({}, { ...good, kenyaEligible: "no" }, today).ok, false);
  assert.equal(isEligible({}, { ...good, redFlags: ["pay-to-apply"] }, today).ok, false);
  assert.equal(isEligible({}, { ...good, experienceRequired: "required" }, today).ok, false);
});
