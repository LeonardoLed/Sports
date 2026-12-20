/* Controlador de la página de Gestión (partidos.html). Escritura protegida
   por admin-auth.js; la consulta de datos sigue siendo pública. */

const OUTCOME_OPTIONS = [
  ['en_curso','En curso'],
  ['campeon','Campeón'],
  ['subcampeon','Subcampeón (perdió la final)'],
  ['eliminado','Eliminado / torneo perdido'],
];

/* ---------- Estado de los torneos ---------- */
function renderTournamentManager(){
  const host=document.getElementById('tournamentGroups');
  const ledger=buildTournamentLedger();
  if(!ledger.length){ host.innerHTML='<p class="muted">Aún no hay torneos con partidos registrados.</p>'; window.AdminAuthUI?.refreshWriteControls(); return; }
  const byTeam={};
  ledger.forEach(t=>{ (byTeam[t.team]=byTeam[t.team]||[]).push(t); });

  host.innerHTML=Object.keys(TEAMS).filter(id=>byTeam[id]).map(id=>{
    const team=TEAMS[id];
    const rows=byTeam[id].map(t=>{
      const last=t.closing||t.last;
      const opts=OUTCOME_OPTIONS.map(([v,l])=>`<option value="${v}"${v===t.outcome?' selected':''}>${l}</option>`).join('');
      return `<div class="trow" data-team="${escapeAttr(t.team)}" data-torneo="${escapeAttr(t.torneo)}" data-current="${t.outcome}">
        <div class="trow__name"><strong>${escapeHtml(t.torneo)}</strong>
          <small>${t.record.pj} PJ · ${t.record.pg} G · ${t.record.pe} E · ${t.record.pp} P · último: ${escapeHtml(last.fase||'—')}, ${last.dia} ${MONTHS[last.mes]}</small></div>
        <span class="badge badge--${t.outcome}">${escapeHtml(outcomeLabel(t))}</span>
        <select class="select tstatus-select" aria-label="Estado de ${escapeAttr(t.torneo)}">${opts}</select>
        <button class="btn btn-sm tstatus-save" type="button">Guardar</button>
      </div>`;
    }).join('');
    return `<div class="tgroup"><div class="tgroup__head">${logoImgHtml(resolveTeamLogo(id,team.name),team.name,'mteam__logo')}<h3>${escapeHtml(team.name)}</h3></div>${rows}</div>`;
  }).join('');

  host.querySelectorAll('.tstatus-save').forEach(btn=>btn.addEventListener('click',async()=>{
    const row=btn.closest('.trow'), select=row.querySelector('.tstatus-select');
    if(select.value===row.dataset.current){ toast('Sin cambios en este torneo'); return; }
    btn.disabled=true;
    try{
      await TournamentService.setOutcome(row.dataset.team,row.dataset.torneo,select.value);
      renderAll(); toast('Torneo actualizado ✓');
    }catch(e){ console.error(e); toast('No se pudo guardar: '+e.message); btn.disabled=false; }
  }));
  window.AdminAuthUI?.refreshWriteControls();
}

/* ---------- Formulario ---------- */
function fillTeamSelect(){
  const sel=document.getElementById('f_team');
  sel.innerHTML=Object.entries(TEAMS).map(([id,t])=>`<option value="${escapeAttr(id)}">${escapeHtml(t.name)}${t.sport==='nfl'?' (NFL)':''}</option>`).join('');
  sel.addEventListener('change',updateFieldLabels);
  updateFieldLabels();
  const countries=(typeof COUNTRY_GROUPS!=='undefined'?COUNTRY_GROUPS:[]).flatMap(g=>g.countries).sort((x,y)=>x.localeCompare(y,'es'));
  document.getElementById('rivalCountryOptions').innerHTML=countries.map(c=>`<option value="${escapeAttr(c)}"></option>`).join('');
}
function updateFieldLabels(){
  const team=document.getElementById('f_team').value;
  const isNfl=TEAMS[team]?.sport==='nfl';
  document.getElementById('lbl_gf').textContent=isNfl?'Puntos a favor':'Goles a favor';
  document.getElementById('lbl_gc').textContent=isNfl?'Puntos en contra':'Goles en contra';
  const names=getTeamTournaments(team).map(t=>t.name);
  document.getElementById('torneoOptions').innerHTML=[...new Set(names)].map(n=>`<option value="${escapeAttr(n)}"></option>`).join('');
}
function updateResultPreview(){
  const gfEl=document.getElementById('f_gf'), gcEl=document.getElementById('f_gc');
  const pill=document.getElementById('resultPreview');
  if(gfEl.value===''||gcEl.value===''){ pill.textContent='—'; pill.className='res res--e'; return; }
  const r=computeResult(Number(gfEl.value),Number(gcEl.value));
  pill.textContent=resLabel(r); pill.className='res res--'+resClass(r);
}
// Propone un estado de cierre razonable según fase y marcador; el usuario puede cambiarlo.
let outcomeTouched=false;
function suggestOutcome(){
  if(outcomeTouched) return;
  const fase=document.getElementById('f_fase').value, gf=document.getElementById('f_gf').value, gc=document.getElementById('f_gc').value;
  const isFinal=/final/i.test(fase) && !/semi|cuartos|octavos|dieci/i.test(fase);
  const won = gf!=='' && gc!=='' && Number(gf)>Number(gc);
  document.getElementById('f_tituloResultado').value = isFinal ? (won?'campeon':'subcampeon') : 'eliminado';
}
function toggleOutcomeField(){
  const on=document.getElementById('f_esTitulo').checked;
  document.getElementById('f_tituloWrap').classList.toggle('hidden',!on);
  if(on) suggestOutcome();
}

