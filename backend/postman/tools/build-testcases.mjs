#!/usr/bin/env node
// Tạo bảng test case (Markdown) từ collection và các file JSON kết quả chạy.
// Không cần cài thêm gói nào (Node 18+).
//
//   Một lượt:     node tools/build-testcases.mjs reports/main.json reports/ai-off.json
//   Nhiều lượt:   node tools/build-testcases.mjs --run "Lượt 1" reports/run1-main.json reports/run1-ai-off.json \
//                                                --run "Lượt 2" reports/run2-main.json reports/run2-ai-off.json
//   Tùy chọn:     --out <file.md> (mặc định test-cases.md), --collection <file>, --notes <file>
//                 (mặc định fix-notes.json: nguyên nhân/cách sửa của test case đã sửa giữa các lượt),
//                 --run-note "<ghi chú>" (gắn vào lượt --run đứng trước, ví dụ lần chạy bị loại và lý do)
//
// - Thông tin test case (Mã TC, Nhóm, API, Mô tả, Dữ liệu vào, Kết quả mong đợi) đọc từ phần mô tả của từng
//   request "TC-..." trong collection.
// - Cột "Kết quả thực tế" và "Đạt/Không đạt" của mỗi lượt lấy từ file kết quả của lượt đó (Postman CLI hoặc
//   newman, --reporters json). Trong một lượt, file sau ghi đè file trước cho cùng một test case.
// - Lượt không có file kết quả: hai cột đó để trống.
import { readFileSync, writeFileSync, statSync, existsSync } from 'node:fs';
import { dirname, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const args = process.argv.slice(2);
let out = resolve(ROOT, 'test-cases.md');
let collectionPath = resolve(ROOT, 'dropship-assistant.postman_collection.json');
let notesPath = resolve(ROOT, 'fix-notes.json');
const runs = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--out') out = resolve(args[++i]);
  else if (args[i] === '--collection') collectionPath = resolve(args[++i]);
  else if (args[i] === '--notes') notesPath = resolve(args[++i]);
  else if (args[i] === '--run') runs.push({ label: args[++i], files: [], notes: [] });
  else if (args[i] === '--run-note') {
    if (!runs.length) runs.push({ label: 'Lượt 1', files: [], notes: [] });
    runs[runs.length - 1].notes.push(args[++i]);
  } else {
    if (!runs.length) runs.push({ label: 'Lượt 1', files: [], notes: [] });
    runs[runs.length - 1].files.push(resolve(args[i]));
  }
}

const GROUP_ORDER = ['Xác thực', 'Kho sản phẩm', 'Sản phẩm', 'Nhà cung cấp', 'Nguồn hàng', 'Phân tích AI',
  'Nội dung AI', 'Tuân thủ', 'Tài chính', 'Báo cáo', 'Quản trị', 'Thông tin cá nhân', 'Chatbot'];

// ---------------------------------------------------------------- đọc collection
const collection = JSON.parse(readFileSync(collectionPath, 'utf8'));
const cases = [];
(function walk(items) {
  for (const it of items) {
    if (it.item) { walk(it.item); continue; }
    if (!it.name.startsWith('TC-')) continue;
    const desc = typeof it.request.description === 'string' ? it.request.description : (it.request.description || {}).content || '';
    const field = (label) => {
      const line = desc.split('\n').find((l) => l.startsWith(label + ':'));
      return line ? line.slice(label.length + 1).trim() : '';
    };
    cases.push({
      name: it.name, id: field('Mã TC'), group: field('Nhóm'), api: field('API'), title: field('Mô tả'),
      input: field('Dữ liệu vào'), expect: field('Kết quả mong đợi'),
    });
  }
})(collection.item);
const notes = existsSync(notesPath) ? JSON.parse(readFileSync(notesPath, 'utf8')) : [];

// ---------------------------------------------------------------- đọc kết quả chạy
const esc = (s) => String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
const short = (s, n = 220) => (s && s.length > n ? s.slice(0, n - 1) + '…' : s);

