-- =====================================================================
--  Neuro Reparto - PASSO 2: più ospedali, tre ruoli, rubrica
--
--  Da eseguire DOPO 1-base.sql, in: Supabase -> SQL Editor -> New query -> Run.
--  Si può rieseguire senza danni: aggiunge solo ciò che manca e non cancella dati.
--
--  Cosa introduce
--  - OSPEDALI: ogni reparto (e quindi ogni letto, paziente e attività), ogni
--    utente, ogni pacchetto e ogni voce di rubrica appartiene a un ospedale.
--  - TRE RUOLI:  'super'  crea gli ospedali e i loro amministratori;
--                'admin'  gestisce utenti, reparti, letti e rubrica del PROPRIO ospedale;
--                'medico' lavora sui pazienti del proprio ospedale.
--  - SEPARAZIONE: le regole di sicurezza (RLS) qui sotto impediscono a chiunque
--    di leggere o scrivere righe di un ospedale diverso dal proprio. Vale anche
--    per il super amministratore, che dall'app vede i dati clinici solo del
--    proprio ospedale; degli altri vede soltanto nome, utenti e richieste.
--  - RUBRICA: numeri utili, una per ospedale.
--
--  Dati già presenti: vengono tutti assegnati a un primo ospedale, chiamato
--  "Ospedale 1" (si rinomina dall'app). Gli utenti esistenti restano com'erano.
--  Dopo lo script, per diventare super amministratore eseguire UNA volta:
--     update public.profili set ruolo = 'super' where email = 'la-tua-email@esempio.it';
-- =====================================================================

-- ---------- OSPEDALI ----------
create table if not exists public.ospedali (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  creato_il timestamptz not null default now()
);

-- ---------- RUOLI E APPARTENENZA ----------
alter table public.profili drop constraint if exists profili_ruolo_ck;
alter table public.profili add constraint profili_ruolo_ck check (ruolo in ('medico', 'admin', 'super'));
alter table public.profili add column if not exists ospedale_id uuid references public.ospedali(id) on delete restrict;
create index if not exists profili_ospedale_idx on public.profili(ospedale_id);

alter table public.reparti add column if not exists ospedale_id uuid references public.ospedali(id) on delete restrict;
alter table public.pacchetti add column if not exists ospedale_id uuid references public.ospedali(id) on delete cascade;
alter table public.richieste_accesso add column if not exists ospedale_id uuid references public.ospedali(id) on delete set null;

-- dati già presenti (installazione nata con un solo ospedale): creo "Ospedale 1" e gli assegno tutto
do $$
declare v_osp uuid;
begin
  if exists (select 1 from public.reparti where ospedale_id is null)
     or exists (select 1 from public.profili where ospedale_id is null and ruolo <> 'super') then
    select id into v_osp from public.ospedali order by creato_il limit 1;
    if v_osp is null then
      insert into public.ospedali (nome) values ('Ospedale 1') returning id into v_osp;
    end if;
    update public.reparti set ospedale_id = v_osp where ospedale_id is null;
    update public.profili set ospedale_id = v_osp where ospedale_id is null and ruolo <> 'super';
    -- i pacchetti in uso diventano quelli del primo ospedale (i modelli vengono ricreati più sotto)
    if not exists (select 1 from public.pacchetti where ospedale_id is not null) then
      update public.pacchetti set ospedale_id = v_osp where ospedale_id is null;
    end if;
  end if;
end $$;

alter table public.reparti alter column ospedale_id set not null;
create index if not exists reparti_ospedale_idx on public.reparti(ospedale_id);
-- il nome del reparto è unico dentro l'ospedale, non più in assoluto (due ospedali possono avere "Neurologia")
alter table public.reparti drop constraint if exists reparti_nome_key;
create unique index if not exists reparti_nome_per_ospedale on public.reparti(ospedale_id, nome);
alter table public.pacchetti drop constraint if exists pacchetti_nome_key;
create unique index if not exists pacchetti_nome_per_ospedale on public.pacchetti(ospedale_id, nome);

-- =====================================================================
--  CHI SONO: funzioni usate dalle regole di sicurezza
--  ("security definer" = leggono profili senza passare dalle regole stesse)
-- =====================================================================
create or replace function public.mio_ospedale()
returns uuid language sql stable security definer set search_path = public as $$
  select ospedale_id from public.profili
  where id = auth.uid() and attivo and (scadenza is null or scadenza >= current_date);
$$;
create or replace function public.is_super()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profili
                 where id = auth.uid() and ruolo = 'super' and attivo and (scadenza is null or scadenza >= current_date));
