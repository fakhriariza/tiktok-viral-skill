#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { execFile, execFileSync } from "node:child_process";

const USAGE = `tiktok_analyzer.mjs — Universal zero-API TikTok niche analyzer & playbook generator

Usage:
  node tiktok_analyzer.mjs <subcommand> [options]

Subcommands:
  fetch       Fetch TikTok profile video metadata via yt-dlp --flat-playlist
  subs        Download native TikTok .vtt subtitles in parallel
  analyze     Score WIN vs FLOP scripts and generate report.md + niche-playbook.md
  full-audit  Run fetch -> subs -> analyze end-to-end

Required Flags:
  fetch:      --accounts <h1,h2> --limit <n> --out-dir <dir>
  subs:       --meta <metadata.json> --out-dir <dir> [--concurrency 10]
  analyze:    --meta <metadata.json> --subs-dir <dir> --out-dir <dir>
              [--niche "General TikTok"] [--lang-pref auto|ind|eng] [--min-age-hours 18]
  full-audit: --accounts <h1,h2> --limit <n> --out-dir <dir>
              [--niche "General TikTok"] [--lang-pref auto|ind|eng] [--concurrency 10] [--min-age-hours 18]
`;

const parseFlags = (argv) => {
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === "-h" || token === "--help") {
      flags.help = true;
      continue;
    }
    if (!token.startsWith("--")) continue;
    const eq = token.indexOf("=");
    if (eq !== -1) {
      flags[token.slice(2, eq)] = token.slice(eq + 1);
    } else if (i + 1 < argv.length && !argv[i + 1].startsWith("--")) {
      flags[token.slice(2)] = argv[++i];
    } else {
      flags[token.slice(2)] = true;
    }
  }
  return flags;
};

const requireFlag = (flags, name) => {
  const val = flags[name];
  if (!val || val === true) {
    throw new Error(`Missing required flag: --${name}`);
  }
  return String(val);
};

const ensureYtDlp = () => {
  try {
    execFileSync("yt-dlp", ["--version"], { stdio: "ignore" });
  } catch {
    throw new Error("yt-dlp not found on PATH. Install yt-dlp before running tiktok_analyzer.mjs.");
  }
};

const execFileAsync = (cmd, args, opts = {}) =>
  new Promise((resolve, reject) => {
    execFile(cmd, args, { maxBuffer: 30 * 1024 * 1024, ...opts }, (err, stdout, stderr) => {
      if (err) return reject(Object.assign(err, { stdout, stderr }));
      resolve({ stdout, stderr });
    });
  });

const median = (arr) => {
  if (!arr.length) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

const average = (arr, getter) =>
  arr.length ? arr.reduce((sum, item) => sum + getter(item), 0) / arr.length : 0;

const toSeconds = (ts) => {
  const [h, m, s] = ts.split(":");
  return Number(h) * 3600 + Number(m) * 60 + Number(s);
};

const parseVttFile = (filePath) => {
  const raw = fs.readFileSync(filePath, "utf8");
  const cues = [];
  for (const block of raw.split(/\r?\n\r?\n+/)) {
    const match = block.match(/(\d{2}:\d{2}:\d{2}\.\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}\.\d{3})/);
    if (!match) continue;
    const text = block
      .split(/\r?\n/)
      .slice(1)
      .join(" ")
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!text) continue;
    cues.push({ start: toSeconds(match[1]), end: toSeconds(match[2]), text });
  }
  return cues;
};

const sanitizeHandle = (handle) => handle.trim().replace(/^@/, "");

const looksIndonesian = (text) =>
  /\b(yang|dan|di|ini|itu|kenapa|padahal|karena|nggak|tidak|kamu|kita|jadi|bisa|buat|untuk|adalah)\b/i.test(text);