function readRun(run) {
  const results = new Map();
  const setupProblems = [];
  const info = [];
  for (const file of run.files) {
    const r = JSON.parse(readFileSync(file, 'utf8')).run;
    const started = r.timings && r.timings.started ? new Date(r.timings.started) : statSync(file).mtime;
    info.push(`${basename(file)} (${started.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })})`);
    for (const ex of r.executions || []) {
      const name = (ex.requestExecuted || ex.item || {}).name;
      if (!name) continue;
      const code = ex.response ? ex.response.code : null;
      let errorCode = '';
      try {
        const s = ex.response && ex.response.stream;
        const buf = s && s.type === 'Buffer' ? Buffer.from(s.data) : null;
        if (buf && buf.length) { const j = JSON.parse(buf.toString('utf8')); if (j && typeof j.error === 'string') errorCode = j.error; }
      } catch { /* body không phải JSON */ }
      // Postman CLI: tests[{name,status,error}]; newman: assertions[{assertion,error,skipped}]
      const checks = (ex.tests || []).map((x) => ({ name: x.name, failed: x.status === 'failed', msg: x.error && x.error.message }))
        .concat((ex.assertions || []).map((x) => ({ name: x.assertion, failed: !!x.error, msg: x.error && x.error.message })));
      const reqErrors = (ex.errors || []).map((e) => e.message).concat(ex.requestError ? [ex.requestError.message] : []);
      const failed = checks.filter((c) => c.failed);
      const res = { code, errorCode, failed, reqErrors, total: checks.length };
      if (name.startsWith('TC-')) results.set(name, res);
      else if (failed.length || reqErrors.length) setupProblems.push({ name, r: res });
    }
  }
  return { ...run, results, setupProblems, info };
}

function actual(r) {
  if (!r) return { text: '', verdict: '' };
  let text = r.code ? `HTTP ${r.code}${r.errorCode ? ' ' + r.errorCode : ''}` : 'Không nhận được phản hồi';
  const problems = r.reqErrors.map((m) => 'Lỗi kết nối: ' + m).concat(r.failed.map((f) => `${f.name}${f.msg ? ': ' + f.msg : ''}`));
  if (problems.length) text += ' — Sai: ' + short(problems.join('; '));
  const ok = r.code && !problems.length && r.total > 0;
  return { text, verdict: ok ? 'Đạt' : 'Không đạt' };
}

const R = runs.length ? runs.map(readRun) : [{ label: 'Lượt 1', files: [], results: new Map(), setupProblems: [], info: [] }];
const rows = cases.map((c) => ({ ...c, per: R.map((run) => actual(run.results.get(c.name))) }));
const groups = [...GROUP_ORDER, ...new Set(rows.map((r) => r.group).filter((g) => !GROUP_ORDER.includes(g)))];
const multi = R.length > 1;
const col = (base, run) => (multi ? `${base} (${run.label})` : base);

// ---------------------------------------------------------------- Markdown
const md = [];
md.push('# Bảng test case kiểm thử tích hợp – AI Dropship Assistant');
md.push('');
md.push('- Phạm vi: 60 Public API theo API Contract V2.15 (V2.9 thêm #59, #60 thông tin cá nhân, nhóm "Thông tin cá nhân"; V2.13 thêm #61; V2.15 thêm #62–#64 chatbot, nhóm "Chatbot") cùng các API đã bỏ #8, #10, #11, #48; 5 Internal API được kiểm gián tiếp qua #17, #19, #25, #61, #62.');
md.push('- Lượt chạy trước khi có V2.9 không có kết quả cho nhóm "Thông tin cá nhân", trước V2.15 không có kết quả cho nhóm "Chatbot" (hiện là "chưa chạy").');
md.push('- Công cụ: Postman collection `dropship-assistant.postman_collection.json`, chạy bằng Postman CLI hoặc newman.');
for (const run of R) {
  md.push(run.info.length
    ? `- ${run.label}: kết quả lấy từ ${run.info.join('; ')}.`
    : `- ${run.label}: **chưa có file kết quả**, cột kết quả để trống.`);
  for (const note of run.notes || []) md.push(`  - ${note}`);
}
md.push('- "Không đạt" kèm mô tả assertion sai; test case không có trong file kết quả của lượt đó để trống (chưa chạy).');
md.push('');

