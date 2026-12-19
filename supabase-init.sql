-- =====================================================================
-- 《九炼成钢 Day 09 · 平安夜盲盒黑客松》Supabase 一键初始化 SQL
-- 使用方法：打开 Supabase 后台 -> SQL Editor -> New Query -> 粘贴全文点击 Run
-- 重复执行安全（幂等），默认老师控场口令：qieman666，默认学员入场口令：qieman1224
-- =====================================================================

-- 1. 老师控场密钥表（启用 RLS 且不开放 anon 读取，前端无法偷看口令）
create table if not exists public.hackathon_secrets (
  room_id text primary key,
  teacher_pass text not null default 'qieman666',
  updated_at timestamptz not null default now()
);

alter table public.hackathon_secrets enable row level security;

insert into public.hackathon_secrets (room_id, teacher_pass)
values ('day09-2026', 'qieman666')
on conflict (room_id) do update set teacher_pass = excluded.teacher_pass, updated_at = now();

-- 校验请求头 x-teacher-pass 或显式口令参数的安全性函数
create or replace function public.is_hackathon_teacher(p_room_id text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.hackathon_secrets
    where room_id = p_room_id
      and teacher_pass = coalesce(
        (current_setting('request.headers', true)::json ->> 'x-teacher-pass'),
        ''
      )
  );
$$;

create or replace function public.verify_hackathon_teacher(p_room_id text, p_pass text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.hackathon_secrets
    where room_id = p_room_id
      and teacher_pass = coalesce(p_pass, '')
  );
$$;

