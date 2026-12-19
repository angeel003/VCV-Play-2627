// ============================================================================
// MATCHES MODULE: FORMAT MATCH, OFICIAL SCRAPER & RESULTADOS
// ============================================================================
import { jsonResponse, flushBatch, getMadridTimestamp, formatTsToMadridStr, formatMadridClock, isSchemaMissingErr, fetchJson, fetchText, runInChunks, requireCronOrAdmin, requireAdminUser } from './shared.js';
import { buildMvpVotesRecuento, ensureResultadosMvpSchema } from './mvp.js';

// Mapeo oficial de actas / estadísticas de DataProject RFEVB para Superliga 2 (Grupo A)
const SM2_DATAPROJECT_MAP = {
    'RFEVB_1344': 'https://rfevb-web.dataproject.com/MatchStatistics.aspx?mID=13958&ID=167',
    'RFEVB_1353': 'https://rfevb-web.dataproject.com/MatchStatistics.aspx?mID=14005&ID=167',
    'RFEVB_1357': 'https://rfevb-web.dataproject.com/MatchStatistics.aspx?mID=14044&ID=167',
    'RFEVB_1364': 'https://rfevb-web.dataproject.com/MatchStatistics.aspx?mID=14087&ID=167',
    'RFEVB_1370': 'https://rfevb-web.dataproject.com/MatchStatistics.aspx?mID=14129&ID=167',
    'RFEVB_1376': 'https://rfevb-web.dataproject.com/MatchStatistics.aspx?mID=14178&ID=167',
    'RFEVB_1383': 'https://rfevb-web.dataproject.com/MatchStatistics.aspx?mID=14238&ID=167',
    'RFEVB_1386': 'https://rfevb-web.dataproject.com/MatchStatistics.aspx?mID=14277&ID=167',
    'RFEVB_1396': 'https://rfevb-web.dataproject.com/MatchStatistics.aspx?mID=14335&ID=167',
    'RFEVB_1397': 'https://rfevb-web.dataproject.com/MatchStatistics.aspx?mID=14401&ID=167'
};

export     function formatMatch(r, resOficialMap = {}, mvpVotesMap = null, includeMvpVotes = false) {
        const idPart = r.ID_Partido || "";
        const oRes = resOficialMap[idPart] || {};
        // PARSE FECHA 'DD/MM/YYYY HH:MM' TO TIMESTAMP
        let ts = r.timestamp || 0;
        if (!ts && r.Fecha) {
            const parts = r.Fecha.trim().split(' ');
            if (parts.length >= 1) {
                const dateParts = parts[0].split('/');
                if (dateParts.length === 3) {
                    const day = parseInt(dateParts[0], 10);
                    const month = parseInt(dateParts[1], 10) - 1;
                    const year = parseInt(dateParts[2], 10);
                    let hour = 0, minute = 0;
                    if (parts.length > 1) {
                        const timeParts = parts[1].split(':');
                        if (timeParts.length >= 2) {
                            hour = parseInt(timeParts[0], 10);
                            minute = parseInt(timeParts[1], 10);
                        }
                    }
                    ts = getMadridTimestamp(year, month, day, hour, minute);
                }
            }
        }

        const mvpCandidatos = oRes.mvp_candidatos ? (function(){ try { return JSON.parse(oRes.mvp_candidatos); } catch(e){ return []; } })() : [];
        const savedRecuento = (includeMvpVotes && oRes.mvp_votos_recuento) ? (function(){ try { return JSON.parse(oRes.mvp_votos_recuento); } catch(e){ return []; } })() : [];
        const liveOrSavedRecuento = includeMvpVotes
            ? ((mvpVotesMap !== null)
                ? buildMvpVotesRecuento(mvpCandidatos, mvpVotesMap[idPart] || [])
                : buildMvpVotesRecuento(mvpCandidatos, savedRecuento))
            : [];

        const isGenericStatsUrl = (u) => /CompetitionMatches\.aspx/i.test(String(u || '').trim());
        const rawSavedStats = String(oRes.Stats || r.Stats || '').trim();
        let statsUrl = (rawSavedStats && !isGenericStatsUrl(rawSavedStats)) ? rawSavedStats : '';
        if (!statsUrl && SM2_DATAPROJECT_MAP[idPart]) {
            statsUrl = SM2_DATAPROJECT_MAP[idPart];
        }

        return {
            id_partido: idPart,
            ronda_global: r.Ronda_Global || "1",
            equipo_local: r.Equipo_Local || "",
            rival: r.Rival || "",
            jornada_eq: r.Jornada_Eq || "1",
            timestamp: ts,
            ubicacion: r.Ubicacion || "",
            estado: r.Estado || "ABIERTO",
            visibilidad: r.Visibilidad || "MOSTRAR",
            categoria: r.Categoria || "",
            pabellon: r.Pabellon || "",
            abrev_local: r.Abrev_izq || "",
            abrev_rival: r.Abrev_der || "",
            oficial_sets: oRes["Sets Oficial"] || "",
            oficial_parciales: oRes["Parciales Oficial"] || "",
            streaming: oRes.Streaming || "",
            acta: oRes.Acta || r.Acta || "",
            stats_url: statsUrl,
            actualizado_por: oRes.actualizado_por || "",
            actualizado_ts: oRes.actualizado_ts ? parseInt(oRes.actualizado_ts) : 0,
            actualizado_fecha: oRes.actualizado_fecha || "",
            mvp_candidatos: mvpCandidatos,
            mvp_oficial: oRes.mvp_oficial || "",
            mvp_stats: oRes.mvp_stats ? (function(){ try { return JSON.parse(oRes.mvp_stats); } catch(e){ return []; } })() : [],
            mvp_proclamado_ts: oRes.mvp_proclamado_ts ? parseInt(oRes.mvp_proclamado_ts) : 0,
            mvp_cierre_votacion_ts: oRes.mvp_cierre_votacion_ts ? parseInt(oRes.mvp_cierre_votacion_ts) : (oRes.mvp_publicacion_ts ? parseInt(oRes.mvp_publicacion_ts) - 3 * 3600000 : 0),
            mvp_publicacion_ts: oRes.mvp_publicacion_ts ? parseInt(oRes.mvp_publicacion_ts) : 0,
            mvp_votos_recuento: liveOrSavedRecuento,
            mvp_mostrar_porcentajes: false,
            mvp_visible: oRes.mvp_visible !== undefined ? (oRes.mvp_visible === 1 || oRes.mvp_visible === '1' || oRes.mvp_visible === true || oRes.mvp_visible === 'true' || oRes.mvp_visible === 'SI') : true
        };
    }

const sirokoEmbedIsolateCache = new Map();

const SM2_GENERIC_WORDS = new Set(['club', 'voleibol', 'voley', 'universidad', 'ciudad', 'deporte', 'atletico', 'deportivo', 'grupo']);

function normSm2Team(s) {
    return String(s || '')
        .toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function parseSm2DateDmY(ddmmyyyy) {
    const m = String(ddmmyyyy || '').match(/(\d{2})\/(\d{2})\/(\d{4})/);
    if (!m) return 0;
    return Date.UTC(parseInt(m[3], 10), parseInt(m[2], 10) - 1, parseInt(m[1], 10));
}

export function parseDataProjectSm2Matches(html) {
    const out = [];
    const seenMids = new Set();
    const parts = String(html || '').split('<div id="DIV_Match_Main"');
    for (let i = 1; i < parts.length; i++) {
        let seg = parts[i];
        const endLi = seg.indexOf('</li>');
        if (endLi > 0) seg = seg.slice(0, endLi);

        const midMatch = seg.match(/MatchStatistics\.aspx\?mID=(\d+)&(?:amp;)?ID=167/i);
        if (!midMatch || !midMatch[1]) continue;
        const mID = midMatch[1];
        if (seenMids.has(mID)) continue;

        const homeMatch = seg.match(/id="IMG_Home"[^>]*title="([^"]+)"/i);
        const guestMatch = seg.match(/id="IMG_Guest"[^>]*title="([^"]+)"/i);
        const homeTeam = homeMatch ? homeMatch[1].trim() : '';
        const guestTeam = guestMatch ? guestMatch[1].trim() : '';
        const homeNorm = normSm2Team(homeTeam);
        const guestNorm = normSm2Team(guestTeam);
        if (!homeNorm.includes('valladolid') && !guestNorm.includes('valladolid')) continue;

        const dtMatch = seg.match(/id="LB_DataOra"[^>]*>(\d{2}\/\d{2}\/\d{4})/i);
        const dateStr = dtMatch ? dtMatch[1] : '';
        seenMids.add(mID);
        out.push({
            mID,
            homeTeam,
            guestTeam,
            homeNorm,
            guestNorm,
            dateStr,
            dateMs: parseSm2DateDmY(dateStr)
        });
    }
    return out;
}

export function matchSm2CandidateWithDataProject(dbMatch, dpMatches) {
    if (!dbMatch || !Array.isArray(dpMatches) || dpMatches.length === 0) return null;
    const isDbHome = String(dbMatch.Ubicacion || '').toUpperCase() === 'LOCAL';
    const dbRival = normSm2Team(dbMatch.Rival);
    if (!dbRival) return null;
    const dbWords = dbRival.split(' ').filter(w => w.length >= 4 && !SM2_GENERIC_WORDS.has(w));

    const dbDateStr = (dbMatch.Fecha && /\d{2}\/\d{2}\/\d{4}/.test(dbMatch.Fecha))
        ? dbMatch.Fecha
        : (dbMatch.timestamp ? formatTsToMadridStr(dbMatch.timestamp) : '');
    const dbDateMs = parseSm2DateDmY(dbDateStr);

    for (const dp of dpMatches) {
        const dpIsHome = dp.homeNorm.includes('valladolid');
        if (dpIsHome !== isDbHome) continue;

        const dpRival = dpIsHome ? dp.guestNorm : dp.homeNorm;
        if (!dpRival) continue;

        let rivalMatches = dpRival.includes(dbRival) || dbRival.includes(dpRival);
        if (!rivalMatches && dbWords.length > 0) {
            const dpWords = dpRival.split(' ').filter(w => w.length >= 4 && !SM2_GENERIC_WORDS.has(w));
            rivalMatches = dbWords.some(dw => dpWords.some(pw => pw === dw || pw.includes(dw) || dw.includes(pw)));
        }
        if (!rivalMatches) continue;

        if (dbDateMs > 0 && dp.dateMs > 0 && Math.abs(dp.dateMs - dbDateMs) > 10 * 86400000) {
            continue;
        }
        return dp;
    }
    return null;
}

async function runWithResultadosSchemaRetry(db, fn) {
    try {
        return await fn();
    } catch (err) {
        if (isSchemaMissingErr(err)) {
            await ensureResultadosMvpSchema(db);
            return await fn();
        }
        throw err;
    }
}

async function syncSm2DataProjectStats(db, nowMs, nowFechaHora) {
    const [sm2Res, roRes] = await runWithResultadosSchemaRetry(db, () => Promise.all([
        db.prepare('SELECT "ID_Partido", "Equipo_Local", "Rival", "Ubicacion", "Fecha", "timestamp", "Categoria" FROM "Ajustes" WHERE UPPER("Categoria") LIKE \'%SM2%\' OR UPPER("Categoria") LIKE \'%SUPERLIGA%\'').all(),
        db.prepare('SELECT "ID Partido", "Stats" FROM "Resultados_Oficiales"').all()
    ]));

    const sm2Rows = (sm2Res && sm2Res.results) || [];
    const roMap = {};
    for (const ro of ((roRes && roRes.results) || [])) {
        roMap[ro["ID Partido"]] = ro;
    }

    const minTs = nowMs - 30 * 86400000;
    const maxTs = nowMs + 14 * 86400000;
    const candidates = [];
    for (const m of sm2Rows) {
        const id = m.ID_Partido || '';
        const ts = Number(m.timestamp || 0);
        if (ts > 0 && (ts < minTs || ts > maxTs)) continue;
        const existRo = roMap[id];
        const existingStats = String((existRo && existRo.Stats) || '').trim();
        if (/MatchStatistics\.aspx\?mID=/i.test(existingStats)) continue;
        candidates.push({ ...m, hasRoRow: Boolean(existRo) });
    }

    if (candidates.length === 0) {
        return { checked: 0, stats_added: 0, updated: [] };
    }

    const html = await fetchText('https://rfevb-web.dataproject.com/CompetitionHome.aspx?ID=167', { timeoutMs: 15000 });
    const dpMatches = parseDataProjectSm2Matches(html);
    if (dpMatches.length === 0) {
        return { checked: candidates.length, stats_added: 0, updated: [] };
    }

    const stmts = [];
    const updated = [];
    for (const c of candidates) {
        const dp = matchSm2CandidateWithDataProject(c, dpMatches);
        if (!dp) continue;
        const statsUrl = `https://rfevb-web.dataproject.com/MatchStatistics.aspx?mID=${dp.mID}&ID=167`;
        if (c.hasRoRow) {
            stmts.push(
                db.prepare('UPDATE "Resultados_Oficiales" SET "Stats" = ?, "actualizado_por" = \'Auto DataProject SM2\', "actualizado_ts" = ?, "actualizado_fecha" = ? WHERE "ID Partido" = ?')
                    .bind(statsUrl, nowMs, nowFechaHora, c.ID_Partido)
            );
        } else {
            stmts.push(
                db.prepare('INSERT INTO "Resultados_Oficiales" ("ID Partido", "Stats", "actualizado_por", "actualizado_ts", "actualizado_fecha") VALUES (?, ?, \'Auto DataProject SM2\', ?, ?)')
                    .bind(c.ID_Partido, statsUrl, nowMs, nowFechaHora)
            );
        }
        updated.push({
            id_partido: c.ID_Partido,
            partido: `${c.Equipo_Local || ''} vs ${c.Rival || ''}`,
            stats_url: statsUrl
        });
    }

    if (stmts.length > 0) {
        await runWithResultadosSchemaRetry(db, () => flushBatch(db, stmts));
    }

    return { checked: candidates.length, stats_added: updated.length, updated };
}

