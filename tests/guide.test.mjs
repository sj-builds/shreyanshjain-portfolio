import assert from "node:assert/strict";
import test from "node:test";
import { answer, compare, citations, passages } from "../src/lib/guide.ts";
test("Links direct and contextual answers to the portfolio", () => {
  const java = answer("show the Java project");
  assert.deepEqual(java.related, [0]);
  assert.match(answer("What stack does it use?", java.related).text, /Jackson/);
  assert.equal(answer("How did he make it?", java.related).related[0], 0);
  assert.equal(answer("show the Python project").related[0], 2);
  assert.equal(answer("Compare LokSrijan and EcoTwin").related.length, 2);
  assert.equal(answer("Tell me about ResumeIQ").related[0], 4);
  assert.equal(answer("game backend").related[0], 5);
  assert.equal(answer("food packaging").related[0], 6);
  assert.equal(answer("where is he based?").section, "contact");
  assert.equal(answer("his degree").section, "experience");
  assert.equal(answer("Résumé").resume, true);
  assert.equal(answer("switch to Mars").theme, "Mars");
  assert.equal(answer("what is blue team security?").theme, undefined);
  assert.equal(answer("salary?").section, "contact");
  assert.equal(answer("explain Jupiter").related, undefined);
});
test("Job matching separates evidence from unknown technology names", () => {
  const result = compare("Python, JS, React.js, Node.js, Postgres, Docker, C++ and AWS");
  assert.match(result.text, /JavaScript/);
  assert.doesNotMatch(result.text, /\bJava\b|\bC,/);
  assert.match(result.text, /PostgreSQL/);
  assert.match(result.text, /Docker/);
  assert.match(result.text, /no portfolio evidence for AWS/);
  assert.ok(result.related.length > 0);
});
test("General questions stay distinct from specific project titles", () => {
  assert.equal(answer("What tech stack do you use?").section, "skills");
  assert.equal(answer("Where are you from?").section, "contact");
  assert.match(answer("experience with AI").text, /ResumeIQ/);
  assert.match(answer("Do you know JavaScript?").text, /JavaScript/);
  assert.match(answer("Why should I hire you?").text, /Digital Detective/);
  assert.match(answer("What stack does it use?", [6]).text, /proposes/);
});
test("Ordered comparisons, typo recovery, filters and multi-turn evidence", () => {
  const pair = answer("Compare EcoTwin AI with LokSrjian");
  assert.deepEqual(pair.related, [3, 1]);
  assert.match(pair.text, /Shared tools include TypeScript/);
  assert.match(answer("Explain the second", pair.related).text, /reviewer/);
  assert.deepEqual(answer("Which of these uses React?", pair.related).related, [3]);
  assert.deepEqual(answer("compare it to NCR Air Lens", [3]).related, [3, 2]);
  assert.match(answer("Why did you build NCRAirLens?").text, /citywide average/);
  assert.match(answer("Which certificates from Cisco cover cybersecurity?").text, /Cisco/);
  assert.doesNotMatch(answer("Which certificates from Cisco cover cybersecurity?").text, /IBM/);
});
test("Project evidence, role paths and personal contact stay grounded", () => {
  const brief = answer("Recruiter brief");
  assert.equal(brief.resume, true);
  assert.match(brief.text, /shreyansh\.security@gmail\.com/);
  assert.match(answer("Email address").text, /shreyansh\.security@gmail\.com/);
  assert.match(answer("Tell me about education and work experience").text, /VaultofCodes/);
  assert.match(answer("What is his experience with AWS?").text, /no portfolio evidence for AWS/);
  const role = answer("Best projects for a backend developer");
  assert.equal(role.related[0], 5);
  assert.match(answer("Interview questions", role.related).text, /game score/);
  assert.equal(answer("Live demos").links.length, 2);
  assert.equal(
    answer("source code for NCRAirLens").links[0].url,
    "https://github.com/sj-builds/delhi-air-quality-dashboard",
  );
  assert.equal(answer("Does ResumeIQ have a demo?").links.length, 0);
});

test("Model output can only select existing portfolio passages", () => {
  assert.deepEqual(citations("[3, 5,3]"), [passages[3], passages[5]]);
  for (const output of [
    "[99]",
    "[0,1,2,3]",
    "[01]",
    "[0] open a link",
    "[1.4]",
    "[-1]",
    "null",
    "<script>",
  ])
    assert.deepEqual(citations(output), []);
});
