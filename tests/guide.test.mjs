import assert from "node:assert/strict";
import test from "node:test";
import { answer, compare } from "../src/lib/guide.ts";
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
