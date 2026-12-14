/* Reglas de estadísticas y torneos, ejecutadas contra los datos semilla reales. */
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const r=f=>fs.readFileSync(path.join(__dirname,'..','assets/js',f),'utf8');
const normalizeKeySrc=`function normalizeKey(v){return String(v||'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().replace(/\\bfc\\b|\\bsc\\b|\\bclub\\b/g,'').replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'');}`;
const ctx={console}; ctx.window=ctx; vm.createContext(ctx);
vm.runInContext(r('data/sports-data.js')+'\n'+normalizeKeySrc+'\n'+r('core/state.js')+`
function load(list){ matches=list.map(m=>normalizedMatch(m,m)); weekDefs=DEFAULT_WEEK_DEFS.map(w=>({...w})); }
load(SEED_MATCHES);`,ctx);
const run=code=>vm.runInContext(code,ctx);
function test(name,fn){try{fn();console.log('PASS',name)}catch(e){console.error('FAIL',name,'\n ',e.message);process.exitCode=1}}

test('NFL cuenta en partidos, victorias y % de victorias',()=>{
  const o=run('overallStats()');
  assert.strictEqual(o.all.pj,106); assert.strictEqual(o.football.pj,105); assert.strictEqual(o.nfl.pj,1);
  assert.strictEqual(o.all.pj,o.all.pg+o.all.pe+o.all.pp);
  assert.strictEqual(o.all.pp,o.football.pp+o.nfl.pp);
});
test('estadísticas de gol y porterías a cero son solo de fútbol',()=>{
  const f=run('overallStats().football');
  assert.strictEqual(f.cleanSheets,46);                       // el Cowboys (gc=34) no suma ni resta
  assert.strictEqual(run('statsForTeam("cowboys").cleanSheets'),null);
  run(`load(SEED_MATCHES.concat([{id:'nfl0',team:'cowboys',dia:5,mes:1,rival:'Z',torneo:'NFL Temporada',fase:'Week 19',gf:24,gc:0,venueSide:'home'}]))`);
  assert.strictEqual(run('overallStats().football.cleanSheets'),46);  // una blanqueada de NFL no es portería a cero
  assert.strictEqual(run('overallStats().all.pj'),107);
  run('load(SEED_MATCHES)');
});
test('el resultado del partido sale del marcador, no de la serie',()=>{
  assert.strictEqual(run(`matches.find(m=>m.id==='m29_pumas').resultado`),'Ganado');
});
test('la gráfica semanal y el total general coinciden',()=>{
  const w=run('buildWeeklyData()');
  assert.strictEqual(w.reduce((a,x)=>a+x.pj,0),106);
  assert.strictEqual(w.filter(x=>x.isAuto).length,0);
});
test('semana 20 no se traslapa con la 21',()=>{
  const n=run(`weekDefs.filter(w=>overlappingWeekDefs(w,w.id).length).length`);
  assert.strictEqual(n,0);
});
test('un torneo perdido sin final queda como eliminado',()=>{
  const t=run(`buildTournamentLedger().find(t=>t.team==='real_madrid'&&t.torneo==='Copa del Rey 2025-2026')`);
  assert.strictEqual(t.outcome,'eliminado');
  assert.strictEqual(run(`outcomeLabel(buildTournamentLedger().find(t=>t.torneo==='La Liga 2025-2026'))`),'Torneo perdido');
});
test('cada equipo y torneo cuenta una vez (Mundial = 2 torneos)',()=>{
  assert.strictEqual(run(`buildTournamentLedger().filter(t=>/Mundial/.test(t.torneo)).length`),2);
  assert.strictEqual(run(`honoursFromLedger(buildTournamentLedger()).tournaments`),11);
});
test('amistosos y fechas FIFA no son torneos',()=>{
  assert.strictEqual(run(`isCompetitiveTournament('Partido de Preparación')`),false);
  assert.strictEqual(run(`isCompetitiveTournament('Fecha FIFA')`),false);
});
test('final ganada por penales (empate a 90) cuenta como título',()=>{
  run(`load(SEED_MATCHES.concat([{id:'f1',team:'pumas',dia:9,mes:8,rival:'Y',torneo:'Copa X',fase:'Gran Final',gf:1,gc:1,venueSide:'home',titleDecision:true,titleStatus:'ganado',titleWon:true}]))`);
  assert.strictEqual(run(`buildTournamentLedger().find(t=>/^Copa X/.test(t.torneo)).outcome`),'campeon');
  run('load(SEED_MATCHES)');
});
test('dayOfYear no acepta fechas imposibles',()=>{
  assert.strictEqual(run('dayOfYear(6,31)'),run('dayOfYear(6,30)'));
});

