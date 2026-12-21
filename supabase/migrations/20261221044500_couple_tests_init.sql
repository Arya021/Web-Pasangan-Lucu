-- Klinik Cinta: skema database Supabase.
-- Sudah diterapkan ke project "web-pasangan-lucu" (lkmsopsomnzzkreygijv).
-- Simpan file ini supaya database bisa dibuat ulang di project lain.

-- Tabel utama: satu baris = satu tes pasangan
create table public.couple_tests (
  id text primary key,
  creator_name text not null,
  partner_hint text,
  creator_answers smallint[] not null,
  partner_name text,
  partner_answers smallint[],
  quiz_version smallint not null default 1,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  constraint creator_name_len check (char_length(creator_name) between 1 and 40),
  constraint partner_hint_len check (partner_hint is null or char_length(partner_hint) between 1 and 40),
  constraint partner_name_len check (partner_name is null or char_length(partner_name) between 1 and 40)
);

-- Tidak ada akses langsung dari klien; semua lewat fungsi di bawah.
alter table public.couple_tests enable row level security;
revoke all on table public.couple_tests from anon, authenticated;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Ubah & validasi jawaban (array JSON berisi angka bulat 0..5)
create or replace function private.parse_answers(p_answers jsonb, p_len int)
returns smallint[]
language plpgsql
immutable
set search_path = ''
as $$
declare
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
       or (e #>> '{}')::numeric < 0
       or (e #>> '{}')::numeric > 5
  ) then
    raise exception 'invalid_answers' using errcode = '22023';
  end if;
  select array_agg((e #>> '{}')::smallint order by ord)
    into v_out
    from jsonb_array_elements(p_answers) with ordinality as x(e, ord);
  return v_out;
end;
$$;

create or replace function private.clean_name(p_name text, p_required boolean)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := nullif(btrim(coalesce(p_name, '')), '');
begin
  if v is null then
    if p_required then
      raise exception 'invalid_name' using errcode = '22023';
    end if;
    return null;
  end if;
  if char_length(v) > 40 then
    raise exception 'invalid_name' using errcode = '22023';
  end if;
  return v;
end;
$$;

-- Baca tes. Jawaban hanya dikembalikan setelah pasangan selesai mengisi.
create or replace function public.get_couple_test(p_id text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', t.id,
    'creator_name', t.creator_name,
    'partner_hint', t.partner_hint,
    'quiz_version', t.quiz_version,
    'question_count', array_length(t.creator_answers, 1),
    'created_at', t.created_at,
    'completed', t.completed_at is not null,
    'completed_at', t.completed_at,
    'partner_name', t.partner_name,
    'creator_answers', case when t.completed_at is not null then to_jsonb(t.creator_answers) end,
    'partner_answers', case when t.completed_at is not null then to_jsonb(t.partner_answers) end
  )
  from public.couple_tests t
  where t.id = p_id;
$$;

-- User 1 membuat tes dan mendapat id untuk link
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
  if p_answers is null or jsonb_typeof(p_answers) <> 'array' then
    raise exception 'invalid_answers' using errcode = '22023';
  end if;
  v_len := jsonb_array_length(p_answers);
  if v_len < 5 or v_len > 50 then
    raise exception 'invalid_answers' using errcode = '22023';
  end if;
  v_answers := private.parse_answers(p_answers, v_len);
  if p_quiz_version is null or p_quiz_version < 1 or p_quiz_version > 100 then
    raise exception 'invalid_version' using errcode = '22023';
  end if;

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

-- User 2 mengirim jawaban (hanya sekali), lalu mendapat hasil lengkap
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
  v_answers := private.parse_answers(p_answers, array_length(v_row.creator_answers, 1));

  update public.couple_tests
     set partner_name = v_name,
         partner_answers = v_answers,
         completed_at = now()
   where id = p_id;

  return public.get_couple_test(p_id);
end;
$$;

-- Hak akses: hanya tiga fungsi publik yang boleh dipanggil klien
revoke all on function private.parse_answers(jsonb, int) from public, anon, authenticated;
revoke all on function private.clean_name(text, boolean) from public, anon, authenticated;
revoke all on function public.get_couple_test(text) from public;
revoke all on function public.create_couple_test(text, jsonb, text, int) from public;
revoke all on function public.submit_partner_answers(text, text, jsonb) from public;
grant execute on function public.get_couple_test(text) to anon, authenticated;
grant execute on function public.create_couple_test(text, jsonb, text, int) to anon, authenticated;
grant execute on function public.submit_partner_answers(text, text, jsonb) to anon, authenticated;