$$;
-- amministratore = amministratore di ospedale oppure super amministratore
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profili
                 where id = auth.uid() and ruolo in ('admin', 'super') and attivo and (scadenza is null or scadenza >= current_date));
$$;
-- il reparto appartiene al mio ospedale?
create or replace function public.reparto_mio(p_reparto uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.reparti r where r.id = p_reparto and r.ospedale_id = public.mio_ospedale());
$$;

-- valori predefiniti: chi inserisce una riga senza indicare l'ospedale la crea nel proprio
alter table public.reparti alter column ospedale_id set default public.mio_ospedale();
alter table public.pacchetti alter column ospedale_id set default public.mio_ospedale();

-- =====================================================================
--  PROFILI: chi può cambiare cosa
--  - ruolo, stato, scadenza, email e ospedale li cambia solo un amministratore;
--  - l'amministratore di ospedale agisce solo sugli utenti del proprio ospedale,
--    non può spostarli altrove, né creare o toccare un super amministratore;
--  - deve restare sempre almeno un super amministratore attivo.
--  (auth.uid() nullo = editor SQL o funzioni server: nessun limite, come prima)
-- =====================================================================
create or replace function public.proteggi_profilo()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_riservati boolean;
begin
  v_riservati := new.ruolo is distinct from old.ruolo or new.attivo is distinct from old.attivo
    or new.scadenza is distinct from old.scadenza or new.email is distinct from old.email
    or new.ospedale_id is distinct from old.ospedale_id;
  if auth.uid() is not null and v_riservati then
    if public.is_super() then
      null; -- può tutto
    elsif public.is_admin() then
      if old.ospedale_id is distinct from public.mio_ospedale() or new.ospedale_id is distinct from old.ospedale_id then
        raise exception 'Puoi gestire solo gli utenti del tuo ospedale';
      end if;
      if old.ruolo = 'super' or new.ruolo = 'super' then
        raise exception 'Solo un super amministratore può gestire i super amministratori';
      end if;
    else
      raise exception 'Solo un amministratore può modificare ruolo, stato, scadenza o ospedale';
    end if;
  end if;
  if old.ruolo = 'super' and old.attivo and (new.ruolo <> 'super' or not new.attivo)
     and exists (select 1 from public.profili where ruolo = 'super')  -- la regola vale da quando esiste un super
     and not exists (select 1 from public.profili where ruolo = 'super' and attivo and id <> old.id) then
    raise exception 'Deve restare almeno un super amministratore attivo';
  end if;
  return new;
end $$;
drop trigger if exists profili_proteggi on public.profili;
create trigger profili_proteggi before update on public.profili
  for each row execute function public.proteggi_profilo();

-- =====================================================================
--  RUBRICA: numeri utili dell'ospedale
-- =====================================================================
create table if not exists public.rubrica (
  id uuid primary key default gen_random_uuid(),
  ospedale_id uuid not null references public.ospedali(id) on delete cascade default public.mio_ospedale(),
  gruppo text not null default '',     -- es. "Pronto Soccorso", "Radiologia"
  nome text not null,                  -- es. "Medico di guardia"
  numero text not null default '',
  note text not null default '',
  ordine int not null default 0,
  aggiornato_il timestamptz not null default now(),
  aggiornato_da uuid references auth.users(id) on delete set null default auth.uid()
);
create index if not exists rubrica_ospedale_idx on public.rubrica(ospedale_id);
do $$ begin
  alter table public.rubrica add constraint rubrica_ck check (
    length(nome) between 1 and 120 and length(gruppo) <= 80 and length(numero) <= 60 and length(note) <= 500);