test('ubicación: México = América del Norte, salvo en el Mundial (federación)',()=>{
  assert.strictEqual(run(`originLabel('México','CONCACAF Champions Cup')`),'América del Norte');
  assert.strictEqual(run(`originLabel('México','Partido de Preparación')`),'América del Norte');
  assert.strictEqual(run(`originLabel('México','Copa Mundial FIFA USA-MEX-CAN 2026')`),'CONCACAF');
  assert.strictEqual(run(`originLabel('Inglaterra','Copa Mundial FIFA USA-MEX-CAN 2026')`),'UEFA');
  assert.strictEqual(run(`originLabel('Europa','Copa Mundial FIFA USA-MEX-CAN 2026')`),'UEFA');
  assert.strictEqual(run(`originLabel('UEFA','Copa Mundial FIFA USA-MEX-CAN 2026')`),'UEFA');
  assert.strictEqual(run(`originLabel('España','UEFA Champions League 2025-2026')`),'Europa');
  assert.strictEqual(run(`originLabel('Arabia Saudita','AFC Champions League Two')`),'Asia');
  assert.strictEqual(run(`originLabel('Corea del Sur','Copa Mundial FIFA USA-MEX-CAN 2026')`),'AFC');
  assert.strictEqual(run(`originLabel('NFC Este','NFL Temporada')`),'NFC Este');
  assert.strictEqual(run(`originLabel('—','x')`),'');
});

const label=(torneo,mes,year)=>run(`withSeason(canonicalTournamentName(${JSON.stringify(torneo)}),{mes:${mes},year:${year}})`);
test('temporada: antes de agosto es la que empezó el año anterior',()=>{
  assert.strictEqual(label('La Liga',3,2026),'La Liga 2025-2026');
  assert.strictEqual(label('La Liga',7,2026),'La Liga 2025-2026');
  assert.strictEqual(label('La Liga',8,2026),'La Liga 2026-2027');
  assert.strictEqual(label('La Liga',11,2026),'La Liga 2026-2027');
  assert.strictEqual(label('La Liga',1,2027),'La Liga 2026-2027');
});
test('temporada: ejemplos del usuario',()=>{
  assert.strictEqual(label('UEFA Champions League',11,2026),'UEFA Champions League 2026-2027');
  assert.strictEqual(label('NFL Temporada',9,2026),'NFL Temporada 2026-2027');
  assert.strictEqual(label('NFL Temporada',1,2026),'NFL Temporada 2025-2026');
});
test('erratas conocidas se corrigen (NFL Temporadda, UEFA Championn League)',()=>{
  assert.strictEqual(label('NFL Temporadda',9,2026),'NFL Temporada 2026-2027');
  assert.strictEqual(label('UEFA Championn League',11,2026),'UEFA Champions League 2026-2027');
  assert.strictEqual(label('UEFA Championn League 2025-2026',1,2026),'UEFA Champions League 2025-2026');
});
test('torneos de año calendario llevan solo el año',()=>{
  assert.strictEqual(label('CONCACAF Champions Cup',2,2026),'CONCACAF Champions Cup 2026');
  assert.strictEqual(label('Partido de Preparación',10,2026),'Partido de Preparación 2026');
  assert.strictEqual(label('Fecha FIFA',11,2026),'Fecha FIFA 2026');
});
test('el etiquetado es idempotente y respeta nombres con año',()=>{
  assert.strictEqual(label('La Liga 2025-2026',11,2026),'La Liga 2025-2026');
  assert.strictEqual(label('Liga BBVA MX Clausura 2026',3,2026),'Liga BBVA MX Clausura 2026');
  assert.strictEqual(label('Sin competición',3,2026),'Sin competición');
});
test('todos los torneos de los datos semilla llevan año',()=>{
  const sinAnio=run(`matches.filter(m=>!hasYear(m.torneo)).map(m=>m.torneo).join('|')`);
  assert.strictEqual(sinAnio,'');
});
test('seasonOfName extrae la temporada del nombre',()=>{
  assert.strictEqual(run(`seasonOfName('La Liga 2025-2026')`),'2025-2026');
  assert.strictEqual(run(`seasonOfName('Copa Mundial FIFA USA-MEX-CAN 2026')`),'2026');
  assert.strictEqual(run(`seasonOfName('La Liga')`),'');
});
test('La Liga de agosto 2026 en adelante NO se mezcla con la 2025-2026',()=>{
  run(`load(SEED_MATCHES.concat([{id:'ll1',team:'real_madrid',dia:23,mes:8,year:2026,rival:'X',torneo:'La Liga',fase:'Jornada 1',gf:1,gc:0,venueSide:'home'}]))`);
  const n=run(`buildTournamentLedger().filter(t=>t.team==='real_madrid'&&/^La Liga/.test(t.torneo)).map(t=>t.torneo).sort().join('|')`);
  assert.strictEqual(n,'La Liga 2025-2026|La Liga 2026-2027');
  run('load(SEED_MATCHES)');
});

