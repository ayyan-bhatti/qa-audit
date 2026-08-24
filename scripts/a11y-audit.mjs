// Headless accessibility self-audit: fetch each page's server-rendered HTML and
// run axe-core against it in jsdom. Structural rules only (jsdom can't lay out
// pixels, so color-contrast is validated separately). Usage:
//   node scripts/a11y-audit.mjs http://localhost:3100
import axe from "axe-core";
import { JSDOM } from "jsdom";

const base = process.argv[2] || "http://localhost:3100";

async function makeReportId() {
  const res = await fetch(`${base}/api/audit`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url: "https://github.com" }),
  });
  const text = await res.text();
  const m = text.match(/"type":"done","id":"([^"]+)"/);
  return m ? m[1] : null;
}

async function auditPage(path) {
  const res = await fetch(`${base}${path}`);
  const html = await res.text();
  const dom = new JSDOM(html, {
    url: `${base}${path}`,
    runScripts: "outside-only",
    pretendToBeVisual: true,
  });
  const { window } = dom;
  window.eval(axe.source);
  const results = await window.axe.run(window.document, {
    resultTypes: ["violations"],
    rules: { "color-contrast": { enabled: false } },
  });
  dom.window.close();
  return results.violations;
}

const paths = ["/", "/docs", "/admin/login"];
const reportId = await makeReportId();
if (reportId) paths.push(`/report/${reportId}`);

let total = 0;
for (const path of paths) {
  try {
    const violations = await auditPage(path);
    total += violations.length;
    const tag = violations.length === 0 ? "PASS" : `${violations.length} VIOLATION(S)`;
    console.log(`\n${path}  ->  ${tag}`);
    for (const v of violations) {
      console.log(`  [${v.impact}] ${v.id}: ${v.help} (${v.nodes.length} node(s))`);
      for (const n of v.nodes.slice(0, 3)) {
        console.log(`      ${n.target.join(" ")}`);
      }
    }
  } catch (err) {
    console.log(`\n${path}  ->  ERROR ${err.message}`);
  }
}

console.log(`\n=== ${total === 0 ? "No structural axe violations 🎉" : total + " total violation(s)"} ===`);
process.exit(0);
