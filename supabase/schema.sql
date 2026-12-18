-- المرحلة التالية: قاعدة بيانات مركزية (Supabase / PostgreSQL)
-- الجداول تطابق src/domain/types.ts. المبالغ بالبيسة (integer).
-- لم تُفعَّل بعد: الموقع يحفظ حالياً في المتصفح (src/data/store.ts).

create table settings (farm_id uuid primary key, data jsonb not null, updated_at timestamptz default now());

create table flock_events (
  id uuid primary key default gen_random_uuid(), farm_id uuid not null, date date not null,
  type text not null check (type in ('purchase','add','death','cull')), count int not null check (count > 0),
  breed text, age_weeks int, supplier text, unit_price int, reason text,
  created_at timestamptz default now(), created_by uuid not null,
  cancelled_at timestamptz, cancelled_by uuid, cancel_reason text
);

create table production (
  id uuid primary key default gen_random_uuid(), farm_id uuid not null, date date not null,
  total int not null, broken int not null default 0, dirty int not null default 0, internal int not null default 0, notes text,
  created_at timestamptz default now(), created_by uuid not null,
  cancelled_at timestamptz, cancelled_by uuid, cancel_reason text,
  check (broken + dirty + internal <= total)
);
create unique index production_one_per_day on production (farm_id, date) where cancelled_at is null;

create table feed_purchases (
  id uuid primary key default gen_random_uuid(), farm_id uuid not null, date date not null,
  feed_type text, supplier text, bag_kg numeric not null, bags int not null, bag_price int not null,
  created_at timestamptz default now(), created_by uuid not null, cancelled_at timestamptz, cancelled_by uuid, cancel_reason text
);

create table feed_usage (
  id uuid primary key default gen_random_uuid(), farm_id uuid not null, date date not null, kg numeric not null,
  created_at timestamptz default now(), created_by uuid not null, cancelled_at timestamptz, cancelled_by uuid, cancel_reason text
);

create table sales (
  id uuid primary key default gen_random_uuid(), farm_id uuid not null, date date not null,
  customer text, phone text, unit text not null check (unit in ('pack','egg')), qty int not null,
  unit_price int not null, discount int not null default 0, method text not null check (method in ('cash','transfer','credit')), paid int not null default 0,
  created_at timestamptz default now(), created_by uuid not null, cancelled_at timestamptz, cancelled_by uuid, cancel_reason text
);

create table collections (
  id uuid primary key default gen_random_uuid(), farm_id uuid not null, sale_id uuid not null references sales(id), date date not null, amount int not null,
  created_at timestamptz default now(), created_by uuid not null, cancelled_at timestamptz, cancelled_by uuid, cancel_reason text
);

create table expenses (
  id uuid primary key default gen_random_uuid(), farm_id uuid not null, date date not null,
  category text not null, description text not null, amount int not null, method text not null, payee text, attachment_path text,
  created_at timestamptz default now(), created_by uuid not null, cancelled_at timestamptz, cancelled_by uuid, cancel_reason text
);

create table assets (
  id uuid primary key default gen_random_uuid(), farm_id uuid not null, date date not null, item text not null, amount int not null, notes text,
  created_at timestamptz default now(), created_by uuid not null, cancelled_at timestamptz, cancelled_by uuid, cancel_reason text
);

create table other_income (
  id uuid primary key default gen_random_uuid(), farm_id uuid not null, date date not null, description text not null, amount int not null,
  created_at timestamptz default now(), created_by uuid not null, cancelled_at timestamptz, cancelled_by uuid, cancel_reason text
);

create table stock_adjustments (
  id uuid primary key default gen_random_uuid(), farm_id uuid not null, date date not null, eggs int not null, reason text not null,
  created_at timestamptz default now(), created_by uuid not null, cancelled_at timestamptz, cancelled_by uuid, cancel_reason text
);

create table audit_log (
  id bigserial primary key, farm_id uuid not null, at timestamptz default now(), user_id uuid, action text not null, entity text not null, entity_id uuid, summary text
);

-- منع الحذف النهائي للعمليات المالية: الإلغاء فقط
-- (يُطبَّق بسياسات RLS: السماح بـ insert و update لأعمدة الإلغاء فقط، ومنع delete)
-- الفواتير تُحفظ في Storage bucket خاص (غير عام).
