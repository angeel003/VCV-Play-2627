// ============================================================================
// VCV PLAY WRAPPED 2026 · VISOR DE HISTORIAS + GENERADOR CANVAS 1080x1920
// ============================================================================

window.WRAPPED_2026_RELEASE_TS = Date.parse('2026-12-03T10:00:00+01:00');
window.WRAPPED_2026_FREEZE_TS = Date.parse('2026-12-02T23:59:59+01:00');
window.WRAPPED_2026_BANNER_EXPIRY_TS = window.WRAPPED_2026_RELEASE_TS + (14 * 24 * 60 * 60 * 1000);
window.WRAPPED_2026_CLIENT_SNAP_VERSION = 11;

function wrCleanMvpName(raw, dorsal) {
    let s = String(raw || '').trim();
    // Evitar duplicación tipo "#7 #7 Álvaro" limpiando prefijos de dorsal repetidos
    for (let k = 0; k < 2; k++) {
        if (dorsal !== null && dorsal !== undefined && String(dorsal) !== '') {
            const reExact = new RegExp(`^#?\\s*0*${Number(dorsal)}\\b\\s*[-·–:.]?\\s*`, 'i');
            s = s.replace(reExact, '').trim();
        }
        s = s.replace(/^#\s*\d{1,3}\s*[-·–:.]?\s*/i, '').trim();
    }
    return s || String(raw || '').trim();
}

window.isWrapped2026Released = function(nowMs = Date.now()) {
    return Number(nowMs) >= window.WRAPPED_2026_RELEASE_TS;
};

window.isWrapped2026BannerActive = function(nowMs = Date.now()) {
    const t = Number(nowMs);
    return t >= window.WRAPPED_2026_RELEASE_TS && t < window.WRAPPED_2026_BANNER_EXPIRY_TS;
};

window._wrappedReleaseTimer = null;
window.syncWrapped2026Visibility = function(isGuest = false, nowMs = Date.now()) {
    const bannerPartidos = document.getElementById('wrapped2026Banner');
    const perfilBlock = document.getElementById('wrapped2026PerfilBlock');
    if (window._wrappedReleaseTimer) {
        clearTimeout(window._wrappedReleaseTimer);
        window._wrappedReleaseTimer = null;
    }
    if (isGuest) {
        if (bannerPartidos) bannerPartidos.style.display = 'none';
        if (perfilBlock) perfilBlock.style.display = 'none';
        return;
    }
    if (!window.isWrapped2026Released(nowMs)) {
        if (bannerPartidos) bannerPartidos.style.display = 'none';
        if (perfilBlock) perfilBlock.style.display = 'none';
        const waitMs = window.WRAPPED_2026_RELEASE_TS - Number(nowMs);
        if (Math.abs(Date.now() - Number(nowMs)) < 5000 && waitMs > 0 && waitMs <= 24 * 60 * 60 * 1000) {
            window._wrappedReleaseTimer = setTimeout(() => {
                window.syncWrapped2026Visibility(false);
                if (typeof window.refrescarNotificacionesDesdeServidor === 'function') {
                    window.refrescarNotificacionesDesdeServidor();
                }
            }, waitMs + 1500);
        }
        return;
    }
    if (bannerPartidos) {
        bannerPartidos.style.display = window.isWrapped2026BannerActive(nowMs) ? 'block' : 'none';
    }
    if (perfilBlock) {
        perfilBlock.style.display = 'block';
    }
};

window._wrappedState = {
    data: null,
    slides: [],
    index: 0,
    canvases: {},
    images: {}
};

// Constructor fallback en cliente por si la API remota aún no está disponible (congelado al corte)
function buildClientWrappedFallback(app) {
    if (!app) return null;
    const usr = String(app.usuario || (typeof currentUser !== 'undefined' ? currentUser : '') || 'Jugador').trim();
    const usrLow = usr.toLowerCase();
    const snapKey = `vcv_wrapped_2026_snap_v${window.WRAPPED_2026_CLIENT_SNAP_VERSION}_${usrLow}`;
    try {
        const cachedRaw = localStorage.getItem(snapKey);
        if (cachedRaw) {
            const cached = JSON.parse(cachedRaw);
            if (cached && cached.usuario) return cached;
        }
    } catch (_) {}

    const matches = Array.isArray(app.todos_partidos) ? app.todos_partidos : (Array.isArray(app.equipos) ? app.equipos : []);
    const preds = app.predicciones_usuario || {};
    const reglas = app.reglas || {};
    const ptsGan = Number(reglas.ganador || 3);
    const ptsSets = Number(reglas.sets || 5);
    const ptsDiffEx = Number(reglas.diff_exacta || 5);
    const maxDist = Number(reglas.max_distancia || 10);
    const pctMvp = Number(reglas.pct_mvp !== undefined ? reglas.pct_mvp : 10);
    const votes = app.mvp_votos || {};
    const plantilla = Array.isArray(app.plantilla_superliga) ? app.plantilla_superliga : [];

    const clubSet = new Set(['Universidad de Valladolid VCV', 'VALCYL VCV', 'Valladolid CV Vacceas', 'VCV Maria Molina', 'VCV Meseta']);
    let totalPorras = 0, closed = 0, winHits = 0, exactSets = 0, totalPts = 0;
    let streak = 0, bestStreak = 0;
    let bestMatch = null;
    const setFreq = {};
    const teamStats = {};
    const pabellonStats = {};
    const home = { total: 0, hits: 0, pts: 0 };
    const away = { total: 0, hits: 0, pts: 0 };

    const is2026 = (m) => {
        if (!m) return false;
        if (m.timestamp) {
            return m.timestamp <= window.WRAPPED_2026_FREEZE_TS && new Date(m.timestamp).getFullYear() === 2026;
        }
        return Boolean(m.oficial_sets);
    };
    const sortedMatches = [...matches].filter(is2026).sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

    for (const p of sortedMatches) {
        const pr = preds[p.id_partido];
        if (!pr || !pr.sets) continue;
        totalPorras++;
        setFreq[pr.sets] = (setFreq[pr.sets] || 0) + 1;

        if (!p.oficial_sets || !p.oficial_parciales) continue;
        const oS = String(p.oficial_sets).split('-');
        const uS = String(pr.sets).split('-');
        if (oS.length !== 2 || uS.length !== 2) continue;

        closed++;
        const oLocWin = parseInt(oS[0], 10) > parseInt(oS[1], 10);
        const uLocWin = parseInt(uS[0], 10) > parseInt(uS[1], 10);
        const winOk = oLocWin === uLocWin;
        const setsOk = pr.sets === p.oficial_sets;
        let pts = (winOk ? ptsGan : 0) + (setsOk ? ptsSets : 0);

        let oDiff = 0;
        for (const sp of String(p.oficial_parciales).split(',')) {
            const nums = sp.split('-');
            if (nums.length === 2) oDiff += (parseInt(nums[0], 10) - parseInt(nums[1], 10));
        }
        let uDiff = parseInt(pr.dif, 10) || 0;
        if (pr.signo === 'En contra') uDiff = -uDiff;
        const dist = Math.abs(oDiff - uDiff);
        if (dist === 0) pts += ptsDiffEx;
        else if (maxDist > 0 && dist < maxDist) pts += Math.round(ptsDiffEx * ((maxDist - dist) / maxDist));

        const mv = votes[p.id_partido];
        if (mv && p.mvp_oficial && pts > 0 && pctMvp > 0 && typeof window.isSameMvpPlayer === 'function' && window.isSameMvpPlayer(p.mvp_oficial, mv)) {
            pts += Math.ceil(pts * (pctMvp / 100));
        }

        totalPts += pts;
        if (winOk) { winHits++; streak++; bestStreak = Math.max(bestStreak, streak); } else streak = 0;
        if (setsOk) exactSets++;

        const isVis = String(p.ubicacion || '').toUpperCase() === 'VISITANTE';
        const b = isVis ? away : home;
        b.total++; if (winOk) b.hits++; b.pts += pts;

        const cTeam = clubSet.has(p.equipo_local) ? p.equipo_local : (clubSet.has(p.rival) ? p.rival : p.equipo_local);
        if (cTeam) {
            if (!teamStats[cTeam]) teamStats[cTeam] = { equipo: cTeam, total: 0, hits: 0, pts: 0, homeTotal: 0, homeHits: 0, homePts: 0, awayTotal: 0, awayHits: 0, awayPts: 0 };
            const t = teamStats[cTeam];
            t.total++; if (winOk) t.hits++; t.pts += pts;
            if (isVis) { t.awayTotal++; if (winOk) t.awayHits++; t.awayPts += pts; }
            else { t.homeTotal++; if (winOk) t.homeHits++; t.homePts += pts; }
        }
        const pabName = String(p.pabellon || '').trim();
        if (pabName) {
            const pk = pabName.toLowerCase();
            if (!pabellonStats[pk]) pabellonStats[pk] = { pabellon: pabName, total: 0, hits: 0, pts: 0 };
            pabellonStats[pk].total++;
            if (winOk) pabellonStats[pk].hits++;
            pabellonStats[pk].pts += pts;
        }
        if (!bestMatch || pts > bestMatch.pts) {
            bestMatch = { id_partido: p.id_partido, partido: `${p.equipo_local} vs ${p.rival}`, oficial_sets: p.oficial_sets, pts, isExactSets: setsOk };
        }
    }

    // Ranking desde app.clasificaciones + stats_ligas
    const clasifs = app.clasificaciones || {};
    const ligasRank = [];
    for (const [lName, arr] of Object.entries(clasifs)) {
        if (!Array.isArray(arr) || arr.length === 0) continue;
        const pos = arr.findIndex(r => String(r.jugador || '').toLowerCase() === usrLow) + 1;
        if (pos > 0) {
            ligasRank.push({ liga: lName, pos, total: arr.length, top_pct: Math.max(1, Math.round((pos / arr.length) * 100)), pts: arr[pos - 1].puntos || totalPts });
        }
    }
    const globalRank = ligasRank.find(r => r.liga === 'Global') || ligasRank[0] || { liga: 'Global', pos: 1, total: 1, top_pct: 100, pts: totalPts };
    const bestLigaRank = [...ligasRank].sort((a, b) => a.top_pct - b.top_pct)[0] || globalRank;

    // Pique y Jornadas Líder desde stats_ligas si existe
    let jornadasLider = 0;
    let mejorJornada = null;
    let pique = null;
    const statsLigas = app.stats_ligas || {};
    const ligaMain = globalRank.liga;
    const weeksSet = new Set();
    for (const uKey of Object.keys(statsLigas)) {
        const pj = statsLigas[uKey] && statsLigas[uKey][ligaMain] && statsLigas[uKey][ligaMain].porJornada;
        if (pj) Object.keys(pj).forEach(w => weeksSet.add(Number(w)));
    }
    const weeks = Array.from(weeksSet).sort((a, b) => a - b);
    const cumByU = {};
    const prox = {};
    const myCurve = [];
    const snap = [];
    const myCanonKey = Object.keys(statsLigas).find(k => k.toLowerCase() === usrLow) || usr;
    for (const w of weeks) {
        let wMax = -1;
        for (const uKey of Object.keys(statsLigas)) {
            const wp = Number((statsLigas[uKey]?.[ligaMain]?.porJornada?.[w]) || 0);
            if (wp > wMax) wMax = wp;
            cumByU[uKey] = (cumByU[uKey] || 0) + wp;
        }
        const myW = Number((statsLigas[myCanonKey]?.[ligaMain]?.porJornada?.[w]) || 0);
        if (wMax > 0 && myW === wMax) jornadasLider++;
        if (myW > 0 && (!mejorJornada || myW > mejorJornada.pts)) mejorJornada = { jornada: w, pts: myW, top_pct: 20 };
        myCurve.push({ jornada: w, pts: cumByU[myCanonKey] || 0 });
        snap.push({ ...cumByU });
        const myC = cumByU[myCanonKey] || 0;
        for (const uKey of Object.keys(statsLigas)) {
            if (uKey === myCanonKey || (cumByU[uKey] || 0) === 0) continue;
            const diff = Math.abs((cumByU[uKey] || 0) - myC);
            if (!prox[uKey]) prox[uKey] = { close: 0, sumDiff: 0, cnt: 0 };
            prox[uKey].cnt++; prox[uKey].sumDiff += diff;
            if (diff <= 10) prox[uKey].close++;
        }
    }
    let bestP = -1;
    for (const [uKey, st] of Object.entries(prox)) {
        const sc = st.close * 100 - st.sumDiff / Math.max(1, st.cnt);
        if (sc > bestP) {
            bestP = sc;
            pique = {
                rival: uKey,
                rival_nombre: uKey,
                semanas_cerca: st.close,
                diff_final: (cumByU[myCanonKey] || 0) - (cumByU[uKey] || 0),
                pts_tu: cumByU[myCanonKey] || 0,
                pts_rival: cumByU[uKey] || 0,
                curva_tu: myCurve,
                curva_rival: weeks.map((w, i) => ({ jornada: w, pts: snap[i][uKey] || 0 }))
            };
        }
    }

    let comparativaCercanos = null;
    if (weeks.length >= 2) {
        const allStatsUsers = Object.keys(statsLigas);
        const fStandings = allStatsUsers
            .map(u => ({ u, pts: cumByU[u] || 0 }))
            .filter(x => x.u === myCanonKey || x.pts > 0)
            .sort((a, b) => (b.pts - a.pts) || (a.u === myCanonKey ? -1 : 1));
        const myFIdx = fStandings.findIndex(x => x.u === myCanonKey);
        const myFPts = cumByU[myCanonKey] || 0;
        const top5Near = fStandings
            .map((x, idx) => ({ ...x, pos: idx + 1, dist: Math.abs(x.pts - myFPts) + Math.abs(idx - myFIdx) * 0.01 }))
            .filter(x => x.u !== myCanonKey)
            .sort((a, b) => a.dist - b.dist)
            .slice(0, 5)
            .sort((a, b) => a.pos - b.pos);
        if (top5Near.length > 0) {
            let adelantamientos = 0;
            for (let i = 1; i < snap.length; i++) {
                for (const r of top5Near) {
                    const pD = (snap[i - 1][myCanonKey] || 0) - (snap[i - 1][r.u] || 0);
                    const cD = (snap[i][myCanonKey] || 0) - (snap[i][r.u] || 0);
                    if ((pD < 0 && cD >= 0) || (pD > 0 && cD <= 0)) adelantamientos++;
                }
            }
            comparativaCercanos = {
                liga: ligaMain,
                jornadas: weeks,
                adelantamientos,
                tu: { usuario: usr, pos: myFIdx + 1, pts: myFPts, curva: myCurve },
                rivales: top5Near.map(r => ({
                    usuario: r.u,
                    nombre_real: r.u,
                    pos: r.pos,
                    pts: r.pts,
                    curva: weeks.map((w, i) => ({ jornada: w, pts: snap[i][r.u] || 0 }))
                }))
            };
        }
    }

    // Fan MVP + Jugador MVP
    const vFreq = {};
    let mvpHits = 0;
    for (const [idP, jug] of Object.entries(votes)) {
        const dNum = typeof window.extractMvpDorsal === 'function' ? window.extractMvpDorsal(jug) : null;
        const k = dNum !== null ? `#${dNum}` : jug;
        if (!vFreq[k]) vFreq[k] = { dorsal: dNum, raw: jug, veces: 0 };
        vFreq[k].veces++;
        const pm = matches.find(m => m.id_partido === idP);
        if (pm && pm.mvp_oficial && typeof window.isSameMvpPlayer === 'function' && window.isSameMvpPlayer(pm.mvp_oficial, jug)) mvpHits++;
    }
    const topFan = Object.values(vFreq).sort((a, b) => b.veces - a.veces)[0] || null;
    const favPl = (topFan && topFan.dorsal !== null) ? plantilla.find(pl => Number(pl.dorsal) === Number(topFan.dorsal)) : null;
    const favCleanName = topFan ? wrCleanMvpName(favPl ? (favPl.apodo || favPl.nombre) : topFan.raw, topFan.dorsal) : '';
    const plRow = plantilla.find(pl => pl.usuario && String(pl.usuario).replace(/^@/, '').toLowerCase() === usrLow) || null;
    let mvpJugador = null;
    if (plRow) {
        let of = 0, nom = 0, vRec = 0;
        for (const p of sortedMatches) {
            const isOf = Boolean(p.mvp_oficial && typeof window.extractMvpDorsal === 'function' && window.extractMvpDorsal(p.mvp_oficial) === Number(plRow.dorsal));
            const isNom = Array.isArray(p.mvp_candidatos) && p.mvp_candidatos.some(c => typeof window.extractMvpDorsal === 'function' && window.extractMvpDorsal(c) === Number(plRow.dorsal));
            if (isNom || isOf) nom++;
            if (isOf) of++;
            if (Array.isArray(p.mvp_votos_recuento)) {
                p.mvp_votos_recuento.forEach(r => {
                    if (r && typeof window.extractMvpDorsal === 'function' && window.extractMvpDorsal(r.jugador) === Number(plRow.dorsal)) vRec += Number(r.total || 0);
                });
            }
        }
        if (of > 0) {
            mvpJugador = { dorsal: plRow.dorsal, nombre: plRow.nombre, apodo: plRow.apodo || plRow.nombre, mvp_oficiales: of, nominaciones: nom, votos_totales: vRec };
        }
    }

    const teamsArr = Object.values(teamStats);
    const bestOverallTeam = [...teamsArr].sort((a, b) => (b.pts - a.pts) || (b.hits - a.hits))[0] || null;
    const bestHomeTeam = [...teamsArr].filter(t => t.homeTotal > 0).sort((a, b) => (b.homePts - a.homePts) || (b.homeHits - a.homeHits))[0] || null;
    const bestAwayTeam = [...teamsArr].filter(t => t.awayTotal > 0).sort((a, b) => (b.awayPts - a.awayPts) || (b.awayHits - a.awayHits))[0] || null;
    const pabsArr = Object.values(pabellonStats);
    const bestPabRaw = [...pabsArr].sort((a, b) => (b.pts - a.pts) || (b.hits - a.hits) || (b.total - a.total))[0] || null;
    const bestPabellon = bestPabRaw ? { ...bestPabRaw, pct: bestPabRaw.total > 0 ? Math.round((bestPabRaw.hits / bestPabRaw.total) * 100) : 0 } : null;
    const topSet = Object.entries(setFreq).sort((a, b) => b[1] - a[1])[0] || null;

    const hitos = [];
    if (exactSets >= 1) hitos.push({ titulo: 'Pleno Exacto', desc: `${exactSets} marcador${exactSets > 1 ? 'es' : ''}`, color: '#f3ce5e' });
    if (Object.keys(votes).length >= 1) hitos.push({ titulo: 'Voz del Club', desc: `${Object.keys(votes).length} votos MVP`, color: '#c084fc' });
    if (bestStreak >= 2) hitos.push({ titulo: 'En Racha', desc: `${bestStreak} seguidos`, color: '#f39c12' });
    hitos.push({ titulo: 'Temporada 26/27', desc: `${totalPorras} pronósticos`, color: '#2ecc71' });

    const built = {
        year: 2026,
        frozen_at_label: '02/12/2026',
        usuario: usr,
        nombre_real: app.nombre_real || usr,
        total_porras: totalPorras,
        partidos_cerrados: closed,
        aciertos_ganador: winHits,
        pct_acierto: closed > 0 ? Math.round((winHits / closed) * 100) : 0,
        plenos_sets: exactSets,
        mejor_racha: bestStreak,
        racha_jornadas: weeks.length,
        total_puntos: globalRank.pts || totalPts,
        resultado_fetiche: topSet ? { sets: topSet[0], veces: topSet[1] } : null,
        global_rank: globalRank,
        mejor_liga_rank: bestLigaRank,
        ligas_rank: ligasRank,
        jornadas_lider: jornadasLider,
        mejor_jornada: mejorJornada,
        subida_record: null,
        mejor_partido: bestMatch,
        pique,
        comparativa_cercanos: comparativaCercanos,
        alma_gemela: null,
        factor_cancha: {
            prefiere_casa: home.pts >= away.pts,
            casa: { ...home, pct: home.total > 0 ? Math.round((home.hits / home.total) * 100) : 0, mejor_equipo: bestHomeTeam },
            fuera: { ...away, pct: away.total > 0 ? Math.round((away.hits / away.total) * 100) : 0, mejor_equipo: bestAwayTeam },
            mejor_pabellon: bestPabellon,
            equipo_talisman: bestOverallTeam,
            dia_talisman: null
        },
        reloj: null,
        mvp_jugador: mvpJugador,
        mvp_fan: topFan ? { dorsal: topFan.dorsal, apodo: favCleanName, veces: topFan.veces, total_votos: Object.keys(votes).length, aciertos: mvpHits, bonus_pts: 0 } : null,
        arquetipo: mvpHits >= 3
            ? { titulo: 'Ojeador MVP', subtitulo: `Acertaste el ganador del MVP Valcyl en ${mvpHits} partidos esta temporada.` }
            : (exactSets >= Math.max(5, Math.ceil((closed || 1) * 0.28))
                ? { titulo: 'Francotirador VCV', subtitulo: `${exactSets} plenos exactos de sets clavados en ${closed} partidos cerrados.` }
                : (pique && pique.semanas_cerca >= 3
                    ? { titulo: 'Alma Competitiva', subtitulo: `Pulso jornada a jornada con @${pique.rival} durante ${pique.semanas_cerca} jornadas.` }
                    : (winHits >= Math.ceil((totalPorras || 1) * 0.65) && totalPorras >= 4
                        ? { titulo: 'Corazón Morado', subtitulo: `${winHits} victorias acertadas en ${totalPorras} pronósticos apoyando al club.` }
                        : { titulo: 'Fiel de la Grada', subtitulo: `Participaste con ${totalPorras} pronósticos apoyando cada finde en VCV Play.` }))),
        hitos: hitos.slice(0, 4)
    };
    try { localStorage.setItem(snapKey, JSON.stringify(built)); } catch (_) {}
    return built;
}

// Helpers Canvas reutilizables
function wrDrawRoundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
}

