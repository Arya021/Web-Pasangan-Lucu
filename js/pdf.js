// Membuat PDF "Hasil Lab Cinta" dari halaman HTML bertema sama dengan website.
// Pustaka (jsPDF & html2canvas-pro) dimuat hanya saat dibutuhkan.
import { heartGauge, mascot, logoMark, icon, ekgLine, heartMini } from './art.js';
import { isMulti } from './questions.js';
import { picks } from './score.js';

const PAGE_W = 794; // A4 pada 96 dpi
const PAGE_H = 1123;

let libsPromise = null;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = resolve;
    s.onerror = () => reject(new Error(`Gagal memuat ${src}`));
    document.head.appendChild(s);
  });
}

export function preloadPdfLibs() {
  if (!libsPromise) {
    libsPromise = Promise.all([
      window.jspdf ? null : loadScript(new URL('../vendor/jspdf.umd.min.js', import.meta.url).href),
      window.html2canvas ? null : loadScript(new URL('../vendor/html2canvas-pro.min.js', import.meta.url).href),
    ]).catch((err) => {
      libsPromise = null; // boleh dicoba lagi
      throw err;
    });
  }
  return libsPromise;
}

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const shortName = (name) => {
  const n = String(name ?? '').trim();
  return n.length > 16 ? `${n.slice(0, 15).trimEnd()}…` : n;
};

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

function pageShell(inner, { pageNo, pageCount, extraClass = '' }) {
  return `
    <section class="pdf-page ${extraClass}">
      <div class="pdf-head">
        <div class="pdf-brand">${logoMark()}<span>Klinik Cinta</span></div>
        <p class="pdf-pageno">Halaman ${pageNo} dari <span class="pdf-pagecount">${pageCount}</span></p>
      </div>
      ${inner}
      <div class="pdf-foot">
        <p>Dibuat di Klinik Cinta untuk seru-seruan berdua. Hasil ini bukan diagnosis profesional.</p>
      </div>
    </section>`;
}

function summaryPage(test, r) {
  const a = esc(test.creator_name);
  const b = esc(test.partner_name);
  const date = esc(formatDate(test.completed_at || test.created_at));
  const tips = r.weakest.length
    ? r.weakest.map((w) => `<li><b>Perlu diobrolin: ${esc(w.name)} (${w.score}%).</b> ${esc(w.tip)}</li>`).join('')
    : '<li><b>Semua aspek sehat.</b> Pertahankan kebiasaan baik kalian, dan ulangi tes ini beberapa bulan lagi.</li>';

  return pageShell(
    `
    <div class="pdf-title-row">
      <div>
        <p class="pdf-kicker">Hasil lab cinta</p>
        <h1 class="pdf-names"><span class="pdf-who-a">${a}</span><span class="pdf-amp">&amp;</span><span class="pdf-who-b">${b}</span></h1>
      </div>
      <dl class="pdf-meta">
        <div><dt>No. lab</dt><dd>KC-${esc(test.id.toUpperCase())}</dd></div>
        <div><dt>Diperiksa</dt><dd>${date}</dd></div>
      </dl>
    </div>

    <div class="pdf-card pdf-score">
      <div class="pdf-gauge">
        ${heartGauge({ id: 'pdf-gauge', score: r.score, animate: false })}
        <p class="pdf-gauge-num">${r.score}<span>%</span></p>
        <p class="pdf-gauge-cap">kecocokan</p>
      </div>
      <div class="pdf-diag">
        <p class="pdf-label">Diagnosis</p>
        <h2 class="pdf-diag-title">${esc(r.tier.title)}</h2>
        <p class="pdf-diag-text">${esc(r.tier.text)}</p>
        <ul class="pdf-tally">
          <li class="t-cocok"><b>${r.counts.cocok}</b> cocok</li>
          <li class="t-mirip"><b>${r.counts.mirip}</b> mirip</li>
          <li class="t-beda"><b>${r.counts.beda}</b> beda</li>
        </ul>
      </div>
    </div>

    <div class="pdf-card pdf-vitals">
      <h3 class="pdf-block-title">Tanda vital hubungan</h3>
      ${ekgLine({ className: 'pdf-ekg' })}
      <ul>
        ${r.aspects
          .map(
            (asp) => `
          <li class="pdf-vital" data-aspect="${asp.id}">
            <span class="pdf-vital-icon">${icon(asp.icon)}</span>
            <span class="pdf-vital-name">${esc(asp.name)}</span>
            <span class="pdf-vital-bar"><i style="width:${Math.max(asp.score, 3)}%"></i></span>
            <span class="pdf-vital-num">${asp.score}%</span>
          </li>`,
          )
          .join('')}
      </ul>
    </div>

    <div class="pdf-card pdf-rx">
      <h3 class="pdf-block-title"><span class="pdf-rx-mark">Rx</span>Resep Dokter Degdeg</h3>
      <ul class="pdf-rx-list">
        <li class="pdf-rx-strong"><b>Paling kompak: ${esc(r.strongest.name)}.</b> ${esc(r.strongest.strong)}</li>
        ${tips}
      </ul>
    </div>

    <div class="pdf-sign">
      <div class="pdf-sign-mascot">${mascot({ mood: 'wink' })}</div>
      <div class="pdf-sign-text">
        <p class="pdf-sign-line">Diperiksa dengan sayang oleh</p>
        <p class="pdf-sign-name">Dokter Degdeg</p>
      </div>
      <div class="pdf-stamp"><span>Klinik Cinta</span><b>${r.score}%</b><span>${r.counts.cocok}/25 cocok</span></div>
    </div>`,
    { pageNo: 1, pageCount: '…', extraClass: 'pdf-page-summary' },
  );
}