-- 2. 课堂房间全局控场表（老师写，全员实时读）
create table if not exists public.hackathon_room (
  room_id text primary key,
  student_passcode text not null default 'qieman1224',
  active_tab text not null default 'overview',
  draw_mode text not null default 'swap',
  draw_open boolean not null default true,
  submit_open boolean not null default true,
  vote_open boolean not null default true,
  reveal_all_ranks boolean not null default false,
  max_votes integer not null default 3,
  battle_seconds integer not null default 6000,
  battle_running boolean not null default false,
  battle_ends_at bigint,
  pitch_order jsonb not null default '["01","02","03","04","05","06","07","08","09","10","11","12","13","14"]'::jsonb,
  pitch_index integer not null default 0,
  pitch_done jsonb not null default '{}'::jsonb,
  revealed_ranks jsonb not null default '{"1":false,"2":false,"3":false}'::jsonb,
  custom_cards jsonb not null default '{}'::jsonb,
  judge_scores jsonb not null default '{}'::jsonb,
  manual_votes jsonb not null default '{}'::jsonb,
  predrawn_deck jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.hackathon_room enable row level security;

drop policy if exists "room_read_all" on public.hackathon_room;
create policy "room_read_all" on public.hackathon_room
  for select using (true);

drop policy if exists "room_write_teacher" on public.hackathon_room;
create policy "room_write_teacher" on public.hackathon_room
  for all
  using (public.is_hackathon_teacher(room_id))
  with check (public.is_hackathon_teacher(room_id));

insert into public.hackathon_room (room_id)
values ('day09-2026')
on conflict (room_id) do nothing;

-- 3. 盲盒抽卡表（每位同学一条记录，互不覆盖；支持老师代抽与重置）
create table if not exists public.hackathon_draws (
  room_id text not null,
  student_id text not null,
  problem_owner_id text not null,
  format_id text not null,
  eve_egg text not null,
  drawn_by text not null default 'student',
  updated_at timestamptz not null default now(),
  primary key (room_id, student_id)
);

alter table public.hackathon_draws enable row level security;

drop policy if exists "draws_read_all" on public.hackathon_draws;
create policy "draws_read_all" on public.hackathon_draws
  for select using (true);

drop policy if exists "draws_insert_student_or_teacher" on public.hackathon_draws;
create policy "draws_insert_student_or_teacher" on public.hackathon_draws
  for insert
  with check (
    public.is_hackathon_teacher(room_id)
    or exists (
      select 1 from public.hackathon_room r
      where r.room_id = hackathon_draws.room_id and r.draw_open = true
    )
  );

drop policy if exists "draws_modify_teacher" on public.hackathon_draws;
create policy "draws_modify_teacher" on public.hackathon_draws
  for update
  using (public.is_hackathon_teacher(room_id))
  with check (public.is_hackathon_teacher(room_id));

drop policy if exists "draws_delete_teacher" on public.hackathon_draws;
create policy "draws_delete_teacher" on public.hackathon_draws
  for delete
  using (public.is_hackathon_teacher(room_id));

-- 4. 作业提交表（支持公网链接 + 免部署单页 HTML + HANDOFF.md 交接文档）
create table if not exists public.hackathon_submissions (
  room_id text not null,
  student_id text not null,
  work_title text not null default '',
  work_url text not null default '',
  work_note text not null default '',
  work_html text,
  handoff_md text,
  has_html boolean not null default false,
  has_handoff boolean not null default false,
  submitted boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (room_id, student_id)
);

alter table public.hackathon_submissions enable row level security;

drop policy if exists "subs_read_all" on public.hackathon_submissions;
create policy "subs_read_all" on public.hackathon_submissions
  for select using (true);

drop policy if exists "subs_insert_open_or_teacher" on public.hackathon_submissions;
create policy "subs_insert_open_or_teacher" on public.hackathon_submissions
  for insert
  with check (
    public.is_hackathon_teacher(room_id)
    or exists (
      select 1 from public.hackathon_room r
      where r.room_id = hackathon_submissions.room_id and r.submit_open = true
    )
  );

drop policy if exists "subs_update_open_or_teacher" on public.hackathon_submissions;
create policy "subs_update_open_or_teacher" on public.hackathon_submissions
  for update
  using (
    public.is_hackathon_teacher(room_id)
    or exists (
      select 1 from public.hackathon_room r
      where r.room_id = hackathon_submissions.room_id and r.submit_open = true
    )
  )
  with check (
    public.is_hackathon_teacher(room_id)
    or exists (
      select 1 from public.hackathon_room r
      where r.room_id = hackathon_submissions.room_id and r.submit_open = true
    )
  );

drop policy if exists "subs_delete_teacher" on public.hackathon_submissions;
create policy "subs_delete_teacher" on public.hackathon_submissions
  for delete
  using (public.is_hackathon_teacher(room_id));

-- 5. 现场心动投票表（禁投本人，每人独立行，零并发冲突）
create table if not exists public.hackathon_votes (
  room_id text not null,
  voter_id text not null,
  target_id text not null,
  created_at timestamptz not null default now(),
  primary key (room_id, voter_id, target_id),
  constraint no_self_vote check (voter_id <> target_id)
);

alter table public.hackathon_votes enable row level security;

drop policy if exists "votes_read_all" on public.hackathon_votes;
create policy "votes_read_all" on public.hackathon_votes
  for select using (true);

drop policy if exists "votes_insert_open" on public.hackathon_votes;
create policy "votes_insert_open" on public.hackathon_votes
  for insert
  with check (
    voter_id <> target_id
    and (
      public.is_hackathon_teacher(room_id)
      or exists (
        select 1 from public.hackathon_room r
        where r.room_id = hackathon_votes.room_id and r.vote_open = true
      )
    )
  );

drop policy if exists "votes_delete_open_or_teacher" on public.hackathon_votes;
create policy "votes_delete_open_or_teacher" on public.hackathon_votes
  for delete
  using (
    public.is_hackathon_teacher(room_id)
    or exists (
      select 1 from public.hackathon_room r
      where r.room_id = hackathon_votes.room_id and r.vote_open = true
    )
  );

-- 6. 授予前端匿名/登录角色对 4 张业务表的访问权限（具体读写仍由上方 RLS 策略严格把关；hackathon_secrets 不授权确保绝密）
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.hackathon_room to anon, authenticated;
grant select, insert, update, delete on public.hackathon_draws to anon, authenticated;
grant select, insert, update, delete on public.hackathon_submissions to anon, authenticated;
grant select, insert, update, delete on public.hackathon_votes to anon, authenticated;
revoke all on public.hackathon_secrets from anon, authenticated;
grant execute on function public.is_hackathon_teacher(text) to anon, authenticated;
grant execute on function public.verify_hackathon_teacher(text, text) to anon, authenticated;

-- 7. 加入 Realtime 实时广播频道
do $$
begin
  begin alter publication supabase_realtime add table public.hackathon_room; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.hackathon_draws; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.hackathon_submissions; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.hackathon_votes; exception when duplicate_object then null; end;
end $$;