function wrDrawHalftone(ctx, W, H, cx, cy, radius) {
    ctx.save();
    for (let x = 28; x < W; x += 28) {
        for (let y = 28; y < H; y += 28) {
            const dist = Math.hypot(x - cx, y - cy);
            if (dist < radius) {
                const alpha = Math.max(0.02, 0.20 * (1 - dist / radius));
                ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(x, y, 2.2, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }
    ctx.restore();
}

function wrWrapTextLines(ctx, text, maxWidth, maxLines = 2) {
    const words = String(text || '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const lines = [];
    let current = '';
    for (let i = 0; i < words.length; i++) {
        const w = words[i];
        const test = current ? `${current} ${w}` : w;
        if (ctx.measureText(test).width <= maxWidth) {
            current = test;
        } else {
            if (current) lines.push(current);
            current = w;
            if (lines.length === maxLines - 1) {
                const rest = [current, ...words.slice(i + 1)].join(' ');
                let trimmed = rest;
                while (trimmed.length > 3 && ctx.measureText(trimmed + '…').width > maxWidth) {
                    trimmed = trimmed.slice(0, -1).trim();
                }
                lines.push(trimmed === rest ? rest : `${trimmed}…`);
                return lines;
            }
        }
    }
    if (current) lines.push(current);
    return lines;
}

function wrDrawChrome(ctx, W, H, logoImg, topRightTag, slideNum, totalSlides, isGenericPromo = false) {
    // Cabecera editorial VCV (sin barras de progreso duplicadas en Canvas; el visor DOM muestra las suyas)
    ctx.save();
    const headY = isGenericPromo ? 132 : 168;
    if (logoImg) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(92, headY, 28, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(logoImg, 64, headY - 28, 56, 56);
        ctx.restore();
        ctx.strokeStyle = 'rgba(243,206,94,0.75)';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(92, headY, 28, 0, Math.PI * 2); ctx.stroke();
    }

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px "Space Grotesk", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('VCV PLAY WRAPPED 2026', 134, headY + 9);
    ctx.restore();

    const pillLabel = isGenericPromo
        ? (topRightTag || '2026')
        : `${topRightTag ? topRightTag + '  ·  ' : ''}${slideNum + 1}/${totalSlides}`;
    if (pillLabel) {
        ctx.font = '900 20px "Space Grotesk", sans-serif';
        const tw = ctx.measureText(pillLabel).width;
        const pw = tw + 38;
        const px = W - 64 - pw;
        ctx.fillStyle = 'rgba(10,3,16,0.74)';
        wrDrawRoundRect(ctx, px, headY - 22, pw, 44, 22);
        ctx.fill();
        ctx.strokeStyle = 'rgba(243,206,94,0.62)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#f3ce5e';
        ctx.textAlign = 'center';
        ctx.fillText(pillLabel, px + pw / 2, headY + 7);
    }

    // Pie limpio alineado a izquierda/centro para dejar libre la esquina inferior derecha al icono flotante
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(64, H - 104); ctx.lineTo(W - 64, H - 104); ctx.stroke();

    const footerTag = isGenericPromo
        ? 'VALLADOLID CLUB VOLEIBOL  ·  VCVPLAY.COM'
        : `@${String(window._wrappedState.data?.usuario || 'VCV').toUpperCase()}  ·  VCVPLAY.COM`;
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.textAlign = 'left';
    drawTextFitted(ctx, footerTag, 64, H - 56, W - 260, 21, '800 "Space Grotesk", sans-serif', 15);
    ctx.restore();
}

// Slide 0: Portada introductoria (personalizada o genérica para Instagram)
window.renderWrappedIntroCoverCanvas = async function(targetCanvas, opts = {}) {
    const W = 1080, H = 1920;
    targetCanvas.width = W;
    targetCanvas.height = H;
    const ctx = targetCanvas.getContext('2d');
    const isGeneric = Boolean(opts.generic);
    const slideIdx = Number(opts.slideIdx || 0);
    const totalSlides = Number(opts.totalSlides || 1);
    const usuario = opts.usuario || '';

    await waitForCanvasFonts();
    const logoImg = opts.logoImg || await cargarImagenCanvas('files/images/logo_vcv_circle.png');

    // Fondo base morado profundo + resplandores
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#2e094c');
    bg.addColorStop(0.5, '#13041d');
    bg.addColorStop(1, '#08020d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Bandas cinéticas diagonales limpias en esquinas (no compiten con cabecera ni titulares)
    ctx.save();
    ctx.translate(W * 0.88, 120);
    ctx.rotate(-0.28);
    const goldBand = ctx.createLinearGradient(-220, 0, 420, 0);
    goldBand.addColorStop(0, '#d4af37');
    goldBand.addColorStop(1, '#f39c12');
    ctx.fillStyle = goldBand;
    ctx.globalAlpha = 0.28;
    ctx.fillRect(-180, -140, 620, 230);
    ctx.restore();

    ctx.save();
    ctx.translate(W * 0.22, H - 230);
    ctx.rotate(-0.28);
    ctx.fillStyle = '#7c2ae8';
    ctx.globalAlpha = 0.30;
    ctx.fillRect(-620, -110, 1180, 220);
    ctx.restore();

    ctx.save();
    ctx.translate(W * 0.5, H * 0.45);
    ctx.rotate(-0.28);
    ctx.fillStyle = '#f3ce5e';
    ctx.globalAlpha = 0.07;
    ctx.fillRect(-700, -80, 1400, 160);
    ctx.restore();

    wrDrawHalftone(ctx, W, H, W * 0.72, 360, 560);

    // Marca de agua sutil 2026
    ctx.save();
    ctx.font = '900 390px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(243,206,94,0.045)';
    ctx.fillText('2026', W / 2, H * 0.62);
    ctx.strokeStyle = 'rgba(243,206,94,0.12)';
    ctx.lineWidth = 2.5;
    ctx.strokeText('2026', W / 2, H * 0.62);
    ctx.restore();

    // Escudo del club central con aura dorada
    const logoCx = W / 2, logoCy = 570, logoR = 132;
    const aura = ctx.createRadialGradient(logoCx, logoCy, 30, logoCx, logoCy, 265);
    aura.addColorStop(0, 'rgba(243,206,94,0.44)');
    aura.addColorStop(0.55, 'rgba(168,85,247,0.28)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(logoCx, logoCy, 265, 0, Math.PI * 2); ctx.fill();

    if (logoImg) {
        ctx.save();
        ctx.beginPath(); ctx.arc(logoCx, logoCy, logoR, 0, Math.PI * 2); ctx.clip();
        ctx.drawImage(logoImg, logoCx - logoR, logoCy - logoR, logoR * 2, logoR * 2);
        ctx.restore();
        ctx.strokeStyle = '#f3ce5e';
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(logoCx, logoCy, logoR, 0, Math.PI * 2); ctx.stroke();
    }

    // Titular principal centrado y bien proporcionado
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f3ce5e';
    ctx.font = '900 30px "Space Grotesk", sans-serif';
    ctx.fillText(isGeneric ? 'EDICIÓN DE TEMPORADA' : 'TU RESUMEN DE TEMPORADA', W / 2, 792);

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 32;
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 124px "Space Grotesk", sans-serif';
    ctx.fillText('VCV PLAY', W / 2, 922);
    ctx.fillStyle = '#f3ce5e';
    ctx.font = '900 110px "Space Grotesk", sans-serif';
    ctx.fillText('WRAPPED 2026', W / 2, 1046);
    ctx.restore();

    // Píldora Temporada 2026/27
    const seasonW = 430, seasonH = 54, seasonX = (W - seasonW) / 2, seasonY = 1094;
    ctx.fillStyle = 'rgba(243,206,94,0.14)';
    wrDrawRoundRect(ctx, seasonX, seasonY, seasonW, seasonH, 27);
    ctx.fill();
    ctx.strokeStyle = 'rgba(243,206,94,0.68)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#f3ce5e';
    ctx.font = '900 25px "Space Grotesk", sans-serif';
    ctx.fillText('TEMPORADA 2026/27', W / 2, seasonY + 36);

    // Subtítulo editorial sin términos prohibidos
    ctx.fillStyle = 'rgba(238,228,248,0.90)';
    ctx.font = '700 35px "Plus Jakarta Sans", sans-serif';
    const subLines = isGeneric
        ? ['Tus pronósticos, tu pista talismán,', 'tus piques y los MVPs de la temporada.']
        : ['Revive tus aciertos, tu polideportivo', 'talismán y tus pronósticos esta temporada.'];
    ctx.fillText(subLines[0], W / 2, 1240);
    ctx.fillText(subLines[1], W / 2, 1292);

    // Píldora CTA inferior
    const pillW = 730, pillH = 104, pillX = (W - pillW) / 2, pillY = 1425;
    const pillGrad = ctx.createLinearGradient(pillX, 0, pillX + pillW, 0);
    pillGrad.addColorStop(0, '#f3ce5e');
    pillGrad.addColorStop(1, '#f39c12');
    ctx.fillStyle = pillGrad;
    wrDrawRoundRect(ctx, pillX, pillY, pillW, pillH, 52);
    ctx.fill();

    ctx.fillStyle = '#12041b';
    ctx.font = '900 33px "Space Grotesk", sans-serif';
    const ctaText = isGeneric
        ? 'DESCUBRE EL TUYO EN VCVPLAY.COM'
        : `DESLIZA PARA VER EL DE @${String(usuario).toUpperCase()}`;
    drawTextFitted(ctx, ctaText, W / 2, pillY + 64, pillW - 60, 33, '900 "Space Grotesk", sans-serif', 20);

    wrDrawChrome(ctx, W, H, logoImg, isGeneric ? '2026' : 'INTRO', slideIdx, totalSlides, isGeneric);
};

async function renderWrappedSlideToCanvas(canvas, slide, w, slideIdx, totalSlides, imgs) {
    const W = 1080, H = 1920;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const logoImg = imgs.logoImg;

    if (slide.type === 'intro') {
        await window.renderWrappedIntroCoverCanvas(canvas, {
            generic: false,
            usuario: w.usuario,
            slideIdx,
            totalSlides,
            logoImg
        });
        return;
    }

    // Fondo atmosférico base
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, slide.bgTop || '#240738');
    bg.addColorStop(0.55, '#12041b');
    bg.addColorStop(1, '#09020f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Banda diagonal sutil que nunca tapa ni oscurece texto
    ctx.save();
    ctx.translate(W * 0.80, 140);
    ctx.rotate(-0.26);
    ctx.fillStyle = slide.accent || '#f3ce5e';
    ctx.globalAlpha = slide.accentAlpha || 0.14;
    ctx.fillRect(-480, -160, 1100, 290);
    ctx.restore();
    wrDrawHalftone(ctx, W, H, W * 0.78, 300, 520);

    const drawCard = (x, y, cw, ch, accentLeft = null, fill = 'rgba(10,3,16,0.78)') => {
        ctx.save();
        ctx.fillStyle = fill;
        wrDrawRoundRect(ctx, x, y, cw, ch, 28);
        ctx.fill();
        ctx.strokeStyle = accentLeft ? 'rgba(243,206,94,0.34)' : 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 2;
        ctx.stroke();
        if (accentLeft) {
            ctx.fillStyle = accentLeft;
            wrDrawRoundRect(ctx, x, y + 20, 8, ch - 40, 4);
            ctx.fill();
        }
        ctx.restore();
    };

    // ------------------------------------------------------------------
    // SLIDE 1: RANKING POSITIVO + COMPARATIVA TOP 5 RIVALES MÁS CERCANOS
    // ------------------------------------------------------------------
    if (slide.type === 'ranking') {
        const gRank = w.global_rank || {};
        const isElite = (gRank.top_pct && gRank.top_pct <= 28) || (w.jornadas_lider && w.jornadas_lider > 0);
        ctx.textAlign = 'left';

        if (isElite) {
            ctx.fillStyle = '#f3ce5e';
            ctx.font = '900 27px "Space Grotesk", sans-serif';
            ctx.fillText(`TU NIVEL EN ${(gRank.liga || 'GLOBAL').toUpperCase()}`, 76, 295);

            // "TOP " blanco + "8%" dorado al estilo Spotify Wrapped
            ctx.font = '900 170px "Space Grotesk", sans-serif';
            ctx.fillStyle = '#ffffff';
            ctx.fillText('TOP ', 76, 468);
            const topW = ctx.measureText('TOP ').width;
            ctx.fillStyle = '#f3ce5e';
            ctx.fillText(`${gRank.top_pct}%`, 76 + topW, 468);

            ctx.fillStyle = 'rgba(255,255,255,0.88)';
            const bRank = w.mejor_liga_rank;
            const rankSub = bRank && bRank.liga !== gRank.liga
                ? `Estás entre el ${gRank.top_pct}% mejor (#${gRank.pos} de ${gRank.total} en ${gRank.liga} · #${bRank.pos} en ${bRank.liga})`
                : `Estás entre el ${gRank.top_pct}% con más puntos de ${gRank.liga} (#${gRank.pos} de ${gRank.total})`;
            drawTextFitted(ctx, rankSub, 76, 536, W - 152, 30, '700 "Plus Jakarta Sans", sans-serif', 18);

            drawCard(76, 595, W - 152, 200, '#f3ce5e');
            ctx.fillStyle = '#f3ce5e';
            ctx.font = '900 78px "Space Grotesk", sans-serif';
            ctx.fillText(w.jornadas_lider > 0 ? `${w.jornadas_lider}×` : `${w.total_puntos}`, 114, 722);

            ctx.fillStyle = '#ffffff';
            ctx.font = '900 30px "Space Grotesk", sans-serif';
            ctx.fillText(w.jornadas_lider > 0 ? 'Nº1 DE LA JORNADA' : 'PUNTOS ESTA TEMPORADA', 310, 678);
            ctx.fillStyle = 'rgba(255,255,255,0.82)';
            const jDesc = w.jornadas_lider > 0
                ? `Quien más puntos sumó en ${w.jornadas_lider} fin${w.jornadas_lider > 1 ? 'es' : 'de'} de semana${w.mejor_jornada ? ` (récord ${w.mejor_jornada.pts} pts)` : ''}.`
                : `${w.aciertos_ganador} victorias acertadas y ${w.plenos_sets} plenos exactos.`;
            drawTextFitted(ctx, jDesc, 310, 728, W - 414, 24, '600 "Plus Jakarta Sans", sans-serif', 17);
        } else {
            ctx.fillStyle = '#2ecc71';
            ctx.font = '900 27px "Space Grotesk", sans-serif';
            drawTextFitted(ctx, `TU GRAN EXPLOSIÓN · ${(gRank.liga || 'GLOBAL').toUpperCase()}`, 76, 295, W - 152, 27, '900 "Space Grotesk", sans-serif', 18);

            const heroVal = w.mejor_jornada ? `+${w.mejor_jornada.pts} PTS` : `${w.total_porras} PRONÓSTICOS`;
            ctx.fillStyle = '#ffffff';
            drawTextFitted(ctx, heroVal, 76, 462, W - 152, 152, '900 "Space Grotesk", sans-serif', 74);

            ctx.fillStyle = 'rgba(255,255,255,0.88)';
            const subPosTxt = w.subida_record
                ? `En la Jornada ${w.subida_record.jornada} remontaste +${w.subida_record.puestos} puestos de golpe.`
                : (w.mejor_jornada
                    ? `En la Jornada ${w.mejor_jornada.jornada} superaste al ${Math.max(1, 100 - w.mejor_jornada.top_pct)}% de jugadores.`
                    : `Sumaste ${w.total_puntos} puntos y ${w.aciertos_ganador} aciertos esta temporada.`);
            drawTextFitted(ctx, subPosTxt, 76, 536, W - 152, 31, '700 "Plus Jakarta Sans", sans-serif', 20);

            drawCard(76, 595, W - 152, 200, '#2ecc71');
            ctx.fillStyle = '#2ecc71';
            ctx.font = '900 23px "Space Grotesk", sans-serif';
            ctx.fillText('TU PARTIDAZO DE LA TEMPORADA', 114, 654);
            ctx.fillStyle = '#ffffff';
            const bmTitle = w.mejor_partido ? `${w.mejor_partido.partido}` : `${w.pct_acierto}% de acierto global`;
            drawTextFitted(ctx, bmTitle, 114, 710, W - 228, 35, '900 "Space Grotesk", sans-serif', 22);
            ctx.fillStyle = 'rgba(255,255,255,0.78)';
            const bmSub = w.mejor_partido
                ? `Sumaste +${w.mejor_partido.pts} pts (Resultado oficial: ${w.mejor_partido.oficial_sets})`
                : `Mejor racha: ${w.mejor_racha} aciertos seguidos`;
            drawTextFitted(ctx, bmSub, 114, 758, W - 228, 24, '600 "Plus Jakarta Sans", sans-serif', 18);
        }

        // Tarjeta inferior de Ranking: Tu mayor pique (2 líneas claras y legibles en móvil)
        drawCard(76, 835, W - 152, 850, null);
        if (w.pique && Array.isArray(w.pique.curva_tu) && w.pique.curva_tu.length >= 2) {
            ctx.textAlign = 'left';
            ctx.fillStyle = '#c084fc';
            ctx.font = '900 24px "Space Grotesk", sans-serif';
            ctx.fillText('TU MAYOR PIQUE DE TEMPORADA', 116, 892);

            ctx.fillStyle = '#ffffff';
            drawTextFitted(ctx, `Tú vs @${w.pique.rival}`, 116, 954, W - 460, 42, '900 "Space Grotesk", sans-serif', 24);

            ctx.textAlign = 'right';
            ctx.fillStyle = '#2ecc71';
            ctx.font = '900 32px "Space Grotesk", sans-serif';
            ctx.fillText(`${Math.max(1, w.pique.semanas_cerca)} sem.`, W - 122, 892);
            ctx.fillStyle = 'rgba(255,255,255,0.68)';
            ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
            ctx.fillText('a pocos puntos', W - 122, 922);

            const gx = 116, gy = 1070, gw = W - 232, gh = 430;
            const allP = [...w.pique.curva_tu.map(c => c.pts), ...w.pique.curva_rival.map(c => c.pts)];
            const minP = Math.max(0, Math.min(...allP) - 4);
            const maxP = Math.max(minP + 10, ...allP);
            ctx.strokeStyle = 'rgba(255,255,255,0.10)';
            ctx.lineWidth = 2;
            for (let g = 0; g <= 3; g++) {
                const yy = gy + (gh / 3) * g;
                ctx.beginPath(); ctx.moveTo(gx, yy); ctx.lineTo(gx + gw, yy); ctx.stroke();
            }

            const n = w.pique.curva_tu.length;
            const getPt = (arr, idx) => ({
                x: gx + (gw * idx) / Math.max(1, n - 1),
                y: gy + gh - (gh * ((arr[idx]?.pts || 0) - minP)) / Math.max(1, maxP - minP)
            });

            ctx.save();
            ctx.strokeStyle = '#c084fc';
            ctx.lineWidth = 7;
            ctx.setLineDash([16, 12]);
            ctx.beginPath();
            for (let i = 0; i < n; i++) {
                const pt = getPt(w.pique.curva_rival, i);
                if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
            }
            ctx.stroke();
            ctx.restore();

            ctx.save();
            ctx.strokeStyle = '#f3ce5e';
            ctx.lineWidth = 9;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            for (let i = 0; i < n; i++) {
                const pt = getPt(w.pique.curva_tu, i);
                if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
            }
            ctx.stroke();
            const lastTu = getPt(w.pique.curva_tu, n - 1);
            const lastRiv = getPt(w.pique.curva_rival, n - 1);
            ctx.fillStyle = '#f3ce5e';
            ctx.beginPath(); ctx.arc(lastTu.x, lastTu.y, 12, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#c084fc';
            ctx.beginPath(); ctx.arc(lastRiv.x, lastRiv.y, 10, 0, Math.PI * 2); ctx.fill();
            ctx.restore();

            ctx.textAlign = 'left';
            ctx.fillStyle = '#f3ce5e';
            ctx.font = '800 25px "Plus Jakarta Sans", sans-serif';
            ctx.fillText(`● Tú (${w.pique.pts_tu} pts)`, gx, 1605);
            ctx.textAlign = 'right';
            ctx.fillStyle = '#c084fc';
            ctx.fillText(`● @${w.pique.rival} (${w.pique.pts_rival} pts)`, gx + gw, 1605);
        } else {
            ctx.textAlign = 'left';
            ctx.fillStyle = '#f3ce5e';
            ctx.font = '900 26px "Space Grotesk", sans-serif';
            ctx.fillText('TUS CIFRAS EN LA GRADA', 116, 955);
            ctx.fillStyle = '#ffffff';
            ctx.font = '900 132px "Space Grotesk", sans-serif';
            ctx.fillText(`${w.pct_acierto}%`, 116, 1135);
            ctx.fillStyle = 'rgba(255,255,255,0.84)';
            drawTextFitted(ctx, `Porcentaje de acierto en ${w.partidos_cerrados} partidos disputados`, 116, 1215, W - 232, 30, '700 "Plus Jakarta Sans", sans-serif', 20);
            ctx.fillStyle = '#2ecc71';
            drawTextFitted(ctx, `${w.plenos_sets} plenos exactos  ·  ${w.mejor_racha} en racha`, 116, 1340, W - 232, 42, '900 "Space Grotesk", sans-serif', 24);
        }

        wrDrawChrome(ctx, W, H, logoImg, 'RANKING', slideIdx, totalSlides, false);
        return;
    }

    // ------------------------------------------------------------------
    // SLIDE 2: BATALLA DE POSICIONES (BUMP CHART 6 CARRILES, MUY CLARO EN MÓVIL)
    // ------------------------------------------------------------------
    if (slide.type === 'evolucion') {
        const comp = w.comparativa_cercanos;
        if (!comp || !Array.isArray(comp.rivales) || comp.rivales.length === 0) {
            const lName = (w.global_rank && w.global_rank.liga) ? w.global_rank.liga : 'esta liga';
            ctx.textAlign = 'left';
            ctx.fillStyle = '#c084fc';
            ctx.font = '900 26px "Space Grotesk", sans-serif';
            ctx.fillText(`BATALLA EN ${String(lName).toUpperCase()}`, 76, 288);

            ctx.fillStyle = '#ffffff';
            drawTextFitted(ctx, 'SIN RIVALES SUFICIENTES AÚN', 76, 372, W - 152, 54, '900 "Space Grotesk", sans-serif', 32);

            drawCard(76, 520, W - 152, 420, '#c084fc');
            ctx.fillStyle = '#ffffff';
            drawTextFitted(ctx, `Todavía no hay suficientes participantes con puntos en ${lName}`, 116, 690, W - 232, 32, '800 "Plus Jakarta Sans", sans-serif', 22);
            ctx.fillStyle = 'rgba(255,255,255,0.72)';
            drawTextFitted(ctx, 'Cambia de liga abajo a la izquierda para comparar tus rivales en otra liga.', 116, 770, W - 232, 26, '600 "Plus Jakarta Sans", sans-serif', 18);

            wrDrawChrome(ctx, W, H, logoImg, 'POSICIONES', slideIdx, totalSlides, false);
            return;
        }
        const rivalColors = ['#c084fc', '#38bdf8', '#2ecc71', '#fb7185', '#fb923c'];
        const players = [
            {
                usuario: comp.tu.usuario,
                label: 'Tú',
                pos: comp.tu.pos,
                pts: comp.tu.pts,
                curva: comp.tu.curva || [],
                col: '#f3ce5e',
                isMe: true
            },
            ...(comp.rivales || []).slice(0, 5).map((r, idx) => ({
                usuario: r.usuario,
                label: `@${r.usuario}`,
                pos: r.pos,
                pts: r.pts,
                curva: r.curva || [],
                col: rivalColors[idx % rivalColors.length],
                isMe: false
            }))
        ];

        const K = players.length;
        const n = Math.max(2, comp.tu?.curva?.length || 0);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#c084fc';
        ctx.font = '900 26px "Space Grotesk", sans-serif';
        ctx.fillText(`BATALLA EN ${(comp.liga || 'LA LIGA').toUpperCase()}`, 76, 288);

        ctx.fillStyle = '#ffffff';
        drawTextFitted(ctx, `TÚ VS LOS ${Math.max(1, K - 1)} MÁS CERCANOS`, 76, 372, W - 152, 66, '900 "Space Grotesk", sans-serif', 36);

        ctx.fillStyle = '#2ecc71';
        const subEvo = comp.adelantamientos > 0
            ? `${comp.adelantamientos} cruces entre vosotros · Cada carril muestra quién iba por delante`
            : `Evolución puesto a puesto entre vuestros ${K} puestos más cercanos`;
        drawTextFitted(ctx, subEvo, 76, 428, W - 152, 26, '700 "Plus Jakarta Sans", sans-serif', 17);

        // Calcular puesto relativo 0..K-1 en cada jornada (0 = arriba = más puntos)
        const lanesByPlayer = players.map(() => []);
        for (let j = 0; j < n; j++) {
            const ordered = players
                .map((p, idx) => ({ idx, pts: Number(p.curva[j]?.pts || 0), finalPts: p.pts, isMe: p.isMe }))
                .sort((a, b) => (b.pts - a.pts) || (b.finalPts - a.finalPts) || (a.isMe ? -1 : 1));
            ordered.forEach((o, laneIdx) => {
                lanesByPlayer[o.idx][j] = laneIdx;
            });
        }

        // Caja amplia del gráfico de posiciones
        drawCard(76, 468, W - 152, 745, null);
        const gx = 164, gy = 540, gw = W - 280, gh = 545;
        const laneH = gh / Math.max(1, K - 1);

        // Carriles horizontales numerados (1º arriba ... Kº abajo)
        for (let l = 0; l < K; l++) {
            const yy = gy + l * laneH;
            ctx.strokeStyle = l === 0 ? 'rgba(243,206,94,0.18)' : 'rgba(255,255,255,0.08)';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(gx, yy); ctx.lineTo(gx + gw, yy); ctx.stroke();

            ctx.fillStyle = 'rgba(255,255,255,0.62)';
            ctx.font = '800 22px "Space Grotesk", sans-serif';
            ctx.textAlign = 'right';
            ctx.fillText(`${l + 1}º`, gx - 24, yy + 7);
        }

        // Etiquetas de jornadas (eje X)
        ctx.fillStyle = 'rgba(255,255,255,0.58)';
        ctx.font = '800 22px "Space Grotesk", sans-serif';
        ctx.textAlign = 'center';
        const stepLbl = n > 8 ? 2 : 1;
        for (let i = 0; i < n; i++) {
            const px = gx + (gw * i) / Math.max(1, n - 1);
            if (i % stepLbl === 0 || i === n - 1) {
                const jNum = comp.tu.curva[i]?.jornada || (i + 1);
                ctx.fillText(`J${jNum}`, px, gy + gh + 54);
            }
        }

        const getBumpPt = (pIdx, jIdx) => ({
            x: gx + (gw * jIdx) / Math.max(1, n - 1),
            y: gy + lanesByPlayer[pIdx][jIdx] * laneH
        });

        // Primero dibujar los 5 rivales con curvas Bézier suaves y gruesas
        players.forEach((pl, pIdx) => {
            if (pl.isMe) return;
            ctx.save();
            ctx.strokeStyle = pl.col;
            ctx.globalAlpha = 0.92;
            ctx.lineWidth = 7;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            for (let j = 0; j < n; j++) {
                const pt = getBumpPt(pIdx, j);
                if (j === 0) ctx.moveTo(pt.x, pt.y);
                else {
                    const prev = getBumpPt(pIdx, j - 1);
                    const midX = (prev.x + pt.x) / 2;
                    ctx.bezierCurveTo(midX, prev.y, midX, pt.y, pt.x, pt.y);
                }
            }
            ctx.stroke();

            for (let j = 0; j < n; j++) {
                const pt = getBumpPt(pIdx, j);
                ctx.fillStyle = pl.col;
                ctx.beginPath(); ctx.arc(pt.x, pt.y, j === n - 1 ? 11 : 7.5, 0, Math.PI * 2); ctx.fill();
            }
            ctx.restore();
        });

        // Dibujar la línea del usuario ("TÚ") por encima con halo oscuro + oro grueso
        const meIdx = 0;
        ctx.save();
        ctx.strokeStyle = '#12041b';
        ctx.lineWidth = 17;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let j = 0; j < n; j++) {
            const pt = getBumpPt(meIdx, j);
            if (j === 0) ctx.moveTo(pt.x, pt.y);
            else {
                const prev = getBumpPt(meIdx, j - 1);
                const midX = (prev.x + pt.x) / 2;
                ctx.bezierCurveTo(midX, prev.y, midX, pt.y, pt.x, pt.y);
            }
        }
        ctx.stroke();

        ctx.shadowColor = 'rgba(243,206,94,0.5)';
        ctx.shadowBlur = 14;
        ctx.strokeStyle = '#f3ce5e';
        ctx.lineWidth = 11;
        ctx.stroke();
        ctx.shadowBlur = 0;

        for (let j = 0; j < n; j++) {
            const pt = getBumpPt(meIdx, j);
            ctx.fillStyle = '#f3ce5e';
            ctx.beginPath(); ctx.arc(pt.x, pt.y, j === n - 1 ? 15 : 10, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#12041b';
            ctx.lineWidth = 3;
            ctx.stroke();
        }
        ctx.restore();

        // Leyenda grande y espaciosa en 2x3 tarjetas abajo (muy legible en móvil)
        const sortedLegend = [...players].sort((a, b) => (b.pts - a.pts) || (a.pos - b.pos));
        const colW = (W - 172) / 2;
        const legY = 1248;
        sortedLegend.slice(0, 6).forEach((entry, idx) => {
            const colIdx = idx % 2;
            const rowIdx = Math.floor(idx / 2);
            const lx = 76 + colIdx * (colW + 20);
            const ly = legY + rowIdx * 102;

            ctx.fillStyle = entry.isMe ? 'rgba(243,206,94,0.18)' : 'rgba(10,3,16,0.78)';
            wrDrawRoundRect(ctx, lx, ly, colW, 84, 20);
            ctx.fill();
            ctx.strokeStyle = entry.isMe ? '#f3ce5e' : 'rgba(255,255,255,0.14)';
            ctx.lineWidth = entry.isMe ? 2.5 : 2;
            ctx.stroke();

            ctx.fillStyle = entry.col;
            ctx.beginPath(); ctx.arc(lx + 28, ly + 42, 10, 0, Math.PI * 2); ctx.fill();

            ctx.textAlign = 'left';
            ctx.fillStyle = entry.isMe ? '#f3ce5e' : '#ffffff';
            drawTextFitted(ctx, `#${entry.pos} ${entry.label}`, lx + 50, ly + 49, colW - 175, 25, `${entry.isMe ? '900' : '800'} "Plus Jakarta Sans", sans-serif`, 16);

            ctx.textAlign = 'right';
            ctx.fillStyle = entry.col;
            ctx.font = '900 24px "Space Grotesk", sans-serif';
            ctx.fillText(`${entry.pts} pts`, lx + colW - 18, ly + 49);
        });

        wrDrawChrome(ctx, W, H, logoImg, 'POSICIONES', slideIdx, totalSlides, false);
        return;
    }

    // ------------------------------------------------------------------
    // SLIDE 2: TU PISTA TALISMÁN (POLIDEPORTIVO + LOCAL VS VISITANTE)
    // ------------------------------------------------------------------
    if (slide.type === 'factor_cancha') {
        const fc = w.factor_cancha || {};
        const casa = fc.casa || { total: 0, hits: 0, pts: 0, pct: 0 };
        const fuera = fc.fuera || { total: 0, hits: 0, pts: 0, pct: 0 };
        const winCasa = fc.prefiere_casa;
        const mejorPab = fc.mejor_pabellon;

        ctx.textAlign = 'left';
        ctx.fillStyle = '#5dade2';
        ctx.font = '900 26px "Space Grotesk", sans-serif';
        ctx.fillText(mejorPab ? 'POLIDEPORTIVO DONDE MÁS SUMAS' : 'TU RENDIMIENTO POR PISTA', 68, 290);

        const pabTitle = mejorPab
            ? String(mejorPab.pabellon).toUpperCase()
            : (winCasa ? 'RINDES MEJOR DE LOCAL' : 'RINDES MEJOR DE VISITANTE');

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 62px "Space Grotesk", sans-serif';
        const pabLines = wrWrapTextLines(ctx, pabTitle, W - 136, 2);
        if (pabLines.length === 1) {
            drawTextFitted(ctx, pabLines[0], 68, 395, W - 136, 72, '900 "Space Grotesk", sans-serif', 36);
        } else {
            drawTextFitted(ctx, pabLines[0], 68, 370, W - 136, 58, '900 "Space Grotesk", sans-serif', 32);
            drawTextFitted(ctx, pabLines[1], 68, 438, W - 136, 58, '900 "Space Grotesk", sans-serif', 32);
        }

        const pabSummaryY = pabLines.length > 1 ? 505 : 465;
        ctx.fillStyle = '#f3ce5e';
        const pabSub = mejorPab
            ? `+${mejorPab.pts} pts · ${mejorPab.pct}% ganador acertado (${mejorPab.hits}/${mejorPab.total} partidos)`
            : (winCasa
                ? `Sumas más de local (${casa.pts} pts · ${casa.pct}% ganadores acertados)`
                : `Sumas más de visitante (${fuera.pts} pts · ${fuera.pct}% ganadores acertados)`);
        drawTextFitted(ctx, pabSub, 68, pabSummaryY, W - 136, 29, '800 "Plus Jakarta Sans", sans-serif', 18);

        ctx.fillStyle = 'rgba(255,255,255,0.82)';
        const fcSub = winCasa
            ? `Sacas ventaja como local (${casa.pts} pts frente a ${fuera.pts} pts como visitante).`
            : `Brillas como visitante (${fuera.pts} pts frente a ${casa.pts} pts como local).`;
        drawTextFitted(ctx, fcSub, 68, pabSummaryY + 46, W - 136, 26, '600 "Plus Jakarta Sans", sans-serif', 18);

        // Barras comparativas Local vs Visitante
        const barsTop = 605;
        drawCard(68, barsTop, W - 136, 440);
        const drawBarRow = (title, pctVal, ptsVal, eqBest, yTop, barCol) => {
            ctx.textAlign = 'left';
            ctx.fillStyle = '#ffffff';
            ctx.font = '900 26px "Space Grotesk", sans-serif';
            ctx.fillText(title, 112, yTop);
            ctx.textAlign = 'right';
            ctx.fillStyle = barCol;
            ctx.font = '900 24px "Space Grotesk", sans-serif';
            ctx.fillText(`${ptsVal} pts · ${pctVal}% acierto`, W - 112, yTop);

            ctx.fillStyle = 'rgba(255,255,255,0.10)';
            wrDrawRoundRect(ctx, 112, yTop + 22, W - 224, 24, 12);
            ctx.fill();
            const fillW = Math.max(24, ((W - 224) * Math.min(100, pctVal)) / 100);
            ctx.fillStyle = barCol;
            wrDrawRoundRect(ctx, 112, yTop + 22, fillW, 24, 12);
            ctx.fill();

            ctx.textAlign = 'left';
            ctx.fillStyle = 'rgba(255,255,255,0.74)';
            const eqTxt = eqBest ? `Mejor equipo aquí: ${eqBest.equipo} (${eqBest.pts} pts)` : 'Sigue sumando en esta condición';
            drawTextFitted(ctx, eqTxt, 112, yTop + 82, W - 224, 23, '600 "Plus Jakarta Sans", sans-serif', 17);
        };

        drawBarRow('COMO LOCAL', casa.pct, casa.pts, casa.mejor_equipo, barsTop + 88, '#2ecc71');
        drawBarRow('COMO VISITANTE', fuera.pct, fuera.pts, fuera.mejor_equipo, barsTop + 278, '#5dade2');

        // Dos tarjetas inferiores: Mejor equipo global + Resultado fetiche
        const row2Y = 1085;
        const halfW = (W - 160) / 2;
        drawCard(68, row2Y, halfW, 300, '#f3ce5e');
        ctx.textAlign = 'left';
        ctx.fillStyle = '#f3ce5e';
        ctx.font = '900 22px "Space Grotesk", sans-serif';
        ctx.fillText('EQUIPO TALISMÁN', 102, row2Y + 64);
        const eqTal = fc.equipo_talisman;
        ctx.fillStyle = '#ffffff';
        drawTextFitted(ctx, eqTal ? eqTal.equipo : 'VCV Club', 102, row2Y + 140, halfW - 64, 34, '900 "Space Grotesk", sans-serif', 20);
        ctx.fillStyle = 'rgba(255,255,255,0.78)';
        ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(eqTal ? `${eqTal.pts} pts sumados` : `${w.total_puntos} pts`, 102, row2Y + 222);

        drawCard(68 + halfW + 24, row2Y, halfW, 300, '#c084fc');
        ctx.fillStyle = '#c084fc';
        ctx.font = '900 22px "Space Grotesk", sans-serif';
        ctx.fillText(w.resultado_fetiche ? 'RESULTADO FETICHE' : 'MEJOR RACHA', 68 + halfW + 58, row2Y + 64);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 70px "Space Grotesk", sans-serif';
        ctx.fillText(w.resultado_fetiche ? w.resultado_fetiche.sets : `${w.mejor_racha}`, 68 + halfW + 58, row2Y + 162);
        ctx.fillStyle = 'rgba(255,255,255,0.78)';
        ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(w.resultado_fetiche ? `Lo pusiste ${w.resultado_fetiche.veces} veces` : 'Aciertos seguidos', 68 + halfW + 58, row2Y + 222);

        // Arquetipo
        drawCard(68, 1425, W - 136, 220, '#f3ce5e', 'rgba(243,206,94,0.12)');
        ctx.fillStyle = '#f3ce5e';
        ctx.font = '900 22px "Space Grotesk", sans-serif';
        ctx.fillText('TU PERFIL DE TEMPORADA', 106, 1490);
        ctx.fillStyle = '#ffffff';
        drawTextFitted(ctx, w.arquetipo.titulo, 106, 1548, W - 212, 34, '900 "Space Grotesk", sans-serif', 22);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        drawTextFitted(ctx, w.arquetipo.subtitulo, 106, 1600, W - 212, 24, '600 "Plus Jakarta Sans", sans-serif', 17);

        wrDrawChrome(ctx, W, H, logoImg, 'PISTA', slideIdx, totalSlides, false);
        return;
    }

    // ------------------------------------------------------------------
    // SLIDE 3: TU RELOJ EN VCV (ANTELACIÓN VS ÚLTIMO MINUTO + PERCENTIL)
    // ------------------------------------------------------------------
    if (slide.type === 'reloj') {
        const r = w.reloj;
        const isLastMin = r.estilo === 'ultimo_minuto';
        const getSecVal = (mins, secs) => (secs !== undefined && secs !== null) ? Math.max(0, Math.round(secs)) : Math.max(0, Math.round((mins || 0) * 60));
        const fmtLead = (mins, secs) => {
            const s = getSecVal(mins, secs);
            if (s >= 86400) {
                const d = Math.floor(s / 86400);
                return `${d} día${d > 1 ? 's' : ''}`;
            }
            if (s >= 3600) return `${Math.floor(s / 3600)} h`;
            if (s >= 60) return `${Math.floor(s / 60)} min`;
            return `${s} seg`;
        };
        const fmtExactBreakdown = (mins, secs) => {
            const s = getSecVal(mins, secs);
            const p2 = (n) => String(n).padStart(2, '0');
            const d = Math.floor(s / 86400);
            const h = Math.floor((s % 86400) / 3600);
            const m = Math.floor((s % 3600) / 60);
            const sec = s % 60;
            if (d >= 1) return `${d}:${p2(h)}:${p2(m)}:${p2(sec)}`;
            if (h >= 1) return `${h}:${p2(m)}:${p2(sec)}`;
            return `${m}:${p2(sec)}`;
        };
        const drawMainWithExact = (mainText, exactText, startX, baseY, maxTotalW, maxFont, accentCol) => {
            let mainSz = maxFont;
            const exactSz = Math.max(24, Math.round(maxFont * 0.42));
            ctx.font = `700 ${exactSz}px "Space Grotesk", sans-serif`;
            const badgePadX = 16;
            const badgeW = ctx.measureText(exactText).width + badgePadX * 2;
            const gap = 18;
            while (mainSz > 28) {
                ctx.font = `900 ${mainSz}px "Space Grotesk", sans-serif`;
                if (ctx.measureText(mainText).width + gap + badgeW <= maxTotalW) break;
                mainSz -= 2;
            }
            ctx.textAlign = 'left';
            ctx.fillStyle = '#ffffff';
            ctx.font = `900 ${mainSz}px "Space Grotesk", sans-serif`;
            ctx.fillText(mainText, startX, baseY);
            const mainW = ctx.measureText(mainText).width;
            const bx = startX + mainW + gap;
            const badgeH = exactSz + 18;
            const by = baseY - badgeH + 6;
            ctx.save();
            wrDrawRoundRect(ctx, bx, by, badgeW, badgeH, 12);
            ctx.fillStyle = 'rgba(255,255,255,0.08)';
            ctx.fill();
            ctx.strokeStyle = accentCol;
            ctx.lineWidth = 1.6;
            ctx.stroke();
            ctx.fillStyle = accentCol;
            ctx.font = `700 ${exactSz}px "Space Grotesk", sans-serif`;
            ctx.textBaseline = 'middle';
            ctx.fillText(exactText, bx + badgePadX, by + badgeH / 2 + 1);
            ctx.restore();
            ctx.textBaseline = 'alphabetic';
        };

        ctx.textAlign = 'left';
        ctx.fillStyle = '#f39c12';
        ctx.font = '900 27px "Space Grotesk", sans-serif';
        ctx.fillText('TU RELOJ EN VCV PLAY', 68, 295);

        ctx.fillStyle = '#ffffff';
        drawTextFitted(ctx, r.titulo.toUpperCase(), 68, 405, W - 136, 78, '900 "Space Grotesk", sans-serif', 44);

        const pctNum = isLastMin ? r.pct_mas_al_limite : r.pct_mas_antelacion;
        ctx.fillStyle = '#f3ce5e';
        ctx.font = '900 165px "Space Grotesk", sans-serif';
        ctx.fillText(`${pctNum}%`, 68, 598);

        ctx.fillStyle = 'rgba(255,255,255,0.90)';
        const pctTxt = isLastMin
            ? `Envías tus pronósticos más cerca de la hora límite que el ${pctNum}% del club.`
            : `Envías tus pronósticos antes (con más antelación) que el ${pctNum}% del club.`;
        drawTextFitted(ctx, pctTxt, 68, 674, W - 136, 30, '700 "Plus Jakarta Sans", sans-serif', 19);

        drawCard(68, 745, W - 136, 275, '#f39c12');
        ctx.fillStyle = '#f39c12';
        ctx.font = '900 24px "Space Grotesk", sans-serif';
        ctx.fillText('TU MEDIA ANTES DEL PITIDO INICIAL', 110, 815);
        drawMainWithExact(fmtLead(r.avg_mins, r.avg_secs), fmtExactBreakdown(r.avg_mins, r.avg_secs), 110, 922, W - 220, 88, '#f3ce5e');
        ctx.fillStyle = 'rgba(255,255,255,0.78)';
        const horaTxt = r.hora_favorita
            ? `Tu hora pico de pronósticos: sobre las ${r.hora_favorita}`
            : 'Calculado con la hora real de cada envío';
        drawTextFitted(ctx, horaTxt, 110, 982, W - 220, 26, '600 "Plus Jakarta Sans", sans-serif', 18);

        if (r.min_lead) {
            drawCard(68, 1060, W - 136, 275, '#2ecc71');
            ctx.fillStyle = '#2ecc71';
            ctx.font = '900 24px "Space Grotesk", sans-serif';
            ctx.fillText('PRONÓSTICO MÁS AL LÍMITE', 110, 1130);
            drawMainWithExact(`A ${fmtLead(r.min_lead.mins, r.min_lead.secs)} del inicio`, fmtExactBreakdown(r.min_lead.mins, r.min_lead.secs), 110, 1218, W - 220, 62, '#2ecc71');
            ctx.fillStyle = 'rgba(255,255,255,0.78)';
            drawTextFitted(ctx, r.min_lead.partido, 110, 1280, W - 220, 27, '600 "Plus Jakarta Sans", sans-serif', 18);
        }

        if (r.max_lead) {
            drawCard(68, 1375, W - 136, 275, '#c084fc');
            ctx.fillStyle = '#c084fc';
            ctx.font = '900 24px "Space Grotesk", sans-serif';
            ctx.fillText('MAYOR ANTELACIÓN', 110, 1445);
            drawMainWithExact(`${fmtLead(r.max_lead.mins, r.max_lead.secs)} antes`, fmtExactBreakdown(r.max_lead.mins, r.max_lead.secs), 110, 1532, W - 220, 60, '#c084fc');
            ctx.fillStyle = 'rgba(255,255,255,0.78)';
            drawTextFitted(ctx, r.max_lead.partido, 110, 1592, W - 220, 27, '600 "Plus Jakarta Sans", sans-serif', 18);
        }

        wrDrawChrome(ctx, W, H, logoImg, 'RELOJ', slideIdx, totalSlides, false);
        return;
    }

    // ------------------------------------------------------------------
    // SLIDE 4: TU ALMA GEMELA EN RESULTADOS
    // ------------------------------------------------------------------
    if (slide.type === 'alma_gemela') {
        const ag = w.alma_gemela;
        const c1x = W / 2 - 74, c2x = W / 2 + 74, cy = 490, cr = 114;
        ctx.save();
        ctx.fillStyle = '#f3ce5e';
        ctx.beginPath(); ctx.arc(c1x, cy, cr, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#12041b';
        ctx.font = '900 58px "Space Grotesk", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('TÚ', c1x, cy + 20);

        ctx.fillStyle = '#e84393';
        ctx.beginPath(); ctx.arc(c2x, cy, cr, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#12041b';
        ctx.lineWidth = 10;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        const initials = String(ag.usuario || 'VC').replace(/^@/, '').slice(0, 2).toUpperCase();
        ctx.fillText(initials, c2x, cy + 20);
        ctx.restore();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#fd79a8';
        ctx.font = '900 30px "Space Grotesk", sans-serif';
        ctx.fillText('ALMA GEMELA', W / 2, 700);

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 185px "Space Grotesk", sans-serif';
        ctx.fillText(`${ag.pct_coincidencia}%`, W / 2, 885);

        ctx.fillStyle = '#f3ce5e';
        drawTextFitted(ctx, `de cercanía media en marcadores con @${ag.usuario}`, W / 2, 970, W - 136, 40, '900 "Space Grotesk", sans-serif', 22);

        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        drawTextFitted(ctx, `Mismo ganador en ${ag.partidos_iguales} de ${ag.partidos_comunes} partidos en común`, W / 2, 1042, W - 136, 28, '600 "Plus Jakarta Sans", sans-serif', 18);

        drawCard(68, 1140, W - 136, 390, '#fd79a8');
        const midX = W / 2;
        ctx.save();
        ctx.strokeStyle = 'rgba(253,121,168,0.28)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(midX, 1180); ctx.lineTo(midX, 1430); ctx.stroke();
        ctx.restore();

        const setsCercanos = Number(ag.sets_cercanos ?? ag.sets_exactos_iguales ?? 0);
        const setsExactos = Number(ag.sets_exactos_iguales ?? 0);
        const hasSetsDif = ag.sets_dif_media !== null && ag.sets_dif_media !== undefined;
        const leftStatMain = hasSetsDif ? `±${ag.sets_dif_media} sets` : (setsExactos > 0 ? `${setsExactos}×` : `${setsCercanos}/${ag.partidos_comunes}`);
        const leftStatLbl = hasSetsDif ? 'DIF. MEDIA EN SETS' : (setsExactos > 0 ? 'SETS EXACTOS IGUALES' : 'MARCADORES A ≤1 SET');
        const leftStatSub = setsExactos > 0
            ? `${setsExactos} exacto${setsExactos === 1 ? '' : 's'} · ${setsCercanos} a ≤1 set`
            : `${setsCercanos} de ${ag.partidos_comunes} a ≤1 set`;

        ctx.textAlign = 'center';
        ctx.fillStyle = '#fd79a8';
        ctx.font = '900 22px "Space Grotesk", sans-serif';
        ctx.fillText(leftStatLbl, (68 + midX) / 2, 1218);
        ctx.fillStyle = '#ffffff';
        drawTextFitted(ctx, leftStatMain, (68 + midX) / 2, 1326, (midX - 68) - 48, 76, '900 "Space Grotesk", sans-serif', 38);
        ctx.fillStyle = 'rgba(255,255,255,0.78)';
        drawTextFitted(ctx, leftStatSub, (68 + midX) / 2, 1396, (midX - 68) - 40, 23, '600 "Plus Jakarta Sans", sans-serif', 16);

        const hasDif = ag.dif_puntos_media !== null && ag.dif_puntos_media !== undefined;
        const rightStatMain = hasDif ? `±${ag.dif_puntos_media} pts` : `${ag.pct_ganador ?? ag.pct_coincidencia}%`;
        const rightStatLbl = hasDif ? 'DIF. MEDIA DE PUNTOS' : 'MISMO GANADOR';
        const rightStatSub = (hasDif && ag.dif_cercanas !== null && ag.dif_cercanas !== undefined)
            ? `${ag.dif_cercanas} part. a ±4 pts entre sí`
            : `En ${ag.partidos_comunes} partidos juntos`;

        ctx.fillStyle = '#f3ce5e';
        ctx.font = '900 22px "Space Grotesk", sans-serif';
        ctx.fillText(rightStatLbl, (midX + W - 68) / 2, 1218);
        ctx.fillStyle = '#ffffff';
        drawTextFitted(ctx, rightStatMain, (midX + W - 68) / 2, 1326, (W - 68 - midX) - 48, 70, '900 "Space Grotesk", sans-serif', 36);
        ctx.fillStyle = 'rgba(255,255,255,0.78)';
        drawTextFitted(ctx, rightStatSub, (midX + W - 68) / 2, 1396, (W - 68 - midX) - 40, 23, '600 "Plus Jakarta Sans", sans-serif', 16);

        ctx.fillStyle = 'rgba(255,255,255,0.68)';
        drawTextFitted(ctx, 'Comparado en marcador de sets y diferencia de puntos', W / 2, 1482, W - 200, 22, '600 "Plus Jakarta Sans", sans-serif', 16);

        wrDrawChrome(ctx, W, H, logoImg, 'ALMA GEMELA', slideIdx, totalSlides, false);
        return;
    }

    // ------------------------------------------------------------------
    // SLIDE 5: PREMIO MVP VALCYL (EXCLUSIVO PARA JUGADORES PREMIADOS)
    // ------------------------------------------------------------------
    if (slide.type === 'mvp_jugador') {
        const mj = w.mvp_jugador;
        // Rayos dorados de foco completo estilo podio MVP
        ctx.save();
        ctx.translate(W / 2, 595);
        for (let a = -2; a <= 2; a++) {
            ctx.save();
            ctx.rotate(a * 0.42);
            const rayG = ctx.createLinearGradient(0, 0, 0, -900);
            rayG.addColorStop(0, 'rgba(243,206,94,0.16)');
            rayG.addColorStop(1, 'rgba(243,206,94,0.03)');
            ctx.fillStyle = rayG;
            ctx.beginPath();
            ctx.moveTo(0, 0); ctx.lineTo(-155, -920); ctx.lineTo(155, -920);
            ctx.closePath(); ctx.fill();
            ctx.restore();
        }
        ctx.restore();

        // Contorno gigante hueco "MVP" detrás del jugador (estilo boceto premiado)
        ctx.save();
        ctx.font = '900 400px "Space Grotesk", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(243,206,94,0.20)';
        ctx.lineWidth = 2.5;
        ctx.strokeText('MVP', W / 2, 745);
        ctx.restore();

        if (imgs.jugadorImg) {
            const jHeroCfg = (typeof window.getJugadorHeroShareConfig === 'function')
                ? window.getJugadorHeroShareConfig(mj && mj.dorsal)
                : { heightScale: 1, centerOffsetRatio: 0 };
            drawImageContainBottomFaded(ctx, imgs.jugadorImg, 50, 260, 980, 690, 0.72, 0.99, {
                fitMode: 'height',
                centerX: W / 2,
                heightScale: jHeroCfg.heightScale,
                centerOffsetRatio: jHeroCfg.centerOffsetRatio,
                fadeLeftX: [0, 72],
                fadeLeftTriggerX: 12,
                fadeRightX: [W - 72, W],
                fadeRightTriggerX: W - 12,
                fadeTopY: [244, 316],
                fadeTopTriggerY: 256
            });
        }

        ctx.textAlign = 'center';
        ctx.fillStyle = '#f3ce5e';
        ctx.font = '900 25px "Space Grotesk", sans-serif';
        ctx.fillText('PREMIO MVP VALCYL EN PISTA', W / 2, 1002);

        ctx.fillStyle = '#ffffff';
        drawTextFitted(ctx, `#${mj.dorsal} ${String(mj.apodo).toUpperCase()}`, W / 2, 1106, W - 152, 98, '900 "Space Grotesk", sans-serif', 44);

        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.font = '600 29px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('Brillaste en Superliga 2 esta temporada y la afición', W / 2, 1174);
        ctx.fillText('te lo reconoció partido tras partido.', W / 2, 1214);

        const bw = (W - 192) / 3;
        const boxes = [
            { val: `${mj.mvp_oficiales}×`, lbl: 'MVP VALCYL', col: '#f3ce5e', highlight: true },
            { val: `${mj.nominaciones}×`, lbl: 'NOMINADO', col: '#c084fc', highlight: false },
            { val: `${mj.votos_totales}`, lbl: 'VOTOS FAN', col: '#2ecc71', highlight: false }
        ];
        boxes.forEach((b, idx) => {
            const bx = 76 + idx * (bw + 20);
            ctx.save();
            if (b.highlight) {
                const hg = ctx.createLinearGradient(bx, 1280, bx, 1485);
                hg.addColorStop(0, 'rgba(243,206,94,0.16)');
                hg.addColorStop(1, 'rgba(18,4,29,0.84)');
                ctx.fillStyle = hg;
            } else {
                ctx.fillStyle = 'rgba(12,4,20,0.78)';
            }
            wrDrawRoundRect(ctx, bx, 1280, bw, 205, 26);
            ctx.fill();
            ctx.strokeStyle = b.highlight ? 'rgba(243,206,94,0.72)' : 'rgba(255,255,255,0.14)';
            ctx.lineWidth = b.highlight ? 2.5 : 2;
            ctx.stroke();
            ctx.fillStyle = b.col;
            ctx.font = '900 70px "Space Grotesk", sans-serif';
            ctx.fillText(b.val, bx + bw / 2, 1384);
            ctx.fillStyle = '#ffffff';
            ctx.font = '800 20px "Space Grotesk", sans-serif';
            ctx.fillText(b.lbl, bx + bw / 2, 1442);
            ctx.restore();
        });

        if (mj.noche_estelar) {
            drawCard(76, 1525, W - 152, 145, '#f3ce5e');
            ctx.textAlign = 'left';
            ctx.fillStyle = '#f3ce5e';
            ctx.font = '900 22px "Space Grotesk", sans-serif';
            ctx.fillText('TU NOCHE ESTELAR MVP VALCYL', 114, 1580);
            ctx.fillStyle = '#ffffff';
            drawTextFitted(ctx, `${mj.noche_estelar.partido} · ${mj.noche_estelar.votos} votos`, 114, 1632, W - 228, 26, '700 "Plus Jakarta Sans", sans-serif', 18);
        }

        wrDrawChrome(ctx, W, H, logoImg, 'EDICIÓN JUGADOR', slideIdx, totalSlides, false);
        return;
    }

    // ------------------------------------------------------------------
    // SLIDE 6: TU MVP FAVORITO (SILUETA LIBRE FUERA DEL CÍRCULO, ESTILO PÓSTER)
    // ------------------------------------------------------------------
    if (slide.type === 'mvp_fan' && w.mvp_fan) {
        const mf = w.mvp_fan;
        const cleanFanApodo = wrCleanMvpName(mf.apodo, mf.dorsal);
        const pctAciertoMvp = mf.total_votos > 0 ? Math.min(100, Math.round((mf.aciertos / mf.total_votos) * 100)) : 0;

        // Dorsal gigante sutil de fondo
        if (mf.dorsal) {
            ctx.save();
            ctx.font = '900 340px "Space Grotesk", sans-serif';
            ctx.textAlign = 'center';
            ctx.strokeStyle = 'rgba(243,206,94,0.10)';
            ctx.lineWidth = 2.5;
            ctx.strokeText(`#${mf.dorsal}`, W / 2, 745);
            ctx.restore();
        }

        // Halo ambiental suave sin círculo recortado ni aro detrás de la silueta
        const cx = W / 2, cy = 580;
        const aura = ctx.createRadialGradient(cx, cy, 40, cx, cy, 340);
        aura.addColorStop(0, 'rgba(168,85,247,0.34)');
        aura.addColorStop(0.55, 'rgba(243,206,94,0.14)');
        aura.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = aura;
        ctx.beginPath(); ctx.arc(cx, cy, 340, 0, Math.PI * 2); ctx.fill();

        // Silueta del jugador sin recortar dentro de ningún círculo, difuminada suavemente en la base y bordes
        if (imgs.fanMvpImg) {
            const fHeroCfg = (typeof window.getJugadorHeroShareConfig === 'function')
                ? window.getJugadorHeroShareConfig(mf && mf.dorsal)
                : { heightScale: 1, centerOffsetRatio: 0 };
            drawImageContainBottomFaded(ctx, imgs.fanMvpImg, 50, 250, 980, 710, 0.72, 0.99, {
                fitMode: 'height',
                centerX: W / 2,
                heightScale: fHeroCfg.heightScale,
                centerOffsetRatio: fHeroCfg.centerOffsetRatio,
                fadeLeftX: [0, 72],
                fadeLeftTriggerX: 12,
                fadeRightX: [W - 72, W],
                fadeRightTriggerX: W - 12,
                fadeTopY: [234, 306],
                fadeTopTriggerY: 246
            });
        } else {
            ctx.fillStyle = '#f3ce5e';
            ctx.font = '900 130px "Space Grotesk", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(mf.dorsal ? `#${mf.dorsal}` : 'MVP', cx, cy + 40);
        }

        ctx.textAlign = 'center';
        ctx.fillStyle = '#f3ce5e';
        ctx.font = '900 25px "Space Grotesk", sans-serif';
        ctx.fillText('TU JUGADOR MÁS VOTADO ESTA TEMPORADA', W / 2, 1002);

        const fanName = ((mf.dorsal ? `#${mf.dorsal} ` : '') + String(cleanFanApodo || '')).trim().toUpperCase();
        ctx.fillStyle = '#ffffff';
        drawTextFitted(ctx, fanName, W / 2, 1106, W - 148, 96, '900 "Space Grotesk", sans-serif', 44);

        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        drawTextFitted(
            ctx,
            `Le votaste ${mf.veces} vec${mf.veces > 1 ? 'es' : 'z'} como MVP del partido y acertaste`,
            W / 2, 1184, W - 148, 30, '700 "Plus Jakarta Sans", sans-serif', 19
        );
        drawTextFitted(
            ctx,
            `${mf.aciertos} de tus ${mf.total_votos} votaciones al MVP Valcyl.`,
            W / 2, 1226, W - 148, 30, '700 "Plus Jakarta Sans", sans-serif', 19
        );

        drawCard(84, 1305, W - 168, 220, null, 'rgba(20,6,34,0.84)');
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(W / 2, 1344); ctx.lineTo(W / 2, 1486); ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#f3ce5e';
        ctx.font = '900 66px "Space Grotesk", sans-serif';
        ctx.fillText(mf.bonus_pts > 0 ? `+${mf.bonus_pts} pts` : `${mf.total_votos}`, W / 2 - (W - 168) / 4, 1412);
        ctx.fillStyle = '#f3ce5e';
        ctx.font = '800 19px "Space Grotesk", sans-serif';
        ctx.fillText(mf.bonus_pts > 0 ? 'BONUS EXTRA POR MVP' : 'VOTOS MVP ENVIADOS', W / 2 - (W - 168) / 4, 1462);

        ctx.fillStyle = '#2ecc71';
        ctx.font = '900 66px "Space Grotesk", sans-serif';
        ctx.fillText(`${pctAciertoMvp}%`, W / 2 + (W - 168) / 4, 1412);
        ctx.fillStyle = '#f3ce5e';
        ctx.font = '800 19px "Space Grotesk", sans-serif';
        ctx.fillText('VOTOS QUE ACERTARON MVP', W / 2 + (W - 168) / 4, 1462);

        wrDrawChrome(ctx, W, H, logoImg, 'OJEADOR MVP', slideIdx, totalSlides, false);
        return;
    }

    // ------------------------------------------------------------------
    // SLIDE 7: VITRINA DE HITOS DE TEMPORADA
    // ------------------------------------------------------------------
    if (slide.type === 'vitrina') {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#f3ce5e';
        ctx.font = '900 27px "Space Grotesk", sans-serif';
        ctx.fillText('TU VITRINA DE TEMPORADA', 76, 295);

        drawCard(76, 345, W - 152, 285, '#c084fc', 'rgba(168,85,247,0.16)');
        ctx.fillStyle = '#c084fc';
        ctx.font = '900 23px "Space Grotesk", sans-serif';
        ctx.fillText('TU PERFIL EN VCV PLAY 2026', 114, 408);
        ctx.fillStyle = '#ffffff';
        drawTextFitted(ctx, w.arquetipo.titulo.toUpperCase(), 114, 482, W - 228, 48, '900 "Space Grotesk", sans-serif', 28);
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.font = '600 25px "Plus Jakarta Sans", sans-serif';
        const vitSubLines = wrWrapTextLines(ctx, w.arquetipo.subtitulo, W - 228, 2);
        vitSubLines.forEach((ln, i) => {
            drawTextFitted(ctx, ln, 114, 540 + i * 36, W - 228, 25, '600 "Plus Jakarta Sans", sans-serif', 17);
        });

        const hitosTop = 690;
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 32px "Space Grotesk", sans-serif';
        ctx.fillText('HITOS DESBLOQUEADOS', 76, hitosTop);

        const hitos = w.hitos || [];
        const hw = (W - 176) / 2;
        hitos.slice(0, 4).forEach((h, idx) => {
            const c = idx % 2, r = Math.floor(idx / 2);
            const hx = 76 + c * (hw + 24);
            const hy = hitosTop + 42 + r * 285;
            drawCard(hx, hy, hw, 255, h.color || '#f3ce5e');
            ctx.fillStyle = h.color || '#f3ce5e';
            drawTextFitted(ctx, h.titulo.toUpperCase(), hx + 38, hy + 112, hw - 76, 33, '900 "Space Grotesk", sans-serif', 20);
            ctx.fillStyle = 'rgba(255,255,255,0.88)';
            drawTextFitted(ctx, h.desc, hx + 38, hy + 172, hw - 76, 26, '600 "Plus Jakarta Sans", sans-serif', 18);
        });

        const secY = 1345;
        drawCard(76, secY, W - 152, 185, '#2ecc71');
        ctx.fillStyle = '#2ecc71';
        ctx.font = '900 22px "Space Grotesk", sans-serif';
        ctx.fillText('BALANCE DE TEMPORADA', 114, secY + 66);
        ctx.fillStyle = '#ffffff';
        drawTextFitted(ctx, `${w.total_porras} pronósticos · ${w.plenos_sets} plenos exactos · ${w.pct_acierto}% de acierto`, 114, secY + 124, W - 228, 25, '600 "Plus Jakarta Sans", sans-serif', 17);

        wrDrawChrome(ctx, W, H, logoImg, 'VITRINA', slideIdx, totalSlides, false);
        return;
    }

    // ------------------------------------------------------------------
    // SLIDE FINAL: PÓSTER RESUMEN COMPARTIBLE VCV WRAPPED
    // ------------------------------------------------------------------
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f3ce5e';
    ctx.font = '900 25px "Space Grotesk", sans-serif';
    ctx.fillText('RESUMEN WRAPPED 2026', 76, 282);

    ctx.fillStyle = '#ffffff';
    drawTextFitted(ctx, `@${String(w.usuario).toUpperCase()}`, 76, 360, 540, 62, '900 "Space Grotesk", sans-serif', 32);

    // Badge Arquetipo con ancho adaptativo + explicación debajo de por qué tiene ese título
    ctx.save();
    const arqLabel = w.arquetipo.titulo.toUpperCase();
    ctx.font = '900 21px "Space Grotesk", sans-serif';
    const arqBadgeW = Math.min(540, Math.max(250, ctx.measureText(arqLabel).width + 54));
    ctx.fillStyle = 'rgba(243,206,94,0.16)';
    wrDrawRoundRect(ctx, 76, 384, arqBadgeW, 44, 22);
    ctx.fill();
    ctx.strokeStyle = '#f3ce5e'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#f3ce5e';
    ctx.textAlign = 'center';
    drawTextFitted(ctx, arqLabel, 76 + arqBadgeW / 2, 413, arqBadgeW - 36, 20, '900 "Space Grotesk", sans-serif', 14);
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(235,222,245,0.86)';
    drawTextFitted(ctx, w.arquetipo.subtitulo, 76, 464, W - 152, 22, '600 "Plus Jakarta Sans", sans-serif', 15);

    const gRank = w.global_rank || {};
    const showTopR = gRank.top_pct && gRank.top_pct <= 28;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f3ce5e';
    ctx.font = '900 72px "Space Grotesk", sans-serif';
    ctx.fillText(showTopR ? `TOP ${gRank.top_pct}%` : (w.mejor_jornada ? `+${w.mejor_jornada.pts}` : `${w.total_puntos}`), W - 76, 355);
    ctx.fillStyle = 'rgba(255,255,255,0.80)';
    ctx.font = '800 18px "Space Grotesk", sans-serif';
    ctx.fillText(showTopR ? `${gRank.pos}º DE ${gRank.total} · ${(gRank.liga || 'GLOBAL').toUpperCase()}` : (w.mejor_jornada ? `RÉCORD J${w.mejor_jornada.jornada}` : 'PUNTOS TEMPORADA'), W - 76, 398);

    const mw = (W - 176) / 2, mh = 262;
    ctx.save();
    const gGold = ctx.createLinearGradient(76, 500, 76 + mw, 500 + mh);
    gGold.addColorStop(0, '#f3ce5e'); gGold.addColorStop(1, '#e69d18');
    ctx.fillStyle = gGold;
    wrDrawRoundRect(ctx, 76, 500, mw, mh, 28);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#12041b';
    ctx.font = '900 22px "Space Grotesk", sans-serif';
    ctx.fillText(w.jornadas_lider > 0 ? 'JORNADAS LÍDER' : 'MEJOR JORNADA', 112, 558);
    ctx.font = '900 72px "Space Grotesk", sans-serif';
    drawTextFitted(ctx, w.jornadas_lider > 0 ? `${w.jornadas_lider}× Nº1` : (w.mejor_jornada ? `+${w.mejor_jornada.pts}` : `${w.total_puntos}`), 112, 652, mw - 72, 72, '900 "Space Grotesk", sans-serif', 38);
    ctx.font = '800 23px "Plus Jakarta Sans", sans-serif';
    drawTextFitted(ctx, `${w.total_puntos} pts acumulados`, 112, 712, mw - 72, 23, '800 "Plus Jakarta Sans", sans-serif', 16);
    ctx.restore();

    drawCard(76 + mw + 24, 500, mw, mh);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#c084fc';
    ctx.font = '900 22px "Space Grotesk", sans-serif';
    ctx.fillText(w.pique ? 'TU PIQUE' : 'MEJOR RACHA', 112 + mw + 24, 558);
    ctx.fillStyle = '#ffffff';
    drawTextFitted(ctx, w.pique ? `@${w.pique.rival}` : `${w.mejor_racha} seguidos`, 112 + mw + 24, 646, mw - 72, 44, '900 "Space Grotesk", sans-serif', 24);
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    drawTextFitted(ctx, w.pique ? `${Math.max(1, w.pique.semanas_cerca)} semanas pegados` : `${w.aciertos_ganador} victorias acertadas`, 112 + mw + 24, 712, mw - 72, 23, '700 "Plus Jakarta Sans", sans-serif', 16);

    drawCard(76, 788, mw, mh);
    const fc = w.factor_cancha || {};
    ctx.fillStyle = '#2ecc71';
    ctx.font = '900 22px "Space Grotesk", sans-serif';
    ctx.fillText(fc.mejor_pabellon ? 'TU POLIDEPORTIVO' : 'EQUIPO TALISMÁN', 112, 846);
    ctx.fillStyle = '#ffffff';
    const tile3Main = fc.mejor_pabellon
        ? fc.mejor_pabellon.pabellon
        : (fc.equipo_talisman ? fc.equipo_talisman.equipo : 'VCV Club');
    ctx.font = '900 27px "Space Grotesk", sans-serif';
    const tile3Lines = wrWrapTextLines(ctx, String(tile3Main).toUpperCase(), mw - 72, 2);
    if (tile3Lines.length <= 1) {
        drawTextFitted(ctx, tile3Lines[0] || String(tile3Main), 112, 924, mw - 72, 30, '900 "Space Grotesk", sans-serif', 20);
    } else {
        drawTextFitted(ctx, tile3Lines[0], 112, 904, mw - 72, 26, '900 "Space Grotesk", sans-serif', 18);
        drawTextFitted(ctx, tile3Lines[1], 112, 940, mw - 72, 26, '900 "Space Grotesk", sans-serif', 18);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.80)';
    drawTextFitted(ctx, fc.prefiere_casa ? `Mejor de local (${fc.casa?.pct || 0}% victorias)` : `Mejor fuera (${fc.fuera?.pct || 0}% victorias)`, 112, 1002, mw - 72, 21, '700 "Plus Jakarta Sans", sans-serif', 15);

    drawCard(76 + mw + 24, 788, mw, mh);
    ctx.fillStyle = w.alma_gemela ? '#fd79a8' : '#f39c12';
    ctx.font = '900 22px "Space Grotesk", sans-serif';
    ctx.fillText(w.alma_gemela ? 'ALMA GEMELA' : (w.reloj ? 'TU RELOJ VCV' : 'ACIERTO / PLENOS'), 112 + mw + 24, 846);
    ctx.fillStyle = '#ffffff';
    const tile4Main = w.alma_gemela
        ? `@${w.alma_gemela.usuario}`
        : (w.reloj ? `${w.reloj.estilo === 'ultimo_minuto' ? w.reloj.pct_mas_al_limite : w.reloj.pct_mas_antelacion}%` : `${w.pct_acierto}%`);
    drawTextFitted(ctx, tile4Main, 112 + mw + 24, 930, mw - 72, 44, '900 "Space Grotesk", sans-serif', 24);
    ctx.fillStyle = 'rgba(255,255,255,0.80)';
    const tile4Sub = w.alma_gemela
        ? `${w.alma_gemela.pct_coincidencia}% afinidad${w.alma_gemela.dif_puntos_media !== null && w.alma_gemela.dif_puntos_media !== undefined ? ` (±${w.alma_gemela.dif_puntos_media} pts)` : ''}`
        : (w.reloj ? (w.reloj.estilo === 'ultimo_minuto' ? 'Más al límite que ese %' : 'Antes que ese % del club') : `${w.pct_acierto}% ganadores acertados`);
    drawTextFitted(ctx, tile4Sub, 112 + mw + 24, 996, mw - 72, 21, '700 "Plus Jakarta Sans", sans-serif', 15);

    const mvpBannerImg = imgs.jugadorImg || imgs.fanMvpImg;
    drawCard(76, 1090, W - 152, 240, '#f3ce5e', 'rgba(168,85,247,0.22)');
    if (mvpBannerImg) {
        ctx.save();
        wrDrawRoundRect(ctx, 106, 1134, 152, 152, 22);
        ctx.clip();
        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        ctx.fillRect(106, 1134, 152, 152);
        drawImageContain(ctx, mvpBannerImg, 106, 1134, 152, 152);
        ctx.restore();
    }
    const mtx = mvpBannerImg ? 288 : 114;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f3ce5e';
    ctx.font = '900 22px "Space Grotesk", sans-serif';
    ctx.fillText(w.mvp_jugador ? 'PREMIOS MVP VALCYL 2026' : 'TU MVP DE LA TEMPORADA', mtx, 1172);
    ctx.fillStyle = '#ffffff';
    const cleanSummaryFan = w.mvp_fan ? wrCleanMvpName(w.mvp_fan.apodo, w.mvp_fan.dorsal) : '';
    const mvpTitleStr = w.mvp_jugador
        ? `${w.mvp_jugador.mvp_oficiales}× MVP Valcyl · ${w.mvp_jugador.votos_totales} votos`
        : (w.mvp_fan ? `#${w.mvp_fan.dorsal || ''} ${cleanSummaryFan} (${w.mvp_fan.veces} votos)`.replace(/^#\s+/, '').trim() : `${w.total_porras} pronósticos · ${w.plenos_sets} plenos exactos`);
    drawTextFitted(ctx, mvpTitleStr, mtx, 1234, W - mtx - 104, 38, '900 "Space Grotesk", sans-serif', 22);
    ctx.fillStyle = 'rgba(255,255,255,0.80)';
    const mvpSubStr = w.mvp_jugador
        ? `${w.mvp_jugador.nominaciones} nominaciones en Superliga 2`
        : (w.mvp_fan ? `Acertaste ${w.mvp_fan.aciertos} ganadores MVP esta temporada` : 'Participa en las votaciones MVP cada jornada');
    drawTextFitted(ctx, mvpSubStr, mtx, 1286, W - mtx - 104, 24, '700 "Plus Jakarta Sans", sans-serif', 16);

    drawCard(76, 1380, W - 152, 225, null, 'rgba(255,255,255,0.06)');
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f3ce5e';
    drawTextFitted(ctx, '¿PODRÁS SUPERARME ESTA TEMPORADA?', W / 2, 1470, W - 210, 29, '900 "Space Grotesk", sans-serif', 20);
    ctx.fillStyle = 'rgba(255,255,255,0.84)';
    drawTextFitted(ctx, 'Envía tus pronósticos cada fin de semana en VCVPLAY.COM', W / 2, 1528, W - 210, 24, '700 "Plus Jakarta Sans", sans-serif', 16);

    wrDrawChrome(ctx, W, H, logoImg, '2026', slideIdx, totalSlides, false);
}

function ensureWrappedLeagueDetails(wrapped, app) {
    if (!wrapped) return wrapped;
    if (wrapped.ligas_detalle && Object.keys(wrapped.ligas_detalle).length > 0) {
        const avail = Array.isArray(wrapped.ligas_disponibles) && wrapped.ligas_disponibles.length > 0
            ? wrapped.ligas_disponibles
            : Object.keys(wrapped.ligas_detalle);
        wrapped.ligas_disponibles = avail;
        if (!wrapped.liga_default || !wrapped.ligas_detalle[wrapped.liga_default]) {
            wrapped.liga_default = avail.includes('Global') ? 'Global' : avail[0];
        }
        return wrapped;
    }

    const a = app || {};
    const usrLow = String(wrapped.usuario || a.usuario || '').trim().toLowerCase();
    const clasifs = a.clasificaciones || {};
    const statsLigas = a.stats_ligas || {};
    const userAllowList = Array.isArray(a.ligas) && a.ligas.length > 0 ? a.ligas : null;

    const avail = [];
    for (const [lName, arr] of Object.entries(clasifs)) {
        if (!Array.isArray(arr) || arr.length === 0) continue;
        if (userAllowList && !userAllowList.includes(lName)) continue;
        const inLiga = arr.some(r => String(r.jugador || '').trim().toLowerCase() === usrLow);
        if (inLiga && !avail.includes(lName)) avail.push(lName);
    }
    if (Array.isArray(wrapped.ligas_rank)) {
        for (const lr of wrapped.ligas_rank) {
            const lName = lr && lr.liga ? String(lr.liga).trim() : '';
            if (!lName) continue;
            if (userAllowList && !userAllowList.includes(lName)) continue;
            if (!avail.includes(lName)) avail.push(lName);
        }
    }
    if (avail.length === 0 && userAllowList) {
        for (const lName of userAllowList) {
            if (lName && !avail.includes(lName)) avail.push(lName);
        }
    }
    if (avail.length === 0 && wrapped.global_rank && wrapped.global_rank.liga) {
        avail.push(wrapped.global_rank.liga);
    }
    if (avail.length === 0) avail.push('Global');
    const globalIdx = avail.indexOf('Global');
    if (globalIdx > 0) {
        avail.splice(globalIdx, 1);
        avail.unshift('Global');
    }

    const detailMap = {};
    const statsKeysByLower = {};
    for (const k of Object.keys(statsLigas)) {
        statsKeysByLower[k.trim().toLowerCase()] = k;
    }

    for (const lName of avail) {
        const arr = Array.isArray(clasifs[lName]) ? clasifs[lName] : [];
        const posFromClasif = arr.findIndex(r => String(r.jugador || '').trim().toLowerCase() === usrLow) + 1;
        const memberLowers = arr.map(r => String(r.jugador || '').trim().toLowerCase()).filter(Boolean);
        if (usrLow && !memberLowers.includes(usrLow)) memberLowers.push(usrLow);

        const weeksSet = new Set();
        for (const uL of memberLowers) {
            const sk = statsKeysByLower[uL];
            const pj = sk && statsLigas[sk] && statsLigas[sk][lName] && statsLigas[sk][lName].porJornada;
            if (pj) Object.keys(pj).forEach(w => weeksSet.add(Number(w)));
        }
        const weeks = Array.from(weeksSet).sort((a, b) => a - b);
        const cumByU = {};
        for (const uL of memberLowers) cumByU[uL] = 0;

        let lJornadasLider = 0;
        let lMejorJornada = null;
        let lSubidaRecord = null;
        let prevPos = null;
        const prox = {};
        const myCurve = [];
        const snap = [];

        for (const w of weeks) {
            let wMax = -1;
            for (const uL of memberLowers) {
                const sk = statsKeysByLower[uL];
                const wp = Number((sk && statsLigas[sk]?.[lName]?.porJornada?.[w]) || 0);
                if (wp > wMax) wMax = wp;
                cumByU[uL] = (cumByU[uL] || 0) + wp;
            }
            const mySk = statsKeysByLower[usrLow];
            const myW = Number((mySk && statsLigas[mySk]?.[lName]?.porJornada?.[w]) || 0);
            if (wMax > 0 && myW === wMax) lJornadasLider++;

            const wSorted = memberLowers
                .map(uL => ({ uL, pts: Number((statsKeysByLower[uL] && statsLigas[statsKeysByLower[uL]]?.[lName]?.porJornada?.[w]) || 0) }))
                .sort((a, b) => (b.pts - a.pts) || (a.uL === usrLow ? -1 : 1));
            const myWPos = wSorted.findIndex(x => x.uL === usrLow) + 1;
            const myWPct = Math.max(1, Math.round((myWPos / (wSorted.length || 1)) * 100));
            if (myW > 0 && (!lMejorJornada || myW > lMejorJornada.pts)) {
                lMejorJornada = { jornada: w, pts: myW, top_pct: myWPct };
            }

            const cumSorted = memberLowers
                .map(uL => ({ uL, pts: cumByU[uL] || 0 }))
                .sort((a, b) => (b.pts - a.pts) || (a.uL === usrLow ? -1 : 1));
            const myCumPos = cumSorted.findIndex(x => x.uL === usrLow) + 1;
            const myC = cumByU[usrLow] || 0;
            myCurve.push({ jornada: w, pts: myC });
            snap.push({ ...cumByU });

            if (prevPos !== null && myCumPos < prevPos) {
                const gain = prevPos - myCumPos;
                if (!lSubidaRecord || gain > lSubidaRecord.puestos) {
                    lSubidaRecord = { jornada: w, puestos: gain, de: prevPos, a: myCumPos };
                }
            }
            prevPos = myCumPos;

            for (let idx = 0; idx < cumSorted.length; idx++) {
                const other = cumSorted[idx];
                if (other.uL === usrLow || other.pts === 0) continue;
                const diff = Math.abs(other.pts - myC);
                if (!prox[other.uL]) prox[other.uL] = { close: 0, sumDiff: 0, cnt: 0 };
                prox[other.uL].cnt++;
                prox[other.uL].sumDiff += diff;
                if (diff <= 10 || Math.abs((idx + 1) - myCumPos) === 1) prox[other.uL].close++;
            }
        }

        let lPique = null;
        let bestP = -1;
        for (const [uL, st] of Object.entries(prox)) {
            const sc = st.close * 100 - st.sumDiff / Math.max(1, st.cnt);
            if (sc > bestP) {
                bestP = sc;
                const dispName = statsKeysByLower[uL] || uL;
                lPique = {
                    rival: dispName,
                    rival_nombre: dispName,
                    semanas_cerca: st.close,
                    diff_final: (cumByU[usrLow] || 0) - (cumByU[uL] || 0),
                    pts_tu: cumByU[usrLow] || 0,
                    pts_rival: cumByU[uL] || 0,
                    curva_tu: myCurve,
                    curva_rival: weeks.map((w, i) => ({ jornada: w, pts: snap[i][uL] || 0 }))
                };
            }
        }

        let lComparativa = null;
        if (weeks.length >= 2) {
            const fStandings = memberLowers
                .map(uL => ({ uL, pts: cumByU[uL] || 0 }))
                .filter(x => x.uL === usrLow || x.pts > 0)
                .sort((a, b) => (b.pts - a.pts) || (a.uL === usrLow ? -1 : 1));
            const myFIdx = fStandings.findIndex(x => x.uL === usrLow);
            const myFPts = cumByU[usrLow] || 0;
            const top5Near = fStandings
                .map((x, idx) => ({ ...x, pos: idx + 1, dist: Math.abs(x.pts - myFPts) + Math.abs(idx - myFIdx) * 0.01 }))
                .filter(x => x.uL !== usrLow)
                .sort((a, b) => a.dist - b.dist)
                .slice(0, 5)
                .sort((a, b) => a.pos - b.pos);
            if (top5Near.length > 0) {
                let adelantamientos = 0;
                for (let i = 1; i < snap.length; i++) {
                    for (const r of top5Near) {
                        const pD = (snap[i - 1][usrLow] || 0) - (snap[i - 1][r.uL] || 0);
                        const cD = (snap[i][usrLow] || 0) - (snap[i][r.uL] || 0);
                        if ((pD < 0 && cD >= 0) || (pD > 0 && cD <= 0)) adelantamientos++;
                    }
                }
                lComparativa = {
                    liga: lName,
                    jornadas: weeks,
                    adelantamientos,
                    tu: { usuario: wrapped.usuario || usrLow, pos: myFIdx + 1, pts: myFPts, curva: myCurve },
                    rivales: top5Near.map(r => {
                        const dispName = statsKeysByLower[r.uL] || r.uL;
                        return {
                            usuario: dispName,
                            nombre_real: dispName,
                            pos: r.pos,
                            pts: r.pts,
                            curva: weeks.map((w, i) => ({ jornada: w, pts: snap[i][r.uL] || 0 }))
                        };
                    })
                };
            }
        }

        const existingLRank = Array.isArray(wrapped.ligas_rank)
            ? wrapped.ligas_rank.find(lr => lr && lr.liga === lName)
            : null;
        const myPts = (posFromClasif > 0 && arr[posFromClasif - 1].puntos !== undefined)
            ? Number(arr[posFromClasif - 1].puntos || 0)
            : (cumByU[usrLow] !== undefined ? cumByU[usrLow] : ((existingLRank && existingLRank.pts) || wrapped.total_puntos || 0));
        const finalPos = posFromClasif > 0 ? posFromClasif : ((existingLRank && existingLRank.pos) || 1);
        const finalTotal = arr.length > 0 ? arr.length : ((existingLRank && existingLRank.total) || 1);
        const finalTopPct = Math.max(1, Math.round((finalPos / finalTotal) * 100));

        detailMap[lName] = {
            liga: lName,
            rank: { liga: lName, pos: finalPos, total: finalTotal, top_pct: finalTopPct, pts: myPts },
            total_puntos: myPts,
            jornadas_lider: weeks.length > 0 ? lJornadasLider : (wrapped.jornadas_lider || 0),
            mejor_jornada: lMejorJornada || (lName === (wrapped.global_rank && wrapped.global_rank.liga) ? wrapped.mejor_jornada : null),
            subida_record: lSubidaRecord || (lName === (wrapped.global_rank && wrapped.global_rank.liga) ? wrapped.subida_record : null),
            pique: lPique || (lName === (wrapped.global_rank && wrapped.global_rank.liga) ? wrapped.pique : null),
            comparativa_cercanos: lComparativa || (lName === (wrapped.global_rank && wrapped.global_rank.liga) ? wrapped.comparativa_cercanos : null)
        };
    }

    const mainLiga = avail.includes('Global') ? 'Global' : avail[0];
    wrapped.ligas_disponibles = avail;
    wrapped.liga_default = mainLiga;
    wrapped.ligas_detalle = detailMap;
    if (detailMap[mainLiga]) {
        const b = detailMap[mainLiga];
        wrapped.global_rank = b.rank;
        wrapped.total_puntos = b.total_puntos;
        wrapped.jornadas_lider = b.jornadas_lider;
        wrapped.mejor_jornada = b.mejor_jornada;
        wrapped.subida_record = b.subida_record;
        wrapped.pique = b.pique;
        wrapped.comparativa_cercanos = b.comparativa_cercanos;
    }
    return wrapped;
}

function getWrappedViewForLeague(w, selectedLiga) {
    if (!w || !selectedLiga || !w.ligas_detalle || !w.ligas_detalle[selectedLiga]) return w;
    const b = w.ligas_detalle[selectedLiga];
    return {
        ...w,
        global_rank: b.rank || w.global_rank,
        total_puntos: b.total_puntos !== undefined ? b.total_puntos : w.total_puntos,
        jornadas_lider: b.jornadas_lider !== undefined ? b.jornadas_lider : w.jornadas_lider,
        mejor_jornada: b.mejor_jornada !== undefined ? b.mejor_jornada : w.mejor_jornada,
        subida_record: b.subida_record !== undefined ? b.subida_record : w.subida_record,
        pique: b.pique !== undefined ? b.pique : w.pique,
        comparativa_cercanos: b.comparativa_cercanos !== undefined ? b.comparativa_cercanos : w.comparativa_cercanos
    };
}

function buildWrappedSlidesList(w) {
    const slides = [
        { type: 'intro', accent: '#f3ce5e' },
        { type: 'ranking', accent: '#f3ce5e', bgTop: '#27073c' }
    ];
    const hasAnyEvo = Boolean(
        (w.comparativa_cercanos && Array.isArray(w.comparativa_cercanos.rivales) && w.comparativa_cercanos.rivales.length > 0) ||
        (w.ligas_detalle && Object.values(w.ligas_detalle).some(b => b && b.comparativa_cercanos && Array.isArray(b.comparativa_cercanos.rivales) && b.comparativa_cercanos.rivales.length > 0))
    );
    if (hasAnyEvo) {
        slides.push({ type: 'evolucion', accent: '#c084fc', bgTop: '#1e0836' });
    }
    slides.push({ type: 'factor_cancha', accent: '#5dade2', bgTop: '#0b2438' });
    if (w.reloj) {
        slides.push({ type: 'reloj', accent: '#f39c12', bgTop: '#2b1408' });
    }
    if (w.alma_gemela) {
        slides.push({ type: 'alma_gemela', accent: '#fd79a8', bgTop: '#450e3d' });
    }
    if (w.mvp_jugador) {
        slides.push({ type: 'mvp_jugador', accent: '#f3ce5e', bgTop: '#3c105e' });
    }
    if (w.mvp_fan) {
        slides.push({ type: 'mvp_fan', accent: '#f3ce5e', bgTop: '#240738' });
    }
    slides.push({ type: 'vitrina', accent: '#f3ce5e', bgTop: '#251506' });
    slides.push({ type: 'resumen', accent: '#f3ce5e', bgTop: '#210733' });
    return slides;
}

window.abrirWrapped2026 = async function() {
    if (!window.isWrapped2026Released()) return;
    const modal = document.getElementById('wrapped2026Modal');
    const loading = document.getElementById('wrapped2026Loading');
    const shell = document.getElementById('wrapped2026Shell');
    const stage = document.getElementById('wrapped2026Stage');
    if (!modal) return;

    modal.style.display = 'flex';
    if (loading) loading.style.display = 'flex';
    if (shell) shell.style.display = 'none';
    if (stage) stage.style.display = 'none';
    if (typeof window.vcvHaptic === 'function') window.vcvHaptic('light');

    let wrapped = null;
    try {
        const res = await fetchSeguro(scriptURL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'get_wrapped_2026',
                usuario: typeof currentUser !== 'undefined' ? currentUser : '',
                password: typeof currentPassword !== 'undefined' ? currentPassword : ''
            }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        });
        const data = await res.json();
        if (data && data.status === 'success' && data.wrapped) {
            wrapped = data.wrapped;
            try {
                const uLow = String(wrapped.usuario || '').trim().toLowerCase();
                if (uLow) localStorage.setItem(`vcv_wrapped_2026_snap_v${window.WRAPPED_2026_CLIENT_SNAP_VERSION}_${uLow}`, JSON.stringify(wrapped));
            } catch (_) {}
        }
    } catch (_) {}

    if (!wrapped) {
        wrapped = buildClientWrappedFallback(window.appData);
    }
    if (!wrapped) {
        modal.style.display = 'none';
        if (typeof mostrarToast === 'function') mostrarToast('⚠️ Inicia sesión para ver tu Wrapped 2026.');
        return;
    }

    ensureWrappedLeagueDetails(wrapped, window.appData);
    const ligasDisponibles = Array.isArray(wrapped.ligas_disponibles) && wrapped.ligas_disponibles.length > 0
        ? wrapped.ligas_disponibles
        : Object.keys(wrapped.ligas_detalle || {});
    const selectedLiga = (wrapped.liga_default && ligasDisponibles.includes(wrapped.liga_default))
        ? wrapped.liga_default
        : (ligasDisponibles[0] || 'Global');

    const ligaSelect = document.getElementById('wrapped2026LigaSelect');
    if (ligaSelect) {
        ligaSelect.innerHTML = '';
        ligasDisponibles.forEach(lName => {
            const opt = document.createElement('option');
            opt.value = lName;
            opt.textContent = lName;
            ligaSelect.appendChild(opt);
        });
        ligaSelect.value = selectedLiga;
    }

    const logoImg = await cargarImagenCanvas('files/images/logo_vcv_circle.png');
    const jugImg = (wrapped.mvp_jugador && wrapped.mvp_jugador.dorsal)
        ? await cargarImagenCanvas(`files/images/jugadores/dorsal_${wrapped.mvp_jugador.dorsal}.png`)
        : null;
    const fanImg = (wrapped.mvp_fan && wrapped.mvp_fan.dorsal)
        ? await cargarImagenCanvas(`files/images/jugadores/dorsal_${wrapped.mvp_fan.dorsal}.png`)
        : null;

    window._wrappedState = {
        data: wrapped,
        slides: buildWrappedSlidesList(wrapped),
        index: 0,
        selectedLiga,
        ligasDisponibles,
        canvases: {},
        images: { logoImg, jugadorImg: jugImg, fanMvpImg: fanImg }
    };

    if (loading) loading.style.display = 'none';
    if (shell) shell.style.display = 'flex';
    if (stage) stage.style.display = 'flex';
    await window.renderCurrentWrappedSlide();
};

window.cerrarWrapped2026 = function() {
    const modal = document.getElementById('wrapped2026Modal');
    if (modal) modal.style.display = 'none';
};

window.renderCurrentWrappedSlide = async function() {
    const st = window._wrappedState;
    const canvas = document.getElementById('wrapped2026Canvas');
    const progWrap = document.getElementById('wrapped2026Progress');
    const prevBtn = document.getElementById('btnWrappedPrev');
    const nextBtn = document.getElementById('btnWrappedNext');
    if (!st || !canvas || !st.slides.length) return;

    const myIdx = st.index;
    const slide = st.slides[myIdx];
    const isLeagueSlide = Boolean(slide && (slide.type === 'ranking' || slide.type === 'evolucion' || slide.type === 'resumen'));
    const ligaBar = document.getElementById('wrapped2026LigaBar');
    const ligaSelect = document.getElementById('wrapped2026LigaSelect');
    const hasMultiLeagues = Array.isArray(st.ligasDisponibles) && st.ligasDisponibles.length > 1;
    if (ligaBar) {
        if (!hasMultiLeagues) {
            ligaBar.style.display = 'none';
        } else {
            ligaBar.style.display = 'inline-flex';
            ligaBar.style.visibility = isLeagueSlide ? 'visible' : 'hidden';
            ligaBar.style.opacity = isLeagueSlide ? '1' : '0';
            ligaBar.style.pointerEvents = isLeagueSlide ? 'auto' : 'none';
        }
    }
    if (ligaSelect && st.selectedLiga) {
        ligaSelect.value = st.selectedLiga;
    }

    window._wrappedRenderToken = (window._wrappedRenderToken || 0) + 1;
    const myToken = window._wrappedRenderToken;

    if (progWrap) {
        progWrap.innerHTML = st.slides.map((_, i) =>
            `<button type="button" onclick="event.stopPropagation(); window.irASlideWrapped(${i})" aria-label="Slide ${i + 1}" style="flex:1; height:4px; border:none; padding:0; border-radius:99px; cursor:pointer; background:${i < myIdx ? '#f3ce5e' : (i === myIdx ? '#ffffff' : 'rgba(255,255,255,0.24)')};"></button>`
        ).join('');
    }
    if (prevBtn) {
        prevBtn.style.opacity = myIdx > 0 ? '0.94' : '0.22';
        prevBtn.style.pointerEvents = myIdx > 0 ? 'auto' : 'none';
    }
    if (nextBtn) {
        nextBtn.style.opacity = myIdx < st.slides.length - 1 ? '0.94' : '0.22';
        nextBtn.style.pointerEvents = myIdx < st.slides.length - 1 ? 'auto' : 'none';
    }

    const cacheKey = isLeagueSlide ? `${myIdx}::${st.selectedLiga || ''}` : String(myIdx);

    // Si ya se renderizó este slide, pintarlo al instante desde caché offscreen
    if (st.canvases && st.canvases[cacheKey]) {
        canvas.width = 1080;
        canvas.height = 1920;
        canvas.getContext('2d').drawImage(st.canvases[cacheKey], 0, 0);
        return;
    }

    const slideData = isLeagueSlide ? getWrappedViewForLeague(st.data, st.selectedLiga) : st.data;

    // Renderizar en canvas offscreen para evitar condiciones de carrera si el usuario pulsa rápido
    const offCanvas = document.createElement('canvas');
    await renderWrappedSlideToCanvas(offCanvas, slide, slideData, myIdx, st.slides.length, st.images);
    if (!st.canvases) st.canvases = {};
    st.canvases[cacheKey] = offCanvas;
    if (myToken !== window._wrappedRenderToken || st.index !== myIdx) return;

    canvas.width = 1080;
    canvas.height = 1920;
    canvas.getContext('2d').drawImage(offCanvas, 0, 0);
};

window.cambiarLigaWrapped = function(ligaName) {
    const st = window._wrappedState;
    if (!st || !Array.isArray(st.ligasDisponibles) || !st.ligasDisponibles.includes(ligaName)) return;
    st.selectedLiga = ligaName;
    if (typeof window.vcvHaptic === 'function') window.vcvHaptic('light');
    void window.renderCurrentWrappedSlide();
};

window.irASlideWrapped = function(idx) {
    const st = window._wrappedState;
    if (!st || !st.slides.length) return;
    st.index = Math.max(0, Math.min(st.slides.length - 1, idx));
    if (typeof window.vcvHaptic === 'function') window.vcvHaptic('light');
    void window.renderCurrentWrappedSlide();
};

window.navegarWrappedSlide = function(delta) {
    const st = window._wrappedState;
    if (!st || !st.slides.length) return;
    const nextIdx = st.index + delta;
    if (nextIdx < 0 || nextIdx >= st.slides.length) return;
    st.index = nextIdx;
    if (typeof window.vcvHaptic === 'function') window.vcvHaptic('light');
    void window.renderCurrentWrappedSlide();
};

window.compartirSlideWrapped = async function() {
    const canvas = document.getElementById('wrapped2026Canvas');
    if (!canvas) return;
    const st = window._wrappedState;
    const slideType = (st && st.slides[st.index]) ? st.slides[st.index].type : 'wrapped';
    const fileName = `VCV_Wrapped_2026_${slideType}.png`;

    canvas.toBlob(async (blob) => {
        if (!blob) return;
        const file = new File([blob], fileName, { type: 'image/png' });
        if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
            try {
                await navigator.share({
                    title: 'Mi VCV Play Wrapped',
                    text: 'Mi resumen de la temporada en VCV Play (vcvplay.com)',
                    files: [file]
                });
                return;
            } catch (err) {
                if (err && err.name === 'AbortError') return;
            }
        }
        window.descargarSlideWrapped();
    }, 'image/png');
};

window.descargarSlideWrapped = function() {
    const canvas = document.getElementById('wrapped2026Canvas');
    if (!canvas) return;
    const st = window._wrappedState;
    const slideType = (st && st.slides[st.index]) ? st.slides[st.index].type : 'wrapped';
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `VCV_Wrapped_2026_${slideType}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (typeof mostrarToast === 'function') mostrarToast('✅ Imagen guardada en PNG (1080×1920)');
};

// Teclado y swipe táctil dentro del visor Wrapped
document.addEventListener('keydown', function(e) {
    const modal = document.getElementById('wrapped2026Modal');
    if (!modal || modal.style.display === 'none') return;
    if (e.key === 'ArrowRight') window.navegarWrappedSlide(1);
    else if (e.key === 'ArrowLeft') window.navegarWrappedSlide(-1);
    else if (e.key === 'Escape') window.cerrarWrapped2026();
});

(function initWrappedSwipeAndTap() {
    let startX = 0;
    let startY = 0;
    document.addEventListener('touchstart', function(e) {
        if (!e.target || e.target.id !== 'wrapped2026Canvas') return;
        const t = e.changedTouches && e.changedTouches[0];
        startX = t ? t.clientX : 0;
        startY = t ? t.clientY : 0;
    }, { passive: true });
    document.addEventListener('touchend', function(e) {
        if (!e.target || e.target.id !== 'wrapped2026Canvas' || !startX) return;
        const t = e.changedTouches && e.changedTouches[0];
        const endX = t ? t.clientX : 0;
        const diff = endX - startX;
        startX = 0;
        startY = 0;
        if (Math.abs(diff) > 40) {
            window.navegarWrappedSlide(diff < 0 ? 1 : -1);
        }
    }, { passive: true });
    document.addEventListener('click', function(e) {
        const canvas = document.getElementById('wrapped2026Canvas');
        if (!canvas || e.target !== canvas) return;
        const modal = document.getElementById('wrapped2026Modal');
        if (!modal || modal.style.display === 'none') return;
        const rect = canvas.getBoundingClientRect();
        const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
        if (relX < 0.30) window.navegarWrappedSlide(-1);
        else if (relX > 0.70) window.navegarWrappedSlide(1);
    });
})();