async function checkOfficialResultsCore(db, { soloPendientes = true, onlyPlayed = false } = {}) {
    const normText = (s) => String(s || '')
        .toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    const normParciales = (s) => String(s || '').replace(/\s+/g, '').replace(/;/g, ',');

    const getFvclTeamKey = (name) => {
        const n = normText(name);
        if (!n) return '';
        if (n.includes('molina') || (n.includes('vcv') && n.includes('maria'))) return 'vcv_maria_molina';
        if (n.includes('meseta')) return 'vcv_meseta';
        if (n.includes('abanto') || n.includes('pegamo')) return 'pegamo_abanto';
        if (n.includes('santo domingo') || n.includes('canada') || n.includes('sporting')) return 'sporting_soria';
        if (n.includes('duero') || n.includes('soria')) return 'rio_duero';
        if (n.includes('palencia')) return 'palencia';
        if (n.includes('maristas') || n.includes('inmaculada')) return 'maristas';
        if (n.includes('avila') || n.includes('muralla')) return 'avila';
        if (n.includes('burgos') || n.includes('ubu')) return 'burgos';
        if (n.includes('aule')) return 'aule';
        if (n.includes('segovoley') || n.includes('segovia')) return 'segovoley';
        if (n.includes('salamanca')) return 'salamanca';
        return n.replace(/\s+/g, '');
    };

    const [dbRowsRes, resOfRes] = await runWithResultadosSchemaRetry(db, () => Promise.all([
        db.prepare('SELECT * FROM "Ajustes" ORDER BY "timestamp" ASC').all(),
        db.prepare('SELECT "ID Partido", "Sets Oficial", "Parciales Oficial", "Streaming", "Acta" FROM "Resultados_Oficiales"').all()
    ]));
    const dbRows = (dbRowsRes && dbRowsRes.results) || [];
    const resOfMap = {};
    for (const ro of ((resOfRes && resOfRes.results) || [])) {
        resOfMap[ro["ID Partido"]] = ro;
    }

    const fetchFedJson = (url, timeoutMs = 12000) => fetchJson(url, {
        timeoutMs,
        headers: { 'Accept': 'application/json', 'User-Agent': 'VCVPlay-ResultsCheck/1.0' }
    });

    const sourceErrors = [];
    const nowMs = Date.now();
    const shouldSkipByTime = (dbTs) => onlyPlayed ? (dbTs <= 0 || dbTs >= nowMs) : (dbTs > nowMs + 2 * 3600 * 1000);

    // 1. Pre-filtrar candidatos directamente desde BD (evita descargar calendarios completos de EsVoley)
    const formattedMatches = dbRows.map(rawRow => formatMatch(rawRow, resOfMap, null, false));
    const rfevbCandidates = [];
    let hasFvcl2F = false;
    let hasFvcl2M = false;

    for (const m of formattedMatches) {
        const id = m.id_partido || '';
        const dbSets = String(m.oficial_sets || '').trim();
        const dbTs = Number(m.timestamp || 0);

        if (shouldSkipByTime(dbTs)) continue;
        if (soloPendientes && dbSets !== '') continue;

        if (id.startsWith('RFEVB_')) {
            const pId = id.replace('RFEVB_', '').trim();
            if (pId && !isNaN(Number(pId))) {
                rfevbCandidates.push({ pId, mId: id, jornada: m.jornada_eq || '' });
            }
        } else if (id.startsWith('FVCL_')) {
            const cat = (m.categoria || '').toLowerCase();
            if (cat.includes('fem')) hasFvcl2F = true;
            else hasFvcl2M = true;
        }
    }

    if (rfevbCandidates.length === 0 && !hasFvcl2F && !hasFvcl2M) {
        return { resultsDiff: [], rfevbChecked: 0, fvclChecked: 0, sourceErrors: [], resOfMap };
    }

    // 2. Consultar en paralelo solo las fuentes necesarias (con timeout por petición)
    const skippedPromise = Promise.resolve({ status: 'skipped' });
    const rfevbTimeoutMs = rfevbCandidates.length <= 12 ? 28000 : 20000;
    const [
        rfevbSettled,
        leveradeRes
    ] = await Promise.all([
        rfevbCandidates.length > 0
            ? runInChunks(rfevbCandidates, 6, async (c) => {
                const data = await fetchFedJson(`https://intranet.esvoley.es/api/competiciones/getPartido?partidoId=${c.pId}`, rfevbTimeoutMs);
                return { ...c, data: data?.content || null };
            })
            : Promise.resolve([]),
        Promise.allSettled([
            hasFvcl2F ? fetchFedJson('https://api.leverade.com/tournaments/1340439?include=teams') : skippedPromise,
            hasFvcl2F ? fetchFedJson('https://api.leverade.com/groups/3714977?include=rounds.matches.results,rounds.matches.periods.results') : skippedPromise,
            hasFvcl2M ? fetchFedJson('https://api.leverade.com/tournaments/1340440?include=teams') : skippedPromise,
            hasFvcl2M ? fetchFedJson('https://api.leverade.com/groups/3706780?include=rounds.matches.results,rounds.matches.periods.results') : skippedPromise
        ])
    ]);

    const [rF2Teams, rF2Group, rM2Teams, rM2Group] = leveradeRes;

    // 3. Parsear Leverade (2F y 2M) solo si había candidatos
    const parseLeveradeGroup = (tRes, gRes, label, needed) => {
        if (!needed) return [];
        if (tRes.status !== 'fulfilled' || gRes.status !== 'fulfilled') {
            const err = tRes.status !== 'fulfilled' ? tRes.reason?.message : gRes.reason?.message;
            sourceErrors.push(`${label}: ${err || 'Error de red'}`);
            return [];
        }
        const teamsMap = {};
        for (const inc of ((tRes.value && tRes.value.included) || [])) {
            if (inc.type === 'team') teamsMap[inc.id] = (inc.attributes && inc.attributes.name) || '';
        }
        const gInc = (gRes.value && gRes.value.included) || [];
        const roundsMap = {};
        for (const inc of gInc) {
            if (inc.type === 'round' && inc.attributes) {
                roundsMap[inc.id] = { order: inc.attributes.order, name: inc.attributes.name };
            }
        }
        const matches = gInc.filter(x => x.type === 'match' && x.attributes && x.attributes.finished);
        const results = gInc.filter(x => x.type === 'result');
        const periods = gInc.filter(x => x.type === 'period');

        return matches.map(m => {
            const homeId = m.meta && m.meta.home_team;
            const awayId = m.meta && m.meta.away_team;
            const roundId = m.relationships && m.relationships.round && m.relationships.round.data && m.relationships.round.data.id;
            const roundInfo = roundsMap[roundId] || {};
            const rawDt = m.attributes.datetime || m.attributes.date || '';
            let fedTs = 0;
            if (rawDt) {
                const parsed = Date.parse(String(rawDt).replace(' ', 'T') + 'Z');
                if (!isNaN(parsed)) fedTs = parsed;
            }
            const mRes = results.filter(r => r.relationships?.match?.data?.id === m.id && !r.relationships?.period?.data);
            const hRes = mRes.find(r => r.relationships?.team?.data?.id === homeId);
            const aRes = mRes.find(r => r.relationships?.team?.data?.id === awayId);
            const mPeriods = periods.filter(p => p.relationships?.periodable?.data?.id === m.id)
                .sort((a, b) => (a.attributes?.order || 0) - (b.attributes?.order || 0));
            const parcs = [];
            for (const p of mPeriods) {
                const pRes = results.filter(r => r.relationships?.parent?.data?.id === p.id);
                const pH = pRes.find(r => r.relationships?.team?.data?.id === homeId);
                const pA = pRes.find(r => r.relationships?.team?.data?.id === awayId);
                const valH = Number(pH?.attributes?.value || 0);
                const valA = Number(pA?.attributes?.value || 0);
                if (valH > 0 || valA > 0) {
                    parcs.push(`${valH}-${valA}`);
                }
            }
            const valSetsH = hRes?.attributes?.value;
            const valSetsA = aRes?.attributes?.value;
            const hasValidSets = valSetsH != null && valSetsA != null && (Number(valSetsH) + Number(valSetsA) >= 3);
            return {
                id: m.id,
                homeTeam: teamsMap[homeId] || '',
                awayTeam: teamsMap[awayId] || '',
                homeKey: getFvclTeamKey(teamsMap[homeId]),
                awayKey: getFvclTeamKey(teamsMap[awayId]),
                roundOrder: roundInfo.order || 0,
                fed_ts: fedTs,
                sets: hasValidSets ? `${valSetsH}-${valSetsA}` : '',
                parciales: parcs.join(', '),
                updated_at: m.attributes.updated_at || ''
            };
        }).filter(x => Boolean(x.sets));
    };

    const fvcl2F = parseLeveradeGroup(rF2Teams, rF2Group, 'FVCyL 2ª Fem.', hasFvcl2F);
    const fvcl2M = parseLeveradeGroup(rM2Teams, rM2Group, 'FVCyL 2ª Masc.', hasFvcl2M);

    // 4. Parsear resultados de RFEVB obtenidos por getPartido
    const rfevbResultsMap = new Map();
    let rfevbFailedCount = 0;
    for (const settled of rfevbSettled) {
        if (settled.status !== 'fulfilled') {
            rfevbFailedCount++;
            continue;
        }
        const item = settled.value;
        if (!item || !item.data) continue;
        const d = item.data;
        const sL = Number(d.sets_local || 0);
        const sV = Number(d.sets_visitante || 0);
        const p1L = Number(d.puntos_local_juego_1 || 0);
        const p1V = Number(d.puntos_visitante_juego_1 || 0);
        if (sL + sV >= 3 && (p1L > 0 || p1V > 0)) {
            const parcs = [];
            for (let k = 1; k <= 5; k++) {
                const l = Number(d['puntos_local_juego_' + k] || 0);
                const v = Number(d['puntos_visitante_juego_' + k] || 0);
                if (l > 0 || v > 0) parcs.push(`${l}-${v}`);
            }
            let actaUrl = null;
            if (d.imagenActa) {
                const rawActa = String(d.imagenActa).trim();
                const hrefMatch = rawActa.match(/href=['"]([^'"]+)['"]/i);
                if (hrefMatch && hrefMatch[1]) {
                    actaUrl = hrefMatch[1];
                } else if (rawActa.startsWith('http://') || rawActa.startsWith('https://')) {
                    actaUrl = rawActa;
                }
            }
            rfevbResultsMap.set(item.mId, {
                mId: item.mId,
                sets: `${sL}-${sV}`,
                parciales: parcs.join(', '),
                acta_url: actaUrl,
                streaming: d.linkStreaming || null,
                local: d.equipo_local || '',
                visitante: d.equipo_visitante || ''
            });
        }
    }
    if (rfevbFailedCount > 0) {
        sourceErrors.push(`RFEVB EsVoley: ${rfevbFailedCount} partido(s) no respondieron a tiempo`);
    }

    // 5. Comparar resultados con la BD
    const resultsDiff = [];
    let rfevbChecked = 0;
    let fvclChecked = 0;

    for (const m of formattedMatches) {
        const id = m.id_partido || '';
        const dbSets = String(m.oficial_sets || '').trim();
        const dbParc = String(m.oficial_parciales || '').trim();
        const dbTs = Number(m.timestamp || 0);

        if (shouldSkipByTime(dbTs)) continue;
        if (soloPendientes && dbSets !== '') continue;

        const cat = m.categoria || '';
        const dbUbicacion = String(m.ubicacion || '').toUpperCase() === 'LOCAL' ? 'LOCAL' : 'VISITANTE';
        const isLocalDb = dbUbicacion === 'LOCAL';
        const dbHomeName = isLocalDb ? (m.equipo_local || '') : (m.rival || '');
        const dbAwayName = isLocalDb ? (m.rival || '') : (m.equipo_local || '');
        const partidoLabel = `${dbHomeName} vs ${dbAwayName}`;

        if (id.startsWith('RFEVB_')) {
            rfevbChecked++;
            const fed = rfevbResultsMap.get(id);
            if (!fed) continue;

            let fedSets = fed.sets;
            let fedParc = fed.parciales;
            let campoInvertido = false;

            const nDbHome = normText(dbHomeName);
            const nFedHome = normText(fed.local);
            const nDbAway = normText(dbAwayName);
            const nFedAway = normText(fed.visitante);
            const sameSide = (nDbHome && nFedHome && (nDbHome.includes(nFedHome) || nFedHome.includes(nDbHome))) ||
                             (nDbAway && nFedAway && (nDbAway.includes(nFedAway) || nFedAway.includes(nDbAway)));
            const swappedSide = (nDbHome && nFedAway && (nDbHome.includes(nFedAway) || nFedAway.includes(nDbHome))) &&
                                (nDbAway && nFedHome && (nDbAway.includes(nFedHome) || nFedHome.includes(nDbAway)));
            if (!sameSide && swappedSide) {
                campoInvertido = true;
            }

            const dbActa = String(m.acta || '').trim();
            const fedActa = String(fed.acta_url || '').trim();
            const actaDiff = fedActa !== '' && dbActa === '';

            const setsDiff = dbSets !== fedSets;
            const parcDiff = normParciales(dbParc) !== normParciales(fedParc);

            if (dbSets === '' || setsDiff || parcDiff || actaDiff) {
                resultsDiff.push({
                    id_partido: id,
                    federacion: 'RFEVB',
                    categoria: cat,
                    jornada: m.jornada_eq || '',
                    partido: partidoLabel,
                    db_home: dbHomeName,
                    db_away: dbAwayName,
                    db_sets: dbSets,
                    fed_sets: fedSets,
                    db_parciales: dbParc,
                    fed_parciales: fedParc,
                    db_estado: m.estado || 'ABIERTO',
                    tipo_diferencia: dbSets === '' ? 'NUEVO' : (actaDiff && !setsDiff && !parcDiff ? 'ACTA' : 'CORRECCION'),
                    sets_diferentes: setsDiff,
                    parciales_diferentes: parcDiff,
                    acta_url: fed.acta_url || null,
                    db_acta: dbActa || null,
                    streaming: fed.streaming || null,
                    campo_invertido: campoInvertido
                });
            }
        } else if (id.startsWith('FVCL_')) {
            fvclChecked++;
            const code = cat.toLowerCase().includes('fem') ? '2F' : '2M';
            const candidates = code === '2F' ? fvcl2F : fvcl2M;
            if (candidates.length === 0) continue;

            const dbHomeKey = getFvclTeamKey(dbHomeName);
            const dbAwayKey = getFvclTeamKey(dbAwayName);
            const dbJornada = parseInt(m.jornada_eq || m.ronda_global, 10) || 0;

            const sameOrderCandidates = candidates.filter(f => f.homeKey === dbHomeKey && f.awayKey === dbAwayKey);
            const swappedOrderCandidates = candidates.filter(f => f.homeKey === dbAwayKey && f.awayKey === dbHomeKey);

            let fMatch = sameOrderCandidates.find(f =>
                (dbJornada > 0 && f.roundOrder === dbJornada) ||
                (dbTs > 0 && f.fed_ts > 0 && Math.abs(f.fed_ts - dbTs) <= 15 * 86400000)
            ) || (sameOrderCandidates.length === 1 && !sameOrderCandidates[0].roundOrder ? sameOrderCandidates[0] : null);

            let campoInvertido = false;

            if (!fMatch && swappedOrderCandidates.length > 0) {
                const swapClose = swappedOrderCandidates.find(f =>
                    (dbJornada > 0 && f.roundOrder === dbJornada) ||
                    (dbTs > 0 && f.fed_ts > 0 && Math.abs(f.fed_ts - dbTs) <= 15 * 86400000)
                );
                if (swapClose) {
                    fMatch = swapClose;
                    campoInvertido = true;
                }
            }

            if (!fMatch) continue;

            let fedSets = fMatch.sets;
            let fedParc = fMatch.parciales;

            if (campoInvertido) {
                const [sH, sA] = fedSets.split('-').map(Number);
                fedSets = `${sA}-${sH}`;
                fedParc = fedParc.split(',').map(chip => {
                    const [pH, pA] = chip.trim().split('-').map(Number);
                    return `${pA}-${pH}`;
                }).join(', ');
            }

            const setsDiff = dbSets !== fedSets;
            const parcDiff = normParciales(dbParc) !== normParciales(fedParc);

            if (dbSets === '' || setsDiff || parcDiff) {
                resultsDiff.push({
                    id_partido: id,
                    federacion: 'FVCyL',
                    categoria: cat,
                    jornada: m.jornada_eq || '',
                    partido: partidoLabel,
                    db_home: dbHomeName,
                    db_away: dbAwayName,
                    db_sets: dbSets,
                    fed_sets: fedSets,
                    db_parciales: dbParc,
                    fed_parciales: fedParc,
                    db_estado: m.estado || 'ABIERTO',
                    tipo_diferencia: dbSets === '' ? 'NUEVO' : 'CORRECCION',
                    sets_diferentes: setsDiff,
                    parciales_diferentes: parcDiff,
                    acta_url: null,
                    streaming: null,
                    campo_invertido: campoInvertido
                });
            }
        }
    }

    return { resultsDiff, rfevbChecked, fvclChecked, sourceErrors, resOfMap };
}

