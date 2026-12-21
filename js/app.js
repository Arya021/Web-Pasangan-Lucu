import { QUESTIONS, ASPECTS, QUIZ_VERSION, isMulti } from './questions.js';
import { computeResult, normalizeAnswers, picks, isAnswered } from './score.js';
import { createTest, getTest, submitPartner } from './api.js';
import { mascot, logoMark, ekgLine, heartGauge, gaugeLevel, icon, heartMini } from './art.js';

const app = document.getElementById('app');
const TOTAL = QUESTIONS.length;
const ASPECT_BY_ID = Object.fromEntries(ASPECTS.map((a) => [a.id, a]));
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const state = {
  screen: 'home',
  mode: 'creator', // 'creator' | 'partner'
  test: null, // data tes dari server (untuk partner / hasil)
  name: '',
  partnerHint: '',
  answers: [],
  index: 0,
  pdfBlob: null,
};

let pollTimer = null;
let advancing = false;
let errorRetry = null;

/* ---------- utilitas ---------- */

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const store = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v ? JSON.parse(v) : fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* mode privat: abaikan */
    }
  },
  remove(key) {
    try {
      localStorage.removeItem(key);
    } catch {
      /* abaikan */
    }
  },
};

const baseUrl = () => location.origin + location.pathname;
const testLink = (id) => `${baseUrl()}?id=${encodeURIComponent(id)}`;
const createdList = () => store.get('kc_created', []);
const isCreator = (id) => createdList().some((e) => e.id === id);
function rememberCreated(entry) {
  const list = createdList().filter((e) => e.id !== entry.id);
  list.unshift(entry);
  store.set('kc_created', list.slice(0, 10));
}

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

const draftKey = () => `kc_draft_${state.mode === 'partner' ? state.test.id : 'baru'}`;
const loadDraft = () => {
  const d = store.get(draftKey(), null);
  return d && Array.isArray(d.answers) && d.answers.length && d.v === QUIZ_VERSION ? d : null;
};
const saveDraft = () =>
  store.set(draftKey(), {
    v: QUIZ_VERSION,
    answers: state.answers,
    index: state.index,
    name: state.name,
    partnerHint: state.partnerHint,
  });
const clearDraft = () => store.remove(draftKey());

let toastTimer;
function toast(message) {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
}

function stopPolling() {
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = null;
}

function show(screen, html, { focusHeading = true } = {}) {
  stopPolling();
  state.screen = screen;
  document.body.dataset.screen = screen;
  app.innerHTML = html;
  app.classList.remove('enter');
  void app.offsetWidth; // restart animasi masuk
  app.classList.add('enter');
  window.scrollTo({ top: 0 });
  if (focusHeading) {
    const h = app.querySelector('h1');
    if (h) {
      h.setAttribute('tabindex', '-1');
      h.focus({ preventScroll: true });
    }
  }
}

const topbar = () => `
  <header class="topbar wrap">
    <a class="brand" href="${esc(baseUrl())}">${logoMark()}<span>Klinik Cinta</span></a>
  </header>`;

const footer = () => `
  <footer class="foot wrap">
    <p>Klinik Cinta dibuat untuk seru-seruan berdua. Hasilnya bukan diagnosis profesional.</p>
  </footer>`;

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  toast('Link disalin');
}

const inviteText = (link, from) =>
  `Aku${from ? ` (${from})` : ''} baru isi tes kesehatan hubungan di Klinik Cinta. Sekarang giliranmu! Jawab 25 pertanyaan yang sama, nanti kita lihat seberapa kompak kita: ${link}`;

function shareBlock(link, text) {
  const wa = `https://wa.me/?text=${encodeURIComponent(text)}`;
  return `
    <div class="link-box">
      <label class="sr-only" for="share-link">Link tes</label>
      <input id="share-link" class="link-input" type="text" readonly value="${esc(link)}">
      <button class="btn btn-small" data-action="copy" data-text="${esc(link)}">${icon('copy')}<span>Salin</span></button>
    </div>
    <div class="share-actions">
      <a class="btn btn-primary btn-block" href="${esc(wa)}" target="_blank" rel="noopener">${icon('chatSend')}<span>Kirim lewat WhatsApp</span></a>
      ${
        navigator.share
          ? `<button class="btn btn-ghost btn-block" data-action="native-share" data-text="${esc(text)}" data-url="${esc(link)}">${icon('share')}<span>Bagikan ke aplikasi lain</span></button>`
          : ''
      }
    </div>`;
}

/* ---------- layar: beranda ---------- */

