/* Rutas de imágenes y torneos: viven en logos-config.js (archivo aparte).
   Si ese archivo no está presente (p.ej. en la vista previa del chat),
   caemos en objetos vacíos y el dashboard usa los respaldos normales. */
const TEAM_LOGOS = window.TEAM_LOGOS || {};
const RIVAL_LOGOS = window.RIVAL_LOGOS || {};
const resolveRivalLogo = window.resolveRivalLogo || ((name)=>RIVAL_LOGOS[name] || RIVAL_LOGOS[normalizeKey(name)] || `logos/rivales/${normalizeKey(name)}.png`);
const resolveTournamentLogo = window.resolveTournamentLogo || ((name)=>`logos/torneos/${normalizeKey(name)}.png`);
const resolveTeamLogo = window.resolveTeamLogo || ((id,name)=>TEAM_LOGOS[id] || `logos/equipos/${normalizeKey(name||id)}.png`);
const TOURNAMENTS_CONFIG = window.TOURNAMENTS || {};
const BACKGROUND_IMAGE = window.BACKGROUND_IMAGE || '';

// Bandera del país al que pertenece cada equipo — SVG dibujado a mano
// (no depende de fuentes emoji, así que se ve igual en cualquier sistema).
const FLAG_SVG = {
  es: `<svg viewBox="0 0 30 20" width="22" height="15"><rect width="30" height="20" fill="#c60b1e"/><rect y="5" width="30" height="10" fill="#ffc400"/></svg>`,
  mx: `<svg viewBox="0 0 30 20" width="22" height="15"><rect width="10" height="20" fill="#006341"/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#ce1126"/><circle cx="15" cy="10" r="2.4" fill="#8b5a2b"/></svg>`,
  sa: `<svg viewBox="0 0 30 20" width="22" height="15"><rect width="30" height="20" fill="#0a5c36"/><rect x="6" y="8.5" width="14" height="1.6" fill="#fff"/><circle cx="22" cy="9.3" r="1.4" fill="#fff"/></svg>`,
  pt: `<svg viewBox="0 0 30 20" width="22" height="15"><rect width="30" height="20" fill="#ff0000"/><rect width="12" height="20" fill="#006600"/><circle cx="12" cy="10" r="4" fill="#ffcc00" stroke="#ff0000" stroke-width="0.6"/></svg>`,
  us: `<svg viewBox="0 0 30 20" width="22" height="15">
        <rect width="30" height="20" fill="#fff"/>
        ${[0,1,2,3,4,5,6].map(i=>`<rect y="${i*2*20/13}" width="30" height="${20/13}" fill="#b22234"/>`).join('')}
        <rect width="14" height="10.8" fill="#3c3b6e"/>
      </svg>`,
};
const TEAM_FLAG = {
  real_madrid: FLAG_SVG.es,
  pumas: FLAG_SVG.mx,
  al_nassr: FLAG_SVG.sa,
  sel_mex: FLAG_SVG.mx,
  sel_por: FLAG_SVG.pt,
  cowboys: FLAG_SVG.us,
};

