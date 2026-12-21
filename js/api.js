import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const MESSAGES = {
  invalid_name: 'Nama wajib diisi, maksimal 40 huruf.',
  invalid_answers: 'Ada jawaban yang belum lengkap. Coba ulangi kuisnya.',
  already_completed: 'Tes ini sudah dijawab pasanganmu. Buka link-nya lagi untuk melihat hasil.',
  not_found: 'Tes dengan link ini tidak ditemukan. Pastikan link-nya lengkap.',
  network: 'Koneksi internet terputus. Periksa sinyal lalu coba lagi.',
  timeout: 'Server terlalu lama merespons. Coba lagi sebentar lagi.',
};

export class ApiError extends Error {
  constructor(code, status) {
    super(MESSAGES[code] || 'Terjadi kesalahan di server. Coba lagi sebentar lagi.');
    this.code = code;
    this.status = status;
  }
}

async function rpc(fn, args) {
  const headers = { 'Content-Type': 'application/json', apikey: SUPABASE_KEY };
  // Kunci lama (JWT) juga perlu dikirim sebagai Bearer token.
  if (SUPABASE_KEY.startsWith('eyJ')) headers.Authorization = `Bearer ${SUPABASE_KEY}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(args),
      signal: controller.signal,
    });
  } catch (err) {
    throw new ApiError(err.name === 'AbortError' ? 'timeout' : 'network');
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    let code = 'server';
    try {
      const body = await res.json();
      if (body && typeof body.message === 'string' && MESSAGES[body.message]) code = body.message;
    } catch {
      /* body bukan JSON */
    }
    throw new ApiError(code, res.status);
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

export function createTest({ creatorName, partnerHint, answers, quizVersion }) {
  return rpc('create_couple_test', {
    p_creator_name: creatorName,
    p_partner_hint: partnerHint || null,
    p_answers: answers,
    p_quiz_version: quizVersion,
  });
}

export function getTest(id) {
  return rpc('get_couple_test', { p_id: id });
}

export function submitPartner({ id, partnerName, answers }) {
  return rpc('submit_partner_answers', {
    p_id: id,
    p_partner_name: partnerName,
    p_answers: answers,
  });
}