function renderHome() {
  state.mode = 'creator';
  state.test = null;
  const mine = createdList().slice(0, 3);
  show(
    'home',
    `
    ${topbar()}
    <main class="home wrap">
      <section class="hero">
        <div class="hero-copy">
          <h1 class="hero-title">Seberapa sehat hubungan kalian?</h1>
          <p class="lead">Jawab 25 pertanyaan tentang cara kamu ngobrol, percaya, bertengkar, dan bermimpi. Lalu kirim link ke pasanganmu. Dokter Degdeg akan membandingkan jawaban kalian.</p>
          <div class="cta-row">
            <button class="btn btn-primary btn-lg" data-action="start">Mulai pemeriksaan</button>
            <p class="cta-note">Sekitar 6 menit, gratis, tanpa daftar akun.</p>
          </div>
        </div>
        <div class="hero-art" aria-hidden="true">
          ${ekgLine({ className: 'hero-ekg' })}
          ${mascot({ className: 'hero-mascot' })}
          <div class="sample-card">
            <div class="sample-gauge">${heartGauge({ id: 'sample', score: 87, animate: !reduceMotion })}<span>87%</span></div>
            <div class="sample-text">
              <p class="sample-names">Raka &amp; Dinda</p>
              <p class="sample-tier">Pasangan Serasi</p>
              <div class="sample-bars"><i style="--w:92%"></i><i style="--w:74%"></i><i style="--w:85%"></i></div>
            </div>
          </div>
        </div>
      </section>

      <section class="steps" aria-labelledby="steps-title">
        <h2 id="steps-title" class="section-title">Cara kerjanya</h2>
        <ol class="step-list">
          <li class="step">
            <span class="step-num" aria-hidden="true">1</span>
            <h3>Kamu isi kuis</h3>
            <p>25 pertanyaan dalam 5 aspek hubungan. Di banyak soal kamu boleh pilih lebih dari satu jawaban.</p>
          </li>
          <li class="step">
            <span class="step-num" aria-hidden="true">2</span>
            <h3>Kirim link ke pasangan</h3>
            <p>Jawabanmu dikunci. Pasanganmu mengisi kuis yang sama tanpa bisa mengintip.</p>
          </li>
          <li class="step">
            <span class="step-num" aria-hidden="true">3</span>
            <h3>Lihat hasil lab cinta</h3>
            <p>Skor kecocokan, tanda vital tiap aspek, dan resep dari Dokter Degdeg. Bisa diunduh jadi PDF.</p>
          </li>
        </ol>
      </section>

      <section class="aspects-strip" aria-labelledby="aspects-title">
        <h2 id="aspects-title" class="section-title">Yang diperiksa</h2>
        <ul class="aspect-chips">
          ${ASPECTS.map((a) => `<li class="aspect-chip" data-aspect="${a.id}">${icon(a.icon)}<span>${a.name}</span></li>`).join('')}
        </ul>
      </section>

      ${
        mine.length
          ? `<section class="mine" aria-labelledby="mine-title">
              <h2 id="mine-title" class="section-title">Tes yang pernah kamu buat</h2>
              <ul class="mine-list">
                ${mine
                  .map(
                    (e) => `<li><a class="mine-item" href="?id=${esc(e.id)}">
                      <span><b>${esc(e.creatorName)}${e.partnerHint ? ` &amp; ${esc(e.partnerHint)}` : ''}</b>
                      <small>Dibuat ${esc(formatDate(e.createdAt))}</small></span>
                      <span class="mine-cta">Lihat status</span></a></li>`,
                  )
                  .join('')}
              </ul>
            </section>`
          : ''
      }
    </main>
    ${footer()}`,
    { focusHeading: false },
  );
}

/* ---------- layar: isi nama ---------- */

