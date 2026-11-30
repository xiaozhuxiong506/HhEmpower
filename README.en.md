<div align="center">
  <img src="assets/logo.png" alt="TSB ERP" width="96" />
  <h1>TSB ERP</h1>
  <p>Engineering governance and multi-agent orchestration plugin for TSB ERP</p>
  <p>Requirement Split · Fact Verification · Minimal Change · Independent Audit</p>
  <p><a href="README.md">简体中文</a> · <strong>English</strong></p>
  <p><code>t-erp-page</code> · <code>v2.8.0</code> · <code>Cursor Plugin</code> · <code>MIT</code></p>
</div>

## Core Principles

- **Analyze First** — Isolate frontend scope via `t-requirement` before editing source files.
- **Facts Only** — Anchor fields and rules to API contracts and source code, never assumptions.
- **Minimal Scope** — Bound changes strictly to the confirmed loop without speculative abstractions.
- **Single-Writer Lock** — Allow only one writer per file across dependency-ordered waves.
- **Independent Audit** — Gate every delivery on spec compliance, code review, and targeted checks.
- **Strict Boundaries** — Respect user permissions and never perform unrequested commits or approvals.

## Capabilities

| Component | Count | Role |
| --- | ---: | --- |
| Skills | 21 | Requirement analysis, page workflows, oplog verification, Zentao, and daily reports |
| Subagents | 22 | Legacy 22-role serial pipeline and New Trade 4-wave parallel audit chain |
| Rules | 2 | Global page development guardrails and DingTalk chat privacy boundaries |
| Commands | 6 | Slash shortcuts for dev launch, scaffolding, review, Zentao, DingTalk, and daily reports |
| Built-in MCP | 1 | Bundled read-only MCP for Torna API docs, Zentao tasks, and DingTalk chat history |

> Standalone DingTalk skills live in [dingtalk/](dingtalk/README.md) and are excluded from default ERP loading.

## Auto System Routing

Every task inspects `package.json.name` at the repository root via [profiles.md](skills/t-page/profiles.md) to isolate system rules:

| Package Name | System | Source of Truth | Oplog Role | Progress & Orchestration |
| --- | --- | --- | --- | --- |
| `tsb-new-trade-erp-pc` | **New Trade** | Project `docs/` · [Charter](skills/t-page/new-trade.md) | `roleId=17` · `opHeaders.ts` | [Live Progress](skills/t-page/progress.md) · [4-Wave Parallel](skills/t-page-max/new-trade-orchestration.md) |
| `tsb-erp` | Legacy Trade | `src/views/ts*` · `tsMaterialOrdering` | `roleId=16` · Page Dictionary | Page Overview · [22-Role Serial](skills/t-page-max/orchestration.md) |
| `tsb-hall-user` | Showroom | `src/views/th*` · `thCustomerInfo` | `roleId=14` · `PAGE/AUTH` Map | Page Overview · [22-Role Serial](skills/t-page-max/orchestration.md) |

## Command Reference

| Command | Mode | Purpose |
| --- | --- | --- |
| `/t-page` | On-Demand | Daily feature development, targeted bug fixes, and scoped checks |
| `/t-page-max` | Full Audit | Complex modules, cross-page changes, and strict multi-agent verification |
| `/t-start` | Inherited | Launch standard page workflow through `t-page` governance |
| `/t-new-module` | Inherited | Scaffold a complete business module with aligned registry entries |
| `/t-review` | Read-Only | Audit code changes against standards without editing files |
| `/t-zentao-collect` | Single-Pass | Collect Zentao tasks and generate normalized developer reports |
| `/t-dingtalk-read` | Read-Only | Query authorized DingTalk conversations and history |
| `/t-daily` | Read-Only | Summarize same-day Git commits into a concise daily work report |

## Orchestration & Quality Gates

### New Trade 4-Wave Parallel Orchestration

| Wave | Phase | Strategy | Deliverable |
| --- | --- | --- | --- |
| `Wave 0` | Context & Scope | Coordinator loads project `docs/` once without duplicate reads | Shared Context Packet and clarified scope |
| `Wave 1` | Parallel Recon | Dispatch `t-scout` · `t-survey` · `t-impact` concurrently | Reusable utilities, import order, and impact list |
| `Wave 2` | Layered Edits | File-locked waves `api / type → col / view / dialog` | Minimal cohesive changes (≤4 files per module) |
| `Wave 3` | Triple Audit | Parallel `t-spec` · `t-code` · `t-build` with single rework round | Spec sign-off, code review, and targeted check proof |

### Five Delivery Gates

| Stage | Entry | Exit Criteria |
| --- | --- | --- |
| Analysis | `t-requirement` | Split frontend/backend scope and deliver 10-section analysis report |
| Clarification | `t-clarify` | Resolve ambiguities, shared impacts, and permissions via explicit options |
| Planning | `t-page` · `t-workflow` | Lock file scope, reusable capabilities, and complexity budget |
| Implementation | `t-list` · `t-detail` · `t-dialog` · `t-auth` | Forbid unapproved fallbacks, legacy refactors, and batch edit scripts |
| Verification | `t-spec` · `t-code` · `t-build` | Zero Critical or Warning issues; pass `tsc` and targeted `eslint` |

