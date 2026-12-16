// Fails when a vitest JSON report holds no test or any skipped one: an integration suite that cannot
// reach its database skips itself, which would otherwise pass unnoticed.
import { readFileSync } from "node:fs";

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/assert-no-skipped-tests.mjs <vitest-json-report>");
  process.exit(2);
}

const report = JSON.parse(readFileSync(file, "utf8"));
const skipped = [];
for (const suite of report.testResults ?? []) {
  for (const test of suite.assertionResults ?? []) {
    if (test.status !== "passed" && test.status !== "failed") {
      skipped.push(`${test.status}: ${suite.name} > ${test.fullName}`);
    }
  }
}

console.log(
  `${report.numTotalTests} tests: ${report.numPassedTests} passed, ${report.numFailedTests} failed, ${skipped.length} not run`,
);
if (report.numTotalTests === 0) {
  console.error("No test ran.");
  process.exit(1);
}
if (skipped.length > 0) {
  console.error(skipped.join("\n"));
  process.exit(1);
}
