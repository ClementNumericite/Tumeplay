import type { ExtractionReport, ReportEntry } from "./extract";

function entryLine(entry: ReportEntry): string {
  return `  - ${entry.entity} ${entry.legacyId}: ${entry.message}`;
}

export function formatExtractionReport(report: ExtractionReport): string {
  const { counts } = report;
  const lines = [
    `Zone: ${report.zone}`,
    `Extracted: ${counts.themes} themes, ${counts.contenus} contenus, ${counts.questions} questions, ${counts.produits} produits, ${counts.boxes} boxes, ${counts.media} media files`,
    `Skipped rows: ${report.skipped.length}`,
    ...report.skipped.map(entryLine),
    `Warnings: ${report.warnings.length}`,
    ...report.warnings.map(entryLine),
  ];
  const emails = report.privacy.filter((finding) => finding.kind === "email");
  const phones = report.privacy.filter((finding) => finding.kind === "phone");
  lines.push(
    `Privacy lint: ${emails.length} e-mail address(es), ${phones.length} phone-like number(s) (review them; public helplines are legitimate)`,
    ...report.privacy.map(
      (finding) => `  - ${finding.kind} ${finding.value} in ${finding.location}`,
    ),
  );
  return lines.join("\n");
}
