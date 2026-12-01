---
name: tiktok-viral-skill
description: >-
  Research any TikTok niche or competitor accounts using zero-API metadata and
  native VTT subtitle extraction, auto-generate data-backed niche playbooks,
  and write or score short-form TikTok scripts across any topic (tech/AI,
  business/finance, F&B, science/education, skincare/health, history, or
  personal branding). Use when asked to analyze TikTok accounts, build a
  content playbook for a new topic, audit/score drafts, or write high-retention
  TikTok scripts on any device.
---

# Universal TikTok Viral Research & Script Skill

## Overview

This skill gives Antigravity a repeatable, data-driven workflow for **any TikTok niche or topic**:
1. **Mode 1: Research Any Niche** — Pull 40–200+ TikTok videos and native `.vtt` transcripts across accounts via [scripts/tiktok_analyzer.mjs](./scripts/tiktok_analyzer.mjs), normalize views against each creator's median, and auto-generate `report.md`, `win_vs_flop_hooks.txt`, and `niche-playbook.md`.
2. **Mode 2: Build & Save Custom Niche Playbooks** — Refine the auto-generated `niche-playbook.md` with niche-specific hooks, pacing bands, and CTAs, and optionally save under `playbooks/<niche-slug>.md`.
3. **Mode 3: Write or Rewrite Scripts for Any Topic** — Apply the researched niche playbook (or fall back to [references/universal-framework.md](./references/universal-framework.md) if no niche audit exists yet) to draft 50–65s scripts with strong hooks, `>=2` mid-story tension pivots, `<=3–4` human-scale numbers, and high-reply closings.
4. **Mode 4: Pre-Publish 100-Point Script Audit** — Score any user draft against the 0–100 universal rubric, diagnose exact flop triggers, and deliver a revised script scoring `>=85/100`.

## Dependencies

- **Node.js 18+** and **`yt-dlp`** on `PATH` (zero API keys required).
- Works identically on macOS, Linux VPS, or headless Antigravity (`agy`) environments.

## Quick Start

Audit any group of TikTok creators in any niche and auto-generate a niche playbook:

```bash
node <skill-dir>/scripts/tiktok_analyzer.mjs full-audit \
  --accounts account1,account2,account3 \
  --limit 40 \
  --niche "Tech & AI" \
  --out-dir .tmp/tiktok_audit
```

Then read `.tmp/tiktok_audit/niche-playbook.md`, `.tmp/tiktok_audit/report.md`, and `.tmp/tiktok_audit/win_vs_flop_hooks.txt` before generating recommendations or scripts.

---

## Mode 1: Research Any Niche