function pickSubtitleFile(matches, langPref, description) {
  if (!matches.length) return null;
  if (langPref === "ind") {
    return matches.find((f) => /\.ind|\.id/i.test(f)) || matches[0];
  }
  if (langPref === "eng") {
    return matches.find((f) => /\.eng|\.en/i.test(f)) || matches[0];
  }
  if (looksIndonesian(description || "")) {
    return matches.find((f) => /\.ind|\.id/i.test(f)) || matches[0];
  }
  return matches.find((f) => /\.eng|\.en/i.test(f)) || matches.find((f) => /\.ind|\.id/i.test(f)) || matches[0];
}

async function runFetch({ accountsRaw, limit, outDir }) {
  ensureYtDlp();
  const handles = accountsRaw.split(",").map(sanitizeHandle).filter(Boolean);
  if (!handles.length) throw new Error("No valid handles passed to --accounts.");
  if (!Number.isInteger(limit) || limit <= 0) throw new Error("--limit must be a positive integer.");

  fs.mkdirSync(outDir, { recursive: true });
  const results = [];

  for (const handle of handles) {
    let entries = [];
    let lastErr = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const { stdout } = await execFileAsync(
          "yt-dlp",
          [
            "--no-warnings",
            "--flat-playlist",
            "--playlist-end",
            String(limit),
            "-J",
            `https://www.tiktok.com/@${handle}`,
          ],
          { timeout: 60000 }
        );
        const parsed = JSON.parse(stdout);
        entries = (parsed.entries || []).map((e) => ({
          account: handle,
          id: String(e.id),
          url: e.url || e.webpage_url || `https://www.tiktok.com/@${handle}/video/${e.id}`,
          timestamp: e.timestamp || 0,
          duration: e.duration || 0,
          views: e.view_count || 0,
          likes: e.like_count || 0,
          comments: e.comment_count || 0,
          shares: e.repost_count || 0,
          description: (e.description || e.title || "").replace(/\s+/g, " ").trim(),
        }));
        lastErr = null;
        break;
      } catch (err) {
        lastErr = err;
      }
    }
    if (lastErr) {
      console.error(`[fetch] Failed @${handle}: ${lastErr.message}`);
    } else {
      console.log(`[fetch] @${handle}: ${entries.length} videos`);
      results.push(...entries);
    }
  }

  const metaPath = path.join(outDir, "metadata.json");
  fs.writeFileSync(metaPath, JSON.stringify(results, null, 2));
  console.log(`[fetch] Wrote ${results.length} records to ${metaPath}`);
  return metaPath;
}

async function runSubs({ metaPath, outDir, concurrency = 10 }) {
  ensureYtDlp();
  const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
  const subsDir = path.join(outDir, "subs");
  fs.mkdirSync(subsDir, { recursive: true });

  let cursor = 0;
  let done = 0;
  let withVtt = 0;
  let noSub = 0;
  let failed = 0;

  const existingFiles = new Set(fs.readdirSync(subsDir));

  const worker = async () => {
    while (cursor < meta.length) {
      const item = meta[cursor++];
      const prefix = `${item.account}__${item.id}.`;
      const alreadyHas = [...existingFiles].some((f) => f.startsWith(prefix) && f.endsWith(".vtt"));
      if (alreadyHas) {
        done++;
        withVtt++;
        continue;
      }
      const outTpl = path.join(subsDir, `${item.account}__${item.id}.%(ext)s`);
      try {
        await execFileAsync(
          "yt-dlp",
          [
            "--no-warnings",
            "--socket-timeout",
            "10",
            "--retries",
            "1",
            "--skip-download",
            "--write-subs",
            "--write-auto-subs",
            "--sub-langs",
            "ind.*,eng.*,id.*,en.*",
            "-o",
            outTpl,
            item.url,
          ],
          { timeout: 25000 }
        );
        const created = fs.readdirSync(subsDir).some((f) => f.startsWith(prefix) && f.endsWith(".vtt"));
        if (created) withVtt++;
        else noSub++;
      } catch {
        failed++;
      }
      done++;
      if (done % 25 === 0 || done === meta.length) {
        console.log(`[subs] Progress ${done}/${meta.length} | withVtt=${withVtt} noSub=${noSub} err=${failed}`);
      }
    }
  };

  await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker));
  console.log(`[subs] Complete in ${subsDir} (withVtt=${withVtt}, noSub=${noSub}, err=${failed})`);
  return subsDir;
}

