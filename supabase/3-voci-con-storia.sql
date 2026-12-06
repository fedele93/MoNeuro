-- =====================================================================
--  Neuro Reparto - PASSO 3: voci "con una storia"
--
--  Da eseguire dopo 1-base.sql e 2-ospedali-rubrica.sql, in:
--  Supabase -> SQL Editor -> New query -> Run. Si può rieseguire senza danni.
--
--  Aggiunge solo colonne (nessuna regola di accesso cambia):
--  - a ogni voce dell'elenco: tipo, data, fine (per le terapie), esito, nota;
--  - a ogni paziente: età, diagnosi, dimissione prevista, diario.
--  Finché questo script non è stato eseguito l'app online continua a funzionare
--  come prima (le voci spuntate si nascondono, senza data né esito): l'app si
--  accorge da sola se le colonne ci sono.
-- =====================================================================

alter table public.attivita add column if not exists tipo text;          -- esame | consulenza | terapia | pratica | promemoria
alter table public.attivita add column if not exists data date;          -- quando (per una terapia: inizio)
alter table public.attivita add column if not exists data_fine date;     -- fine della terapia
alter table public.attivita add column if not exists esito text not null default '';
alter table public.attivita add column if not exists nota text not null default '';
do $$ begin
  alter table public.attivita add constraint attivita_tipo_ck
    check (tipo is null or tipo in ('esame', 'consulenza', 'terapia', 'pratica', 'promemoria'));
exception when duplicate_object then null; end $$;

alter table public.pazienti add column if not exists eta text not null default '';
alter table public.pazienti add column if not exists diagnosi text not null default '';
alter table public.pazienti add column if not exists dim_data date;                          -- dimissione prevista
alter table public.pazienti add column if not exists dim_destinazione text not null default '';
alter table public.pazienti add column if not exists dim_note text not null default '';
alter table public.pazienti add column if not exists diario jsonb not null default '[]'::jsonb; -- [{ id, data, testo, creata_il }]
