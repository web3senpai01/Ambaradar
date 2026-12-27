create table if not exists program_submissions (
  id bigserial primary key,
  program_name text not null,
  x_handle text not null,
  niche text not null,
  reward text not null,
  official_link text not null,
  created_at timestamptz not null default now()
);

create index if not exists program_submissions_created_at_idx
  on program_submissions (created_at desc);