## Skills & Subagents Directory

### 21 Domain Skills

| Group | Skill | Core Responsibility |
| --- | --- | --- |
| Entry & Workflow | [t-requirement](skills/t-requirement/SKILL.md) | Read-only requirement split and 10-section frontend analysis |
| Entry & Workflow | [t-page](skills/t-page/SKILL.md) | Unified router, 3-system routing, scope locks, and delivery |
| Entry & Workflow | [t-page-max](skills/t-page-max/SKILL.md) | High-standard full orchestration and independent audit gate |
| Entry & Workflow | [t-clarify](skills/t-clarify/SKILL.md) | Hard clarification gate with mutually exclusive choices |
| Entry & Workflow | [t-workflow](skills/t-workflow/SKILL.md) | Implementation blueprints, complexity budget, and clean rollback |
| Entry & Workflow | [t-zentao](skills/t-zentao/SKILL.md) | Unified Zentao collection, full history check, scheduling, and resolution |
| Entry & Workflow | [t-dingtalk](skills/t-dingtalk/SKILL.md) | Read-only OAuth chat lookup with strict no-disk-write rules |
| Entry & Workflow | [t-daily](skills/t-daily/SKILL.md) | Aggregate daily Git commits into formal daily reports |
| Page & Structure | [t-module](skills/t-module/SKILL.md) | New module boundaries, detail layout choice, and structural audit |
| Page & Structure | [t-list](skills/t-list/SKILL.md) | Master list views, search bars, grids, and write-action loops |
| Page & Structure | [t-detail](skills/t-detail/SKILL.md) | Detail isolation, line items, and master read-only boundaries |
| Page & Structure | [t-dialog](skills/t-dialog/SKILL.md) | Dialog/drawer targeting, caller audits, and read-only guards |
| Page & Structure | [t-registry](skills/t-registry/SKILL.md) | Route registration, menu entries, and multi-tab discovery |
| Standards & Quality | [t-standards](skills/t-standards/SKILL.md) | Coding standards, minimal implementation, anti-bloat, and concise comments |
| Standards & Quality | [t-auth](skills/t-auth/SKILL.md) | Button/data permission guards and verified authority code sources |
| Standards & Quality | [t-field](skills/t-field/SKILL.md) | Zero-deviation alignment across API fields, ranges, precision, and columns |
| Standards & Quality | [t-tab](skills/t-tab/SKILL.md) | Separate tab visibility from editability with read-only action hiding |
| Standards & Quality | [t-oplog](skills/t-oplog/SKILL.md) | Dictionary lookup, `OP_HEADERS` wiring, and verified `pageId` backfill |
| Standards & Quality | [t-oplog-verify](skills/t-oplog-verify/SKILL.md) | Five-phase `roleId=17` New Trade operation-log E2E verification |
| Standards & Quality | [t-api-docs](skills/t-api-docs/SKILL.md) | Torna-first lookup, explicit Swagger fallback, and candidate confirmation |
| Standards & Quality | [t-defense](skills/t-defense/SKILL.md) | Boundary normalization model, no silent catch, no unapproved fallbacks |

### 22 Specialized Subagents

| Domain | Count | Focus |
| --- | ---: | --- |
| Recon & Evidence | 4 | Module scoping, code baseline survey, impact analysis, read-only DingTalk lookup |
| Page Implementation | 9 | Scaffolding, APIs, types, columns, views, dialogs, styles, shared utilities, batch modules |
| Contract & Registry | 5 | Routes, permissions, registry entries, operation logs, and i18n keys |
| Independent Audit | 4 | Copy audit, spec compliance, code quality review, and targeted build checks |

<details>
<summary>Expand full list of 22 subagents</summary>

