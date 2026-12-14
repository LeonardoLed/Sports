-- Ratio Sports: corrección de nombres de torneo y temporadas en la base de datos.
-- Ejecutar UNA vez en Supabase > SQL Editor. Es seguro repetirlo (no duplica años).
-- El sitio ya muestra estos nombres aunque no lo ejecutes; esto deja la base igual.

-- 1) Erratas en el nombre del torneo (conserva el año si ya lo traía)
update public.matches
set competition = regexp_replace(competition, '^NFL\s+Temporad\w*', 'NFL Temporada', 'i')
where competition ~* '^NFL\s+Temporad\w*'
  and competition !~ '^NFL Temporada( |$)';

update public.matches
set competition = regexp_replace(competition, '^UEFA\s+Champ\w*\s+League', 'UEFA Champions League', 'i')
where competition ~* '^UEFA\s+Champ\w*\s+League'
  and competition !~ '^UEFA Champions League( |$)';

-- 2) AEK Atenas vs Real Madrid -> Fase de Liga, Jornada 4
--    (mismo formato que tus otros partidos de Champions: "Fase de Liga J7").
--    Si además el torneo estuviera mal, descomenta la línea de competition.
update public.matches
set phase = 'Fase de Liga J4'
    -- , competition = 'UEFA Champions League'
where tracked_team_id = 'real_madrid'
  and rival ilike '%AEK%';

-- 3) Todo torneo sin año recibe su temporada según la fecha del partido.
--    - Año calendario (Mundial, Clausura/Apertura, CONCACAF Champions Cup,
--      Leagues Cup, amistosos, Fecha FIFA): solo el año            -> "... 2026"
--    - Resto (La Liga, Champions, NFL, Copa del Rey, etc.):
--      del 1 de agosto al 31 de julio                              -> "... 2025-2026" / "... 2026-2027"
--      Antes de agosto = temporada que empezó el año anterior.
update public.matches
set competition = competition || ' ' ||
  case
    when competition ~* '(concacaf champions|leagues cup|copa am[eé]rica|copa oro|gold cup|preparaci[oó]n|amistoso|fecha fifa|mundial|world cup|clausura|apertura)'
      then extract(year from match_date)::int::text
    when extract(month from match_date) >= 8
      then extract(year from match_date)::int::text || '-' || (extract(year from match_date)::int + 1)::text
    else (extract(year from match_date)::int - 1)::text || '-' || extract(year from match_date)::int::text
  end
where competition <> 'Sin competición'
  and competition !~ '(19|20)[0-9]{2}';

-- 4) NFL Temporada 2025-2026: temporada perdida (Cowboys)
--    Se marca como cierre del torneo su ÚLTIMO partido de esa temporada, con estado
--    'eliminado' (el sitio lo muestra como "Torneo perdido"). Debe ir DESPUÉS del paso 3.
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
where id in (select id from ultimo);

-- 5) Verificación: cada torneo con su temporada y cuántos partidos tiene
select competition, count(*) as partidos, min(match_date) as primer_partido, max(match_date) as ultimo_partido
from public.matches
group by competition
order by max(match_date) desc, competition;
