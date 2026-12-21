// Uji alur lengkap Klinik Cinta dengan Playwright.
// Panggilan RPC Supabase ditiru di memori (logikanya sama dengan supabase/migrations).
//
// Jalankan:  python3 -m http.server 8765   (di folder repo, terminal lain)
//            node tests/e2e.mjs [folder-output]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const { QUESTIONS, isMulti } = await import(new URL('../js/questions.js', import.meta.url));
const { computeResult, normalizeAnswers } = await import(new URL('../js/score.js', import.meta.url));

const BASE = process.env.BASE_URL || 'http://localhost:8765/';
const OUT = path.resolve(process.argv[2] || 'test-output');
fs.mkdirSync(OUT, { recursive: true });

const db = new Map();
const errors = [];

function fail(status, message) {
  return { status, body: JSON.stringify({ code: 'P0001', message }) };
}

// Versi 2: bitmask 1..15. Versi 1: indeks 0..5. Sama dengan private.parse_answers.
function validAnswers(arr, len, version) {
  const [min, max] = version >= 2 ? [1, 15] : [0, 5];
  return Array.isArray(arr) && arr.length === len && arr.every((x) => Number.isInteger(x) && x >= min && x <= max);
}

function view(t) {
  const done = !!t.completed_at;
  return {
    id: t.id,
    creator_name: t.creator_name,
    partner_hint: t.partner_hint,
    quiz_version: t.quiz_version,
    question_count: t.creator_answers.length,
    created_at: t.created_at,
    completed: done,
    completed_at: t.completed_at,
    partner_name: t.partner_name,
    creator_answers: done ? t.creator_answers : null,
    partner_answers: done ? t.partner_answers : null,
  };
}

function handleRpc(fn, args) {
  if (fn === 'create_couple_test') {
    const name = String(args.p_creator_name || '').trim();
    if (!name || name.length > 40) return fail(400, 'invalid_name');
    if (!Array.isArray(args.p_answers) || args.p_answers.length < 5 || args.p_answers.length > 50) return fail(400, 'invalid_answers');
    if (!validAnswers(args.p_answers, args.p_answers.length, args.p_quiz_version)) return fail(400, 'invalid_answers');
    const id = Math.random().toString(36).slice(2, 10).replace(/[01lio]/g, 'x');
    db.set(id, {
      id,
      creator_name: name,
      partner_hint: (args.p_partner_hint || '').trim() || null,
      creator_answers: args.p_answers,
      quiz_version: args.p_quiz_version,
      created_at: new Date().toISOString(),
      completed_at: null,
      partner_name: null,
      partner_answers: null,
    });
    return { status: 200, body: JSON.stringify(id) };
  }
  if (fn === 'get_couple_test') {
    const t = db.get(args.p_id);
    return { status: 200, body: JSON.stringify(t ? view(t) : null) };
  }
  if (fn === 'submit_partner_answers') {
    const t = db.get(args.p_id);
    if (!t) return fail(404, 'not_found');
    if (t.completed_at) return fail(400, 'already_completed');
    const name = String(args.p_partner_name || '').trim();
    if (!name || name.length > 40) return fail(400, 'invalid_name');
    if (!validAnswers(args.p_answers, t.creator_answers.length, t.quiz_version)) return fail(400, 'invalid_answers');
    t.partner_name = name;
    t.partner_answers = args.p_answers;
    t.completed_at = new Date().toISOString();
    return { status: 200, body: JSON.stringify(view(t)) };
  }
  return fail(404, 'unknown');
}

async function mockSupabase(context) {
  await context.route('**/rest/v1/rpc/*', async (route) => {
    const req = route.request();
    if (!req.headers().apikey) return route.fulfill({ status: 401, body: '{"message":"no apikey"}' });
    const fn = new URL(req.url()).pathname.split('/').pop();
    const res = handleRpc(fn, req.postDataJSON() || {});
    await new Promise((r) => setTimeout(r, 150));
    await route.fulfill({ status: res.status, contentType: 'application/json', body: res.body });
  });
}

async function noSideScroll(page, label) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (over > 1) throw new Error(`${label}: halaman melebar ${over}px ke samping`);
}

