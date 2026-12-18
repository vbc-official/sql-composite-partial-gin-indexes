# Designing B-Tree Composite, Partial, Covering, and GIN Indexes (Thiết kế Chỉ mục B-Tree Phức hợp, Partial, Covering và GIN)

> **Category / Danh mục:** Database & SQL Engineering | **Repository:** `vbc-official/sql-composite-partial-gin-indexes` | **License:** MIT

- **EN:** Selects and orders optimal PostgreSQL and SQL index structures including composite B-trees, partial indexes, INCLUDE covering columns, and GIN/GiST indexes.
- **VI:** **Thiết kế Chỉ mục B-Tree Phức hợp, Partial, Covering và GIN** - Lựa chọn và sắp xếp cấu trúc chỉ mục PostgreSQL và SQL tối ưu gồm composite B-tree, partial index, cột INCLUDE covering và chỉ mục GIN/GiST.

---

## 1. Overview & Core Capabilities / Tổng quan & Chức năng

This bilingual SEO skill equips AI agents and practitioners with a complete, repeatable execution workflow for **Designing B-Tree Composite, Partial, Covering, and GIN Indexes** (**Thiết kế Chỉ mục B-Tree Phức hợp, Partial, Covering và GIN**):
1. **Input Schema Enforcement / Kiểm tra đầu vào:** Validates 4 required input fields before execution begins.
2. **Structured 5-Step Workflow / Quy trình 5 bước chuẩn:** Guides execution from discovery and standards checks through final deliverable generation.
3. **Guardrails & Quality Gate / Kiểm soát chất lượng:** Enforces domain rules, highlights common failure modes, and provides a 4-item verification checklist.

## 2. When to Use & Sample Prompts / Khi nào sử dụng & Câu lệnh mẫu

- Queries filter on multiple columns, sort by a timestamp, or hit a small active subset of a large table.
- Indexing JSONB documents, text arrays, or full-text tsvector columns.
- Reducing heap fetches via Index-Only Scans or eliminating redundant overlapping indexes.

**Sample Prompts (EN / VI):**
- *"Use `sql-composite-partial-gin-indexes` to execute Designing B-Tree Composite, Partial, Covering, and GIN Indexes for my current project."*
- *"Áp dụng skill `sql-composite-partial-gin-indexes` (Thiết kế Chỉ mục B-Tree Phức hợp, Partial, Covering và GIN) cho dự án hiện tại và xuất checklist nghiệm thu."*
- *"Generate the required input template and verification checklist for Designing B-Tree Composite, Partial, Covering, and GIN Indexes."*

## 3. Core Principles & Standards / Nguyên tắc & Tiêu chuẩn

- Order composite B-tree columns using Equality first, Sort/Range second, and Inequality last (ESR rule).
- Use partial indexes (WHERE status = 'pending') to shrink index size by 80-99% when queries consistently target a narrow subset.
- Prefer CREATE INDEX CONCURRENTLY in production to avoid blocking writes during index builds.

## 4. Required Inputs / Dữ liệu đầu vào

| Input Field | Requirement & Format |
| :--- | :--- |
| **Query Predicates & Sorts** | Exact WHERE, JOIN, and ORDER BY clauses with operator types (=, IN, >, @>, @@). |
| **Column Selectivity** | Distinct value counts and distribution skew from pg_stats. |
| **Table Write Profile** | Inserts/updates per second and whether indexed columns are frequently updated (HOT impact). |
| **Existing Indexes** | Current pg_stat_user_indexes usage stats (idx_scan, idx_tup_read). |

**Sample JSON Payload (`input.json`):**
```json
{
  "Query Predicates & Sorts": "<Exact WHERE, JOIN, and ORDER BY clauses with ope>",
  "Column Selectivity": "<Distinct value counts and distribution skew from>",
  "Table Write Profile": "<Inserts/updates per second and whether indexed c>",
  "Existing Indexes": "<Current pg_stat_user_indexes usage stats (idx_sc>"
}
```

## 5. Step-by-Step Workflow / Quy trình thực hiện từng bước

