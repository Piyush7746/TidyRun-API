-- TidyRun core schema: tax, promos, profile extras, addresses/phones/vehicles,
-- bookings, reminders, notifications, merch orders, contact messages.
-- The API talks to these tables with the service-role key and always filters by user_id;
-- RLS policies below are defence in depth for any direct client access.

-- ---------------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------------
create table if not exists public.tax_rates (
    code text primary key,
    name text not null,
    type text not null,
    rate numeric(6, 5) not null check (rate >= 0 and rate < 1)
);

insert into public.tax_rates (code, name, type, rate) values
    ('NL', 'Newfoundland and Labrador', 'HST', 0.15),
    ('NS', 'Nova Scotia', 'HST', 0.14),
    ('NB', 'New Brunswick', 'HST', 0.15),
    ('PE', 'Prince Edward Island', 'HST', 0.15),
    ('ON', 'Ontario', 'HST', 0.13),
    ('QC', 'Quebec', 'GST+QST', 0.14975),
    ('AB', 'Alberta', 'GST', 0.05),
    ('BC', 'British Columbia', 'GST+PST', 0.12)
on conflict (code) do update set name = excluded.name, type = excluded.type, rate = excluded.rate;

alter table public.tax_rates enable row level security;
create policy "Tax rates are public" on public.tax_rates for select using (true);

create table if not exists public.promo_codes (
    code text primary key,
    percent_off numeric(5, 2) not null check (percent_off > 0 and percent_off <= 100),
    active boolean not null default true,
    expires_at timestamptz
);

insert into public.promo_codes (code, percent_off) values ('WELCOME10', 10)
on conflict (code) do nothing;

alter table public.promo_codes enable row level security; -- service role only

-- ---------------------------------------------------------------------------
-- Profile extras
-- ---------------------------------------------------------------------------
alter table public.profiles
    add column if not exists home_province text not null default 'NL' references public.tax_rates (code),
    add column if not exists care_plan text check (care_plan in ('bronze', 'silver', 'gold', 'platinum')),
    add column if not exists care_plan_since timestamptz;

-- Keep the name from email sign-up metadata or Google (full_name / name)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
    insert into public.profiles (id, full_name, avatar_url)
    values (
        new.id,
        coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
        new.raw_user_meta_data ->> 'avatar_url'
    )
    on conflict (id) do nothing;
    return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Addresses, phones, vehicles
-- ---------------------------------------------------------------------------
create table if not exists public.addresses (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    label text not null,
    line1 text not null,
    city text not null,
    province text not null references public.tax_rates (code),
    postal_code text not null default '',
    is_default boolean not null default false,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
create index if not exists addresses_user_idx on public.addresses (user_id);

create table if not exists public.phones (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    number text not null,
    type text not null default 'Primary' check (type in ('Primary', 'Secondary', 'Work')),
    created_at timestamptz not null default now()
);
create index if not exists phones_user_idx on public.phones (user_id);

create table if not exists public.vehicles (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    year smallint check (year between 1950 and 2100),
    make text not null,
    model text not null,
    type text not null default 'Sedan' check (type in ('Sedan', 'SUV', 'Pickup Truck', 'Van')),
    created_at timestamptz not null default now()
);
create index if not exists vehicles_user_idx on public.vehicles (user_id);

alter table public.addresses enable row level security;
alter table public.phones enable row level security;
alter table public.vehicles enable row level security;
create policy "Own addresses" on public.addresses for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Own phones" on public.phones for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Own vehicles" on public.vehicles for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Bookings
-- ---------------------------------------------------------------------------
create sequence if not exists public.booking_reference_seq start 10422;

create table if not exists public.bookings (
    id uuid primary key default gen_random_uuid(),
    reference text not null unique default ('TR-' || nextval('public.booking_reference_seq')),
    user_id uuid not null references auth.users (id) on delete cascade,
    category text not null check (category in ('house', 'car', 'junk')),
    config jsonb not null,
    summary text not null,
    -- Snapshots, so history and invoices survive edits/deletes of the source rows
    address_id uuid references public.addresses (id) on delete set null,
    address_text text not null,
    province text not null references public.tax_rates (code),
    phone text,
    vehicle_id uuid references public.vehicles (id) on delete set null,
    vehicle_text text,
    scheduled_date date not null,
    slot text not null,
    notes text,
    lines jsonb not null,
    subtotal numeric(10, 2) not null,
    tax numeric(10, 2) not null,
    total numeric(10, 2) not null,
    tax_label text not null,
    promo_code text,
    payment_method text not null,
    status text not null default 'confirmed' check (status in ('confirmed', 'completed', 'cancelled')),
    completed_at timestamptz,
    cancelled_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
create index if not exists bookings_user_status_idx on public.bookings (user_id, status);
create index if not exists bookings_slot_idx on public.bookings (scheduled_date, slot) where status = 'confirmed';

alter table public.bookings enable row level security;
create policy "View own bookings" on public.bookings for select using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Rebook reminders + notifications
-- ---------------------------------------------------------------------------
create table if not exists public.reminder_settings (
    user_id uuid primary key references auth.users (id) on delete cascade,
    default_days integer default 60 check (default_days in (30, 60, 90)), -- null = never
    per_service jsonb not null default '{"house":"default","car":"default","junk":"default"}',
    push boolean not null default true,
    email boolean not null default true,
    in_app boolean not null default true,
    updated_at timestamptz not null default now()
);

alter table public.reminder_settings enable row level security;
create policy "Own reminder settings" on public.reminder_settings for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.notifications (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    kind text not null check (kind in ('rebook', 'booking', 'invoice', 'order', 'system')),
    title text not null,
    body text not null,
    booking_id uuid references public.bookings (id) on delete cascade,
    read_at timestamptz,
    created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
-- One rebook reminder per completed booking
create unique index if not exists notifications_rebook_once on public.notifications (booking_id) where kind = 'rebook';

alter table public.notifications enable row level security;
create policy "View own notifications" on public.notifications for select using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Merch orders
-- ---------------------------------------------------------------------------
create sequence if not exists public.order_reference_seq start 2040;

create table if not exists public.orders (
    id uuid primary key default gen_random_uuid(),
    reference text not null unique default ('M-' || nextval('public.order_reference_seq')),
    user_id uuid not null references auth.users (id) on delete cascade,
    items jsonb not null,
    lines jsonb not null,
    subtotal numeric(10, 2) not null,
    shipping numeric(10, 2) not null,
    tax numeric(10, 2) not null,
    total numeric(10, 2) not null,
    tax_label text not null,
    fulfillment text not null check (fulfillment in ('SHIP', 'PICKUP')),
    payment_method text not null,
    status text not null default 'paid',
    created_at timestamptz not null default now()
);
create index if not exists orders_user_idx on public.orders (user_id, created_at desc);

alter table public.orders enable row level security;
create policy "View own orders" on public.orders for select using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Contact form
-- ---------------------------------------------------------------------------
create sequence if not exists public.contact_ticket_seq start 4821;

create table if not exists public.contact_messages (
    id uuid primary key default gen_random_uuid(),
    ticket text not null unique default ('#C-' || nextval('public.contact_ticket_seq')),
    user_id uuid references auth.users (id) on delete set null,
    name text not null,
    email text not null,
    phone text,
    topic text not null,
    details text,
    message text not null,
    created_at timestamptz not null default now()
);

alter table public.contact_messages enable row level security; -- service role only
