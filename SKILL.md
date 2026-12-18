---
name: sql-composite-partial-gin-indexes
description: >-
  Use when: Queries filter on multiple columns, sort by a timestamp, or hit a small active subset of a large table. Selects and orders optimal PostgreSQL and SQL index structures including composite B-trees, partial indexes, INCLUDE covering columns, and GIN/GiST indexes. Produces: DDL script using CREATE INDEX CONCURRENTLY with ESR-ordered columns. | Kích hoạt khi cần: Thiết kế Chỉ mục B-Tree Phức hợp, Partial, Covering và GIN - Lựa chọn và sắp xếp cấu trúc chỉ mục PostgreSQL và SQL tối ưu gồm composite B-tree, partial index, cột INCLUDE covering và chỉ mục GIN/GiST..
---

# Designing B-Tree Composite, Partial, Covering, and GIN Indexes (Thiết kế Chỉ mục B-Tree Phức hợp, Partial, Covering và GIN)

> **Language Rule / Quy tắc ngôn ngữ:** Respond in the user's language (English or Vietnamese) or bilingually when requested.
> **Category / Danh mục:** Database & SQL Engineering | **Repository:** `vbc-official/sql-composite-partial-gin-indexes`
> **VI Summary:** Lựa chọn và sắp xếp cấu trúc chỉ mục PostgreSQL và SQL tối ưu gồm composite B-tree, partial index, cột INCLUDE covering và chỉ mục GIN/GiST.

## 1. When to Use / Khi nào kích hoạt
- Queries filter on multiple columns, sort by a timestamp, or hit a small active subset of a large table.
- Indexing JSONB documents, text arrays, or full-text tsvector columns.
- Reducing heap fetches via Index-Only Scans or eliminating redundant overlapping indexes.

## 2. Core Principles & Standards / Nguyên tắc & Tiêu chuẩn
- Order composite B-tree columns using Equality first, Sort/Range second, and Inequality last (ESR rule).
- Use partial indexes (WHERE status = 'pending') to shrink index size by 80-99% when queries consistently target a narrow subset.
- Prefer CREATE INDEX CONCURRENTLY in production to avoid blocking writes during index builds.

## 3. Required Inputs / Dữ liệu đầu vào
| Input Field | Requirement & Format |
| :--- | :--- |
| **Query Predicates & Sorts** | Exact WHERE, JOIN, and ORDER BY clauses with operator types (=, IN, >, @>, @@). |
| **Column Selectivity** | Distinct value counts and distribution skew from pg_stats. |
| **Table Write Profile** | Inserts/updates per second and whether indexed columns are frequently updated (HOT impact). |
| **Existing Indexes** | Current pg_stat_user_indexes usage stats (idx_scan, idx_tup_read). |

## 4. Step-by-Step Workflow / Quy trình thực hiện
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

## 5. Rules, Formulas & Guardrails / Quy tắc kiểm soát
- ESR Rule: Composite index column order = [Equality columns] -> [Sort columns] -> [Range columns].
- Write Amplification Guard: Every additional index adds B-tree/GIN maintenance cost on INSERT/UPDATE and can disable Heap-Only Tuple (HOT) updates.
- GIN Maintenance: Set fastupdate = on for write-heavy workloads or off if predictable p99 read/write latency is required.

## 6. Common Pitfalls & Verification Checklist / Lỗi thường gặp & Checklist nghiệm thu
### Common Pitfalls to Avoid
- [!] Putting a range column (created_at > X) before an equality column (tenant_id = Y), preventing the index from narrowing by tenant_id.
- [!] Creating an index on a low-cardinality boolean column without a partial WHERE clause, resulting in an index the planner ignores.
- [!] Leaving INVALID indexes behind after a cancelled CREATE INDEX CONCURRENTLY, which still incur write overhead without serving reads.

### Verification Checklist
- [ ] DDL script using CREATE INDEX CONCURRENTLY with ESR-ordered columns.
- [ ] Index redundancy and unused-index cleanup list with pg_stat_user_indexes evidence.
- [ ] EXPLAIN (ANALYZE, BUFFERS) proof showing Index Scan or Index-Only Scan adoption.
- [ ] Storage and write-throughput impact note.