| Subagent | Domain | Responsibility |
| --- | --- | --- |
| [t-scout](agents/t-scout.md) | Recon & Evidence | Identify target system, module ownership, reference pages, and scope |
| [t-survey](agents/t-survey.md) | Recon & Evidence | Gather import orders, table hooks, and reusable project helpers |
| [t-impact](agents/t-impact.md) | Recon & Evidence | Audit callers and cross-module impact before editing shared assets |
| [t-dingtalk](agents/t-dingtalk.md) | Recon & Evidence | Perform read-only DingTalk context queries without touching repo files |
| [t-scaffold](agents/t-scaffold.md) | Page Implementation | Create module directory layout and baseline files from reference pages |
| [t-api](agents/t-api.md) | Page Implementation | Verify API contracts and author endpoint wrappers with log headers |
| [t-type](agents/t-type.md) | Page Implementation | Define strict TypeScript request and response types from verified schemas |
| [t-col](agents/t-col.md) | Page Implementation | Declare table columns, filters, and formatters without factory abstractions |
| [t-view](agents/t-view.md) | Page Implementation | Implement list/detail views, state transitions, and hook wiring |
| [t-dialog](agents/t-dialog.md) | Page Implementation | Build drawer/dialog forms, field validation, and read-only guards |
| [t-style](agents/t-style.md) | Page Implementation | Align layout spacing, grid heights, class names, and scoped styles |
| [t-shared](agents/t-shared.md) | Page Implementation | Edit shared components, hooks, or helpers after caller confirmation |
| [t-mod](agents/t-mod.md) | Page Implementation | Execute isolated per-menu changes during batch multi-module tasks |
| [t-route](agents/t-route.md) | Contract & Registry | Configure route definitions, auth metadata, and menu path mappings |
| [t-auth](agents/t-auth.md) | Contract & Registry | Declare `AUTH_CODES` and bind view/action permission controls |
| [t-registry](agents/t-registry.md) | Contract & Registry | Synchronize route registries, dynamic menu mocks, and tab configs |
| [t-oplog](agents/t-oplog.md) | Contract & Registry | Wire `OP_HEADERS` request headers and verified `pageId` entries |
| [t-i18n](agents/t-i18n.md) | Contract & Registry | Add bilingual i18n keys following namespace ordering rules |
| [t-i18n-check](agents/t-i18n-check.md) | Independent Audit | Verify translation completeness, namespace placement, and zero hardcoding |
| [t-spec](agents/t-spec.md) | Independent Audit | Audit scope fidelity, minimal implementation, and business loop integrity |
| [t-code](agents/t-code.md) | Independent Audit | Audit code quality, type alignment, concise comments, and fallback bans |
| [t-build](agents/t-build.md) | Independent Audit | Run typecheck and targeted file linting without full desktop packaging |

</details>

## Built-in Read-Only MCP

The bundled `t-browser-mcp` server installs automatically with the plugin without extra setup scripts (see [mcp/README.md](mcp/README.md)):

| Capability | Source | Safety & Boundaries |
| --- | --- | --- |
| API Docs | Torna (default) · Swagger (explicit only) | Read-only schema lookup; multi-candidate endpoints require user selection |
| Zentao | Enterprise Zentao (persistent browser session) | Single-pass collection with full history read; scheduling/resolution gated on confirmation |
| DingTalk | DingTalk Open Platform OAuth + DWS | Scoped to authorized sessions with zero disk persistence; write APIs blocked |

## Quick Start & Distribution

### Local Installation

```powershell
cd D:\company\HhEmpower
.\scripts\install-local.ps1
```

1. Restart Cursor and verify `t-erp-page` is enabled under **Settings → Customize → Plugins** (uses symlinks for live reload; add `-Copy` if restricted).
2. Run `/t-page <task>` inside an ERP repo for daily development, or `/t-page-max <task>` for full multi-agent audits.
3. Uninstall anytime with `.\scripts\install-local.ps1 -Uninstall`.

### Team Distribution

| Scenario | Approach | Script |
| --- | --- | --- |
| Local Dev | Symlinked plugin with instant reload | `.\scripts\install-local.ps1` |
| Team Marketplace | Export clean distribution repository | `.\scripts\export-github-repo.ps1` |
| ERP Repo Sync | Sync with an ERP repo `.cursor/` directory | `.\scripts\sync-skills.ps1` |

> See [PUBLISH.md](PUBLISH.md) for release instructions. This repository contains governance assets and read-only tooling only.

## Repository Layout

```text
HhEmpower/
├── .cursor-plugin/          Plugin manifest & marketplace metadata
├── agents/                  22 specialized subagent definitions
├── commands/                6 slash command shortcuts
├── dingtalk/                16 standalone read-only DingTalk skills
├── mcp/                     Bundled MCP source, dist, and policy tests
├── rules/                   Global guardrails and DingTalk privacy rules
├── scripts/                 Local install, sync, and export scripts
├── skills/                  21 domain skills (see skills/README.md)
├── tests/                   Orchestration regression test scenarios
├── assets/logo.png          Plugin icon
├── CHANGELOG.md             Release history
├── PUBLISH.md               Distribution guide
└── README.md                Chinese documentation
```

---

<div align="center">
  <p>
    <a href="skills/README.md">Skills Index</a> ·
    <a href="skills/t-page/profiles.md">System Profiles</a> ·
    <a href="skills/t-page/anchors.md">Global Guardrails</a> ·
    <a href="skills/t-page/output-format.md">Output Format</a> ·
    <a href="dingtalk/README.md">DingTalk Skills</a> ·
    <a href="PUBLISH.md">Publish Guide</a> ·
    <a href="CHANGELOG.md">Changelog</a>
  </p>
  <p>v2.8.0 · <a href="LICENSE">MIT License</a></p>
</div>
