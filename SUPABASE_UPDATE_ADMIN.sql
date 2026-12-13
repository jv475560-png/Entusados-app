-- ============================================================================
--  ENTUSADOS · Actualizacion para el panel Admin / Orden
--  Ejecutar completo en Supabase → SQL Editor.
--  No borra pedidos ni datos: solo reemplaza dos funciones.
-- ============================================================================

-- Precios actualizados de arepas.
update public.products set price = 4000 where slug = 'arepa-queso';
update public.products set price = 8500 where slug in ('arepa-pollo', 'arepa-mixta', 'arepa-carne');

-- Marca de entrega al domiciliario (no confundir con entregado al cliente).
alter table public.orders add column if not exists handed_to_courier_at timestamptz;

-- Numeros de orden simples: 01, 02, ... 99, 100, 101...
create or replace function public.fn_order_before_insert()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_route   record;
  v_fee     numeric(12, 2);
begin
  if new.code is null or new.code = '' then
    new.code := lpad(nextval('public.order_code_seq')::text, 2, '0');
  end if;

  -- Los pedidos de reparto SIEMPRE se resuelven por cobertura.
  if new.channel in ('own_delivery', 'front_delivery', 'rappi', 'didi') then
    select * into v_route
    from public.resolve_delivery_channel(
      new.delivery_lat,
      new.delivery_lng,
      new.delivery_neighborhood,
      new.delivery_address
    );

    if v_route.handling = 'front' then
      new.channel := 'front_delivery'::public.order_channel;
      new.channel_source := 'front';
    else
      new.channel := case when v_route.channel = 'own'
                          then 'own_delivery'::public.order_channel
                          else v_route.channel::text::public.order_channel end;
      new.channel_source := case when v_route.is_fallback then 'fallback' else 'coverage' end;
    end if;

    new.delivery_zone_id := v_route.zone_id;
    new.delivery_zone_name := v_route.zone_name;

    select coalesce(nullif(value, '')::numeric, 3500)
      into v_fee
    from public.app_settings where key = 'delivery_fee';
    new.delivery_fee := coalesce(nullif(new.delivery_fee, 0), v_fee, 3500);
  else
    -- local / pickup / dine_in no pagan domicilio
    new.delivery_fee := 0;
    new.delivery_zone_id := null;
    new.delivery_zone_name := null;
  end if;

  if new.status = 'preparing' and new.accepted_at is null then
    new.accepted_at := now();
  end if;

  return new;
end;
$$;

-- Ajusta el consecutivo para que la proxima orden sea 01 si aun no hay
-- codigos numericos; si ya existen, continua desde el mayor.
select setval(
  'public.order_code_seq',
  coalesce((select max(code::int) from public.orders where code ~ '^\d+$'), 0) + 1,
  false
);

-- Utilidad neta estimada: 50% de las ventas del turno menos gastos.
create or replace function public.fn_cash_closure_compute()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_cash numeric(12, 2);
  v_digital numeric(12, 2);
  v_expenses numeric(12, 2);
  v_end timestamptz := coalesce(new.closed_at, now());
begin
  select coalesce(sum(total), 0) into v_cash
  from public.orders
  where payment_status = 'confirmed'
    and payment_method = 'cash'
    and created_at >= new.opened_at and created_at <= v_end;

  select coalesce(sum(total), 0) into v_digital
  from public.orders
  where payment_status = 'confirmed'
    and payment_method <> 'cash'
    and created_at >= new.opened_at and created_at <= v_end;

  select coalesce(sum(amount), 0) into v_expenses
  from public.expenses where cash_closure_id = new.id;

  new.cash_income := v_cash;
  new.digital_income := v_digital;
  new.expenses_total := v_expenses;
  new.expected_cash := new.opening_cash + v_cash - v_expenses;
  new.net_profit := round((v_cash + v_digital) * 0.5 - v_expenses, 2);

  if new.closed_at is not null then
    new.difference := coalesce(new.closing_cash, 0) - new.expected_cash;
  else
    new.difference := null;
  end if;

  return new;
end;
$$;

-- Tokens de notificaciones nativas del APK.
create table if not exists public.push_tokens (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  token       text not null,
  platform    text not null default 'android',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, token)
);

create index if not exists push_tokens_user_idx on public.push_tokens (user_id);

alter table public.push_tokens enable row level security;

drop policy if exists push_tokens_own on public.push_tokens;
create policy push_tokens_own on public.push_tokens
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update, delete on public.push_tokens to authenticated;
