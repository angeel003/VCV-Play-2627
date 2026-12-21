// ==================================================================
// CLASIFICACIONES, PODIOS, ESTADÍSTICAS Y PERFIL DE JUGADOR
// ==================================================================
    const VCV_BASE_SEASON_TS = 1790892000000; // Viernes 2 Octubre 2026 00:00 CEST
    const VCV_ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

    window.getSemanaIndexFromMatch = function(p) {
        if (p && p.timestamp && Number(p.timestamp) >= VCV_BASE_SEASON_TS) {
            return Math.floor((Number(p.timestamp) - VCV_BASE_SEASON_TS) / VCV_ONE_WEEK_MS) + 1;
        }
        const fallback = parseInt(p && p.ronda_global, 10);
        if (!isNaN(fallback) && fallback > 0) return fallback;
        return parseInt(p && p.jornada_eq, 10) || 1;
    };

    window.formatSemanaFindeLabel = function(semanaNum) {
        const n = parseInt(semanaNum, 10);
        if (isNaN(n) || n <= 0) return `S${semanaNum}`;
        const friMs = VCV_BASE_SEASON_TS + (n - 1) * VCV_ONE_WEEK_MS + 12 * 3600 * 1000;
        const sunMs = friMs + 2 * 24 * 60 * 60 * 1000;
        try {
            const fmtPart = (ms, opt) => new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', ...opt }).format(new Date(ms)).replace(/\./g, '').trim();
            const d1 = fmtPart(friMs, { day: 'numeric' });
            const m1 = fmtPart(friMs, { month: 'short' }).toLowerCase();
            const d2 = fmtPart(sunMs, { day: 'numeric' });
            const m2 = fmtPart(sunMs, { month: 'short' }).toLowerCase();
            const range = (m1 === m2) ? `${d1}–${d2} ${m1}` : `${d1} ${m1}–${d2} ${m2}`;
            return `S${n} · ${range}`;
        } catch (e) {
            return `S${n}`;
        }
    };

    window.updateHeaderStats = function() {
        if (!window.appData || !window.appData.clasificaciones || !window.appData.ligas || window.appData.ligas.length === 0) return;
        let loggedUser = window.appData.usuario || (typeof currentUser !== 'undefined' ? currentUser : '');
        let ligaName = window.currentLiga || window.appData.ligas[0];
        
        let rankingList = window.appData.clasificaciones[ligaName] || [];
        
        // Ensure realRank is calculated for the selected league
        rankingList.forEach(r => {
            r.realRank = rankingList.findIndex(x => x.puntos === r.puntos) + 1;
        });
        
        let myUser = rankingList.find(r => r.jugador === loggedUser);
        let rankText = myUser ? `Top ${myUser.realRank}` : "Top -";
        let myPoints = myUser ? myUser.puntos : 0;
        
        let rankEl = document.getElementById('h2-user-rank');
        if(rankEl) rankEl.innerText = rankText;
        let ptsEl = document.getElementById('h2-user-pts');
        if(ptsEl) ptsEl.innerText = myPoints + " pts";
    };

    window.cambiarLiga = function(ligaName) {
        window.currentLiga = ligaName;
        if(typeof window.updateHeaderStats === "function") { window.updateHeaderStats(); }
        if(typeof window.renderRankingV2 === "function") { window.renderRankingV2(); } else { setTimeout(() => { if(typeof window.renderRankingV2 === "function") window.renderRankingV2(); }, 500); }
        if(typeof window.renderMyProfileCard === "function") { window.renderMyProfileCard(); }
    };

    window.calculateUserStatsHelper = function(jugador, ligaName, isViewingOther = false) {
        let data = window.appData;
        let mediaPuntos = "0";
        let mediaPos = "-";
        let recordJornada = "0";
        let recordPartido = "0";
        let desgloseHtml = `<div style="font-size: 0.8rem; color: var(--text-muted); padding: 6px 0;">Aún no hay puntos registrados.</div>`;
        if (!data) return { mediaPuntos, mediaPos, recordJornada, recordPartido, desgloseHtml, numJornadas: (typeof jKeys !== 'undefined' ? jKeys.length : 0) };

        let loggedUser = data.usuario || (typeof currentUser !== 'undefined' ? currentUser : '');
        let targetUser = jugador || loggedUser;
        if (targetUser !== loggedUser) isViewingOther = true;

        let isFrozenThisLiga = Boolean(data.is_frozen && (data.ligas_congeladas ? data.ligas_congeladas.some(l => String(l).trim().toLowerCase() === String(ligaName).trim().toLowerCase()) : true));

        // 1. Si es el propio usuario logueado y se permite ver partidos: desglose completo por jornada y partido
        if (!isViewingOther && targetUser === loggedUser && data.predicciones_usuario && (data.todos_partidos || data.equipos)) {
            const numRule = (v, fb) => (v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v))) ? Number(v) : fb;
            let ptsGanador = 3, ptsSets = 5, ptsDiffExacta = 2, maxDistancia = 10, pctMvp = 10;
            if (data.reglas) {
                ptsGanador = numRule(data.reglas.ganador, ptsGanador);
                ptsSets = numRule(data.reglas.sets, ptsSets);
                ptsDiffExacta = numRule(data.reglas.diff_exacta, ptsDiffExacta);
                maxDistancia = numRule(data.reglas.max_dist, maxDistancia);
                pctMvp = numRule(data.reglas.pct_mvp, pctMvp);
            }

            let pMap = {};
            (data.todos_partidos || []).forEach(p => { if (p && p.id_partido) pMap[p.id_partido] = p; });
            (data.equipos || []).forEach(p => { if (p && p.id_partido && !pMap[p.id_partido]) pMap[p.id_partido] = p; });
            let partidosList = Object.values(pMap);

            let equiposDeEstaLiga = null;
            if (ligaName && data.ligas_equipos && data.ligas_equipos.length > 0) {
                let eqSet = new Set();
                data.ligas_equipos.forEach(row => {
                    // Formato 1: La fila tiene 'Liga' = ligaName y las columnas son equipos con 'X'
                    if (row.Liga && row.Liga.trim().toLowerCase() === ligaName.trim().toLowerCase()) {
                        for (const col in row) {
                            if (col !== "Liga" && row[col] && (row[col].toString().toUpperCase() === "X" || row[col] === true || row[col] === 1)) {
                                eqSet.add(col.trim().toLowerCase());
                            }
                        }
                    }
                    // Formato 2: La fila tiene 'Equipo' y la columna de la liga tiene 'X'
                    let eqName = row.Equipo || row.equipo;
                    let val = row[ligaName];
                    if (eqName && val && (val.toString().toUpperCase() === "X" || val === true || val === 1)) {
                        eqSet.add(eqName.trim().toLowerCase());
                    }
                });
                if (eqSet.size > 0) equiposDeEstaLiga = eqSet;
            }

            let jMap = {}; // jNum -> { totalPts: 0, matches: [] }
            let maxMatchPts = 0;

            partidosList.forEach(p => {
                if (!p.oficial_sets || !p.oficial_parciales || !p.oficial_sets.includes("-")) return;
                let pred = data.predicciones_usuario[p.id_partido];
                if (!pred || !pred.sets) return;

                let hasLocalInLiga = false;
                let hasRivalInLiga = false;
                if (equiposDeEstaLiga) {
                    let lEq = (p.equipo_local || "").trim().toLowerCase();
                    let rEq = (p.rival || "").trim().toLowerCase();
                    for (let team of equiposDeEstaLiga) {
                        if (lEq.includes(team) || team.includes(lEq)) hasLocalInLiga = true;
                        if (rEq.includes(team) || team.includes(rEq)) hasRivalInLiga = true;
                    }
                    if (!hasLocalInLiga && !hasRivalInLiga) return;
                }

                let isDerbyInLiga = Boolean(equiposDeEstaLiga && hasLocalInLiga && hasRivalInLiga && p.es_derby);

                let jNum = window.getSemanaIndexFromMatch(p);

                const oSets = p.oficial_sets.split("-");
                const oLocalWin = parseInt(oSets[0]) > parseInt(oSets[1]);
                const uSets = pred.sets.split("-");
                const uLocalWin = parseInt(uSets[0]) > parseInt(uSets[1]);

                let mPts = 0;
                if (uLocalWin === oLocalWin) mPts += ptsGanador;
                if (pred.sets === p.oficial_sets) mPts += ptsSets;

                let oDiff = 0;
                const setsP = p.oficial_parciales.split(",");
                for (const sp of setsP) {
                    const nums = sp.split("-");
                    if (nums.length === 2) oDiff += (parseInt(nums[0]) - parseInt(nums[1]));
                }
                let uDiff = parseInt(pred.puntos) || 0;
                if (pred.signo && pred.signo.toLowerCase().includes("en contra")) uDiff = -uDiff;

                const dist = Math.abs(oDiff - uDiff);
                if (dist === 0) mPts += ptsDiffExacta;
                else if (maxDistancia > 0 && dist < maxDistancia) {
                    mPts += Math.round(ptsDiffExacta * ((maxDistancia - dist) / maxDistancia));
                }

                // Bonificación MVP (+pctMvp% redondeado hacia arriba si acertó el MVP oficial)
                let mvpBonusPts = 0;
                if (p.mvp_oficial && mPts > 0 && pctMvp > 0 && data.mvp_votos && data.mvp_votos[p.id_partido]) {
                    const rawVote = data.mvp_votos[p.id_partido];
                    let isMvpHit = false;
                    if (typeof window.isSameMvpPlayer === 'function') {
                        isMvpHit = window.isSameMvpPlayer(p.mvp_oficial, rawVote);
                    } else {
                        let uMvpVote = String(rawVote).trim().toLowerCase();
                        let mOficial = String(p.mvp_oficial).trim().toLowerCase();
                        let dorOf = (mOficial.match(/#(\d+)/) || [])[1];
                        let dorVo = (uMvpVote.match(/#(\d+)/) || [])[1];
                        if (dorOf && dorVo) isMvpHit = (parseInt(dorOf, 10) === parseInt(dorVo, 10));
                        else isMvpHit = (mOficial === uMvpVote);
                    }
                    if (isMvpHit) {
                        mvpBonusPts = Math.ceil(mPts * (pctMvp / 100));
                        mPts += mvpBonusPts;
                    }
                }

                // El récord de puntos en un partido se guarda SIN multiplicador derby
                if (mPts > maxMatchPts) maxMatchPts = mPts;

                const mPtsApplied = isDerbyInLiga ? (mPts * 2) : mPts;

                if (!jMap[jNum]) jMap[jNum] = { totalPts: 0, basePts: 0, matches: [] };
                jMap[jNum].totalPts += mPtsApplied;
                jMap[jNum].basePts += mPts; // Para récord de jornada sin multiplicador derby
                let localName = (p.ubicacion === 'LOCAL') ? p.equipo_local : p.rival;
                let rivalName = (p.ubicacion === 'LOCAL') ? p.rival : p.equipo_local;

                let uPts = parseInt(pred.puntos) || 0;
                let uSig = (pred.signo || "").toLowerCase();
                let localAb = (p.ubicacion === 'LOCAL' ? p.abrev_local : p.abrev_rival) || localName;
                let rivalAb = (p.ubicacion === 'LOCAL' ? p.abrev_rival : p.abrev_local) || rivalName;
                let uFavShort = uPts === 0 ? "" : (uSig.includes("en contra") ? rivalAb : localAb);
                let oFavShort = oDiff === 0 ? "" : (oDiff > 0 ? localAb : rivalAb);
                let predDiffStr = uPts === 0 ? "0 pts (Empate)" : `+${uPts} pts (${uFavShort})`;
                let realDiffStr = (p.oficial_parciales && p.oficial_parciales.includes("-")) ? (oDiff === 0 ? "0 pts" : `+${Math.abs(oDiff)} pts (${oFavShort})`) : "Sin datos";

                jMap[jNum].matches.push({
                    rival: `${localName} vs ${rivalName}`,
                    localName: localName,
                    rivalName: rivalName,
                    pts: mPtsApplied,
                    basePts: mPts,
                    isDerby: isDerbyInLiga,
                    res: p.oficial_sets,
                    predSets: pred.sets,
                    predDiffStr: predDiffStr,
                    realDiffStr: realDiffStr,
                    dist: dist,
                    mvpBonusPts: mvpBonusPts,
                    uMvpVote: (data.mvp_votos && data.mvp_votos[p.id_partido]) ? String(data.mvp_votos[p.id_partido]) : null,
                    mvpOficial: p.mvp_oficial ? String(p.mvp_oficial) : null
                });
            });

            let jKeys = Object.keys(jMap).map(Number).sort((a,b)=>b-a);
            if (jKeys.length > 0) {
                desgloseHtml = "";
                let tot = 0;
                let maxJornadaPts = 0;
                jKeys.forEach(j => {
                    let jData = jMap[j];
                    tot += jData.totalPts;
                    // El récord de jornada se evalúa sobre los puntos base sin duplicar
                    if (jData.basePts > maxJornadaPts) maxJornadaPts = jData.basePts;

                    let matchesDetails = jData.matches.map(m => `
                        <div style="padding: 7px 10px; border-left: 3px solid rgba(212,175,55,0.4); background: rgba(255,255,255,0.03); border-radius: 6px; margin-top: 6px;">
                            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                                <div style="font-size:0.77rem; font-weight:700; color:var(--text-main); line-height:1.25; word-break:break-word;">
                                    🏐 ${m.localName} <span style="font-size:0.68rem; color:var(--text-muted); font-weight:400;">vs</span> ${m.rivalName}
                                    ${m.isDerby ? `<span style="font-size:0.62rem; background:rgba(231,76,60,0.18); color:#ff4757; padding:1px 6px; border-radius:4px; font-weight:800; margin-left:4px;">🔥 Derby x2</span>` : ''}
                                    ${m.mvpBonusPts > 0 ? `<span style="font-size:0.62rem; background:rgba(212,175,55,0.22); color:var(--vcv-dorado); padding:1px 6px; border-radius:4px; font-weight:800; margin-left:4px;">⭐ MVP VALCYL +${m.mvpBonusPts}p</span>` : ''}
                                </div>
                                <span style="font-weight:800; font-size:0.78rem; color:${m.pts > 0 ? '#4caf50' : 'var(--text-muted)'}; white-space:nowrap; background:${m.pts > 0 ? 'rgba(76, 175, 80, 0.12)' : 'rgba(255,255,255,0.05)'}; padding:2px 7px; border-radius:4px; flex-shrink:0;">
                                    +${m.pts} pts
                                </span>
                            </div>
                            <div style="display:flex; align-items:center; gap:8px; margin-top:4px; font-size:0.7rem; color:var(--text-muted); flex-wrap:wrap;">
                                <span>Sets: <b style="color:var(--text-main); font-weight:700;">${m.predSets}</b></span>
                                <span style="opacity:0.3;">|</span>
                                <span>Oficial: <b style="color:var(--secondary-color); font-weight:700;">${m.res}</b></span>
                                ${m.predSets === m.res ? `<span style="font-size:0.62rem; background:rgba(46,204,113,0.18); color:#2ecc71; padding:1px 5px; border-radius:4px; font-weight:800;">Sets Exactos</span>` : ''}
                            </div>
                            <div style="display:flex; align-items:center; gap:8px; margin-top:3px; font-size:0.68rem; color:var(--text-muted); flex-wrap:wrap;">
                                <span>Pts a favor: <b style="color:var(--text-main); font-weight:700;">${m.predDiffStr}</b></span>
                                <span style="opacity:0.3;">|</span>
                                <span>Real: <b style="color:var(--secondary-color); font-weight:700;">${m.realDiffStr}</b></span>
                                ${m.dist === 0 ? `<span style="font-size:0.62rem; background:rgba(212,175,55,0.2); color:var(--vcv-dorado); padding:1px 5px; border-radius:4px; font-weight:800;">Dif. Exacta</span>` : (m.dist <= 2 ? `<span style="font-size:0.62rem; background:rgba(52,152,219,0.15); color:#3498db; padding:1px 5px; border-radius:4px; font-weight:700;">Margen ±${m.dist}p</span>` : '')}
                            </div>
                        </div>
                    `).join('');

                    desgloseHtml += `
                        <div style="padding: 6px 0; border-bottom: 1px dashed rgba(255,255,255,0.1);">
                            <div style="display:flex; justify-content:space-between; align-items:center;">
                                <span style="font-size:0.82rem; font-weight:800; color:var(--text-main);">${window.formatSemanaFindeLabel(j)}</span>
                                <span style="font-weight:800; color:var(--secondary-color); font-size:0.92rem;">+${jData.totalPts} pts</span>
                            </div>
                            <div style="margin-top:4px;">
                                ${matchesDetails}
                            </div>
                        </div>
                    `;
                });
                mediaPuntos = (tot / jKeys.length).toFixed(1);
                recordJornada = maxJornadaPts.toString();
                recordPartido = maxMatchPts.toString();

                // Calcular Media de Posición real en la liga analizando el histórico acumulado por jornada
                if (ligaName && data.stats_ligas) {
                    let posiciones = [];
                    let jSet = new Set();
                    // Obtener los miembros que pertenecen a ESTA liga concreta
                    let ligaMembers = new Set();
                    if (data.clasificaciones && data.clasificaciones[ligaName]) {
                        data.clasificaciones[ligaName].forEach(r => ligaMembers.add(r.jugador));
                    }
                    if (ligaMembers.size === 0) {
                        for (let u in data.stats_ligas) {
                            if (data.stats_ligas[u][ligaName]) ligaMembers.add(u);
                        }
                    }

                    for (let u of ligaMembers) {
                        if (data.stats_ligas[u] && data.stats_ligas[u][ligaName] && data.stats_ligas[u][ligaName].porJornada) {
                            Object.keys(data.stats_ligas[u][ligaName].porJornada).forEach(j => jSet.add(Number(j)));
                        }
                    }
                    let todasJ = Array.from(jSet).sort((a,b)=>a-b);
                    todasJ.forEach(j => {
                        let rnkJ = [];
                        let targetParticipated = false;
                        for (let u of ligaMembers) {
                            if (!data.stats_ligas[u] || !data.stats_ligas[u][ligaName] || !data.stats_ligas[u][ligaName].porJornada) continue;
                            let ptsUpToJ = 0;
                            for (let x = 1; x <= j; x++) {
                                ptsUpToJ += (data.stats_ligas[u][ligaName].porJornada[x] || 0);
                            }
                            if (u === targetUser && data.stats_ligas[u][ligaName].porJornada[j] !== undefined) targetParticipated = true;
                            rnkJ.push({ u: u, pts: ptsUpToJ });
                        }
                        if (targetParticipated && rnkJ.length > 0) {
                            rnkJ.sort((a,b) => b.pts - a.pts);
                            let myObj = rnkJ.find(x => x.u === targetUser);
                            if (myObj) {
                                let realRank = rnkJ.findIndex(x => x.pts === myObj.pts) + 1;
                                posiciones.push(realRank);
                            }
                        }
                    });

                    if (posiciones.length > 0) {
                        let sumPos = posiciones.reduce((a,b)=>a+b, 0);
                        mediaPos = (sumPos / posiciones.length).toFixed(1) + "º";
                    } else if (data.clasificaciones && data.clasificaciones[ligaName]) {
                        let rnk = data.clasificaciones[ligaName];
                        let myIndex = rnk.findIndex(r => r.jugador === targetUser);
                        if (myIndex !== -1) mediaPos = (myIndex + 1) + "º";
                    }
                } else if (ligaName && data.clasificaciones && data.clasificaciones[ligaName]) {
                    let rnk = data.clasificaciones[ligaName];
                    let myIndex = rnk.findIndex(r => r.jugador === targetUser);
                    if (myIndex !== -1) mediaPos = (myIndex + 1) + "º";
                }

                return { mediaPuntos, mediaPos, recordJornada, recordPartido, desgloseHtml, numJornadas: (typeof jornadasJugadas !== 'undefined' ? jornadasJugadas.length : 0) };
            }
        }

        // 2. Si hay stats_ligas desde backend (o para otros perfiles): sólo jornada a jornada
        if (ligaName && data.stats_ligas && data.stats_ligas[targetUser] && data.stats_ligas[targetUser][ligaName] && data.stats_ligas[targetUser][ligaName].porJornada) {
            let uStats = data.stats_ligas[targetUser][ligaName];
            let jornadasJugadas = Object.keys(uStats.porJornada).map(Number).sort((a,b)=>b-a);
            if (jornadasJugadas.length > 0) {
                desgloseHtml = "";
                let totalPuntos = 0;
                let maxPVal = 0;
                let countJ = 0;
                jornadasJugadas.forEach(j => {
                    let ptsJ = uStats.porJornada[j];
                    // Si se está viendo otro perfil y esta liga está congelada en esta jornada activa, no desvelar puntos
                    if (isViewingOther && isFrozenThisLiga && String(j) === String(data.jornada)) {
                        desgloseHtml += `
                            <div style="display:flex; justify-content:space-between; align-items:center; padding: 6px 0; border-bottom: 1px dashed rgba(255,255,255,0.1);">
                                <span style="font-size:0.8rem; font-weight:700;">${window.formatSemanaFindeLabel(j)}</span>
                                <div style="display:flex; gap:12px; align-items:center;">
                                    <span style="font-weight:700; color:#3498db; font-size:0.82rem;">❄️ Puntos congelados</span>
                                </div>
                            </div>
                        `;
                        return;
                    }

                    totalPuntos += ptsJ;
                    countJ++;
                    if (ptsJ > maxPVal) maxPVal = ptsJ;
                    desgloseHtml += `
                        <div style="display:flex; justify-content:space-between; align-items:center; padding: 9px 12px; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08); border-radius: 8px; margin-bottom: 6px;">
                            <span style="font-size:0.82rem; font-weight:800; color:var(--text-main);">${window.formatSemanaFindeLabel(j)}</span>
                            <span style="font-weight:900; color:var(--secondary-color); font-size:0.95rem; font-family:'Space Grotesk',sans-serif;">+${ptsJ} pts</span>
                        </div>
                    `;
                });
                mediaPuntos = countJ > 0 ? (totalPuntos / countJ).toFixed(1) : "0";
                recordJornada = maxPVal.toString();

                // Calcular Media de Posición real
                let posiciones = [];
                let jSet = new Set();
                let ligaMembers = new Set();
                if (data.clasificaciones && data.clasificaciones[ligaName]) {
                    data.clasificaciones[ligaName].forEach(r => ligaMembers.add(r.jugador));
                }
                if (ligaMembers.size === 0) {
                    for (let u in data.stats_ligas) {
                        if (data.stats_ligas[u][ligaName]) ligaMembers.add(u);
                    }
                }

                for (let u of ligaMembers) {
                    if (data.stats_ligas[u] && data.stats_ligas[u][ligaName] && data.stats_ligas[u][ligaName].porJornada) {
                        Object.keys(data.stats_ligas[u][ligaName].porJornada).forEach(j => jSet.add(Number(j)));
                    }
                }
                let todasJ = Array.from(jSet).sort((a,b)=>a-b);
                todasJ.forEach(j => {
                    let rnkJ = [];
                    let targetParticipated = false;
                    for (let u of ligaMembers) {
                        if (!data.stats_ligas[u] || !data.stats_ligas[u][ligaName] || !data.stats_ligas[u][ligaName].porJornada) continue;
                        let ptsUpToJ = 0;
                        for (let x = 1; x <= j; x++) {
                            ptsUpToJ += (data.stats_ligas[u][ligaName].porJornada[x] || 0);
                        }
                        if (u === targetUser && data.stats_ligas[u][ligaName].porJornada[j] !== undefined) targetParticipated = true;
                        rnkJ.push({ u: u, pts: ptsUpToJ });
                    }
                    if (targetParticipated && rnkJ.length > 0) {
                        rnkJ.sort((a,b) => b.pts - a.pts);
                        let myObj = rnkJ.find(x => x.u === targetUser);
                        if (myObj) {
                            let realRank = rnkJ.findIndex(x => x.pts === myObj.pts) + 1;
                            posiciones.push(realRank);
                        }
                    }
                });

                if (posiciones.length > 0) {
                    let sumPos = posiciones.reduce((a,b)=>a+b, 0);
                    mediaPos = (sumPos / posiciones.length).toFixed(1) + "º";
                } else if (data.clasificaciones && data.clasificaciones[ligaName]) {
                    let rnk = data.clasificaciones[ligaName];
                    let myIndex = rnk.findIndex(r => r.jugador === targetUser);
                    if (myIndex !== -1) mediaPos = (myIndex + 1) + "º";
                }
                return { mediaPuntos, mediaPos, recordJornada, recordPartido: "-", desgloseHtml, numJornadas: (typeof jornadasJugadas !== 'undefined' ? jornadasJugadas.length : 0) };
            }
        }

        // 3. Fallback de clasificación general (respeta puntos congelados)
        if (ligaName && data.clasificaciones && data.clasificaciones[ligaName]) {
            let rnk = data.clasificaciones[ligaName];
            let pObj = rnk.find(r => r.jugador === targetUser);
            if (pObj && pObj.puntos > 0) {
                let pts = pObj.puntos;
                mediaPuntos = pts.toString();
                recordJornada = pts.toString();
                let myIdx = rnk.findIndex(r => r.jugador === targetUser);
                if (myIdx !== -1) mediaPos = (myIdx + 1) + "º";
                let freezeBadge = (isViewingOther && isFrozenThisLiga) ? `<span style="font-size:0.75rem; color:#3498db; font-weight:600; margin-left:6px;">❄️ (Congelado)</span>` : "";
                desgloseHtml = `
                    <div style="display:flex; justify-content:space-between; align-items:center; padding: 6px 0; border-bottom: 1px dashed rgba(255,255,255,0.1);">
                        <span style="font-size:0.8rem; font-weight:700;">Puntos acumulados ${freezeBadge}</span>
                        <div style="display:flex; gap:12px; align-items:center;">
                            <span style="font-weight:800; color:var(--secondary-color); font-size:0.9rem;">+${pts} pts</span>
                        </div>
                    </div>
                `;
            }
        }

        return { mediaPuntos, mediaPos, recordJornada, recordPartido: "-", desgloseHtml };
    };

    window.renderMyProfileCard = function() {
        let container = document.getElementById('myProfileCardContainer');
        if(!container) return;
        if(!window.appData) { container.innerHTML = ''; return; }
        let data = window.appData;
        let jugador = data.usuario || (typeof currentUser !== 'undefined' ? currentUser : '');
        if(!jugador || jugador === 'lectura') {
            container.innerHTML = '';
            return;
        }

        let uBadges = (data.insignias && data.insignias[jugador]) ? data.insignias[jugador] : [];
        let avatarBadge = uBadges.find(b => b.type === 'avatar');
        let customBadge = uBadges.find(b => b.type === 'custom');
        
        let avatarHtml = jugador.substring(0,2).toUpperCase();
        if (avatarBadge && avatarBadge.emoji) {
            let icon = sanitizeImgUrl(avatarBadge.emoji.trim());
            if (icon.toLowerCase().endsWith('.png') || icon.toLowerCase().endsWith('.jpg') || icon.toLowerCase().endsWith('.jpeg') || icon.toLowerCase().endsWith('.svg') || icon.toLowerCase().endsWith('.gif') || icon.startsWith('http')) {
                avatarHtml = `<img loading="lazy" src="${icon}" style="width:100%; height:100%; object-fit:cover; border-radius:inherit;">`;
            } else {
                avatarHtml = `<span style="font-size:2.5rem; line-height:1; display:flex; align-items:center; justify-content:center; width:100%; height:100%;">${icon}</span>`;
            }
        } else if (customBadge) {
            let icon = sanitizeImgUrl((customBadge.emoji || '✨').trim());
            if (icon.toLowerCase().endsWith('.png') || icon.toLowerCase().endsWith('.jpg') || icon.toLowerCase().endsWith('.svg') || icon.toLowerCase().endsWith('.gif') || icon.startsWith('http')) {
                let src = icon.includes('/') || icon.startsWith('http') ? icon : 'files/images/' + icon;
                avatarHtml = `<img loading="lazy" src="${src}" style="width:100%; height:100%; object-fit:cover; border-radius:inherit;">`;
            } else {
                avatarHtml = `<span style="font-size:2.5rem; line-height:1;">${icon}</span>`;
            }
        }

        let nombreReal = data.nombre_real || jugador;
        let ligaName = window.currentLiga || (data.ligas && data.ligas.length > 0 ? data.ligas[0] : null);
        if (ligaName && data.clasificaciones && data.clasificaciones[ligaName]) {
            let pObj = data.clasificaciones[ligaName].find(r => r.jugador === jugador);
            if (pObj && pObj.nombre_real) nombreReal = pObj.nombre_real;
        }

        let statsResult = window.calculateUserStatsHelper(jugador, ligaName);
        let mediaPuntos = statsResult.mediaPuntos;
        let mediaPos = statsResult.mediaPos;
        let recordJornada = statsResult.recordJornada;
        let recordPartido = statsResult.recordPartido;
        let desgloseHtml = statsResult.desgloseHtml;

        let displayBadges = uBadges.filter(b => b.type !== 'avatar');
        let podioBadges = (typeof window.getPodioBadgesForUser === 'function')
            ? window.getPodioBadgesForUser(jugador, ligaName)
            : [];
        let allBadges = [...podioBadges, ...displayBadges];
        let badgesHtml = "";
        if(allBadges.length === 0) {
            badgesHtml = `<div style="font-size: 0.85rem; color: var(--text-muted); text-align: center; padding: 10px;">Sin insignias adicionales</div>`;
        } else {
            allBadges.forEach(b => {
                badgesHtml += renderBadgeItemHtml(b, "24px");
            });
        }

        let ligaSelectorPills = "";
        if (data.ligas && data.ligas.length > 1) {
            ligaSelectorPills = `<div style="display:flex; gap:6px; justify-content:center; flex-wrap:wrap; margin-bottom:14px;">` +
                data.ligas.map(l => {
                    let isAct = (l === ligaName);
                    return `<button type="button" onclick="cambiarLiga('${l}')" style="font-size:0.75rem; padding:4px 10px; border-radius:20px; border:1px solid ${isAct ? 'var(--secondary-color)' : 'var(--border-color)'}; background:${isAct ? 'rgba(212, 175, 55, 0.2)' : 'rgba(255,255,255,0.05)'}; color:${isAct ? 'var(--secondary-color)' : 'var(--text-muted)'}; font-weight:${isAct ? '700' : '500'}; cursor:pointer;">${l}</button>`;
                }).join('') +
            `</div>`;
        }

        container.innerHTML = `
            <div style="background:var(--bg-card); border-radius:16px; padding:24px 20px; box-shadow:0 8px 32px rgba(0,0,0,0.25); border: 1px solid var(--border-color); text-align: center; position: relative;">
                <button type="button" onclick="window.cerrarSesionApp()" title="Cerrar sesión" style="position: absolute; top: 14px; right: 14px; background: rgba(255, 71, 87, 0.12); border: 1px solid rgba(255, 71, 87, 0.35); color: #ff6b81; border-radius: 50%; width: 34px; height: 34px; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: all 0.2s; box-shadow: 0 2px 8px rgba(0,0,0,0.15);" onmouseover="this.style.background='rgba(255, 71, 87, 0.25)';" onmouseout="this.style.background='rgba(255, 71, 87, 0.12)';">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>
                </button>
                <div style="width:96px; height:96px; border-radius:18px; background:linear-gradient(135deg, var(--vcv-morado), var(--vcv-dorado)); display:flex; align-items:center; justify-content:center; margin: 0 auto 12px; font-size: 2.2rem; font-weight: 900; color: #fff; overflow:hidden;">
                    ${avatarHtml}
                </div>
                <h3 style="margin:0 0 4px; font-size:1.25rem; font-weight:800; color:var(--text-main);">@${jugador}</h3>
                ${(nombreReal && nombreReal !== jugador) ? `<div style="font-size:0.88rem; color:var(--text-muted); margin-bottom:14px; font-weight:600;">${nombreReal}</div>` : `<div style="margin-bottom:14px;"></div>`}
                
                ${ligaSelectorPills}

                <div class="user-profile-stats-grid">
                    <div class="user-profile-stat-box">
                        <div class="user-profile-stat-label">Media Pts</div>
                        <div class="user-profile-stat-val" style="color:#f5c542;">${mediaPuntos}</div>
                    </div>
                    <div class="user-profile-stat-box">
                        <div class="user-profile-stat-label">Media Pos</div>
                        <div class="user-profile-stat-val" style="color:#fcfaff;">${mediaPos}</div>
                    </div>
                    <div class="user-profile-stat-box">
                        <div class="user-profile-stat-label" title="Récord de una jornada">Récord J.</div>
                        <div class="user-profile-stat-val" style="color:#10b981;">${recordJornada}</div>
                    </div>
                    <div class="user-profile-stat-box">
                        <div class="user-profile-stat-label" title="Récord en un partido">Récord Part.</div>
                        <div class="user-profile-stat-val" style="color:#38bdf8;">${recordPartido}</div>
                    </div>
                </div>

                <div style="text-align: left; margin-bottom: 20px;">
                    <h4 style="margin: 0 0 8px; font-size: 0.85rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px;">Desglose de Puntos (Jornadas y Partidos)</h4>
                    <div style="max-height: 220px; overflow-y: auto; padding-right: 5px; scrollbar-width: thin;">
                        ${desgloseHtml}
                    </div>
                </div>

                <div style="text-align: left; background: rgba(0,0,0,0.2); padding: 16px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.05);">
                    <h4 style="margin: 0 0 12px; font-size: 0.9rem; color: var(--vcv-dorado); text-transform: uppercase; letter-spacing: 0.5px;">Insignias Conseguidas</h4>
                    <div style="display:flex; flex-direction:column; gap: 12px;">
                        ${badgesHtml}
                    </div>
                </div>

            </div>
        `;
        if (typeof window.renderUserPushSettings === 'function') {
            const perfSec = document.getElementById('enlacesRfevbSection');
            if (perfSec && perfSec.classList.contains('active-tab')) {
                window.renderUserPushSettings();
            }
        }
    };

    
    // --- CALCULADOR DE INSIGNIAS TEMPORALES DE PODIO (ORO, PLATA, BRONCE), CUCHARA (🥄) Y DIANA (🎯) ---
// Pre-calculador optimizado con memoización en memoria del podio y dianas por liga
function getLeaguePodioCache(l, data) {
    if (!data) return null;
    if (!data._podioLeagueCache) data._podioLeagueCache = {};
    if (data._podioLeagueCache[l]) return data._podioLeagueCache[l];

    const rankingLiga = data.clasificaciones && data.clasificaciones[l];
    if (!rankingLiga || !Array.isArray(rankingLiga)) return null;

    const sorted = [...rankingLiga].sort((a, b) => (b.puntos || 0) - (a.puntos || 0));
    const active = sorted.filter(x => (x.puntos || 0) > 0);
    const userSummary = {};

    if (active.length > 0) {
        const topPts = active[0].puntos || 0;
        const tiedTop = active.filter(x => x.puntos === topPts).length > 1;
        active.filter(x => x.puntos === topPts).forEach(x => {
            if (!userSummary[x.jugador]) userSummary[x.jugador] = {};
            userSummary[x.jugador].oro = { pts: topPts, tied: tiedTop };
        });

        // 2º puesto
        const p2 = active.find(x => x.puntos < topPts);
        if (p2) {
            const pts2 = p2.puntos;
            const tied2 = active.filter(x => x.puntos === pts2).length > 1;
            active.filter(x => x.puntos === pts2).forEach(x => {
                if (!userSummary[x.jugador]) userSummary[x.jugador] = {};
                userSummary[x.jugador].plata = { pts: pts2, tied: tied2 };
            });

            // 3º puesto
            const p3 = active.find(x => x.puntos < pts2);
            if (p3) {
                const pts3 = p3.puntos;
                const tied3 = active.filter(x => x.puntos === pts3).length > 1;
                active.filter(x => x.puntos === pts3).forEach(x => {
                    if (!userSummary[x.jugador]) userSummary[x.jugador] = {};
                    userSummary[x.jugador].bronce = { pts: pts3, tied: tied3 };
                });
            }
        }

        // Cuchara de madera (mínimo 3 jugadores activos y puntuación inferior al líder)
        if (active.length >= 3) {
            const minPts = active[active.length - 1].puntos || 0;
            if (topPts > minPts) {
                const tiedLast = active.filter(x => x.puntos === minPts).length > 1;
                active.filter(x => x.puntos === minPts).forEach(x => {
                    if (!userSummary[x.jugador]) userSummary[x.jugador] = {};
                    userSummary[x.jugador].cuchara = { pts: minPts, tied: tiedLast };
                });
            }
        }
    }

    // Diana de jornada (estrictamente temporal: última jornada disputada por miembros de esta liga)
    if (data.stats_ligas) {
        const leagueUsers = new Set(rankingLiga.map(r => r.jugador));
        const jornadasSet = new Set();
        leagueUsers.forEach(u => {
            if (data.stats_ligas[u] && data.stats_ligas[u][l] && data.stats_ligas[u][l].porJornada) {
                Object.keys(data.stats_ligas[u][l].porJornada).forEach(j => {
                    const jNum = Number(j);
                    if (!isNaN(jNum)) jornadasSet.add(jNum);
                });
            }
        });

        const jornadasList = Array.from(jornadasSet).sort((a, b) => a - b);
        if (jornadasList.length > 0) {
            const lastJ = jornadasList[jornadasList.length - 1];
            let maxPtsInJ = 0;
            let winnersInJ = [];
            leagueUsers.forEach(u => {
                if (data.stats_ligas[u] && data.stats_ligas[u][l] && data.stats_ligas[u][l].porJornada) {
                    const ptsJ = data.stats_ligas[u][l].porJornada[lastJ] || 0;
                    if (ptsJ > maxPtsInJ) {
                        maxPtsInJ = ptsJ;
                        winnersInJ = [u];
                    } else if (ptsJ === maxPtsInJ && maxPtsInJ > 0) {
                        winnersInJ.push(u);
                    }
                }
            });

            if (maxPtsInJ > 0) {
                winnersInJ.forEach(w => {
                    if (!userSummary[w]) userSummary[w] = {};
                    userSummary[w].diana = { pts: maxPtsInJ, jornada: lastJ, tied: winnersInJ.length > 1 };
                });
            }
        }
    }

    data._podioLeagueCache[l] = userSummary;
    return userSummary;
}

window.getPodioBadgesForUser = function(targetUser, currentLigaContext = null) {
    if (!window.appData || !window.appData.clasificaciones || !targetUser) return [];
    const data = window.appData;
    let viewerUser = (data && data.usuario) || (typeof currentUser !== 'undefined' ? currentUser : '') || window.currentUser || '';
    if (!viewerUser) {
        try {
            const saved = localStorage.getItem('vcv_saved_user');
            if (saved) viewerUser = saved;
        } catch(e) {}
    }
    if (!viewerUser) viewerUser = 'Invitado';

    // Ligas a las que pertenece el visor (el usuario que está usando la app)
    const viewerLigas = new Set(data.ligas || []);
    if (data.clasificaciones) {
        for (const l in data.clasificaciones) {
            if (viewerUser && data.clasificaciones[l].some(r => r.jugador === viewerUser)) {
                viewerLigas.add(l);
            }
        }
    }
    // Si el usuario es invitado o sus ligas están vacías, permitir ver las clasificaciones globales y la activa
    if (viewerUser === 'Invitado' || viewerLigas.size === 0) {
        if (data.clasificaciones['Global']) viewerLigas.add('Global');
        if (data.clasificaciones['General']) viewerLigas.add('General');
        (data.ligas || []).forEach(l => viewerLigas.add(l));
        if (currentLigaContext && data.clasificaciones[currentLigaContext]) {
            viewerLigas.add(currentLigaContext);
        }
    }
    if (currentLigaContext && data.clasificaciones[currentLigaContext]) {
        if (currentLigaContext === 'Global' || currentLigaContext === 'General' || viewerUser === 'Invitado' || viewerLigas.has(currentLigaContext)) {
            viewerLigas.add(currentLigaContext);
        }
    }

    const ligasEvaluadas = [];
    if (currentLigaContext && viewerLigas.has(currentLigaContext)) {
        ligasEvaluadas.push(currentLigaContext);
    }
    viewerLigas.forEach(l => {
        if (!ligasEvaluadas.includes(l)) ligasEvaluadas.push(l);
    });

    const oroEntries = [];
    const plataEntries = [];
    const bronceEntries = [];
    const cucharaEntries = [];
    const dianaEntries = [];

    // Consulta O(1) ultra-rápida desde la memoria caché por liga
    ligasEvaluadas.forEach(l => {
        const leagueCache = getLeaguePodioCache(l, data);
        if (!leagueCache) return;
        const uSummary = leagueCache[targetUser];
        if (!uSummary) return;

        if (uSummary.oro) oroEntries.push({ liga: l, ...uSummary.oro });
        if (uSummary.plata) plataEntries.push({ liga: l, ...uSummary.plata });
        if (uSummary.bronce) bronceEntries.push({ liga: l, ...uSummary.bronce });
        if (uSummary.cuchara) cucharaEntries.push({ liga: l, ...uSummary.cuchara });
        if (uSummary.diana) dianaEntries.push({ liga: l, ...uSummary.diana });
    });

    const podioBadges = [];

    // --- AGRUPACIÓN ORO (🥇) ---
    if (oroEntries.length === 1) {
        const e = oroEntries[0];
        const tieSuffix = e.tied ? ' (Empate)' : '';
        const tieDesc = e.tied ? ' (compartido)' : '';
        podioBadges.push({
            type: 'podio_oro',
            subType: 'oro',
            pos: 1,
            liga: e.liga,
            emoji: '🥇',
            roleTitle: `1º Puesto - Oro${tieSuffix} - Liga ${e.liga}`,
            text: `Líder actual${tieDesc} de la Liga ${e.liga} (${e.pts} pts)`,
            title: `1º Puesto - Oro${tieSuffix} (${e.liga})`,
            desc: `Líder actual${tieDesc} de la Liga ${e.liga} con ${e.pts} pts`,
            border: 'rgba(255, 215, 0, 0.45)',
            bg: 'rgba(255, 215, 0, 0.1)',
            color: '#ffd700'
        });
    } else if (oroEntries.length > 1) {
        const leaguesListStr = oroEntries.map(e => `Liga ${e.liga}`).join(', ');
        podioBadges.push({
            type: 'podio_oro',
            subType: 'oro',
            pos: 1,
            emoji: '🥇',
            roleTitle: `1º Puesto - Oro (${oroEntries.length} ligas):`,
            text: `Líder actual en ${leaguesListStr}`,
            title: `1º Puesto - Oro (${oroEntries.length} ligas)`,
            desc: `Líder actual en ${leaguesListStr}`,
            items: oroEntries.map(e => `Liga ${e.liga} (${e.pts} pts${e.tied ? ' - Empate' : ''})`),
            border: 'rgba(255, 215, 0, 0.45)',
            bg: 'rgba(255, 215, 0, 0.1)',
            color: '#ffd700'
        });
    }

    // --- AGRUPACIÓN PLATA (🥈) ---
    if (plataEntries.length === 1) {
        const e = plataEntries[0];
        const tieSuffix = e.tied ? ' (Empate)' : '';
        const tieDesc = e.tied ? ' (compartido)' : '';
        podioBadges.push({
            type: 'podio_plata',
            subType: 'plata',
            pos: 2,
            liga: e.liga,
            emoji: '🥈',
            roleTitle: `2º Puesto - Plata${tieSuffix} - Liga ${e.liga}`,
            text: `2º clasificado${tieDesc} en Liga ${e.liga} (${e.pts} pts)`,
            title: `2º Puesto - Plata${tieSuffix} (${e.liga})`,
            desc: `2º clasificado${tieDesc} en Liga ${e.liga} con ${e.pts} pts`,
            border: 'rgba(206, 214, 224, 0.45)',
            bg: 'rgba(206, 214, 224, 0.1)',
            color: '#ced6e0'
        });
    } else if (plataEntries.length > 1) {
        const leaguesListStr = plataEntries.map(e => `Liga ${e.liga}`).join(', ');
        podioBadges.push({
            type: 'podio_plata',
            subType: 'plata',
            pos: 2,
            emoji: '🥈',
            roleTitle: `2º Puesto - Plata (${plataEntries.length} ligas):`,
            text: `2º clasificado en ${leaguesListStr}`,
            title: `2º Puesto - Plata (${plataEntries.length} ligas)`,
            desc: `2º clasificado en ${leaguesListStr}`,
            items: plataEntries.map(e => `Liga ${e.liga} (${e.pts} pts${e.tied ? ' - Empate' : ''})`),
            border: 'rgba(206, 214, 224, 0.45)',
            bg: 'rgba(206, 214, 224, 0.1)',
            color: '#ced6e0'
        });
    }

    // --- AGRUPACIÓN BRONCE (🥉) ---
    if (bronceEntries.length === 1) {
        const e = bronceEntries[0];
        const tieSuffix = e.tied ? ' (Empate)' : '';
        const tieDesc = e.tied ? ' (compartido)' : '';
        podioBadges.push({
            type: 'podio_bronce',
            subType: 'bronce',
            pos: 3,
            liga: e.liga,
            emoji: '🥉',
            roleTitle: `3º Puesto - Bronce${tieSuffix} - Liga ${e.liga}`,
            text: `3º clasificado${tieDesc} en Liga ${e.liga} (${e.pts} pts)`,
            title: `3º Puesto - Bronce${tieSuffix} (${e.liga})`,
            desc: `3º clasificado${tieDesc} en Liga ${e.liga} con ${e.pts} pts`,
            border: 'rgba(229, 142, 38, 0.45)',
            bg: 'rgba(229, 142, 38, 0.1)',
            color: '#e58e26'
        });
    } else if (bronceEntries.length > 1) {
        const leaguesListStr = bronceEntries.map(e => `Liga ${e.liga}`).join(', ');
        podioBadges.push({
            type: 'podio_bronce',
            subType: 'bronce',
            pos: 3,
            emoji: '🥉',
            roleTitle: `3º Puesto - Bronce (${bronceEntries.length} ligas):`,
            text: `3º clasificado en ${leaguesListStr}`,
            title: `3º Puesto - Bronce (${bronceEntries.length} ligas)`,
            desc: `3º clasificado en ${leaguesListStr}`,
            items: bronceEntries.map(e => `Liga ${e.liga} (${e.pts} pts${e.tied ? ' - Empate' : ''})`),
            border: 'rgba(229, 142, 38, 0.45)',
            bg: 'rgba(229, 142, 38, 0.1)',
            color: '#e58e26'
        });
    }

    // --- AGRUPACIÓN CUCHARA DE MADERA (🥄🪵) ---
    if (cucharaEntries.length === 1) {
        const e = cucharaEntries[0];
        const tieLastSuffix = e.tied ? ' (Empate)' : '';
        podioBadges.push({
            type: 'podio_cuchara',
            subType: 'cuchara',
            liga: e.liga,
            emoji: '🥄🪵',
            roleTitle: `Cuchara de Madera - Liga ${e.liga}`,
            text: `Cuchara de Madera - Liga ${e.liga} (${e.pts} pts${tieLastSuffix})`,
            title: `Cuchara de Madera - Liga ${e.liga} (${e.pts} pts)`,
            desc: `Cuchara de Madera en Liga ${e.liga} con ${e.pts} pts`,
            border: 'rgba(184, 115, 51, 0.5)',
            bg: 'rgba(184, 115, 51, 0.12)',
            color: '#d38c52'
        });
    } else if (cucharaEntries.length > 1) {
        const leaguesListStr = cucharaEntries.map(e => `Liga ${e.liga}`).join(', ');
        podioBadges.push({
            type: 'podio_cuchara',
            subType: 'cuchara',
            emoji: '🥄🪵',
            roleTitle: `Cuchara de Madera (${cucharaEntries.length} ligas):`,
            text: `Cuchara de Madera en ${leaguesListStr}`,
            title: `Cuchara de Madera (${cucharaEntries.length} ligas)`,
            desc: `Cuchara de Madera en ${leaguesListStr}`,
            items: cucharaEntries.map(e => `Liga ${e.liga} (${e.pts} pts${e.tied ? ' - Empate' : ''})`),
            border: 'rgba(184, 115, 51, 0.5)',
            bg: 'rgba(184, 115, 51, 0.12)',
            color: '#d38c52'
        });
    }

    // --- AGRUPACIÓN DIANA (🎯) - TEMPORAL JORNADA ANTERIOR ---
    if (dianaEntries.length === 1) {
        const e = dianaEntries[0];
        const tieSuffix = e.tied ? ' (Empate)' : '';
        podioBadges.push({
            type: 'podio_diana',
            subType: 'diana',
            liga: e.liga,
            emoji: '🎯',
            roleTitle: `Máxima Puntuación de Jornada - J${e.jornada} - Liga ${e.liga}`,
            text: `Top anotador de la J${e.jornada} en Liga ${e.liga} (${e.pts} pts${tieSuffix})`,
            title: `Máxima Puntuación J${e.jornada} (${e.liga})`,
            desc: `Top anotador de la J${e.jornada} en Liga ${e.liga} con ${e.pts} pts`,
            border: 'rgba(231, 76, 60, 0.45)',
            bg: 'rgba(231, 76, 60, 0.08)',
            color: '#e74c3c',
            isTemporal: true
        });
    } else if (dianaEntries.length > 1) {
        const leaguesListStr = dianaEntries.map(e => `Liga ${e.liga}`).join(', ');
        podioBadges.push({
            type: 'podio_diana',
            subType: 'diana',
            emoji: '🎯',
            roleTitle: `Máxima Puntuación de la Última Jornada (${dianaEntries.length} ligas):`,
            text: `Top anotador de la última jornada en ${leaguesListStr}`,
            title: `Máxima Puntuación Última Jornada (${dianaEntries.length} ligas)`,
            desc: `Top anotador de la última jornada en ${leaguesListStr}`,
            items: dianaEntries.map(e => `Liga ${e.liga}: J${e.jornada} (${e.pts} pts${e.tied ? ' - Empate' : ''})`),
            border: 'rgba(231, 76, 60, 0.45)',
            bg: 'rgba(231, 76, 60, 0.08)',
            color: '#e74c3c',
            isTemporal: true
        });
    }

    return podioBadges;
};window.closePlayerInfo = function() {
        let modal = document.getElementById('playerInfoModal');
        if(modal) modal.style.display = 'none';
        document.body.style.overflow = '';
        document.documentElement.style.overflow = '';
    };

    window.openPlayerInfo = function(jugador, selectedLiga = null) {
        if(!window.appData || !window.appData.insignias) return;
        let data = window.appData;
        let uBadges = data.insignias[jugador] || [];
        
        let modal = document.getElementById('playerInfoModal');
        let initialsEl = document.getElementById('playerInfoInitials');
        let nameEl = document.getElementById('playerInfoName');
        let roleEl = document.getElementById('playerInfoRole');
        let badgesList = document.getElementById('playerInfoBadgesList');
        
        if(!modal) return;
        document.body.style.overflow = 'hidden';
        document.documentElement.style.overflow = 'hidden';
        
        let avatarBadge = uBadges.find(b => b.type === 'avatar');
        let customBadge = uBadges.find(b => b.type === 'custom');
        
        if (avatarBadge && avatarBadge.emoji) {
            let icon = sanitizeImgUrl(avatarBadge.emoji.trim());
            if (icon.toLowerCase().endsWith('.png') || icon.toLowerCase().endsWith('.jpg') || icon.toLowerCase().endsWith('.jpeg') || icon.toLowerCase().endsWith('.svg') || icon.toLowerCase().endsWith('.gif') || icon.startsWith('http')) {
                initialsEl.innerHTML = `<img loading="lazy" src="${icon}" style="width:100%; height:100%; object-fit:cover; border-radius:inherit;">`;
            } else {
                initialsEl.innerHTML = `<span style="font-size:2.5rem; line-height:1; display:flex; align-items:center; justify-content:center; width:100%; height:100%;">${icon}</span>`;
            }
        } else if (customBadge) {
            let icon = sanitizeImgUrl((customBadge.emoji || '✨').trim());
            if (icon.toLowerCase().endsWith('.png') || icon.toLowerCase().endsWith('.jpg') || icon.toLowerCase().endsWith('.svg') || icon.toLowerCase().endsWith('.gif') || icon.startsWith('http')) {
                let src = icon.includes('/') || icon.startsWith('http') ? icon : 'files/images/' + icon;
                initialsEl.innerHTML = `<img loading="lazy" src="${src}" style="width:100%; height:100%; object-fit:cover; border-radius:inherit;">`;
            } else {
                initialsEl.innerHTML = `<span style="font-size:2.5rem; line-height:1;">${icon}</span>`;
            }
        } else {
            initialsEl.innerHTML = jugador.substring(0,2).toUpperCase();
        }
        nameEl.innerText = "@" + jugador;
        
        // Determinar liga concreta activa (la pasada por parámetro, o window.currentLiga, o primera liga donde esté)
        let playerLigas = [];
        if (data.clasificaciones) {
            for (let l in data.clasificaciones) {
                if (data.clasificaciones[l].some(r => r.jugador === jugador)) {
                    playerLigas.push(l);
                }
            }
        }
        if (playerLigas.length === 0 && data.ligas) playerLigas = [...data.ligas];

        let ligaName = selectedLiga || window.currentLiga;
        if (!ligaName || !playerLigas.includes(ligaName)) {
            ligaName = playerLigas[0] || (data.ligas && data.ligas[0]) || null;
        }

        // Use nombre_real instead of role under the username
        let nombreReal = jugador;
        if (ligaName && data.clasificaciones && data.clasificaciones[ligaName]) {
            let pObj = data.clasificaciones[ligaName].find(r => r.jugador === jugador);
            if (pObj && pObj.nombre_real) nombreReal = pObj.nombre_real;
        }
        roleEl.innerText = (nombreReal !== jugador) ? nombreReal : "";
        if (nombreReal === jugador) {
            roleEl.style.display = 'none';
        } else {
            roleEl.style.display = 'block';
        }
        
        // --- CALCULO DE ESTADISTICAS HISTORICAS PARA LA LIGA CONCRETA ---
        let loggedUser = data.usuario || (typeof currentUser !== 'undefined' ? currentUser : '');
        let isOwn = (jugador === loggedUser);
        let statsResult = window.calculateUserStatsHelper(jugador, ligaName, !isOwn);
        let mediaPuntos = statsResult.mediaPuntos;
        let mediaPos = statsResult.mediaPos;
        let recordJornada = statsResult.recordJornada;
        let recordPartido = statsResult.recordPartido;
        let desgloseHtml = statsResult.desgloseHtml;
        
        // Selector / Pastillas de liga en caso de que el jugador esté en más de una liga
        let ligaPillsHtml = "";
        if (playerLigas.length > 1) {
            ligaPillsHtml = `<div style="display:flex; gap:6px; justify-content:center; flex-wrap:wrap; margin-bottom:14px;">` +
                playerLigas.map(l => {
                    let isAct = (l === ligaName);
                    return `<button type="button" onclick="openPlayerInfo('${window.vcvEscAttr(jugador)}', '${window.vcvEscAttr(l)}')" style="font-size:0.74rem; padding:6px 13px; border-radius:999px; border:1px solid ${isAct ? 'rgba(245,197,66,0.65)' : 'rgba(255,255,255,0.10)'}; background:${isAct ? 'linear-gradient(135deg, rgba(245,197,66,0.26), rgba(245,197,66,0.10))' : 'rgba(255,255,255,0.04)'}; color:${isAct ? 'var(--secondary-color)' : 'var(--text-muted)'}; font-weight:${isAct ? '800' : '600'}; cursor:pointer; box-shadow:${isAct ? '0 4px 12px rgba(245,197,66,0.16)' : 'none'}; transition:all 0.2s ease;">${window.vcvEsc(l)}</button>`;
                }).join('') +
            `</div>`;
        } else if (ligaName) {
            ligaPillsHtml = `<div style="display:flex; justify-content:center; margin-bottom:14px;"><span style="font-size:0.74rem; padding:4px 12px; border-radius:999px; background:rgba(245,197,66,0.14); color:var(--secondary-color); font-weight:800; border:1px solid rgba(245,197,66,0.34);">Liga ${window.vcvEsc(ligaName)}</span></div>`;
        }

        const totalJornadasCount = statsResult.numJornadas || 0;
        const heroStatHtml = `
            <div style="background: linear-gradient(135deg, rgba(58, 18, 82, 0.90) 0%, rgba(20, 6, 30, 0.96) 100%); border: 1px solid rgba(245, 197, 66, 0.28); border-radius: 18px; padding: 14px 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 10px; box-shadow: 0 10px 24px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.10);">
                <div style="text-align: left; min-width: 0;">
                    <div style="font-size: 0.68rem; color: var(--text-muted); text-transform: uppercase; font-weight: 800; letter-spacing: 0.6px;">Media por jornada</div>
                    <div style="font-family: 'Space Grotesk', sans-serif; font-variant-numeric: tabular-nums; font-size: 2rem; font-weight: 900; color: var(--secondary-color); line-height: 1.08; margin-top: 2px;">${mediaPuntos}<span style="font-size: 0.8rem; font-weight: 700; opacity: 0.72; margin-left: 4px;">pts</span></div>
                </div>
                <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; width: 64px; height: 64px; border-radius: 16px; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12); flex-shrink: 0;">
                    <span style="font-size: 0.58rem; color: var(--text-muted); text-transform: uppercase; font-weight: 800; letter-spacing: 0.3px;">Pos.</span>
                    <span style="font-family: 'Space Grotesk', sans-serif; font-variant-numeric: tabular-nums; font-size: 1.25rem; font-weight: 900; color: #fcfaff; line-height: 1.1;">${mediaPos}</span>
                </div>
            </div>`;

        let statsGridHtml = "";
        if (isOwn) {
            statsGridHtml = heroStatHtml + `
            <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-bottom: 16px;">
                <div style="background: rgba(16, 185, 129, 0.08); border: 1px solid rgba(16, 185, 129, 0.24); border-radius: 15px; padding: 11px 12px; text-align: left;">
                    <div style="font-size: 0.66rem; color: #6ee7b7; text-transform: uppercase; font-weight: 800; letter-spacing: 0.4px; margin-bottom: 2px;">🏆 Récord Jornada</div>
                    <div style="font-family: 'Space Grotesk', sans-serif; font-variant-numeric: tabular-nums; font-size: 1.35rem; font-weight: 900; color: #10b981; line-height: 1.1;">${recordJornada}</div>
                </div>
                <div style="background: rgba(56, 189, 248, 0.08); border: 1px solid rgba(56, 189, 248, 0.24); border-radius: 15px; padding: 11px 12px; text-align: left;">
                    <div style="font-size: 0.66rem; color: #7dd3fc; text-transform: uppercase; font-weight: 800; letter-spacing: 0.4px; margin-bottom: 2px;">⚡ Récord Partido</div>
                    <div style="font-family: 'Space Grotesk', sans-serif; font-variant-numeric: tabular-nums; font-size: 1.35rem; font-weight: 900; color: #38bdf8; line-height: 1.1;">${recordPartido}</div>
                </div>
            </div>`;
        } else {
            statsGridHtml = heroStatHtml + `
            <div style="margin-bottom: 16px;">
                <div style="background: rgba(16, 185, 129, 0.08); border: 1px solid rgba(16, 185, 129, 0.24); border-radius: 15px; padding: 11px 14px; display: flex; align-items: center; justify-content: space-between;">
                    <span style="font-size: 0.72rem; color: #6ee7b7; text-transform: uppercase; font-weight: 800; letter-spacing: 0.4px;">🏆 Mejor Jornada</span>
                    <span style="font-family: 'Space Grotesk', sans-serif; font-variant-numeric: tabular-nums; font-size: 1.35rem; font-weight: 900; color: #10b981; line-height: 1;">${recordJornada}</span>
                </div>
            </div>`;
        }

        let desgloseTitle = isOwn ? `Desglose de Puntos` : `Desglose por Jornada`;
        let scrollIndicatorHtml = (!isOwn && totalJornadasCount > 3) ? `
            <div style="display:flex; align-items:center; justify-content:center; gap:5px; font-size:0.70rem; color:var(--text-muted); margin-top:8px; font-weight:600;">
                <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="color:var(--secondary-color);"><path d="m6 9 6 6 6-6"/></svg>
                <span>Desliza para ver más jornadas (${totalJornadasCount})</span>
            </div>` : '';

        let htmlStats = `
            ${ligaPillsHtml}
            ${statsGridHtml}
            <div style="text-align: left; margin-bottom: 18px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 18px; padding: 12px 12px 10px;">
                <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom: 8px; padding: 0 2px;">
                    <h4 style="margin: 0; font-size: 0.74rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.6px; font-weight: 800;">${desgloseTitle}</h4>
                    ${totalJornadasCount > 0 ? `<span style="font-size: 0.66rem; font-weight: 800; color: var(--secondary-color); background: rgba(245,197,66,0.12); border: 1px solid rgba(245,197,66,0.28); padding: 2px 8px; border-radius: 999px;">${totalJornadasCount} ${totalJornadasCount === 1 ? 'jornada' : 'jornadas'}</span>` : ''}
                </div>
                <div class="player-jornadas-scrollable" style="max-height: ${isOwn ? '220px' : '152px'}; overflow-y: auto; padding-right: 4px; box-sizing: border-box; scrollbar-width: thin; scrollbar-color: var(--secondary-color) rgba(255,255,255,0.05); -webkit-overflow-scrolling: touch;">
                    ${desgloseHtml}
                </div>
                ${scrollIndicatorHtml}
            </div>
        `;

        
        // --- INSIGNIAS ---
        let displayBadges = uBadges.filter(b => b.type !== 'avatar');
        let podioBadges = (typeof window.getPodioBadgesForUser === 'function')
            ? window.getPodioBadgesForUser(jugador, ligaName)
            : [];
        let allBadges = [...podioBadges, ...displayBadges];
        let badgesHtml = "";
        if(allBadges.length === 0) {
            badgesHtml = `<div style="font-size: 0.85rem; color: var(--text-muted); text-align: center; padding: 10px;">Sin insignias adicionales</div>`;
        } else {
            allBadges.forEach(b => {
                badgesHtml += renderBadgeItemHtml(b, "24px");
            });
        }
        badgesList.innerHTML = badgesHtml;
        
        // Insert stats before badges
        let existingStats = document.getElementById('playerInfoStats');
        if(existingStats) existingStats.remove();
        
        if (htmlStats !== "") {
            let statsDiv = document.createElement('div');
            statsDiv.id = 'playerInfoStats';
            statsDiv.innerHTML = htmlStats;
            roleEl.parentNode.insertBefore(statsDiv, roleEl.nextSibling);
        }
        
        modal.style.display = 'flex';
    };
window.currentRankingMode = window.currentRankingMode || 'general';

window.cambiarModoRanking = function(mode) {
    const allowed = ['general', 'vuelta1', 'vuelta2', 'ultimas4'];
    window.currentRankingMode = allowed.includes(mode) ? mode : 'general';
    if (typeof window.renderRankingV2 === 'function') {
        window.renderRankingV2();
    }
};

// Cálculo unificado de clasificación según modalidad (General, 1ª Vuelta, 2ª Vuelta, Últimas 4 Jornadas)
window.getComputedRankingForLiga = function(data, ligaName, mode = 'general') {
    const rawBaseList = (data && data.clasificaciones && data.clasificaciones[ligaName])
        ? data.clasificaciones[ligaName]
        : [];
    const seenPlayersMap = new Map();
    rawBaseList.forEach(item => {
        if (!item || !item.jugador) return;
        const key = String(item.jugador).trim().toLowerCase();
        const prev = seenPlayersMap.get(key);
        if (!prev || (item.puntos || 0) > (prev.puntos || 0)) {
            seenPlayersMap.set(key, { ...item });
        }
    });
    const baseList = Array.from(seenPlayersMap.values());
    const isLigaFrozen = Boolean(data && data.is_frozen && (!data.ligas_congeladas || data.ligas_congeladas.some(l => String(l).trim().toLowerCase() === String(ligaName).trim().toLowerCase())));

    if (!isLigaFrozen && baseList.length > 0) {
        baseList.forEach(r => {
            if (r.puntos_pendientes && r.puntos_pendientes > 0) {
                r.puntos = (r.puntos || 0) + r.puntos_pendientes;
                r.puntos_pendientes = 0;
            }
        });
    }

    const activeJornadasSet = new Set();
    let hasPerVueltaBuckets = false;
    const v1JornadasSet = new Set();
    const v2JornadasSet = new Set();
    if (data && data.stats_ligas) {
        baseList.forEach(r => {
            const st = data.stats_ligas[r.jugador]?.[ligaName];
            if (!st) return;
            const jMap = st.porJornada;
            if (jMap) {
                for (const jKey in jMap) {
                    const jNum = parseInt(jKey, 10);
                    if (!isNaN(jNum) && jMap[jKey] > 0) activeJornadasSet.add(jNum);
                }
            }
            if (st.vuelta1 || st.vuelta2) {
                hasPerVueltaBuckets = true;
                for (const jKey in (st.vuelta1 || {})) {
                    const jNum = parseInt(jKey, 10);
                    if (!isNaN(jNum) && st.vuelta1[jKey] > 0) v1JornadasSet.add(jNum);
                }
                for (const jKey in (st.vuelta2 || {})) {
                    const jNum = parseInt(jKey, 10);
                    if (!isNaN(jNum) && st.vuelta2[jKey] > 0) v2JornadasSet.add(jNum);
                }
            }
        });
    }
    const activeJornadas = Array.from(activeJornadasSet).sort((a, b) => a - b);
    const maxJornada = activeJornadas.length > 0 ? activeJornadas[activeJornadas.length - 1] : 1;
    const VUELTA1_MAX_J = 11; // Fallback legacy si aún no hay buckets por partido (J12 arranca el 19/12/2026)

    const sumForJornadas = (jugador, jArr, bucketKey = 'porJornada') => {
        const st = data?.stats_ligas?.[jugador]?.[ligaName];
        const jMap = st && (st[bucketKey] || (bucketKey === 'porJornada' ? st.porJornada : null));
        if (!jMap || !jArr || jArr.length === 0) return 0;
        let total = 0;
        for (let idx = 0; idx < jArr.length; idx++) {
            total += (jMap[jArr[idx]] || 0);
        }
        return total;
    };

    let targetJornadas = activeJornadas;
    let prevJornadas = activeJornadas.slice(0, -1);
    let scoreBucket = 'porJornada';
    if (mode === 'vuelta1') {
        if (hasPerVueltaBuckets) {
            targetJornadas = Array.from(v1JornadasSet).sort((a, b) => a - b);
            scoreBucket = 'vuelta1';
        } else {
            targetJornadas = activeJornadas.filter(j => j <= VUELTA1_MAX_J);
        }
        prevJornadas = targetJornadas.slice(0, -1);
    } else if (mode === 'vuelta2') {
        if (hasPerVueltaBuckets) {
            targetJornadas = Array.from(v2JornadasSet).sort((a, b) => a - b);
            scoreBucket = 'vuelta2';
        } else {
            targetJornadas = activeJornadas.filter(j => j > VUELTA1_MAX_J);
        }
        prevJornadas = targetJornadas.slice(0, -1);
    } else if (mode === 'ultimas4') {
        targetJornadas = activeJornadas.slice(-4);
        prevJornadas = activeJornadas.length > 4
            ? activeJornadas.slice(-5, -1)
            : activeJornadas.slice(0, -1);
    }

    const ranking = baseList.map(r => {
        const basePts = r.puntos || 0;
        const pts = (mode === 'general') ? basePts : sumForJornadas(r.jugador, targetJornadas, scoreBucket);
        return {
            ...r,
            puntos: pts,
            _basePuntos: basePts,
            puntos_pendientes: (mode === 'general') ? (r.puntos_pendientes || 0) : 0
        };
    });
    ranking.sort((a, b) => (b.puntos - a.puntos) || (b._basePuntos - a._basePuntos));
    ranking.forEach(r => {
        r.realRank = ranking.findIndex(x => x.puntos === r.puntos) + 1;
    });

    let previousRanking = [];
    if (prevJornadas.length > 0 && data && data.stats_ligas) {
        previousRanking = ranking.map(r => ({
            jugador: r.jugador,
            pts: sumForJornadas(r.jugador, prevJornadas, scoreBucket)
        }));
        previousRanking.sort((a, b) => b.pts - a.pts);
        previousRanking.forEach(r => {
            r.realRank = previousRanking.findIndex(x => x.pts === r.pts) + 1;
        });
    }

    return {
        ranking,
        previousRanking,
        targetJornadas,
        activeJornadas,
        maxJornada,
        maxJornadaJugada: activeJornadas.length > 0 ? maxJornada : 0,
        isLigaFrozen,
        mode
    };
};

window.renderRankingV2 = function() {
        let savedScroll = 0;
        let oldSlider = document.getElementById('league-slider-container');
        if (oldSlider) {
            savedScroll = oldSlider.scrollLeft;
        }
        
        const data = window.appData;
        let loggedUser = (data && data.usuario) ? data.usuario : (typeof currentUser !== 'undefined' ? currentUser : '');
        
        let container = document.getElementById('tablasClasificacionContainer');
        let enConstruccion = document.getElementById('rankingEnConstruccion');
        
        if (enConstruccion) enConstruccion.style.display = 'none';
        if (container) container.style.display = 'block';
        
        if(!container) return;
        if(!data || !data.ligas || data.ligas.length === 0) {
            container.innerHTML = `<div class="alert-box alert-warning" style="display:block;">No estás asignado a ninguna liga privada todavía.</div>`;
            return;
        }

        let ligaName = window.currentLiga || data.ligas[0];
        let mode = window.currentRankingMode || 'general';
        const computed = window.getComputedRankingForLiga(data, ligaName, mode);
        let ranking = computed.ranking;
        let previousRanking = computed.previousRanking;
        let targetJornadas = computed.targetJornadas;
        let maxJornada = computed.maxJornada;
        let maxJornadaJugada = computed.maxJornadaJugada;
        let isLigaFrozen = computed.isLigaFrozen;
        let totalJugadores = ranking.length;
        
        const getTrendHtml = (jugador, currentArrayIdx) => {
            if (isLigaFrozen) {
                return `<span style="color:#3498db; font-size:0.95rem; font-weight:800; display:flex; align-items:center;">❄️</span>`;
            }
            let hasAnyPrevPts = previousRanking.some(x => x.pts > 0);
            if (targetJornadas.length <= 1 || previousRanking.length === 0 || !hasAnyPrevPts) {
                return `<span style="color:var(--text-muted); font-size:0.8rem; display:flex; align-items:center;"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/></svg></span>`;
            }
            let prevUser = previousRanking.find(x => x.jugador === jugador);
            let currUser = ranking.find(x => x.jugador === jugador) || ranking[currentArrayIdx];
            if (!prevUser || !currUser) {
                return `<span style="color:var(--text-muted); font-size:0.8rem; display:flex; align-items:center;"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/></svg></span>`;
            }
            let diff = prevUser.realRank - currUser.realRank; 
            if (diff > 0) {
                return `<span style="color:var(--success); font-size:0.8rem; font-weight:800; display:flex; align-items:center; gap:2px;"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6"/></svg>${diff}</span>`;
            } else if (diff < 0) {
                return `<span style="color:#ff4757; font-size:0.8rem; font-weight:800; display:flex; align-items:center; gap:2px;"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>${Math.abs(diff)}</span>`;
            } else {
                return `<span style="color:var(--text-muted); font-size:0.8rem; font-weight:800; display:flex; align-items:center;"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/></svg></span>`;
            }
        };

        const buildBadgesInline = (jugador) => {
            let uBadges = data.insignias[jugador] || [];
            let displayBadges = uBadges.filter(b => b.type !== 'avatar');
            let podioBadges = (typeof window.getPodioBadgesForUser === 'function')
                ? window.getPodioBadgesForUser(jugador, ligaName)
                : [];
            let allBadges = [...podioBadges, ...displayBadges];
            if(allBadges.length === 0) return "";
            let html = "";
            allBadges.forEach(b => {
                let tooltipText = (b.items && b.items.length > 0)
                    ? `${b.title || b.text}: ${b.items.join(' • ')}`
                    : (b.title || b.text || '');
                let safeText = tooltipText.replace(/'/g, "\\'").replace(/"/g, '&quot;');
                let iconHtml = renderBadgeIcon(b, "badge-icon", "width:15px; height:15px; display:inline-block; vertical-align:middle; flex-shrink:0;");
                if (iconHtml) {
                    html += `<span class="ranking-badge-item" title="${safeText}" onclick="event.stopPropagation(); if(typeof showMobileTooltip==='function') showMobileTooltip(event, '${safeText}');" onmouseenter="if(typeof showMobileTooltip==='function') showMobileTooltip(event, '${safeText}');" onmouseleave="if(typeof hideMobileTooltip==='function') hideMobileTooltip();" style="display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; cursor:pointer;">${iconHtml}</span>`;
                }
            });
            return `<div class="ranking-badges-wrap horizontal-drag-scroll" onclick="event.stopPropagation();" style="display:inline-flex; align-items:center; gap:3px; flex:1 1 auto; min-width:0; overflow-x:auto; overflow-y:hidden; scrollbar-width:none; -webkit-overflow-scrolling:touch; cursor:grab; padding:1px 0;">${html}</div>`;
        };

                // ---------- CAJA 1: Título, Botones y Podio ----------
        let html = '';
        if (isLigaFrozen) {
            html += `<style>
            
            .ranking-frozen-bg {
                position: relative;
                border: 1px solid rgba(52, 152, 219, 0.5) !important;
                box-shadow: 0 4px 25px rgba(52, 152, 219, 0.2) !important;
            }
            .ranking-frozen-bg::after {
                content: '';
                position: absolute;
                top: 0; left: 0; width: 100%; height: 100%;
                background: linear-gradient(180deg, rgba(255,255,255,0.02) 0%, rgba(52,152,219,0.08) 100%);
                pointer-events: none;
                z-index: 10;
                border-radius: inherit;
            }
            @keyframes snowFall {
                0% { transform: translateY(-20px) rotate(0deg); opacity: 0; }
                15% { opacity: 0.7; }
                85% { opacity: 0.7; }
                100% { transform: translateY(2000px) rotate(360deg); opacity: 0; }
            }
            .snow-flake {
                position: absolute;
                color: rgba(200, 230, 255, 0.4);
                pointer-events: none;
                z-index: 1;
                animation: snowFall linear infinite;
            }
            .ranking-frozen-bg .user-row {
                background: rgba(10, 20, 35, 0.4) !important;
                border-bottom: 1px solid rgba(52, 152, 219, 0.15) !important;
            }
            </style>`;
            
            let snowHtml = '';
            for(let i=0; i<25; i++) {
                let left = Math.random() * 95;
                let dur = 5 + Math.random() * 7;
                let del = Math.random() * 5;
                let size = 8 + Math.random() * 12;
                snowHtml += `<div class="snow-flake" style="left: ${left}%; font-size: ${size}px; animation-duration: ${dur}s; animation-delay: -${del}s;">❄</div>`;
            }

            html += `<div class="vcv-card-v2 ranking-frozen-bg" style="margin-bottom: 20px; margin-top: 0px; padding-bottom: 16px; overflow:hidden;">
                        ${snowHtml}
                        <div style="padding: 16px 16px 0 16px; position:relative; z-index:2;">`;
        } else {
            html += `<div class="vcv-card-v2" style="margin-bottom: 20px; margin-top: 0px; padding-bottom: 16px;">`;
            html += `<div style="padding: 16px 16px 0 16px;">`;
        }
        
        const badgeLabel = mode === 'vuelta1'
            ? '1ª Vuelta'
            : (mode === 'vuelta2' ? '2ª Vuelta' : (mode === 'ultimas4' ? 'Últimas 4 S.' : window.formatSemanaFindeLabel(maxJornada)));

        // Cabecera y Jornada
        html += `<div class="card-title-row" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                    <h2 style="font-size: 1.15rem; font-weight: 800; margin:0; color:var(--text-main); display:flex; align-items:center; gap:6px;">Clasificación de Ligas <svg onclick="document.getElementById('ayudaRankingModal').style.display='flex'" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:var(--text-muted); cursor:pointer;"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg></h2>
                    <div style="display:flex; align-items:center; gap:8px;">
                        <button onclick="window.abrirModalCompartirJornada('${ligaName}')" title="Compartir mi posición en esta liga" style="background:transparent; border:none; color:#c794ce; width:24px; height:24px; display:inline-flex; align-items:center; justify-content:center; cursor:pointer; padding:0; opacity:0.85; transition:all 0.2s ease;" onmouseover="this.style.opacity='1'; this.style.transform='scale(1.15)';" onmouseout="this.style.opacity='0.85'; this.style.transform='none';">
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/></svg>
                        </button>
                        <span style="font-size: 0.72rem; font-weight: 700; padding: 3px 8px; border-radius: 8px; display: inline-flex; align-items: center; gap: 4px; text-transform: uppercase; letter-spacing: 0.4px; background: rgba(106, 44, 112, 0.4); color: #e2a6ea; border: 1px solid rgba(144, 60, 152, 0.6);">${badgeLabel}</span>
                    </div>
                 </div>`;

        if (isLigaFrozen) {
            let unfreezeDate = new Date(data.unfreeze_time);
            const hasValidUnfreeze = !isNaN(unfreezeDate.getTime());
            const unfreezeDiaHora = hasValidUnfreeze
                ? `${unfreezeDate.toLocaleDateString('es-ES', { weekday: 'long' })} a las ${String(unfreezeDate.getHours()).padStart(2, '0')}:${String(unfreezeDate.getMinutes()).padStart(2, '0')}`
                : 'el lunes a las 10:00';
            
            // Format time remaining
            let now = new Date();
            let diffMs = unfreezeDate - now;
            let msg = '';
            if (diffMs > 0) {
                let diffHrs = Math.floor(diffMs / (1000 * 60 * 60));
                let diffMins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
                msg = `Faltan ${diffHrs}h ${diffMins}m`;
            } else {
                msg = 'Actualizando pronto...';
            }

            html += `<div style="background: rgba(52, 152, 219, 0.1); border: 1px solid rgba(52, 152, 219, 0.3); border-radius: 8px; padding: 10px; margin-bottom: 15px; display: flex; align-items: flex-start; gap: 8px;">
                <div style="flex: 1;">
                    <strong style="color: #3498db; font-size: 0.85rem; display: block; margin-bottom: 2px;">Ranking Congelado ❄️</strong>
                    <p style="color: var(--text-muted); font-size: 0.75rem; margin: 0 0 8px 0; line-height: 1.3;">Los resultados de este fin de semana están ocultos temporalmente en el ranking. ¡Se sumarán todos de golpe el ${unfreezeDiaHora}!</p>
                    <div style="display: inline-block; background: #3498db; color: #fff; font-size: 0.75rem; font-weight: 900; padding: 4px 10px; border-radius: 6px; white-space: nowrap; text-shadow: 0 1px 2px rgba(0,0,0,0.2);">${msg}</div>
                </div>
            </div>`;
        }


        // Botones de Liga SIN EMOJI
        html += `<div id="league-slider-container" style="display: flex; gap: 8px; overflow-x: auto; margin-bottom: 10px; padding-bottom: 4px; scrollbar-width: none;">`;
        data.ligas.forEach(l => {
            let activeClass = l === ligaName ? 'active' : '';
            html += `<button class="cat-filter-btn ${activeClass}" onclick="cambiarLiga('${window.vcvEscAttr(l)}')">Liga ${window.vcvEsc(l)}</button>`;
        });
        html += `</div>`;

        // Selector de modalidad de ranking (General / 1ª Vuelta / 2ª Vuelta / Últimas 4 Jornadas)
        const modeTabs = [
            { id: 'general', label: 'General' },
            { id: 'vuelta1', label: '1ª Vuelta' },
            { id: 'vuelta2', label: '2ª Vuelta' },
            { id: 'ultimas4', label: 'Últimas 4' }
        ];
        html += `<div class="ranking-mode-bar" role="tablist" aria-label="Tipo de clasificación">`;
        modeTabs.forEach(tab => {
            const cls = mode === tab.id ? 'ranking-mode-btn active' : 'ranking-mode-btn';
            html += `<button type="button" role="tab" aria-selected="${mode === tab.id}" class="${cls}" onclick="window.cambiarModoRanking('${tab.id}')">${tab.label}</button>`;
        });
        html += `</div>`;

        let equiposQuePuntuan = [];
        if (data.ligas_equipos) {
            let rowLiga = data.ligas_equipos.find(r => r.Liga === ligaName);
            if (rowLiga) {
                for (let k in rowLiga) {
                    if (k !== 'Liga' && rowLiga[k] && rowLiga[k].toString().toUpperCase() === 'X') {
                        equiposQuePuntuan.push(k);
                    }
                }
            }
        }
        let firstV2DateStr = '';
        if (mode === 'vuelta2' && Array.isArray(data.todos_partidos) && equiposQuePuntuan.length > 0) {
            const teamsSet = new Set(equiposQuePuntuan.map(t => String(t || '').trim().toLowerCase()));
            let earliestV2 = null;
            for (const p of data.todos_partidos) {
                if (!p || p.vuelta !== 2) continue;
                const loc = String(p.equipo_local || '').trim().toLowerCase();
                const riv = String(p.rival || '').trim().toLowerCase();
                if (!teamsSet.has(loc) && !teamsSet.has(riv)) continue;
                if (!earliestV2 || (Number(p.timestamp || 0) > 0 && Number(p.timestamp || 0) < Number(earliestV2.timestamp || Infinity))) {
                    earliestV2 = p;
                }
            }
            if (earliestV2) {
                if (earliestV2.timestamp) {
                    const d = new Date(earliestV2.timestamp);
                    firstV2DateStr = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
                } else if (earliestV2.fecha) {
                    firstV2DateStr = String(earliestV2.fecha).slice(0, 5);
                }
            }
        }
        let modeDesc = '';
        if (mode === 'vuelta1') {
            modeDesc = `<div style="text-align:center; font-size:0.73rem; color:var(--secondary-color); margin-bottom:4px; font-weight:700;">1ª Vuelta · Partidos de ida de cada competición${targetJornadas.length > 0 ? ` (${targetJornadas.length} ${targetJornadas.length === 1 ? 'jornada' : 'jornadas'})` : ''}</div>`;
        } else if (mode === 'vuelta2') {
            const waitMsg = firstV2DateStr
                ? `⏳ La 2ª Vuelta arranca el ${firstV2DateStr} con los primeros partidos de vuelta (cada competición según su calendario). Todos partiréis de 0 puntos.`
                : `⏳ La 2ª Vuelta arranca con los primeros partidos de vuelta de cada competición. Todos partiréis de 0 puntos.`;
            modeDesc = targetJornadas.length > 0
                ? `<div style="text-align:center; font-size:0.73rem; color:var(--secondary-color); margin-bottom:4px; font-weight:700;">2ª Vuelta · Partidos de vuelta · Todos parten de 0 (${targetJornadas.length} ${targetJornadas.length === 1 ? 'jornada' : 'jornadas'})</div>`
                : `<div style="background:rgba(212,175,55,0.1); border:1px dashed rgba(212,175,55,0.4); border-radius:8px; padding:8px 10px; text-align:center; font-size:0.74rem; color:var(--secondary-color); margin:4px 0 8px; font-weight:700;">${waitMsg}</div>`;
        } else if (mode === 'ultimas4') {
            const jTxt = targetJornadas.length > 0 ? targetJornadas.map(j => 'J' + j).join(', ') : 'sin datos todavía';
            modeDesc = `<div style="text-align:center; font-size:0.73rem; color:var(--secondary-color); margin-bottom:4px; font-weight:700;">🔥 Estado de forma · Últimas ${targetJornadas.length || 4} jornadas (${jTxt})</div>`;
        }
        let textoEquipos = equiposQuePuntuan.length > 0 ? "Aquí puntúan: " + equiposQuePuntuan.join(", ") : "Esta clasificación no tiene equipos asignados.";
        html += `${modeDesc}<div style="text-align:center; font-size: 0.75rem; color: var(--text-muted); margin-top: 2px; margin-bottom: 18px; font-style: italic;">${textoEquipos}</div>`;

        // PODIUM
        if (ranking.length > 0) {
            html += `<div class="podium-container">`;
            const renderSlot = (rankIndex, slotClass) => {
                if(rankIndex >= ranking.length) return `<div class="podium-slot ${slotClass}"></div>`;
                let r = ranking[rankIndex];
                let uBadges = window.appData && window.appData.insignias ? (window.appData.insignias[r.jugador] || []) : [];
                let avatarBadge = uBadges.find(b => b.type === 'avatar');
                let customBadge = uBadges.find(b => b.type === 'custom');
                let initials = r.jugador.substring(0,2).toUpperCase();
                
                let isAvatarCustom = false;
                if (avatarBadge && avatarBadge.emoji) {
                    let icon = sanitizeImgUrl(avatarBadge.emoji.trim());
                    if (icon.toLowerCase().endsWith('.png') || icon.toLowerCase().endsWith('.jpg') || icon.toLowerCase().endsWith('.jpeg') || icon.toLowerCase().endsWith('.svg') || icon.toLowerCase().endsWith('.gif') || icon.startsWith('http')) {
                        initials = `<img loading="lazy" src="${icon}" style="width:100%; height:100%; object-fit:cover; border-radius:14px;">`;
                    } else {
                        initials = `<span style="font-size: 2.2rem; line-height:1; display:flex; align-items:center; justify-content:center; width:100%; height:100%;">${icon}</span>`;
                    }
                    isAvatarCustom = true;
                } else if (customBadge) {
                    let icon = sanitizeImgUrl((customBadge.emoji || '✨').trim());
                    if (icon.toLowerCase().endsWith('.png') || icon.toLowerCase().endsWith('.jpg') || icon.toLowerCase().endsWith('.jpeg') || icon.toLowerCase().endsWith('.svg') || icon.toLowerCase().endsWith('.gif') || icon.startsWith('http')) {
                        let src = icon.includes('/') || icon.startsWith('http') ? icon : 'files/images/' + icon;
                        initials = `<img loading="lazy" src="${src}" style="width:100%; height:100%; object-fit:cover; border-radius:14px;">`;
                    } else {
                        initials = `<span style="font-size: 2.2rem; line-height:1;">${icon}</span>`;
                    }
                    isAvatarCustom = true;
                }

                let isFirst = rankIndex === 0;
                let rankNum = r.realRank;
                
                let avatarContent = isFirst ? `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-crown crown-icon" style="width: 22px; height: 22px;"><path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"></path><path d="M5 21h14"></path></svg>${initials}` : initials;
                let textColor = isFirst ? 'var(--secondary-color)' : (rankIndex === 1 ? '#ced6e0' : '#e58e26');
                
                let customStyle = isAvatarCustom ? 'background: transparent; border: none; box-shadow: none;' : '';

                return `
                <div class="podium-slot ${slotClass}">
                    <div class="podium-avatar" style="${customStyle}">${avatarContent}</div>
                    <div class="podium-bar">
                        <div style="display:flex; align-items:center; margin-bottom: 2px;">
                            <span style="font-weight: ${isFirst ? '900' : '800'}; font-size: ${isFirst ? '1rem' : '0.9rem'}; color: ${textColor};">${rankNum}º</span>
                        </div>
                        <span class="player-handle" style="cursor:pointer;" onclick="openPlayerInfo('${r.jugador}', '${ligaName}')" title="@${r.jugador}">@${r.jugador}</span>
                        <div style="display:flex; align-items:center; gap:6px; margin-top:2px;">
                            ${getTrendHtml(r.jugador, rankIndex)}
                            <span class="player-pts" style="margin-top:0;">${r.puntos} pts</span>
                        </div>
                    </div>
                </div>`;
            };
            html += renderSlot(1, 'rank-2');
            html += renderSlot(0, 'rank-1');
            html += renderSlot(2, 'rank-3');
            html += `</div>`;
        }
        html += `</div></div>`; // Cierra CAJA 1

        // ---------- CAJA 2: MI POSICION (Hero Card con pique real) ----------
        const leaderPts = ranking.length > 0 ? Math.max(0, Number(ranking[0].puntos) || 0) : 0;
        let myIndex = ranking.findIndex(r => r.jugador === (data.usuario || loggedUser));
        const myPtsGlobal = myIndex !== -1 ? (Number(ranking[myIndex].puntos) || 0) : null;
        if (myIndex !== -1) {
            let r = ranking[myIndex];
            let pos = r.realRank;
            const myPts = Number(r.puntos) || 0;
            const pctOfLeader = leaderPts > 0 ? Math.max(6, Math.min(100, Math.round((myPts / leaderPts) * 100))) : 100;

            let gapChips = '';
            if (myIndex === 0) {
                gapChips = `<span style="display:inline-flex; align-items:center; gap:4px; background:rgba(245,197,66,0.18); border:1px solid rgba(245,197,66,0.42); color:var(--secondary-color); padding:4px 10px; border-radius:999px; font-size:0.72rem; font-weight:800;">👑 ¡Líder de la liga!</span>`;
            } else {
                const gapLeader = Math.max(0, leaderPts - myPts);
                const aboveUser = ranking[myIndex - 1];
                const gapAbove = aboveUser ? Math.max(0, (Number(aboveUser.puntos) || 0) - myPts) : gapLeader;
                if (aboveUser && aboveUser.jugador !== ranking[0].jugador) {
                    gapChips += `<span style="display:inline-flex; align-items:center; gap:4px; background:rgba(192,132,252,0.16); border:1px solid rgba(192,132,252,0.32); color:#e9d5ff; padding:4px 10px; border-radius:999px; font-size:0.72rem; font-weight:800; font-variant-numeric:tabular-nums;">⬆️ ${gapAbove === 0 ? 'Empatado con' : `A ${gapAbove} pts de`} @${window.vcvEsc ? window.vcvEsc(aboveUser.jugador) : aboveUser.jugador}</span>`;
                }
                gapChips += `<span style="display:inline-flex; align-items:center; gap:4px; background:rgba(245,197,66,0.14); border:1px solid rgba(245,197,66,0.30); color:var(--secondary-color); padding:4px 10px; border-radius:999px; font-size:0.72rem; font-weight:800; font-variant-numeric:tabular-nums;">🏆 ${gapLeader === 0 ? 'Empatado con el líder' : `A ${gapLeader} pts del líder`}</span>`;
            }

            let pendingHtml = '';
            if (isLigaFrozen && r.puntos_pendientes > 0) {
                pendingHtml = `<span style="color: #e67e22; font-size: 0.9rem; margin-left: 6px; text-shadow:none;">+${r.puntos_pendientes} 🔥</span>`;
            }

            let c2_class = isLigaFrozen ? "vcv-card-v2 ranking-frozen-bg" : "vcv-card-v2";
            let c2_bg = isLigaFrozen ? "" : "background: linear-gradient(135deg, rgba(64, 20, 88, 0.88) 0%, rgba(24, 8, 36, 0.96) 100%);";
            let c2_snow = '';
            if (isLigaFrozen) {
                for(let i=0; i<10; i++) {
                    let left = Math.random() * 95;
                    let dur = 3 + Math.random() * 7;
                    let del = Math.random() * 5;
                    let size = 8 + Math.random() * 12;
                    c2_snow += `<div class="snow-flake" style="left: ${left}%; font-size: ${size}px; animation-duration: ${dur}s; animation-delay: -${del}s;">❄</div>`;
                }
            }

            html += `
            <div class="${c2_class}" style="${c2_bg} border: 1px solid rgba(245,197,66,0.38); border-radius: 20px; margin-bottom: 18px; padding: 16px 16px 14px; position:relative; overflow:hidden; box-shadow: 0 12px 28px rgba(0,0,0,0.40), inset 0 1px 0 rgba(255,255,255,0.12);">
                ${c2_snow}
                <div style="display: flex; justify-content: space-between; align-items: center; position:relative; z-index:2; gap: 10px;">
                    <div style="display: flex; align-items: center; gap: 12px; min-width: 0; flex: 1 1 auto;">
                        <div style="width: 44px; height: 44px; min-width:44px; border-radius: 14px; background: ${isLigaFrozen ? '#3498db' : 'linear-gradient(135deg, #f5c542, #d4a017)'}; color: #140818; display: flex; flex-direction:column; align-items: center; justify-content: center; flex-shrink: 0; box-shadow: 0 6px 16px rgba(245,197,66,0.28);">
                            <span style="font-weight: 900; font-size: 1.15rem; font-family:'Space Grotesk', sans-serif; line-height:1;">${pos}º</span>
                        </div>
                        <div style="min-width:0;">
                            <div style="display:flex; align-items:center; gap:6px; min-width:0; flex-wrap:wrap;">
                                <div style="font-weight: 800; font-size: 0.98rem; word-break:break-word; line-height:1.15;">@${r.jugador}</div>
                                <span class="role-badge" style="background: var(--secondary-color); color: #140818; border:none; flex-shrink:0; font-size:0.65rem; padding:2px 6px;">TÚ</span>
                            </div>
                            <div style="margin-top:3px; display:flex; align-items:center; gap:6px; font-size:0.72rem; color:var(--text-muted); font-weight:600;">
                                <span>Tu posición</span>
                                ${getTrendHtml(r.jugador, myIndex)}
                            </div>
                        </div>
                    </div>
                    <div style="text-align: right; flex-shrink:0;">
                        <div style="font-family: 'Space Grotesk', sans-serif; font-variant-numeric: tabular-nums; font-size: 1.55rem; font-weight: 900; color: var(--secondary-color); line-height:1; white-space:nowrap;">${r.puntos}<span style="font-size:0.78rem; font-weight:700; opacity:0.8; margin-left:3px;">pts</span>${pendingHtml}</div>
                    </div>
                </div>
                <div style="position:relative; z-index:2; margin-top: 12px; height: 6px; border-radius: 999px; background: rgba(255,255,255,0.09); overflow: hidden;">
                    <div style="height: 100%; width: ${pctOfLeader}%; border-radius: 999px; background: linear-gradient(90deg, #9333ea, #f5c542); transition: width 0.6s cubic-bezier(0.22, 1, 0.36, 1);"></div>
                </div>
                <div style="position:relative; z-index:2; margin-top: 10px; display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                    ${gapChips}
                </div>
            </div>`;
        }

        // ---------- CAJA 3: TABLA COMPLETA ----------
        if (ranking.length > 3) {
            let c3_class = isLigaFrozen ? "vcv-card-v2 ranking-table-card ranking-frozen-bg" : "vcv-card-v2 ranking-table-card";
            let c3_snow = '';
            if (isLigaFrozen) {
                for(let i=0; i<30; i++) {
                    let left = Math.random() * 95;
                    let dur = 8 + Math.random() * 10;
                    let del = Math.random() * 5;
                    let size = 8 + Math.random() * 12;
                    c3_snow += `<div class="snow-flake" style="left: ${left}%; font-size: ${size}px; animation-duration: ${dur}s; animation-delay: -${del}s;">❄</div>`;
                }
            }

            html += `
            <div class="${c3_class}" style="margin-bottom: 20px; padding: 0; position:relative; overflow:hidden;">
                ${c3_snow}
                <div style="padding: 12px 14px; border-bottom: 1px solid var(--border-color); font-weight: 700; font-size: 0.76rem; color: var(--text-muted); display: flex; justify-content: space-between; position:relative; z-index:2; background: inherit; letter-spacing: 0.4px;">
                <span>TABLA COMPLETA (${totalJugadores} JUGADORES)</span>
                <span>PUNTOS</span>
                </div>
                <div id="ranking-list-body" style="position:relative; z-index:2;">`;
            
            for(let i=3; i<ranking.length; i++) {
                let r = ranking[i];
                let isMe = r.jugador === (data.usuario || loggedUser);
                let meClass = isMe ? 'is-current-user' : '';
                let badges = buildBadgesInline(r.jugador);
                const rowPts = Number(r.puntos) || 0;
                const rowBarW = leaderPts > 0 ? Math.max(3, Math.min(100, Math.round((rowPts / leaderPts) * 100))) : 0;
                const bdayInfo = (data.cumples_hoy && data.cumples_hoy[r.jugador]) ? data.cumples_hoy[r.jugador] : null;
                const isBdayToday = Boolean(bdayInfo);
                const bdayAge = (bdayInfo && typeof bdayInfo === 'object' && Number.isFinite(Number(bdayInfo.edad)) && Number(bdayInfo.edad) > 0) ? Number(bdayInfo.edad) : null;
                const bdayBadgeHtml = isBdayToday
                    ? (bdayAge !== null
                        ? ` <span title="¡Hoy cumple ${bdayAge} años!" style="display:inline-flex; align-items:center; gap:2px; font-size:0.68rem; font-weight:800; padding:1px 6px; border-radius:999px; background:rgba(245,197,66,0.16); border:1px solid rgba(245,197,66,0.38); color:var(--secondary-color); vertical-align:middle;">🎂 ${bdayAge}</span>`
                        : ` <span title="¡Hoy es su cumpleaños!">🎂</span>`)
                    : '';

                html += `
                <div class="ranking-list-item ${meClass}" style="cursor:pointer; position:relative; overflow:hidden; padding-bottom:13px;" onclick="openPlayerInfo('${window.vcvEscAttr ? window.vcvEscAttr(r.jugador) : r.jugador}', '${window.vcvEscAttr ? window.vcvEscAttr(ligaName) : ligaName}')">
                    <div class="rank-left">
                        <div style="display:flex; flex-direction:column; align-items:center; min-width:22px; flex-shrink:0;">
                            <span class="rank-num" style="margin:0; font-family:'Space Grotesk', sans-serif; font-variant-numeric:tabular-nums;">${r.realRank}</span>
                        </div>
                        <div class="rank-user-info" style="margin-left:8px; min-width:0; flex:1 1 auto;">
                            <div class="name" style="display:flex; align-items:center; gap:6px; min-width:0; width:100%;">
                                <span class="rank-player-name" style="word-break:break-word; overflow-wrap:break-word; line-height:1.2; font-weight:700; color:var(--text-main); font-size:0.88rem;">@${r.jugador}${bdayBadgeHtml}</span>
                                ${badges}
                            </div>
                        </div>
                    </div>
                    <div style="display:flex; align-items:center; gap:8px; flex-shrink:0; margin-left:6px;">
                        ${getTrendHtml(r.jugador, i)}
                        <span class="rank-pts" style="font-family:'Space Grotesk', sans-serif; font-variant-numeric:tabular-nums;">${r.puntos}</span>
                    </div>
                    <div style="position:absolute; left:14px; right:14px; bottom:4px; height:3px; border-radius:999px; background:rgba(255,255,255,0.05); overflow:hidden;">
                        <div style="height:100%; width:${rowBarW}%; border-radius:999px; background:linear-gradient(90deg, rgba(147,51,234,0.65), rgba(245,197,66,0.75));"></div>
                    </div>
                </div>`;
            }
            html += `</div></div>`; // Cierra CAJA 3
        }

        if (data && (data.es_provisional || data.verificado === 'PENDIENTE')) {
            const provNotice = `
                <div style="background:rgba(245, 197, 66, 0.08); border:1px solid rgba(245, 197, 66, 0.25); border-left:3px solid var(--secondary-color); border-radius:14px; padding:11px 14px; margin-bottom:12px; font-size:0.78rem; color:var(--text-main); display:flex; align-items:center; gap:8px;">
                    <span style="font-size:1.1rem; flex-shrink:0;">⏳</span>
                    <span><b>Cuenta en validación:</b> Solo tú puedes ver tus puntos en esta clasificación por el momento. Serás visible para el resto de participantes en cuanto el administrador valide tu cuenta.</span>
                </div>
            `;
            html = provNotice + html;
        }

        container.innerHTML = html;
        let newSlider = document.getElementById('league-slider-container');
        if (newSlider) {
            newSlider.scrollLeft = savedScroll;
        }
        if (typeof window.renderLucideIcons === 'function') {
            setTimeout(() => window.renderLucideIcons('tablasClasificacionContainer'), 10);
        } else if (window.lucide) {
            setTimeout(() => window.lucide.createIcons(), 10);
        }
        if (typeof window.updateAllBadgeScrollFades === 'function') setTimeout(window.updateAllBadgeScrollFades, 20);
        if (typeof window.observeBadgeScrollContainers === 'function') setTimeout(window.observeBadgeScrollContainers, 20);
    };

