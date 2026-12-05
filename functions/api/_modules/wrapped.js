// ============================================================================
// Módulo VCV Play Wrapped 2026
// Calcula estadísticas anuales 2026 positivas y adaptativas desde D1
// ============================================================================

import { jsonResponse, parseReglasPuntuacion, deduplicateEntityRows } from './shared.js';
import { extractMvpDorsal, isSameMvpPlayer, buildMvpVotesRecuento } from './mvp.js';
import { formatMatch } from './matches.js';

function parsePorraTimestampMs(rawTs) {
    if (rawTs === null || rawTs === undefined || rawTs === '') return null;
    if (typeof rawTs === 'number' && !isNaN(rawTs) && rawTs > 1e11) return rawTs;
    const s = String(rawTs).trim();
    if (/^\d{12,15}$/.test(s)) return parseInt(s, 10);

    // Formato es-ES: "2/10/2026, 18:30:12" o "02/10/2026 18:30"
    const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[,\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (m) {
        const day = parseInt(m[1], 10);
        const month = parseInt(m[2], 10);
        const year = parseInt(m[3], 10);
        const hh = m[4] ? parseInt(m[4], 10) : 12;
        const mm = m[5] ? parseInt(m[5], 10) : 0;
        const ss = m[6] ? parseInt(m[6], 10) : 0;
        // Aproximación segura CEST (+2) abr-oct, CET (+1) nov-mar en Europe/Madrid
        const offsetHours = (month >= 4 && month <= 10) ? 2 : 1;
        return Date.UTC(year, month - 1, day, hh - offsetHours, mm, ss);
    }

    const parsed = Date.parse(s);
    return isNaN(parsed) ? null : parsed;
}

function getMadridYear(ts) {
    if (!ts || isNaN(ts)) return null;
    try {
        const yr = parseInt(new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Madrid', year: 'numeric' }).format(new Date(ts)), 10);
        return isNaN(yr) ? new Date(ts).getFullYear() : yr;
    } catch (_) {
        return new Date(ts).getFullYear();
    }
}

function getMadridHourAndDay(ts) {
    if (!ts || isNaN(ts)) return { hour: null, dayName: null };
    try {
        const d = new Date(ts);
        const hour = parseInt(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', hour12: false }).format(d), 10);
        const wd = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', weekday: 'long' }).format(d);
        return {
            hour: isNaN(hour) ? d.getHours() : hour,
            dayName: wd ? wd.charAt(0).toUpperCase() + wd.slice(1) : null
        };
    } catch (_) {
        return { hour: null, dayName: null };
    }
}

const WRAPPED_2026_RELEASE_TS = Date.parse('2026-12-03T10:00:00+01:00');
const WRAPPED_2026_FREEZE_TS = Date.parse('2026-12-02T23:59:59+01:00');
const WRAPPED_2026_BANNER_EXPIRY_MS = 14 * 24 * 60 * 60 * 1000;
const WRAPPED_2026_SNAPSHOT_VERSION = 11;

export async function handleWrapped2026(ctx) {
    const { db, usuario, getAuthUser } = ctx;
    const authUser = await getAuthUser();
    if (!authUser) {
        return jsonResponse({ status: 'error', message: 'Credenciales incorrectas' }, 401);
    }
    if (Date.now() < WRAPPED_2026_RELEASE_TS) {
        return jsonResponse({
            status: 'error',
            locked: true,
            release_ts: WRAPPED_2026_RELEASE_TS,
            message: 'Tu VCV Play Wrapped 2026 estará disponible hoy a las 10:00.'
        }, 403);
    }
    const canonicalUser = authUser.Usuario || usuario;
    const canonicalLower = canonicalUser.toLowerCase();

    // Devolver snapshot congelado si ya fue guardado en D1 (no se actualiza tras el corte)
    await db.prepare(
        'CREATE TABLE IF NOT EXISTS "Wrapped_2026_Snapshots" ("usuario" TEXT PRIMARY KEY, "version" INTEGER NOT NULL, "data_json" TEXT NOT NULL, "created_at" INTEGER NOT NULL)'
    ).run().catch(() => {});

    const existingSnap = await db.prepare(
        'SELECT "version", "data_json", "created_at" FROM "Wrapped_2026_Snapshots" WHERE lower("usuario") = lower(?)'
    ).bind(canonicalLower).first().catch(() => null);

    if (existingSnap && Number(existingSnap.version) === WRAPPED_2026_SNAPSHOT_VERSION && existingSnap.data_json) {
        try {
            return jsonResponse({
                status: 'success',
                frozen: true,
                frozen_at: existingSnap.created_at,
                freeze_cutoff_ts: WRAPPED_2026_FREEZE_TS,
                banner_expires_ts: WRAPPED_2026_RELEASE_TS + WRAPPED_2026_BANNER_EXPIRY_MS,
                wrapped: JSON.parse(existingSnap.data_json)
            });
        } catch (_) {}
    }

    const [
        ajustesRes,
        resOfRes,
        porrasRes,
        mvpVotosRes,
        ligasRes,
        ligasEqRes,
        reglasRes,
        plantillaRes,
        usuariosRes,
        insigniasRes
    ] = await Promise.all([
        db.prepare('SELECT * FROM "Ajustes" ORDER BY "timestamp" ASC').all(),
        db.prepare('SELECT * FROM "Resultados_Oficiales"').all(),
        db.prepare('SELECT "Timestamp", "Usuario", "ID Partido", "Sets", "Puntos Dif", "a favor o en contra del local" FROM "Porras"').all(),
        db.prepare('SELECT id_partido, usuario, jugador FROM "MVP_Votos"').all().catch(() => ({ results: [] })),
        db.prepare('SELECT * FROM "Ligas"').all(),
        db.prepare('SELECT * FROM "Ligas_Equipos"').all(),
        db.prepare('SELECT "Regla", "Puntos" FROM "Reglas_Puntuacion"').all(),
        db.prepare('SELECT id, dorsal, nombre, apodo, posicion, usuario FROM "Plantilla_Superliga_2_Masc" ORDER BY dorsal ASC').all()
            .catch(async () => db.prepare('SELECT dorsal, nombre, apodo, posicion, usuario FROM "Plantilla_Superliga_2_Masc" ORDER BY dorsal ASC').all().catch(() => ({ results: [] }))),
        db.prepare('SELECT "Usuario", "Nombre Real" FROM "Usuarios"').all(),
        db.prepare('SELECT "Usuario", "Verificado", "Equipo_Club", "Admin Web", "Directiva / Staff", "Entrenador de", "Jugador de", "Exjugador", "Custom_Badge", "Custom_Desc" FROM "Insignias"').all().catch(() => ({ results: [] }))
    ]);

    const { ptsSets, ptsGanador, ptsDiffExacta, maxDistancia, pctMvp } = parseReglasPuntuacion(reglasRes.results || []);

    const resMap = {};
    for (const r of (resOfRes.results || [])) {
        resMap[r['ID Partido']] = r;
    }

    const partidos = (ajustesRes.results || []).map(row => formatMatch(row, resMap, null, true));
    const mapPartidos = {};
    for (const p of partidos) mapPartidos[p.id_partido] = p;

    // Congelar solo partidos disputados hasta la última jornada de hoy (<= WRAPPED_2026_FREEZE_TS)
    const isMatch2026 = (p) => {
        if (!p) return false;
        if (p.timestamp) {
            return p.timestamp <= WRAPPED_2026_FREEZE_TS && getMadridYear(p.timestamp) === 2026;
        }
        return Boolean(p.oficial_sets);
    };

    const userNombreMap = {};
    for (const u of (usuariosRes.results || [])) {
        if (u.Usuario) userNombreMap[String(u.Usuario).toLowerCase()] = u['Nombre Real'] || u.Usuario;
    }

    const verificadoMap = {};
    let myInsigniaRow = null;
    for (const ins of (insigniasRes.results || [])) {
        if (!ins.Usuario) continue;
        const uLow = String(ins.Usuario).toLowerCase();
        verificadoMap[uLow] = ins.Verificado || 'APROBADO';
        if (uLow === canonicalLower) myInsigniaRow = ins;
    }

    // Club teams (para identificar victorias del VCV vs rival)
    const clubTeamsSet = new Set([
        'Universidad de Valladolid VCV',
        'VALCYL VCV',
        'Valladolid CV Vacceas',
        'VCV Maria Molina',
        'VCV Meseta',
        'VCV Valladolid'
    ]);
    for (const le of (ligasEqRes.results || [])) {
        if (le.Equipo && (String(le.Liga || '').toLowerCase().includes('vcv') || String(le.Equipo).toLowerCase().includes('vcv') || String(le.Equipo).toLowerCase().includes('valladolid'))) {
            clubTeamsSet.add(le.Equipo);
        }
    }

    const { rows: allLigasRows } = deduplicateEntityRows(ligasRes.results || [], 'Jugador', usuariosRes.results || []);
    const allLigaNames = allLigasRows.length > 0
        ? Object.keys(allLigasRows[0]).filter(k => k !== 'Jugador' && k !== 'id')
        : ['Global'];

    const myLigas = [];
    const ligaUsersMap = {};
    for (const lName of allLigaNames) ligaUsersMap[lName] = new Set();

    for (const row of allLigasRows) {
        const uLow = String(row.Jugador || '').trim().toLowerCase();
        if (!uLow) continue;
        if (verificadoMap[uLow] === 'PENDIENTE' && uLow !== canonicalLower) continue;
        for (const lName of allLigaNames) {
            if (row[lName] && String(row[lName]).toUpperCase() === 'X') {
                ligaUsersMap[lName].add(uLow);
                if (uLow === canonicalLower && !myLigas.includes(lName)) {
                    myLigas.push(lName);
                }
            }
        }
    }
    if (myLigas.length === 0) myLigas.push('Global');

    const ligasMap = {};
    for (const row of (ligasEqRes.results || [])) {
        const lName = row.Liga;
        if (!lName) continue;
        const eqSet = new Set();
        for (const col in row) {
            if (col !== 'Liga' && col !== 'id' && row[col] && String(row[col]).trim().toUpperCase() === 'X') {
                eqSet.add(col);
            }
        }
        ligasMap[lName] = eqSet;
    }
    const matchBelongsToLiga = (p, lName) => {
        const eqSet = ligasMap[lName];
        if (!eqSet || eqSet.size === 0) return true;
        return eqSet.has(p.equipo_local) || eqSet.has(p.rival);
    };

    // MVP votes lookup
    const userMvpVotes = {};
    for (const v of (mvpVotosRes.results || [])) {
        if (!v.id_partido || !v.usuario) continue;
        userMvpVotes[`${v.id_partido}_${String(v.usuario).trim().toLowerCase()}`] = v.jugador;
    }

    const getWeekNum = (p) => {
        const BASE_SEASON_TS = 1790892000000;
        const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
        if (p.timestamp && p.timestamp >= BASE_SEASON_TS) {
            return Math.floor((p.timestamp - BASE_SEASON_TS) / ONE_WEEK_MS) + 1;
        }
        return parseInt(p.ronda_global, 10) || parseInt(p.jornada_eq, 10) || 1;
    };

    const scorePorra = (pr, p) => {
        if (!p || !p.oficial_sets || !p.oficial_parciales || !pr.Sets) return null;
        const oSets = String(p.oficial_sets).split('-');
        const uSets = String(pr.Sets).split('-');
        if (oSets.length !== 2 || uSets.length !== 2) return null;

        const oLocalWin = parseInt(oSets[0], 10) > parseInt(oSets[1], 10);
        const uLocalWin = parseInt(uSets[0], 10) > parseInt(uSets[1], 10);
        const isExactSets = pr.Sets === p.oficial_sets;
        const isWinCorrect = uLocalWin === oLocalWin;

        let pts = 0;
        if (isWinCorrect) pts += ptsGanador;
        if (isExactSets) pts += ptsSets;

        let oDiff = 0;
        for (const sp of String(p.oficial_parciales).split(',')) {
            const nums = sp.split('-');
            if (nums.length === 2) oDiff += (parseInt(nums[0], 10) - parseInt(nums[1], 10));
        }
        let uDiff = parseInt(pr['Puntos Dif'], 10) || 0;
        if (pr['a favor o en contra del local'] === 'En contra') uDiff = -uDiff;
        const dist = Math.abs(oDiff - uDiff);
        if (dist === 0) pts += ptsDiffExacta;
        else if (maxDistancia > 0 && dist < maxDistancia) {
            pts += Math.round(ptsDiffExacta * ((maxDistancia - dist) / maxDistancia));
        }

        const uLow = String(pr.Usuario || '').trim().toLowerCase();
        let bonusMvpPts = 0;
        let hitMvp = false;
        if (p.mvp_oficial && pts > 0 && pctMvp > 0) {
            const vote = userMvpVotes[`${p.id_partido}_${uLow}`];
            if (vote && isSameMvpPlayer(p.mvp_oficial, vote)) {
                bonusMvpPts = Math.ceil(pts * (pctMvp / 100));
                pts += bonusMvpPts;
                hitMvp = true;
            }
        }
        return { pts, isWinCorrect, isExactSets, dist, bonusMvpPts, hitMvp, uSets, uLocalWin };
    };

    // Agregar todas las porras de 2026 por usuario
    const allPorras = porrasRes.results || [];
    const userLeadStats = {}; // para percentil de antelación / último minuto
    const userPredsByMatch = {}; // { uLow: { id_partido: { sets, uLocalWin } } }
    const userWeekPts = {}; // { uLow: { weekNum: pts } }
    const userTotalPts = {};
    const ligaUserWeekPts = {};
    const ligaUserTotalPts = {};
    for (const lName of myLigas) {
        ligaUserWeekPts[lName] = {};
        ligaUserTotalPts[lName] = {};
    }
    const allUserStats = {}; // estadísticas comparativas de todo el club para equilibrar arquetipos
    const ensureUserTrait = (uLow) => {
        if (!allUserStats[uLow]) {
            allUserStats[uLow] = {
                totalPorras: 0,
                scored: 0,
                winHits: 0,
                exactSets: 0,
                nearExactDiffs: 0,
                fiveSetHits: 0,
                fiveSetTotal: 0,
                vcvFavPicks: 0,
                vcvClubTotal: 0,
                mvpHits: 0,
                mvpVotes: 0
            };
        }
        return allUserStats[uLow];
    };
    const myMatchLogs = [];
    const setFreq = {};
    const myHourFreq = {};
    const teamStats = {}; // equipo club -> { total, hits, pts, homeTotal, homeHits, homePts, awayTotal, awayHits, awayPts }
    const pabellonStats = {}; // polideportivo -> { pabellon, total, hits, pts }
    const dayStats = {}; // weekday -> { total, pts }

    let myTotalPorras = 0;
    let myScoredMatches = 0;
    let myWinHits = 0;
    let myExactSets = 0;
    let myNearExactDiffs = 0;
    let myFiveSetHits = 0;
    let myFiveSetTotal = 0;
    let myVcvFavPicks = 0;
    let myVcvClubTotal = 0;
    let myLeadSumMins = 0;
    let myLeadSumSecs = 0;
    let myLeadCount = 0;
    let myMinLead = null;
    let myMaxLead = null;
    let myHomeStats = { total: 0, hits: 0, pts: 0 };
    let myAwayStats = { total: 0, hits: 0, pts: 0 };

    for (const pr of allPorras) {
        const uLow = String(pr.Usuario || '').trim().toLowerCase();
        const p = mapPartidos[pr['ID Partido']];
        if (!uLow || !p || !isMatch2026(p)) continue;

        const pTs = parsePorraTimestampMs(pr.Timestamp);
        if (pTs && pTs > WRAPPED_2026_FREEZE_TS) continue;

        if (!userPredsByMatch[uLow]) userPredsByMatch[uLow] = {};
        const uSetsParts = String(pr.Sets || '').split('-');
        const setsL = uSetsParts.length === 2 ? (parseInt(uSetsParts[0], 10) || 0) : null;
        const setsV = uSetsParts.length === 2 ? (parseInt(uSetsParts[1], 10) || 0) : null;
        const uLocalWinPred = setsL !== null && setsV !== null ? (setsL > setsV) : null;
        let signedDiff = parseInt(pr['Puntos Dif'], 10);
        if (!Number.isNaN(signedDiff)) {
            if (pr['a favor o en contra del local'] === 'En contra') signedDiff = -signedDiff;
        } else {
            signedDiff = null;
        }
        userPredsByMatch[uLow][p.id_partido] = { sets: pr.Sets, setsL, setsV, uLocalWin: uLocalWinPred, signedDiff };

        // Antelación del envío respecto al inicio oficial (guardando precisión exacta en segundos)
        if (pTs && p.timestamp) {
            const diffSec = Math.round((p.timestamp - pTs) / 1000);
            if (diffSec >= -300 && diffSec <= 21 * 24 * 3600) {
                const safeSec = Math.max(1, diffSec);
                const safeMin = Math.max(1, Math.round(safeSec / 60));
                if (!userLeadStats[uLow]) userLeadStats[uLow] = { sum: 0, count: 0 };
                userLeadStats[uLow].sum += safeMin;
                userLeadStats[uLow].count += 1;
                if (uLow === canonicalLower) {
                    myLeadSumMins += safeMin;
                    myLeadSumSecs += safeSec;
                    myLeadCount += 1;
                    if (!myMinLead || safeSec < myMinLead.secs) {
                        myMinLead = { mins: safeMin, secs: safeSec, partido: `${p.equipo_local} vs ${p.rival}` };
                    }
                    if (!myMaxLead || safeSec > myMaxLead.secs) {
                        myMaxLead = { mins: safeMin, secs: safeSec, partido: `${p.equipo_local} vs ${p.rival}` };
                    }
                    const hd = getMadridHourAndDay(pTs);
                    if (hd.hour !== null) {
                        myHourFreq[hd.hour] = (myHourFreq[hd.hour] || 0) + 1;
                    }
                }
            }
        }

        const uTrait = ensureUserTrait(uLow);
        uTrait.totalPorras++;
        const locIsClubAll = clubTeamsSet.has(p.equipo_local);
        const rivIsClubAll = clubTeamsSet.has(p.rival);
        if (uLocalWinPred !== null && (locIsClubAll !== rivIsClubAll)) {
            uTrait.vcvClubTotal++;
            if ((locIsClubAll && uLocalWinPred) || (rivIsClubAll && !uLocalWinPred)) {
                uTrait.vcvFavPicks++;
            }
        }

        if (uLow === canonicalLower) {
            myTotalPorras++;
            if (pr.Sets) setFreq[pr.Sets] = (setFreq[pr.Sets] || 0) + 1;
            const locIsClub = locIsClubAll;
            const rivIsClub = rivIsClubAll;
            if (uLocalWinPred !== null && (locIsClub !== rivIsClub)) {
                myVcvClubTotal++;
                if ((locIsClub && uLocalWinPred) || (rivIsClub && !uLocalWinPred)) {
                    myVcvFavPicks++;
                }
            }
        }

        const sc = scorePorra(pr, p);
        if (!sc) continue;

        const wk = getWeekNum(p);
        if (!userWeekPts[uLow]) userWeekPts[uLow] = {};
        userWeekPts[uLow][wk] = (userWeekPts[uLow][wk] || 0) + sc.pts;
        userTotalPts[uLow] = (userTotalPts[uLow] || 0) + sc.pts;

        for (const lName of myLigas) {
            if (matchBelongsToLiga(p, lName)) {
                ligaUserTotalPts[lName][uLow] = (ligaUserTotalPts[lName][uLow] || 0) + sc.pts;
                if (!ligaUserWeekPts[lName][uLow]) ligaUserWeekPts[lName][uLow] = {};
                ligaUserWeekPts[lName][uLow][wk] = (ligaUserWeekPts[lName][uLow][wk] || 0) + sc.pts;
            }
        }

        uTrait.scored++;
        if (sc.isWinCorrect) uTrait.winHits++;
        if (sc.isExactSets) uTrait.exactSets++;
        if (sc.dist <= 2) uTrait.nearExactDiffs++;
        if (p.oficial_sets === '3-2' || p.oficial_sets === '2-3') {
            uTrait.fiveSetTotal++;
            if (sc.isExactSets) uTrait.fiveSetHits++;
        }
        const uVoteForMatch = userMvpVotes[`${p.id_partido}_${uLow}`];
        if (uVoteForMatch && p.mvp_oficial && isSameMvpPlayer(p.mvp_oficial, uVoteForMatch)) {
            uTrait.mvpHits++;
        }

        if (uLow === canonicalLower) {
            myScoredMatches++;
            if (sc.isWinCorrect) myWinHits++;
            if (sc.isExactSets) myExactSets++;
            if (sc.dist <= 2) myNearExactDiffs++;
            if (p.oficial_sets === '3-2' || p.oficial_sets === '2-3') {
                myFiveSetTotal++;
                if (sc.isExactSets) myFiveSetHits++;
            }

            const isVis = String(p.ubicacion || '').toUpperCase() === 'VISITANTE';
            const clubTeam = clubTeamsSet.has(p.equipo_local) ? p.equipo_local : (clubTeamsSet.has(p.rival) ? p.rival : p.equipo_local);
            const bucket = isVis ? myAwayStats : myHomeStats;
            bucket.total++;
            if (sc.isWinCorrect) bucket.hits++;
            bucket.pts += sc.pts;

            if (clubTeam) {
                if (!teamStats[clubTeam]) {
                    teamStats[clubTeam] = { equipo: clubTeam, total: 0, hits: 0, pts: 0, homeTotal: 0, homeHits: 0, homePts: 0, awayTotal: 0, awayHits: 0, awayPts: 0 };
                }
                const tsObj = teamStats[clubTeam];
                tsObj.total++;
                if (sc.isWinCorrect) tsObj.hits++;
                tsObj.pts += sc.pts;
                if (isVis) {
                    tsObj.awayTotal++; if (sc.isWinCorrect) tsObj.awayHits++; tsObj.awayPts += sc.pts;
                } else {
                    tsObj.homeTotal++; if (sc.isWinCorrect) tsObj.homeHits++; tsObj.homePts += sc.pts;
                }
            }

            const pabName = String(p.pabellon || '').trim();
            if (pabName) {
                const pabKey = pabName.toLowerCase();
                if (!pabellonStats[pabKey]) {
                    pabellonStats[pabKey] = { pabellon: pabName, total: 0, hits: 0, pts: 0 };
                }
                pabellonStats[pabKey].total++;
                if (sc.isWinCorrect) pabellonStats[pabKey].hits++;
                pabellonStats[pabKey].pts += sc.pts;
            }

            if (p.timestamp) {
                const hd = getMadridHourAndDay(p.timestamp);
                if (hd.dayName) {
                    if (!dayStats[hd.dayName]) dayStats[hd.dayName] = { dia: hd.dayName, total: 0, pts: 0 };
                    dayStats[hd.dayName].total++;
                    dayStats[hd.dayName].pts += sc.pts;
                }
            }

            myMatchLogs.push({
                id_partido: p.id_partido,
                timestamp: p.timestamp || 0,
                semana: wk,
                partido: `${p.equipo_local} vs ${p.rival}`,
                oficial_sets: p.oficial_sets,
                mi_sets: pr.Sets,
                pts: sc.pts,
                isWinCorrect: sc.isWinCorrect,
                isExactSets: sc.isExactSets,
                dist: sc.dist
            });
        }
    }

    // Mejor racha de aciertos seguidos + mejor partido
    myMatchLogs.sort((a, b) => a.timestamp - b.timestamp);
    let curStreak = 0;
    let bestStreak = 0;
    let bestMatch = null;
    for (const ml of myMatchLogs) {
        if (ml.isWinCorrect) {
            curStreak++;
            if (curStreak > bestStreak) bestStreak = curStreak;
        } else {
            curStreak = 0;
        }
        if (!bestMatch || ml.pts > bestMatch.pts || (ml.pts === bestMatch.pts && ml.isExactSets && !bestMatch.isExactSets)) {
            bestMatch = ml;
        }
    }

    // Racha de jornadas consecutivas participando
    const myWeeksSorted = Object.keys(userWeekPts[canonicalLower] || {}).map(Number).sort((a, b) => a - b);
    let wkStreak = 0;
    let bestWkStreak = 0;
    for (let i = 0; i < myWeeksSorted.length; i++) {
        if (i === 0 || myWeeksSorted[i] === myWeeksSorted[i - 1] + 1) wkStreak++;
        else wkStreak = 1;
        if (wkStreak > bestWkStreak) bestWkStreak = wkStreak;
    }

    // Ranking y comparativas por liga filtrados estrictamente por los equipos de cada liga
    const computeLeagueWrappedBundle = (lName) => {
        const lUsers = Array.from(ligaUsersMap[lName] || new Set([canonicalLower]));
        if (!lUsers.includes(canonicalLower)) lUsers.push(canonicalLower);
        const ptsByUser = ligaUserTotalPts[lName] || {};
        const wkPtsByUser = ligaUserWeekPts[lName] || {};

        const sorted = lUsers
            .map(u => ({ u, pts: ptsByUser[u] || 0 }))
            .sort((a, b) => (b.pts - a.pts) || (a.u === canonicalLower ? -1 : 1));
        const pos = sorted.findIndex(x => x.u === canonicalLower) + 1;
        const total = sorted.length || 1;
        const topPct = Math.max(1, Math.round((pos / total) * 100));
        const myLigaTotalPts = ptsByUser[canonicalLower] || 0;
        const rank = { liga: lName, pos, total, top_pct: topPct, pts: myLigaTotalPts };

        const allWeeksSet = new Set();
        for (const u of lUsers) {
            for (const w of Object.keys(wkPtsByUser[u] || {})) allWeeksSet.add(Number(w));
        }
        const allWeeks = Array.from(allWeeksSet).sort((a, b) => a - b);

        let lJornadasLider = 0;
        let lMejorJornada = null;
        let lSubidaRecord = null;
        const cumPtsByUser = {};
        for (const u of lUsers) cumPtsByUser[u] = 0;

        let prevPos = null;
        const proximityCounts = {};
        const myCumCurve = [];
        const allCumSnapshots = [];

        for (const w of allWeeks) {
            let weekMax = -1;
            for (const u of lUsers) {
                const wPts = (wkPtsByUser[u] && wkPtsByUser[u][w]) || 0;
                if (wPts > weekMax) weekMax = wPts;
                cumPtsByUser[u] = (cumPtsByUser[u] || 0) + wPts;
            }
            const myW = (wkPtsByUser[canonicalLower] && wkPtsByUser[canonicalLower][w]) || 0;
            if (weekMax > 0 && myW === weekMax) lJornadasLider++;

            const wSorted = lUsers
                .map(u => ({ u, pts: (wkPtsByUser[u] && wkPtsByUser[u][w]) || 0 }))
                .sort((a, b) => (b.pts - a.pts) || (a.u === canonicalLower ? -1 : 1));
            const myWPos = wSorted.findIndex(x => x.u === canonicalLower) + 1;
            const myWPct = Math.max(1, Math.round((myWPos / (wSorted.length || 1)) * 100));
            if (myW > 0 && (!lMejorJornada || myW > lMejorJornada.pts)) {
                lMejorJornada = { jornada: w, pts: myW, top_pct: myWPct };
            }

            const cumSorted = lUsers
                .map(u => ({ u, pts: cumPtsByUser[u] || 0 }))
                .sort((a, b) => (b.pts - a.pts) || (a.u === canonicalLower ? -1 : 1));
            const myCumPos = cumSorted.findIndex(x => x.u === canonicalLower) + 1;
            const myCumPts = cumPtsByUser[canonicalLower] || 0;
            myCumCurve.push({ jornada: w, pts: myCumPts });
            allCumSnapshots.push({ jornada: w, map: { ...cumPtsByUser } });

            if (prevPos !== null && myCumPos < prevPos) {
                const gain = prevPos - myCumPos;
                if (!lSubidaRecord || gain > lSubidaRecord.puestos) {
                    lSubidaRecord = { jornada: w, puestos: gain, de: prevPos, a: myCumPos };
                }
            }
            prevPos = myCumPos;

            for (let idx = 0; idx < cumSorted.length; idx++) {
                const other = cumSorted[idx];
                if (other.u === canonicalLower || other.pts === 0) continue;
                const diff = Math.abs(other.pts - myCumPts);
                if (!proximityCounts[other.u]) proximityCounts[other.u] = { closeWeeks: 0, totalDiff: 0, weeks: 0 };
                proximityCounts[other.u].weeks++;
                proximityCounts[other.u].totalDiff += diff;
                if (diff <= 10 || Math.abs((idx + 1) - myCumPos) === 1) {
                    proximityCounts[other.u].closeWeeks++;
                }
            }
        }

        let lPique = null;
        let bestPiqueScore = -1;
        for (const [otherU, st] of Object.entries(proximityCounts)) {
            const avgDiff = st.totalDiff / Math.max(1, st.weeks);
            const score = st.closeWeeks * 100 - avgDiff;
            if (score > bestPiqueScore) {
                bestPiqueScore = score;
                const curvaRival = allCumSnapshots.map(s => ({ jornada: s.jornada, pts: s.map[otherU] || 0 }));
                lPique = {
                    rival: otherU,
                    rival_nombre: userNombreMap[otherU] || otherU,
                    semanas_cerca: st.closeWeeks,
                    diff_final: (cumPtsByUser[canonicalLower] || 0) - (cumPtsByUser[otherU] || 0),
                    pts_tu: cumPtsByUser[canonicalLower] || 0,
                    pts_rival: cumPtsByUser[otherU] || 0,
                    curva_tu: myCumCurve,
                    curva_rival: curvaRival
                };
            }
        }

        let lComparativa = null;
        if (allWeeks.length >= 2) {
            const finalStandings = lUsers
                .map(u => ({ u, pts: cumPtsByUser[u] || 0 }))
                .filter(x => x.u === canonicalLower || x.pts > 0)
                .sort((a, b) => (b.pts - a.pts) || (a.u === canonicalLower ? -1 : 1));
            const myFinalIdx = finalStandings.findIndex(x => x.u === canonicalLower);
            const myFinalPts = cumPtsByUser[canonicalLower] || 0;
            const rivalsSortedByDist = finalStandings
                .map((x, idx) => ({ ...x, pos: idx + 1, dist: Math.abs(x.pts - myFinalPts) + Math.abs(idx - myFinalIdx) * 0.01 }))
                .filter(x => x.u !== canonicalLower)
                .sort((a, b) => a.dist - b.dist)
                .slice(0, 5)
                .sort((a, b) => a.pos - b.pos);

            if (rivalsSortedByDist.length > 0) {
                let adelantamientos = 0;
                for (let i = 1; i < allCumSnapshots.length; i++) {
                    const prevMap = allCumSnapshots[i - 1].map;
                    const curMap = allCumSnapshots[i].map;
                    for (const r of rivalsSortedByDist) {
                        const prevDiff = (prevMap[canonicalLower] || 0) - (prevMap[r.u] || 0);
                        const curDiff = (curMap[canonicalLower] || 0) - (curMap[r.u] || 0);
                        if ((prevDiff < 0 && curDiff >= 0) || (prevDiff > 0 && curDiff <= 0)) {
                            adelantamientos++;
                        }
                    }
                }
                lComparativa = {
                    liga: lName,
                    jornadas: allWeeks,
                    adelantamientos,
                    tu: {
                        usuario: canonicalLower,
                        pos: myFinalIdx + 1,
                        pts: myFinalPts,
                        curva: myCumCurve
                    },
                    rivales: rivalsSortedByDist.map(r => ({
                        usuario: r.u,
                        nombre_real: userNombreMap[r.u] || r.u,
                        pos: r.pos,
                        pts: r.pts,
                        curva: allCumSnapshots.map(s => ({ jornada: s.jornada, pts: s.map[r.u] || 0 }))
                    }))
                };
            }
        }

        return {
            bundle: {
                liga: lName,
                rank,
                total_puntos: myLigaTotalPts,
                jornadas_lider: lJornadasLider,
                mejor_jornada: lMejorJornada,
                subida_record: lSubidaRecord,
                pique: lPique,
                comparativa_cercanos: lComparativa
            },
            ligaUsers: lUsers,
            allWeeks,
            allCumSnapshots
        };
    };

    const ligasDetalle = {};
    const ligasMeta = {};
    const ligaRankings = [];
    for (const lName of myLigas) {
        const res = computeLeagueWrappedBundle(lName);
        ligasDetalle[lName] = res.bundle;
        ligasMeta[lName] = res;
        ligaRankings.push(res.bundle.rank);
    }

    const mainLiga = myLigas.includes('Global') ? 'Global' : myLigas[0];
    const mainBundle = ligasDetalle[mainLiga];
    const ligaUsers = ligasMeta[mainLiga].ligaUsers;
    const allWeeks = ligasMeta[mainLiga].allWeeks;
    const allCumSnapshots = ligasMeta[mainLiga].allCumSnapshots;
    const globalRank = mainBundle.rank;
    const bestLigaRank = [...ligaRankings].sort((a, b) => a.top_pct - b.top_pct)[0];
    const jornadasLider = mainBundle.jornadas_lider;
    const mejorJornada = mainBundle.mejor_jornada;
    const subidaRecord = mainBundle.subida_record;
    const pique = mainBundle.pique;
    const comparativaCercanos = mainBundle.comparativa_cercanos;

    // Alma Gemela: quien en promedio más se ha acercado uno a uno en marcadores (sets y diferencia de puntos)
    let almaGemela = null;
    const myPredMap = userPredsByMatch[canonicalLower] || {};
    const myPredKeys = Object.keys(myPredMap);
    const setLadderStep = (setsStr, setsL, setsV) => {
        const clean = String(setsStr || '').trim();
        const map = { '3-0': 5, '3-1': 4, '3-2': 3, '2-3': 2, '1-3': 1, '0-3': 0 };
        if (clean in map) return map[clean];
        if (setsL !== null && setsV !== null) {
            if (setsL > setsV) return setsV === 0 ? 5 : (setsV === 1 ? 4 : 3);
            if (setsV > setsL) return setsL === 0 ? 0 : (setsL === 1 ? 1 : 2);
        }
        return null;
    };
    if (myPredKeys.length >= 2) {
        const minHalf = myPredKeys.length >= 6
            ? Math.max(4, Math.floor(myPredKeys.length * 0.50))
            : Math.min(3, myPredKeys.length);
        const minThird = myPredKeys.length >= 6
            ? Math.max(3, Math.floor(myPredKeys.length * 0.30))
            : Math.min(2, myPredKeys.length);

        const evaluateTwins = (minShared) => {
            let bestTwinScore = -1;
            let bestCandidate = null;
            for (const [otherU, oMap] of Object.entries(userPredsByMatch)) {
                if (otherU === canonicalLower) continue;
                let shared = 0;
                let sameWinner = 0;
                let sameExact = 0;
                let nearSetsCount = 0;
                let simSum = 0;
                let sumRawSetsGap = 0;
                let setsGapCount = 0;
                let sumDiffGap = 0;
                let diffCount = 0;
                let nearDiffCount = 0;

                for (const mId of myPredKeys) {
                    const oPred = oMap[mId];
                    if (!oPred) continue;
                    const myPred = myPredMap[mId];
                    shared++;

                    const winSame = myPred.uLocalWin !== null && myPred.uLocalWin === oPred.uLocalWin;
                    if (winSame) sameWinner++;

                    let setSim = 0;
                    const l1 = setLadderStep(myPred.sets, myPred.setsL, myPred.setsV);
                    const l2 = setLadderStep(oPred.sets, oPred.setsL, oPred.setsV);
                    if (myPred.sets && oPred.sets && myPred.sets === oPred.sets) {
                        sameExact++;
                        nearSetsCount++;
                        setSim = 1;
                    } else if (l1 !== null && l2 !== null) {
                        const ladderDist = Math.abs(l1 - l2);
                        setSim = Math.max(0, 1 - (ladderDist / 5));
                        if (winSame && ladderDist <= 1) nearSetsCount++;
                    } else if (winSame) {
                        setSim = 0.55;
                    }

                    if (myPred.setsL !== null && oPred.setsL !== null) {
                        const rawGap = Math.abs(myPred.setsL - oPred.setsL) + Math.abs(myPred.setsV - oPred.setsV);
                        sumRawSetsGap += rawGap;
                        setsGapCount++;
                    }

                    let diffSim = null;
                    if (myPred.signedDiff !== null && oPred.signedDiff !== null) {
                        const gap = Math.abs(myPred.signedDiff - oPred.signedDiff);
                        sumDiffGap += gap;
                        diffCount++;
                        if (gap <= 4) nearDiffCount++;
                        diffSim = Math.max(0, 1 - (gap / 20));
                    }

                    const mSim = diffSim !== null
                        ? (0.50 * setSim + 0.50 * diffSim)
                        : setSim;
                    simSum += mSim;
                }

                if (shared < minShared || sameWinner === 0) continue;
                const avgSim = simSum / shared;
                const pctAfinidad = Math.max(1, Math.min(99, Math.round(avgSim * 100)));
                const pctGanador = Math.round((sameWinner / shared) * 100);
                // Ligera ponderación por cobertura de partidos en común para evitar falsos líderes con pocas apuestas
                const reliability = 0.85 + 0.15 * Math.min(1, shared / Math.max(8, myPredKeys.length));
                const rankScore = avgSim * reliability;
                if (rankScore > bestTwinScore) {
                    bestTwinScore = rankScore;
                    bestCandidate = {
                        usuario: otherU,
                        nombre_real: userNombreMap[otherU] || otherU,
                        pct_coincidencia: pctAfinidad,
                        pct_ganador: pctGanador,
                        partidos_comunes: shared,
                        partidos_iguales: sameWinner,
                        sets_exactos_iguales: sameExact,
                        sets_cercanos: nearSetsCount,
                        sets_dif_media: setsGapCount > 0 ? Number((sumRawSetsGap / setsGapCount).toFixed(1)) : null,
                        dif_puntos_media: diffCount > 0 ? Number((sumDiffGap / diffCount).toFixed(1)) : null,
                        dif_cercanas: diffCount > 0 ? nearDiffCount : null
                    };
                }
            }
            return bestCandidate;
        };

        almaGemela = evaluateTwins(minHalf) || evaluateTwins(minThird) || evaluateTwins(Math.min(2, myPredKeys.length));
    }

    // Factor Cancha: Casa vs Fuera + equipo y polideportivo favoritos
    const teamsArr = Object.values(teamStats);
    const bestOverallTeam = [...teamsArr].sort((a, b) => (b.pts - a.pts) || (b.hits - a.hits))[0] || null;
    const bestHomeTeam = [...teamsArr].filter(t => t.homeTotal > 0).sort((a, b) => (b.homePts - a.homePts) || (b.homeHits - a.homeHits))[0] || null;
    const bestAwayTeam = [...teamsArr].filter(t => t.awayTotal > 0).sort((a, b) => (b.awayPts - a.awayPts) || (b.awayHits - a.awayHits))[0] || null;
    const pabellonesArr = Object.values(pabellonStats);
    const bestPabellonRaw = [...pabellonesArr].sort((a, b) => (b.pts - a.pts) || (b.hits - a.hits) || (b.total - a.total))[0] || null;
    const bestPabellon = bestPabellonRaw ? {
        ...bestPabellonRaw,
        pct: bestPabellonRaw.total > 0 ? Math.round((bestPabellonRaw.hits / bestPabellonRaw.total) * 100) : 0
    } : null;
    const homePct = myHomeStats.total > 0 ? Math.round((myHomeStats.hits / myHomeStats.total) * 100) : 0;
    const awayPct = myAwayStats.total > 0 ? Math.round((myAwayStats.hits / myAwayStats.total) * 100) : 0;
    const prefiereCasa = myHomeStats.pts >= myAwayStats.pts;
    const bestDay = Object.values(dayStats).sort((a, b) => (b.pts - a.pts) || (b.total - a.total))[0] || null;

    // Reloj en VCV Play (percentil de antelación vs último minuto)
    let reloj = null;
    if (myLeadCount > 0) {
        const myAvgMins = Math.round(myLeadSumMins / myLeadCount);
        const myAvgSecs = Math.round(myLeadSumSecs / myLeadCount);
        const allAvgs = Object.values(userLeadStats)
            .filter(s => s.count >= 2)
            .map(s => s.sum / s.count);
        const fasterCount = allAvgs.filter(a => myAvgMins < a).length; // más al límite (menos minutos antes)
        const earlierCount = allAvgs.filter(a => myAvgMins > a).length; // más previsor (más minutos antes)
        const totalClockUsers = Math.max(1, allAvgs.length);
        const pctMasAlLimite = Math.max(1, Math.min(99, Math.round((fasterCount / totalClockUsers) * 100)));
        const pctMasAntelacion = Math.max(1, Math.min(99, Math.round((earlierCount / totalClockUsers) * 100)));
        const esBuzzerBeater = myAvgMins <= 180 || pctMasAlLimite >= pctMasAntelacion;

        let peakHour = null;
        let peakHourCount = -1;
        for (const [h, cnt] of Object.entries(myHourFreq)) {
            if (cnt > peakHourCount) { peakHourCount = cnt; peakHour = parseInt(h, 10); }
        }
        reloj = {
            avg_mins: myAvgMins,
            avg_secs: myAvgSecs,
            min_lead: myMinLead,
            max_lead: myMaxLead,
            pct_mas_al_limite: pctMasAlLimite,
            pct_mas_antelacion: pctMasAntelacion,
            estilo: esBuzzerBeater ? 'ultimo_minuto' : 'antelacion',
            titulo: myAvgMins <= 120
                ? 'El Rey del Último Minuto'
                : (myAvgMins >= 1440 ? 'Estratega Previsor' : 'A Tu Propio Ritmo'),
            hora_favorita: peakHour !== null ? `${String(peakHour).padStart(2, '0')}:00` : null
        };
    }

    // Jugador MVP Oficial (si la cuenta está vinculada en Plantilla_Superliga_2_Masc) & Votos Fan MVP
    const plantilla = plantillaRes.results || [];
    const myPlantillaRow = plantilla.find(pl => pl.usuario && String(pl.usuario).trim().replace(/^@/, '').toLowerCase() === canonicalLower) || null;
    let mvpJugador = null;
    if (myPlantillaRow) {
        let oficiales = 0;
        let nominaciones = 0;
        let votosRecibidos = 0;
        let mejorNoche = null;

        for (const p of partidos) {
            if (!isMatch2026(p)) continue;
            const cands = Array.isArray(p.mvp_candidatos) ? p.mvp_candidatos : [];
            const isNom = cands.some(c => extractMvpDorsal(c) === Number(myPlantillaRow.dorsal));
            const isOf = Boolean(p.mvp_oficial && extractMvpDorsal(p.mvp_oficial) === Number(myPlantillaRow.dorsal));
            if (isNom || isOf) nominaciones++;
            if (isOf) oficiales++;

            let matchVotes = 0;
            const rec = Array.isArray(p.mvp_votos_recuento) ? p.mvp_votos_recuento : [];
            for (const item of rec) {
                if (item && extractMvpDorsal(item.jugador) === Number(myPlantillaRow.dorsal)) {
                    matchVotes += Number(item.total || 0);
                }
            }
            if (matchVotes === 0) {
                for (const v of (mvpVotosRes.results || [])) {
                    if (v.id_partido === p.id_partido && extractMvpDorsal(v.jugador) === Number(myPlantillaRow.dorsal)) {
                        matchVotes++;
                    }
                }
            }
            votosRecibidos += matchVotes;
            if ((isOf || isNom) && (!mejorNoche || (isOf && !mejorNoche.es_oficial) || matchVotes > mejorNoche.votos)) {
                mejorNoche = {
                    partido: `${p.equipo_local} vs ${p.rival}`,
                    es_oficial: isOf,
                    votos: matchVotes
                };
            }
        }
        // Solo para cuentas que hayan recibido oficialmente algún premio MVP Valcyl en la temporada
        if (oficiales > 0) {
            mvpJugador = {
                dorsal: myPlantillaRow.dorsal,
                nombre: myPlantillaRow.nombre,
                apodo: myPlantillaRow.apodo || myPlantillaRow.nombre,
                mvp_oficiales: oficiales,
                nominaciones,
                votos_totales: votosRecibidos,
                noche_estelar: mejorNoche
            };
        }
    }

    // Fan MVP favorito de este usuario + conteo de votos en el club
    const myVoteFreq = {};
    let myMvpVotesCount = 0;
    let myMvpHitsCount = 0;
    let myMvpBonusPts = 0;
    for (const v of (mvpVotosRes.results || [])) {
        if (!v.usuario) continue;
        const vLow = String(v.usuario).trim().toLowerCase();
        const p = mapPartidos[v.id_partido];
        if (p && !isMatch2026(p)) continue;
        ensureUserTrait(vLow).mvpVotes++;
        if (vLow !== canonicalLower) continue;
        myMvpVotesCount++;
        const dNum = extractMvpDorsal(v.jugador);
        const key = dNum !== null ? `#${dNum}` : String(v.jugador || '').trim();
        if (!myVoteFreq[key]) myVoteFreq[key] = { dorsal: dNum, raw: v.jugador, veces: 0 };
        myVoteFreq[key].veces++;
    }
    for (const ml of myMatchLogs) {
        const vote = userMvpVotes[`${ml.id_partido}_${canonicalLower}`];
        const p = mapPartidos[ml.id_partido];
        if (vote && p && p.mvp_oficial && isSameMvpPlayer(p.mvp_oficial, vote)) {
            myMvpHitsCount++;
        }
    }
    // Sumar bonus MVP real de scorePorra hasta el corte
    for (const pr of allPorras) {
        if (String(pr.Usuario || '').trim().toLowerCase() !== canonicalLower) continue;
        const p = mapPartidos[pr['ID Partido']];
        if (!p || !isMatch2026(p)) continue;
        const pTsCheck = parsePorraTimestampMs(pr.Timestamp);
        if (pTsCheck && pTsCheck > WRAPPED_2026_FREEZE_TS) continue;
        const sc = scorePorra(pr, p);
        if (sc) myMvpBonusPts += sc.bonusMvpPts;
    }

    const favMvpEntry = Object.values(myVoteFreq).sort((a, b) => b.veces - a.veces)[0] || null;
    let mvpFan = null;
    if (favMvpEntry) {
        const plMatch = favMvpEntry.dorsal !== null ? plantilla.find(pl => Number(pl.dorsal) === Number(favMvpEntry.dorsal)) : null;
        const rawApodo = plMatch ? (plMatch.apodo || plMatch.nombre || '') : String(favMvpEntry.raw || '');
        const cleanApodo = String(rawApodo).replace(/^\s*#?\s*\d{1,3}\s*[-·–:.]?\s*/, '').trim() || String(favMvpEntry.raw || '').trim();
        mvpFan = {
            dorsal: favMvpEntry.dorsal,
            apodo: cleanApodo,
            veces: favMvpEntry.veces,
            total_votos: myMvpVotesCount,
            aciertos: myMvpHitsCount,
            bonus_pts: myMvpBonusPts
        };
    }

    // Resultado fetiche
    const topSet = Object.entries(setFreq).sort((a, b) => b[1] - a[1])[0] || null;
    const winPct = myScoredMatches > 0 ? Math.round((myWinHits / myScoredMatches) * 100) : 0;

    // Arquetipo siempre positivo y equilibrado: compara el rasgo donde más destacas respecto al club
    const midPercentile = (val, arr) => {
        if (!arr || arr.length === 0) return 0.5;
        let below = 0;
        let eq = 0;
        for (const x of arr) {
            if (x < val) below++;
            else if (x === val) eq++;
        }
        return (below + 0.5 * eq) / arr.length;
    };

    // Semanas máximas de pique por usuario para normalizar Alma Competitiva en todo el club
    const userMaxCloseWeeks = {};
    if (allCumSnapshots.length > 0 && ligaUsers.length > 1) {
        const pairCloseMap = {};
        for (const snap of allCumSnapshots) {
            const ord = ligaUsers
                .map(u => ({ u, pts: snap.map[u] || 0 }))
                .filter(x => x.pts > 0)
                .sort((a, b) => b.pts - a.pts);
            for (let i = 0; i < ord.length; i++) {
                const a = ord[i];
                for (let j = i + 1; j < ord.length && j <= i + 6; j++) {
                    const b = ord[j];
                    if (Math.abs(a.pts - b.pts) <= 10 || j === i + 1) {
                        const pk = a.u < b.u ? `${a.u}::${b.u}` : `${b.u}::${a.u}`;
                        pairCloseMap[pk] = (pairCloseMap[pk] || 0) + 1;
                    }
                }
            }
        }
        for (const [pk, cnt] of Object.entries(pairCloseMap)) {
            const [u1, u2] = pk.split('::');
            if (cnt > (userMaxCloseWeeks[u1] || 0)) userMaxCloseWeeks[u1] = cnt;
            if (cnt > (userMaxCloseWeeks[u2] || 0)) userMaxCloseWeeks[u2] = cnt;
        }
    }

    const activeTraitList = Object.entries(allUserStats)
        .filter(([, s]) => s.totalPorras >= 3)
        .map(([uLow, s]) => ({ uLow, s }));
    const clubPool = activeTraitList.length >= 4
        ? activeTraitList
        : Object.entries(allUserStats).filter(([, s]) => s.totalPorras >= 1).map(([uLow, s]) => ({ uLow, s }));

    const fiveSetPop = clubPool.map(({ s }) => s.fiveSetHits * 10 + (s.fiveSetTotal > 0 ? s.fiveSetHits / s.fiveSetTotal : 0));
    const precisionMetric = (s) => ((s.exactSets * 1.8) + s.nearExactDiffs) / Math.max(6, s.scored) + Math.min(s.exactSets + s.nearExactDiffs, 30) * 0.012;
    const precPop = clubPool.filter(({ s }) => s.scored >= 3).map(({ s }) => precisionMetric(s));
    const moradoMetric = (s) => (s.vcvFavPicks / Math.max(1, s.vcvClubTotal)) * 100 + Math.min(s.vcvFavPicks, 30) * 0.35 + (s.winHits / Math.max(1, s.scored)) * 2;
    const moradoPop = clubPool.filter(({ s }) => s.vcvClubTotal >= 3).map(({ s }) => moradoMetric(s));
    const piquePop = clubPool.map(({ uLow }) => userMaxCloseWeeks[uLow] || 0);
    const mvpMetric = (s) => s.mvpHits * 2 + (s.mvpHits / Math.max(2, s.mvpVotes));
    const mvpPop = clubPool.filter(({ s }) => s.mvpVotes >= 1).map(({ s }) => mvpMetric(s));

    const myStatsSelf = ensureUserTrait(canonicalLower);
    const minPiqueWeeks = allWeeks.length >= 5 ? 3 : 2;
    const candidates = [];

    if (myFiveSetHits >= 2) {
        const val = myFiveSetHits * 10 + (myFiveSetTotal > 0 ? myFiveSetHits / myFiveSetTotal : 0);
        const score = midPercentile(val, fiveSetPop);
        if (score >= 0.76 || clubPool.length < 5) {
            candidates.push({
                score,
                titulo: 'El Oráculo de los 5 Sets',
                subtitulo: `Clavaste ${myFiveSetHits} partido${myFiveSetHits > 1 ? 's' : ''} resuelto${myFiveSetHits > 1 ? 's' : ''} en el 5º set (3-2 / 2-3).`
            });
        }
    }

    if (myScoredMatches >= 4 && (myExactSets >= 4 || myNearExactDiffs >= 4)) {
        const val = precisionMetric(myStatsSelf);
        const score = midPercentile(val, precPop);
        const exactRate = myExactSets / Math.max(1, myScoredMatches);
        if ((precPop.length >= 5 && score >= 0.78) || (precPop.length < 5 && exactRate >= 0.25)) {
            candidates.push({
                score,
                titulo: 'Francotirador VCV',
                subtitulo: `${myExactSets} pleno${myExactSets === 1 ? '' : 's'} exacto${myExactSets === 1 ? '' : 's'} de sets y ${myNearExactDiffs} part. a ±2 pts de diferencia.`
            });
        }
    }

    if (myVcvClubTotal >= 3 && (myVcvFavPicks / myVcvClubTotal) >= 0.78) {
        const val = moradoMetric(myStatsSelf);
        const score = midPercentile(val, moradoPop);
        if (score >= 0.76 || moradoPop.length < 5) {
            candidates.push({
                score,
                titulo: 'Corazón Morado',
                subtitulo: `Elegiste ganar al VCV en el ${Math.round((myVcvFavPicks / myVcvClubTotal) * 100)}% de sus duelos (${myVcvFavPicks} de ${myVcvClubTotal}).`
            });
        }
    }

    if (reloj && myLeadCount >= 2 && reloj.pct_mas_al_limite >= 76) {
        const score = reloj.pct_mas_al_limite / 100;
        candidates.push({
            score,
            titulo: 'Rey del Último Minuto',
            subtitulo: `Envías tus pronósticos más cerca del inicio que el ${reloj.pct_mas_al_limite}% del club.`
        });
    }

    if ((pique && pique.semanas_cerca >= minPiqueWeeks) || (comparativaCercanos && comparativaCercanos.adelantamientos >= 6)) {
        const myCloseW = Math.max(pique ? pique.semanas_cerca : 0, userMaxCloseWeeks[canonicalLower] || 0);
        const score = midPercentile(myCloseW, piquePop);
        if (score >= 0.76 || (piquePop.length < 5 && pique && pique.semanas_cerca >= minPiqueWeeks)) {
            const adelText = comparativaCercanos && comparativaCercanos.adelantamientos >= 3
                ? `${comparativaCercanos.adelantamientos} adelantamientos y pulso con @${pique ? pique.rival : 'tus rivales'}.`
                : `Mantuviste un pulso a pocos puntos con @${pique.rival} durante ${pique.semanas_cerca} jornadas.`;
            candidates.push({
                score,
                titulo: 'Alma Competitiva',
                subtitulo: adelText
            });
        }
    }

    if (myMvpHitsCount >= 2 && myMvpVotesCount >= 1) {
        const val = mvpMetric(myStatsSelf);
        const score = midPercentile(val, mvpPop);
        if (score >= 0.76 || mvpPop.length < 5) {
            candidates.push({
                score,
                titulo: 'Ojeador MVP',
                subtitulo: `Acertaste el ganador del MVP Valcyl en ${myMvpHitsCount} partidos esta temporada.`
            });
        }
    }

    candidates.sort((a, b) => b.score - a.score);

    const fielSubtitle = bestWkStreak >= 2
        ? `Participaste con ${myTotalPorras} pronósticos (${bestWkStreak} jornadas seguidas, ${winPct}% acierto ganador).`
        : `Participaste con ${myTotalPorras} pronóstico${myTotalPorras === 1 ? '' : 's'} apoyando cada finde en VCV Play.`;

    const arquetipo = candidates.length > 0
        ? { titulo: candidates[0].titulo, subtitulo: candidates[0].subtitulo }
        : { titulo: 'Fiel de la Grada', subtitulo: fielSubtitle };

    // Hitos positivos desbloqueados para la vitrina
    const hitos = [];
    if (myExactSets >= 1) hitos.push({ titulo: 'Pleno Exacto', desc: `${myExactSets} marcador${myExactSets > 1 ? 'es' : ''} clavado${myExactSets > 1 ? 's' : ''}`, color: '#f3ce5e' });
    if (bestWkStreak >= 2) hitos.push({ titulo: 'Constancia VCV', desc: `${bestWkStreak} jornadas seguidas`, color: '#2ecc71' });
    if (myMvpVotesCount >= 1) hitos.push({ titulo: 'Voz del Club', desc: `${myMvpVotesCount} voto${myMvpVotesCount > 1 ? 's' : ''} MVP`, color: '#c084fc' });
    if (myNearExactDiffs >= 1) hitos.push({ titulo: 'Puntería Fina', desc: `${myNearExactDiffs} part. a ±2 pts`, color: '#5dade2' });
    if (bestStreak >= 3) hitos.push({ titulo: 'En Racha', desc: `${bestStreak} aciertos seguidos`, color: '#f39c12' });
    if (hitos.length < 4 && myTotalPorras >= 1) hitos.push({ titulo: 'Temporada 26/27', desc: `${myTotalPorras} pronósticos`, color: '#fd79a8' });

    const wrappedPayload = {
        year: 2026,
        frozen_at_label: '02/12/2026',
        usuario: canonicalUser,
        nombre_real: userNombreMap[canonicalLower] || canonicalUser,
        total_porras: myTotalPorras,
        partidos_cerrados: myScoredMatches,
        aciertos_ganador: myWinHits,
        pct_acierto: winPct,
        plenos_sets: myExactSets,
        mejor_racha: bestStreak,
        racha_jornadas: bestWkStreak,
        total_puntos: mainBundle.total_puntos,
        total_puntos_personal: userTotalPts[canonicalLower] || 0,
        resultado_fetiche: topSet ? { sets: topSet[0], veces: topSet[1] } : null,
        liga_default: mainLiga,
        ligas_disponibles: myLigas,
        ligas_detalle: ligasDetalle,
        global_rank: globalRank,
        mejor_liga_rank: bestLigaRank,
        ligas_rank: ligaRankings,
        jornadas_lider: jornadasLider,
        mejor_jornada: mejorJornada,
        subida_record: subidaRecord,
        mejor_partido: bestMatch,
        pique,
        comparativa_cercanos: comparativaCercanos,
        alma_gemela: almaGemela,
        factor_cancha: {
            prefiere_casa: prefiereCasa,
            casa: { ...myHomeStats, pct: homePct, mejor_equipo: bestHomeTeam },
            fuera: { ...myAwayStats, pct: awayPct, mejor_equipo: bestAwayTeam },
            mejor_pabellon: bestPabellon,
            equipo_talisman: bestOverallTeam,
            dia_talisman: bestDay
        },
        reloj,
        mvp_jugador: mvpJugador,
        mvp_fan: mvpFan,
        arquetipo,
        hitos: hitos.slice(0, 4),
        insignia_raw: myInsigniaRow
    };

    const frozenAt = Date.now();
    await db.prepare(
        'INSERT OR REPLACE INTO "Wrapped_2026_Snapshots" ("usuario", "version", "data_json", "created_at") VALUES (?, ?, ?, ?)'
    ).bind(canonicalLower, WRAPPED_2026_SNAPSHOT_VERSION, JSON.stringify(wrappedPayload), frozenAt).run().catch(() => {});

    return jsonResponse({
        status: 'success',
        frozen: true,
        frozen_at: frozenAt,
        freeze_cutoff_ts: WRAPPED_2026_FREEZE_TS,
        banner_expires_ts: WRAPPED_2026_RELEASE_TS + WRAPPED_2026_BANNER_EXPIRY_MS,
        wrapped: wrappedPayload
    });
}
