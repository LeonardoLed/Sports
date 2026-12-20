#!/usr/bin/env node
/* Genera supabase/fix_origenes_pais_federacion.sql a partir de assets/js/data/origins.js,
   para que la página y la base de datos usen EXACTAMENTE el mismo catálogo.
   Uso:  node tools/generate_origins_sql.js */
const fs=require('fs'), vm=require('vm'), path=require('path');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const ctx={}; vm.createContext(ctx);
vm.runInContext(read('assets/js/data/origins.js')+'\n'+read('assets/js/data/sports-data.js')+'\nthis.__=({COUNTRY_GROUPS,COUNTRY_ALIAS,CLUB_COUNTRIES,TEAMS});',ctx);
const {COUNTRY_GROUPS,COUNTRY_ALIAS,CLUB_COUNTRIES,TEAMS}=ctx.__;

// misma normalización que normalizeKey() de core/ui.js
const key=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\bfc\b|\bsc\b|\bclub\b/g,'').replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'');
const q=s=>"'"+String(s).replace(/'/g,"''")+"'";

const geo={};                                   // clave -> {country,federation,region}
COUNTRY_GROUPS.forEach(g=>g.countries.forEach(c=>{ if(geo[key(c)]) throw new Error('País repetido: '+c); geo[key(c)]={country:c,federation:g.federation,region:g.region}; }));
const countryKey={};                            // clave -> país canónico (incluye alias)
Object.entries(geo).forEach(([k,g])=>countryKey[k]=g.country);
Object.entries(COUNTRY_ALIAS).forEach(([alias,canon])=>{ if(!geo[key(canon)]) throw new Error('Alias a país inexistente: '+canon); countryKey[key(alias)]=geo[key(canon)].country; });
const club={};
Object.entries(CLUB_COUNTRIES).forEach(([country,list])=>list.forEach(n=>{
  if(!geo[key(country)]) throw new Error('País de club inexistente: '+country);
  const k=key(n); if(club[k]&&club[k]!==country) throw new Error('Club ambiguo: '+n); club[k]=country;
}));

// equipos que sigo (la NFL no se toca: sus origenes son divisiones y casi nunca es internacional)
const tracked=Object.entries(TEAMS).filter(([,t])=>t.sport!=='nfl').map(([id,t])=>{
  if(t.type==='Selección'){ const g=geo[key(t.name)]; if(!g) throw new Error('Selección sin país: '+t.name); return [id,'seleccion',`${g.federation} · ${g.region}`]; }
  const g=geo[key(t.country)]; if(!g) throw new Error('Club sin país: '+t.country); return [id,'club',g.country];
});

const rows=(arr,fn)=>arr.map(fn).join(',\n  ');
const sql=`-- Ratio Sports: origen de los partidos internacionales.
--   CLUB       -> su PAÍS                      (Arsenal: Inglaterra)
--   SELECCIÓN  -> su FEDERACIÓN · REGIÓN       (Portugal: UEFA · Europa)
-- GENERADO por tools/generate_origins_sql.js desde assets/js/data/origins.js: no editar a mano.
-- Ejecutar en Supabase > SQL Editor. Es seguro repetirlo. No cambia tablas ni columnas:
-- actualiza rival_country, local_origin y visitor_origin SOLO de partidos internacionales
-- (los nacionales no muestran origen) y NO toca los de la NFL.
-- La página ya calcula lo mismo al mostrarlos; esto deja la base igual.

-- 1) Mismo criterio de nombres que usa la página: sin acentos, mayúsculas ni "FC", "SC", "Club".
create or replace function pg_temp.norm_key(t text) returns text language sql immutable as $fn$
  select trim(both '_' from regexp_replace(
    regexp_replace(
      translate(lower(coalesce(t,'')), 'áàâãäåéèêëíìîïóòôõöúùûüñçÿý', 'aaaaaaeeeeiiiiooooouuuuncyy'),
      '\\m(fc|sc|club)\\M', '', 'g'),
    '[^a-z0-9]+', '_', 'g'))
$fn$;

-- 2) Catálogo (tablas temporales: desaparecen al cerrar la sesión)
drop table if exists pg_temp.o_country_geo;  drop table if exists pg_temp.o_country_key;
drop table if exists pg_temp.o_club_country; drop table if exists pg_temp.o_tracked;
create temp table o_country_geo (country text primary key, federation text not null, region text not null);
create temp table o_country_key (key text primary key, country text not null);
create temp table o_club_country (club_key text primary key, country text not null);
create temp table o_tracked (team_id text primary key, kind text not null, own_origin text not null);

insert into o_country_geo values
  ${rows(Object.values(geo),g=>`(${q(g.country)}, ${q(g.federation)}, ${q(g.region)})`)};

insert into o_country_key values
  ${rows(Object.entries(countryKey),([k,c])=>`(${q(k)}, ${q(c)})`)};

insert into o_club_country values
  ${rows(Object.entries(club),([k,c])=>`(${q(k)}, ${q(c)})`)};

insert into o_tracked values
  ${rows(tracked,([id,kind,o])=>`(${q(id)}, ${q(kind)}, ${q(o)})`)};

-- 3) Actualizar partidos internacionales
with cand as (
  select m.id, t.kind, t.own_origin,
    coalesce(
      case when t.kind = 'seleccion' then (select ck.country from o_country_key ck where ck.key = pg_temp.norm_key(m.rival)) end,
      case when t.kind = 'club'      then (select cc.country from o_club_country cc where cc.club_key = pg_temp.norm_key(m.rival)) end,
      (select ck.country from o_country_key ck where ck.key = pg_temp.norm_key(m.rival_country))
    ) as country
  from public.matches m
  join o_tracked t on t.team_id = m.tracked_team_id
  where m.international
)
update public.matches m
set rival_country  = c.country,
    local_origin   = case when m.venue_side = 'away'
                          then case when c.kind = 'seleccion' then g.federation || ' · ' || g.region else g.country end
                          else c.own_origin end,
    visitor_origin = case when m.venue_side = 'away'
                          then c.own_origin
                          else case when c.kind = 'seleccion' then g.federation || ' · ' || g.region else g.country end end
from cand c
join o_country_geo g on g.country = c.country
where m.id = c.id;

-- 4) Pendientes: rivales internacionales que el catálogo no reconoce.
--    Si no devuelve filas, todo quedó resuelto. Si devuelve filas, captura el país del rival
--    (columna rival_country) en Gestión o con un UPDATE, y vuelve a ejecutar este script.
select m.tracked_team_id as equipo, m.rival, m.rival_country as pais_capturado, count(*) as partidos
from public.matches m
join o_tracked t on t.team_id = m.tracked_team_id
where m.international
  and not exists (
    select 1 from o_country_key ck
    where ck.key in (pg_temp.norm_key(m.rival_country))
       or (t.kind = 'seleccion' and ck.key = pg_temp.norm_key(m.rival))
  )
  and not (t.kind = 'club' and exists (select 1 from o_club_country cc where cc.club_key = pg_temp.norm_key(m.rival)))
group by m.tracked_team_id, m.rival, m.rival_country
order by partidos desc, m.rival;
`;
const outFile=path.join(root,'supabase/fix_origenes_pais_federacion.sql');
if(process.argv.includes('--check')){            // usado por las pruebas: el SQL debe coincidir con el catálogo
  if(!fs.existsSync(outFile)||fs.readFileSync(outFile,'utf8')!==sql){ console.error('El SQL está desfasado del catálogo: ejecuta  node tools/generate_origins_sql.js'); process.exit(1); }
  console.log('PASS el SQL de orígenes coincide con data/origins.js'); process.exit(0);
}
fs.writeFileSync(outFile,sql);
console.log(`SQL generado: ${Object.keys(geo).length} países, ${Object.keys(countryKey).length} claves de país, ${Object.keys(club).length} clubes, ${tracked.length} equipos seguidos`);