/* ---------- Alta y edición de partidos ---------- */
let editingId = null;        // id del partido que se está editando (null = alta nueva)
let recentVisible = 15;

function currentYear(){ return new Date().getFullYear(); }
function formYear(){ const y=Number(document.getElementById('f_anio').value); return y>=2000&&y<=2100 ? y : currentYear(); }

// Muestra cómo quedará el nombre del torneo con su temporada.
function updateTorneoPreview(){
  const raw=document.getElementById('f_torneo').value.trim();
  const mes=Number(document.getElementById('f_mes').value);
  document.getElementById('torneoPreview').textContent = raw ? withSeason(canonicalTournamentName(raw),{mes,year:formYear()}) : '—';
}

// Cómo se mostrará el origen del rival: país si es club, federación y región si es selección.
function updateRivalPreview(){
  const team=document.getElementById('f_team').value;
  const rival=document.getElementById('f_rival').value.trim();
  const country=document.getElementById('f_rivalCountry').value.trim();
  const out=document.getElementById('rivalOriginPreview');
  if(!rival){ out.textContent='—'; return; }
  const rv=rivalOriginInfo(team,rival,country);
  out.textContent = rv.text || 'no reconocido: escribe el país del rival';
}

function setEditMode(match){
  editingId = match ? match.id : null;
  document.getElementById('matchFormTitle').textContent = match ? 'Editar partido' : 'Nuevo marcador';
  document.getElementById('matchFormHint').textContent = match
    ? 'Estás editando un partido existente. Al guardar se actualiza en la base de datos.'
    : 'El resultado (ganó, empató, perdió) se calcula solo con el marcador del partido.';
  document.getElementById('addBtn').textContent = match ? 'Guardar cambios' : 'Agregar marcador';
  document.getElementById('cancelEditBtn').classList.toggle('hidden',!match);
  document.getElementById('matchFormPanel').classList.toggle('is-editing',Boolean(match));
}

function populateForm(m){
  const set=(id,v)=>{ document.getElementById(id).value = (v===null||v===undefined) ? '' : v; };
  set('f_team',m.team); updateFieldLabels();
  set('f_rival',m.rival); set('f_rivalCountry',m.rivalCountry);
  set('f_venueSide',m.venueSide||'home');
  set('f_dia',m.dia); set('f_mes',m.mes); set('f_anio',m.year||2026);
  set('f_estadio',m.estadio); set('f_ciudad',m.ciudad);
  set('f_torneo',m.torneo); set('f_fase',m.fase);
  document.getElementById('f_internacional').checked=Boolean(m.internacional);
  set('f_gf',m.gf); set('f_gc',m.gc);
  set('f_aggLocal',m.aggregateLocal); set('f_aggVisit',m.aggregateVisit);
  set('f_penLocal',m.penaltyLocal); set('f_penVisit',m.penaltyVisit);
  document.getElementById('f_extraTime').checked=Boolean(m.extraTime);
  const o=matchOutcome(m);
  document.getElementById('f_esTitulo').checked=Boolean(o);
  outcomeTouched=true;
  if(o) set('f_tituloResultado',o);
  toggleOutcomeField(); updateResultPreview(); updateTorneoPreview(); updateRivalPreview();
}

function startEdit(id){
  const m=matches.find(x=>x.id===id);
  if(!m){ toast('Ese partido ya no existe'); return; }
  setEditMode(m); populateForm(m);
  document.getElementById('matchFormPanel').scrollIntoView({behavior:'smooth',block:'start'});
}
function cancelEdit(){ setEditMode(null); clearForm(); }

