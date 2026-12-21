import { ASPECTS, QUESTIONS, TIERS } from './questions.js';

// Nilai satu soal: 1 = sama persis, 0.5 = bersebelahan (soal skala), 0 = beda.
export function questionPoints(question, a, b) {
  if (a === b) return 1;
  if (question.scale && Math.abs(a - b) === 1) return 0.5;
  return 0;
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
    return { index: i, question: q, a, b, points, match: matchLabel(points) };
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