const STORAGE_SCHEMA_VERSION = 3;
const STORAGE_KEY = 'ratiosports:data:v2';
const LEGACY_STORAGE_KEYS = ['ratiosports_matches_v13_fixed','ratiosports_matches_v5_excel'];
const TITLES_STORAGE_KEY = 'ratiosports_title_status_v1';
const MONTHS = ['','Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
const CUM_DAYS = [0,31,59,90,120,151,181,212,243,273,304,334];

/* =========================================================
   SEMANAS DEPORTIVAS — no son semanas de calendario de 7 días.
   Son rangos de fechas irregulares definidos a mano (igual que en
   el Excel fuente: RatioSports.xlsx), agrupando partidos entre
   pausas/fechas FIFA/descansos reales, no cada 7 días exactos.
   Esta lista es el punto de partida (extraída del Excel) y es
   100% editable desde la pestaña "Semanas" en partidos.html —
   se puede agregar, editar o borrar una semana en cualquier momento.
   ========================================================= */
const DEFAULT_WEEK_DEFS = [
  {id:"w1", label:"Semana 1", startDay:1, startMonth:1, endDay:11, endMonth:1},
  {id:"w2", label:"Semana 2", startDay:12, startMonth:1, endDay:18, endMonth:1},
  {id:"w3", label:"Semana 3", startDay:19, startMonth:1, endDay:31, endMonth:1},
  {id:"w4", label:"Semana 4", startDay:1, startMonth:2, endDay:8, endMonth:2},
  {id:"w5", label:"Semana 5", startDay:9, startMonth:2, endDay:15, endMonth:2},
  {id:"w6", label:"Semana 6", startDay:16, startMonth:2, endDay:22, endMonth:2},
  {id:"w7", label:"Semana 7", startDay:23, startMonth:2, endDay:28, endMonth:2},
  {id:"w8", label:"Semana 8", startDay:1, startMonth:3, endDay:8, endMonth:3},
  {id:"w9", label:"Semana 9", startDay:9, startMonth:3, endDay:15, endMonth:3},
  {id:"w10", label:"Semana 10", startDay:16, startMonth:3, endDay:22, endMonth:3},
  {id:"w11", label:"Semana 11", startDay:23, startMonth:3, endDay:31, endMonth:3},
  {id:"w12", label:"Semana 12", startDay:1, startMonth:4, endDay:12, endMonth:4},
  {id:"w13", label:"Semana 13", startDay:13, startMonth:4, endDay:19, endMonth:4},
  {id:"w14", label:"Semana 14", startDay:20, startMonth:4, endDay:30, endMonth:4},
  {id:"w15", label:"Semana 15", startDay:1, startMonth:5, endDay:10, endMonth:5},
  {id:"w16", label:"Semana 16", startDay:11, startMonth:5, endDay:17, endMonth:5},
  {id:"w17", label:"Semana 17", startDay:18, startMonth:5, endDay:31, endMonth:5},
  {id:"w18", label:"Semana 18", startDay:1, startMonth:6, endDay:14, endMonth:6},
  {id:"w19", label:"Semana 19", startDay:15, startMonth:6, endDay:21, endMonth:6},
  {id:"w20", label:"Semana 20", startDay:22, startMonth:6, endDay:30, endMonth:6},
  {id:"w21", label:"Semana 21", startDay:1, startMonth:7, endDay:19, endMonth:7},
  {id:"w22", label:"Semana 22", startDay:20, startMonth:7, endDay:31, endMonth:7},
];

/* =========================================================
   DATA LAYER — nothing here touches the DOM.
   - TEAMS / TEAM_ICON / SEED_MATCHES: static reference data bundled
     into this file (extracted once from your Excel).
   - `matches`: the live, mutable dataset. Loaded from persistent
     storage on first run (or seeded from SEED_MATCHES if empty),
     then saved back to storage on every add/delete.
   - `titleOverrides`: { equipo: { nombreTorneo: 'ganado'|'perdido' } }
     también persistido aparte — se llena cuando marcas en el
     formulario que un partido definió un título. No pisa lo que
     tengas en TOURNAMENTS dentro de logos-config.js: si un torneo
     no tiene override guardado, se usa el status por default de
     ese archivo.
   ========================================================= */
let matches = [];
let matchDataSource = 'initializing'; // 'supabase' | 'local-fallback'
let weekDataSource = 'initializing';  // 'supabase' | 'local-fallback'
let titleOverrides = {}; // compatibilidad con backups antiguos; no gobierna resultados cuando hay partidos
let weekDefs = [];
let activeTeamFilter = 'all';
const PAGE_SIZE = 15;
const WEEK_PAGE_SIZE = 5;
let matchTableVisible = PAGE_SIZE;
let weeklyVisible = WEEK_PAGE_SIZE;
let titlesExpanded = false;

const futbolTeamIds = Object.keys(TEAMS).filter(id=>TEAMS[id].sport==='futbol');
const nflTeamIds = Object.keys(TEAMS).filter(id=>TEAMS[id].sport==='nfl');

const storageAdapter = {
  async get(key){
    if(window.storage?.get){ const res = await window.storage.get(key, false); return res?.value ?? null; }
    return localStorage.getItem(key);
  },
  async set(key,value){
    if(window.storage?.set) return window.storage.set(key, value, false);
    localStorage.setItem(key,value);
  },
  async remove(key){
    if(window.storage?.delete) return window.storage.delete(key, false);
    localStorage.removeItem(key);
  }
};

function normalizedMatch(raw, seed){
  const m={...(seed||{}),...(raw||{})};
  const teamName=TEAMS[m.team]?.name||m.team||'Equipo';
  const away=m.venueSide==='away';
  m.rival=m.rival || (away?m.localName:m.visitName) || 'Rival';
  m.localName=away?(m.localName||m.rival):(m.localName||teamName);
  m.visitName=away?(m.visitName||teamName):(m.visitName||m.rival);
  m.gf=Number.isFinite(Number(m.gf))?Number(m.gf):0;
  m.gc=Number.isFinite(Number(m.gc))?Number(m.gc):0;
  m.localScore=away?m.gc:m.gf;
  m.visitScore=away?m.gf:m.gc;
  // El resultado del partido (G/E/P) SIEMPRE sale del marcador de ese partido.
  // Quien pasa o pierde una eliminatoria se registra en el estado del torneo,
  // no aquí: un 1-0 a favor es una victoria aunque la serie se pierda en el global.
  m.resultado=computeResult(m.gf,m.gc);
  // Año del partido (los datos semilla no lo traen: son de 2026) y torneo con temporada.
  m.year=Number(m.year)||2026;
  m.torneo=withSeason(canonicalTournamentName(m.torneo),m);
  // Origins belong exclusively to fixtures explicitly marked international.
  // Domestic matches must never display inferred countries, even if the team
  // catalogue or an older seed row contains that information.
  const missingOrigin=v=>!v || v==='—';
  if(m.internacional===true){
    const own=trackedOrigin(m.team);
    const rv=rivalOriginInfo(m.team,m.rival,m.rivalCountry);
    if(rv.country && !String(m.rivalCountry||'').trim()) m.rivalCountry=rv.country;
    // el catálogo manda; si no conoce al rival se conserva lo que ya estuviera guardado
    const rivalText=stored=>rv.text || (missingOrigin(stored) ? (String(m.rivalCountry||'').trim()||'—') : stored);
    const ownText=stored=>own || (missingOrigin(stored) ? '—' : stored);
    if(away){ m.originLocal=rivalText(m.originLocal); m.originVisit=ownText(m.originVisit); }
    else    { m.originLocal=ownText(m.originLocal);   m.originVisit=rivalText(m.originVisit); }
  }else{
    // Los partidos nacionales nunca muestran origen.
    m.originLocal='—';
    m.originVisit='—';
  }
  m.torneo=m.torneo||'Sin competición';
  m.fase=m.fase||'—';
  m.estadio=m.estadio||'';
  m.ciudad=m.ciudad||'';
  return m;
}

/* =========================================================
   ORIGEN DE EQUIPOS Y RIVALES

   Regla (el catálogo vive en data/origins.js y es el mismo que usa el SQL):
     - CLUB       -> su PAÍS                      ("Inglaterra")
     - SELECCIÓN  -> su FEDERACIÓN y REGIÓN       ("UEFA · Europa")
   Se calcula al normalizar cada partido internacional, así la página se ve
   bien aunque la base de datos aún no tenga los valores corregidos.
   ========================================================= */
let _geoIdx=null, _clubIdx=null;
function originIndexes(){
  if(_geoIdx) return {geo:_geoIdx,club:_clubIdx};
  _geoIdx={}; _clubIdx={};
  (typeof COUNTRY_GROUPS!=='undefined'?COUNTRY_GROUPS:[]).forEach(g=>g.countries.forEach(c=>{
    _geoIdx[normalizeKey(c)]={country:c,federation:g.federation,region:g.region};
  }));
  Object.entries(typeof COUNTRY_ALIAS!=='undefined'?COUNTRY_ALIAS:{}).forEach(([alias,canon])=>{
    const g=_geoIdx[normalizeKey(canon)]; if(g) _geoIdx[normalizeKey(alias)]=g;
  });
  Object.entries(typeof CLUB_COUNTRIES!=='undefined'?CLUB_COUNTRIES:{}).forEach(([country,clubs])=>clubs.forEach(c=>{
    _clubIdx[normalizeKey(c)]=country;
  }));
  return {geo:_geoIdx,club:_clubIdx};
}
// País (con su federación y región) a partir de cualquier forma de escribirlo; null si no se conoce.
function geoOfCountry(name){
  const k=normalizeKey(name); if(!k) return null;
  return originIndexes().geo[k]||null;
}
function clubCountry(name){ return originIndexes().club[normalizeKey(name)]||''; }
function federationText(g){ return g ? `${g.federation} · ${g.region}` : ''; }

// Origen del equipo que sigo: país (club) o federación y región (selección).
function trackedOrigin(teamId){
  const t=TEAMS[teamId]; if(!t) return '';
  if(t.type==='Selección') return federationText(geoOfCountry(t.name));
  if(t.sport==='nfl') return 'Estados Unidos';
  return (geoOfCountry(t.country)||{}).country || t.country || '';
}
// Origen del rival: {text} es lo que se muestra; {country} el país que se guarda.
function rivalOriginInfo(teamId,rival,rivalCountryInput){
  const t=TEAMS[teamId]||{};
  const fromInput=geoOfCountry(rivalCountryInput);
  if(t.type==='Selección'){                       // rival = otra selección: el nombre ES el país
    const g=geoOfCountry(rival)||fromInput;
    return g ? {text:federationText(g), country:g.country} : {text:'',country:String(rivalCountryInput||'').trim()};
  }
  const country=clubCountry(rival) || (fromInput&&fromInput.country) || '';
  return {text:country, country:country||String(rivalCountryInput||'').trim()};
}

function storageEnvelope(){
  return { schemaVersion:STORAGE_SCHEMA_VERSION, updatedAt:new Date().toISOString(), matches, titleOverrides, weekDefs };
}
function migrateStoredData(raw){
  if(Array.isArray(raw)) return {schemaVersion:1,matches:raw,titleOverrides:{},weekDefs:DEFAULT_WEEK_DEFS.map(w=>({...w}))};
  if(!raw || typeof raw!=='object') return {schemaVersion:STORAGE_SCHEMA_VERSION,matches:[],titleOverrides:{},weekDefs:DEFAULT_WEEK_DEFS.map(w=>({...w}))};
  if(raw.schemaVersion===STORAGE_SCHEMA_VERSION && Array.isArray(raw.weekDefs)) return raw;
  return {
    schemaVersion:STORAGE_SCHEMA_VERSION,
    matches:Array.isArray(raw.matches)?raw.matches:[],
    titleOverrides:raw.titleOverrides||{},
    // Si venimos de un esquema viejo (v2) que no tenía semanas deportivas,
    // sembramos las semanas por default extraídas del Excel — así nadie
    // pierde su bitácora al actualizar, solo se agregan las semanas.
    weekDefs:Array.isArray(raw.weekDefs) && raw.weekDefs.length ? raw.weekDefs : DEFAULT_WEEK_DEFS.map(w=>({...w})),
  };
}
function validateMatch(m){
  return !!m && typeof m==='object' && typeof m.team==='string' && Number.isFinite(Number(m.mes)) && Number.isFinite(Number(m.dia));
}
async function loadMatches(){
  const seedMap=Object.fromEntries(SEED_MATCHES.map(m=>[m.id,m]));
  let saved=null;
  try{
    const current=await storageAdapter.get(STORAGE_KEY);
    if(current) saved=migrateStoredData(JSON.parse(current));
    if(!saved){
      for(const key of LEGACY_STORAGE_KEYS){
        const legacy=await storageAdapter.get(key);
        if(legacy){ saved=migrateStoredData(JSON.parse(legacy)); break; }
      }
    }
  }catch(e){ console.warn('No se pudieron cargar datos guardados',e); }

  titleOverrides=saved?.titleOverrides||{};
  const storedMatches=(saved?.matches||[]).filter(validateMatch);
  const storedWeeks=Array.isArray(saved?.weekDefs) ? saved.weekDefs : [];
  const dbConfigured=Boolean(window.DatabaseService?.isConfigured());

  // Partidos y semanas son fuentes dinámicas independientes. Si Supabase
  // responde con [] se respeta como estado vacío; localStorage solo se usa
  // cuando esa consulta concreta no está disponible o falla.
  let matchesLoaded=false;
  let weeksLoaded=false;

  if(dbConfigured){
    try{
      const dbMatches=await DatabaseService.listMatches();
      if(!Array.isArray(dbMatches)) throw new Error('Supabase devolvió una respuesta de partidos no válida.');
      matches=dbMatches.filter(validateMatch).map(m=>normalizedMatch(m,null));
      matchDataSource='supabase';
      matchesLoaded=true;
    }catch(e){
      console.error('No se pudo leer matches en Supabase; usando respaldo local.',e);
    }

    try{
      const dbWeeks=await DatabaseService.listWeeks();
      if(!Array.isArray(dbWeeks)) throw new Error('Supabase devolvió una respuesta de semanas no válida.');
      weekDefs=dbWeeks.map(w=>({...w}));
      weekDataSource='supabase';
      weeksLoaded=true;
    }catch(e){
      console.error('No se pudo leer sports_weeks en Supabase; usando respaldo local.',e);
    }
  }

  if(!matchesLoaded){
    matchDataSource='local-fallback';
    matches=storedMatches.length
      ? storedMatches.map(m=>normalizedMatch(m,seedMap[m.id]||null))
      : SEED_MATCHES.map(m=>normalizedMatch(m,m));
  }

  if(!weeksLoaded){
    weekDataSource='local-fallback';
    weekDefs=storedWeeks.length
      ? storedWeeks.map(w=>({...w}))
      : DEFAULT_WEEK_DEFS.map(w=>({...w}));
  }

  // Espejo de ambos datasets para disponibilidad offline / fallo temporal.
  await persist();
}
async function persist(){
  try{ await storageAdapter.set(STORAGE_KEY, JSON.stringify(storageEnvelope())); }
  catch(e){ console.error('storage error', e); }
}
async function loadTitleOverrides(){ return titleOverrides; }
async function persistTitleOverrides(){ return persist(); }
async function setTournamentStatus(team, torneoName, status){
  if(!torneoName) return;
  if(!titleOverrides[team]) titleOverrides[team] = {};
  titleOverrides[team][torneoName] = status;
  await persist();
}
function exportLedger(){
  const blob=new Blob([JSON.stringify(storageEnvelope(),null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob); const a=document.createElement('a');
  a.href=url; a.download=`ratio-sports-backup-${new Date().toISOString().slice(0,10)}.json`; a.click();
  URL.revokeObjectURL(url);
}
async function importLedgerFile(file){
  const parsed=migrateStoredData(JSON.parse(await file.text()));
  if(!Array.isArray(parsed.matches) || !parsed.matches.every(validateMatch)) throw new Error('El archivo no contiene una bitácora válida.');
  matches=parsed.matches.map(m=>normalizedMatch(m,null)); titleOverrides=parsed.titleOverrides||{};
  weekDefs=(parsed.weekDefs && parsed.weekDefs.length) ? parsed.weekDefs : DEFAULT_WEEK_DEFS.map(w=>({...w}));
  await persist();
}
// Nombres de torneo conocidos para un equipo: el catálogo de logos.js más
// cualquier torneo que ya aparezca en la bitácora. Solo alimenta el
// autocompletado del formulario; el estado competitivo sale de buildTournamentLedger().
function getTeamTournaments(team){
  const base = (TOURNAMENTS_CONFIG[team] || []).map(t=>({...t}));
  const seen = new Set(base.map(t=>normalizeKey(t.name)));
  matches.filter(m=>m.team===team && isCompetitiveTournament(m.torneo)).forEach(m=>{
    const key=normalizeKey(m.torneo);
    if(!seen.has(key)){ base.push({name:m.torneo, logo:'', matchTerms:[m.torneo]}); seen.add(key); }
  });
  return base;
}

/* =========================================================
   LOGIC LAYER — pure functions, no DOM access.

   AUTOMATIZACIÓN: nada aquí se "llena a mano". statsForTeam() y
   buildWeeklyData() recalculan TODO desde cero cada vez que se
   llaman, leyendo directo del arreglo `matches` (el que vive en
   storage). No hay números guardados aparte ni que sincronizar:
   - Tarjetas de equipo -> statsForTeam(id) recorre `matches`,
     filtra por equipo y suma PJ/PG/PE/PP/GF/GC en el momento.
   - Stats por semana -> buildWeeklyData() recorre TODOS los
     partidos, calcula a qué semana del año cae cada uno
     (weekOfYear) y agrupa G/E/P por semana.
   Como renderAll() se llama después de cada alta/baja de un
   marcador (handleAdd / botón Eliminar), las tarjetas y la
   gráfica semanal quedan actualizadas solas — no hace falta
   tocar ningún otro lugar del código al agregar un partido.
   ========================================================= */
function resClass(r){ return r==='Ganado' ? 'g' : r==='Perdido' ? 'p' : 'e'; }
function resLabel(r){ return r==='Ganado' ? 'Ganó' : r==='Perdido' ? 'Perdió' : 'Empató'; }
function computeResult(gf,gc){ return gf>gc ? 'Ganado' : gf<gc ? 'Perdido' : 'Empatado'; }
const MONTH_LENGTHS = [31,28,31,30,31,30,31,31,30,31,30,31];
function dayOfYear(mes,dia){
  const m = Math.min(12, Math.max(1, Number(mes)||1));
  const d = Math.min(MONTH_LENGTHS[m-1], Math.max(1, Number(dia)||1));
  return (CUM_DAYS[m-1]||0) + d;
}
function weekOfYear(mes,dia){ return Math.floor((dayOfYear(mes,dia)-1)/7)+1; }
function venueLabel(m){
  if(m.estadio && m.ciudad) return `${m.estadio} · ${m.ciudad}`;
  if(m.estadio) return m.estadio;
  if(m.ciudad) return m.ciudad;
  if(m.sede) return m.sede;
  return '—';
}

/* =========================================================
   TORNEOS Y TÍTULOS

   Un torneo es la pareja (equipo, nombre de torneo). Su estado NO se
   guarda aparte: se deduce del partido que lo "cerró", es decir, el
   partido marcado con titleDecision. Estados posibles:

     campeon     -> ganó el torneo            (titleStatus 'ganado')
     subcampeon  -> perdió la final           (titleStatus 'perdido')
     eliminado   -> quedó fuera sin llegar a la final, o ya no puede
                    ganar la liga             (titleStatus 'eliminado')
     en_curso    -> ningún partido lo cerró todavía

   Así no hace falta ninguna columna nueva en la base de datos y un
   torneo perdido sin final tiene su propio estado.
   ========================================================= */
/* =========================================================
   TEMPORADAS: todo torneo lleva su año en el nombre

   Criterio (el mismo que usas):
     - Torneos de temporada europea / de liga: del 1 de agosto al 31 de julio.
       Antes de agosto pertenece a la temporada que empezó el año anterior:
       La Liga en marzo de 2026 es "La Liga 2025-2026"; en septiembre de 2026,
       "La Liga 2026-2027".
     - Torneos de año calendario (Mundial, Clausura/Apertura, CONCACAF
       Champions Cup, Leagues Cup, amistosos, Fecha FIFA): solo el año, "2026".
   Si el nombre ya trae un año, no se toca. Es idempotente.
   ========================================================= */
const CALENDAR_YEAR_RX = /concacaf champions|leagues cup|copa am[eé]rica|copa oro|gold cup|preparaci[oó]n|amistoso|fecha fifa|mundial|world cup|clausura|apertura/i;
function hasYear(name){ return /\b(19|20)\d{2}\b/.test(String(name||'')); }
function seasonStartYear(m){ const y=Number(m.year)||2026; return Number(m.mes)>=8 ? y : y-1; }
function seasonLabelFor(torneo,m){
  if(CALENDAR_YEAR_RX.test(String(torneo||''))) return String(Number(m.year)||2026);
  const a=seasonStartYear(m); return `${a}-${a+1}`;
}
function withSeason(torneo,m){
  const t=String(torneo||'').trim();
  if(!t || t==='Sin competición' || hasYear(t)) return t;
  return `${t} ${seasonLabelFor(t,m)}`;
}
// Corrige erratas conocidas en el nombre (conserva el año si ya lo traía).
function canonicalTournamentName(name){
  let t=String(name||'').trim().replace(/\s+/g,' ');
  t=t.replace(/^NFL\s+Temporad\w*/i,'NFL Temporada');
  t=t.replace(/^UEFA\s+Champ\w*\s+League/i,'UEFA Champions League');
  return t;
}
// Temporada de un torneo a partir de su nombre: "2025-2026", "2026" o "" si no tiene.
function seasonOfName(name){
  const m=String(name||'').match(/\b((?:19|20)\d{2})(?:\s*[-–/]\s*((?:19|20)\d{2}))?\b/);
  if(!m) return '';
  return m[2] ? `${m[1]}-${m[2]}` : m[1];
}

const NON_COMPETITIVE_RX = /amistoso|preparaci[oó]n|fecha fifa|friendly/i;
function isCompetitiveTournament(name){
  const n=String(name||'').trim();
  return Boolean(n) && n!=='Sin competición' && !NON_COMPETITIVE_RX.test(n);
}
function matchDateKey(m){ return (Number(m.year)||2026)*10000+Number(m.mes)*100+Number(m.dia); }
function byDateAsc(a,b){ return matchDateKey(a)-matchDateKey(b); }
function byDateDesc(a,b){ return matchDateKey(b)-matchDateKey(a); }

function matchOutcome(m){
  if(!m || !m.titleDecision) return null;
  const st=m.titleStatus;
  if(st==='en_curso') return null;
  if(st==='ganado' || m.titleWon===true) return 'campeon';
  if(st==='perdido') return 'subcampeon';
  if(st==='eliminado') return 'eliminado';
  // Registros antiguos sin titleStatus
  if(/final/i.test(m.fase||'')) return m.resultado==='Ganado' ? 'campeon' : 'subcampeon';
  return 'eliminado';
}
function isTitleMatchRecord(m){ return matchOutcome(m)!==null; }
function isWonTitle(m){ return matchOutcome(m)==='campeon'; }
function isRunnerUp(m){ return matchOutcome(m)==='subcampeon'; }

const OUTCOME_FIELDS = {
  campeon:    {titleDecision:true,  titleStatus:'ganado',    titleWon:true},
  subcampeon: {titleDecision:true,  titleStatus:'perdido',   titleWon:false},
  eliminado:  {titleDecision:true,  titleStatus:'eliminado', titleWon:false},
  en_curso:   {titleDecision:false, titleStatus:null,        titleWon:false},
};
function outcomeFields(outcome){ return {...(OUTCOME_FIELDS[outcome]||OUTCOME_FIELDS.en_curso)}; }

function tournamentKey(team,torneo){ return `${team}::${normalizeKey(torneo)}`; }

// Un registro por (equipo, torneo), del más reciente al más antiguo.
function buildTournamentLedger(){
  const map=new Map();
  scopedMatches().forEach(m=>{
    if(!isCompetitiveTournament(m.torneo)) return;
    const key=tournamentKey(m.team,m.torneo);
    if(!map.has(key)) map.set(key,{key,team:m.team,torneo:m.torneo,matches:[]});
    map.get(key).matches.push(m);
  });
  const out=[];
  map.forEach(t=>{
    t.matches.sort(byDateAsc);
    const closers=t.matches.filter(isTitleMatchRecord);
    t.closing=closers.length?closers[closers.length-1]:null; // si hubiera varios, manda el más reciente
    t.outcome=t.closing?matchOutcome(t.closing):'en_curso';
    t.last=t.matches[t.matches.length-1];
    t.record=recordOf(t.matches);
    t.sortDate=matchDateKey(t.closing||t.last);
    out.push(t);
  });
  return out.sort((a,b)=>b.sortDate-a.sortDate);
}
function outcomeLabel(t){
  if(t.outcome==='campeon') return 'Campeón';
  if(t.outcome==='subcampeon') return 'Subcampeón';
  if(t.outcome==='eliminado') return /jornada|week|semana/i.test(t.closing?.fase||'') ? 'Torneo perdido' : 'Eliminado';
  return 'En curso';
}
function honoursFromLedger(ledger){
  return {
    titles:ledger.filter(t=>t.outcome==='campeon').length,
    runners:ledger.filter(t=>t.outcome==='subcampeon').length,
    eliminated:ledger.filter(t=>t.outcome==='eliminado').length,
    inProgress:ledger.filter(t=>t.outcome==='en_curso').length,
    tournaments:ledger.length,
  };
}
function titleCountsForTeam(teamId){
  return honoursFromLedger(buildTournamentLedger().filter(t=>t.team===teamId));
}

/* =========================================================
   CRUD de semanas deportivas — usado por el mini-módulo de
   administración en partidos.js (pestaña "Semanas"). Cada semana
   es un rango [startMonth/startDay .. endMonth/endDay] que se
   compara contra la fecha de cada partido usando dayOfYear(), así
   que puede tener cualquier longitud (no necesariamente 7 días) e
   incluso cruzar de un mes a otro.
   ========================================================= */
function weekDefRange(w){
  return { start: dayOfYear(w.startMonth,w.startDay), end: dayOfYear(w.endMonth,w.endDay) };
}
function sortedWeekDefs(){
  return weekDefs.slice().sort((a,b)=>weekDefRange(a).start - weekDefRange(b).start);
}
function findWeekDef(mes,dia){
  const doy = dayOfYear(mes,dia);
  return weekDefs.find(w=>{ const r=weekDefRange(w); return doy>=r.start && doy<=r.end; }) || null;
}
// Semanas ya existentes que se traslaparían con este rango (para avisar
// en la UI antes de guardar, sin bloquear — el usuario puede tener un
// motivo válido para traslapar, p.ej. corrigiendo un rango previo).
function overlappingWeekDefs(def, excludeId){
  const {start,end} = weekDefRange(def);
  return weekDefs.filter(w=>{
    if(w.id===excludeId) return false;
    const r=weekDefRange(w);
    return start<=r.end && end>=r.start;
  });
}
async function addWeekDef(def){
  const id = 'w_'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
  const week={id, label:def.label, startDay:Number(def.startDay), startMonth:Number(def.startMonth), endDay:Number(def.endDay), endMonth:Number(def.endMonth)};
  if(window.DatabaseService?.isConfigured()) await DatabaseService.upsertWeek(week);
  weekDefs.push(week);
  await persist();
  return id;
}
async function updateWeekDef(id, changes){
  const current = weekDefs.find(x=>x.id===id);
  if(!current) return;
  const next={...current};
  if(changes.label!==undefined) next.label=changes.label;
  if(changes.startDay!==undefined) next.startDay=Number(changes.startDay);
  if(changes.startMonth!==undefined) next.startMonth=Number(changes.startMonth);
  if(changes.endDay!==undefined) next.endDay=Number(changes.endDay);
  if(changes.endMonth!==undefined) next.endMonth=Number(changes.endMonth);
  if(window.DatabaseService?.isConfigured()) await DatabaseService.upsertWeek(next);
  Object.assign(current,next);
  await persist();
}
async function deleteWeekDef(id){
  if(window.DatabaseService?.isConfigured()) await DatabaseService.deleteWeek(id);
  weekDefs = weekDefs.filter(w=>w.id!==id);
  await persist();
}
async function resetWeekDefsToDefault(){
  const restored=DEFAULT_WEEK_DEFS.map(w=>({...w}));
  if(window.DatabaseService?.isConfigured()) await DatabaseService.replaceWeeks(restored);
  weekDefs = restored;
  await persist();
}
function weekRangeLabel(w){ const r=weekDefRange(w); return fmtDayRange(r.start,r.end); }
function shortWeekLabel(label){ const m=/(\d+)/.exec(label||''); return m ? 'S'+m[1] : String(label||'?').slice(0,3).toUpperCase(); }

/* =========================================================
   ESTADÍSTICAS

   Regla: todo cuenta para todos los deportes (PJ, G, E, P y % de
   victorias incluyen NFL) EXCEPTO lo que solo existe en el fútbol:
   goles, diferencia de goles, porterías a cero y partidos sin marcar.
   ========================================================= */
/* =========================================================
   ALCANCE POR AÑO

   Todas las estadísticas, torneos y semanas leen `scopedMatches()`:
   si hay un año elegido (2026, 2027…) solo cuentan los partidos de ese
   año calendario; con 'all' cuentan todos. Los torneos se ven "como
   estaban al terminar ese año": un torneo cuyo cierre cae en un año
   posterior aparece en curso. La página de Gestión nunca cambia el
   alcance, así que ahí se ve y se edita todo.
   ========================================================= */
let yearScope='all';
function setYearScope(y){ yearScope=(y===undefined||y===null||y==='all')?'all':String(y); }
function getYearScope(){ return yearScope; }
function availableYears(){ return [...new Set(matches.map(m=>Number(m.year)||2026))].sort((a,b)=>b-a); }
function scopedMatches(){ return yearScope==='all' ? matches : matches.filter(m=>String(Number(m.year)||2026)===yearScope); }
function scopeHasManyYears(){ return yearScope==='all' && availableYears().length>1; }

function sportOf(m){ return TEAMS[m.team]?.sport || 'futbol'; }
function isFootballMatch(m){ return sportOf(m)==='futbol'; }
function isNflMatch(m){ return sportOf(m)==='nfl'; }

function recordOf(rows){
  const r={pj:0,pg:0,pe:0,pp:0};
  rows.forEach(m=>{
    r.pj++;
    if(m.resultado==='Ganado') r.pg++;
    else if(m.resultado==='Perdido') r.pp++;
    else r.pe++;
  });
  r.pct = r.pj ? Math.round((r.pg/r.pj)*100) : 0;
  r.pctExact = r.pj ? (r.pg/r.pj)*100 : 0;
  return r;
}
function sumField(rows,field){ return rows.reduce((a,m)=>a+(Number(m[field])||0),0); }

// Solo fútbol: goles, porterías a cero, partidos sin marcar.
function footballStats(rows){
  const fb=rows.filter(isFootballMatch);
  const gf=sumField(fb,'gf'), gc=sumField(fb,'gc');
  return {
    ...recordOf(fb), gf, gc, diff:gf-gc,
    cleanSheets: fb.filter(m=>Number(m.gc)===0).length,
    blanks: fb.filter(m=>Number(m.gf)===0).length,
    gpm: fb.length ? gf/fb.length : 0,
    gcpm: fb.length ? gc/fb.length : 0,
  };
}
function overallStats(){
  return {
    all: recordOf(scopedMatches()),
    football: footballStats(scopedMatches()),
    nfl: recordOf(scopedMatches().filter(isNflMatch)),
  };
}

function statsForTeam(teamId){
  const rows = scopedMatches().filter(m=>m.team===teamId);
  const s = recordOf(rows);
  s.gf = sumField(rows,'gf'); s.gc = sumField(rows,'gc');   // goles (fútbol) o puntos (NFL)
  s.diff = s.gf - s.gc;
  s.isFootball = TEAMS[teamId]?.sport==='futbol';
  s.cleanSheets = s.isFootball ? rows.filter(m=>Number(m.gc)===0).length : null;
  s.rows = rows.slice().sort(byDateAsc);
  return s;
}

function buildWeeklyData(){
  const rows = scopedMatches();
  const multi = new Set(rows.map(m=>Number(m.year)||2026)).size>1;   // varios años: la semana 5 de 2026 y la de 2027 van aparte
  const byKey = {};
  rows.forEach(m=>{
    const y = Number(m.year)||2026;
    const def = findWeekDef(m.mes, m.dia);
    // Si el partido no cae en ninguna semana definida (p.ej. porque aún
    // no se ha dado de alta esa semana), lo agrupamos con la vieja
    // fórmula de calendario como respaldo temporal y lo marcamos como
    // "isAuto" para que la UI avise que esa semana falta por definir.
    const key = `${y}_${def ? def.id : 'auto_'+weekOfYear(m.mes,m.dia)}`;
    if(!byKey[key]){
      byKey[key] = { key, year:y, def, label: def ? def.label : `Semana ${weekOfYear(m.mes,m.dia)} (sin definir)`, matches:[], g:0, e:0, p:0 };
    }
    const bucket = byKey[key];
    bucket.matches.push(m);
    if(m.resultado === 'Ganado') bucket.g++;
    else if(m.resultado === 'Perdido') bucket.p++;
    else bucket.e++;
  });
  return Object.values(byKey).map(w=>{
    const days = w.matches.map(m=>dayOfYear(m.mes,m.dia));
    const pj = w.matches.length;
    const rangeLabel = w.def ? weekRangeLabel(w.def) : fmtDayRange(Math.min(...days), Math.max(...days));
    const start = w.def ? weekDefRange(w.def).start : Math.min(...days);
    const label = multi ? `${w.label} · ${w.year}` : w.label;
    const shortLabel = shortWeekLabel(w.label) + (multi ? ` '${String(w.year).slice(2)}` : '');
    return {...w, label, pj, pct:pj?Math.round((w.g/pj)*100):0, rangeLabel, shortLabel, isAuto:!w.def, sortKey:w.year*1000+start};
  }).sort((a,b)=>a.sortKey-b.sortKey);
}
function smoothPath(pts){
  if(pts.length < 2) return '';
  if(pts.length === 2) return `M${pts[0][0]},${pts[0][1]} L${pts[1][0]},${pts[1][1]}`;
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for(let i=0; i<pts.length-1; i++){
    const p0 = pts[i-1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i+1];
    const p3 = pts[i+2] || p2;
    const cp1x = p1[0] + (p2[0]-p0[0])/6;
    const cp1y = p1[1] + (p2[1]-p0[1])/6;
    const cp2x = p2[0] - (p3[0]-p1[0])/6;
    const cp2y = p2[1] - (p3[1]-p1[1])/6;
    d += ` C${cp1x},${cp1y} ${cp2x},${cp2y} ${p2[0]},${p2[1]}`;
  }
  return d;
}
function fmtDayRange(minD, maxD){
  const toLabel = (d)=>{
    let mIdx = 0;
    for(let i=0;i<12;i++){ if(d > CUM_DAYS[i]) mIdx = i; }
    return `${d - CUM_DAYS[mIdx]} ${MONTHS[mIdx+1]}`;
  };
  return minD===maxD ? toLabel(minD) : `${toLabel(minD)} – ${toLabel(maxD)}`;
}

/* =========================================================
   RENDER LAYER — reads data/logic layers, writes to DOM.
   ========================================================= */

function escapeHtml(value=''){
  return String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}
function escapeAttr(value=''){ return escapeHtml(value); }
function setSafeText(element,value){ if(element) element.textContent=String(value??''); }
window.SportsCore={exportLedger,importLedgerFile,setYearScope,scopedMatches,availableYears,overallStats,buildTournamentLedger,escapeHtml,storageEnvelope,STORAGE_SCHEMA_VERSION,dataSource:()=>matchDataSource};