function renderNameForm() {
  const isPartner = state.mode === 'partner';
  const draft = loadDraft();
  const creator = isPartner ? state.test.creator_name : '';
  const nameValue = draft?.name || state.name || (isPartner ? state.test.partner_hint || '' : '');
  const partnerValue = draft?.partnerHint || state.partnerHint || '';

  show(
    'name',
    `
    ${topbar()}
    <main class="wrap narrow">
      <div class="sheet form-sheet">
        ${mascot({ mood: 'wink', className: 'form-mascot' })}
        <h1 class="sheet-title">${isPartner ? 'Halo! Siapa namamu?' : 'Kenalan dulu, yuk'}</h1>
        <p class="sheet-lead">${
          isPartner
            ? `Jawabanmu akan dibandingkan dengan jawaban ${esc(creator)}. Jawab sesuai dirimu, bukan menebak jawabannya.`
            : 'Nama kalian akan tampil di hasil lab dan PDF.'
        }</p>
        <form id="name-form" class="form" novalidate>
          <label class="field">
            <span class="field-label">Nama kamu</span>
            <input name="name" type="text" maxlength="40" autocomplete="given-name" required value="${esc(nameValue)}" placeholder="Misalnya: Raka">
          </label>
          ${
            isPartner
              ? ''
              : `<label class="field">
                  <span class="field-label">Nama pasangan <span class="optional">(boleh dikosongkan)</span></span>
                  <input name="partner" type="text" maxlength="40" autocomplete="off" value="${esc(partnerValue)}" placeholder="Misalnya: Dinda">
                </label>`
          }
          <p class="field-error" id="name-error" role="alert" hidden>Isi namamu dulu, ya.</p>
          <button class="btn btn-primary btn-lg btn-block" type="submit">${draft ? 'Mulai dari awal' : 'Mulai kuis'}</button>
          ${
            draft
              ? `<button class="btn btn-ghost btn-block" type="button" data-action="resume">Lanjutkan dari soal ${Math.min(draft.index + 1, TOTAL)}</button>`
              : ''
          }
        </form>
        <button class="link-btn" type="button" data-action="${isPartner ? 'partner-intro' : 'home'}">Kembali</button>
      </div>
    </main>`,
  );

  const form = document.getElementById('name-form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();
    if (!name) {
      const err = document.getElementById('name-error');
      err.hidden = false;
      form.querySelector('[name=name]').focus();
      return;
    }
    state.name = name;
    state.partnerHint = isPartner ? '' : String(data.get('partner') || '').trim();
    startQuiz({ resume: false });
  });
}

function startQuiz({ resume }) {
  const draft = resume ? loadDraft() : null;
  if (draft) {
    state.answers = draft.answers;
    state.index = Math.min(draft.index, TOTAL - 1);
    state.name = draft.name || state.name;
    state.partnerHint = draft.partnerHint || state.partnerHint;
  } else {
    state.answers = [];
    state.index = 0;
  }
  saveDraft();
  renderQuiz();
}

/* ---------- layar: kuis ---------- */

function renderQuiz() {
  show(
    'quiz',
    `
    <div class="quiz">
      <header class="quiz-top">
        <div class="wrap narrow quiz-top-inner">
          <button class="icon-btn" type="button" data-action="quiz-back" aria-label="Kembali ke soal sebelumnya">${icon('back')}</button>
          <div class="progress" role="progressbar" aria-label="Kemajuan kuis" aria-valuemin="0" aria-valuemax="${TOTAL}" aria-valuenow="0">
            <div class="progress-fill"><span class="progress-heart"></span></div>
          </div>
          <span class="progress-count" aria-hidden="true"></span>
        </div>
      </header>
      <main class="wrap narrow quiz-main">
        <div class="q-stage"></div>
        <p class="q-keys"></p>
      </main>
    </div>`,
    { focusHeading: false },
  );
  updateQuestion(0);
}

function updateQuestion(direction) {
  const i = state.index;
  const q = QUESTIONS[i];
  const aspect = ASPECT_BY_ID[q.aspect];
  const aspectNo = ASPECTS.indexOf(aspect) + 1;
  const multi = isMulti(q);
  const mask = state.answers[i] || 0;

  const progress = app.querySelector('.progress');
  progress.setAttribute('aria-valuenow', String(i));
  progress.setAttribute('aria-valuetext', `Soal ${i + 1} dari ${TOTAL}`);
  progress.style.setProperty('--p', `${(i / TOTAL) * 100}%`);
  app.querySelector('.progress-count').textContent = `${i + 1}/${TOTAL}`;

  const enter = reduceMotion ? '' : direction > 0 ? 'from-right' : direction < 0 ? 'from-left' : 'from-fade';
  app.querySelector('.q-stage').innerHTML = `
    <section class="q-card ${enter}${multi ? ' is-multi' : ''}" data-aspect="${aspect.id}" aria-labelledby="q-text">
      <p class="q-aspect">${icon(aspect.icon)}<span>${aspect.name}</span><span class="q-aspect-no">aspek ${aspectNo} dari ${ASPECTS.length}</span></p>
      <h1 class="q-text" id="q-text" tabindex="-1"><span class="sr-only">Soal ${i + 1} dari ${TOTAL}. </span>${esc(q.text)}</h1>
      ${multi ? `<p class="q-hint" id="q-hint"><span class="q-hint-boxes" aria-hidden="true"><i></i><i></i></span>Boleh pilih lebih dari satu</p>` : ''}
      <div class="q-options" role="group" aria-labelledby="q-text"${multi ? ' aria-describedby="q-hint"' : ''}>
        ${q.options
          .map((opt, k) => {
            const on = Boolean(mask & (1 << k));
            return `
          <button class="opt${on ? ' is-selected' : ''}" type="button" data-action="answer" data-k="${k}" aria-pressed="${on}">
            <span class="opt-key" aria-hidden="true">${'ABCD'[k]}</span>
            <span class="opt-text">${esc(opt)}</span>
            <span class="opt-check" aria-hidden="true">${icon('check')}</span>
          </button>`;
          })
          .join('')}
      </div>
      ${
        multi
          ? `<div class="q-next">
        <p class="q-count" aria-live="polite"></p>
        <button class="btn btn-primary btn-lg q-next-btn" type="button" data-action="quiz-next">${i === TOTAL - 1 ? 'Selesai' : 'Lanjut'}</button>
      </div>`
          : ''
      }
    </section>`;
  app.querySelector('.q-keys').textContent = multi
    ? 'Tombol 1 sampai 4 untuk mencentang, Enter untuk lanjut.'
    : 'Bisa juga pakai tombol 1 sampai 4 di keyboard.';
  syncOptions();
  if (direction !== 0) app.querySelector('.q-text').focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
}