async function handleSave(){
  const val=id=>document.getElementById(id).value;
  const team=val('f_team'), rival=val('f_rival').trim(), dia=Number(val('f_dia')), mes=Number(val('f_mes')), year=formYear();
  const fase=val('f_fase').trim(), estadio=val('f_estadio').trim(), ciudad=val('f_ciudad').trim();
  const rivalCountryInput=val('f_rivalCountry').trim(), venueSide=val('f_venueSide');
  const internacional=document.getElementById('f_internacional').checked;
  const extraTime=document.getElementById('f_extraTime').checked;
  const gf=val('f_gf'), gc=val('f_gc');
  const num=id=>val(id)===''?null:Number(val(id));
  // El nombre final lleva su temporada (La Liga 2025-2026, NFL Temporada 2026-2027…)
  const torneo=withSeason(canonicalTournamentName(val('f_torneo')),{mes,year});

  if(!rival||gf===''||gc===''||!dia){ toast('Falta rival, día o marcador'); return; }
  const febDays = (year%4===0&&(year%100!==0||year%400===0)) ? 29 : 28;
  const maxDay = mes===2 ? febDays : MONTH_LENGTHS[mes-1];
  if(dia>maxDay){ toast(`${MONTHS[mes]} de ${year} solo tiene ${maxDay} días`); return; }
  if(Number(gf)<0||Number(gc)<0){ toast('El marcador no puede ser negativo'); return; }

  const esCierre=document.getElementById('f_esTitulo').checked;
  if(esCierre && !torneo){ toast('Escribe el torneo para poder cerrarlo'); return; }
  const outcome=esCierre?val('f_tituloResultado'):'en_curso';

  const teamName=TEAMS[team].name, away=venueSide==='away';
  // club -> país; selección -> federación y región (catálogo data/origins.js)
  const own=trackedOrigin(team), rv=rivalOriginInfo(team,rival,rivalCountryInput);
  const rivalCountry=rv.country||rivalCountryInput;
  const originLocal=internacional?(away?(rv.text||rivalCountry||'—'):(own||'—')):'—';
  const originVisit=internacional?(away?(own||'—'):(rv.text||rivalCountry||'—')):'—';
  const fields={
    team, dia, mes, year, rival, torneo, fase, estadio, ciudad,
    gf:Number(gf), gc:Number(gc), resultado:computeResult(Number(gf),Number(gc)),
    localName:away?rival:teamName, visitName:away?teamName:rival,
    localScore:away?Number(gc):Number(gf), visitScore:away?Number(gf):Number(gc),
    originLocal, originVisit, rivalCountry, internacional, venueSide,
    aggregateLocal:num('f_aggLocal'), aggregateVisit:num('f_aggVisit'),
    penaltyLocal:num('f_penLocal'), penaltyVisit:num('f_penVisit'), extraTime,
    ...outcomeFields(outcome), tournamentId:esCierre?normalizeKey(torneo):null,
  };

  try{
    // Un torneo solo puede tener UN partido de cierre: se limpian los anteriores.
    if(esCierre && isCompetitiveTournament(torneo)){
      const key=tournamentKey(team,torneo);
      for(const m of matches.filter(x=>x.id!==editingId && x.team===team && tournamentKey(x.team,x.torneo)===key && isTitleMatchRecord(x))){
        await MatchService.update(m.id,{...outcomeFields('en_curso'),tournamentId:null});
      }
    }
    if(editingId){
      await MatchService.update(editingId,fields);
      toast('Partido actualizado en la base de datos ✓');
    }else{
      await MatchService.add(normalizedMatch({id:'u_'+Date.now()+'_'+Math.random().toString(36).slice(2,7),sede:'',userAdded:true,...fields},null));
      toast('Marcador agregado ✓');
    }
  }catch(e){ console.error(e); toast('No se pudo guardar: '+e.message); return; }
  setEditMode(null); clearForm(); renderAll();
}

function clearForm(){
  ['f_rival','f_rivalCountry','f_dia','f_torneo','f_fase','f_estadio','f_ciudad','f_gf','f_gc','f_aggLocal','f_aggVisit','f_penLocal','f_penVisit'].forEach(id=>document.getElementById(id).value='');
  document.getElementById('f_anio').value=currentYear();
  ['f_esTitulo','f_internacional','f_extraTime'].forEach(id=>document.getElementById(id).checked=false);
  document.getElementById('f_venueSide').value='home';
  document.getElementById('f_tituloResultado').value='campeon';
  outcomeTouched=false; toggleOutcomeField(); updateResultPreview(); updateTorneoPreview(); updateRivalPreview();
}