function detailPage(pageNo, test, first) {
  return pageShell(
    `
    <div class="pdf-detail-head">
      <h2 class="pdf-detail-title">${first ? 'Rincian jawaban' : 'Lanjutan rincian'}</h2>
      <p class="pdf-legend"><span class="pdf-dot a"></span>${esc(shortName(test.creator_name))}<span class="pdf-dot b"></span>${esc(shortName(test.partner_name))}<span class="pdf-legend-heart">${heartMini()}dicentang berdua</span></p>
    </div>
    <div class="pdf-flow"></div>`,
    { pageNo, pageCount: '…', extraClass: 'pdf-page-detail' },
  );
}

function groupHeader(asp) {
  const el = document.createElement('div');
  el.className = 'pdf-group';
  el.dataset.aspect = asp.id;
  el.innerHTML = `<span class="pdf-group-icon">${icon(asp.icon)}</span><span>${esc(asp.name)}</span><b>${asp.score}%</b>`;
  return el;
}

// Pilihan satu orang. Di jawaban "mirip", pilihan yang sama diberi hati.
function rowPicks(row, mask) {
  const ks = picks(mask);
  const markShared = row.match.key === 'mirip' && isMulti(row.question);
  const listed = ks.length > 1 || markShared;
  return ks
    .map((k) => {
      const shared = markShared && row.shared & (1 << k);
      const marker = !listed ? '' : shared ? heartMini() : '<i class="pdf-bullet"></i>';
      return `<span class="pdf-pick${listed ? ' is-listed' : ''}${shared ? ' is-shared' : ''}">${marker}${esc(row.question.options[k])}</span>`;
    })
    .join('');
}

function answerRow(row) {
  const el = document.createElement('div');
  el.className = `pdf-row is-${row.match.key}`;
  el.innerHTML = `
    <span class="pdf-row-no">${row.index + 1}</span>
    <div class="pdf-row-body">
      <p class="pdf-row-q">${esc(row.question.text)}</p>
      <div class="pdf-row-ans"><span class="pdf-dot a"></span><span class="pdf-picks">${rowPicks(row, row.a)}</span></div>
      <div class="pdf-row-ans"><span class="pdf-dot b"></span><span class="pdf-picks">${rowPicks(row, row.b)}</span></div>
    </div>
    <span class="pdf-row-stamp">${row.match.label}</span>`;
  return el;
}

