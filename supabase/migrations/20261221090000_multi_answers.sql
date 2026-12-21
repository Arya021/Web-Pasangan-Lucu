-- Klinik Cinta, kuis versi 2: soal non-skala boleh dijawab lebih dari satu pilihan.
--
-- Mulai versi 2, setiap jawaban disimpan sebagai bitmask:
-- bit k menyala berarti pilihan ke-k dipilih (A = 1, B = 2, C = 4, D = 8).
-- Contoh: memilih A dan C -> 1 + 4 = 5. Nilai yang sah: 1..15.
-- Tes versi 1 (satu angka indeks 0..5 per soal) tetap diterima dan dibaca.

create or replace function private.parse_answers(p_answers jsonb, p_len int, p_version int)
returns smallint[]
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_min int := case when p_version >= 2 then 1 else 0 end;
  v_max int := case when p_version >= 2 then 15 else 5 end;
  v_out smallint[];
begin
  if p_answers is null or jsonb_typeof(p_answers) <> 'array' then
    raise exception 'invalid_answers' using errcode = '22023';
  end if;
  if jsonb_array_length(p_answers) <> p_len then
    raise exception 'invalid_answers' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_answers) e
    where jsonb_typeof(e) <> 'number'
       or (e #>> '{}')::numeric <> trunc((e #>> '{}')::numeric)
       or (e #>> '{}')::numeric < v_min
       or (e #>> '{}')::numeric > v_max
  ) then
    raise exception 'invalid_answers' using errcode = '22023';
  end if;
  select array_agg((e #>> '{}')::smallint order by ord)
    into v_out
    from jsonb_array_elements(p_answers) with ordinality as x(e, ord);
  return v_out;
end;
$$;

-- User 1 membuat tes. Versi dicek dulu karena aturan jawaban bergantung padanya.
create or replace function public.create_couple_test(
  p_creator_name text,
  p_answers jsonb,
  p_partner_hint text default null,
  p_quiz_version int default 1
)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_alphabet constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  v_name text := private.clean_name(p_creator_name, true);
  v_hint text := private.clean_name(p_partner_hint, false);
  v_len int;
  v_answers smallint[];
  v_id text;
  i int;
begin
  if p_quiz_version is null or p_quiz_version < 1 or p_quiz_version > 100 then
    raise exception 'invalid_version' using errcode = '22023';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'array' then
    raise exception 'invalid_answers' using errcode = '22023';
  end if;
  v_len := jsonb_array_length(p_answers);
  if v_len < 5 or v_len > 50 then
    raise exception 'invalid_answers' using errcode = '22023';
  end if;
  v_answers := private.parse_answers(p_answers, v_len, p_quiz_version);

  loop
    v_id := '';
    for i in 1..8 loop
      v_id := v_id || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    begin
      insert into public.couple_tests (id, creator_name, partner_hint, creator_answers, quiz_version)
      values (v_id, v_name, v_hint, v_answers, p_quiz_version);
      exit;
    exception when unique_violation then
      -- id bentrok, coba lagi
    end;
  end loop;

  return v_id;
end;
$$;

-- User 2 mengirim jawaban (hanya sekali). Aturan jawaban mengikuti versi tes.
create or replace function public.submit_partner_answers(
  p_id text,
  p_partner_name text,
  p_answers jsonb
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_row public.couple_tests%rowtype;
  v_name text := private.clean_name(p_partner_name, true);
  v_answers smallint[];
begin
  select * into v_row from public.couple_tests where id = p_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_row.completed_at is not null then
    raise exception 'already_completed' using errcode = 'P0001';
  end if;
  v_answers := private.parse_answers(p_answers, array_length(v_row.creator_answers, 1), v_row.quiz_version);

  update public.couple_tests
     set partner_name = v_name,
         partner_answers = v_answers,
         completed_at = now()
   where id = p_id;

  return public.get_couple_test(p_id);
end;
$$;

-- Fungsi lama (tanpa versi) tidak dipakai lagi.
drop function private.parse_answers(jsonb, int);

revoke all on function private.parse_answers(jsonb, int, int) from public, anon, authenticated;
revoke all on function public.create_couple_test(text, jsonb, text, int) from public;
revoke all on function public.submit_partner_answers(text, text, jsonb) from public;
grant execute on function public.create_couple_test(text, jsonb, text, int) to anon, authenticated;
grant execute on function public.submit_partner_answers(text, text, jsonb) to anon, authenticated;
