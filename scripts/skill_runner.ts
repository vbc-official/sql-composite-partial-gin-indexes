import fs from "node:fs";
import path from "node:path";

export interface SkillInputSpec {
  field: string;
  detail: string;
}

export interface WorkflowStepSpec {
  stepTitle: string;
  actions: string[];
}

export interface SkillSpecification {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  language: string;
  inputsRequired: SkillInputSpec[];
  workflowSteps: WorkflowStepSpec[];
  rules: string[];
  pitfalls: string[];
  checklist: string[];
}

export interface ValidationSummary {
  slug: string;
  ready: boolean;
  readinessPercent: number;
  presentFields: string[];
  missingFields: string[];
}

export const SKILL_SPEC: SkillSpecification = {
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

export function createInputTemplate(): Record<string, string> {
  const template: Record<string, string> = {};
  for (const item of SKILL_SPEC.inputsRequired) {
    template[item.field] = "";
  }
  return template;
}

export function validateSkillInput(payload: Record<string, unknown>): ValidationSummary {
  const presentFields: string[] = [];
  const missingFields: string[] = [];
  for (const item of SKILL_SPEC.inputsRequired) {
    const raw = payload[item.field];
    const hasValue = raw !== undefined && raw !== null && String(raw).trim().length > 0;
    if (hasValue) presentFields.push(item.field);
    else missingFields.push(item.field);
  }
  const total = SKILL_SPEC.inputsRequired.length;
  const readinessPercent = total > 0 ? Math.round((presentFields.length / total) * 1000) / 10 : 100;
  return { slug: SKILL_SPEC.slug, ready: missingFields.length === 0, readinessPercent, presentFields, missingFields };
}

function runCli(): void {
  const args = process.argv.slice(2);
  if (args.includes("--checklist")) {
    console.log(SKILL_SPEC.checklist.map((item, idx) => `${idx + 1}. [ ] ${item}`).join("\n"));
    return;
  }
  const tplIdx = args.indexOf("--template");
  if (tplIdx !== -1 && args[tplIdx + 1]) {
    const outPath = path.resolve(args[tplIdx + 1]);
    fs.writeFileSync(outPath, JSON.stringify(createInputTemplate(), null, 2) + "\n", "utf8");
    console.log("Wrote template:", outPath);
    return;
  }
  const valIdx = args.indexOf("--validate");
  if (valIdx !== -1 && args[valIdx + 1]) {
    const parsed = JSON.parse(fs.readFileSync(path.resolve(args[valIdx + 1]), "utf8")) as Record<string, unknown>;
    const result = validateSkillInput(parsed);
    console.log(JSON.stringify(result, null, 2));
    if (!result.ready) process.exitCode = 2;
    return;
  }
  console.log(JSON.stringify({
    id: SKILL_SPEC.id,
    slug: SKILL_SPEC.slug,
    title: SKILL_SPEC.title,
    category: SKILL_SPEC.category,
    inputs: SKILL_SPEC.inputsRequired.map((x) => x.field),
  }, null, 2));
}

if (process.argv[1] && process.argv[1].endsWith("skill_runner.ts")) {
  runCli();
}