exception when duplicate_object then null; end $$;
create or replace function public.tocca_rubrica()
returns trigger language plpgsql as $$
begin
  new.aggiornato_il := now();
  new.aggiornato_da := auth.uid();
  return new;
end $$;
drop trigger if exists rubrica_tocca on public.rubrica;
create trigger rubrica_tocca before update on public.rubrica
  for each row execute function public.tocca_rubrica();

-- =====================================================================
--  SICUREZZA (Row Level Security): ognuno vede solo il proprio ospedale
-- =====================================================================
alter table public.ospedali enable row level security;
alter table public.rubrica  enable row level security;

-- OSPEDALI: i nomi sono visibili a tutti (servono nella pagina "Richiedi accesso"); li gestisce solo il super
drop policy if exists "leggi ospedali" on public.ospedali;
create policy "leggi ospedali" on public.ospedali for select to anon, authenticated using (true);
drop policy if exists "super ospedali" on public.ospedali;
create policy "super ospedali" on public.ospedali for all to authenticated
  using ((select public.is_super())) with check ((select public.is_super()));

-- PROFILI: il proprio, quelli dei colleghi dello stesso ospedale; il super li vede tutti
drop policy if exists "leggi profili" on public.profili;
create policy "leggi profili" on public.profili for select to authenticated
  using (id = auth.uid() or ospedale_id = (select public.mio_ospedale()) or (select public.is_super()));
drop policy if exists "modifica proprio profilo" on public.profili;
create policy "modifica proprio profilo" on public.profili for update to authenticated
  using ((id = auth.uid() and (select public.utente_attivo()))
         or ((select public.is_admin()) and ospedale_id = (select public.mio_ospedale()))
         or (select public.is_super()))
  with check ((id = auth.uid() and (select public.utente_attivo()))
         or ((select public.is_admin()) and ospedale_id = (select public.mio_ospedale()))
         or (select public.is_super()));

-- REPARTI: li legge chi è dell'ospedale, li gestisce l'amministratore dell'ospedale
drop policy if exists "leggi reparti" on public.reparti;
create policy "leggi reparti" on public.reparti for select to authenticated
  using (ospedale_id = (select public.mio_ospedale()));
drop policy if exists "admin reparti" on public.reparti;
create policy "admin reparti" on public.reparti for all to authenticated
  using ((select public.is_admin()) and ospedale_id = (select public.mio_ospedale()))
  with check ((select public.is_admin()) and ospedale_id = (select public.mio_ospedale()));

-- LETTI, PAZIENTI, ATTIVITÀ: solo quelli dei reparti del proprio ospedale
drop policy if exists "medici letti" on public.letti;
create policy "medici letti" on public.letti for all to authenticated
  using (public.reparto_mio(reparto_id)) with check (public.reparto_mio(reparto_id));
drop policy if exists "medici pazienti" on public.pazienti;
create policy "medici pazienti" on public.pazienti for all to authenticated
  using (public.reparto_mio(reparto_id)) with check (public.reparto_mio(reparto_id));
drop policy if exists "medici attivita" on public.attivita;
create policy "medici attivita" on public.attivita for all to authenticated
  using (public.reparto_mio(reparto_id)) with check (public.reparto_mio(reparto_id));

