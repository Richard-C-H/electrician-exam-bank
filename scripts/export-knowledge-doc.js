#!/usr/bin/env node
/* 生成《建筑材料与检测》知识点速记 Markdown（数据源：data/jiancai-core.js + jiancai-1~4.js + jiancai-knowledge.js）
 * 用法：node scripts/export-knowledge-doc.js
 */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
global.window = {};
["jiancai-core.js", "jiancai-1.js", "jiancai-2.js", "jiancai-3.js", "jiancai-4.js", "jiancai-knowledge.js"].forEach((f) => {
  require(path.join(root, "data", f));
});

const BANK = global.window.JIANCAI_BANK;
const KN = global.window.JIANCAI_KNOWLEDGE;
const TYPE_NAME = { judge: "判断题", single: "单选题", multi: "多选题", fill: "填空题", short: "简答题", calc: "计算题" };
const TYPE_ORDER = ["judge", "single", "multi", "fill", "short", "calc"];

const qs = BANK.questions;
const typeCount = {};
qs.forEach((q) => { typeCount[q.type] = (typeCount[q.type] || 0) + 1; });
const typeLine = TYPE_ORDER.filter((t) => typeCount[t]).map((t) => `${TYPE_NAME[t]} ${typeCount[t]} 题`).join("、");

let md = `# 建筑材料与检测 · 知识点速记\n\n`;
md += `> 课程：学习通《建筑材料与检测》（7 章 19 节）  \n`;
md += `> 题库：共 ${qs.length} 题（${typeLine}），按 7 个章节分类  \n`;
md += `> 更新日期：${BANK.meta.updated}  \n\n`;
md += `## 题库概况\n\n`;
md += `| 章节 | 分类 id | 题量 | 知识点条数 |\n| --- | --- | ---: | ---: |\n`;
BANK.categories.forEach((c) => {
  const n = qs.filter((q) => q.cat === c.id).length;
  const k = (KN[c.id] || []).length;
  md += `| ${c.name} | \`${c.id}\` | ${n} | ${k} |\n`;
});
md += `\n**说明：**${BANK.meta.notice}\n\n`;
md += `**使用建议：**先过一遍下方知识点，再用小程序里的“章节练习”逐章刷题巩固；错题会自动进入错题本，重做答对后自动移出。填空题、简答题、计算题在练习中采用“查看参考答案 → 自评对错”的方式作答。\n\n`;
md += `---\n\n## 知识点速记\n\n`;

BANK.categories.forEach((c, ci) => {
  const pts = KN[c.id] || [];
  if (!pts.length) return;
  md += `### ${ci + 1}. ${c.name}（${pts.length} 条）\n\n`;
  md += `_${c.desc}_\n\n`;
  pts.forEach((p, i) => {
    md += `**${i + 1}. ${p.t}**\n\n${p.c}\n\n`;
  });
});

const outDir = path.join(root, "docs");
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, "建筑材料与检测-知识点速记.md");
fs.writeFileSync(outFile, md, "utf8");
console.log("written:", outFile, "bytes:", Buffer.byteLength(md), "questions:", qs.length, "points:", Object.values(KN).reduce((a, b) => a + b.length, 0));