/* ---------- Partidos: búsqueda, edición y borrado ---------- */
function renderRecentTable(){
  const body=document.getElementById('recentTableBody');
  const q=(document.getElementById('matchSearch').value||'').trim().toLowerCase();
  const all=matches.slice().sort((a,b)=>byDateDesc(a,b)||String(b.id).localeCompare(String(a.id)));
  const rows=q ? all.filter(m=>`${TEAMS[m.team]?.name||''} ${m.rival} ${m.localName} ${m.visitName} ${m.torneo} ${m.fase} ${m.estadio||''} ${m.ciudad||''} ${m.dia} ${MONTHS[m.mes]||''} ${m.year}`.toLowerCase().includes(q)) : all;
  const countEl=document.getElementById('recentCount'), moreBtn=document.getElementById('recentMoreBtn');
  if(!rows.length){ body.innerHTML='<tr><td class="empty" colspan="9">No hay partidos que coincidan.</td></tr>'; countEl.textContent=''; moreBtn.classList.add('hidden'); window.AdminAuthUI?.refreshWriteControls(); return; }
  const visible=rows.slice(0,recentVisible);
  countEl.textContent=`Mostrando ${visible.length} de ${rows.length} partidos`;
  moreBtn.classList.toggle('hidden',visible.length>=rows.length);
  body.innerHTML=visible.map(m=>{
    const t=TEAMS[m.team]||{}, away=m.venueSide==='away';
    const me=mteamHtml({name:t.name,logoHtml:teamLogoSlot(m.team),me:true});
    const rival=rivalCellHtml(m.rival);
    const o=matchOutcome(m);
    return `<tr>
      <td><span class="dot-team" style="--c:${escapeAttr(teamStripe(t))}" title="${escapeAttr(t.name||'')}"></span></td>
      <td class="date">${m.dia} ${MONTHS[m.mes]} ${m.year}</td>
      <td>${away?rival:me}</td><td class="score">${formatMatchScore(m)}</td><td>${away?me:rival}</td>
      <td><div class="stack"><strong>${escapeHtml(m.torneo||'—')}</strong><small>${escapeHtml(m.fase||'—')}</small></div></td>
      <td><span class="res res--${resClass(m.resultado)}">${resLabel(m.resultado)}</span></td>
      <td>${o?`<span class="badge badge--${o}">${escapeHtml(outcomeLabel({outcome:o,closing:m}))}</span>`:''}</td>
      <td style="white-space:nowrap;text-align:right"><button class="btn btn-sm match-edit-btn" data-id="${escapeAttr(m.id)}" type="button">Editar</button>
        <button class="btn btn-sm btn-danger del-btn" data-id="${escapeAttr(m.id)}" type="button">Eliminar</button></td></tr>`;
  }).join('');
  body.querySelectorAll('.match-edit-btn').forEach(btn=>btn.addEventListener('click',()=>startEdit(btn.dataset.id)));
  body.querySelectorAll('.del-btn').forEach(btn=>btn.addEventListener('click',async()=>{
    if(!confirm('¿Eliminar este partido? No se puede deshacer.')) return;
    try{ await MatchService.remove(btn.dataset.id); if(editingId===btn.dataset.id) cancelEdit(); renderAll(); toast('Partido eliminado'); }
    catch(e){ console.error(e); toast('No se pudo eliminar: '+e.message); }
  }));
  window.AdminAuthUI?.refreshWriteControls();
}

function renderAll(){
  renderTournamentManager();
  renderWeeksAdmin();
  renderRecentTable();
  updateFieldLabels();
  window.AdminAuthUI?.refreshWriteControls();
}

async function init(){
  initTheme();
  fillTeamSelect();
  await loadMatches();
  await window.AdminAuthUI?.init();
  document.getElementById('f_anio').value=currentYear();
  renderAll();
  document.getElementById('f_gf').addEventListener('input',()=>{ updateResultPreview(); suggestOutcome(); });
  document.getElementById('f_gc').addEventListener('input',()=>{ updateResultPreview(); suggestOutcome(); });
  document.getElementById('f_fase').addEventListener('input',suggestOutcome);
  ['f_rival','f_rivalCountry'].forEach(id=>document.getElementById(id).addEventListener('input',updateRivalPreview));
  document.getElementById('f_team').addEventListener('change',updateRivalPreview);
  ['f_torneo','f_anio'].forEach(id=>document.getElementById(id).addEventListener('input',updateTorneoPreview));
  document.getElementById('f_mes').addEventListener('change',updateTorneoPreview);
  document.getElementById('f_tituloResultado').addEventListener('change',()=>{ outcomeTouched=true; });
  document.getElementById('f_esTitulo').addEventListener('change',toggleOutcomeField);
  document.getElementById('addBtn').addEventListener('click',handleSave);
  document.getElementById('clearBtn').addEventListener('click',()=>{ setEditMode(null); clearForm(); });
  document.getElementById('cancelEditBtn').addEventListener('click',cancelEdit);
  document.getElementById('matchSearch').addEventListener('input',()=>{ recentVisible=15; renderRecentTable(); });
  document.getElementById('recentMoreBtn').addEventListener('click',()=>{ recentVisible+=15; renderRecentTable(); });
  initWeeksAdmin();
}
init();