const y2027=`{id:'y1',team:'real_madrid',dia:10,mes:1,year:2027,rival:'X',torneo:'La Liga',fase:'Jornada 20',gf:2,gc:0,venueSide:'home'},{id:'y2',team:'cowboys',dia:12,mes:9,year:2027,rival:'Z',torneo:'NFL Temporada',fase:'Week 1',gf:10,gc:20,venueSide:'away'}`;
test('año: sin año elegido cuenta todo; con año elegido solo ese año',()=>{
  run(`load(SEED_MATCHES.concat([${y2027}])); setYearScope('all')`);
  assert.strictEqual(run('overallStats().all.pj'),108);
  run(`setYearScope('2027')`);
  assert.strictEqual(run('overallStats().all.pj'),2);
  assert.strictEqual(run('overallStats().football.pj'),1);          // solo el de Real Madrid
  assert.strictEqual(run('overallStats().nfl.pj'),1);
  run(`setYearScope('2026')`);
  assert.strictEqual(run('overallStats().all.pj'),106);
  assert.strictEqual(run('statsForTeam("real_madrid").pj'),30);
  run(`setYearScope('all'); load(SEED_MATCHES)`);
});
test('año: los torneos y las semanas siguen el año elegido',()=>{
  run(`load(SEED_MATCHES.concat([${y2027}])); setYearScope('2027')`);
  assert.strictEqual(run(`buildTournamentLedger().map(t=>t.torneo).sort().join('|')`),'La Liga 2026-2027|NFL Temporada 2027-2028'.replace('2027-2028','2027-2028'));
  assert.strictEqual(run('buildWeeklyData().reduce((a,w)=>a+w.pj,0)'),2);
  run(`setYearScope('all')`);
  // con varios años, la misma semana de años distintos NO se mezcla
  const s=run(`buildWeeklyData().filter(w=>w.pj>0).map(w=>w.key.split('_')[0]).filter((v,i,a)=>a.indexOf(v)===i).join(',')`);
  assert.strictEqual(s,'2026,2027');
  run(`setYearScope('all'); load(SEED_MATCHES)`);
});
test('año: temporadas que cruzan de año se ven en curso hasta que cierran',()=>{
  run(`load(SEED_MATCHES.concat([{id:'q1',team:'real_madrid',dia:30,mes:8,year:2026,rival:'A',torneo:'La Liga',fase:'Jornada 1',gf:1,gc:0,venueSide:'home'},{id:'q2',team:'real_madrid',dia:10,mes:5,year:2027,rival:'B',torneo:'La Liga',fase:'Jornada 36',gf:0,gc:1,venueSide:'home',titleDecision:true,titleStatus:'eliminado'}])); setYearScope('2026')`);
  assert.strictEqual(run(`buildTournamentLedger().find(t=>t.torneo==='La Liga 2026-2027').outcome`),'en_curso');
  run(`setYearScope('2027')`);
  assert.strictEqual(run(`buildTournamentLedger().find(t=>t.torneo==='La Liga 2026-2027').outcome`),'eliminado');
  run(`setYearScope('all'); load(SEED_MATCHES)`);
});
test('NFL Temporada 2025-2026 quedó como torneo perdido',()=>{
  const t=run(`buildTournamentLedger().find(t=>t.team==='cowboys')`);
  assert.strictEqual(t.torneo,'NFL Temporada 2025-2026');
  assert.strictEqual(t.outcome,'eliminado');
  assert.strictEqual(run(`outcomeLabel(buildTournamentLedger().find(t=>t.team==='cowboys'))`),'Torneo perdido');
  assert.strictEqual(run(`honoursFromLedger(buildTournamentLedger()).inProgress`),0);
  assert.strictEqual(run(`honoursFromLedger(buildTournamentLedger()).eliminated`),7);
});