// Samakan tampilan pilihan & tombol Lanjut dengan jawaban yang tersimpan.
function syncOptions() {
  const mask = state.answers[state.index] || 0;
  app.querySelectorAll('.opt').forEach((btn) => {
    const on = Boolean(mask & (1 << Number(btn.dataset.k)));
    btn.classList.toggle('is-selected', on);
    btn.setAttribute('aria-pressed', String(on));
  });
  const next = app.querySelector('.q-next-btn');
  if (next) {
    const n = picks(mask).length;
    next.disabled = n === 0;
    app.querySelector('.q-count').textContent = n ? `${n} pilihan dicentang` : 'Centang minimal satu pilihan';
  }
}

function advance() {
  if (state.index < TOTAL - 1) {
    state.index += 1;
    saveDraft();
    updateQuestion(1);
  } else {
    finishQuiz();
  }
}

function answer(k) {
  if (advancing || state.screen !== 'quiz') return;
  // Soal pilihan ganda: centang/hapus centang, lanjut lewat tombol.
  if (isMulti(QUESTIONS[state.index])) {
    state.answers[state.index] = (state.answers[state.index] || 0) ^ (1 << k);
    saveDraft();
    syncOptions();
    return;
  }
  // Soal skala: satu jawaban, langsung lanjut.
  state.answers[state.index] = 1 << k;
  saveDraft();
  syncOptions();
  advancing = true;
  setTimeout(
    () => {
      advancing = false;
      if (state.screen === 'quiz') advance();
    },
    reduceMotion ? 150 : 420,
  );
}

function quizNext() {
  if (advancing || state.screen !== 'quiz') return;
  if (!isAnswered(state.answers[state.index])) {
    toast('Centang minimal satu pilihan dulu');
    return;
  }
  advance();
}

function quizBack() {
  if (advancing) return;
  if (state.index > 0) {
    state.index -= 1;
    saveDraft();
    updateQuestion(-1);
  } else {
    renderNameForm();
  }
}

/* ---------- layar: proses & error ---------- */

function renderBusy(message) {
  show(
    'busy',
    `
    ${topbar()}
    <main class="wrap narrow busy" aria-busy="true">
      <div class="busy-art">${ekgLine({ className: 'busy-ekg' })}${mascot({ className: 'busy-mascot' })}</div>
      <h1 class="busy-title">${esc(message)}</h1>
    </main>`,
  );
}

function renderError(message, retry) {
  show(
    'error',
    `
    ${topbar()}
    <main class="wrap narrow">
      <div class="sheet center-sheet">
        ${mascot({ mood: 'sleepy', className: 'form-mascot' })}
        <h1 class="sheet-title">Pemeriksaan belum bisa dilanjutkan</h1>
        <p class="sheet-lead">${esc(message)}</p>
        <div class="stack">
          ${retry ? '<button class="btn btn-primary btn-block" data-action="retry">Coba lagi</button>' : ''}
          <a class="btn btn-ghost btn-block" href="${esc(baseUrl())}">Ke beranda</a>
        </div>
      </div>
    </main>`,
  );
  errorRetry = retry;
}

