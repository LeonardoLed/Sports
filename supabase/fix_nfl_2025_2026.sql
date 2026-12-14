-- Ratio Sports: cierra la temporada NFL 2025-2026 de los Cowboys como perdida.
-- Es SOLO el paso nuevo; los demás ya los ejecutaste en fix_nombres_y_temporadas.sql.
-- Requisito: que el nombre ya diga 'NFL Temporada 2025-2026' (lo hizo el paso 3 anterior).
-- Seguro de repetir: siempre marca el mismo partido (el último de esa temporada).

with ultimo as (
  select id
  from public.matches
  where tracked_team_id = 'cowboys'
    and competition = 'NFL Temporada 2025-2026'
  order by match_date desc, id desc
  limit 1
)
update public.matches
set title_decision = true,
    title_status   = 'eliminado',
    title_won      = false,
    tournament_id  = 'nfl_temporada_2025_2026'
where id in (select id from ultimo)
returning id, match_date, rival, competition, phase, title_status;
-- Debe devolver 1 fila. Si devuelve 0, el nombre del torneo aún no tiene la temporada:
-- ejecuta primero fix_nombres_y_temporadas.sql.