// Tổng hợp trước để người đọc báo cáo thấy ngay
md.push('## Tổng hợp');
md.push('');
md.push(`| Nhóm chức năng | Số test case | ${R.map((run) => `${col('Đạt', run)} | ${col('Không đạt', run)} | ${col('Chưa chạy', run)}`).join(' | ')} |`);
md.push(`|---|--:|${R.map(() => '--:|--:|--:').join('|')}|`);
const totals = R.map(() => ({ pass: 0, fail: 0, none: 0 }));
let totalCases = 0;
for (const g of groups) {
  const list = rows.filter((r) => r.group === g);
  if (!list.length) continue;
  totalCases += list.length;
  const cells = R.map((run, k) => {
    const pass = list.filter((r) => r.per[k].verdict === 'Đạt').length;
    const fail = list.filter((r) => r.per[k].verdict === 'Không đạt').length;
    const none = list.length - pass - fail;
    totals[k].pass += pass; totals[k].fail += fail; totals[k].none += none;
    return `${pass} | ${fail} | ${none}`;
  });
  md.push(`| ${g} | ${list.length} | ${cells.join(' | ')} |`);
}
md.push(`| **Tổng** | **${totalCases}** | ${totals.map((t) => `**${t.pass}** | **${t.fail}** | **${t.none}**`).join(' | ')} |`);
md.push('');
for (let k = 0; k < R.length; k++) {
  const run = totals[k].pass + totals[k].fail;
  if (run) md.push(`- ${R[k].label}: đã chạy ${run}/${totalCases}, đạt ${totals[k].pass}, không đạt ${totals[k].fail} (tỷ lệ đạt ${(totals[k].pass / run * 100).toFixed(2)}%).`);
}
md.push('');

// Lỗi phát hiện và đã sửa
const noted = notes.filter((n) => rows.some((r) => r.id === n.tc));
if (noted.length) {
  md.push('## Lỗi phát hiện và đã sửa');
  md.push('');
  md.push(`| Mã TC | API | Mô tả | ${R.map((run) => col('Kết quả', run)).join(' | ')} | Nguyên nhân | Cách sửa |`);
  md.push(`|---|---|---|${R.map(() => '---').join('|')}|---|---|`);
  for (const n of noted) {
    const r = rows.find((x) => x.id === n.tc);
    md.push(`| ${esc(r.id)} | ${esc(r.api)} | ${esc(r.title)} | ${r.per.map((p) => esc(p.verdict ? `${p.verdict}: ${p.text}` : 'Chưa chạy')).join(' | ')} | ${esc(n.cause)} | ${esc(n.fix)} |`);
  }
  md.push('');
}

// Bảng chi tiết theo nhóm
for (const g of groups) {
  const list = rows.filter((r) => r.group === g);
  if (!list.length) continue;
  md.push(`## ${g}`);
  md.push('');
  md.push(`| Mã TC | Nhóm chức năng | API | Mô tả | Dữ liệu vào | Kết quả mong đợi | ${R.map((run) => `${col('Kết quả thực tế', run)} | ${col('Đạt/Không đạt', run)}`).join(' | ')} |`);
  md.push(`|---|---|---|---|---|---|${R.map(() => '---|---').join('|')}|`);
  for (const r of list) {
    md.push(`| ${esc(r.id)} | ${esc(r.group)} | ${esc(r.api)} | ${esc(r.title)} | ${esc(r.input)} | ${esc(r.expect)} | ${r.per.map((p) => `${esc(p.text)} | ${esc(p.verdict)}`).join(' | ')} |`);
  }
  md.push('');
}

for (let k = 0; k < R.length; k++) {
  const fails = rows.filter((r) => r.per[k].verdict === 'Không đạt');
  if (fails.length) {
    md.push(`## Test case không đạt – ${R[k].label}`);
    md.push('');
    for (const r of fails) md.push(`- **${r.id}** (${r.api}) ${r.title}: ${esc(r.per[k].text)}`);
    md.push('');
  }
  if (R[k].setupProblems.length) {
    md.push(`## Bước chuẩn bị/dọn dữ liệu bị lỗi – ${R[k].label}`);
    md.push('');
    md.push('Các bước này không phải test case nhưng lỗi ở đây làm các test case phía sau sai theo.');
    md.push('');
    for (const p of R[k].setupProblems) {
      const why = p.r.reqErrors.concat(p.r.failed.map((f) => `${f.name}${f.msg ? ': ' + f.msg : ''}`)).join('; ');
      md.push(`- ${esc(p.name)} (HTTP ${p.r.code || '—'}): ${esc(short(why))}`);
    }
    md.push('');
  }
}

writeFileSync(out, md.join('\n'), 'utf8');
console.log(`Đã ghi ${out}: ${totalCases} test case. ` + R.map((run, k) => `${run.label}: đạt ${totals[k].pass}, không đạt ${totals[k].fail}, chưa chạy ${totals[k].none}`).join('; '));
