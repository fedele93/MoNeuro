-- =====================================================================
--  Neuro Reparto - PASSO 4: cartella (ingresso, SDO, dimissione)
--
--  Da eseguire dopo 3-voci-con-storia.sql, in:
--  Supabase -> SQL Editor -> New query -> Run. Si può rieseguire senza danni.
--
--  Aggiunge una sola colonna al paziente (nessuna regola di accesso cambia):
--  lo stato degli adempimenti di cartella, cioè frontespizio, consensi,
--  contatti del familiare, riconciliazione, SDO, lettera, prescrizioni,
--  certificato, dimissione in cartella e su Edotto.
--    { "<voce>": { "s": "fatta" | "no", "nota": "...", "il": "..." } }
--  Finché questo script non è stato eseguito l'app online non mostra la
--  riga "Cartella": si accorge da sola se la colonna c'è.
-- =====================================================================

alter table public.pazienti add column if not exists cartella jsonb;