1. **Identify 2–5 target TikTok handles** (the user's own account plus top benchmark accounts in the requested niche).
2. **Run `full-audit`** (never watch videos one-by-one when native `.vtt` subtitles can be pulled in parallel):
   ```bash
   node <skill-dir>/scripts/tiktok_analyzer.mjs full-audit \
     --accounts <comma-separated-handles> \
     --limit 40 \
     --niche "<Niche Label>" \
     --lang-pref auto \
     --concurrency 10 \
     --out-dir .tmp/niche_audit
   ```
   - `--lang-pref auto` automatically prefers `ind` subtitles when the caption/handle is Indonesian and `eng` when English; override with `--lang-pref ind` or `--lang-pref eng` when needed.
3. **Read the generated files**:
   - `niche-playbook.md` — Auto-synthesized rules (best duration bucket, optimal WPM band, strongest hook/CTA lifts, top 5 winning hooks, bottom 5 flop warnings).
   - `report.md` — Account overview, WIN vs. MID vs. FLOP signal table, Duration bucket table, WPM bell curve, and Closing CTA matrix.
   - `win_vs_flop_hooks.txt` — Verbatim 0–5s hooks and last-10s endings across every WIN (Top 25%) and FLOP (Bottom 25%) video.
   - `enriched.json` — Full structured dataset for custom slice queries.

## Mode 2: Build & Save Custom Niche Playbooks

When the user asks to formalize rules for a new niche (e.g., finance, skincare, F&B, coding):
1. Start from `.tmp/niche_audit/niche-playbook.md` plus verbatim evidence from `win_vs_flop_hooks.txt`.
2. Distill:
   - Exact **0–4s Hook formulas** that outperformed the account medians (`>=2x` rel views or top share rate).
   - Exact **topic/opener traps** that consistently dropped into Bottom 25% (`<=0.4x` rel views).
   - Optimal **speech rate (`WPM`)** and **duration window** for that niche.
   - High-reply **CTA pattern** (1-second debate, curiosity loop, or sharp mic-drop).
3. Save the finalized playbook to `<workspace>/playbooks/<niche-slug>.md` (or show the structured Markdown directly if working without a workspace).

## Mode 3: Write or Rewrite Scripts for Any Topic

Read [references/universal-framework.md](./references/universal-framework.md) (and the niche's `niche-playbook.md` if available) before writing any script. Every script MUST follow:
- **0–4s Hook (`<=15` words)**: Open immediately (`<0.2s`) using one of the 5 winning hook archetypes (Visual Deception/Contradiction, Spatial/Object Mystery Pointer + Delayed Reveal, Benchmark/Subtle Irony, Universal Everyday Paradox, or Extreme Stakes/Why). Never open with dictionary/Wikipedia definitions, raw news-date leads, promo brochure copy, or self-focused vlog lines (`"Aku lagi..."`, `"My day..."`).
- **Single Cause-and-Effect Thread + Escalation**: Keep one coherent thread where stakes, contrast, or curiosity escalate every 5–8 seconds. Hold back the core payoff/answer until mid-to-late story when appropriate (`Delayed Reveal`).
- **At least 2 Mid-Story Tension Pivots** between 22%–78% of the video (`"Here's the problem..."`, `"But there's one weird catch..."`, `"Turns out..."`, `"Ironically..."`).
- **Max 3–4 Raw Numbers**: Translate every number into vivid human scale or tangible comparison.
- **Duration & Speech Pace**: Target **52–65 seconds** (`155–190` words for English at **170–190 WPM**, or `145–175` words at **150–175 WPM** for conversational non-English tracks). Never rush past 195 WPM.
- **Closing (`<=12` words)**: End with a 1-second universal A/B debate, a sharp comparison/irony benchmark, or a dry mic-drop. Avoid technical jargon questions or textbook reflection prompts.
- **Punctuation Hygiene**: Zero em dashes or double hyphens in scripts, titles, or captions. Use commas, periods, or colons cleanly.

## Mode 4: Pre-Publish 100-Point Script Audit

When the user submits an existing draft:
1. Score it line by line using the 0–100 rubric in [references/universal-framework.md](./references/universal-framework.md).
2. Identify every flop trigger present (slow setup, first-person opener, too many unscaled stats, `<2` mid-pivots, rushed WPM estimate, weak/technical CTA).
3. Output the breakdown table + a complete rewritten script scoring **`>=85/100`** with estimated duration and WPM.

---

## Utility Script Reference (`scripts/tiktok_analyzer.mjs`)

- `fetch`: `--accounts <list> --limit <n> --out-dir <dir>`
- `subs`: `--meta <metadata.json> --out-dir <dir> [--concurrency 10]`
- `analyze`: `--meta <metadata.json> --subs-dir <dir> --out-dir <dir> [--niche "<label>"] [--lang-pref auto|ind|eng] [--min-age-hours 18]`
- `full-audit`: `--accounts <list> --limit <n> --out-dir <dir> [--niche "<label>"] [--lang-pref auto|ind|eng] [--concurrency 10] [--min-age-hours 18]`

Run with `--help` for full CLI usage.

## Common Mistakes

- **Comparing raw view counts across different-sized accounts**: Always normalize via `views / account_median_views` so a 10M-view creator does not drown out a 50K-view creator's real breakout winners.
- **Chasing like rate instead of share/save drivers**: High like rate without curiosity gap or shareable tension often stalls below median; prioritize hooks and mid-pivots that drive shares and 1-second replies.
- **Writing >75s or >195 WPM on single-topic explainers**: Keep scripts tight (`52–65s`) unless delivering a multi-act documentary arc.
- **Skipping visual/native `.vtt` evidence**: Always run `tiktok_analyzer.mjs` first so niche rules come from real transcripts rather than guesswork.
