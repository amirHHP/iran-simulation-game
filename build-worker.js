#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const rootDir = __dirname;
const htmlPath = path.join(rootDir, 'iran-simulator.html');
const workerPath = path.join(rootDir, 'worker.js');

const htmlBuf = fs.readFileSync(htmlPath);
const htmlBase64 = htmlBuf.toString('base64');

const workerCode = `'use strict';

const HTML_BASE64 = ${JSON.stringify(htmlBase64)};
const HTML = new TextDecoder("utf-8").decode(
  Uint8Array.from(atob(HTML_BASE64), c => c.charCodeAt(0))
);

const DEFAULT_LEADERBOARD = [
  { nickname: "آرشِ تریدر", title: "گرگِ وال‌استریتِ پونک", score: 1840, cheated: false },
  { nickname: "سارا_۹۸", title: "استادِ انبار ماکارونی", score: 1590, cheated: false },
  { nickname: "ممدِ دولوپر", title: "جان‌سختِ قطعی برق", score: 1410, cheated: false },
  { nickname: "نگار_آریا", title: "تک‌شاخِ تعادل زندگی", score: 1280, cheated: false },
  { nickname: "کامران", title: "قهرمانِ قسط‌های آخر ماه", score: 1090, cheated: false }
];

const EDGE_BONUS_HEADLINES = [
  {
    text: "پویش استارتاپ‌های ابری برای میزبانی روی پردازش لبه؛ سهام شرکت‌های فناوری در بورس جان گرفت.",
    effect: { type: "bourse_rally", bourse: 0.11, hint: "رشد بورس فناوری" }
  },
  {
    text: "اختلال در مسیر فیبر نوری بین‌المللی؛ برخی کاربران از کندی موقت و رشد تقاضا برای تجهیزات شبکه می‌گویند.",
    effect: { type: "calm_week", sanityBonus: 3, hint: "خبر شبکه لبه" }
  }
];

let memLeaderboard = [...DEFAULT_LEADERBOARD];

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...extraHeaders
    }
  });
}

function getKvBinding() {
  try {
    if (typeof LEADERBOARD_KV !== "undefined" && LEADERBOARD_KV) return LEADERBOARD_KV;
  } catch (e) { /* Ignore */ }
  return null;
}

async function readLeaderboard() {
  const kv = getKvBinding();
  if (kv) {
    try {
      const raw = await kv.get("lb_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (e) { /* Fallback to isolate memory */ }
  }
  return [...memLeaderboard];
}

async function writeLeaderboard(list) {
  const clean = list
    .slice()
    .sort((a, b) => b.score - a.score)
    .slice(0, 100);
  memLeaderboard = clean;
  const kv = getKvBinding();
  if (kv) {
    try {
      await kv.put("lb_v1", JSON.stringify(clean));
    } catch (e) { /* Ignore KV errors */ }
  }
  return clean;
}

const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
function toFa(str) {
  return String(str).replace(/\\d/g, d => PERSIAN_DIGITS[Number(d)]);
}

function sanitizeText(str, maxLen, fallback) {
  const cleaned = String(str ?? "").replace(/[\\u0000-\\u001f<>]/g, "").trim().slice(0, maxLen);
  return cleaned || fallback;
}

function buildEdgeNewspaper(summary, actionLog) {
  const weeks = Math.max(1, Number(summary.weeks || 1));
  const years = Math.floor((weeks - 1) / 48) + 1;
  const netWorth = Math.max(0, Number(summary.netWorth || 0));
  const karma = Number(summary.karma || 0);
  const canned = Number(summary.canned || 0);
  const trades = Number(summary.trades || 0);
  const desires = Array.isArray(summary.desires) ? summary.desires : [];
  const cheated = Boolean(summary.cheated);
  const reason = String(summary.reason || "retired");

  let title = "بازماندهِ تاییدشدهِ لبه";
  let headline = \`گزارش تحریریه لبه: \${toFa(weeks)} هفته بقا در اتاق زیر سایه نوسان!\`;

  if (reason === "retired" || reason === "victory") {
    if (cheated) {
      title = "باستان‌شناسِ فلشِ ۱۳۹۰";
      headline = \`ردپای کد ۱۳۹۰ در لبه ثبت شد: بازنشستگی با لبخند بعد از \${toFa(years)} سال!\`;
    } else if (desires.includes("house")) {
      title = "مالکِ افسانه‌ایِ آرزوها";
      headline = "خبر فوری از بازار مسکن: مستأجر قصه بالاخره سند خانه‌اش را امضا کرد!";
    } else if (netWorth >= 500000000) {
      title = "نابغهِ نوسان‌گیری";
      headline = \`تحلیلگران شگفت‌زده شدند: رشد سرمایه در \${toFa(years)} سال فراتر از تورم!\`;
    } else if (karma >= 35) {
      title = "ستونِ محله در روزهای سخت";
      headline = "همسایه‌ها شهادت دادند: در قطعی برق و بحران، این واحد کنار همه ماند!";
    } else {
      title = \`قهرمانِ \${toFa(years)} ساله بقا\`;
      headline = \`بازنشستگی باشکوه در پایان سال \${toFa(years)}؛ چای داغ و حسابِ سرپا!\`;
    }
  } else if (reason === "bankruptcy") {
    title = Number(summary.openInstallments || 0) > 0 ? "اسیرِ اقساطِ آخر ماه" : "قربانیِ جهش اجاره";
    headline = "فوری: قبض و قسط آخر ماه سرعت تورم را هم رد کرد و دخل و خرج منفی شد!";
  } else if (reason === "burnout") {
    title = "فرسودهِ خبرهای فوری";
    headline = "پزشک اورژانس تایید کرد: اخبار پیاپی و نمودارها نفس اعصاب را برید!";
  } else {
    title = "قهرمانِ اضافه‌کاریِ بی‌امان";
    headline = "بدن وسط ماراتن بقا ترمز کشید؛ نسخه پزشک: مرخصی فوری بدون مانیتور!";
  }

  const parts = [
    \`تراکنش‌ها و وقایع ثبت‌شده در دفترچه لبه (\${toFa(Array.isArray(actionLog) ? actionLog.length : 0)} رخداد تاییدشده) نشان می‌دهد بازیکن طی \${toFa(weeks)} هفته \${toFa(trades)} معامله انجام داد\`,
    \`\${toFa(canned)} عدد ماکارونی و کنسرو ذخیره کرد\`,
    desires.length ? \`\${toFa(desires.length)} مورد از لیست آرزوها را وارد اتاق کرد\` : "روی نقدینگی تمرکز کرد",
    \`و در نهایت با امتیاز تاییدشده \${toFa(Number(summary.score || 0))} پرونده این دوره را بست.\`
  ];
  return {
    verified: true,
    title,
    headline,
    story: parts.join("، ")
  };
}

function validateSummaryScore(summary) {
  const weeks = Math.max(1, Number(summary.weeks || 1));
  const netWorth = Math.max(0, Number(summary.netWorth || 0));
  const karma = Number(summary.karma || 0);
  const maxReasonable = Math.round(
    (Math.floor(weeks / 48) + 1) * 800 +
    weeks * 25 +
    (netWorth / 1000000) * 7 +
    450 +
    Math.max(0, karma) * 6
  );
  const claimed = Math.max(0, Math.round(Number(summary.score || 0)));
  return claimed <= Math.max(2500, maxReasonable * 1.15);
}

addEventListener("fetch", event => {
  event.respondWith(handleRequest(event.request));
});

async function handleRequest(request) {
  const url = new URL(request.url);
  const path = url.pathname;

  if (path === "/api/start" && request.method === "POST") {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return jsonResponse({
      seed: buf[0] >>> 0,
      headlines: EDGE_BONUS_HEADLINES,
      edgeMode: true
    });
  }

  if (path === "/api/finish" && request.method === "POST") {
    try {
      const body = await request.json();
      const summary = (body && body.summary) || {};
      const actionLog = Array.isArray(body && body.actionLog) ? body.actionLog : [];
      if (!validateSummaryScore(summary)) {
        return jsonResponse({ verified: false, error: "Invalid score summary" }, 400);
      }
      return jsonResponse(buildEdgeNewspaper(summary, actionLog));
    } catch (e) {
      return jsonResponse({ verified: false, error: "Bad JSON" }, 400);
    }
  }

  if (path === "/api/leaderboard") {
    const storageMode = getKvBinding() ? "kv" : "memory";
    if (request.method === "GET") {
      const list = await readLeaderboard();
      return jsonResponse(list, 200, { "x-leaderboard-storage": storageMode });
    }
    if (request.method === "POST") {
      try {
        const entry = await request.json();
        const score = Math.max(0, Math.min(100000000, Math.round(Number(entry && entry.score || 0))));
        const cleanId = sanitizeText(entry && entry.id, 40, "") ||
          ("lb_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7));
        const cleanEntry = {
          id: cleanId,
          nickname: sanitizeText(entry && entry.nickname, 20, "بازماندهِ گمنام"),
          title: sanitizeText(entry && entry.title, 60, "بازمانده"),
          score,
          cheated: Boolean(entry && entry.cheated),
          createdAt: Date.now()
        };
        const current = (await readLeaderboard()).filter(item => item.id !== cleanId);
        current.push(cleanEntry);
        current.sort((a, b) => b.score - a.score);
        const exactRank = Math.max(1, current.findIndex(item => item.id === cleanId) + 1);
        const totalEntries = current.length;
        const updated = await writeLeaderboard(current);
        return jsonResponse(
          { ok: true, id: cleanId, rank: exactRank, total: totalEntries, storage: storageMode, list: updated },
          200,
          { "x-leaderboard-storage": storageMode }
        );
      } catch (e) {
        return jsonResponse({ ok: false, error: "Invalid entry" }, 400);
      }
    }
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  if (path.startsWith("/api/")) {
    return jsonResponse({ error: "Not found" }, 404);
  }

  return new Response(HTML, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=60"
    }
  });
}
`;

fs.writeFileSync(workerPath, workerCode, 'utf8');
console.log(`Synced worker.js from iran-simulator.html (${htmlBuf.length} bytes HTML, ${Buffer.byteLength(workerCode, 'utf8')} bytes worker)`);