export async function handleMatches(action, ctx) {
    const { db, env, body, usuario, password, getAuthUser, context, crearNotificacion, broadcastPushToAll } = ctx;

    if (action === 'resolve_stream_embed') {
        try {
            const rawUrl = String(body.url || '').trim();
            if (!rawUrl) return jsonResponse({ status: 'error', message: 'URL no indicada' }, 400);
            const parsed = new URL(rawUrl);
            const host = parsed.hostname.toLowerCase();
            if (parsed.protocol !== 'https:' || (host !== 'www.siroko.com' && host !== 'siroko.com') || !parsed.pathname.startsWith('/tv/')) {
                return jsonResponse({ status: 'error', message: 'Dominio no compatible' }, 400);
            }

            if (/\/tv\/(?:[a-z]{2}\/)?embed\/\d+/i.test(parsed.pathname)) {
                return jsonResponse({ status: 'success', embed_url: parsed.href, provider: 'Siroko TV' });
            }

            const cacheKey = `${parsed.origin}${parsed.pathname}`;
            const cached = sirokoEmbedIsolateCache.get(cacheKey);
            if (cached && cached.expiresAt > Date.now()) {
                return jsonResponse({
                    status: 'success',
                    embed_url: cached.embedUrl || '',
                    is_live: Boolean(cached.isLive),
                    is_processing: Boolean(cached.isProcessing),
                    can_embed: Boolean(cached.embedUrl),
                    provider: 'Siroko TV',
                    cached: true
                });
            }

            const html = await fetchText(parsed.href, { timeoutMs: 7000 });
            const isLiveSiroko = /id=["']ceeblue-player-container["']/i.test(html) || /live\.siroko\.com\/wrts\//i.test(html);
            if (isLiveSiroko) {
                sirokoEmbedIsolateCache.set(cacheKey, { isLive: true, isProcessing: false, embedUrl: '', expiresAt: Date.now() + 180000 });
                return jsonResponse({
                    status: 'success',
                    is_live: true,
                    is_processing: false,
                    can_embed: false,
                    embed_url: '',
                    provider: 'Siroko TV'
                });
            }

            const embMatch = html.match(/https:\/\/(?:www\.)?siroko\.com\/tv\/(?:[a-z]{2}\/)?embed\/\d+/i);
            if (!embMatch) {
                return jsonResponse({ status: 'error', message: 'No se encontró reproductor embebible de Siroko TV' }, 404);
            }

            // Comprobar si el /embed/ ya tiene .mp4 / .m3u8 real o sigue apuntando al endpoint dummy sin vídeo tras acabar el directo
            let hasPlayableSource = true;
            try {
                const embHtml = await fetchText(embMatch[0], { timeoutMs: 5000 });
                hasPlayableSource = /<source[^>]+src=["'][^"']*\.(?:mp4|m3u8)/i.test(embHtml);
            } catch (eEmb) {}

            if (!hasPlayableSource) {
                sirokoEmbedIsolateCache.set(cacheKey, { isLive: false, isProcessing: true, embedUrl: '', expiresAt: Date.now() + 120000 });
                return jsonResponse({
                    status: 'success',
                    is_live: false,
                    is_processing: true,
                    can_embed: false,
                    embed_url: '',
                    provider: 'Siroko TV'
                });
            }

            sirokoEmbedIsolateCache.set(cacheKey, { isLive: false, isProcessing: false, embedUrl: embMatch[0], expiresAt: Date.now() + 6 * 3600000 });
            return jsonResponse({ status: 'success', is_live: false, is_processing: false, can_embed: true, embed_url: embMatch[0], provider: 'Siroko TV' });
        } catch (err) {
            return jsonResponse({ status: 'error', message: err.message || 'No se pudo resolver el enlace' }, 502);
        }
    }

    if (action === 'get_pronosticos_partido_data') {
        try {
            let idPartido = (body.id_partido || "").trim();
            const equipo = (body.equipo || "").trim();
            const categoria = (body.categoria || "").trim();
            const jornada = (body.jornada !== undefined && body.jornada !== null) ? String(body.jornada).trim() : "";

            let partido = null;
            if (idPartido) {
                partido = await db.prepare('SELECT * FROM "Ajustes" WHERE "ID_Partido" = ?').bind(idPartido).first();
            } else if (equipo && jornada) {
                partido = await db.prepare('SELECT * FROM "Ajustes" WHERE (lower("Equipo_Local") = lower(?) OR lower("Rival") = lower(?)) AND ("Jornada_Eq" = ? OR "Ronda_Global" = ?) LIMIT 1')
                    .bind(equipo, equipo, jornada, jornada).first();
                if (!partido) {
                    partido = await db.prepare('SELECT * FROM "Ajustes" WHERE (lower("Equipo_Local") LIKE lower(?) OR lower("Rival") LIKE lower(?)) AND ("Jornada_Eq" = ? OR "Ronda_Global" = ?) LIMIT 1')
                        .bind(`%${equipo}%`, `%${equipo}%`, jornada, jornada).first();
                }
                if (partido) idPartido = partido.ID_Partido;
            } else if (categoria && jornada) {
                partido = await db.prepare('SELECT * FROM "Ajustes" WHERE lower("Categoria") = lower(?) AND ("Jornada_Eq" = ? OR "Ronda_Global" = ?) LIMIT 1')
                    .bind(categoria, jornada, jornada).first();
                if (partido) idPartido = partido.ID_Partido;
            }

            if (!idPartido) return jsonResponse({ status: 'error', message: 'ID de partido requerido o no encontrado.' }, 400);

            const user = await getAuthUser();
            if (!user) return jsonResponse({ status: 'error', message: 'Credenciales incorrectas' }, 401);
            const canonicalUser = user.Usuario;
            const adminCheck = await db.prepare('SELECT "Admin Web", "Permiso_MVP", "Permiso_Resultados" FROM "Insignias" WHERE lower("Usuario") = lower(?)').bind(canonicalUser).first();
            const isAdmin = adminCheck && adminCheck["Admin Web"] === "X";
            const hasPerm = adminCheck && (adminCheck["Permiso_MVP"] === "X" || !!adminCheck["Permiso_Resultados"]);
            if (!isAdmin && !hasPerm) {
                return jsonResponse({ status: 'error', message: 'No tienes permisos de administrador.' }, 403);
            }

            const { results: rawPronosticos } = await db.prepare(`
                SELECT 
                    p."Timestamp" as timestamp,
                    p."Usuario" as usuario,
                    COALESCE(u."Nombre Real", p."Usuario") as nombre_real,
                    p."Sets" as sets,
                    p."Puntos Dif" as puntos_dif,
                    p."a favor o en contra del local" as signo
                FROM "Porras" p
                LEFT JOIN "Usuarios" u ON p."Usuario" = u."Usuario"
                WHERE p."ID Partido" = ?
            `).bind(idPartido).all();

            const isVis = partido && (partido.Ubicacion || '').toUpperCase() === 'VISITANTE';
            const defaultEqLocal = partido ? (isVis ? partido.Rival : partido.Equipo_Local) : '';
            const defaultEqVisitante = partido ? (isVis ? partido.Equipo_Local : partido.Rival) : '';
            const defaultUbiClub = isVis ? 'FUERA' : 'CASA';

            const pronosticos = (rawPronosticos || []).map(pr => ({
                usuario: pr.usuario,
                nombre_real: pr.nombre_real || pr.usuario,
                sets: pr.sets || '',
                puntos_dif: pr.puntos_dif !== undefined && pr.puntos_dif !== null ? pr.puntos_dif : 0,
                signo: pr.signo || '',
                timestamp: pr.timestamp || '',
                equipo_local: pr.equipo_local || defaultEqLocal,
                equipo_visitante: pr.equipo_visitante || defaultEqVisitante,
                ubicacion_club: defaultUbiClub,
                rival: partido ? partido.Rival : ''
            }));

            pronosticos.sort((a, b) => (a.usuario || '').localeCompare(b.usuario || ''));

            return jsonResponse({
                status: 'success',
                id_partido: idPartido,
                partido: partido || null,
                total: pronosticos.length,
                pronosticos: pronosticos
            });
        } catch(err) {
            console.error("Error get_pronosticos_partido_data:", err);
            return jsonResponse({ status: 'error', message: 'Error interno obteniendo pronósticos.' }, 500);
        }
    }

    if (action === 'save_resultado_admin') {
        const { id_partido, sets, parciales, streaming, acta, acta_url, stats, stats_url, mvp_candidatos, mvp_oficial, mvp_stats, mvp_publicacion_ts } = body;
        const finalActa = (acta !== undefined) ? (acta || '') : ((acta_url !== undefined) ? (acta_url || '') : undefined);
        const finalStats = (stats !== undefined) ? (stats || '') : ((stats_url !== undefined) ? (stats_url || '') : undefined);
        const user = await getAuthUser();
        if (!user) return jsonResponse({ status: 'error', message: 'Credenciales incorrectas' }, 401);

        const canonicalUser = user.Usuario || usuario;
        const adminCheck = await db.prepare('SELECT "Admin Web", "Permiso_MVP", "Permiso_Resultados" FROM "Insignias" WHERE lower("Usuario") = lower(?)').bind(canonicalUser).first();
        const isAdmin = adminCheck && adminCheck["Admin Web"] === "X";
        const hasMvpPerm = adminCheck && (adminCheck["Admin Web"] === "X" || adminCheck["Permiso_MVP"] === "X");
        const resPermStr = (adminCheck && adminCheck["Permiso_Resultados"]) ? adminCheck["Permiso_Resultados"] : "";
        
        // Los resultados oficiales (sets/parciales) solo pueden editarlos los administradores.
        // Los usuarios con Permiso_Resultados delegado solo pueden editar enlaces (streaming, acta, stats).
        const canEditResults = Boolean(isAdmin);
        let canEditLinks = Boolean(isAdmin);
        let preloadedMatchRow = null;
        if (!canEditLinks && resPermStr) {
            if (resPermStr === "TODOS" || resPermStr === "X") {
                canEditLinks = true;
            } else {
                preloadedMatchRow = await db.prepare('SELECT "Equipo_Local", "Rival", "Categoria" FROM "Ajustes" WHERE "ID_Partido" = ?').bind(id_partido).first();
                if (preloadedMatchRow) {
                    const eqLoc = (preloadedMatchRow["Equipo_Local"] || "").toLowerCase();
                    const eqRiv = (preloadedMatchRow["Rival"] || "").toLowerCase();
                    const pList = resPermStr.toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
                    if (pList.some(p => eqLoc.includes(p) || eqRiv.includes(p))) {
                        canEditLinks = true;
                    }
                }
            }
        }
        
        const isMvpAction = (mvp_candidatos !== undefined || body.mvp_visible !== undefined || mvp_oficial !== undefined);
        const canEditMvp = Boolean(hasMvpPerm && isMvpAction);

        if (!canEditResults && !canEditLinks && !canEditMvp) {
            return jsonResponse({ status: 'error', message: 'No tienes permisos para modificar los enlaces o datos de este equipo/partido.' }, 403);
        }

        const candStr = Array.isArray(mvp_candidatos) ? JSON.stringify(mvp_candidatos) : (mvp_candidatos || '');
        const statsStr = Array.isArray(mvp_stats) ? JSON.stringify(mvp_stats) : (mvp_stats || '');
        const { mvp_visible, mvp_cierre_votacion_ts } = body;
        const visibleVal = (mvp_visible === false || mvp_visible === 0 || mvp_visible === '0' || mvp_visible === 'OCULTAR') ? 0 : 1;

        try {
            const nowTs = Date.now();
            const nowFechaHora = new Date().toLocaleString("es-ES", { timeZone: "Europe/Madrid" });
            const exist = await db.prepare('SELECT * FROM "Resultados_Oficiales" WHERE "ID Partido" = ?').bind(id_partido).first();
            
            const buildSaveStmt = () => {
                if (!canEditMvp) {
                    if (exist) {
                        const finalSets = (canEditResults && sets !== undefined) ? (sets || '') : (exist["Sets Oficial"] || '');
                        const finalParc = (canEditResults && parciales !== undefined) ? (parciales || '') : (exist["Parciales Oficial"] || '');
                        const finalStream = (canEditLinks && streaming !== undefined) ? (streaming || '') : (exist["Streaming"] || '');
                        const finalActaStr = (canEditLinks && finalActa !== undefined) ? finalActa : (exist["Acta"] || '');
                        const finalStatsStr = (canEditLinks && finalStats !== undefined) ? finalStats : (exist["Stats"] || '');
                        return db.prepare('UPDATE "Resultados_Oficiales" SET "Sets Oficial" = ?, "Parciales Oficial" = ?, "Streaming" = ?, "Acta" = ?, "Stats" = ?, "actualizado_por" = ?, "actualizado_ts" = ?, "actualizado_fecha" = ? WHERE "ID Partido" = ?')
                            .bind(finalSets, finalParc, finalStream, finalActaStr, finalStatsStr, canonicalUser, nowTs, nowFechaHora, id_partido);
                    }
                    return db.prepare('INSERT INTO "Resultados_Oficiales" ("ID Partido", "Sets Oficial", "Parciales Oficial", "Streaming", "Acta", "Stats", "actualizado_por", "actualizado_ts", "actualizado_fecha") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
                        .bind(id_partido, canEditResults ? (sets || '') : '', canEditResults ? (parciales || '') : '', canEditLinks ? (streaming || '') : '', canEditLinks ? (finalActa || '') : '', canEditLinks ? (finalStats || '') : '', canonicalUser, nowTs, nowFechaHora);
                }

                if (exist) {
                    const finalSets = (canEditResults && sets !== undefined) ? (sets || '') : (exist["Sets Oficial"] || '');
                    const finalParc = (canEditResults && parciales !== undefined) ? (parciales || '') : (exist["Parciales Oficial"] || '');
                    const finalStream = (canEditLinks && streaming !== undefined) ? (streaming || '') : (exist["Streaming"] || '');
                    const finalCand = (mvp_candidatos !== undefined) ? candStr : (exist["mvp_candidatos"] || '');

                    let sql = 'UPDATE "Resultados_Oficiales" SET "Sets Oficial" = ?, "Parciales Oficial" = ?, "Streaming" = ?, "mvp_candidatos" = ?, "actualizado_por" = ?, "actualizado_ts" = ?, "actualizado_fecha" = ?';
                    const params = [finalSets, finalParc, finalStream, finalCand, canonicalUser, nowTs, nowFechaHora];
                    if (canEditLinks && finalActa !== undefined) {
                        sql += ', "Acta" = ?';
                        params.push(finalActa);
                    }
                    if (canEditLinks && finalStats !== undefined) {
                        sql += ', "Stats" = ?';
                        params.push(finalStats);
                    }
                    if (mvp_oficial !== undefined) {
                        sql += ', "mvp_oficial" = ?, "mvp_proclamado_ts" = ?';
                        params.push(mvp_oficial || '');
                        params.push((mvp_oficial && String(mvp_oficial).trim() !== '') ? Date.now() : 0);
                    }
                    if (mvp_stats !== undefined) {
                        sql += ', "mvp_stats" = ?';
                        params.push(statsStr);
                    }
                    if (mvp_visible !== undefined) {
                        sql += ', "mvp_visible" = ?';
                        params.push(visibleVal);
                    }
                    if (mvp_cierre_votacion_ts !== undefined) {
                        sql += ', "mvp_cierre_votacion_ts" = ?';
                        params.push(parseInt(mvp_cierre_votacion_ts) || 0);
                    }
                    if (mvp_publicacion_ts !== undefined) {
                        sql += ', "mvp_publicacion_ts" = ?';
                        params.push(parseInt(mvp_publicacion_ts) || 0);
                    }
                    sql += ' WHERE "ID Partido" = ?';
                    params.push(id_partido);
                    return db.prepare(sql).bind(...params);
                }

                const proclamadoTs = (mvp_oficial && String(mvp_oficial).trim() !== '') ? Date.now() : 0;
                const pubTs = (mvp_publicacion_ts !== undefined) ? (parseInt(mvp_publicacion_ts) || 0) : 0;
                const cierreTs = (mvp_cierre_votacion_ts !== undefined) ? (parseInt(mvp_cierre_votacion_ts) || 0) : 0;
                return db.prepare('INSERT INTO "Resultados_Oficiales" ("ID Partido", "Sets Oficial", "Parciales Oficial", "Streaming", "Acta", "Stats", "mvp_candidatos", "mvp_oficial", "mvp_stats", "mvp_visible", "mvp_proclamado_ts", "mvp_cierre_votacion_ts", "mvp_publicacion_ts", "actualizado_por", "actualizado_ts", "actualizado_fecha") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
                    .bind(id_partido, canEditResults ? (sets || '') : '', canEditResults ? (parciales || '') : '', canEditLinks ? (streaming || '') : '', canEditLinks ? (finalActa || '') : '', canEditLinks ? (finalStats || '') : '', candStr, mvp_oficial || '', statsStr, visibleVal, proclamadoTs, cierreTs, pubTs, canonicalUser, nowTs, nowFechaHora);
            };

            const postStmts = [buildSaveStmt()];
            if (canEditResults && sets) postStmts.push(db.prepare('UPDATE "Ajustes" SET "Estado" = \'CERRADO\' WHERE "ID_Partido" = ?').bind(id_partido));
            const affectsScoring = Boolean((canEditResults && (sets !== undefined || parciales !== undefined)) || mvp_oficial !== undefined);
            if (affectsScoring) {
                postStmts.push(db.prepare("DELETE FROM Cache_App WHERE clave LIKE 'userPointsInLiga%' OR clave LIKE 'statsLigas%'"));
            }
            if (visibleVal === 0) {
                postStmts.push(db.prepare("DELETE FROM Cache_App WHERE clave = ?").bind('NOTIF_MVP_OPEN_' + id_partido));
            }

            try {
                await flushBatch(db, postStmts);
            } catch (saveErr) {
                if (isSchemaMissingErr(saveErr)) {
                    await ensureResultadosMvpSchema(db);
                    await flushBatch(db, postStmts);
                } else {
                    throw saveErr;
                }
            }

            // Si la votación de MVP se oculta o se proclama ganador oficial, desactivar la notificación activa
            if (visibleVal === 0 || (mvp_oficial && String(mvp_oficial).trim() !== '')) {
                try {
                    await db.prepare('UPDATE "Notificaciones" SET "Activa" = 0 WHERE "Titulo" LIKE \'%MVP VALCYL%\'').run();
                } catch(e) {}
            }

            // Comprobar si se ha iniciado/publicado la votación del MVP VALCYL de SM2
            if (isMvpAction && visibleVal === 1 && candStr && candStr.length > 5 && candStr !== '[]') {
                try {
                    const notifKey = 'NOTIF_MVP_OPEN_' + id_partido;
                    const [mMatch, alreadyNotif] = await Promise.all([
                        preloadedMatchRow
                            ? Promise.resolve(preloadedMatchRow)
                            : db.prepare('SELECT "Equipo_Local", "Rival", "Categoria" FROM "Ajustes" WHERE "ID_Partido" = ?').bind(id_partido).first(),
                        db.prepare("SELECT valor FROM Cache_App WHERE clave = ?").bind(notifKey).first().catch(() => null)
                    ]);
                    const cat = String(mMatch?.Categoria || '').toUpperCase();
                    const eqLoc = String(mMatch?.Equipo_Local || '').toUpperCase();
                    const isSM2 = cat.includes('SM2') || cat.includes('SUPERLIGA') || String(id_partido).startsWith('RFEVB_') || eqLoc.includes('VALCYL') || eqLoc.includes('UNIVERSIDAD DE VALLADOLID');

                    if (isSM2 && !alreadyNotif) {
                        await flushBatch(db, [
                            db.prepare("INSERT OR REPLACE INTO Cache_App (clave, valor, timestamp) VALUES (?, ?, ?)").bind(notifKey, String(Date.now()), Date.now()),
                            db.prepare('UPDATE "Notificaciones" SET "Activa" = 0 WHERE "Titulo" LIKE \'%MVP VALCYL%\'')
                        ]).catch(async () => {
                            await db.prepare("INSERT OR REPLACE INTO Cache_App (clave, valor, timestamp) VALUES (?, ?, ?)").bind(notifKey, String(Date.now()), Date.now()).run();
                        });

                        const cierreTs = parseInt(mvp_cierre_votacion_ts) || (exist ? parseInt(exist.mvp_cierre_votacion_ts) : 0);
                        const horaCierreStr = formatMadridClock(cierreTs, 'las ') || "las 12:00";
                        const horaCierreHtml = cierreTs > 0
                            ? `<span data-local-ts="${cierreTs}">${horaCierreStr}</span>`
                            : horaCierreStr;

                        const rivalStr = (mMatch && mMatch.Rival) ? ` contra ${mMatch.Rival}` : '';
                        const titMVP = '👑 ¡Votación MVP VALCYL abierta!';
                        const msgMVPPush = `¡Ya puedes votar al MVP VALCYL de Superliga 2 Masculino${rivalStr}! Entra a la Cartelera para apoyar a tu jugador favorito. Recuerda que tienes hasta ${horaCierreStr} para emitir tu voto.`;
                        const msgMVPInApp = `¡Ya puedes votar al MVP VALCYL de Superliga 2 Masculino${rivalStr}! Entra a la Cartelera para apoyar a tu jugador favorito. Recuerda que tienes hasta ${horaCierreHtml} para emitir tu voto.`;

                        await crearNotificacion(db, {
                            titulo: titMVP,
                            mensaje: msgMVPInApp,
                            tipo: 'Aviso',
                            importancia: 'ALTA',
                            visibilidad: 'MOSTRAR',
                            activa: 1
                        });

                        const pushPromise = broadcastPushToAll(db, env, {
                            title: titMVP,
                            body: msgMVPPush,
                            url: `/?partido=${id_partido}`,
                            tipo: 'MVP_OPEN',
                            data: cierreTs > 0 ? { local_times: [{ ts: cierreTs, fallback: horaCierreStr }] } : {}
                        });
                        if (context && typeof context.waitUntil === 'function') {
                            context.waitUntil(pushPromise);
                        } else {
                            await pushPromise.catch(e => console.warn(e));
                        }
                    }
                } catch(eMvpNotif) {
                    console.warn("Error generando notificacion de MVP VALCYL:", eMvpNotif);
                }
            }

            if (typeof ctx.invalidateIsolateCache === 'function') {
                ctx.invalidateIsolateCache();
            }

            return jsonResponse({ status: 'success', message: 'Resultados y datos guardados con éxito' });
        } catch(sqlErr) {
            console.error("Error SQL en save_resultado_admin:", sqlErr);
            return jsonResponse({ status: 'error', message: 'Error de base de datos: ' + sqlErr.message }, 500);
        }
    }

    if (action === 'admin_check_official_schedules') {
        const user = await getAuthUser();
        if (!user) return jsonResponse({ status: 'error', message: 'Credenciales inválidas' }, 401);
        const adminCheck = await db.prepare('SELECT "Admin Web" FROM "Insignias" WHERE "Usuario" = ?').bind(usuario).first();
        if (!adminCheck || adminCheck["Admin Web"] !== "X") {
            return jsonResponse({ status: 'error', message: 'No tienes permisos de administrador.' }, 403);
        }

        const incluirPasados = Boolean(body.incluir_pasados);

        const formatTsToMadridStr = (ts) => {
            if (!ts || isNaN(ts)) return 'Sin fecha';
            const d = new Date(Number(ts));
            const parts = new Intl.DateTimeFormat('en-GB', {
                timeZone: 'Europe/Madrid',
                year: 'numeric', month: '2-digit', day: '2-digit',
                hour: '2-digit', minute: '2-digit', hour12: false
            }).formatToParts(d);
            const get = (t) => (parts.find(p => p.type === t) || {}).value || '';
            const hh = get('hour') === '24' ? '00' : get('hour');
            return `${get('day')}/${get('month')}/${get('year')} ${hh}:${get('minute')}`;
        };

        const normText = (s) => String(s || '')
            .toLowerCase()
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9\s]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();

        const normVenueCore = (s) => {
            let n = normText(s);
            // Expandir abreviaturas españolas habituales
            n = n.replace(/\bfdez\b/g, 'fernandez')
                 .replace(/\bavda\b/g, 'avenida')
                 .replace(/\bsta\b/g, 'santa')
                 .replace(/\bsto\b/g, 'santo')
                 .replace(/\bntra\b/g, 'nuestra')
                 .replace(/\bsra\b/g, 'senora')
                 .replace(/\buniv\b/g, 'universitario');
            // Quitar prefijos comunes de instalaciones para comparar el nombre real
            n = n.replace(/\b(polideportivo|pabellon|pab|p|municipal|campus|deportivo|colegio|pista|cdm|cp)\b/g, ' ')
                 .replace(/\s+/g, ' ')
                 .trim();
            return n;
        };

        const isVenueDifferent = (dbPab, fedPab) => {
            const fedClean = String(fedPab || '').replace(/,\s*$/, '').trim();
            if (!fedClean) return false;
            const dbClean = String(dbPab || '').replace(/,\s*$/, '').trim();
            if (!dbClean || normText(dbClean) === 'por definir' || normText(dbClean) === 'sin definir') return true;
            const nDb = normText(dbClean);
            const nFed = normText(fedClean);
            if (nDb === nFed || nDb.includes(nFed) || nFed.includes(nDb)) return false;
            const cDb = normVenueCore(dbClean);
            const cFed = normVenueCore(fedClean);
            if (!cDb || !cFed) return false;
            if (cDb === cFed || cDb.includes(cFed) || cFed.includes(cDb)) return false;
            // Comparación por tokens clave (al menos el 70% de tokens significativos del más corto coinciden)
            const tDb = cDb.split(' ').filter(w => w.length >= 3);
            const tFed = cFed.split(' ').filter(w => w.length >= 3);
            if (tDb.length > 0 && tFed.length > 0) {
                const shorter = tDb.length <= tFed.length ? tDb : tFed;
                const longer = tDb.length <= tFed.length ? tFed : tDb;
                let hits = 0;
                for (const w of shorter) {
                    if (longer.some(lw => lw === w || (w.length >= 5 && lw.length >= 5 && (lw.includes(w.slice(0, 5)) || w.includes(lw.slice(0, 5)))))) {
                        hits++;
                    }
                }
                if (hits / shorter.length >= 0.7) return false;
            }
            return true;
        };

        try {
            const [dbRowsRes, resOfRes] = await Promise.all([
                db.prepare('SELECT * FROM "Ajustes" ORDER BY "timestamp" ASC').all(),
                db.prepare('SELECT "ID Partido", "Sets Oficial" FROM "Resultados_Oficiales"').all()
            ]);
            const dbRows = (dbRowsRes && dbRowsRes.results) || [];
            const resOfMap = {};
            for (const ro of ((resOfRes && resOfRes.results) || [])) {
                resOfMap[ro["ID Partido"]] = ro;
            }

            // Helper reutilizable para parsear fecha/hora de RFEVB (incluyendo hora peninsular de Canarias)
            const parseRfevbSchedule = (rawFechaStr, rawHoraStr) => {
                const rawFecha = String(rawFechaStr || '').trim();
                const rawHora = String(rawHoraStr || '').trim();
                const penMatch = rawHora.match(/\((\d{1,2}:\d{2})\s*en\s*la\s*pen[ií]nsula\)/i);
                const baseMatch = rawHora.match(/(\d{1,2}:\d{2})/);
                const esCanarias = Boolean(penMatch);
                const horaFinal = penMatch ? penMatch[1].padStart(5, '0') : (baseMatch ? baseMatch[1].padStart(5, '0') : '');

                let fedTs = 0;
                let fedFechaStr = 'Sin fecha';
                if (rawFecha && horaFinal) {
                    const fParts = rawFecha.split('/').map(Number);
                    const hParts = horaFinal.split(':').map(Number);
                    if (fParts.length === 3 && hParts.length === 2 && !fParts.some(isNaN) && !hParts.some(isNaN)) {
                        let [d, mo, y] = fParts;
                        let [hh, mm] = hParts;
                        if (esCanarias && baseMatch) {
                            const localH = parseInt(baseMatch[1].split(':')[0], 10);
                            if (localH >= 23 && hh === 0) {
                                const nextDay = new Date(Date.UTC(y, mo - 1, d + 1));
                                y = nextDay.getUTCFullYear();
                                mo = nextDay.getUTCMonth() + 1;
                                d = nextDay.getUTCDate();
                            }
                        }
                        fedTs = getMadridTimestamp(y, mo - 1, d, hh, mm);
                        fedFechaStr = formatTsToMadridStr(fedTs);
                    }
                }
                return { fedTs, fedFechaStr, esCanarias, rawHora };
            };

            const nowMs = Date.now();
            const getRfevbGroupKey = (catStr) => {
                const u = String(catStr || '').toUpperCase();
                if (u.includes('SM2') || u.includes('SUPERLIGA')) return 'SM2';
                if (u.includes('FEM')) return '1F';
                return '1M';
            };

            // 7 peticiones en paralelo con timeout para evitar bloqueos si EsVoley tarda
            const fetchScheduleJson = (url, timeoutMs = 25000) => fetchJson(url, {
                timeoutMs,
                headers: { 'Accept': 'application/json', 'User-Agent': 'VCVPlay-ScheduleCheck/1.0' }
            });

            const [
                rSm2, r1M, r1F,
                rF2Teams, rF2Group,
                rM2Teams, rM2Group
            ] = await Promise.allSettled([
                fetchScheduleJson('https://intranet.esvoley.es/api/competiciones/getJornadasCalendario?grupoId=87'),
                fetchScheduleJson('https://intranet.esvoley.es/api/competiciones/getJornadasCalendario?grupoId=100'),
                fetchScheduleJson('https://intranet.esvoley.es/api/competiciones/getJornadasCalendario?grupoId=237'),
                fetchScheduleJson('https://api.leverade.com/tournaments/1340439?include=teams', 10000),
                fetchScheduleJson('https://api.leverade.com/groups/3714977?include=rounds.matches.facility', 10000),
                fetchScheduleJson('https://api.leverade.com/tournaments/1340440?include=teams', 10000),
                fetchScheduleJson('https://api.leverade.com/groups/3706780?include=rounds.matches.facility', 10000)
            ]);

            const sourceErrors = [];

            // 1. Indexar partidos RFEVB por ID ('RFEVB_' + id)
            const rfevbMap = new Map();
            const failedRfevbGroups = new Set();
            const rfevbSources = [
                { key: 'SM2', label: 'RFEVB SM2', res: rSm2 },
                { key: '1M', label: 'RFEVB 1ª Masc.', res: r1M },
                { key: '1F', label: 'RFEVB 1ª Fem.', res: r1F }
            ];
            for (const src of rfevbSources) {
                if (src.res.status !== 'fulfilled') {
                    failedRfevbGroups.add(src.key);
                    sourceErrors.push(`${src.label} (usando respaldo por partido): ${src.res.reason ? src.res.reason.message : 'Error de red'}`);
                    continue;
                }
                const jornadas = (src.res.value && src.res.value.content) || [];
                for (const j of jornadas) {
                    for (const p of (j.partidos || [])) {
                        const parsed = parseRfevbSchedule(p.fecha, p.hora);
                        rfevbMap.set('RFEVB_' + p.id, {
                            id: 'RFEVB_' + p.id,
                            jornada: j.numero,
                            fed_fecha: parsed.fedFechaStr,
                            fed_ts: parsed.fedTs,
                            pabellon: String(p.pabellon || '').trim(),
                            es_canarias: parsed.esCanarias,
                            raw_hora: parsed.rawHora,
                            local: p.equipo_local || p.nombre_equipo_local || '',
                            visitante: p.equipo_visitante || p.nombre_equipo_visitante || '',
                            postponed: Boolean(p.esAplazado),
                            canceled: Boolean(p.esSuspendido)
                        });
                    }
                }
            }

            // Respaldo automático con getPartido si alguna categoría RFEVB falló/agotó timeout en getJornadasCalendario
            if (failedRfevbGroups.size > 0) {
                const fallbackCandidates = [];
                for (const rawRow of dbRows) {
                    const m = formatMatch(rawRow, resOfMap, null, false);
                    const id = m.id_partido || '';
                    if (!id.startsWith('RFEVB_')) continue;
                    if (!failedRfevbGroups.has(getRfevbGroupKey(m.categoria))) continue;
                    const pId = id.replace('RFEVB_', '').trim();
                    if (!pId || isNaN(Number(pId))) continue;

                    const estado = String(m.estado || '').toUpperCase();
                    const hasOfficialResult = Boolean(m.oficial_sets && String(m.oficial_sets).trim() !== '');
                    const dbTs = Number(m.timestamp || 0);
                    const isPast = hasOfficialResult || estado === 'CERRADO' || estado === 'FINALIZADO' || (dbTs > 0 && dbTs < nowMs - 12 * 3600 * 1000);
                    if (!incluirPasados && isPast) continue;

                    fallbackCandidates.push({ id, pId, jornada: m.jornada_eq || '', dbTs });
                }
                fallbackCandidates.sort((a, b) => (a.dbTs || 0) - (b.dbTs || 0));
                const limitedFallback = fallbackCandidates.slice(0, 24);
                if (limitedFallback.length > 0) {
                    const fbSettled = await runInChunks(limitedFallback, 6, async (c) => {
                        const data = await fetchScheduleJson(`https://intranet.esvoley.es/api/competiciones/getPartido?partidoId=${c.pId}`, 22000);
                        return { ...c, data: data?.content || null };
                    });
                    for (const s of fbSettled) {
                        if (s.status !== 'fulfilled' || !s.value || !s.value.data) continue;
                        const d = s.value.data;
                        const fh = String(d.fecha_hora || '').trim();
                        const spaceIdx = fh.indexOf(' ');
                        const rawFecha = spaceIdx > 0 ? fh.slice(0, spaceIdx) : (d.fecha || '');
                        const rawHora = spaceIdx > 0 ? fh.slice(spaceIdx + 1) : (d.hora || '');
                        const parsed = parseRfevbSchedule(rawFecha, rawHora);
                        rfevbMap.set(s.value.id, {
                            id: s.value.id,
                            jornada: s.value.jornada,
                            fed_fecha: parsed.fedFechaStr,
                            fed_ts: parsed.fedTs,
                            pabellon: String(d.pabellon || '').trim(),
                            es_canarias: parsed.esCanarias,
                            raw_hora: parsed.rawHora,
                            local: d.equipo_local || '',
                            visitante: d.equipo_visitante || '',
                            postponed: Boolean(d.esAplazado),
                            canceled: Boolean(d.esSuspendido)
                        });
                    }
                }
            }

            // 2. Parsear partidos FVCyL (2ª Fem. Oro y 2ª Masc.)
            const fvclMatches = { '2F': [], '2M': [] };
            const fvclSources = [
                { code: '2F', label: 'FVCyL 2ª Fem. Oro', tRes: rF2Teams, gRes: rF2Group },
                { code: '2M', label: 'FVCyL 2ª Masc.', tRes: rM2Teams, gRes: rM2Group }
            ];
            for (const src of fvclSources) {
                if (src.tRes.status !== 'fulfilled' || src.gRes.status !== 'fulfilled') {
                    const errMsg = src.tRes.status !== 'fulfilled'
                        ? (src.tRes.reason && src.tRes.reason.message)
                        : (src.gRes.reason && src.gRes.reason.message);
                    sourceErrors.push(`${src.label}: ${errMsg || 'Error de red'}`);
                    continue;
                }
                const teamsMap = {};
                for (const inc of ((src.tRes.value && src.tRes.value.included) || [])) {
                    if (inc.type === 'team') teamsMap[inc.id] = (inc.attributes && inc.attributes.name) || '';
                }
                const facilitiesMap = {};
                const roundsMap = {};
                const gIncluded = (src.gRes.value && src.gRes.value.included) || [];
                for (const inc of gIncluded) {
                    if (inc.type === 'facility' && inc.attributes) {
                        const fn = String(inc.attributes.name || '').replace(/,\s*$/, '').trim();
                        const fc = String(inc.attributes.city || '').trim();
                        facilitiesMap[inc.id] = fc && !normText(fn).includes(normText(fc)) ? `${fn}, ${fc}` : fn;
                    } else if (inc.type === 'round' && inc.attributes) {
                        roundsMap[inc.id] = { order: inc.attributes.order, name: inc.attributes.name };
                    }
                }
                for (const inc of gIncluded) {
                    if (inc.type !== 'match' || !inc.attributes) continue;
                    const homeId = inc.meta && inc.meta.home_team;
                    const awayId = inc.meta && inc.meta.away_team;
                    const homeName = teamsMap[homeId] || '';
                    const awayName = teamsMap[awayId] || '';
                    if (!homeName || !awayName) continue;

                    const facId = inc.relationships && inc.relationships.facility && inc.relationships.facility.data && inc.relationships.facility.data.id;
                    const roundId = inc.relationships && inc.relationships.round && inc.relationships.round.data && inc.relationships.round.data.id;
                    const roundInfo = roundsMap[roundId] || {};

                    const rawDt = inc.attributes.datetime || inc.attributes.date || '';
                    let fedTs = 0;
                    let fedFechaStr = 'Sin fecha';
                    if (rawDt) {
                        const parsed = Date.parse(String(rawDt).replace(' ', 'T') + 'Z');
                        if (!isNaN(parsed)) {
                            fedTs = parsed;
                            fedFechaStr = formatTsToMadridStr(parsed);
                        }
                    }

                    fvclMatches[src.code].push({
                        matchId: inc.id,
                        roundOrder: roundInfo.order || 0,
                        roundName: roundInfo.name || '',
                        homeTeam: homeName,
                        awayTeam: awayName,
                        fed_ts: fedTs,
                        fed_fecha: fedFechaStr,
                        pabellon: facilitiesMap[facId] || '',
                        finished: Boolean(inc.attributes.finished),
                        postponed: Boolean(inc.attributes.postponed),
                        canceled: Boolean(inc.attributes.canceled),
                        updated_at: inc.attributes.updated_at || ''
                    });
                }
            }

            // 3. Cotejar todos los partidos de la tabla Ajustes
            const getFvclTeamKey = (name) => {
                const n = normText(name);
                if (!n) return '';
                if (n.includes('molina') || (n.includes('vcv') && n.includes('maria'))) return 'vcv_maria_molina';
                if (n.includes('meseta')) return 'vcv_meseta';
                if (n.includes('abanto') || n.includes('pegamo')) return 'pegamo_abanto';
                if (n.includes('santo domingo') || n.includes('canada') || n.includes('sporting')) return 'sporting_soria';
                if (n.includes('duero') || n.includes('soria')) return 'rio_duero';
                if (n.includes('palencia')) return 'palencia';
                if (n.includes('maristas') || n.includes('inmaculada')) return 'maristas';
                if (n.includes('avila') || n.includes('muralla')) return 'avila';
                if (n.includes('burgos') || n.includes('ubu')) return 'burgos';
                if (n.includes('aule')) return 'aule';
                if (n.includes('segovoley') || n.includes('segovia')) return 'segovoley';
                if (n.includes('salamanca')) return 'salamanca';
                return n.replace(/\s+/g, '');
            };
            const changes = [];
            let rfevbChecked = 0;
            let fvclChecked = 0;

            for (const rawRow of dbRows) {
                const m = formatMatch(rawRow, resOfMap, null, false);
                const id = m.id_partido || '';
                const estado = String(m.estado || '').toUpperCase();
                const hasOfficialResult = Boolean(m.oficial_sets && String(m.oficial_sets).trim() !== '');
                const dbTs = Number(m.timestamp || 0);
                const isPast = hasOfficialResult || estado === 'CERRADO' || estado === 'FINALIZADO' || (dbTs > 0 && dbTs < nowMs - 12 * 3600 * 1000);
                if (!incluirPasados && isPast) continue;

                const cat = m.categoria || '';
                const dbFechaStr = dbTs > 0 ? formatTsToMadridStr(dbTs) : (rawRow.Fecha || 'Sin fecha');
                const dbPabellon = String(m.pabellon || '').trim();
                const dbUbicacion = String(m.ubicacion || '').toUpperCase() === 'LOCAL' ? 'LOCAL' : 'VISITANTE';
                const isLocalDb = dbUbicacion === 'LOCAL';
                const dbHomeName = isLocalDb ? (m.equipo_local || '') : (m.rival || '');
                const dbAwayName = isLocalDb ? (m.rival || '') : (m.equipo_local || '');
                const partidoLabel = `${dbHomeName} vs ${dbAwayName}`;

                if (id.startsWith('RFEVB_')) {
                    const fed = rfevbMap.get(id);
                    if (!fed) continue;
                    rfevbChecked++;

                    const cambioFechaHora = fed.fed_ts > 0
                        ? (dbTs <= 0 || Math.abs(fed.fed_ts - dbTs) >= 60000 || dbFechaStr !== fed.fed_fecha)
                        : false;
                    const cambioPabellon = isVenueDifferent(dbPabellon, fed.pabellon);

                    // Detectar inversión de campo en RFEVB
                    const nDbHome = normText(dbHomeName);
                    const nDbAway = normText(dbAwayName);
                    const nFedHome = normText(fed.local);
                    const nFedAway = normText(fed.visitante);
                    const sameSide = (nDbHome && nFedHome && (nDbHome.includes(nFedHome) || nFedHome.includes(nDbHome))) ||
                                     (nDbAway && nFedAway && (nDbAway.includes(nFedAway) || nFedAway.includes(nDbAway)));
                    const swappedSide = (nDbHome && nFedAway && (nDbHome.includes(nFedAway) || nFedAway.includes(nDbHome))) &&
                                        (nDbAway && nFedHome && (nDbAway.includes(nFedHome) || nFedHome.includes(nDbAway)));
                    const campoInvertido = !sameSide && swappedSide;
                    const fedUbicacion = campoInvertido ? (isLocalDb ? 'VISITANTE' : 'LOCAL') : dbUbicacion;
                    const fedFinalizado = Boolean(fed.fed_ts > 0 && fed.fed_ts < nowMs - 4 * 3600 * 1000);

                    if (cambioFechaHora || cambioPabellon || campoInvertido || fed.canceled || (fedFinalizado && !isPast)) {
                        changes.push({
                            id_partido: id,
                            federacion: 'RFEVB',
                            categoria: cat,
                            jornada: m.jornada_eq || fed.jornada || '',
                            partido: (fed.local && fed.visitante) ? `${fed.local} vs ${fed.visitante}` : partidoLabel,
                            db_fecha: dbFechaStr,
                            fed_fecha: fed.fed_fecha,
                            fed_timestamp: fed.fed_ts,
                            db_pabellon: dbPabellon || 'Por definir',
                            fed_pabellon: fed.pabellon || dbPabellon,
                            db_ubicacion: dbUbicacion,
                            fed_ubicacion: fedUbicacion,
                            cambio_fecha_hora: cambioFechaHora,
                            cambio_pabellon: cambioPabellon,
                            campo_invertido: campoInvertido,
                            fed_finalizado: fedFinalizado,
                            es_canarias: fed.es_canarias,
                            postponed: Boolean(fed.postponed),
                            canceled: Boolean(fed.canceled),
                            updated_at: ''
                        });
                    }
                } else if (id.startsWith('FVCL_')) {
                    const code = cat.toLowerCase().includes('fem') ? '2F' : '2M';
                    const candidates = fvclMatches[code] || [];
                    if (candidates.length === 0) continue;

                    const dbHomeKey = getFvclTeamKey(dbHomeName);
                    const dbAwayKey = getFvclTeamKey(dbAwayName);

                    const sameOrderMatch = candidates.find(f =>
                        getFvclTeamKey(f.homeTeam) === dbHomeKey &&
                        getFvclTeamKey(f.awayTeam) === dbAwayKey
                    );
                    const swappedOrderMatch = candidates.find(f =>
                        getFvclTeamKey(f.homeTeam) === dbAwayKey &&
                        getFvclTeamKey(f.awayTeam) === dbHomeKey
                    );

                    // Detección inteligente de intercambio de campo (ida <-> vuelta):
                    // Si el partido con el mismo orden ya figura finalizado (o está a >45 días de distancia)
                    // y el partido con el campo invertido NO está finalizado y encaja con la fecha actual de la BD (<30 días),
                    // entonces el club/federación invirtió localía.
                    let fMatch = sameOrderMatch;
                    let campoInvertido = false;
                    if (swappedOrderMatch) {
                        const sameDiffDays = (sameOrderMatch && sameOrderMatch.fed_ts > 0 && dbTs > 0)
                            ? Math.abs(sameOrderMatch.fed_ts - dbTs) / 86400000
                            : Infinity;
                        const swapDiffDays = (swappedOrderMatch.fed_ts > 0 && dbTs > 0)
                            ? Math.abs(swappedOrderMatch.fed_ts - dbTs) / 86400000
                            : Infinity;
                        const sameAlreadyDone = !sameOrderMatch || sameOrderMatch.finished || (sameOrderMatch.fed_ts > 0 && sameOrderMatch.fed_ts < nowMs - 4 * 3600 * 1000);
                        const swapIsOpen = !swappedOrderMatch.finished && (swappedOrderMatch.fed_ts <= 0 || swappedOrderMatch.fed_ts >= nowMs - 4 * 3600 * 1000);

                        if (!isPast && swapIsOpen && ((sameAlreadyDone && swapDiffDays <= 35) || (sameDiffDays > 45 && swapDiffDays <= 14))) {
                            fMatch = swappedOrderMatch;
                            campoInvertido = true;
                        }
                    }

                    if (!fMatch) continue;
                    fvclChecked++;

                    const cambioFechaHora = fMatch.fed_ts > 0
                        ? (dbTs <= 0 || Math.abs(fMatch.fed_ts - dbTs) >= 60000 || dbFechaStr !== fMatch.fed_fecha)
                        : false;
                    const cambioPabellon = isVenueDifferent(dbPabellon, fMatch.pabellon);
                    const fedUbicacion = campoInvertido ? (isLocalDb ? 'VISITANTE' : 'LOCAL') : dbUbicacion;
                    const fedFinalizado = Boolean(fMatch.finished || (fMatch.fed_ts > 0 && fMatch.fed_ts < nowMs - 4 * 3600 * 1000));

                    if (cambioFechaHora || cambioPabellon || campoInvertido || fMatch.canceled || (fedFinalizado && !isPast)) {
                        changes.push({
                            id_partido: id,
                            federacion: 'FVCyL',
                            categoria: cat,
                            jornada: m.jornada_eq || String(fMatch.roundOrder || ''),
                            partido: `${fMatch.homeTeam} vs ${fMatch.awayTeam}`,
                            db_fecha: dbFechaStr,
                            fed_fecha: fMatch.fed_fecha,
                            fed_timestamp: fMatch.fed_ts,
                            db_pabellon: dbPabellon || 'Por definir',
                            fed_pabellon: fMatch.pabellon || dbPabellon,
                            db_ubicacion: dbUbicacion,
                            fed_ubicacion: fedUbicacion,
                            cambio_fecha_hora: cambioFechaHora,
                            cambio_pabellon: cambioPabellon,
                            campo_invertido: campoInvertido,
                            fed_finalizado: fedFinalizado,
                            es_canarias: false,
                            postponed: fMatch.postponed,
                            canceled: fMatch.canceled,
                            updated_at: fMatch.updated_at || ''
                        });
                    }
                }
            }

            return jsonResponse({
                status: 'success',
                checked_at: formatTsToMadridStr(Date.now()),
                incluir_pasados: incluirPasados,
                summary: {
                    total_checked: rfevbChecked + fvclChecked,
                    rfevb_checked: rfevbChecked,
                    fvcl_checked: fvclChecked,
                    changes_count: changes.length,
                    errors: sourceErrors
                },
                changes
            });
        } catch (e) {
            return jsonResponse({ status: 'error', message: 'Error al consultar federaciones: ' + e.message }, 500);
        }
    }

    if (action === 'admin_apply_official_schedule_changes') {
        const user = await getAuthUser();
        if (!user) return jsonResponse({ status: 'error', message: 'Credenciales inválidas' }, 401);
        const adminCheck = await db.prepare('SELECT "Admin Web" FROM "Insignias" WHERE "Usuario" = ?').bind(usuario).first();
        if (!adminCheck || adminCheck["Admin Web"] !== "X") {
            return jsonResponse({ status: 'error', message: 'No tienes permisos de administrador.' }, 403);
        }

        const cambios = Array.isArray(body.cambios) ? body.cambios : [];
        if (cambios.length === 0) {
            return jsonResponse({ status: 'error', message: 'No se han enviado cambios para aplicar.' }, 400);
        }

        try {
            const stmts = [];
            const appliedIds = [];

            for (const c of cambios) {
                const idPartido = String(c.id_partido || '').trim();
                if (!idPartido) continue;

                const setCols = [];
                const bindVals = [];

                if (c.aplicar_fecha && c.fecha && Number(c.timestamp) > 0) {
                    setCols.push('"Fecha" = ?', '"timestamp" = ?');
                    bindVals.push(String(c.fecha).trim(), Number(c.timestamp));
                }
                if (c.aplicar_pabellon && c.pabellon && String(c.pabellon).trim()) {
                    setCols.push('"Pabellon" = ?');
                    bindVals.push(String(c.pabellon).trim());
                }
                if (c.aplicar_ubicacion && (c.ubicacion === 'LOCAL' || c.ubicacion === 'VISITANTE')) {
                    setCols.push('"Ubicacion" = ?');
                    bindVals.push(c.ubicacion);
                }

                if (setCols.length > 0) {
                    bindVals.push(idPartido);
                    stmts.push(db.prepare(`UPDATE "Ajustes" SET ${setCols.join(', ')} WHERE "ID_Partido" = ?`).bind(...bindVals));
                    appliedIds.push(idPartido);
                }
            }

            if (stmts.length === 0) {
                return jsonResponse({ status: 'error', message: 'Ningún cambio válido para actualizar.' }, 400);
            }

            await flushBatch(db, stmts);

            // Invalidar caché relacionada para que los usuarios vean los nuevos horarios de inmediato
            try {
                await db.prepare("DELETE FROM Cache_App WHERE clave LIKE 'userPointsInLiga%' OR clave LIKE 'statsLigas%'").run();
            } catch (ce) {}

            if (typeof ctx.invalidateIsolateCache === 'function') {
                ctx.invalidateIsolateCache();
            }

            return jsonResponse({
                status: 'success',
                updated: appliedIds.length,
                applied_ids: appliedIds,
                message: appliedIds.length === 1
                    ? `Partido ${appliedIds[0]} actualizado con los datos oficiales de la federación.`
                    : `Se han actualizado ${appliedIds.length} partidos con los datos oficiales de la federación.`
            });
        } catch (e) {
            return jsonResponse({ status: 'error', message: 'Error aplicando cambios en BD: ' + e.message }, 500);
        }
    }

    // ========================================================================
    // VERIFICADOR DE RESULTADOS OFICIALES (RFEVB EsVoley + FVCyL Leverade)
    // ========================================================================
    if (action === 'admin_check_official_results') {
        const user = await getAuthUser();
        if (!user) return jsonResponse({ status: 'error', message: 'Credenciales inválidas' }, 401);
        const adminCheck = await db.prepare('SELECT "Admin Web" FROM "Insignias" WHERE "Usuario" = ?').bind(usuario).first();
        if (!adminCheck || adminCheck["Admin Web"] !== "X") {
            return jsonResponse({ status: 'error', message: 'No tienes permisos de administrador.' }, 403);
        }

        const soloPendientes = body.solo_pendientes !== false;
        const nowMs = Date.now();

        try {
            const sm2StatsPromise = syncSm2DataProjectStats(db, nowMs, formatTsToMadridStr(nowMs)).catch(() => null);
            const { resultsDiff, rfevbChecked, fvclChecked, sourceErrors } = await checkOfficialResultsCore(db, {
                soloPendientes,
                onlyPlayed: false
            });

            const sm2StatsRes = await sm2StatsPromise;
            if (sm2StatsRes && sm2StatsRes.stats_added > 0 && typeof ctx.invalidateIsolateCache === 'function') {
                ctx.invalidateIsolateCache();
            }

            return jsonResponse({
                status: 'success',
                checked_at: formatTsToMadridStr(Date.now()),
                solo_pendientes: soloPendientes,
                summary: {
                    total_checked: rfevbChecked + fvclChecked,
                    rfevb_checked: rfevbChecked,
                    fvcl_checked: fvclChecked,
                    results_found: resultsDiff.length,
                    new_count: resultsDiff.filter(r => r.tipo_diferencia === 'NUEVO').length,
                    correction_count: resultsDiff.filter(r => r.tipo_diferencia === 'CORRECCION').length,
                    acta_count: resultsDiff.filter(r => r.tipo_diferencia === 'ACTA').length,
                    stats_added: (sm2StatsRes && sm2StatsRes.stats_added) || 0,
                    errors: sourceErrors
                },
                results: resultsDiff
            });
        } catch (e) {
            return jsonResponse({ status: 'error', message: 'Error al comprobar resultados oficiales: ' + e.message }, 500);
        }
    }

    // ========================================================================
    // APLICAR RESULTADOS OFICIALES EN BD (RFEVB + FVCyL)
    // ========================================================================
    if (action === 'admin_apply_official_results') {
        const user = await getAuthUser();
        if (!user) return jsonResponse({ status: 'error', message: 'Credenciales inválidas' }, 401);
        const adminCheck = await db.prepare('SELECT "Admin Web" FROM "Insignias" WHERE "Usuario" = ?').bind(usuario).first();
        if (!adminCheck || adminCheck["Admin Web"] !== "X") {
            return jsonResponse({ status: 'error', message: 'No tienes permisos de administrador.' }, 403);
        }

        const items = Array.isArray(body.resultados) ? body.resultados : [];
        if (items.length === 0) {
            return jsonResponse({ status: 'error', message: 'No se han enviado resultados para aplicar.' }, 400);
        }

        // Auto-migración lazy previa para garantizar que las columnas como "Acta" existen en D1
        try {
            await ensureResultadosMvpSchema(db);
        } catch (migErr) {}

        const nowTs = Date.now();
        const nowFechaHora = new Date().toLocaleString("es-ES", { timeZone: "Europe/Madrid" });
        const appliedIds = [];
        const stmts = [];

        for (const item of items) {
            const idPart = String(item.id_partido || '').trim();
            const sets = String(item.sets || '').trim();
            const parciales = String(item.parciales || '').trim();
            const stream = String(item.streaming || '').trim();
            const acta = String(item.acta_url || item.acta || '').trim();
            const cerrar = item.cerrar_partido !== false;

            if (!idPart || (!sets && !acta && !stream)) continue;

            let exist = null;
            try {
                exist = await db.prepare('SELECT "ID Partido", "Streaming", "Acta" FROM "Resultados_Oficiales" WHERE "ID Partido" = ?').bind(idPart).first();
            } catch (selErr) {
                if (isSchemaMissingErr(selErr)) {
                    await ensureResultadosMvpSchema(db);
                    exist = await db.prepare('SELECT "ID Partido", "Streaming", "Acta" FROM "Resultados_Oficiales" WHERE "ID Partido" = ?').bind(idPart).first().catch(() => null);
                } else {
                    throw selErr;
                }
            }

            if (exist) {
                const finalSets = sets || exist["Sets Oficial"] || '';
                const finalParc = parciales || exist["Parciales Oficial"] || '';
                let sql = 'UPDATE "Resultados_Oficiales" SET "Sets Oficial" = ?, "Parciales Oficial" = ?, "actualizado_por" = ?, "actualizado_ts" = ?, "actualizado_fecha" = ?';
                const params = [finalSets, finalParc, usuario, nowTs, nowFechaHora];
                if (stream && (!exist["Streaming"] || String(exist["Streaming"]).trim() === '')) {
                    sql += ', "Streaming" = ?';
                    params.push(stream);
                }
                if (acta && (!exist["Acta"] || String(exist["Acta"]).trim() === '' || acta !== exist["Acta"])) {
                    sql += ', "Acta" = ?';
                    params.push(acta);
                }
                sql += ' WHERE "ID Partido" = ?';
                params.push(idPart);
                stmts.push(db.prepare(sql).bind(...params));
            } else {
                stmts.push(db.prepare('INSERT INTO "Resultados_Oficiales" ("ID Partido", "Sets Oficial", "Parciales Oficial", "Streaming", "Acta", "actualizado_por", "actualizado_ts", "actualizado_fecha") VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
                    .bind(idPart, sets, parciales, stream, acta, usuario, nowTs, nowFechaHora));
            }

            if (cerrar) {
                stmts.push(db.prepare('UPDATE "Ajustes" SET "Estado" = \'CERRADO\' WHERE "ID_Partido" = ?').bind(idPart));
            }
            appliedIds.push(idPart);
        }

        if (stmts.length === 0) {
            return jsonResponse({ status: 'error', message: 'Ningún resultado válido para guardar.' }, 400);
        }

        try {
            await flushBatch(db, stmts);
        } catch (e) {
            if (isSchemaMissingErr(e)) {
                try {
                    await ensureResultadosMvpSchema(db);
                    await flushBatch(db, stmts);
                } catch (retryErr) {
                    return jsonResponse({ status: 'error', message: 'Error aplicando resultados en BD tras migración: ' + retryErr.message }, 500);
                }
            } else {
                return jsonResponse({ status: 'error', message: 'Error aplicando resultados en BD: ' + e.message }, 500);
            }
        }

        // Limpiar caché de puntuaciones para recalcular clasificaciones de inmediato
        try {
            await db.prepare("DELETE FROM Cache_App WHERE clave LIKE 'userPointsInLiga%' OR clave LIKE 'statsLigas%'").run();
        } catch (ce) {}

        if (typeof ctx.invalidateIsolateCache === 'function') {
            ctx.invalidateIsolateCache();
        }

        return jsonResponse({
            status: 'success',
            updated: appliedIds.length,
            applied_ids: appliedIds,
            message: appliedIds.length === 1
                ? `Resultado oficial del partido ${appliedIds[0]} aplicado correctamente y partido cerrado.`
                : `Se han aplicado los resultados oficiales de ${appliedIds.length} partidos y actualizado las clasificaciones.`
        });
    }

    if (action === 'cron_sync_resultados') {
        const cronAuth = await requireCronOrAdmin(ctx);
        if (cronAuth.error) return cronAuth.error;
        const nowMs = Date.now();
        const nowFechaHora = new Date().toLocaleString("es-ES", { timeZone: "Europe/Madrid" });

        try {
            const sm2StatsPromise = syncSm2DataProjectStats(db, nowMs, nowFechaHora).catch(() => null);
            const { resultsDiff, rfevbChecked, fvclChecked, sourceErrors, resOfMap } = await checkOfficialResultsCore(db, {
                soloPendientes: true,
                onlyPlayed: true
            });

            const toApply = resultsDiff.filter(r =>
                r.tipo_diferencia === 'NUEVO' &&
                Boolean(String(r.fed_sets || '').trim()) &&
                !r.campo_invertido
            );
            const skippedSwapped = resultsDiff.filter(r =>
                r.tipo_diferencia === 'NUEVO' &&
                r.campo_invertido
            ).length;

            const appliedIds = [];
            const stmts = [];
            for (const item of toApply) {
                const idPart = String(item.id_partido || '').trim();
                const sets = String(item.fed_sets || '').trim();
                const parciales = String(item.fed_parciales || '').trim();
                const stream = String(item.streaming || '').trim();
                const acta = String(item.acta_url || '').trim();
                if (!idPart || !sets) continue;

                const exist = resOfMap[idPart];
                if (exist) {
                    stmts.push(
                        db.prepare('UPDATE "Resultados_Oficiales" SET "Sets Oficial" = ?, "Parciales Oficial" = ?, "Streaming" = COALESCE(NULLIF("Streaming", \'\'), ?), "Acta" = COALESCE(NULLIF("Acta", \'\'), ?), "actualizado_por" = \'Auto Federación (00:00)\', "actualizado_ts" = ?, "actualizado_fecha" = ? WHERE "ID Partido" = ?')
                            .bind(sets, parciales, stream, acta, nowMs, nowFechaHora, idPart)
                    );
                } else {
                    stmts.push(
                        db.prepare('INSERT INTO "Resultados_Oficiales" ("ID Partido", "Sets Oficial", "Parciales Oficial", "Streaming", "Acta", "actualizado_por", "actualizado_ts", "actualizado_fecha") VALUES (?, ?, ?, ?, ?, \'Auto Federación (00:00)\', ?, ?)')
                            .bind(idPart, sets, parciales, stream, acta, nowMs, nowFechaHora)
                    );
                }
                stmts.push(db.prepare('UPDATE "Ajustes" SET "Estado" = \'CERRADO\' WHERE "ID_Partido" = ?').bind(idPart));
                appliedIds.push(idPart);
            }

            if (stmts.length > 0) {
                await flushBatch(db, stmts);
                try {
                    await db.prepare("DELETE FROM Cache_App WHERE clave LIKE 'userPointsInLiga%' OR clave LIKE 'statsLigas%'").run();
                } catch (ce) {}
                if (typeof ctx.invalidateIsolateCache === 'function') {
                    ctx.invalidateIsolateCache();
                }
            }

            const sm2StatsRes = await sm2StatsPromise;
            if (stmts.length === 0 && sm2StatsRes && sm2StatsRes.stats_added > 0 && typeof ctx.invalidateIsolateCache === 'function') {
                ctx.invalidateIsolateCache();
            }

            const totalChecked = rfevbChecked + fvclChecked;
            const message = appliedIds.length > 0
                ? `Se han aplicado automáticamente ${appliedIds.length} resultado(s) oficial(es) (${appliedIds.join(', ')}).`
                : (totalChecked === 0
                    ? 'No hay partidos jugados pendientes de resultado.'
                    : 'Comprobados partidos pendientes; sin resultados nuevos disponibles todavía.');

            return jsonResponse({
                status: 'success',
                checked: totalChecked,
                applied_count: appliedIds.length,
                applied_ids: appliedIds,
                skipped_swapped: skippedSwapped,
                stats_added: (sm2StatsRes && sm2StatsRes.stats_added) || 0,
                errors: sourceErrors,
                message,
                timestamp: nowMs,
                fecha_hora: nowFechaHora
            });
        } catch (err) {
            return jsonResponse({ status: 'error', message: 'Error en sincronización nocturna de resultados: ' + err.message }, 500);
        }
    }

    if (action === 'cron_sync_actas' || action === 'admin_sync_actas') {
        if (action === 'admin_sync_actas') {
            const adm = await requireAdminUser(ctx, 'No tienes permisos para sincronizar actas.');
            if (adm.error) return adm.error;
        } else {
            const cronAuth = await requireCronOrAdmin(ctx);
            if (cronAuth.error) return cronAuth.error;
        }
        const nowMs = Date.now();
        const nowFechaHora = new Date().toLocaleString("es-ES", { timeZone: "Europe/Madrid" });
        const sm2StatsPromise = syncSm2DataProjectStats(db, nowMs, nowFechaHora)
            .catch(err => ({ checked: 0, stats_added: 0, updated: [], error: err && err.message ? err.message : String(err) }));

        // 1. Obtener partidos de RFEVB y las actas ya guardadas en BD (solo repara esquema si falta columna)
        let rawMatches = [];
        let resOficiales = [];
        try {
            const [mRes, rRes] = await runWithResultadosSchemaRetry(db, () => Promise.all([
                db.prepare('SELECT "ID_Partido", "Equipo_Local", "Rival", "Categoria", "Fecha", "timestamp", "Estado" FROM "Ajustes" WHERE "ID_Partido" LIKE \'RFEVB_%\' ORDER BY "timestamp" ASC').all(),
                db.prepare('SELECT "ID Partido", "Acta", "Streaming" FROM "Resultados_Oficiales"').all()
            ]));
            rawMatches = (mRes && mRes.results) || [];
            resOficiales = (rRes && rRes.results) || [];
        } catch (e) {
            return jsonResponse({ status: 'error', message: 'Error consultando BD para actas: ' + e.message }, 500);
        }

        const resOfMap = {};
        for (const ro of resOficiales) {
            resOfMap[ro["ID Partido"]] = ro;
        }

        // 2. Filtrar solo partidos de RFEVB ya jugados (o cerrados) en los últimos 21 días que NO tienen acta todavía
        const candidates = [];
        for (const m of rawMatches) {
            const id = m.ID_Partido || '';
            const ts = Number(m.timestamp || 0);
            const isPlayed = (ts > 0 && ts < nowMs) || (m.Estado === 'CERRADO');
            if (!isPlayed) continue;
            // Solo partidos jugados en los últimos 21 días para no buscar indefinidamente en partidos antiguos sin acta
            if (ts > 0 && ts < nowMs - (21 * 86400 * 1000)) continue;

            const ro = resOfMap[id] || {};
            const dbActa = String(ro.Acta || '').trim();
            if (dbActa.length > 5) continue; // Ya tiene acta oficial vinculada

            const matchNum = id.replace('RFEVB_', '').trim();
            if (!matchNum || isNaN(Number(matchNum))) continue;

            candidates.push({
                id_partido: id,
                pId: matchNum,
                partido: `${m.Equipo_Local || ''} vs ${m.Rival || ''}`,
                categoria: m.Categoria || ''
            });
        }

        if (candidates.length === 0) {
            const sm2StatsRes = await sm2StatsPromise;
            if (sm2StatsRes && sm2StatsRes.stats_added > 0 && typeof ctx.invalidateIsolateCache === 'function') {
                ctx.invalidateIsolateCache();
            }
            try {
                await db.prepare("INSERT OR REPLACE INTO Cache_App (clave, valor, timestamp) VALUES ('LAST_ACTAS_SYNC_TS', ?, ?)").bind(String(nowMs), nowMs).run();
            } catch(e) {}
            const statsSuffix = (sm2StatsRes && sm2StatsRes.stats_added > 0)
                ? ` (+${sm2StatsRes.stats_added} enlace(s) de estadísticas SM2 en DataProject)`
                : '';
            return jsonResponse({
                status: 'success',
                message: 'No hay partidos jugados de RFEVB pendientes de acta oficial.' + statsSuffix,
                checked: 0,
                actas_added: 0,
                stats_added: (sm2StatsRes && sm2StatsRes.stats_added) || 0,
                stats_matches: (sm2StatsRes && sm2StatsRes.updated) || [],
                timestamp: nowMs,
                fecha_hora: nowFechaHora
            });
        }

        // 3. Consultar getPartido de RFEVB (EsVoley) en bloques de 6 con timeout
        let failedCount = 0;
        const actasTimeoutMs = candidates.length <= 12 ? 28000 : 20000;
        const settledDetails = await runInChunks(candidates, 6, async (c) => {
            const data = await fetchJson(`https://intranet.esvoley.es/api/competiciones/getPartido?partidoId=${c.pId}`, {
                timeoutMs: actasTimeoutMs,
                headers: { 'Accept': 'application/json', 'User-Agent': 'VCVPlay-ActasSync/1.0' }
            });
            return { ...c, data: data?.content || null };
        });

        // 4. Guardar SOLO el acta oficial y streaming (SIN tocar sets ni resultados ni recalcular porras)
        const updatedMatches = [];
        const stmts = [];

        for (const settled of settledDetails) {
            if (settled.status !== 'fulfilled') {
                failedCount++;
                continue;
            }
            const item = settled.value;
            if (!item || !item.data) continue;
            const d = item.data;

            let actaUrl = null;
            if (d.imagenActa) {
                const rawActa = String(d.imagenActa).trim();
                const hrefMatch = rawActa.match(/href=['"]([^'"]+)['"]/i);
                if (hrefMatch && hrefMatch[1]) {
                    actaUrl = hrefMatch[1];
                } else if (rawActa.startsWith('http://') || rawActa.startsWith('https://')) {
                    actaUrl = rawActa;
                }
            }

            if (!actaUrl) continue;

            const streaming = (d.linkStreaming && typeof d.linkStreaming === 'string' && d.linkStreaming.startsWith('http'))
                ? d.linkStreaming.trim()
                : null;

            const exist = resOfMap[item.id_partido];
            if (exist) {
                stmts.push(
                    db.prepare('UPDATE "Resultados_Oficiales" SET "Acta" = ?, "Streaming" = COALESCE(NULLIF("Streaming", \'\'), ?), "actualizado_por" = \'Auto RFEVB (Cron Actas)\', "actualizado_ts" = ?, "actualizado_fecha" = ? WHERE "ID Partido" = ?')
                        .bind(actaUrl, streaming || '', nowMs, nowFechaHora, item.id_partido)
                );
            } else {
                stmts.push(
                    db.prepare('INSERT INTO "Resultados_Oficiales" ("ID Partido", "Acta", "Streaming", "actualizado_por", "actualizado_ts", "actualizado_fecha") VALUES (?, ?, ?, \'Auto RFEVB (Cron Actas)\', ?, ?)')
                        .bind(item.id_partido, actaUrl, streaming || '', nowMs, nowFechaHora)
                );
            }

            updatedMatches.push({
                id_partido: item.id_partido,
                partido: item.partido,
                acta_url: actaUrl,
                streaming: streaming
            });
        }

        if (stmts.length > 0) {
            try {
                await runWithResultadosSchemaRetry(db, () => flushBatch(db, stmts));
            } catch (batchErr) {
                return jsonResponse({ status: 'error', message: 'Error guardando actas en D1: ' + batchErr.message }, 500);
            }
            if (typeof ctx.invalidateIsolateCache === 'function') {
                ctx.invalidateIsolateCache();
            }
        }

        const sm2StatsRes = await sm2StatsPromise;
        if (stmts.length === 0 && sm2StatsRes && sm2StatsRes.stats_added > 0 && typeof ctx.invalidateIsolateCache === 'function') {
            ctx.invalidateIsolateCache();
        }

        // Registrar timestamp de sincronización en Cache_App
        try {
            await db.prepare("INSERT OR REPLACE INTO Cache_App (clave, valor, timestamp) VALUES ('LAST_ACTAS_SYNC_TS', ?, ?)").bind(String(nowMs), nowMs).run();
        } catch(e) {}

        const baseActasMsg = updatedMatches.length > 0
            ? `Se han encontrado y vinculado automáticamente ${updatedMatches.length} actas oficiales de RFEVB.`
            : (failedCount > 0
                ? `Se intentaron comprobar ${candidates.length} partidos sin acta, pero la RFEVB (EsVoley) no respondió en ${failedCount} de ellos.`
                : `Se comprobaron ${candidates.length} partidos jugados sin acta, pero la federación aún no ha publicado actas nuevas.`);
        const statsSuffix = (sm2StatsRes && sm2StatsRes.stats_added > 0)
            ? ` (+${sm2StatsRes.stats_added} enlace(s) de estadísticas SM2 en DataProject)`
            : '';

        return jsonResponse({
            status: 'success',
            checked: candidates.length,
            actas_added: updatedMatches.length,
            stats_added: (sm2StatsRes && sm2StatsRes.stats_added) || 0,
            stats_matches: (sm2StatsRes && sm2StatsRes.updated) || [],
            errors_count: failedCount,
            matches: updatedMatches,
            message: baseActasMsg + statsSuffix,
            timestamp: nowMs,
            fecha_hora: nowFechaHora
        });
    }

    // ------------------------------------------------------------------------
    // MARCADORES EN DIRECTO (Superliga 2 & Primera División RFEVB / DataProject)
    // Solo consulta si hay partidos en ventana activa, con caché de 20s en isolate
    // Recalcula sets ganados SOLO desde sets terminados (evita el bug +1 set de RFEVB)
    // ------------------------------------------------------------------------
    if (action === 'get_live_scores') {
        const nowMs = Date.now();
        if (globalThis.__vcvLiveScoresCache && (nowMs - globalThis.__vcvLiveScoresCache.ts) < 20000) {
            return jsonResponse({ status: 'success', live: globalThis.__vcvLiveScoresCache.data, cached: true, updated_ts: globalThis.__vcvLiveScoresCache.ts });
        }

        const computeLiveFromPartials = (rawPartials) => {
            let setsL = 0;
            let setsV = 0;
            const finished = [];
            let current = null;
            for (let i = 0; i < rawPartials.length; i++) {
                const setNum = i + 1;
                const p = rawPartials[i];
                const l = Number(p && p.l || 0);
                const v = Number(p && p.v || 0);
                if (l <= 0 && v <= 0) continue;
                const target = setNum >= 5 ? 15 : 25;
                if (Math.max(l, v) >= target && Math.abs(l - v) >= 2) {
                    if (l > v) setsL++; else setsV++;
                    finished.push(`${l}-${v}`);
                } else {
                    current = { set: setNum, l, v };
                }
            }
            const hasAny = finished.length > 0 || current !== null;
            return {
                hasAny,
                sets_local: setsL,
                sets_visit: setsV,
                parciales: finished,
                current_set: current,
                is_finished: (setsL >= 3 || setsV >= 3)
            };
        };

        const parseDataProjectLiveHtml = (html) => {
            if (!html) return [];
            const out = [];
            for (let k = 1; k <= 5; k++) {
                const m = html.match(new RegExp(`Content_Main_LB_Set${k}_sm"[^>]*>\\s*(\\d+)\\s*[\\/-]\\s*(\\d+)`, 'i'));
                if (m) out.push({ l: Number(m[1]), v: Number(m[2]) });
                else out.push({ l: 0, v: 0 });
            }
            return out;
        };

        try {
            const minLiveTs = nowMs - Math.round(3.5 * 3600000);
            const maxLiveTs = nowMs + (5 * 60000);
            // Usa idx_ajustes_ts: lee solo partidos en ventana de directo (0 filas si no hay partidos ahora)
            const mRes = await db.prepare('SELECT "ID_Partido", "Equipo_Local", "Rival", "Ubicacion", "Categoria", "Estado", "timestamp" FROM "Ajustes" WHERE "timestamp" >= ? AND "timestamp" <= ? AND ("ID_Partido" LIKE \'RFEVB_%\' OR "ID_Partido" LIKE \'FVCL_%\')').bind(minLiveTs, maxLiveTs).all();
            const windowMatches = (mRes && mRes.results) || [];

            if (windowMatches.length === 0) {
                globalThis.__vcvLiveScoresCache = { ts: nowMs, data: {} };
                return jsonResponse({ status: 'success', live: {}, cached: false, updated_ts: nowMs });
            }

            const wIds = windowMatches.map(m => m.ID_Partido).filter(Boolean);
            const wPlaceholders = wIds.map(() => '?').join(',');
            const rRes = wIds.length > 0
                ? await db.prepare(`SELECT "ID Partido", "Sets Oficial", "Stats" FROM "Resultados_Oficiales" WHERE "ID Partido" IN (${wPlaceholders})`).bind(...wIds).all().catch(() => ({ results: [] }))
                : { results: [] };

            const roMap = {};
            for (const ro of (rRes && rRes.results) || []) {
                roMap[ro["ID Partido"]] = ro;
            }

            const liveCandidates = windowMatches.filter(m => {
                const ro = roMap[m.ID_Partido];
                if (ro && String(ro["Sets Oficial"] || '').trim() !== '') return false;
                return true;
            });

            if (liveCandidates.length === 0) {
                globalThis.__vcvLiveScoresCache = { ts: nowMs, data: {} };
                return jsonResponse({ status: 'success', live: {}, count: 0, cached: false, updated_ts: nowMs });
            }

            const normLive = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
            const liveResult = {};

            const rfevbLiveCandidates = liveCandidates.filter(m => String(m.ID_Partido || '').startsWith('RFEVB_'));
            const fvclLiveCandidates = liveCandidates.filter(m => String(m.ID_Partido || '').startsWith('FVCL_'));

            const registerLiveCandidate = async (mId, parsed, source) => {
                if (!parsed) return;
                let savedOfficial = false;
                if (parsed.is_finished && parsed.parciales.length >= 3) {
                    if (!globalThis.__vcvLiveFinishSeen) globalThis.__vcvLiveFinishSeen = {};
                    const setsStr = `${parsed.sets_local}-${parsed.sets_visit}`;
                    const parcStr = parsed.parciales.join(', ');
                    const sig = `${setsStr}|${parcStr}`;
                    const prev = globalThis.__vcvLiveFinishSeen[mId];
                    if (!prev || prev.sig !== sig) {
                        globalThis.__vcvLiveFinishSeen[mId] = { sig, firstSeenTs: nowMs };
                    } else if ((nowMs - prev.firstSeenTs) >= 120000) {
                        try {
                            const nowFechaHora = new Date().toLocaleString("es-ES", { timeZone: "Europe/Madrid" });
                            const existingRo = roMap[mId];
                            if (!existingRo || !String(existingRo["Sets Oficial"] || '').trim()) {
                                const stmts = [];
                                if (existingRo) {
                                    stmts.push(
                                        db.prepare('UPDATE "Resultados_Oficiales" SET "Sets Oficial" = ?, "Parciales Oficial" = ?, "actualizado_por" = ?, "actualizado_ts" = ?, "actualizado_fecha" = ? WHERE "ID Partido" = ? AND ("Sets Oficial" IS NULL OR trim("Sets Oficial") = \'\')')
                                            .bind(setsStr, parcStr, `Auto Live (${source})`, nowMs, nowFechaHora, mId)
                                    );
                                } else {
                                    stmts.push(
                                        db.prepare('INSERT INTO "Resultados_Oficiales" ("ID Partido", "Sets Oficial", "Parciales Oficial", "actualizado_por", "actualizado_ts", "actualizado_fecha") VALUES (?, ?, ?, ?, ?, ?)')
                                            .bind(mId, setsStr, parcStr, `Auto Live (${source})`, nowMs, nowFechaHora)
                                    );
                                }
                                stmts.push(db.prepare('UPDATE "Ajustes" SET "Estado" = \'CERRADO\' WHERE "ID_Partido" = ?').bind(mId));
                                await flushBatch(db, stmts);
                                await db.prepare("DELETE FROM Cache_App WHERE clave LIKE 'userPointsInLiga%' OR clave LIKE 'statsLigas%'").run().catch(() => {});
                                if (typeof ctx.invalidateIsolateCache === 'function') ctx.invalidateIsolateCache();
                                delete globalThis.__vcvLiveFinishSeen[mId];
                                savedOfficial = true;
                            }
                        } catch (eSave) {
                            console.warn('Auto-save live score skipped:', eSave && eSave.message);
                        }
                    }
                } else if (globalThis.__vcvLiveFinishSeen && globalThis.__vcvLiveFinishSeen[mId]) {
                    delete globalThis.__vcvLiveFinishSeen[mId];
                }

                liveResult[mId] = {
                    sets_local: parsed.sets_local,
                    sets_visit: parsed.sets_visit,
                    parciales: parsed.parciales,
                    current_set: parsed.current_set,
                    is_finished: parsed.is_finished,
                    saved_official: savedOfficial,
                    source,
                    updated_ts: nowMs
                };
            };

            // A) Partidos RFEVB (Superliga 2 & Primera División)
            await runInChunks(rfevbLiveCandidates, 4, async (m) => {
                const mId = String(m.ID_Partido || '').trim();
                const pId = mId.replace('RFEVB_', '').trim();
                if (!pId || isNaN(Number(pId))) return;

                let parsed = null;
                let source = 'esvoley';

                try {
                    const json = await fetchJson(`https://intranet.esvoley.es/api/competiciones/getPartido?partidoId=${pId}`, { timeoutMs: 6000 });
                    const d = json && json.content ? json.content : null;
                    if (d) {
                        const raw = [];
                        for (let k = 1; k <= 5; k++) {
                            raw.push({
                                l: Number(d['puntos_local_juego_' + k] || 0),
                                v: Number(d['puntos_visitante_juego_' + k] || 0)
                            });
                        }
                        const isVisDb = String(m.Ubicacion || '').toUpperCase() === 'VISITANTE';
                        const dbHome = normLive(isVisDb ? m.Rival : m.Equipo_Local);
                        const fedHome = normLive(d.equipo_local || '');
                        const fedAway = normLive(d.equipo_visitante || '');
                        const swapped = Boolean(dbHome && fedAway && fedHome && dbHome !== fedHome && (fedAway.includes(dbHome.slice(0, 6)) || dbHome.includes(fedAway.slice(0, 6))));
                        const oriented = swapped ? raw.map(x => ({ l: x.v, v: x.l })) : raw;
                        const calc = computeLiveFromPartials(oriented);
                        if (calc.hasAny) parsed = calc;
                    }
                } catch (_) {}

                if (!parsed) {
                    const ro = roMap[mId];
                    const statsUrl = (ro && ro.Stats && String(ro.Stats).includes('dataproject.com'))
                        ? String(ro.Stats).trim()
                        : (SM2_DATAPROJECT_MAP[mId] || '');
                    if (statsUrl) {
                        try {
                            const html = await fetchText(statsUrl, { timeoutMs: 7000 });
                            const rawDp = parseDataProjectLiveHtml(html);
                            const calcDp = computeLiveFromPartials(rawDp);
                            if (calcDp.hasAny) {
                                parsed = calcDp;
                                source = 'dataproject';
                            }
                        } catch (_) {}
                    }
                }

                await registerLiveCandidate(mId, parsed, source);
            });

            // B) Partidos FVCL (2ª División — Leverade API, solo si hay alguno en ventana activa)
            if (fvclLiveCandidates.length > 0) {
                const need2F = fvclLiveCandidates.some(m => String(m.Categoria || '').toLowerCase().includes('fem'));
                const need2M = fvclLiveCandidates.some(m => !String(m.Categoria || '').toLowerCase().includes('fem'));
                const fetchLeveradeLiveGroup = async (tournId, groupId) => {
                    const hdr = { 'Accept': 'application/vnd.api+json' };
                    const [tResp, gResp] = await Promise.all([
                        fetch(`https://api.leverade.com/tournaments/${tournId}?include=teams`, { headers: hdr }),
                        fetch(`https://api.leverade.com/groups/${groupId}?include=rounds.matches.results,rounds.matches.periods.results`, { headers: hdr })
                    ]);
                    if (!tResp.ok || !gResp.ok) return [];
                    const tJson = await tResp.json();
                    const gJson = await gResp.json();
                    const teamsMap = {};
                    for (const inc of (tJson.included || [])) {
                        if (inc.type === 'team') teamsMap[inc.id] = (inc.attributes && inc.attributes.name) || '';
                    }
                    const gInc = gJson.included || [];
                    const results = gInc.filter(x => x.type === 'result');
                    const periods = gInc.filter(x => x.type === 'period');
                    const matches = gInc.filter(x => x.type === 'match');
                    return matches.map(fm => {
                        const homeId = fm.meta && fm.meta.home_team;
                        const awayId = fm.meta && fm.meta.away_team;
                        const mPeriods = periods
                            .filter(p => p.relationships?.periodable?.data?.id === fm.id)
                            .sort((a, b) => (a.attributes?.order || 0) - (b.attributes?.order || 0));
                        const raw = mPeriods.map(p => {
                            const pRes = results.filter(r => r.relationships?.parent?.data?.id === p.id);
                            const pH = pRes.find(r => r.relationships?.team?.data?.id === homeId);
                            const pA = pRes.find(r => r.relationships?.team?.data?.id === awayId);
                            return { l: Number(pH?.attributes?.value || 0), v: Number(pA?.attributes?.value || 0) };
                        });
                        return {
                            home: teamsMap[homeId] || '',
                            away: teamsMap[awayId] || '',
                            finished: Boolean(fm.attributes && fm.attributes.finished),
                            raw
                        };
                    });
                };

                const [lev2F, lev2M] = await Promise.all([
                    need2F ? fetchLeveradeLiveGroup(1340439, 3714977).catch(() => []) : Promise.resolve([]),
                    need2M ? fetchLeveradeLiveGroup(1340440, 3706780).catch(() => []) : Promise.resolve([])
                ]);

                const matchTeamTokens = (a, b) => {
                    const na = normLive(a);
                    const nb = normLive(b);
                    if (!na || !nb) return false;
                    return na === nb || na.includes(nb.slice(0, 8)) || nb.includes(na.slice(0, 8));
                };

                for (const m of fvclLiveCandidates) {
                    const isFem = String(m.Categoria || '').toLowerCase().includes('fem');
                    const pool = isFem ? lev2F : lev2M;
                    if (!pool || pool.length === 0) continue;
                    const isVisDb = String(m.Ubicacion || '').toUpperCase() === 'VISITANTE';
                    const dbHome = isVisDb ? m.Rival : m.Equipo_Local;
                    const dbAway = isVisDb ? m.Equipo_Local : m.Rival;
                    let found = pool.find(fm => matchTeamTokens(dbHome, fm.home) && matchTeamTokens(dbAway, fm.away));
                    let swapped = false;
                    if (!found) {
                        found = pool.find(fm => matchTeamTokens(dbHome, fm.away) && matchTeamTokens(dbAway, fm.home));
                        if (found) swapped = true;
                    }
                    if (!found || !Array.isArray(found.raw) || found.raw.length === 0) continue;
                    const oriented = swapped ? found.raw.map(x => ({ l: x.v, v: x.l })) : found.raw;
                    const calc = computeLiveFromPartials(oriented);
                    if (calc.hasAny) {
                        await registerLiveCandidate(String(m.ID_Partido || '').trim(), calc, 'leverade');
                    }
                }
            }

            globalThis.__vcvLiveScoresCache = { ts: nowMs, data: liveResult };
            return jsonResponse({ status: 'success', live: liveResult, count: Object.keys(liveResult).length, cached: false, updated_ts: nowMs });
        } catch (err) {
            console.error('Error get_live_scores:', err);
            return jsonResponse({ status: 'success', live: {}, count: 0, updated_ts: nowMs });
        }
    }

    return null;
}
