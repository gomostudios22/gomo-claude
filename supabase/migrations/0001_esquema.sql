-- Pliegue · esquema inicial con Row Level Security
-- Cada nutricionista (auth.users) solo ve y modifica sus propias filas.


create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  business_name text not null default '',
  phone text not null default '',
  logo_path text,
  stale_weeks smallint not null default 6 check (stale_weeks between 1 and 52)
);

create table public.athletes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  first_name text not null check (length(trim(first_name)) > 0),
  last_name text not null default '',
  photo_path text,
  birth_date date not null,
  sex text not null check (sex in ('hombre', 'mujer')),
  phone text not null default '',
  email text not null default '',
  sport text not null default '',
  level text not null default 'amateur' check (level in ('iniciacion', 'amateur', 'competicion', 'elite')),
  goal text not null check (goal in ('perder_grasa', 'ganar_musculo', 'recomposicion', 'mantener', 'rendimiento')),
  injuries text not null default '',
  allergies text not null default '',
  private_notes text not null default '',
  consent_at date not null, -- sin consentimiento firmado no se guardan datos de salud
  consent_doc_path text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, owner_id) -- permite que las tablas hijas comprueben el mismo propietario
);

create table public.measurements (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  athlete_id uuid not null,
  measured_at date not null check (measured_at <= current_date + 1),
  method text not null check (method in ('bioimpedancia', 'plicometro', 'dexa', 'inbody', 'cinta', 'otro')),
  formula text not null default 'manual' check (formula in ('jp3', 'jp7', 'durnin', 'yuhasz', 'manual')),
  composition jsonb not null default '{}',
  girths jsonb not null default '{}',
  skinfolds jsonb not null default '{}',
  notes text not null default '',
  created_at timestamptz not null default now(),
  foreign key (athlete_id, owner_id) references public.athletes (id, owner_id) on delete cascade
);

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  athlete_id uuid not null,
  taken_at date not null,
  view text not null check (view in ('frontal', 'lateral', 'espalda')),
  path text not null, -- ruta dentro del bucket privado: <owner_id>/atletas/<id>/fotos/...
  created_at timestamptz not null default now(),
  foreign key (athlete_id, owner_id) references public.athletes (id, owner_id) on delete cascade
);

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  athlete_id uuid not null,
  type text not null check (type in ('mensual', 'trimestral', 'sesion', 'bono')),
  amount numeric(8, 2) not null check (amount > 0),
  billing_day smallint not null default 1 check (billing_day between 1 and 28),
  method text not null check (method in ('efectivo', 'bizum', 'transferencia', 'tarjeta')),
  sessions_total smallint,
  active boolean not null default true,
  start_date date not null default current_date,
  unique (id, owner_id),
  foreign key (athlete_id, owner_id) references public.athletes (id, owner_id) on delete cascade
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  athlete_id uuid not null,
  plan_id uuid,
  concept text not null,
  amount numeric(8, 2) not null check (amount > 0),
  due_date date not null,
  paid_at date,
  method text not null check (method in ('efectivo', 'bizum', 'transferencia', 'tarjeta')),
  status text not null check (status in ('pagado', 'pendiente', 'vencido')),
  check ((status = 'pagado') = (paid_at is not null)),
  foreign key (athlete_id, owner_id) references public.athletes (id, owner_id) on delete cascade,
  foreign key (plan_id, owner_id) references public.plans (id, owner_id) on delete set null (plan_id)
);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  athlete_id uuid not null,
  starts_at timestamptz not null,
  duration_min smallint not null check (duration_min between 5 and 240),
  type text not null check (type in ('medicion', 'seguimiento')),
  notes text not null default '',
  done boolean not null default false,
  foreign key (athlete_id, owner_id) references public.athletes (id, owner_id) on delete cascade
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  athlete_id uuid not null,
  body text not null,
  created_at timestamptz not null default now(),
  foreign key (athlete_id, owner_id) references public.athletes (id, owner_id) on delete cascade
);

-- Índices para las consultas por propietario y por atleta (y para que RLS sea rápido)
create index on public.athletes (owner_id);
create index on public.measurements (owner_id, athlete_id, measured_at);
create index on public.photos (owner_id, athlete_id, taken_at);
create index on public.plans (owner_id, athlete_id);
create index on public.payments (owner_id, due_date);
create index on public.payments (athlete_id);
create index on public.appointments (owner_id, starts_at);
create index on public.appointments (athlete_id);
create index on public.notes (owner_id, athlete_id);

-- RLS: una política por tabla; (select auth.uid()) se evalúa una vez por consulta
alter table public.profiles enable row level security;
create policy "perfil propio" on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

do $$
declare t text;
begin
  foreach t in array array['athletes', 'measurements', 'photos', 'plans', 'payments', 'appointments', 'notes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "solo el propietario" on public.%I for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', t);
  end loop;
end $$;

-- Storage: bucket privado; cada usuario solo accede a su carpeta <uid>/...
insert into storage.buckets (id, name, public) values ('privado', 'privado', false) on conflict (id) do nothing;

create policy "archivos propios: leer" on storage.objects for select to authenticated
  using (bucket_id = 'privado' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "archivos propios: subir" on storage.objects for insert to authenticated
  with check (bucket_id = 'privado' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "archivos propios: cambiar" on storage.objects for update to authenticated
  using (bucket_id = 'privado' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "archivos propios: borrar" on storage.objects for delete to authenticated
  using (bucket_id = 'privado' and (storage.foldername(name))[1] = (select auth.uid())::text);
