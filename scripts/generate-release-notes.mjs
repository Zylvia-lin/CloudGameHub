import { execSync } from 'node:child_process';
import fs from 'node:fs';

function run(cmd) {
  try {
    return execSync(cmd, { encoding: 'utf-8' }).trim();
  } catch {
    return '';
  }
}

const currentTag = process.env.CURRENT_TAG || '';
const allTags = run('git tag --sort=-creatordate')
  .split(/\r?\n/)
  .map((t) => t.trim())
  .filter(Boolean);

const prevTag = allTags.find((t) => t !== currentTag) || '';
const range = prevTag ? `${prevTag}..HEAD` : 'HEAD';

const rawLog = run(`git log ${range} --no-merges --pretty=format:"%s (%h)"`);
const commits = rawLog
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter(Boolean);

const features = [];
const fixes = [];
const others = [];

for (const line of commits) {
  if (/^(feat(\(.+\))?:|✨|新增|添加)/i.test(line)) {
    features.push(`- ${line.replace(/^feat(\(.+\))?:\s*/i, '')}`);
  } else if (/^(fix(\(.+\))?:|🐛|修复|bug)/i.test(line)) {
    fixes.push(`- ${line.replace(/^fix(\(.+\))?:\s*/i, '')}`);
  } else {
    others.push(`- ${line.replace(/^(chore|refactor|docs|perf|style|build|ci)(\(.+\))?:\s*/i, '')}`);
  }
}

const sections = [];
sections.push(`# CloudGame Hub ${currentTag || '新版本'} 更新日志`);
sections.push('');

sections.push('## ✨ 新增功能');
if (features.length > 0) {
  sections.push(...features);
} else {
  sections.push('- 本次版本无新增功能');
}
sections.push('');

sections.push('## 🐛 Bug 修复');
if (fixes.length > 0) {
  sections.push(...fixes);
} else {
  sections.push('- 本次版本无 Bug 修复记录');
}
sections.push('');

if (others.length > 0) {
  sections.push('## 🔧 其他优化与维护');
  sections.push(...others);
  sections.push('');
}

const output = sections.join('\n');
fs.writeFileSync('release-notes.md', output, 'utf-8');
console.log(output);