function extractScriptFeatures(row) {
  const h5 = row.hook5.toLowerCase();
  const h8 = row.hook8.toLowerCase();
  const full = row.fullText.toLowerCase();
  const mid = row.midText.toLowerCase();
  const e10 = row.end10.toLowerCase();
  const numMatches = full.match(/\b\d+([.,]\d+)?\b/g) || [];
  const pivotMatches =
    mid.match(
      /\b(but|however|problem|until|suddenly|ironically|turns out|actually|craziest|worst|never|instead|tapi|masalahnya|padahal|ironisnya|ternyata|tiba-tiba|parahnya|sayangnya|namun|anehnya|justru)\b/g
    ) || [];
  const analogyMatches =
    full.match(
      /\b(like a|size of|times bigger|times larger|times hotter|as big as|as heavy as|as tall as|elephants|football|olympic|cars|ibarat|setara|sebesar|setinggi|kali luas|kayak|seperti)\b/g
    ) || [];
  const youWords = (full.match(/\b(you|your|you're|kamu|lu|kalian|kita)\b/g) || []).length;
  const iWords = (full.match(/\b(i|my|i'm|i've|me|aku|gue|gw|saya)\b/g) || []).length;

  return {
    duration: row.duration,
    totalWords: row.totalWords,
    wpm: row.wpm,
    leadSilence: row.leadSilence ?? 0,
    hook3Words: row.hook3 ? row.hook3.split(/\s+/).filter(Boolean).length : 0,
    hook5Words: row.hook5 ? row.hook5.split(/\s+/).filter(Boolean).length : 0,
    hookQuestion: /\?|\b(why|how|what|can you|did you|do you|guess|kenapa|pernah|gimana|berapa|tau gak|tahu nggak|pernahkah)\b/.test(h5) ? 1 : 0,
    hookWhyHow: /\b(why|kenapa|mengapa|alasan)\b/.test(h8) ? 1 : 0,
    hookMysteryPointer: /\b(this |these |right here|here's|here is|ini adalah|lihat ini|di sini|kayak gini|hal ini|benda ini|cara ini|kota ini)\b/.test(h5) ? 1 : 0,
    hookNumber: /\d|\b(million|billion|thousand|triliun|miliar|juta|ribu|percent|persen|first|largest|biggest|highest|pertama|terbesar|tertinggi)\b/.test(h5) ? 1 : 0,
    hookFirstPerson: /\b(i|my|i'm|i've|aku|gue|gw|saya)\b/.test(h5) ? 1 : 0,
    midPivotCount: pivotMatches.length,
    hasMidPivot: pivotMatches.length >= 2 ? 1 : 0,
    hasAnalogy: analogyMatches.length >= 1 ? 1 : 0,
    youPer100w: row.totalWords > 0 ? (youWords / row.totalWords) * 100 : 0,
    iPer100w: row.totalWords > 0 ? (iWords / row.totalWords) * 100 : 0,
    endsQuestion: /\?|\b(what do you think|menurut|gimana|pilih|tim |mana |berapa |siapa |kenapa )\b/.test(e10) ? 1 : 0,
    endsCommentCTA: /\b(comment|komentar|komen|tulis|ceritain|share pengalaman|let me know|tell me)\b/.test(e10) ? 1 : 0,
    endsFollowCTA: /\b(follow|subscribe)\b/.test(e10) ? 1 : 0,
    endsMicDrop: !/\?|\b(comment|komentar|komen|follow|subscribe|tulis|ceritain|menurut)\b/.test(e10) ? 1 : 0,
    numbersPerMin: row.duration > 0 ? (numMatches.length / row.duration) * 60 : 0,
  };
}

function formatMdTable(headers, rows) {
  const sep = headers.map(() => "---");
  return [
    `| ${headers.join(" | ")} |`,
    `| ${sep.join(" | ")} |`,
    ...rows.map((r) => `| ${r.join(" | ")} |`),
  ].join("\n");
}

function buildBucketRows(corpus, buckets) {
  return buckets.map(([label, predicate]) => {
    const sub = corpus.filter(predicate);
    const n = sub.length;
    const medRel = n ? `${median(sub.map((x) => x.relViews)).toFixed(2)}x` : "0.00x";
    const winPct = n ? `${((sub.filter((x) => x.tier === "WIN").length / n) * 100).toFixed(1)}%` : "0.0%";
    const flopPct = n ? `${((sub.filter((x) => x.tier === "FLOP").length / n) * 100).toFixed(1)}%` : "0.0%";
    const medCmt = n ? `${(median(sub.map((x) => x.commentRate)) * 100).toFixed(3)}%` : "0.000%";
    const medSh = n ? `${(median(sub.map((x) => x.shareRate)) * 100).toFixed(3)}%` : "0.000%";
    return { label, n, medRelVal: n ? median(sub.map((x) => x.relViews)) : 0, medRel, winPct, flopPct, medCmt, medSh };
  });
}

function runAnalyze({
  metaPath,
  subsDir,
  outDir,
  niche = "General TikTok",
  langPref = "auto",
  minAgeHours = 18,
}) {
  fs.mkdirSync(outDir, { recursive: true });
  const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
  const vttFiles = fs.existsSync(subsDir) ? fs.readdirSync(subsDir).filter((f) => f.endsWith(".vtt")) : [];
  const nowSec = Math.floor(Date.now() / 1000);

  const rows = meta.map((m) => {
    const prefix = `${m.account}__${m.id}.`;
    const matches = vttFiles.filter((f) => f.startsWith(prefix));
    const chosen = pickSubtitleFile(matches, langPref, m.description);
    const cues = chosen ? parseVttFile(path.join(subsDir, chosen)) : [];
    const fullText = cues.map((c) => c.text).join(" ").trim();
    const words = fullText ? fullText.split(/\s+/).filter(Boolean) : [];
    const dur = m.duration || (cues.length ? cues[cues.length - 1].end : 0);
    const hook3 = cues.filter((c) => c.start < 3.0).map((c) => c.text).join(" ").trim();
    const hook5 = cues.filter((c) => c.start < 5.2).map((c) => c.text).join(" ").trim();
    const hook8 = cues.filter((c) => c.start < 8.2).map((c) => c.text).join(" ").trim();
    const midText = cues
      .filter((c) => dur > 0 && c.start >= dur * 0.22 && c.start <= dur * 0.78)
      .map((c) => c.text)
      .join(" ")
      .trim();
    const end10 = cues.filter((c) => dur > 0 && c.end >= dur - 10).map((c) => c.text).join(" ").trim();
    const descLower = (m.description || "").toLowerCase();
    const textLower = fullText.toLowerCase();
    const isAd = /#ad\b|\bsponsored\b|\bpromo\b|\bcoupon\b|\bdiscount code\b|\blink in bio\b|\buse code\b/.test(
      `${descLower} ${textLower}`
    );
    const ageHours = m.timestamp ? (nowSec - m.timestamp) / 3600 : 999;

    return {
      ...m,
      duration: dur,
      hasVtt: cues.length > 0 && words.length >= 15,
      lang: chosen ? chosen.replace(prefix, "").replace(".vtt", "") : null,
      totalWords: words.length,
      wpm: dur > 0 && words.length ? (words.length / dur) * 60 : 0,
      leadSilence: cues.length ? cues[0].start : null,
      hook3,
      hook5,
      hook8,
      midText,
      end10,
      fullText,
      isAd,
      ageHours,
      likeRate: m.views > 0 ? m.likes / m.views : 0,
      commentRate: m.views > 0 ? m.comments / m.views : 0,
      shareRate: m.views > 0 ? m.shares / m.views : 0,
    };
  });

  const accRows = [];
  for (const acc of [...new Set(rows.map((r) => r.account))]) {
    const allAcc = rows.filter((r) => r.account === acc);
    const mature = allAcc.filter((r) => r.ageHours >= minAgeHours && r.views >= 10);
    const medViews = median(mature.map((r) => r.views)) || median(allAcc.map((r) => r.views));
    const pool = allAcc
      .filter((r) => r.hasVtt && r.ageHours >= minAgeHours && r.views >= 10 && !r.isAd)
      .sort((a, b) => b.views - a.views);

    pool.forEach((r, idx) => {
      const pct = (idx + 1) / pool.length;
      r.relViews = medViews > 0 ? r.views / medViews : 0;
      r.tier = pool.length < 4 ? (r.relViews >= 1.5 ? "WIN" : r.relViews <= 0.5 ? "FLOP" : "MID") : pct <= 0.25 ? "WIN" : pct > 0.75 ? "FLOP" : "MID";
    });

    accRows.push([
      `@${acc}`,
      String(allAcc.length),
      String(pool.length),
      Math.round(medViews).toLocaleString("en-US"),
      Math.max(0, ...allAcc.map((x) => x.views)).toLocaleString("en-US"),
      `${(median(mature.map((x) => x.likeRate)) * 100).toFixed(2)}%`,
      `${(median(mature.map((x) => x.shareRate)) * 100).toFixed(2)}%`,
      `${median(allAcc.map((x) => x.duration)).toFixed(0)}s`,
    ]);
  }

  const corpus = rows.filter((r) => r.tier).map((r) => ({ ...r, f: extractScriptFeatures(r) }));
  const wins = corpus.filter((r) => r.tier === "WIN");
  const mids = corpus.filter((r) => r.tier === "MID");
  const flops = corpus.filter((r) => r.tier === "FLOP");

  const pctStr = (arr, k) => `${(average(arr, (x) => x.f[k]) * 100).toFixed(1)}%`;
  const numStr = (arr, k) => average(arr, (x) => x.f[k]).toFixed(2);

  const featureRows = [
    ["Median Rel Views", `${median(wins.map((x) => x.relViews)).toFixed(2)}x`, `${median(mids.map((x) => x.relViews)).toFixed(2)}x`, `${median(flops.map((x) => x.relViews)).toFixed(2)}x`],
    ["Avg Share Rate", `${(average(wins, (x) => x.shareRate) * 100).toFixed(2)}%`, `${(average(mids, (x) => x.shareRate) * 100).toFixed(2)}%`, `${(average(flops, (x) => x.shareRate) * 100).toFixed(2)}%`],
    ["Duration (med)", `${median(wins.map((x) => x.duration)).toFixed(0)}s`, `${median(mids.map((x) => x.duration)).toFixed(0)}s`, `${median(flops.map((x) => x.duration)).toFixed(0)}s`],
    ["WPM (med)", median(wins.map((x) => x.wpm)).toFixed(0), median(mids.map((x) => x.wpm)).toFixed(0), median(flops.map((x) => x.wpm)).toFixed(0)],
    ["Hook Visual Pointer (0-5s)", pctStr(wins, "hookMysteryPointer"), pctStr(mids, "hookMysteryPointer"), pctStr(flops, "hookMysteryPointer")],
    ["Hook Why/Kenapa (0-8s)", pctStr(wins, "hookWhyHow"), pctStr(mids, "hookWhyHow"), pctStr(flops, "hookWhyHow")],
    ["Hook Number/Extreme (0-5s)", pctStr(wins, "hookNumber"), pctStr(mids, "hookNumber"), pctStr(flops, "hookNumber")],
    ["Hook First-Person (0-5s)", pctStr(wins, "hookFirstPerson"), pctStr(mids, "hookFirstPerson"), pctStr(flops, "hookFirstPerson")],
    ["Has Mid-Pivot (>=2)", pctStr(wins, "hasMidPivot"), pctStr(mids, "hasMidPivot"), pctStr(flops, "hasMidPivot")],
    ["Has Analogy", pctStr(wins, "hasAnalogy"), pctStr(mids, "hasAnalogy"), pctStr(flops, "hasAnalogy")],
    ["First-Person / 100w", numStr(wins, "iPer100w"), numStr(mids, "iPer100w"), numStr(flops, "iPer100w")],
    ["Ends Question", pctStr(wins, "endsQuestion"), pctStr(mids, "endsQuestion"), pctStr(flops, "endsQuestion")],
    ["Ends Comment CTA", pctStr(wins, "endsCommentCTA"), pctStr(mids, "endsCommentCTA"), pctStr(flops, "endsCommentCTA")],
  ];

  const durBuckets = buildBucketRows(corpus, [
    ["<45s", (x) => x.duration < 45],
    ["45-60s", (x) => x.duration >= 45 && x.duration < 60],
    ["60-75s", (x) => x.duration >= 60 && x.duration < 75],
    ["75-95s", (x) => x.duration >= 75 && x.duration < 95],
    [">95s", (x) => x.duration >= 95],
  ]);

  const wpmBuckets = buildBucketRows(corpus, [
    ["<150 WPM", (x) => x.wpm < 150],
    ["150-175 WPM", (x) => x.wpm >= 150 && x.wpm < 175],
    ["175-195 WPM", (x) => x.wpm >= 175 && x.wpm < 195],
    [">195 WPM", (x) => x.wpm >= 195],
  ]);

  const ctaBuckets = buildBucketRows(corpus, [
    ["Mic-Drop (no CTA, no ?)", (x) => x.f.endsMicDrop === 1],
    ["Question Only", (x) => x.f.endsQuestion === 1 && x.f.endsCommentCTA === 0 && x.f.endsFollowCTA === 0],
    ["Explicit Comment CTA", (x) => x.f.endsCommentCTA === 1],
    ["Follow CTA", (x) => x.f.endsFollowCTA === 1],
  ]);

  const reportLines = [
    `# TikTok Niche Audit Report (${niche})`,
    "",
    `- Total videos fetched: **${meta.length}**`,
    `- Clean mature non-ad VTT corpus: **${corpus.length}** (WIN=${wins.length}, MID=${mids.length}, FLOP=${flops.length}; excluded ads=${rows.filter((r) => r.hasVtt && r.isAd).length})`,
    "",
    "## 1. Account Overview",
    "",
    formatMdTable(["Account", "Fetched", "Clean VTT", "Median Views", "Max Views", "Med Like%", "Med Share%", "Med Dur"], accRows),
    "",
    "## 2. WIN vs. MID vs. FLOP Feature Comparison",
    "",
    formatMdTable(["Signal", `WIN (n=${wins.length})`, `MID (n=${mids.length})`, `FLOP (n=${flops.length})`], featureRows),
    "",
    "## 3. Duration Bucket Performance",
    "",
    formatMdTable(
      ["Duration", "N", "Med Rel Views", "Win Rate", "Flop Rate"],
      durBuckets.map((b) => [b.label, String(b.n), b.medRel, b.winPct, b.flopPct])
    ),
    "",
    "## 4. Speech Rate (WPM) Bell Curve",
    "",
    formatMdTable(
      ["Speech Rate", "N", "Med Rel Views", "Win Rate", "Flop Rate"],
      wpmBuckets.map((b) => [b.label, String(b.n), b.medRel, b.winPct, b.flopPct])
    ),
    "",
    "## 5. Closing / CTA Performance",
    "",
    formatMdTable(
      ["Closing Type", "N", "Med Rel Views", "Med Comment%", "Med Share%", "Win Rate"],
      ctaBuckets.map((b) => [b.label, String(b.n), b.medRel, b.medCmt, b.medSh, b.winPct])
    ),
    "",
  ];

  const top5Wins = [...wins].sort((a, b) => b.relViews - a.relViews).slice(0, 5);
  const top5Flops = [...flops].sort((a, b) => a.relViews - b.relViews).slice(0, 5);
  const bestDur = [...durBuckets].filter((b) => b.n > 0).sort((a, b) => b.medRelVal - a.medRelVal)[0];
  const bestWpm = [...wpmBuckets].filter((b) => b.n > 0).sort((a, b) => b.medRelVal - a.medRelVal)[0];
  const bestCta = [...ctaBuckets].filter((b) => b.n > 0).sort((a, b) => b.medRelVal - a.medRelVal)[0];

  const playbookLines = [
    `# Auto-Generated Niche Playbook: ${niche}`,
    "",
    `Generated from **${meta.length}** videos (**${corpus.length}** clean native VTT scripts; WIN=${wins.length}, FLOP=${flops.length}).`,
    "",
    "## 1. Niche Guardrails",
    `- **Best-Performing Duration Window**: **${bestDur ? bestDur.label : "50-65s"}** (Median ${bestDur ? bestDur.medRel : "N/A"}, WIN median=${median(wins.map((x) => x.duration)).toFixed(0)}s vs FLOP=${median(flops.map((x) => x.duration)).toFixed(0)}s).`,
    `- **Optimal Speech Rate**: **${bestWpm ? bestWpm.label : "150-175 WPM"}** (Median ${bestWpm ? bestWpm.medRel : "N/A"}, WIN median=${median(wins.map((x) => x.wpm)).toFixed(0)} WPM vs FLOP=${median(flops.map((x) => x.wpm)).toFixed(0)} WPM).`,
    `- **Mid-Story Pivots (>=2 contrast words)**: Appears in **${pctStr(wins, "hasMidPivot")}** of WINs vs **${pctStr(flops, "hasMidPivot")}** of FLOPs.`,
    `- **First-Person Hook Warning**: Appears in **${pctStr(wins, "hookFirstPerson")}** of WINs vs **${pctStr(flops, "hookFirstPerson")}** of FLOPs.`,
    `- **Top Closing Strategy**: **${bestCta ? bestCta.label : "Question / 1s CTA"}** (${bestCta ? bestCta.medRel : "N/A"} median rel views, ${bestCta ? bestCta.medCmt : "N/A"} comment rate).`,
    "",
    "## 2. Top 5 Verbatim Winning Hooks (Replicate Structure)",
    ...(top5Wins.length
      ? top5Wins.map(
          (x, i) =>
            `${i + 1}. **[@${x.account} · ${x.relViews.toFixed(2)}x · ${x.duration}s · ${Math.round(x.wpm)} WPM]**\n   - Hook (0-5s): \`${x.hook5}\`\n   - End (-10s): \`${x.end10}\``
        )
      : ["- Not enough WIN samples in this slice; inspect report.md or increase --limit."]),
    "",
    "## 3. Bottom 5 Verbatim Flop Hooks (Avoid Patterns)",
    ...(top5Flops.length
      ? top5Flops.map(
          (x, i) =>
            `${i + 1}. **[@${x.account} · ${x.relViews.toFixed(2)}x · ${x.duration}s · ${Math.round(x.wpm)} WPM]**\n   - Hook (0-5s): \`${x.hook5}\`\n   - End (-10s): \`${x.end10}\``
        )
      : ["- Not enough FLOP samples in this slice; inspect report.md or increase --limit."]),
    "",
  ];

  const hooksDump = [
    `=== WINNERS (${wins.length}) ===`,
    ...wins
      .sort((a, b) => b.relViews - a.relViews)
      .map(
        (x, i) =>
          `${i + 1}. [@${x.account}] ${x.relViews.toFixed(2)}x (${x.views.toLocaleString("en-US")}v | ${(x.shareRate * 100).toFixed(2)}%Sh | ${x.duration}s | ${Math.round(x.wpm)}wpm)\n   HOOK(0-5s): ${x.hook5}\n   END(-10s):  ${x.end10}`
      ),
    "",
    `=== FLOPS (${flops.length}) ===`,
    ...flops
      .sort((a, b) => a.relViews - b.relViews)
      .map(
        (x, i) =>
          `${i + 1}. [@${x.account}] ${x.relViews.toFixed(2)}x (${x.views.toLocaleString("en-US")}v | ${(x.shareRate * 100).toFixed(2)}%Sh | ${x.duration}s | ${Math.round(x.wpm)}wpm)\n   HOOK(0-5s): ${x.hook5}\n   END(-10s):  ${x.end10}`
      ),
  ].join("\n");

  const reportPath = path.join(outDir, "report.md");
  const playbookPath = path.join(outDir, "niche-playbook.md");
  const enrichedPath = path.join(outDir, "enriched.json");
  const hooksPath = path.join(outDir, "win_vs_flop_hooks.txt");

  fs.writeFileSync(reportPath, reportLines.join("\n"));
  fs.writeFileSync(playbookPath, playbookLines.join("\n"));
  fs.writeFileSync(enrichedPath, JSON.stringify(corpus, null, 2));
  fs.writeFileSync(hooksPath, hooksDump);

  console.log(`[analyze] Wrote report:   ${reportPath}`);
  console.log(`[analyze] Wrote playbook: ${playbookPath}`);
  console.log(`[analyze] Wrote hooks:    ${hooksPath}`);
  console.log(`[analyze] Wrote JSON:     ${enrichedPath}`);
}

async function main() {
  const [, , cmd, ...rest] = process.argv;
  const flags = parseFlags(rest);
  if (!cmd || cmd === "-h" || cmd === "--help" || flags.help) {
    console.log(USAGE);
    process.exit(0);
  }

  if (cmd === "fetch") {
    const accountsRaw = requireFlag(flags, "accounts");
    const limit = Number(requireFlag(flags, "limit"));
    const outDir = path.resolve(requireFlag(flags, "out-dir"));
    await runFetch({ accountsRaw, limit, outDir });
  } else if (cmd === "subs") {
    const metaPath = path.resolve(requireFlag(flags, "meta"));
    const outDir = path.resolve(requireFlag(flags, "out-dir"));
    const concurrency = flags.concurrency ? Number(flags.concurrency) : 10;
    await runSubs({ metaPath, outDir, concurrency });
  } else if (cmd === "analyze") {
    const metaPath = path.resolve(requireFlag(flags, "meta"));
    const subsDir = path.resolve(requireFlag(flags, "subs-dir"));
    const outDir = path.resolve(requireFlag(flags, "out-dir"));
    const niche = flags.niche ? String(flags.niche) : "General TikTok";
    const langPref = flags["lang-pref"] ? String(flags["lang-pref"]) : "auto";
    const minAgeHours = flags["min-age-hours"] ? Number(flags["min-age-hours"]) : 18;
    runAnalyze({ metaPath, subsDir, outDir, niche, langPref, minAgeHours });
  } else if (cmd === "full-audit") {
    const accountsRaw = requireFlag(flags, "accounts");
    const limit = Number(requireFlag(flags, "limit"));
    const outDir = path.resolve(requireFlag(flags, "out-dir"));
    const niche = flags.niche ? String(flags.niche) : "General TikTok";
    const langPref = flags["lang-pref"] ? String(flags["lang-pref"]) : "auto";
    const concurrency = flags.concurrency ? Number(flags.concurrency) : 10;
    const minAgeHours = flags["min-age-hours"] ? Number(flags["min-age-hours"]) : 18;
    const metaPath = await runFetch({ accountsRaw, limit, outDir });
    const subsDir = await runSubs({ metaPath, outDir, concurrency });
    runAnalyze({ metaPath, subsDir, outDir, niche, langPref, minAgeHours });
  } else {
    throw new Error(`Unknown subcommand "${cmd}". Run with --help.`);
  }
}

main().catch((err) => {
  console.error(`[tiktok_analyzer] Error: ${err.message}`);
  process.exit(1);
});