function htmlToElement(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

function buildPages(test, r) {
  const root = document.createElement('div');
  root.className = 'pdf-root';
  root.setAttribute('aria-hidden', 'true');
  document.body.appendChild(root);

  const summary = htmlToElement(summaryPage(test, r));
  root.appendChild(summary);
  const footEl = summary.querySelector('.pdf-foot');
  const fits = () => footEl.getBoundingClientRect().bottom <= summary.getBoundingClientRect().bottom - 8;
  if (!fits()) summary.classList.add('is-tight');
  if (!fits()) summary.classList.add('is-tighter');

  // Halaman rincian: isi baris satu per satu, pindah halaman kalau penuh.
  // Mengembalikan jumlah halaman rincian dan jumlah item di halaman terakhir.
  function layoutDetails(compact) {
    root.querySelectorAll('.pdf-page-detail').forEach((el) => el.remove());
    let pageNo = 1;
    let page;
    let flow;
    const overflowing = () => flow.scrollHeight > flow.clientHeight + 1;
    const newPage = () => {
      pageNo += 1;
      page = htmlToElement(detailPage(pageNo, test, pageNo === 2));
      if (compact) page.classList.add('is-compact');
      root.appendChild(page);
      flow = page.querySelector('.pdf-flow');
    };
    newPage();

    for (const asp of r.aspects) {
      const header = groupHeader(asp);
      flow.appendChild(header);
      if (overflowing()) {
        header.remove();
        newPage();
        flow.appendChild(header);
      }
      const rows = r.rows.filter((row) => row.question.aspect === asp.id);
      rows.forEach((row, idx) => {
        const el = answerRow(row);
        flow.appendChild(el);
        if (overflowing()) {
          el.remove();
          // Jangan tinggalkan judul grup sendirian di bawah halaman.
          const orphan = idx === 0 ? header : null;
          if (orphan) orphan.remove();
          newPage();
          if (orphan) flow.appendChild(orphan);
          flow.appendChild(el);
        }
      });
    }
    return { pages: pageNo - 1, lastItems: flow.children.length };
  }

  // Kalau halaman terakhir hanya berisi sedikit baris, coba versi lebih rapat
  // supaya tidak ada halaman yang hampir kosong.
  const normal = layoutDetails(false);
  if (normal.pages > 1 && normal.lastItems <= 4) {
    const compact = layoutDetails(true);
    if (compact.pages >= normal.pages) layoutDetails(false);
  }

  // SVG dirender terpisah oleh html2canvas: kunci warna "currentColor" jadi warna nyata.
  root.querySelectorAll('svg').forEach((svg) => {
    svg.style.color = getComputedStyle(svg).color;
  });

  const pages = [...root.querySelectorAll('.pdf-page')];
  pages.forEach((p) => {
    const count = p.querySelector('.pdf-pagecount');
    if (count) count.textContent = String(pages.length);
  });
  return { root, pages };
}

export async function makeResultPdf(test, result) {
  await preloadPdfLibs();
  if (document.fonts && document.fonts.ready) await document.fonts.ready;

  const { root, pages } = buildPages(test, result);
  try {
    // Pastikan font sudah dipakai di halaman PDF sebelum dirender.
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    pdf.setProperties({
      title: `Hasil Lab Cinta ${test.creator_name} & ${test.partner_name}`,
      subject: 'Tes kesehatan hubungan',
      creator: 'Klinik Cinta',
    });

    for (let i = 0; i < pages.length; i += 1) {
      const canvas = await window.html2canvas(pages[i], {
        scale: 2,
        backgroundColor: '#FFE9EF',
        logging: false,
        useCORS: true,
        width: PAGE_W,
        height: PAGE_H,
        windowWidth: PAGE_W,
        windowHeight: PAGE_H,
      });
      const img = canvas.toDataURL('image/jpeg', 0.88);
      if (i > 0) pdf.addPage('a4', 'portrait');
      pdf.addImage(img, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    }
    return pdf.output('blob');
  } finally {
    root.remove();
  }
}
