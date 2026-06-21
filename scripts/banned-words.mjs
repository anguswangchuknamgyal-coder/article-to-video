#!/usr/bin/env node
// banned-words.mjs — Douyin (抖音) 合规词扫描与替换。
//   ABSOLUTE: 广告法绝对化用语，自动替换（[term, 安全替换]）。
//   TECH:     平台敏感/灰产词，自动替换或软化。
//   MARKETING:导流/营销违规词，仅标记不自动改（需人工）。
//   SAFE_ZUI: 「最X」白名单（最后/最近/最终… 不算绝对化）。
//
//   node scripts/banned-words.mjs <storyboard.json|text.txt> [--fix]
//
// API: scrub(text)->{text,hits}  scan(text)->hits[]  scrubStoryboard(sb)->{sb,report}

import { readJSON, writeJSON, readText, parseArgs, log, die, isMain, path } from "./util.mjs";

const ABSOLUTE = [
  ["国家级", "高水平"], ["世界级", "高水平"], ["全球级", "高水平"],
  ["最高级", "很高"], ["最佳", "优秀"], ["最优", "优秀"], ["最好", "很好"],
  ["最大", "很大"], ["最小", "很小"], ["最强", "很强"], ["最先进", "先进"],
  ["第一品牌", "知名品牌"], ["全国第一", "领先"], ["全球第一", "领先"], ["世界第一", "领先"],
  ["顶级", "高端"], ["顶尖", "出色"], ["绝无仅有", "少见"], ["独一无二", "独特"],
  ["史无前例", "罕见"], ["前所未有", "少见"], ["万能", "多用途"], ["100%", "几乎全部"],
  ["百分之百", "几乎全部"], ["百分百", "几乎全部"], ["绝对", "非常"], ["永久", "长期"],
  ["彻底根治", "明显改善"], ["包治", "有助于"], ["一定能", "有望"], ["必定", "很可能"],
  ["稳赚", "可能受益"], ["零风险", "风险较低"], ["永不", "通常不"],
];

const TECH = [
  ["翻墙", "访问外网"], ["破解", "解析"], ["薅羊毛", "省钱技巧"],
  ["搬运", "整理"], ["割韭菜", "套路"], ["杀猪盘", "投资骗局"],
];

// 导流/营销违规——仅标记，需人工处理。
const MARKETING = [
  "加微信", "加我微信", "私信我", "扫码", "二维码", "点击链接", "戳链接",
  "下方链接", "主页链接", "vx", "微信号", "QQ群", "进群", "免费领", "限时免费",
  "包邮", "下单", "购买链接", "优惠券", "返现", "代理加盟", "月入过万", "日入过万",
];

const SAFE_ZUI = ["最后", "最近", "最初", "最终", "最小权限", "最佳实践", "最大公约数", "最小公倍数", "最高人民法院"];

function softenZui(text) {
  // 残余「最X」（评价性）软化为「很X」，跳过白名单位置。
  let result = "", i = 0;
  while (i < text.length) {
    if (text[i] === "最") {
      const whitelisted = SAFE_ZUI.some((w) => text.startsWith(w, i));
      if (!whitelisted && i + 1 < text.length && /[一-龥]/.test(text[i + 1])) {
        result += "很"; i += 1; continue;
      }
    }
    result += text[i]; i += 1;
  }
  return result;
}

export function scan(input) {
  const text = String(input || "");
  const hits = [];
  for (const [term, repl] of ABSOLUTE) if (text.includes(term)) hits.push({ term, replacement: repl, kind: "absolute" });
  for (const [term, repl] of TECH) if (text.includes(term)) hits.push({ term, replacement: repl, kind: "tech" });
  for (const term of MARKETING) if (text.includes(term)) hits.push({ term, replacement: null, kind: "marketing" });
  return hits;
}

export function scrub(input) {
  let text = String(input || "");
  const hits = scan(text);
  // 长词优先替换，避免子串冲突（最高级 先于 最高）。
  const pairs = [...ABSOLUTE, ...TECH].sort((a, b) => b[0].length - a[0].length);
  for (const [term, repl] of pairs) {
    if (text.includes(term)) text = text.split(term).join(repl);
  }
  text = softenZui(text);
  return { text, hits };
}

// SCAN ONLY — never mutates segment text (the article is read VERBATIM, requirement #1).
// Reports risky words so the human can decide at the verify gate.
export function scanStoryboard(sb) {
  const report = [];
  const scanField = (where, val) => { for (const h of scan(val)) report.push({ where, ...h }); };
  if (sb.cover) { scanField("cover.title", sb.cover.title); scanField("cover.subtitle", sb.cover.subtitle); }
  for (const s of sb.segments || []) scanField(`${s.id}.text`, s.text);
  return report;
}

async function main() {
  const flags = parseArgs();
  const file = flags._[0];
  if (!file) die("用法: node scripts/banned-words.mjs <storyboard.json|text.txt> [--fix]");
  if (file.endsWith(".json")) {
    // Storyboard: SCAN ONLY (article is read verbatim — never auto-edit segment text).
    const sb = await readJSON(file);
    const report = scanStoryboard(sb);
    if (!report.length) { log("✓ 合规扫描：未发现风险词。"); return; }
    log(`合规扫描（仅提示，不改原文）：发现 ${report.length} 处可留意的词，由你定夺是否调整原文：`);
    for (const r of report) {
      const tag = r.kind === "marketing" ? "导流/营销" : r.kind === "absolute" || r.kind === "absolute-最" ? "广告法绝对化" : "敏感";
      log(`  [${tag}] ${r.where}: 「${r.term}」${r.replacement ? `（建议改为「${r.replacement}」）` : ""}`);
    }
    // informational only — does not fail (it's the user's own article)
  } else {
    const txt = await readText(file);
    const { text, hits } = scrub(txt);
    log(`命中 ${hits.length} 处。`);
    for (const h of hits) log(`  ${h.kind}: ${h.term}${h.replacement ? " → " + h.replacement : "（人工）"}`);
    if (flags.fix) { await (await import("node:fs/promises")).writeFile(file, text); log(`✓ 已写回 ${file}`); }
    else process.stdout.write(text + "\n");
  }
}

if (isMain(import.meta.url)) main().catch((e) => die(e.message));