### Step 1: Apply the Equality-Sort-Range (ESR) Ordering Rule
  - Place equality-matched columns (=, IS NULL) at the leading edge of the composite B-tree.
  - Place ORDER BY columns next (matching ASC/DESC and NULLS FIRST/LAST), followed by range predicates (>, <, BETWEEN).

### Step 2: Evaluate Partial and Covering (INCLUDE) Optimizations
  - Add a WHERE clause to the index when > 80% of rows are excluded by the constant predicate (e.g., WHERE deleted_at IS NULL).
  - Move non-filtered SELECT columns into INCLUDE (...) to enable Index-Only Scans without bloating the B-tree search key.

### Step 3: Select Specialized Index Types (GIN, GiST, BRIN)
  - Use GIN (with jsonb_path_ops where only @> containment is needed) for JSONB, arrays, and tsvector full-text search.
  - Use BRIN on append-only, physically time-ordered multi-terabyte tables where B-tree size exceeds RAM.

### Step 4: Prune Redundant and Unused Indexes
  - Identify left-prefix duplicates (e.g., an index on (a) is redundant if (a, b) already exists).
  - Audit pg_stat_user_indexes for indexes with idx_scan = 0 over a full business cycle before dropping.

### Step 5: Deploy Safely with CONCURRENTLY
  - Execute CREATE INDEX CONCURRENTLY outside transaction blocks and monitor pg_stat_progress_create_index.
  - Check pg_index.indisvalid afterward; if a concurrent build failed, DROP INDEX CONCURRENTLY the invalid stub before retrying.

## 6. Rules, Formulas & Guardrails / Quy tắc & Định mức kiểm soát

- ESR Rule: Composite index column order = [Equality columns] -> [Sort columns] -> [Range columns].
- Write Amplification Guard: Every additional index adds B-tree/GIN maintenance cost on INSERT/UPDATE and can disable Heap-Only Tuple (HOT) updates.
- GIN Maintenance: Set fastupdate = on for write-heavy workloads or off if predictable p99 read/write latency is required.

## 7. Common Pitfalls & Verification Checklist / Lỗi thường gặp & Checklist nghiệm thu

### Common Pitfalls to Avoid
- [!] Putting a range column (created_at > X) before an equality column (tenant_id = Y), preventing the index from narrowing by tenant_id.
- [!] Creating an index on a low-cardinality boolean column without a partial WHERE clause, resulting in an index the planner ignores.
- [!] Leaving INVALID indexes behind after a cancelled CREATE INDEX CONCURRENTLY, which still incur write overhead without serving reads.

### Verification Checklist
- [ ] DDL script using CREATE INDEX CONCURRENTLY with ESR-ordered columns.
- [ ] Index redundancy and unused-index cleanup list with pg_stat_user_indexes evidence.
- [ ] EXPLAIN (ANALYZE, BUFFERS) proof showing Index Scan or Index-Only Scan adoption.
- [ ] Storage and write-throughput impact note.

## 8. Installation & Repository Layout / Hướng dẫn Cài đặt & Cấu trúc Kho

### Quick Install / Cài đặt nhanh
```bash
git clone https://github.com/vbc-official/sql-composite-partial-gin-indexes.git
```

- **Antigravity Plugin:** Copy this repository into `%USERPROFILE%\.gemini\config\plugins\sql-composite-partial-gin-indexes` (Windows) or `~/.gemini/config/plugins/sql-composite-partial-gin-indexes` (macOS/Linux).
- **Standalone Skill (Antigravity / Claude Code / Codex / Cursor / Gemini CLI):** Copy `skills/sql-composite-partial-gin-indexes/` into `.agents/skills/sql-composite-partial-gin-indexes` or `.claude/skills/sql-composite-partial-gin-indexes`.

### Repository Layout / Cấu trúc tệp
```text
sql-composite-partial-gin-indexes/
├── SKILL.md                              # Bilingual EN/VI agent instruction specification
├── skills/sql-composite-partial-gin-indexes/SKILL.md         # Plugin-compatible skill path
├── plugin.json                           # Antigravity plugin manifest
├── README.md                             # Bilingual EN/VI user & SEO guide
└── assets/icon.svg
```

## License / Giấy phép

MIT License - Copyright (c) 2026 Vietnam Enterprise Community Development Co., Ltd. (VBC).
