#!/usr/bin/env python3
"""Python runner and input validator for sql-composite-partial-gin-indexes."""

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Dict, List

SKILL_SPEC: Dict[str, Any] = json.loads(r"""{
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
}""")


def build_template() -> Dict[str, str]:
    """Create starter JSON keyed by every required field."""
    return {item["field"]: "" for item in SKILL_SPEC["inputsRequired"]}


def validate_payload(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Validate input JSON against required fields."""
    missing: List[str] = []
    present: List[str] = []
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        val = payload.get(field)
        if val is None or (isinstance(val, str) and not val.strip()):
            missing.append(field)
        else:
            present.append(field)
    total = len(SKILL_SPEC["inputsRequired"])
    score = round((len(present) / total) * 100, 1) if total else 100.0
    return {
        "skill": SKILL_SPEC["slug"],
        "ready": len(missing) == 0,
        "readinessPercent": score,
        "presentFields": present,
        "missingFields": missing,
    }


def render_runbook(payload: Dict[str, Any]) -> str:
    """Render structured Markdown runbook from supplied inputs."""
    lines = [
        f"# Runbook: [{SKILL_SPEC['id']}] {SKILL_SPEC['title']}",
        f"- Category: {SKILL_SPEC['category']}",
        "",
        "## Provided Inputs",
    ]
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        lines.append(f"- **{field}**: {payload.get(field, '<missing>')}")
    lines.append("")
    lines.append("## Workflow Steps")
    for idx, step in enumerate(SKILL_SPEC["workflowSteps"], start=1):
        lines.append(f"{idx}. **{step['stepTitle']}**")
        for act in step["actions"]:
            lines.append(f"   - {act}")
    lines.append("")
    lines.append("## Checklist")
    for chk in SKILL_SPEC["checklist"]:
        lines.append(f"- [ ] {chk}")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description=f"Runner for {SKILL_SPEC['slug']}")
    parser.add_argument("--info", action="store_true")
    parser.add_argument("--checklist", action="store_true")
    parser.add_argument("--template", metavar="FILE")
    parser.add_argument("--validate", metavar="FILE")
    parser.add_argument("--runbook", metavar="FILE")
    args = parser.parse_args()

    if args.template:
        out_path = Path(args.template)
        out_path.write_text(json.dumps(build_template(), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"Wrote starter input template to {out_path}")
        return 0
    if args.validate:
        data = json.loads(Path(args.validate).read_text(encoding="utf-8"))
        report = validate_payload(data)
        print(json.dumps(report, indent=2, ensure_ascii=False))
        return 0 if report["ready"] else 2
    if args.runbook:
        data = json.loads(Path(args.runbook).read_text(encoding="utf-8"))
        print(render_runbook(data))
        return 0
    if args.checklist:
        for idx, chk in enumerate(SKILL_SPEC["checklist"], start=1):
            print(f"{idx}. [ ] {chk}")
        return 0

    print(json.dumps({
        "id": SKILL_SPEC["id"],
        "slug": SKILL_SPEC["slug"],
        "title": SKILL_SPEC["title"],
        "category": SKILL_SPEC["category"],
        "requiredInputCount": len(SKILL_SPEC["inputsRequired"]),
        "workflowStepCount": len(SKILL_SPEC["workflowSteps"]),
    }, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