function watch(page, label) {
  page.on('pageerror', (e) => errors.push(`[${label}] pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`[${label}] console: ${m.text()}`);
  });
}

const toMask = (ks) => ks.reduce((m, k) => m | (1 << k), 0);

// Centang pilihan sampai sama dengan `want` (soal pilihan ganda), lalu Lanjut.
async function setPicks(page, want, useKeyboard) {
  const opts = page.locator('.q-card .opt');
  for (let k = 0; k < 4; k += 1) {
    const on = (await opts.nth(k).getAttribute('aria-pressed')) === 'true';
    if (on !== want.includes(k)) {
      if (useKeyboard) await page.keyboard.press(String(k + 1));
      else await opts.nth(k).click();
    }
  }
}

async function answerAll(page, pattern, { useKeyboard = false } = {}) {
  const prefix = useKeyboard ? 'desktop' : 'mobile';
  for (let i = 0; i < 25; i += 1) {
    await page.waitForSelector(`.progress-count:text("${i + 1}/25")`);
    await page.waitForSelector('.q-card .opt');
    const want = pattern[i];
    const kb = useKeyboard && i % 2 === 0;
    const multi = await page.locator('.q-card.is-multi').count();
    if (multi !== (isMulti(QUESTIONS[i]) ? 1 : 0)) throw new Error(`Soal ${i + 1}: jenis soal salah`);

    if (!multi) {
      if (want.length !== 1) throw new Error(`Pola soal skala ${i + 1} harus satu jawaban`);
      if (kb) await page.keyboard.press(String(want[0] + 1));
      else await page.locator('.q-card .opt').nth(want[0]).click();
      if (i === 6) {
        await page.waitForTimeout(260);
        await page.screenshot({ path: path.join(OUT, `${prefix}-quiz-selected.png`) });
      }
      continue;
    }

    const next = page.locator('.q-next-btn');
    if (i === 0 && !useKeyboard) {
      // Tanpa centang, Lanjut tidak bisa ditekan. Centang lalu hapus centang juga harus jalan.
      await setPicks(page, [], false);
      if (!(await next.isDisabled())) throw new Error('Tombol Lanjut aktif padahal belum ada yang dicentang');
      await page.locator('.q-card .opt').nth(1).click();
      if (await next.isDisabled()) throw new Error('Tombol Lanjut tidak aktif setelah mencentang');
      await page.locator('.q-card .opt').nth(1).click();
      if (!(await next.isDisabled())) throw new Error('Hapus centang tidak bekerja');
    }
    await setPicks(page, want, kb);
    const count = await page.locator('.q-count').textContent();
    if (!count.startsWith(String(want.length))) throw new Error(`Soal ${i + 1}: jumlah centang tertulis "${count}"`);
    if (i === 3) {
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(OUT, `${prefix}-quiz-multi.png`) });
    }
    if (kb) await page.keyboard.press('Enter');
    else await next.click();
  }
}

// Satu array per soal: indeks pilihan yang dicentang. Soal skala hanya satu.
const creatorPattern = [
  [0, 3], [0, 2], [2], [1, 2], [1], [1], [1], [2], [0], [2], [1], [0, 3], [1],
  [0, 1], [1], [1], [1], [1], [3], [1, 3], [0, 2], [2], [0, 1, 2], [1], [0, 1, 3],
];
const partnerPattern = [
  [0], [0, 2], [1], [1, 3], [1], [1], [2], [2], [1], [2], [1, 2], [2], [2],
  [1], [1], [0], [1], [1], [3], [1], [0, 2], [3], [2], [1], [0, 3],
];
const expectedScore = computeResult(creatorPattern.map(toMask), partnerPattern.map(toMask)).score;

async function downloadPdf(page, name) {
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 60000 }),
    page.getByRole('button', { name: 'Unduh PDF' }).click(),
  ]);
  const pdfPath = path.join(OUT, name || (await download.suggestedFilename()));
  await download.saveAs(pdfPath);
  return pdfPath;
}

function seed(t) {
  db.set(t.id, {
    partner_hint: null,
    created_at: new Date(Date.now() - 86400000).toISOString(),
    completed_at: new Date().toISOString(),
    ...t,
  });
}

const browser = await chromium.launch();
try {
  // ---------- User 1 di HP ----------
  const mobileCtx = await browser.newContext({ ...devices['iPhone 13'], locale: 'id-ID' });
  await mockSupabase(mobileCtx);
  const m = await mobileCtx.newPage();
  watch(m, 'user1');
  await m.goto(BASE);
  await m.waitForTimeout(2800);
  await m.screenshot({ path: path.join(OUT, 'mobile-home.png'), fullPage: true });
  await noSideScroll(m, 'beranda HP');

  await m.getByRole('button', { name: 'Mulai pemeriksaan' }).click();
  await m.getByRole('button', { name: 'Mulai kuis' }).click(); // tanpa nama -> error
  if (!(await m.locator('#name-error').isVisible())) throw new Error('Pesan error nama kosong tidak muncul');
  await m.fill('input[name=name]', 'Arya');
  await m.fill('input[name=partner]', 'Sinta');
  await m.screenshot({ path: path.join(OUT, 'mobile-name.png') });
  await m.getByRole('button', { name: 'Mulai kuis' }).click();
  await m.waitForSelector('.q-card');
  await m.waitForTimeout(500);
  await m.screenshot({ path: path.join(OUT, 'mobile-quiz-first.png') });

  // Uji tombol kembali + lanjut dari draft
  await m.locator('.q-card .opt').nth(0).click();
  await m.locator('.q-next-btn').click();
  await m.waitForSelector('.progress-count:text("2/25")');
  await m.click('[data-action=quiz-back]');
  await m.waitForSelector('.progress-count:text("1/25")');
  if (!(await m.locator('.opt.is-selected').count())) throw new Error('Jawaban sebelumnya tidak tersimpan saat kembali');
  await m.reload();
  await m.getByRole('button', { name: 'Mulai pemeriksaan' }).click();
  await m.getByRole('button', { name: /Lanjutkan dari soal/ }).click();
  await m.waitForSelector('.progress-count:text("1/25")');

  await answerAll(m, creatorPattern);
  await m.waitForSelector('.share-sheet');
  await m.waitForTimeout(600);
  await m.screenshot({ path: path.join(OUT, 'mobile-share.png'), fullPage: true });
  await noSideScroll(m, 'layar share HP');
  const link = await m.inputValue('#share-link');
  console.log('Link untuk pasangan:', link);
  if (!/\?id=[a-z0-9]+$/.test(link)) throw new Error(`Link tidak valid: ${link}`);

  // Pasangan belum menjawab -> layar menunggu
  await m.goto(link);
  await m.waitForSelector('.waiting-sheet');
  await m.waitForTimeout(500);
  await m.screenshot({ path: path.join(OUT, 'mobile-waiting.png'), fullPage: true });
  await noSideScroll(m, 'layar menunggu HP');

  // ---------- User 2 di laptop ----------
  const deskCtx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'id-ID', acceptDownloads: true });
  await mockSupabase(deskCtx);
  const d = await deskCtx.newPage();
  watch(d, 'user2');
  await d.goto(BASE);
  await d.waitForTimeout(2800);
  await d.screenshot({ path: path.join(OUT, 'desktop-home.png'), fullPage: true });
  await d.goto(link);
  await d.waitForSelector('.invite-sheet');
  await d.waitForTimeout(500);
  await d.screenshot({ path: path.join(OUT, 'desktop-invite.png'), fullPage: true });
  await d.getByRole('button', { name: 'Mulai jawab' }).click();
  const prefilled = await d.inputValue('input[name=name]');
  if (prefilled !== 'Sinta') throw new Error(`Nama pasangan tidak terisi otomatis: "${prefilled}"`);
  await d.getByRole('button', { name: 'Mulai kuis' }).click();
  await d.waitForSelector('.q-card');
  await d.waitForTimeout(500);
  await d.screenshot({ path: path.join(OUT, 'desktop-quiz.png') });
  await answerAll(d, partnerPattern, { useKeyboard: true });
  await d.waitForSelector('.lab');
  await d.waitForTimeout(2600);
  await d.screenshot({ path: path.join(OUT, 'desktop-result.png'), fullPage: true });
  const score = await d.locator('.gauge-num .num').textContent();
  console.log('Skor yang tampil:', score, '(perhitungan uji:', expectedScore + ')');
  if (Number(score) !== expectedScore) throw new Error(`Skor ${score} tidak sama dengan perhitungan ${expectedScore}`);
  const sharedHearts = await d.locator('.ans-row.is-mirip .pick.is-shared').count();
  if (!sharedHearts) throw new Error('Tanda hati pilihan yang sama tidak muncul');
  await d.locator('.ans-group').nth(1).evaluate((el) => (el.open = true));
  await d.locator('.ans-group').nth(1).screenshot({ path: path.join(OUT, 'desktop-answers-multi.png') });

  // Unduh PDF
  const pdfPath = await downloadPdf(d);
  console.log('PDF tersimpan:', pdfPath, fs.statSync(pdfPath).size, 'byte');

  // Kirim ulang harus ditolak (sudah selesai) -> buka link menampilkan hasil
  const again = await deskCtx.newPage();
  watch(again, 'user2-again');
  await again.goto(link);
  await again.waitForSelector('.lab');
  await again.close();

  // ---------- User 1 membuka link lagi -> hasil ----------
  await m.goto(link);
  await m.waitForSelector('.lab');
  await m.waitForTimeout(2600);
  await m.screenshot({ path: path.join(OUT, 'mobile-result.png'), fullPage: true });
  await m.screenshot({ path: path.join(OUT, 'mobile-result-top.png') });
  await noSideScroll(m, 'layar hasil HP');

  // ---------- iPad ----------
  const padCtx = await browser.newContext({ ...devices['iPad (gen 7)'], locale: 'id-ID' });
  await mockSupabase(padCtx);
  const p = await padCtx.newPage();
  watch(p, 'ipad');
  await p.goto(link);
  await p.waitForSelector('.lab');
  await p.waitForTimeout(2600);
  await p.screenshot({ path: path.join(OUT, 'ipad-result.png'), fullPage: true });

  // ---------- Tes lama versi 1 tetap bisa dibuka ----------
  const v1Creator = creatorPattern.map((ks) => ks[0]);
  const v1Partner = partnerPattern.map((ks) => ks[0]);
  seed({ id: 'versilama1', creator_name: 'Dimas', partner_name: 'Laras', quiz_version: 1, creator_answers: v1Creator, partner_answers: v1Partner });
  await p.goto(`${BASE}?id=versilama1`);
  await p.waitForSelector('.lab');
  await p.waitForTimeout(2300);
  const v1Score = Number(await p.locator('.gauge-num .num').textContent());
  const v1Expected = computeResult(normalizeAnswers(v1Creator, 1), normalizeAnswers(v1Partner, 1)).score;
  console.log('Tes versi 1, skor:', v1Score, '(perhitungan uji:', v1Expected + ')');
  if (v1Score !== v1Expected) throw new Error('Skor tes versi 1 salah');

  // ---------- PDF kasus terberat: nama panjang + banyak centang ----------
  seed({
    id: 'pdfberat22',
    creator_name: 'Bartholomeus Alexander Wicaksono Putra',
    partner_name: 'Anastasia Kusumawardhani Prameswari',
    quiz_version: 2,
    creator_answers: QUESTIONS.map((q) => (isMulti(q) ? 15 : 1)),
    partner_answers: QUESTIONS.map((q, i) => (isMulti(q) ? [7, 14, 11, 13][i % 4] : 2)),
  });
  await d.goto(`${BASE}?id=pdfberat22`);
  await d.waitForSelector('.lab');
  await d.waitForTimeout(2300);
  await noSideScroll(d, 'hasil kasus terberat');
  const heavyPdf = await downloadPdf(d, 'pdf-terberat.pdf');
  console.log('PDF terberat:', heavyPdf, fs.statSync(heavyPdf).size, 'byte');

  // ---------- Link tidak ditemukan ----------
  await p.goto(`${BASE}?id=tidakada1`);
  await p.waitForSelector('.center-sheet');
  await p.screenshot({ path: path.join(OUT, 'ipad-notfound.png') });
} finally {
  await browser.close();
}

if (errors.length) {
  console.error('Kesalahan di browser:\n' + errors.join('\n'));
  process.exit(1);
}
console.log('Semua langkah lulus. Screenshot di', OUT);