async function finishQuiz() {
  const missing = QUESTIONS.findIndex((_, i) => !isAnswered(state.answers[i]));
  if (missing !== -1) {
    state.index = missing;
    toast('Masih ada soal yang belum dijawab');
    renderQuiz();
    return;
  }

  if (state.mode === 'creator') {
    renderBusy('Mengunci jawabanmu…');
    try {
      const id = await createTest({
        creatorName: state.name,
        partnerHint: state.partnerHint,
        answers: state.answers,
        quizVersion: QUIZ_VERSION,
      });
      rememberCreated({
        id,
        creatorName: state.name,
        partnerHint: state.partnerHint,
        createdAt: new Date().toISOString(),
      });
      clearDraft();
      history.replaceState(null, '', `?id=${encodeURIComponent(id)}`);
      renderShare(id);
    } catch (err) {
      renderError(err.message, finishQuiz);
    }
  } else {
    renderBusy('Dokter Degdeg sedang membandingkan jawaban…');
    try {
      const [test] = await Promise.all([
        submitPartner({ id: state.test.id, partnerName: state.name, answers: state.answers }),
        new Promise((r) => setTimeout(r, reduceMotion ? 0 : 1200)),
      ]);
      clearDraft();
      state.test = test;
      renderResult(test);
    } catch (err) {
      if (err.code === 'already_completed') {
        clearDraft();
        toast(err.message);
        openTest(state.test.id);
        return;
      }
      renderError(err.message, finishQuiz);
    }
  }
}

/* ---------- layar: link untuk pasangan ---------- */

function renderShare(id) {
  const link = testLink(id);
  const partner = state.partnerHint || 'pasanganmu';
  show(
    'share',
    `
    ${topbar()}
    <main class="wrap narrow">
      <div class="sheet center-sheet share-sheet">
        <div class="sealed">${mascot({ mood: 'wink', className: 'form-mascot' })}<span class="seal">${icon('lockSmall')}</span></div>
        <h1 class="sheet-title">Jawabanmu sudah dikunci</h1>
        <p class="sheet-lead">Sekarang kirim link ini ke ${esc(partner)}. Hasil lab cinta muncul setelah dia selesai menjawab.</p>
        ${shareBlock(link, inviteText(link, state.name))}
        <p class="hint-box">Simpan link ini juga. Link yang sama dipakai untuk melihat hasil kalian nanti.</p>
        <button class="link-btn" data-action="status" data-id="${esc(id)}">Cek status hasil</button>
      </div>
    </main>
    ${footer()}`,
  );
}

/* ---------- layar: undangan untuk pasangan ---------- */

function renderPartnerIntro(test = state.test) {
  state.mode = 'partner';
  state.test = test;
  const creator = test.creator_name;
  show(
    'partner-intro',
    `
    ${topbar()}
    <main class="wrap narrow">
      <div class="sheet center-sheet invite-sheet">
        ${ekgLine({ className: 'invite-ekg' })}
        ${mascot({ className: 'form-mascot' })}
        <h1 class="sheet-title">${esc(creator)} mengajakmu cek kesehatan hubungan</h1>
        <p class="sheet-lead">Isi 25 pertanyaan yang sama dengan ${esc(creator)}. Jawabannya disembunyikan sampai kamu selesai, jadi jawab jujur sesuai dirimu sendiri.</p>
        <ul class="invite-facts">
          <li>${icon('chat')}<span>5 aspek hubungan</span></li>
          <li>${icon('lockSmall')}<span>Jawaban ${esc(creator)} terkunci</span></li>
          <li>${icon('download')}<span>Hasil bisa diunduh PDF</span></li>
        </ul>
        <button class="btn btn-primary btn-lg btn-block" data-action="partner-start">Mulai jawab</button>
        <button class="link-btn" data-action="i-am-creator">Aku yang membuat tes ini</button>
      </div>
    </main>
    ${footer()}`,
  );
}

/* ---------- layar: menunggu pasangan ---------- */

function renderWaiting(test) {
  state.test = test;
  const link = testLink(test.id);
  const partner = test.partner_hint || 'pasanganmu';
  show(
    'waiting',
    `
    ${topbar()}
    <main class="wrap narrow">
      <div class="sheet center-sheet waiting-sheet">
        <div class="waiting-art">${ekgLine({ className: 'waiting-ekg' })}${mascot({ mood: 'sleepy', className: 'form-mascot' })}</div>
        <h1 class="sheet-title">Menunggu ${esc(partner)} menjawab</h1>
        <p class="sheet-lead">Jawabanmu tersimpan sejak ${esc(formatDate(test.created_at))}. Begitu ${esc(partner)} selesai, hasilnya langsung muncul di halaman ini.</p>
        ${shareBlock(link, inviteText(link, test.creator_name))}
        <button class="btn btn-ghost btn-block" data-action="status" data-id="${esc(test.id)}">${icon('refresh')}<span>Cek lagi sekarang</span></button>
      </div>
    </main>
    ${footer()}`,
  );

  // Cek otomatis tiap 15 detik selama halaman terbuka.
  pollTimer = setInterval(async () => {
    if (document.hidden || state.screen !== 'waiting') return;
    try {
      const fresh = await getTest(test.id);
      if (fresh && fresh.completed && state.screen === 'waiting') {
        toast('Pasanganmu sudah selesai!');
        renderResult(fresh);
      }
    } catch {
      /* coba lagi di putaran berikutnya */
    }
  }, 15000);
}

