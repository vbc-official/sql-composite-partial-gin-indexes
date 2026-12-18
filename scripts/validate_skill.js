#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const SKILL_SPEC = {
  "id": "053",
  "slug": "sql-composite-partial-gin-indexes",
  "title": "Designing B-Tree Composite, Partial, Covering, and GIN Indexes",
  "description": "Selects and orders optimal PostgreSQL and SQL index structures including composite B-trees, partial indexes, INCLUDE covering columns, and GIN/GiST indexes.",
  "category": "Database & SQL Engineering",
  "language": "en",
  "nd30Compliant": false,
  "inputsRequired": [
    {
      "field": "Query Predicates & Sorts",
      "detail": "Exact WHERE, JOIN, and ORDER BY clauses with operator types (=, IN, >, @>, @@)."
    },
    {
      "field": "Column Selectivity",
      "detail": "Distinct value counts and distribution skew from pg_stats."
    },
    {
      "field": "Table Write Profile",
      "detail": "Inserts/updates per second and whether indexed columns are frequently updated (HOT impact)."
    },
    {
      "field": "Existing Indexes",
      "detail": "Current pg_stat_user_indexes usage stats (idx_scan, idx_tup_read)."
    }
  ],
  "workflowSteps": [
    {
      "stepTitle": "Apply the Equality-Sort-Range (ESR) Ordering Rule",
      "actions": [
        "Place equality-matched columns (=, IS NULL) at the leading edge of the composite B-tree.",
        "Place ORDER BY columns next (matching ASC/DESC and NULLS FIRST/LAST), followed by range predicates (>, <, BETWEEN)."
      ]
    },
    {
      "stepTitle": "Evaluate Partial and Covering (INCLUDE) Optimizations",
      "actions": [
        "Add a WHERE clause to the index when > 80% of rows are excluded by the constant predicate (e.g., WHERE deleted_at IS NULL).",
        "Move non-filtered SELECT columns into INCLUDE (...) to enable Index-Only Scans without bloating the B-tree search key."
      ]
    },
    {
      "stepTitle": "Select Specialized Index Types (GIN, GiST, BRIN)",
      "actions": [
        "Use GIN (with jsonb_path_ops where only @> containment is needed) for JSONB, arrays, and tsvector full-text search.",
        "Use BRIN on append-only, physically time-ordered multi-terabyte tables where B-tree size exceeds RAM."
      ]
    },
    {
      "stepTitle": "Prune Redundant and Unused Indexes",
      "actions": [
        "Identify left-prefix duplicates (e.g., an index on (a) is redundant if (a, b) already exists).",
        "Audit pg_stat_user_indexes for indexes with idx_scan = 0 over a full business cycle before dropping."
      ]
    },
    {
      "stepTitle": "Deploy Safely with CONCURRENTLY",
      "actions": [
        "Execute CREATE INDEX CONCURRENTLY outside transaction blocks and monitor pg_stat_progress_create_index.",
        "Check pg_index.indisvalid afterward; if a concurrent build failed, DROP INDEX CONCURRENTLY the invalid stub before retrying."
      ]
    }
  ],
  "rules": [
    "ESR Rule: Composite index column order = [Equality columns] -> [Sort columns] -> [Range columns].",
    "Write Amplification Guard: Every additional index adds B-tree/GIN maintenance cost on INSERT/UPDATE and can disable Heap-Only Tuple (HOT) updates.",
    "GIN Maintenance: Set fastupdate = on for write-heavy workloads or off if predictable p99 read/write latency is required."
  ],
  "pitfalls": [
    "Putting a range column (created_at > X) before an equality column (tenant_id = Y), preventing the index from narrowing by tenant_id.",
    "Creating an index on a low-cardinality boolean column without a partial WHERE clause, resulting in an index the planner ignores.",
    "Leaving INVALID indexes behind after a cancelled CREATE INDEX CONCURRENTLY, which still incur write overhead without serving reads."
  ],
  "checklist": [
    "DDL script using CREATE INDEX CONCURRENTLY with ESR-ordered columns.",
    "Index redundancy and unused-index cleanup list with pg_stat_user_indexes evidence.",
    "EXPLAIN (ANALYZE, BUFFERS) proof showing Index Scan or Index-Only Scan adoption.",
    "Storage and write-throughput impact note."
  ]
};

function buildTemplate() {
  const tpl = {};
  for (const item of SKILL_SPEC.inputsRequired) {
    tpl[item.field] = "";
  }
  return tpl;
}

function validateInput(payload) {
  const present = [];
  const missing = [];
  for (const item of SKILL_SPEC.inputsRequired) {
    const val = payload[item.field];
    if (val === undefined || val === null || String(val).trim() === "") missing.push(item.field);
    else present.push(item.field);
  }
  const total = SKILL_SPEC.inputsRequired.length;
  const score = total > 0 ? Math.round((present.length / total) * 1000) / 10 : 100;
  return { slug: SKILL_SPEC.slug, ready: missing.length === 0, readinessPercent: score, presentFields: present, missingFields: missing };
}

function renderFullPlaybook(payload) {
  const val = validateInput(payload || {});
  const out = [
    `# Playbook: [${SKILL_SPEC.id}] ${SKILL_SPEC.title}`,
    `Ready: ${val.ready} (${val.readinessPercent}%)`,
    "",
    "## Steps",
  ];
  SKILL_SPEC.workflowSteps.forEach((s, i) => {
    out.push(`${i + 1}. ${s.stepTitle}`);
    s.actions.forEach((a) => out.push(`   - ${a}`));
  });
  out.push("", "## Rules");
  SKILL_SPEC.rules.forEach((r) => out.push(`- ${r}`));
  return out.join("\n");
}

function main() {
  const args = process.argv.slice(2);
  const tplIdx = args.indexOf("--template");
  if (tplIdx !== -1 && args[tplIdx + 1]) {
    const target = path.resolve(args[tplIdx + 1]);
    fs.writeFileSync(target, JSON.stringify(buildTemplate(), null, 2) + "\n", "utf8");
    console.log("Created template:", target);
    return;
  }
  const valIdx = args.indexOf("--validate");
  if (valIdx !== -1 && args[valIdx + 1]) {
    const result = validateInput(JSON.parse(fs.readFileSync(path.resolve(args[valIdx + 1]), "utf8")));
    console.log(JSON.stringify(result, null, 2));
    if (!result.ready) process.exitCode = 2;
    return;
  }
  if (args.includes("--checklist")) {
    SKILL_SPEC.checklist.forEach((item, i) => console.log(`${i + 1}. [ ] ${item}`));
    return;
  }
  console.log(JSON.stringify({
    id: SKILL_SPEC.id,
    slug: SKILL_SPEC.slug,
    title: SKILL_SPEC.title,
    category: SKILL_SPEC.category,
    requiredFields: SKILL_SPEC.inputsRequired.map((x) => x.field),
  }, null, 2));
}

if (require.main === module) {
  main();
}

module.exports = { SKILL_SPEC, buildTemplate, validateInput };
