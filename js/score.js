import { ASPECTS, QUESTIONS, TIERS, isMulti } from './questions.js';

// Jawaban disimpan sebagai bitmask: bit k menyala = pilihan k dipilih
// (A = 1, B = 2, C = 4, D = 8). Satu jawaban = satu bit.

/** Daftar indeks pilihan dari sebuah bitmask, misalnya 5 -> [0, 2]. */
export function picks(mask) {
  const out = [];
  for (let k = 0; k < 4; k += 1) if (mask & (1 << k)) out.push(k);
  return out;
}

const bitCount = (mask) => picks(mask).length;

/** Valid kalau minimal satu pilihan dipilih. */
export const isAnswered = (mask) => Number.isInteger(mask) && mask > 0 && mask < 16;

/** Tes versi 1 menyimpan indeks (0..3); ubah ke bitmask supaya bisa dihitung sama. */
export function normalizeAnswers(answers, version) {
  if (!Array.isArray(answers)) return [];
  return version >= 2 ? answers.map(Number) : answers.map((a) => 1 << Number(a));
}

// Nilai satu soal (0..1):
// - soal skala: 1 = sama, 0.5 = bersebelahan, 0 = beda;
// - soal pilihan ganda: jumlah pilihan yang sama dibagi semua pilihan berbeda
//   yang dipilih berdua. Contoh {A, B} vs {B} -> 1/2.
export function questionPoints(question, a, b) {
  if (!isMulti(question)) {
    const ia = picks(a)[0];
    const ib = picks(b)[0];
    if (ia === undefined || ib === undefined) return 0;
    if (ia === ib) return 1;
    return question.scale && Math.abs(ia - ib) === 1 ? 0.5 : 0;
  }
  const union = bitCount(a | b);
  return union ? bitCount(a & b) / union : 0;
}

export function matchLabel(points) {
  if (points === 1) return { key: 'cocok', label: 'Cocok' };
  if (points > 0) return { key: 'mirip', label: 'Mirip' };
  return { key: 'beda', label: 'Beda' };
}

export function computeResult(creatorAnswers, partnerAnswers) {
  const perAspect = Object.fromEntries(ASPECTS.map((a) => [a.id, { sum: 0, count: 0 }]));
  const rows = QUESTIONS.map((q, i) => {
    const a = creatorAnswers[i];
    const b = partnerAnswers[i];
    const points = questionPoints(q, a, b);
    perAspect[q.aspect].sum += points;
    perAspect[q.aspect].count += 1;
    return { index: i, question: q, a, b, shared: a & b, points, match: matchLabel(points) };
  });

  const total = rows.reduce((s, r) => s + r.points, 0);
  const score = Math.round((total / QUESTIONS.length) * 100);

  const aspects = ASPECTS.map((aspect) => {
    const { sum, count } = perAspect[aspect.id];
    return { ...aspect, score: count ? Math.round((sum / count) * 100) : 0 };
  });

  const sorted = [...aspects].sort((x, y) => x.score - y.score);
  const weakest = sorted.filter((a) => a.score < 80).slice(0, 2);
  const strongest = [...aspects].sort((x, y) => y.score - x.score)[0];
  const tier = TIERS.find((t) => score >= t.min) || TIERS[TIERS.length - 1];

  return {
    score,
    tier,
    aspects,
    rows,
    weakest,
    strongest,
    counts: {
      cocok: rows.filter((r) => r.match.key === 'cocok').length,
      mirip: rows.filter((r) => r.match.key === 'mirip').length,
      beda: rows.filter((r) => r.match.key === 'beda').length,
    },
  };
}