/* ---------- layar: hasil ---------- */

// Pilihan satu orang untuk satu soal. Di soal yang jawabannya "mirip",
// pilihan yang sama-sama dicentang diberi tanda hati.
function answerPicks(row, mask) {
  const ks = picks(mask);
  const markShared = row.match.key === 'mirip' && isMulti(row.question);
  if (ks.length === 1 && !markShared) return `<span class="pick">${esc(row.question.options[ks[0]])}</span>`;
  return `<ul class="picks">${ks
    .map((k) => {
      const shared = markShared && row.shared & (1 << k);
      return `<li class="pick${shared ? ' is-shared' : ''}">${shared ? heartMini() + '<span class="sr-only">Sama: </span>' : ''}${esc(row.question.options[k])}</li>`;
    })
    .join('')}</ul>`;
}

function renderResult(test) {
  state.test = test;
  state.pdfBlob = null;
  if (test.question_count !== TOTAL) {
    renderError('Tes ini dibuat dengan versi kuis yang berbeda, jadi hasilnya tidak bisa ditampilkan.', null);
    return;
  }
  const r = computeResult(
    normalizeAnswers(test.creator_answers, test.quiz_version),
    normalizeAnswers(test.partner_answers, test.quiz_version),
  );
  state.result = r;
  const a = esc(test.creator_name);
  const b = esc(test.partner_name);
  const labNo = `KC-${test.id.toUpperCase()}`;

  show(
    'result',
    `
    ${topbar()}
    <main class="wrap result">
      <article class="lab sheet" aria-labelledby="lab-names">
        <header class="lab-head">
          <div>
            <p class="lab-kicker">Hasil lab cinta</p>
            <h1 class="lab-names" id="lab-names"><span class="who-a">${a}</span> <span class="amp">&amp;</span> <span class="who-b">${b}</span></h1>
          </div>
          <dl class="lab-meta">
            <div><dt>No. lab</dt><dd>${esc(labNo)}</dd></div>
            <div><dt>Diperiksa</dt><dd>${esc(formatDate(test.completed_at || test.created_at))}</dd></div>
          </dl>
        </header>

        <div class="lab-score">
          <div class="gauge-wrap">
            ${heartGauge({ id: 'result', score: r.score, start: reduceMotion ? null : 0, animate: !reduceMotion })}
            <p class="gauge-num" aria-hidden="true"><span class="num">${reduceMotion ? r.score : 0}</span><span class="pct">%</span></p>
            <p class="gauge-cap"><span class="sr-only">Skor kecocokan ${r.score} persen. </span><span aria-hidden="true">kecocokan</span></p>
          </div>
          <div class="diagnosis">
            <p class="diag-label">Diagnosis</p>
            <h2 class="diag-title">${esc(r.tier.title)}</h2>
            <p class="diag-text">${esc(r.tier.text)}</p>
            <ul class="tally">
              <li class="tally-cocok"><b>${r.counts.cocok}</b> cocok</li>
              <li class="tally-mirip"><b>${r.counts.mirip}</b> mirip</li>
              <li class="tally-beda"><b>${r.counts.beda}</b> beda</li>
            </ul>
          </div>
        </div>

        <div class="lab-body">
        <section class="vitals" aria-labelledby="vitals-title">
          <h3 id="vitals-title" class="block-title">Tanda vital hubungan</h3>
          <ul class="vital-list">
            ${r.aspects
              .map(
                (asp) => `
              <li class="vital" data-aspect="${asp.id}">
                <span class="vital-icon">${icon(asp.icon)}</span>
                <span class="vital-name">${asp.name}</span>
                <span class="vital-bar" aria-hidden="true"><i style="--w:${asp.score}%"></i></span>
                <span class="vital-num">${asp.score}%</span>
              </li>`,
              )
              .join('')}
          </ul>
        </section>

        <section class="rx" aria-labelledby="rx-title">
          <h3 id="rx-title" class="block-title"><span class="rx-mark" aria-hidden="true">Rx</span>Resep Dokter Degdeg</h3>
          <ul class="rx-list">
            <li class="rx-item rx-strong"><b>Paling kompak: ${esc(r.strongest.name)}.</b> ${esc(r.strongest.strong)}</li>
            ${
              r.weakest.length
                ? r.weakest
                    .map((w) => `<li class="rx-item"><b>Perlu diobrolin: ${esc(w.name)} (${w.score}%).</b> ${esc(w.tip)}</li>`)
                    .join('')
                : '<li class="rx-item"><b>Semua aspek sehat.</b> Pertahankan kebiasaan baik kalian, dan ulangi tes ini beberapa bulan lagi untuk melihat perkembangannya.</li>'
            }
          </ul>
        </section>
        </div>
      </article>

      <div class="result-actions">
        <button class="btn btn-primary btn-lg" data-action="pdf-download">${icon('download')}<span>Unduh PDF</span></button>
        <button class="btn btn-ghost btn-lg" data-action="pdf-share" hidden>${icon('share')}<span>Bagikan PDF</span></button>
        <button class="btn btn-ghost btn-lg" data-action="result-share">${icon('chatSend')}<span>Bagikan hasil</span></button>
      </div>

      <section class="answers" aria-labelledby="answers-title">
        <h2 id="answers-title" class="section-title">Rincian jawaban</h2>
        <p class="answers-lead">Bandingkan jawaban kalian satu per satu. Jawaban yang beda justru bahan obrolan yang bagus. Di jawaban yang mirip, ${heartMini('heart-inline')} menandai pilihan yang kalian centang berdua.</p>
        <p class="legend"><span class="dot dot-a"></span>${a}<span class="dot dot-b"></span>${b}</p>
        ${r.aspects
          .map((asp, gi) => {
            const rows = r.rows.filter((row) => row.question.aspect === asp.id);
            return `
          <details class="ans-group" data-aspect="${asp.id}"${gi === 0 ? ' open' : ''}>
            <summary>
              <span class="ans-group-icon">${icon(asp.icon)}</span>
              <span class="ans-group-name">${asp.name}</span>
              <span class="ans-group-score">${asp.score}%</span>
            </summary>
            <ol class="ans-list">
              ${rows
                .map(
                  (row) => `
                <li class="ans-row is-${row.match.key}">
                  <p class="ans-q"><span class="ans-no">${row.index + 1}</span>${esc(row.question.text)}</p>
                  <div class="ans-pair">
                    <div class="ans ans-a"><span class="ans-who">${a}</span>${answerPicks(row, row.a)}</div>
                    <div class="ans ans-b"><span class="ans-who">${b}</span>${answerPicks(row, row.b)}</div>
                  </div>
                  <span class="stamp stamp-${row.match.key}">${row.match.label}</span>
                </li>`,
                )
                .join('')}
            </ol>
          </details>`;
          })
          .join('')}
      </section>

      <section class="again sheet">
        <div>
          <h2 class="again-title">Mau periksa lagi?</h2>
          <p>Buat tes baru untuk pasangan lain, atau ulangi beberapa bulan lagi untuk melihat perkembangan kalian.</p>
        </div>
        <a class="btn btn-ghost" href="${esc(baseUrl())}">${icon('plus')}<span>Buat tes baru</span></a>
      </section>
    </main>
    ${footer()}`,
  );

  if (navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] })) {
    app.querySelector('[data-action="pdf-share"]').hidden = false;
  }
  animateGauge(r.score);
  // Muat pustaka PDF di waktu luang supaya tombol PDF terasa cepat.
  const warm = () => import('./pdf.js').then((m) => m.preloadPdfLibs()).catch(() => {});
  if ('requestIdleCallback' in window) requestIdleCallback(warm, { timeout: 4000 });
  else setTimeout(warm, 2000);
}

