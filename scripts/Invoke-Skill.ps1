<#
.SYNOPSIS
PowerShell runner for standalone skill repository sql-composite-partial-gin-indexes.
#>
[CmdletBinding()]
param(
    [ValidateSet('Info', 'Checklist', 'Template', 'Validate', 'InstallLocal')]
    [string]$Mode = 'Info',
    [string]$Path = '',
    [string]$TargetDir = '.agents/skills/sql-composite-partial-gin-indexes'
)

$ErrorActionPreference = 'Stop'
$SkillId = '053'
$SkillSlug = 'sql-composite-partial-gin-indexes'
$RepoUrl = 'https://github.com/vbc-official/sql-composite-partial-gin-indexes.git'

$RequiredInputs = @(
    @{ Field = 'Query Predicates & Sorts'; Detail = 'Exact WHERE, JOIN, and ORDER BY clauses with operator types (=, IN, >, @>, @@).' },
    @{ Field = 'Column Selectivity'; Detail = 'Distinct value counts and distribution skew from pg_stats.' },
    @{ Field = 'Table Write Profile'; Detail = 'Inserts/updates per second and whether indexed columns are frequently updated (HOT impact).' },
    @{ Field = 'Existing Indexes'; Detail = 'Current pg_stat_user_indexes usage stats (idx_scan, idx_tup_read).' }
)
$Checklist = @(
    'DDL script using CREATE INDEX CONCURRENTLY with ESR-ordered columns.',
    'Index redundancy and unused-index cleanup list with pg_stat_user_indexes evidence.',
    'EXPLAIN (ANALYZE, BUFFERS) proof showing Index Scan or Index-Only Scan adoption.',
    'Storage and write-throughput impact note.'
)

switch ($Mode) {
    'Info' {
        [PSCustomObject]@{
            Id = $SkillId
            Slug = $SkillSlug
            Title = 'Designing B-Tree Composite, Partial, Covering, and GIN Indexes'
            Category = 'Database & SQL Engineering'
            RequiredInputs = $RequiredInputs.Count
            ChecklistItems = $Checklist.Count
            CloneCommand = "git clone $RepoUrl $TargetDir"
        } | Format-List
    }
    'Checklist' {
        for ($i = 0; $i -lt $Checklist.Count; $i++) {
            Write-Output ("{0}. [ ] {1}" -f ($i + 1), $Checklist[$i])
        }
    }
    'Template' {
        $outPath = if ($Path) { $Path } else { "$SkillSlug-input.json" }
        $tpl = [ordered]@{}
        foreach ($item in $RequiredInputs) { $tpl[$item.Field] = '' }
        $tpl | ConvertTo-Json -Depth 4 | Set-Content -Path $outPath -Encoding UTF8
        Write-Output "Created template at $outPath"
    }
    'Validate' {
        if (-not $Path -or -not (Test-Path $Path)) { throw "Provide an existing JSON file via -Path." }
        $payload = Get-Content -Path $Path -Raw -Encoding UTF8 | ConvertFrom-Json
        $missing = @()
        $present = @()
        foreach ($item in $RequiredInputs) {
            $f = $item.Field
            $val = $payload.$f
            if ($null -eq $val -or [string]::IsNullOrWhiteSpace([string]$val)) { $missing += $f } else { $present += $f }
        }
        [PSCustomObject]@{ Skill = $SkillSlug; Ready = ($missing.Count -eq 0); Present = $present; Missing = $missing } | ConvertTo-Json -Depth 4
        if ($missing.Count -gt 0) { exit 2 }
    }
    'InstallLocal' {
        git clone $RepoUrl $TargetDir
    }
}