-- PACCHETTI: quelli del proprio ospedale (le righe senza ospedale sono i modelli: non visibili dall'app)
drop policy if exists "medici pacchetti" on public.pacchetti;
create policy "medici pacchetti" on public.pacchetti for all to authenticated
  using (ospedale_id = (select public.mio_ospedale())) with check (ospedale_id = (select public.mio_ospedale()));

-- RUBRICA: la leggono tutti quelli dell'ospedale, la modifica l'amministratore dell'ospedale
drop policy if exists "leggi rubrica" on public.rubrica;
create policy "leggi rubrica" on public.rubrica for select to authenticated
  using (ospedale_id = (select public.mio_ospedale()));
drop policy if exists "admin rubrica" on public.rubrica;
create policy "admin rubrica" on public.rubrica for all to authenticated
  using ((select public.is_admin()) and ospedale_id = (select public.mio_ospedale()))
  with check ((select public.is_admin()) and ospedale_id = (select public.mio_ospedale()));

-- RICHIESTE DI ACCESSO: l'amministratore vede quelle per il proprio ospedale, il super tutte
drop policy if exists "admin richieste" on public.richieste_accesso;
create policy "admin richieste" on public.richieste_accesso for all to authenticated
  using ((select public.is_super()) or ((select public.is_admin()) and ospedale_id = (select public.mio_ospedale())))
  with check ((select public.is_super()) or ((select public.is_admin()) and ospedale_id = (select public.mio_ospedale())));

-- COERENZA: il reparto di un paziente è sempre quello del suo letto, e il reparto di un'attività è
-- sempre quello del suo paziente. Lo decide il database, non l'app: così una riga non può finire
-- "a cavallo" tra due reparti (o due ospedali), nemmeno se un telefono ha dati non aggiornati.
-- Questi controlli scattano PRIMA delle regole di sicurezza, che quindi giudicano il reparto vero.
create or replace function public.paziente_coerente()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_reparto uuid;
begin
  select reparto_id into v_reparto from public.letti where id = new.letto_id;
  if v_reparto is null then raise exception 'Letto non trovato'; end if;
  new.reparto_id := v_reparto;
  return new;
end $$;
drop trigger if exists pazienti_coerente on public.pazienti;
create trigger pazienti_coerente before insert or update of letto_id, reparto_id on public.pazienti
  for each row execute function public.paziente_coerente();

create or replace function public.attivita_coerente()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_reparto uuid;
begin
  select reparto_id into v_reparto from public.pazienti where id = new.paziente_id;
  if v_reparto is null then raise exception 'Paziente non trovato'; end if;
  new.reparto_id := v_reparto;
  return new;
end $$;
drop trigger if exists attivita_coerente on public.attivita;
create trigger attivita_coerente before insert or update of paziente_id, reparto_id on public.attivita
  for each row execute function public.attivita_coerente();

-- =====================================================================
--  FUNZIONI
-- =====================================================================
-- crea un reparto (nel proprio ospedale) con i suoi letti numerati 1..N
create or replace function public.crea_reparto(p_nome text, p_letti int default 0)
returns uuid language plpgsql security invoker set search_path = public as $$
declare v_id uuid; v_ordine int; v_osp uuid;
begin
  v_osp := public.mio_ospedale();
  if v_osp is null then raise exception 'Il tuo account non è assegnato a un ospedale'; end if;
  if length(trim(p_nome)) = 0 then raise exception 'Nome del reparto mancante'; end if;
  if p_letti < 0 or p_letti > 200 then raise exception 'Numero di letti non valido'; end if;
  select coalesce(max(ordine), 0) + 1 into v_ordine from public.reparti where ospedale_id = v_osp;
  insert into public.reparti (nome, ordine, ospedale_id) values (trim(p_nome), v_ordine, v_osp) returning id into v_id;
  insert into public.letti (reparto_id, nome, ordine)
  select v_id, n::text, n from generate_series(1, p_letti) as n;
  return v_id;
end $$;
grant execute on function public.crea_reparto(text, int) to authenticated;

-- le chiavi delle notifiche sono uniche per tutta l'installazione: le imposta solo il super
create or replace function public.imposta_chiavi_notifiche(p_pubblica text, p_privata text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_super() then raise exception 'Solo un super amministratore'; end if;
  insert into public.impostazioni values ('vapid_public', p_pubblica)
    on conflict (chiave) do update set valore = excluded.valore;
  insert into public.segreti values ('vapid_private', p_privata)
    on conflict (chiave) do update set valore = excluded.valore;
end $$;

-- =====================================================================
--  PACCHETTI DI ATTIVITÀ: modelli e copia nei nuovi ospedali
--  Le righe con ospedale_id nullo sono i MODELLI: ogni nuovo ospedale ne riceve una copia,
--  che poi modifica liberamente dall'app.
-- =====================================================================
insert into public.pacchetti (nome, ordine, voci, ospedale_id)
select v.nome, v.ordine, v.voci::jsonb, null from (values
  ('Ingresso (generale)', 1, '[{"t":"Riconciliazione terapia domiciliare"},{"t":"Esami ematici di ingresso","f":["Emocromo","Funzionalità renale ed elettroliti","Funzionalità epatica","Coagulazione","Glicemia"]},{"t":"ECG"},{"t":"Valutazione rischio cadute e lesioni da pressione"},{"t":"Contatto con i familiari / caregiver"}]'),
  ('Ictus ischemico', 2, '[{"t":"TC encefalo di controllo a 24h"},{"t":"RM encefalo"},{"t":"Ecocolordoppler TSA"},{"t":"Ecocardiogramma"},{"t":"Monitoraggio ECG / Holter"},{"t":"Esami fattori di rischio","f":["Profilo lipidico","HbA1c","TSH"]},{"t":"Screening disfagia"},{"t":"Valutazione fisiatrica"},{"t":"Valutazione logopedica"},{"t":"Impostare terapia antitrombotica"},{"t":"Profilassi TVP"}]'),
  ('Post trombolisi / trombectomia', 3, '[{"t":"NIHSS seriati"},{"t":"Monitoraggio PA"},{"t":"Glicemia"},{"t":"TC encefalo di controllo a 24h"},{"t":"Antitrombotici solo dopo TC di controllo"}]'),
  ('Ictus emorragico', 4, '[{"t":"TC encefalo di controllo"},{"t":"Angio-TC"},{"t":"Controllo PA al target"},{"t":"Coagulazione / reverse anticoagulante"},{"t":"Consulenza neurochirurgica"},{"t":"Screening disfagia"},{"t":"Valutazione fisiatrica"}]'),
  ('Crisi epilettica', 5, '[{"t":"EEG"},{"t":"RM encefalo"},{"t":"Esami","f":["Glicemia","Elettroliti, Ca, Mg","CK","Livelli antiepilettici"]},{"t":"ECG"},{"t":"Valutare terapia antiepilettica"},{"t":"Informare su idoneità alla guida"}]'),
  ('Malattia demielinizzante', 6, '[{"t":"RM encefalo e midollo con mdc"},{"t":"Rachicentesi","f":["Esame chimico-fisico","Bande oligoclonali","Indice IgG"]},{"t":"Potenziali evocati"},{"t":"Esami","f":["Vitamina D","Autoimmunità","Anticorpi AQP4 / MOG"]},{"t":"Programmare terapia"}]'),
  ('Dimissione', 7, '[{"t":"Lettera di dimissione"},{"t":"Prescrizioni / piani terapeutici"},{"t":"Prenotare controllo ambulatoriale"},{"t":"Esami da eseguire dopo la dimissione"},{"t":"Riabilitazione / continuità assistenziale"}]')
) as v(nome, ordine, voci)
where not exists (select 1 from public.pacchetti where ospedale_id is null);

create or replace function public.ospedale_nuovo()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.pacchetti (nome, ordine, voci, ospedale_id)
  select nome, ordine, voci, new.id from public.pacchetti where ospedale_id is null;
  return new;
end $$;
drop trigger if exists ospedali_nuovo on public.ospedali;
create trigger ospedali_nuovo after insert on public.ospedali
  for each row execute function public.ospedale_nuovo();

-- =====================================================================
--  TEMPO REALE E PERMESSI
-- =====================================================================
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.rubrica; exception when duplicate_object then null; end;
  end if;
end $$;

grant select on public.ospedali to anon, authenticated;
grant insert, update, delete on public.ospedali to authenticated;
grant select, insert, update, delete on public.rubrica to authenticated;
grant all on public.ospedali, public.rubrica to service_role;
revoke all on public.rubrica from anon;
revoke all on public.segreti from authenticated, anon;
revoke execute on function public.imposta_chiavi_notifiche(text, text) from anon;