function animateGauge(score) {
  if (reduceMotion) return;
  const level = app.querySelector('.gauge-level');
  const num = app.querySelector('.gauge-num .num');
  const duration = 1800;
  const startTime = performance.now() + 250;
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  function frame(now) {
    if (!level.isConnected) return;
    const t = Math.min(1, Math.max(0, (now - startTime) / duration));
    const v = score * ease(t);
    level.setAttribute('transform', `translate(0 ${gaugeLevel(v).toFixed(1)})`);
    num.textContent = String(Math.round(v));
    if (t < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

/* ---------- PDF ---------- */

async function ensurePdf(button) {
  if (state.pdfBlob) return state.pdfBlob;
  const label = button.querySelector('span');
  const original = label.textContent;
  button.disabled = true;
  button.classList.add('is-busy');
  label.textContent = 'Menyiapkan PDF…';
  try {
    const { makeResultPdf } = await import('./pdf.js');
    state.pdfBlob = await makeResultPdf(state.test, state.result);
    return state.pdfBlob;
  } finally {
    button.disabled = false;
    button.classList.remove('is-busy');
    label.textContent = original;
  }
}

const pdfFileName = () => {
  const clean = (s) => String(s).normalize('NFKD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') || 'Kita';
  return `Hasil-Lab-Cinta-${clean(state.test.creator_name)}-${clean(state.test.partner_name)}.pdf`;
};

async function pdfDownload(button) {
  try {
    const blob = await ensurePdf(button);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = pdfFileName();
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    toast('PDF diunduh');
  } catch (err) {
    console.error(err);
    toast('PDF gagal dibuat. Coba lagi.');
  }
}

async function pdfShare(button) {
  let blob;
  try {
    blob = await ensurePdf(button);
  } catch (err) {
    console.error(err);
    toast('PDF gagal dibuat. Coba lagi.');
    return;
  }
  const file = new File([blob], pdfFileName(), { type: 'application/pdf' });
  try {
    await navigator.share({
      files: [file],
      title: 'Hasil Lab Cinta',
      text: `Hasil lab cinta ${state.test.creator_name} & ${state.test.partner_name}: ${state.result.score}%`,
    });
  } catch (err) {
    if (err.name === 'NotAllowedError') toast('PDF sudah siap. Ketuk "Bagikan PDF" sekali lagi.');
    else if (err.name !== 'AbortError') toast('Tidak bisa membagikan PDF. Coba unduh saja.');
  }
}

async function nativeShare(text, url) {
  try {
    await navigator.share({ title: 'Klinik Cinta', text, url });
  } catch (err) {
    if (err.name !== 'AbortError') copyText(url);
  }
}

/* ---------- membuka link ?id= ---------- */

async function openTest(id) {
  renderBusy('Membuka hasil lab…');
  try {
    const test = await getTest(id);
    if (!test) {
      renderError('Tes dengan link ini tidak ditemukan. Pastikan link-nya lengkap, atau minta link baru.', null);
      return;
    }
    state.test = test;
    if (test.completed) renderResult(test);
    else if (isCreator(test.id)) renderWaiting(test);
    else renderPartnerIntro(test);
  } catch (err) {
    renderError(err.message, () => openTest(id));
  }
}

/* ---------- event ---------- */

app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  switch (action) {
    case 'start':
      state.mode = 'creator';
      state.test = null;
      renderNameForm();
      break;
    case 'home':
      renderHome();
      break;
    case 'resume':
      startQuiz({ resume: true });
      break;
    case 'answer':
      answer(Number(el.dataset.k));
      break;
    case 'quiz-back':
      quizBack();
      break;
    case 'quiz-next':
      quizNext();
      break;
    case 'copy':
      copyText(el.dataset.text);
      break;
    case 'native-share':
      nativeShare(el.dataset.text, el.dataset.url);
      break;
    case 'status':
      openTest(el.dataset.id);
      break;
    case 'partner-start':
      renderNameForm();
      break;
    case 'partner-intro':
      renderPartnerIntro();
      break;
    case 'i-am-creator':
      rememberCreated({
        id: state.test.id,
        creatorName: state.test.creator_name,
        partnerHint: state.test.partner_hint || '',
        createdAt: state.test.created_at,
      });
      renderWaiting(state.test);
      break;
    case 'retry':
      if (errorRetry) errorRetry();
      break;
    case 'pdf-download':
      pdfDownload(el);
      break;
    case 'pdf-share':
      pdfShare(el);
      break;
    case 'result-share': {
      const link = testLink(state.test.id);
      const text = `Hasil lab cinta ${state.test.creator_name} & ${state.test.partner_name}: ${state.result.score}% (${state.result.tier.title}). Lihat rinciannya di sini: ${link}`;
      if (navigator.share) nativeShare(text, link);
      else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
      break;
    }
    default:
      break;
  }
});

app.addEventListener('focusin', (e) => {
  if (e.target.classList?.contains('link-input')) e.target.select();
});

document.addEventListener('keydown', (e) => {
  if (state.screen !== 'quiz' || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key >= '1' && e.key <= '4') {
    e.preventDefault();
    answer(Number(e.key) - 1);
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    quizBack();
  } else if (e.key === 'Enter' && isMulti(QUESTIONS[state.index]) && !e.target.closest?.('button, a, input, textarea')) {
    // Enter di tombol tetap menjalankan tombol itu sendiri.
    e.preventDefault();
    quizNext();
  }
});

/* ---------- mulai ---------- */

const params = new URLSearchParams(location.search);
const idParam = (params.get('id') || '').trim().toLowerCase();
if (/^[a-z0-9]{4,20}$/.test(idParam)) openTest(idParam);
else renderHome();
