-- Rodovar Email Security - Database Schema

-- Enable UUID extension
create extension if not exists "pgcrypto";

-- Table: Funcionarios
create table if not exists public.funcionarios (
    id uuid primary key default gen_random_uuid(),
    nome text not null,
    email text unique not null,
    setor text default 'Comercial',
    ativo boolean default true,
    created_at timestamptz default now()
);

-- Table: Emails
create table if not exists public.emails (
    id uuid primary key default gen_random_uuid(),
    imap_uid text,
    message_id text unique,
    in_reply_to text,
    references_text text,
    thread_key text,
    mailbox text default 'INBOX',
    from_name text,
    from_email text,
    to_text text,
    cc_text text,
    subject text,
    subject_normalized text,
    body_text text,
    body_preview text,
    received_at timestamptz,
    responsible_name text,
    responsible_email text,
    category text,
    priority text,
    status text,
    reading_status text default 'Não confirmada',
    sla_deadline timestamptz,
    response_detected boolean default false,
    response_at timestamptz,
    response_time_minutes integer,
    ai_summary text,
    ai_notes text,
    is_urgent boolean default false,
    is_overdue boolean default false,
    reviewed boolean default false,
    created_at timestamptz default now(),
    updated_at timestamptz default now()
);

-- Table: Sync Logs
create table if not exists public.sync_logs (
    id uuid primary key default gen_random_uuid(),
    started_at timestamptz default now(),
    finished_at timestamptz,
    status text,
    total_found integer default 0,
    total_inserted integer default 0,
    total_updated integer default 0,
    error_message text
);

-- Table: Settings
create table if not exists public.settings (
    id uuid primary key default gen_random_uuid(),
    key text unique,
    value text,
    updated_at timestamptz default now()
);

-- Indices
create index if not exists idx_emails_message_id on public.emails(message_id);
create index if not exists idx_emails_received_at on public.emails(received_at);
create index if not exists idx_emails_status on public.emails(status);
create index if not exists idx_emails_priority on public.emails(priority);
create index if not exists idx_emails_responsible_email on public.emails(responsible_email);
create index if not exists idx_emails_thread_key on public.emails(thread_key);
create index if not exists idx_funcionarios_email on public.funcionarios(email);

-- RLS Policies (Initial setup: Allow everything via Service Role or controlled API)
alter table public.emails enable row level security;
alter table public.funcionarios enable row level security;
alter table public.sync_logs enable row level security;
alter table public.settings enable row level security;

-- For demo/initial ease, create simple read-all policies for authenticated users (service role will bypass)
do $$
begin
    -- Emails
    if exists (select 1 from pg_policies where policyname = 'Enable all access for service role' and tablename = 'emails') then
        drop policy "Enable all access for service role" on public.emails;
    end if;
    
    -- Funcionarios
    if exists (select 1 from pg_policies where policyname = 'Enable all access for service role' and tablename = 'funcionarios') then
        drop policy "Enable all access for service role" on public.funcionarios;
    end if;

    -- Sync Logs
    if exists (select 1 from pg_policies where policyname = 'Enable all access for service role' and tablename = 'sync_logs') then
        drop policy "Enable all access for service role" on public.sync_logs;
    end if;

    -- Settings
    if exists (select 1 from pg_policies where policyname = 'Enable all access for service role' and tablename = 'settings') then
        drop policy "Enable all access for service role" on public.settings;
    end if;
end
$$;

create policy "Enable all access for service role" on public.emails for all using (true);
create policy "Enable all access for service role" on public.funcionarios for all using (true);
create policy "Enable all access for service role" on public.sync_logs for all using (true);
create policy "Enable all access for service role" on public.settings for all using (true);
