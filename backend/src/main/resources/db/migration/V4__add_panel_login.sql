create table login_codes (
    id          uuid primary key default gen_random_uuid(),
    user_id     uuid not null references users (id) on delete cascade,
    code_hash   text not null,
    attempts    smallint not null default 0 check (attempts >= 0),
    expires_at  timestamptz not null,
    used_at     timestamptz,
    created_at  timestamptz not null default now()
);

create index login_codes_user_created_at_idx on login_codes (user_id, created_at);

create table panel_sessions (
    id          uuid primary key default gen_random_uuid(),
    user_id     uuid not null references users (id) on delete cascade,
    token_hash  text not null unique,
    expires_at  timestamptz not null,
    created_at  timestamptz not null default now()
);

create index panel_sessions_user_idx on panel_sessions (user_id);

alter table login_codes enable row level security;
alter table panel_sessions enable row level security;
