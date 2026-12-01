<div align="center">

<img src="./assets/hero-banner.png" alt="TikTok Viral Skill for Antigravity" width="100%" />

# TikTok Viral Skill (`Antigravity Skill & Plugin`)

**Universal multi-niche TikTok competitor research CLI, auto-generated niche playbooks, and 100-point short-form script QA for Antigravity (`agy`) and remote agent workflows.**

[![Antigravity Skill](https://img.shields.io/badge/Antigravity-Skill_%26_Plugin-2DD4BF?style=for-the-badge&logoColor=080C15)](./skills/tiktok-viral-skill/SKILL.md)
[![Multi-Niche](https://img.shields.io/badge/Niches-Any_Topic-F59E0B?style=for-the-badge)](./skills/tiktok-viral-skill/references/universal-framework.md)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-34D399?style=for-the-badge&logo=nodedotjs&logoColor=white)](./skills/tiktok-viral-skill/scripts/tiktok_analyzer.mjs)
[![Zero API Keys](https://img.shields.io/badge/Zero_API-yt--dlp_Native_.vtt-3B82F6?style=for-the-badge)](https://github.com/yt-dlp/yt-dlp)
[![License: MIT](https://img.shields.io/badge/License-MIT-94A3B8?style=for-the-badge)](./LICENSE)

</div>

---

## Why This Skill?

Most short-form TikTok scripts fail before the 5-second mark because creators guess what works instead of extracting real patterns from top performers in their exact niche.

`tiktok-viral-skill` gives Antigravity a **universal, zero-API workflow for any TikTok vertical** (Fashion & Outfits, Tech & AI, Business & Finance, Food & Culinary, Science & Psychology, Skincare & Health, History & Storytelling, or Personal Branding). Even when you only provide a topic without naming accounts, the skill **auto-discovers and probes candidate creators**, verifies which **3–5 accounts** have active spoken native `.vtt` subtitles, pulls metadata and transcripts directly from TikTok, normalizes performance against each channel's median views, and synthesizes a custom **`niche-playbook.md`** plus a strict **100-point script QA rubric**.

> Looking for the dedicated Indonesian regional storytelling pipeline? Check out [`fakhriariza/bahas-daerah-tiktok`](https://github.com/fakhriariza/bahas-daerah-tiktok). This repository is the **general-purpose English edition** built to work across **any topic or niche**.

---

## What This Skill Does (4-Step Autonomous Loop)

<p align="center">
  <img src="./assets/screenshot-workflow.png" alt="Four-step workflow of tiktok-viral-skill" width="100%" />
</p>

1. **Mode 1 · Auto-Discover & Audit 3–5 Accounts (`tiktok_analyzer.mjs`)**
   - When given only a topic, discovers 8–12 candidate handles, probes recency, median views, and spoken `.vtt` subtitle availability (`--list-subs`), and auto-selects the top **3–5 verified accounts** (`discovered_accounts.json`).
   - Pulls profile metrics (`views`, `likes`, `comments`, `shares`, duration, upload timestamp) across selected accounts via `yt-dlp`.
   - Extracts native TikTok `.vtt` transcripts in parallel with second-level timing (`ind`, `eng`, or `auto` detection).
   - Filters out immature uploads (`<18h`) and sponsored/`#ad` clips, then splits clean organic scripts into **WIN (Top 25%) vs. MID vs. FLOP (Bottom 25%)** normalized by each account's median.
2. **Mode 2 · Auto-Generate Niche Playbooks (`niche-playbook.md`)**
   - Dynamically identifies the niche's top-performing duration bucket, optimal speech-rate (`WPM`) band, strongest hook signals, best closing CTA type, Top 5 verbatim winning hooks, and Bottom 5 verbatim flop warnings.
3. **Mode 3 · Write or Rewrite Scripts for Any Topic**
   - Enforces a high-retention narrative blueprint: `<15`-word `0–4s` hook, single cause-and-effect thread, `>=2` mid-story tension pivots, `<=3–4` human-scaled stats, `52–65s` target runtime, and a frictionless `<=12`-word closing.
4. **Mode 4 · Pre-Publish 100-Point Script Audit**
   - Scores existing user drafts against the empirical rubric in [references/universal-framework.md](./skills/tiktok-viral-skill/references/universal-framework.md), flags exact flop triggers (first-person `"I/My"` openers, textbook leads, rushed `>195 WPM` pacing, zero mid-pivots), and outputs a rewritten version scoring **`>=85/100`**.

---

## Works Across Any Niche (6 Example Frameworks)

<p align="center">
  <img src="./assets/screenshot-niche-matrix.png" alt="Hook, Pivot, and CTA formulas across 6 TikTok niches" width="100%" />
</p>

Built-in adaptation blueprints for **Tech & AI**, **Business & Personal Finance**, **Food & Culinary**, **Science, Education & Psychology**, **Skincare, Health & Wellness**, and **History, Culture & Storytelling** are documented in [references/universal-framework.md](./skills/tiktok-viral-skill/references/universal-framework.md).

---

## Zero-API Research CLI & Auto-Playbook Generator

<p align="center">
  <img src="./assets/screenshot-cli-playbook.png" alt="CLI audit output and auto-generated niche-playbook.md preview" width="100%" />
</p>

Requires only **Node.js 18+** and **`yt-dlp`** on `PATH` (zero API keys required):

```bash
# 1) Auto-discover & verify 3-5 spoken-VTT accounts from a candidate pool
node skills/tiktok-viral-skill/scripts/tiktok_analyzer.mjs discover \
  --niche "Tech & AI" \
  --candidates h1,h2,h3,h4,h5,h6,h7,h8 \
  --count 5 \
  --out-dir .tmp/niche_audit

# 2) Run end-to-end auto-discovery + full audit in one command
node skills/tiktok-viral-skill/scripts/tiktok_analyzer.mjs full-audit \
  --candidates h1,h2,h3,h4,h5,h6,h7,h8 \
  --auto-select 5 \
  --limit 30 \
  --niche "Tech & AI" \
  --out-dir .tmp/niche_audit

# 3) Or audit specific handles directly
node skills/tiktok-viral-skill/scripts/tiktok_analyzer.mjs full-audit \
  --accounts account1,account2,account3 \
  --limit 40 \
  --niche "Tech & AI" \
  --out-dir .tmp/niche_audit
```

### Subcommands
- `discover`: `--niche "<label>" --out-dir <dir> [--candidates <h1,h2,...>] [--count 5] [--probe-videos 8] [--probe-subs 3]` — probe candidate profiles + `.vtt` subtitle availability and auto-select the top 3–5 accounts.
- `fetch`: `--accounts <h1,h2> --limit <n> --out-dir <dir>` — fetch profile video metadata into `metadata.json`.
- `subs`: `--meta <metadata.json> --out-dir <dir> [--concurrency 10]` — download native `.vtt` subtitles in parallel.
- `analyze`: `--meta <metadata.json> --subs-dir <dir> --out-dir <dir> [--niche "<label>"] [--lang-pref auto|eng|ind]` — generate all reports and auto-playbook files.
- `full-audit`: runs `(optional discover ->) fetch -> subs -> analyze` end-to-end (accepts `--accounts` or `--candidates --auto-select 5`).

### Generated Outputs (`--out-dir`)

| File | Description |
| :--- | :--- |
| `discovered_accounts.json` | Ranked candidate scores, VTT hit rates, median views, and `selectedHandles` (when `discover` or `--candidates` is used). |
| `niche-playbook.md` | Auto-generated niche rules, audited accounts, optimal duration/WPM, top 5 winning hooks, and bottom 5 flop traps. |
| `report.md` | Account overview, WIN vs. MID vs. FLOP comparison, Duration buckets, WPM bell curve, and CTA matrix. |
| `win_vs_flop_hooks.txt` | Verbatim `0–5s` hooks and last-`10s` endings across every WIN and FLOP video. |
| `enriched.json` | Full structured per-video records, parsed cues, and feature flags. |
| `metadata.json` | Raw normalized TikTok playlist metadata. |

---

## Installation (Mac / Linux / VPS / Remote Agents)

### Option 1: Install as an Antigravity Plugin (1 Command, Recommended)

```bash
agy plugin install https://github.com/fakhriariza/tiktok-viral-skill
```

### Option 2: Install Manually as a Global Skill (Available Everywhere)

```bash
git clone https://github.com/fakhriariza/tiktok-viral-skill.git
mkdir -p ~/.gemini/config/skills
cp -R tiktok-viral-skill/skills/tiktok-viral-skill ~/.gemini/config/skills/
```

### Option 3: Install Inside a Specific Workspace

```bash
mkdir -p /path/to/your-project/.agents/skills
cp -R tiktok-viral-skill/skills/tiktok-viral-skill /path/to/your-project/.agents/skills/
```

> **Prerequisites on the host device:** `node` (v18+) and `yt-dlp` available on `PATH`.

---

## Ready-to-Use Prompts

- **Auto-research a brand-new niche with zero handles provided:**
  > *"Use `tiktok-viral-skill` to auto-discover and audit 3–5 active spoken TikTok accounts in the Indonesian women's outfit niche, then write me a 55-second script and a 7-day content plan."*
- **Research specific benchmark accounts:**
  > *"Use `tiktok-viral-skill` to run a full-audit on `@account1`, `@account2`, `@account3` (40 videos each) for the Personal Finance niche, then build me a custom niche playbook."*
- **Write a fresh script from scratch:**
  > *"Using `tiktok-viral-skill`, write a 55-second Tech & AI TikTok script about why phone batteries degrade overnight, with a contradiction hook, 2 mid-story pivots, and a 1-second debate CTA."*
- **Audit and fix an existing draft:**
  > *"Score this TikTok script using `tiktok-viral-skill`'s 100-point rubric, tell me why it might flop, and rewrite it to score >= 85/100."*

---

## Repository Structure

```text
tiktok-viral-skill/
├── plugin.json                              # Antigravity plugin manifest (agy plugin install)
├── LICENSE                                  # MIT License
├── README.md
├── assets/
│   ├── hero-banner.png
│   ├── screenshot-workflow.png
│   ├── screenshot-niche-matrix.png
│   └── screenshot-cli-playbook.png
└── skills/
    └── tiktok-viral-skill/
        ├── SKILL.md                         # Main Antigravity skill instructions (4 modes)
        ├── references/
        │   └── universal-framework.md       # Cross-niche laws, 6-niche matrix & 100-pt rubric
        └── scripts/
            └── tiktok_analyzer.mjs          # Zero-API CLI for fetch, .vtt extraction & playbooks
```

---

## License

Released under the [MIT License](./LICENSE).
