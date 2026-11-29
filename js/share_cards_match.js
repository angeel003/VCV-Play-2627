// ==================================================================
// GENERADOR DE TARJETAS CANVAS: PARTIDO Y CLASIFICACIÓN DE LIGA
// ==================================================================
// Helper de caja redondeada compatible con todos los navegadores y WebViews
function drawRoundedBoxPath(ctx, x, y, w, h, radius) {
    const rArr = Array.isArray(radius) ? radius : [radius, radius, radius, radius];
    if (typeof ctx.roundRect === 'function') {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, rArr);
        return;
    }
    const [tl, tr, br, bl] = rArr.map(v => Math.max(0, Math.min(v || 0, Math.min(w, h) / 2)));
    ctx.beginPath();
    ctx.moveTo(x + tl, y);
    ctx.lineTo(x + w - tr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
    ctx.lineTo(x + w, y + h - br);
    ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
    ctx.lineTo(x + bl, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
    ctx.lineTo(x, y + tl);
    ctx.quadraticCurveTo(x, y, x + tl, y);
    ctx.closePath();
}

// =========================================================================
// PARTIDOS Y PRONÓSTICOS — EDITORIAL MODERNO V2 (1080x1080 & 1080x1920)
// =========================================================================
async function dibujarTarjetaPartidoCanvas(ctx, W, H, uName, nReal, data) {
    const idPart = window.currentShareMatchId;
    const match = findShareMatchById(data, idPart);
    if (!match) return;

    const isStory = H > W;
    const midX = W / 2;
    const marginX = isStory ? 62 : 52;
    const locName = (match.ubicacion === 'LOCAL') ? match.equipo_local : match.rival;
    const visName = (match.ubicacion === 'LOCAL') ? match.rival : match.equipo_local;
    const cat = (match.categoria || 'VOLEIBOL').toUpperCase();
    const jNum = match.jornada_eq || match.ronda_global || '-';

    const nowMs = Date.now();
    const hasOficialSets = Boolean(match.oficial_sets && String(match.oficial_sets).trim() !== '');
    const yaJugado = Boolean(hasOficialSets || match.estado === 'FINALIZADO' || (match.estado === 'CERRADO' && hasOficialSets));
    const isPastDeadline = Boolean(match.timestamp && (nowMs >= match.timestamp));
    const isCerrado = Boolean(yaJugado || match.estado === 'CERRADO' || match.estado === 'BLOQUEADO' || isPastDeadline);
    const pUser = (data.predicciones_usuario && data.predicciones_usuario[idPart])
        ? data.predicciones_usuario[idPart]
        : ((data.mis_predicciones && data.mis_predicciones[idPart]) ? data.mis_predicciones[idPart] : null);
    const uVote = (data.mvp_votos && match.id_partido) ? data.mvp_votos[match.id_partido] : null;
    const mvpCands = Array.isArray(match.mvp_candidatos) ? match.mvp_candidatos.filter(Boolean) : [];
    const hasMvpFeature = Boolean(match.mvp_oficial || uVote || mvpCands.length > 0);

    const mvpFocusStr = match.mvp_oficial || uVote || '';
    const mvpFocusInfo = mvpFocusStr ? window.parseCandInfo(mvpFocusStr) : null;
    const candListInfo = (!mvpFocusStr && mvpCands.length > 0) ? mvpCands.slice(0, 3).map(c => ({ raw: c, info: window.parseCandInfo(c) })) : [];

    const catL = (match.categoria || '').toLowerCase();
    const isSuperligaMatch = catL.includes('sm2') || catL.includes('superliga');
    const canHaveMvp = Boolean(isSuperligaMatch && match.mvp_visible !== false && match.mvp_visible !== 'OCULTAR');
    const hasValidUser = Boolean(uName && uName !== 'Invitado' && uName !== 'Jugador');
    const cleanPab = (typeof window.cleanPabellon === 'function')
        ? window.cleanPabellon(match.pabellon)
        : String(match.pabellon || '').trim();

    const [valcylLogoImg, vcvCrestPrimary, vcvCrestFallback, imgLoc, imgVis, mvpFocusImg, myAvatar, ...candImgs] = await Promise.all([
        cargarImagenCanvas(`files/images/valcyl_logo.png?v=${SHARE_ASSET_VER}`),
        cargarImagenCanvas(`files/images/escudos/valcyl_vcv.png?v=${SHARE_ASSET_VER}`),
        cargarImagenCanvas(`files/images/logo_vcv_circle.png?v=${SHARE_ASSET_VER}`),
        cargarEscudoCanvas(locName),
        cargarEscudoCanvas(visName),
        cargarFotoJugadorCanvas(mvpFocusInfo),
        hasValidUser ? loadUserAvatarEntry(data, uName) : Promise.resolve(null),
        ...candListInfo.map((ci) => cargarFotoJugadorCanvas(ci.info))
    ]);
    const vcvCrest = vcvCrestPrimary || vcvCrestFallback;

    // 1. ATMÓSFERA EDITORIAL FULL-BLEED + CABECERA LEGIBLE (zona segura en Stories)
    const hasPred = Boolean(pUser && pUser.sets);
    pintarAtmosferaEditorialCanvas(ctx, W, H, { secondaryAccentRgb: (yaJugado && hasPred) ? '46, 204, 113' : null });

    const topY = isStory ? 132 : 42;
    let topBrandX = marginX;
    if (vcvCrest) {
        const crestS = isStory ? 50 : 44;
        drawImageContain(ctx, vcvCrest, marginX, topY, crestS, crestS);
        topBrandX = marginX + crestS + 14;
    }
    ctx.fillStyle = '#d4af37';
    ctx.font = `900 ${isStory ? 29 : 26}px "Space Grotesk", sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText('VCV PLAY', topBrandX, topY + (isStory ? 27 : 24));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.font = `700 ${isStory ? 18 : 16}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText('TEMPORADA 2026/2027', topBrandX, topY + (isStory ? 51 : 45));

    ctx.textAlign = 'right';
    if (hasValidUser) {
        ctx.fillStyle = '#f3ce5e';
        drawTextFitted(ctx, '@' + uName, W - marginX, topY + (isStory ? 26 : 24), 400, isStory ? 26 : 23, '900 "Space Grotesk", sans-serif', 16);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        drawTextFitted(ctx, `${cat}  ·  JORNADA ${jNum}`, W - marginX, topY + (isStory ? 51 : 46), 420, isStory ? 18 : 16.5, '700 "Plus Jakarta Sans", sans-serif', 13);
    } else {
        ctx.fillStyle = '#f3ce5e';
        drawTextFitted(ctx, `${cat}  ·  JORNADA ${jNum}`, W - marginX, topY + 32, 420, isStory ? 24 : 21, '900 "Space Grotesk", sans-serif', 15);
    }

    // 2. PÍLDORA UNIFICADA DE ESTADO + FECHA
    const pillY = isStory ? 220 : 112;
    const pillH = isStory ? 44 : 38;
    let statusLabel = 'ABIERTA';
    let statusColor = '#2ecc71';
    if (yaJugado) {
        statusLabel = 'FINALIZADO';
        statusColor = '#2ecc71';
    } else if (isCerrado) {
        statusLabel = isPastDeadline ? 'EN JUEGO' : 'CERRADA';
        statusColor = '#ff6b81';
    }

    let matchDateStr = 'HORARIO POR CONFIRMAR';
    if (match.timestamp) {
        try {
            const rawDt = new Date(match.timestamp).toLocaleDateString('es-ES', {
                weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
            });
            matchDateStr = rawDt.replace(/\./g, '').replace(/,\s*(?=\d{2}:)/, ' · ').replace(/,/g, '').replace(/\s+/g, ' ').trim().toUpperCase();
        } catch(e) {
            matchDateStr = new Date(match.timestamp).toLocaleDateString().toUpperCase();
        }
    }

    let isDerbyMatch = Boolean(match.es_derby);
    if (!isDerbyMatch && Array.isArray(data.mis_equipos_siguiendo)) {
        const hasLoc = data.mis_equipos_siguiendo.includes(match.equipo_local);
        const hasRiv = data.mis_equipos_siguiendo.includes(match.rival);
        if (hasLoc && hasRiv) isDerbyMatch = true;
    }

    const metaFontPx = isStory ? 20 : 17.5;
    ctx.font = `800 ${metaFontPx}px "Space Grotesk", sans-serif`;
    const stTxtW = ctx.measureText(statusLabel).width;
    const dtTxtW = ctx.measureText(matchDateStr).width;
    const dbTxtW = isDerbyMatch ? ctx.measureText('DERBY ×2').width + 24 : 0;
    const rawPillW = (isDerbyMatch ? dbTxtW + 20 : 0) + 22 + stTxtW + 32 + dtTxtW + 42;
    const pillW = Math.min(W - marginX * 2, rawPillW);
    const pillX = midX - pillW / 2;

    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.30)';
    ctx.lineWidth = 1.4;
    drawRoundedBoxPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
    ctx.fill();
    ctx.stroke();

    let mxCur = pillX + 22;
    const textBaseY = pillY + pillH * 0.66;
    if (isDerbyMatch) {
        drawVectorFlame(ctx, mxCur + 7, pillY + pillH / 2, 16, '#ff6b81');
        ctx.fillStyle = '#ff6b81';
        ctx.textAlign = 'left';
        ctx.fillText('DERBY ×2', mxCur + 20, textBaseY);
        mxCur += dbTxtW + 8;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.fillText('·', mxCur, textBaseY);
        mxCur += 18;
    }
    if (isCerrado && !yaJugado) {
        drawVectorLock(ctx, mxCur + 7, pillY + pillH / 2, 14, statusColor);
    } else {
        ctx.fillStyle = statusColor;
        ctx.beginPath(); ctx.arc(mxCur + 6, pillY + pillH / 2, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = statusColor;
    ctx.textAlign = 'left';
    ctx.fillText(statusLabel, mxCur + 20, textBaseY);
    mxCur += 20 + stTxtW + 14;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillText('·', mxCur, textBaseY);
    mxCur += 18;
    ctx.fillStyle = 'rgba(235, 224, 245, 0.90)';
    const availDtW = (pillX + pillW - 18) - mxCur;
    drawTextFitted(ctx, matchDateStr, mxCur, textBaseY, availDtW, metaFontPx, '800 "Space Grotesk", sans-serif', 13);
    ctx.restore();

    // 3. ESCENARIO DE ENFRENTAMIENTO (Escudos grandes + Marcador aireado + Tags integrados + Sede visible)
    const crestCenterY = isStory ? 416 : 254;
    const crestSize = isStory ? 216 : 172;
    const locX = isStory ? 232 : 218;
    const visX = W - locX;

    const bgCrestSize = isStory ? 370 : 280;
    const bgCrestY = crestCenterY - bgCrestSize / 2;
    if (imgLoc) {
        ctx.save(); ctx.globalAlpha = 0.065;
        drawImageContain(ctx, imgLoc, -20, bgCrestY, bgCrestSize, bgCrestSize);
        ctx.restore();
    }
    if (imgVis) {
        ctx.save(); ctx.globalAlpha = 0.065;
        drawImageContain(ctx, imgVis, W + 20 - bgCrestSize, bgCrestY, bgCrestSize, bgCrestSize);
        ctx.restore();
    }

    const drawTeamHaloAndCrest = (cx, cy, img, labelFallback) => {
        const g = ctx.createRadialGradient(cx, cy, 14, cx, cy, isStory ? 168 : 132);
        g.addColorStop(0, 'rgba(148, 52, 196, 0.40)');
        g.addColorStop(0.60, 'rgba(93, 23, 137, 0.14)');
        g.addColorStop(1, 'rgba(9, 2, 14, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cx, cy, isStory ? 168 : 132, 0, Math.PI * 2); ctx.fill();

        if (img) {
            ctx.save();
            ctx.shadowColor = 'rgba(0, 0, 0, 0.60)';
            ctx.shadowBlur = 20;
            drawImageContain(ctx, img, cx - crestSize / 2, cy - crestSize / 2, crestSize, crestSize);
            ctx.restore();
        } else {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
            ctx.strokeStyle = 'rgba(212, 175, 55, 0.38)';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(cx, cy, crestSize * 0.44, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.font = `900 ${isStory ? 48 : 38}px "Space Grotesk", sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillText(String(labelFallback || 'VCV').substring(0, 3).toUpperCase(), cx, cy + 14);
        }
    };
    drawTeamHaloAndCrest(locX, crestCenterY, imgLoc, locName);
    drawTeamHaloAndCrest(visX, crestCenterY, imgVis, visName);

    // Marcador central / VS con separación clara entre título, resultado y parciales
    ctx.save();
    ctx.shadowColor = 'rgba(9, 2, 14, 0.96)';
    ctx.shadowBlur = 24;
    ctx.textAlign = 'center';
    if (yaJugado && hasOficialSets) {
        ctx.fillStyle = '#f3ce5e';
        ctx.font = `800 ${isStory ? 18 : 15.5}px "Space Grotesk", sans-serif`;
        ctx.fillText('MARCADOR OFICIAL', midX, crestCenterY - (isStory ? 84 : 66));

        const cleanScore = String(match.oficial_sets).replace(/\s*-\s*/, ' – ');
        ctx.fillStyle = '#ffffff';
        drawTextFitted(ctx, cleanScore, midX, crestCenterY + (isStory ? 26 : 18), isStory ? 340 : 280, isStory ? 112 : 88, '900 "Space Grotesk", sans-serif', 54);

        if (match.oficial_parciales && String(match.oficial_parciales).trim() !== '') {
            ctx.fillStyle = 'rgba(243, 206, 94, 0.92)';
            const cleanParcs = String(match.oficial_parciales).split(/\s*,\s*/).join('   ·   ');
            drawTextFitted(ctx, cleanParcs, midX, crestCenterY + (isStory ? 92 : 70), isStory ? 368 : 356, isStory ? 20 : 17.5, '700 "Space Grotesk", sans-serif', 12.5);
        } else {
            ctx.fillStyle = 'rgba(229, 214, 240, 0.80)';
            ctx.font = `700 ${isStory ? 20 : 17}px "Space Grotesk", sans-serif`;
            ctx.fillText(`JORNADA ${jNum}`, midX, crestCenterY + (isStory ? 88 : 66));
        }
    } else {
        ctx.fillStyle = '#f3ce5e';
        ctx.font = `800 ${isStory ? 18 : 15.5}px "Space Grotesk", sans-serif`;
        ctx.fillText(isCerrado ? 'EN JUEGO / CERRADO' : 'ENFRENTAMIENTO', midX, crestCenterY - (isStory ? 70 : 54));

        ctx.fillStyle = '#d4af37';
        ctx.font = `900 ${isStory ? 104 : 80}px "Space Grotesk", sans-serif`;
        ctx.fillText('VS', midX, crestCenterY + (isStory ? 34 : 24));

        ctx.fillStyle = 'rgba(229, 214, 240, 0.82)';
        ctx.font = `700 ${isStory ? 20 : 17}px "Space Grotesk", sans-serif`;
        ctx.fillText(`JORNADA ${jNum}`, midX, crestCenterY + (isStory ? 86 : 66));
    }
    ctx.restore();

    // Píldoras LOCAL / VISITANTE integradas justo encima de cada equipo
    const tagY = isStory ? 566 : 368;
    const drawRolePill = (cx, y, txt, isLoc) => {
        ctx.font = `800 ${isStory ? 15 : 13.5}px "Space Grotesk", sans-serif`;
        const tw = ctx.measureText(txt).width;
        const pw = tw + 24;
        const ph = isStory ? 28 : 24;
        ctx.save();
        ctx.fillStyle = isLoc ? 'rgba(46, 204, 113, 0.16)' : 'rgba(255, 255, 255, 0.08)';
        ctx.strokeStyle = isLoc ? 'rgba(46, 204, 113, 0.45)' : 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 1.2;
        drawRoundedBoxPath(ctx, cx - pw / 2, y - ph / 2, pw, ph, ph / 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isLoc ? '#4ade80' : '#d8c8e8';
        ctx.textAlign = 'center';
        ctx.fillText(txt, cx, y + (isStory ? 5 : 4.5));
        ctx.restore();
    };
    drawRolePill(locX, tagY, 'LOCAL', true);
    drawRolePill(visX, tagY, 'VISITANTE', false);

    // Nombres de equipo bien proporcionados y dentro de margen lateral
    const teamNameY = isStory ? 616 : 412;
    const teamMaxW = isStory ? 344 : 316;
    ctx.fillStyle = '#ffffff';
    const linesLoc = drawTextWrappedCentered(ctx, String(locName || 'VCV').toUpperCase(), locX, teamNameY, teamMaxW, isStory ? 34 : 29, isStory ? 29 : 24, '900 "Space Grotesk", sans-serif', 16, 2);
    const linesVis = drawTextWrappedCentered(ctx, String(visName || 'RIVAL').toUpperCase(), visX, teamNameY, teamMaxW, isStory ? 34 : 29, isStory ? 29 : 24, '900 "Space Grotesk", sans-serif', 16, 2);

    // Sede siempre visible debajo de los nombres
    const usedTwoLines = Math.max(linesLoc, linesVis) >= 2;
    const venueY = isStory
        ? (usedTwoLines ? 684 : 658)
        : (usedTwoLines ? 464 : 444);

    if (cleanPab) {
        const vText = cleanPab.toUpperCase();
        const pSz = isStory ? 18 : 16;
        const vFontPx = isStory ? 20 : 17.5;
        ctx.font = `700 ${vFontPx}px "Plus Jakarta Sans", sans-serif`;
        const maxVW = W - marginX * 2 - 40 - pSz - 9;
        let fitTxt = vText;
        let curPx = vFontPx;
        while (ctx.measureText(fitTxt).width > maxVW && curPx > 14) {
            curPx -= 0.5;
            ctx.font = `700 ${curPx}px "Plus Jakarta Sans", sans-serif`;
        }
        const vw = Math.min(ctx.measureText(fitTxt).width, maxVW);
        const vx = midX - (pSz + 9 + vw) / 2;
        drawVectorPin(ctx, vx + pSz / 2, venueY - 6, pSz, '#f3ce5e');
        ctx.fillStyle = 'rgba(235, 224, 245, 0.88)';
        ctx.textAlign = 'left';
        drawTextFitted(ctx, fitTxt, vx + pSz + 9, venueY, maxVW, curPx, '700 "Plus Jakarta Sans", sans-serif', 13);
    }

    // 4. BLOQUE CENTRAL DE PRONÓSTICO: TARJETA GLASS UNIFICADA Y LEGIBLE
    const cardX = marginX;
    const cardW = W - marginX * 2;
    const cardTop = isStory ? 732 : 488;
    const cardH = isStory ? 570 : 284;

    ctx.save();
    const cardGrad = ctx.createLinearGradient(cardX, cardTop, cardX, cardTop + cardH);
    cardGrad.addColorStop(0, (yaJugado && hasPred) ? 'rgba(46, 204, 113, 0.08)' : 'rgba(255, 255, 255, 0.055)');
    cardGrad.addColorStop(1, 'rgba(255, 255, 255, 0.02)');
    ctx.fillStyle = cardGrad;
    ctx.strokeStyle = (yaJugado && hasPred) ? 'rgba(46, 204, 113, 0.38)' : 'rgba(212, 175, 55, 0.34)';
    ctx.lineWidth = 1.6;
    drawRoundedBoxPath(ctx, cardX, cardTop, cardW, cardH, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
    drawRoundedBoxPath(ctx, cardX + 1, cardTop + 1, cardW - 2, isStory ? 56 : 46, [23, 23, 0, 0]);
    ctx.fill();
    ctx.restore();

    const predHeaderTxt = hasPred
        ? 'MI PRONÓSTICO EN VCV PLAY'
        : (yaJugado
            ? 'PARTIDO DISPUTADO EN VCV PLAY'
            : (isCerrado ? 'PRONÓSTICOS CERRADOS EN VCV PLAY' : 'PRONÓSTICO ABIERTO EN VCV PLAY'));
    ctx.font = `900 ${isStory ? 20 : 17.5}px "Space Grotesk", sans-serif`;
    const phW = ctx.measureText(predHeaderTxt).width;
    const targetR = isStory ? 10 : 8.5;
    const phStart = midX - (targetR * 2 + 12 + phW) / 2;
    const predHeaderY = cardTop + (isStory ? 36 : 30);
    drawVectorTarget(ctx, phStart + targetR, predHeaderY - 6, targetR, '#f3ce5e');
    ctx.fillStyle = '#f3ce5e';
    ctx.textAlign = 'left';
    ctx.fillText(predHeaderTxt, phStart + targetR * 2 + 12, predHeaderY);

    // Cálculo completo de puntuación si ya se ha jugado y hay pronóstico
    const numRule = (raw, fb) => (raw !== undefined && raw !== null && raw !== '' && Number.isFinite(Number(raw))) ? Number(raw) : fb;
    const ptsGanador = numRule(data.reglas && data.reglas.ganador, 3);
    const ptsSets = numRule(data.reglas && data.reglas.sets, 5);
    const ptsDiffExacta = numRule(data.reglas && data.reglas.diff_exacta, 2);
    const maxDistancia = numRule(data.reglas && data.reglas.max_dist, 10);
    const pctMvp = numRule(data.reglas && data.reglas.pct_mvp, 10);

    let ptsConseguidos = 0;
    let earnedGanador = 0;
    let earnedSets = 0;
    let earnedDiff = 0;
    let isMvpHit = false;
    let bonusMvpVal = 0;

    const matchMvpPlayer = (a, b) => {
        if (typeof window.isSameMvpPlayer === 'function') return window.isSameMvpPlayer(a, b);
        const dorOf = (String(a).match(/#(\d+)/) || [])[1];
        const dorVo = (String(b).match(/#(\d+)/) || [])[1];
        return (dorOf && dorVo)
            ? (parseInt(dorOf, 10) === parseInt(dorVo, 10))
            : (String(a).trim().toLowerCase() === String(b).trim().toLowerCase());
    };

    if (hasPred && yaJugado) {
        const oSets = String(match.oficial_sets || '').split('-');
        const uSets = String(pUser.sets || '').split('-');
        if (oSets.length === 2 && uSets.length === 2) {
            const oLocalWin = parseInt(oSets[0], 10) > parseInt(oSets[1], 10);
            const uLocalWin = parseInt(uSets[0], 10) > parseInt(uSets[1], 10);
            if (oLocalWin === uLocalWin) {
                earnedGanador = ptsGanador;
                ptsConseguidos += ptsGanador;
            }
            if (String(pUser.sets).replace(/\s+/g, '') === String(match.oficial_sets).replace(/\s+/g, '')) {
                earnedSets = ptsSets;
                ptsConseguidos += ptsSets;
            }
        }
        if (match.oficial_parciales) {
            let oDiff = 0;
            const setsP = String(match.oficial_parciales).split(',');
            for (const sp of setsP) {
                const nums = sp.split('-');
                if (nums.length === 2) oDiff += (parseInt(nums[0], 10) - parseInt(nums[1], 10));
            }
            let uDiff = parseInt(pUser.puntos, 10) || 0;
            if (pUser.signo && String(pUser.signo).toLowerCase().includes('en contra')) uDiff = -uDiff;
            const dist = Math.abs(oDiff - uDiff);
            if (dist === 0) {
                earnedDiff = ptsDiffExacta;
                ptsConseguidos += ptsDiffExacta;
            } else if (maxDistancia > 0 && dist < maxDistancia) {
                earnedDiff = Math.round(ptsDiffExacta * ((maxDistancia - dist) / maxDistancia));
                ptsConseguidos += earnedDiff;
            }
        }
        if (match.mvp_oficial && ptsConseguidos > 0 && pctMvp > 0 && uVote && matchMvpPlayer(match.mvp_oficial, uVote)) {
            isMvpHit = true;
            bonusMvpVal = Math.ceil(ptsConseguidos * (pctMvp / 100));
            ptsConseguidos += bonusMvpVal;
        }
    } else if (match.mvp_oficial && uVote && matchMvpPlayer(match.mvp_oficial, uVote)) {
        isMvpHit = true;
    }

    const ptsFinal = isDerbyMatch ? (ptsConseguidos * 2) : ptsConseguidos;
    const hasDerbyBonus = Boolean(isDerbyMatch && ptsConseguidos > 0);
    const maxPtsInPlay = (ptsGanador + ptsSets + ptsDiffExacta) * (isDerbyMatch ? 2 : 1);

    const drawBreakdownChips = (chipsY, chipsH, twoLines) => {
        const chips = [
            { lbl: 'GANADOR', val: earnedGanador > 0 ? `+${earnedGanador}` : '0', ok: earnedGanador > 0 },
            { lbl: twoLines ? 'SETS' : 'SETS', val: earnedSets > 0 ? `+${earnedSets}` : '0', ok: earnedSets > 0 },
            { lbl: twoLines ? 'DIF.' : 'DIF. PUNTOS', val: earnedDiff > 0 ? `+${earnedDiff}` : '0', ok: earnedDiff > 0 }
        ];
        if (bonusMvpVal > 0) chips.push({ lbl: 'MVP', val: `+${bonusMvpVal}`, ok: true, gold: true });

        const gap = 14;
        const pad = isStory ? 28 : 24;
        const cW = (cardW - pad * 2 - gap * (chips.length - 1)) / chips.length;
        chips.forEach((ch, idx) => {
            const cx = cardX + pad + idx * (cW + gap);
            ctx.save();
            ctx.fillStyle = ch.ok ? (ch.gold ? 'rgba(243, 206, 94, 0.14)' : 'rgba(46, 204, 113, 0.13)') : 'rgba(255, 255, 255, 0.04)';
            ctx.strokeStyle = ch.ok ? (ch.gold ? 'rgba(243, 206, 94, 0.45)' : 'rgba(46, 204, 113, 0.42)') : 'rgba(255, 255, 255, 0.12)';
            ctx.lineWidth = 1.25;
            drawRoundedBoxPath(ctx, cx, chipsY, cW, chipsH, isStory ? 16 : 14);
            ctx.fill();
            ctx.stroke();

            ctx.textAlign = 'center';
            const numVal = Math.abs(parseInt(ch.val, 10) || 0);
            const unit = numVal === 1 ? 'pto' : 'pts';
            if (twoLines) {
                ctx.fillStyle = 'rgba(229, 214, 240, 0.75)';
                drawTextFitted(ctx, ch.lbl, cx + cW / 2, chipsY + 26, cW - 16, 15, '800 "Space Grotesk", sans-serif', 12);
                ctx.fillStyle = ch.ok ? (ch.gold ? '#f3ce5e' : '#4ade80') : 'rgba(255, 255, 255, 0.50)';
                drawTextFitted(ctx, `${ch.val} ${unit}`, cx + cW / 2, chipsY + 56, cW - 16, 24, '900 "Space Grotesk", sans-serif', 16);
            } else {
                const txt = `${ch.lbl}  ${ch.val} ${unit}`;
                ctx.fillStyle = ch.ok ? (ch.gold ? '#f3ce5e' : '#4ade80') : 'rgba(229, 214, 240, 0.62)';
                drawTextFitted(ctx, txt, cx + cW / 2, chipsY + 33, cW - 18, 17.5, '800 "Space Grotesk", sans-serif', 13);
            }
            ctx.restore();
        });
    };

    if (hasPred) {
        const cleanPredSets = String(pUser.sets).replace(/\s*-\s*/, ' – ');
        const signoTxt = pUser.signo || '';
        const pPtsNum = Number(pUser.puntos);
        const diffUnit = Math.abs(pPtsNum) === 1 ? 'pto' : 'pts';
        const diffShort = pUser.puntos !== undefined
            ? `Dif. ${pUser.puntos} ${diffUnit}${signoTxt ? ' · ' + signoTxt : ''}`
            : signoTxt;

        if (!isStory) {
            if (yaJugado) {
                const leftMid = cardX + cardW * 0.27;
                const rightMid = cardX + cardW * 0.73;

                ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
                ctx.lineWidth = 1.4;
                ctx.beginPath(); ctx.moveTo(midX, cardTop + 62); ctx.lineTo(midX, cardTop + 196); ctx.stroke();

                ctx.textAlign = 'center';
                ctx.fillStyle = 'rgba(229, 214, 240, 0.78)';
                ctx.font = '800 15.5px "Space Grotesk", sans-serif';
                ctx.fillText('RESULTADO PRONOSTICADO', leftMid, cardTop + 82);

                ctx.save();
                ctx.shadowColor = 'rgba(212, 175, 55, 0.22)';
                ctx.shadowBlur = 20;
                ctx.fillStyle = '#ffffff';
                drawTextFitted(ctx, cleanPredSets, leftMid, cardTop + 158, 360, 88, '900 "Space Grotesk", sans-serif', 54);
                ctx.restore();

                ctx.fillStyle = '#f3ce5e';
                drawTextFitted(ctx, diffShort, leftMid, cardTop + 190, 400, 18.5, '700 "Plus Jakarta Sans", sans-serif', 14);

                ctx.fillStyle = 'rgba(229, 214, 240, 0.78)';
                ctx.font = '800 15.5px "Space Grotesk", sans-serif';
                ctx.fillText('PUNTOS CONSEGUIDOS', rightMid, cardTop + 82);

                ctx.save();
                ctx.shadowColor = ptsFinal > 0 ? 'rgba(74, 222, 128, 0.22)' : 'rgba(0,0,0,0.3)';
                ctx.shadowBlur = 20;
                ctx.fillStyle = ptsFinal > 0 ? '#4ade80' : '#b7a4be';
                drawTextFitted(ctx, (ptsFinal > 0 ? '+' : '') + ptsFinal + ' PTS', rightMid, cardTop + 158, 400, 84, '900 "Space Grotesk", sans-serif', 48);
                ctx.restore();

                ctx.fillStyle = hasDerbyBonus ? '#f3ce5e' : 'rgba(229, 214, 240, 0.85)';
                const subRight = hasDerbyBonus ? `Base +${ptsConseguidos} pts × 2 (Derby)` : 'Desglose del partido';
                drawTextFitted(ctx, subRight, rightMid, cardTop + 190, 400, 17, '700 "Plus Jakarta Sans", sans-serif', 13);

                drawBreakdownChips(cardTop + 212, 52, false);
            } else {
                ctx.textAlign = 'center';
                ctx.fillStyle = 'rgba(229, 214, 240, 0.82)';
                ctx.font = '800 16px "Space Grotesk", sans-serif';
                ctx.fillText('RESULTADO PRONOSTICADO', midX, cardTop + 78);

                ctx.save();
                ctx.shadowColor = 'rgba(212, 175, 55, 0.28)';
                ctx.shadowBlur = 24;
                ctx.fillStyle = '#ffffff';
                drawTextFitted(ctx, cleanPredSets, midX, cardTop + 168, 520, 108, '900 "Space Grotesk", sans-serif', 64);
                ctx.restore();

                ctx.fillStyle = '#f3ce5e';
                drawTextFitted(ctx, diffShort, midX, cardTop + 206, cardW - 80, 21, '700 "Plus Jakarta Sans", sans-serif', 15);

                const stripY = cardTop + 224;
                const stripH = 44;
                ctx.save();
                ctx.fillStyle = 'rgba(46, 204, 113, 0.13)';
                ctx.strokeStyle = 'rgba(46, 204, 113, 0.36)';
                ctx.lineWidth = 1.2;
                drawRoundedBoxPath(ctx, cardX + 24, stripY, cardW - 48, stripH, 12);
                ctx.fill();
                ctx.stroke();
                const statusStrip = isCerrado
                    ? `✓  PRONÓSTICO BLOQUEADO  ·  HASTA +${maxPtsInPlay} PTS EN JUEGO`
                    : `✓  PRONÓSTICO REGISTRADO  ·  HASTA +${maxPtsInPlay} PTS EN JUEGO`;
                ctx.fillStyle = '#4ade80';
                ctx.textAlign = 'center';
                drawTextFitted(ctx, statusStrip, midX, stripY + 29, cardW - 84, 17.5, '800 "Space Grotesk", sans-serif', 13);
                ctx.restore();
            }
        } else {
            ctx.textAlign = 'center';
            ctx.fillStyle = 'rgba(229, 214, 240, 0.80)';
            ctx.font = '800 19px "Space Grotesk", sans-serif';
            ctx.fillText('RESULTADO PRONOSTICADO', midX, cardTop + 108);

            ctx.save();
            ctx.shadowColor = 'rgba(212, 175, 55, 0.28)';
            ctx.shadowBlur = 28;
            ctx.fillStyle = '#ffffff';
            drawTextFitted(ctx, cleanPredSets, midX, cardTop + 224, 580, 134, '900 "Space Grotesk", sans-serif', 78);
            ctx.restore();

            ctx.fillStyle = '#f3ce5e';
            drawTextFitted(ctx, diffShort, midX, cardTop + 272, cardW - 80, 24, '700 "Plus Jakarta Sans", sans-serif', 16);

            drawEditorialRule(ctx, cardX + 44, cardX + cardW - 44, cardTop + 308, 0.28, 1.4, 0.05);

            if (yaJugado) {
                ctx.fillStyle = 'rgba(229, 214, 240, 0.78)';
                ctx.font = '800 18px "Space Grotesk", sans-serif';
                ctx.fillText('PUNTUACIÓN CONSEGUIDA', midX, cardTop + 346);

                ctx.save();
                ctx.shadowColor = ptsFinal > 0 ? 'rgba(74, 222, 128, 0.24)' : 'rgba(0,0,0,0.3)';
                ctx.shadowBlur = 24;
                ctx.fillStyle = ptsFinal > 0 ? '#4ade80' : '#b7a4be';
                drawTextFitted(ctx, (ptsFinal > 0 ? '+' : '') + ptsFinal + ' PTS', midX, hasDerbyBonus ? (cardTop + 414) : (cardTop + 428), 560, 90, '900 "Space Grotesk", sans-serif', 50);
                ctx.restore();

                if (hasDerbyBonus) {
                    ctx.fillStyle = '#f3ce5e';
                    drawTextFitted(ctx, `BASE +${ptsConseguidos} PTS  ·  BONUS DERBY ×2`, midX, cardTop + 444, cardW - 100, 17, '800 "Space Grotesk", sans-serif', 13);
                }

                drawBreakdownChips(cardTop + 464, 74, true);
            } else {
                drawVectorCheck(ctx, midX, cardTop + 372, 26, '#4ade80');
                ctx.fillStyle = '#4ade80';
                drawTextFitted(ctx, isCerrado ? 'PRONÓSTICO BLOQUEADO' : 'PRONÓSTICO REGISTRADO', midX, cardTop + 434, cardW - 80, 32, '900 "Space Grotesk", sans-serif', 20);
                ctx.fillStyle = 'rgba(229, 214, 240, 0.88)';
                drawTextFitted(ctx, `Hasta +${maxPtsInPlay} pts en juego al terminar el partido`, midX, cardTop + 478, cardW - 80, 21, '700 "Plus Jakarta Sans", sans-serif', 15);
                ctx.fillStyle = '#f3ce5e';
                drawTextFitted(ctx, `Ganador +${ptsGanador}  ·  Sets exactos +${ptsSets}  ·  Dif. exacta +${ptsDiffExacta}`, midX, cardTop + 522, cardW - 80, 19, '800 "Space Grotesk", sans-serif', 14);
            }
        }
    } else {
        const isOpenForPreds = !yaJugado && !isCerrado;
        const cy = cardTop + cardH * 0.56;
        ctx.save();
        ctx.font = `900 ${isStory ? 180 : 124}px "Space Grotesk", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.032)';
        const wmTxt = isOpenForPreds ? `J.${jNum}` : (yaJugado ? 'FIN' : 'OFF');
        ctx.fillText(wmTxt, midX, cy + (isStory ? 54 : 36));
        ctx.restore();

        const msgTitle = yaJugado
            ? 'PARTIDO DISPUTADO SIN PRONÓSTICO'
            : (isCerrado ? 'PLAZO DE PRONÓSTICOS CERRADO' : (isDerbyMatch ? '¡DERBY ×2! ¿QUIÉN CREES QUE GANARÁ?' : '¿CUÁL ES TU PRONÓSTICO PARA EL PARTIDO?'));
        const msgSub = yaJugado
            ? 'Consulta puntos y clasificaciones en VCV Play'
            : (isCerrado
                ? 'Sigue el encuentro en directo y consulta el desenlace en VCV Play'
                : 'Juega gratis antes del inicio en VCV Play');

        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        drawTextFitted(ctx, msgTitle, midX, cy - (isStory ? 44 : 26), cardW - 64, isStory ? 34 : 27, '900 "Space Grotesk", sans-serif', 18);

        ctx.fillStyle = '#f3ce5e';
        drawTextFitted(ctx, msgSub, midX, cy + (isStory ? 12 : 14), cardW - 64, isStory ? 23 : 19.5, '700 "Plus Jakarta Sans", sans-serif', 15);

        ctx.fillStyle = '#4ade80';
        const bottomCta = isOpenForPreds
            ? (isDerbyMatch ? `HASTA +${maxPtsInPlay} PTS EN JUEGO (DERBY ×2)` : `HASTA +${maxPtsInPlay} PTS EN JUEGO`)
            : `GANADOR +${ptsGanador}  ·  SETS +${ptsSets}  ·  DIF. EXACTA +${ptsDiffExacta}`;
        drawTextFitted(ctx, bottomCta, midX, cy + (isStory ? 72 : 56), cardW - 64, isStory ? 24 : 20, '900 "Space Grotesk", sans-serif', 15);
    }

    // 5. SECCIÓN INFERIOR AMPLIA Y LEGIBLE (MVP / Nominados / Tu Liga y Claves)
    const showDynamicContext = (!mvpFocusInfo && candListInfo.length === 0);
    const leagueCtx = (showDynamicContext && hasValidUser) ? resolveMatchLeagueContext(data, match, uName) : null;
    const teamPerf = showDynamicContext ? getUserTeamPerformanceStats(data, match, uName) : null;
    const hasTeamPerf = Boolean(teamPerf && teamPerf.matchesPlayed > 0);
    const leagueStats = (showDynamicContext && !hasTeamPerf && leagueCtx && typeof window.calculateUserStatsHelper === 'function')
        ? window.calculateUserStatsHelper(uName, leagueCtx.liga)
        : null;
    const hasLeagueMedia = Boolean(leagueStats && parseFloat(leagueStats.mediaPuntos) > 0);

    const botTop = isStory ? 1356 : 798;
    const botH = isStory ? 386 : 204;
    let botLabel = 'TU LIGA Y CLAVES DEL PARTIDO';
    if (hasMvpFeature) botLabel = 'SEGUIMIENTO MVP VALCYL';
    else if (!leagueCtx) botLabel = yaJugado ? 'CLAVES DEL PARTIDO' : 'SISTEMA DE PUNTUACIÓN';

    ctx.fillStyle = '#d4af37';
    ctx.font = `900 ${isStory ? 19 : 16.5}px "Space Grotesk", sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(botLabel, marginX, botTop + 18);
    const botLblW = ctx.measureText(botLabel).width;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(marginX + botLblW + 18, botTop + 12); ctx.lineTo(W - marginX, botTop + 12); ctx.stroke();

    const panelY = botTop + 34;
    const panelH = botH - 34;

    if (mvpFocusInfo) {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
        ctx.strokeStyle = match.mvp_oficial ? 'rgba(255, 215, 0, 0.34)' : 'rgba(192, 132, 252, 0.34)';
        ctx.lineWidth = 1.4;
        drawRoundedBoxPath(ctx, marginX, panelY, cardW, panelH, 20);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        const avR = isStory ? 84 : 62;
        const avCy = panelY + panelH / 2;
        const avCx = marginX + (isStory ? 34 : 26) + avR;

        ctx.save();
        const avGrad = ctx.createRadialGradient(avCx, avCy, 4, avCx, avCy, avR);
        avGrad.addColorStop(0, match.mvp_oficial ? 'rgba(212, 175, 55, 0.38)' : 'rgba(168, 85, 247, 0.38)');
        avGrad.addColorStop(1, 'rgba(15, 5, 22, 0.95)');
        ctx.fillStyle = avGrad;
        ctx.beginPath(); ctx.arc(avCx, avCy, avR, 0, Math.PI * 2); ctx.fill();

        ctx.save();
        ctx.beginPath(); ctx.arc(avCx, avCy, avR - 2, 0, Math.PI * 2); ctx.clip();
        if (valcylLogoImg) {
            ctx.save(); ctx.globalAlpha = 0.22;
            const wmD = (avR - 2) * 1.75;
            drawImageContain(ctx, valcylLogoImg, avCx - wmD / 2, avCy - wmD / 2, wmD, wmD);
            ctx.restore();
        }
        if (mvpFocusImg) {
            const boxD = (avR - 1) * 2;
            drawImageContainBottom(ctx, mvpFocusImg, avCx - (avR - 1), avCy - (avR - 1), boxD, boxD);
        } else {
            ctx.fillStyle = '#ffffff';
            ctx.font = `900 ${Math.round(avR * 0.7)}px "Space Grotesk", sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillText(mvpFocusInfo.initials, avCx, avCy + Math.round(avR * 0.24));
        }
        ctx.restore();

        const ringCol = match.mvp_oficial ? '#ffd700' : '#c084fc';
        ctx.strokeStyle = ringCol;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(avCx, avCy, avR, 0, Math.PI * 2); ctx.stroke();

        const bx = avCx + avR * 0.72;
        const by = avCy - avR * 0.72;
        ctx.fillStyle = ringCol;
        ctx.beginPath(); ctx.arc(bx, by, isStory ? 20 : 16, 0, Math.PI * 2); ctx.fill();
        if (match.mvp_oficial) drawVectorCrown(ctx, bx, by + 1, isStory ? 20 : 16, isStory ? 13 : 11, '#16071f');
        else drawVectorStar(ctx, bx, by, isStory ? 10 : 8.5, '#16071f');
        ctx.restore();

        const txX = avCx + avR + (isStory ? 34 : 28);
        const txMaxW = (W - marginX - 24) - txX;
        const topEyebrow = match.mvp_oficial ? 'GANADOR MVP VALCYL' : 'MI CANDIDATO A MVP VALCYL';
        const playerLine = `${mvpFocusInfo.dorsal ? '#' + mvpFocusInfo.dorsal + ' ' : ''}${String(mvpFocusInfo.apodo || '').toUpperCase()}`;
        let verdictLine = '';
        let verdictColor = '#f3ce5e';

        if (match.mvp_oficial) {
            if (isMvpHit) {
                const bonusUnit = bonusMvpVal === 1 ? 'pto' : 'pts';
                verdictLine = bonusMvpVal > 0
                    ? `¡Acertaste tu voto! (+${bonusMvpVal} ${bonusUnit} bonus aplicado)`
                    : `¡Acertaste tu voto! (+${pctMvp}% bonus sobre tus puntos)`;
                verdictColor = '#4ade80';
            } else if (uVote) {
                const vInf = window.parseCandInfo(uVote);
                verdictLine = `Tu voto fue para ${vInf.dorsal ? '#' + vInf.dorsal + ' ' : ''}${vInf.apodo}`;
                verdictColor = '#d8b4fe';
            } else {
                verdictLine = `${mvpFocusInfo.posicion ? mvpFocusInfo.posicion + ' · ' : ''}Elegido por el club y la afición`;
            }
        } else {
            verdictLine = `Voto registrado · Si gana sumas un +${pctMvp}% extra`;
            verdictColor = '#4ade80';
        }

        ctx.textAlign = 'left';
        ctx.fillStyle = match.mvp_oficial ? '#ffd700' : '#d8b4fe';
        drawTextFitted(ctx, topEyebrow, txX, avCy - (isStory ? 44 : 30), txMaxW, isStory ? 20 : 17, '900 "Space Grotesk", sans-serif', 13);

        ctx.fillStyle = '#ffffff';
        drawTextFitted(ctx, playerLine, txX, avCy + (isStory ? 10 : 8), txMaxW, isStory ? 50 : 40, '900 "Space Grotesk", sans-serif', 24);

        ctx.fillStyle = verdictColor;
        drawTextFitted(ctx, verdictLine, txX, avCy + (isStory ? 52 : 40), txMaxW, isStory ? 22 : 18.5, '700 "Plus Jakarta Sans", sans-serif', 14);
    } else if (candListInfo.length > 0) {
        // Nominados a MVP: tarjetas individuales amplias y legibles
        const nC = candListInfo.length;
        const cGap = 16;
        const cW = (cardW - cGap * (nC - 1)) / nC;
        for (let i = 0; i < candListInfo.length; i++) {
            const cInf = candListInfo[i].info;
            const cIm = candImgs[i];
            const cLeft = marginX + i * (cW + cGap);
            const cCx = cLeft + cW / 2;

            ctx.save();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
            ctx.strokeStyle = 'rgba(212, 175, 55, 0.28)';
            ctx.lineWidth = 1.25;
            drawRoundedBoxPath(ctx, cLeft, panelY, cW, panelH, 18);
            ctx.fill();
            ctx.stroke();
            ctx.restore();

            const avR = isStory ? 62 : 36;
            const avCy = panelY + (isStory ? 108 : 54);
            ctx.save();
            const gAv = ctx.createRadialGradient(cCx, avCy, 3, cCx, avCy, avR);
            gAv.addColorStop(0, 'rgba(93, 23, 137, 0.38)');
            gAv.addColorStop(1, 'rgba(15, 5, 22, 0.94)');
            ctx.fillStyle = gAv;
            ctx.beginPath(); ctx.arc(cCx, avCy, avR, 0, Math.PI * 2); ctx.fill();

            ctx.save();
            ctx.beginPath(); ctx.arc(cCx, avCy, avR - 2, 0, Math.PI * 2); ctx.clip();
            if (valcylLogoImg) {
                ctx.save(); ctx.globalAlpha = 0.20;
                drawImageContain(ctx, valcylLogoImg, cCx - avR * 0.85, avCy - avR * 0.85, avR * 1.7, avR * 1.7);
                ctx.restore();
            }
            if (cIm) {
                drawImageContainBottom(ctx, cIm, cCx - (avR - 1), avCy - (avR - 1), (avR - 1) * 2, (avR - 1) * 2);
            } else {
                ctx.fillStyle = '#ffffff';
                ctx.font = `900 ${Math.round(avR * 0.7)}px "Space Grotesk", sans-serif`;
                ctx.textAlign = 'center';
                ctx.fillText(cInf.initials, cCx, avCy + Math.round(avR * 0.24));
            }
            ctx.restore();

            ctx.strokeStyle = 'rgba(212, 175, 55, 0.50)';
            ctx.lineWidth = 2.2;
            ctx.beginPath(); ctx.arc(cCx, avCy, avR, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();

            const nameTxt = (cInf.dorsal ? '#' + cInf.dorsal + ' ' : '') + String(cInf.apodo || '').toUpperCase();
            const posTxt = cInf.posicion || 'Nominado MVP VALCYL';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#d4af37';
            drawTextFitted(ctx, 'NOMINADO MVP', cCx, panelY + (isStory ? 204 : 114), cW - 22, isStory ? 15 : 12.5, '800 "Space Grotesk", sans-serif', 11);
            ctx.fillStyle = '#ffffff';
            drawTextFitted(ctx, nameTxt, cCx, panelY + (isStory ? 242 : 140), cW - 20, isStory ? 25 : 20, '900 "Space Grotesk", sans-serif', 14);
            ctx.fillStyle = 'rgba(229, 214, 240, 0.78)';
            drawTextFitted(ctx, posTxt, cCx, panelY + (isStory ? 276 : 160), cW - 22, isStory ? 17 : 13.5, '600 "Plus Jakarta Sans", sans-serif', 11);
        }
    } else {
        // Dos paneles amplios lado a lado (Tu Liga + Rendimiento/Claves) sin micro-texto
        const gap = 18;
        const colW = (cardW - gap) / 2;

        // PANEL IZQUIERDO
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.lineWidth = 1.25;
        drawRoundedBoxPath(ctx, marginX, panelY, colW, panelH, 20);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        if (leagueCtx) {
            const avR = isStory ? 54 : 38;
            const avCx = marginX + 24 + avR;
            const avCy = panelY + (isStory ? panelH * 0.40 : panelH / 2);
            const isLdr = leagueCtx.rank === 1;
            drawShareUserMedallion(ctx, avCx, avCy, avR, myAvatar, isLdr ? '#ffd700' : '#d4af37', 3, isLdr);

            const lx = avCx + avR + 18;
            const lw = (marginX + colW - 18) - lx;
            ctx.textAlign = 'left';
            ctx.fillStyle = '#d4af37';
            drawTextFitted(ctx, `LIGA ${leagueCtx.liga.toUpperCase()}`, lx, avCy - (isStory ? 34 : 24), lw, isStory ? 18 : 15, '900 "Space Grotesk", sans-serif', 12);
            ctx.fillStyle = '#f3ce5e';
            drawTextFitted(ctx, `#${leagueCtx.rank} · ${leagueCtx.pts} PTS`, lx, avCy + (isStory ? 12 : 10), lw, isStory ? 36 : 29, '900 "Space Grotesk", sans-serif', 18);
            ctx.fillStyle = 'rgba(229, 214, 240, 0.82)';
            drawTextFitted(ctx, `@${uName} · de ${leagueCtx.total}`, lx, avCy + (isStory ? 46 : 36), lw, isStory ? 18.5 : 15.5, '700 "Plus Jakarta Sans", sans-serif', 12);

            if (isStory) {
                drawEditorialRule(ctx, marginX + 24, marginX + colW - 24, panelY + panelH * 0.72, 0.25, 1.2, 0.05);
                ctx.textAlign = 'center';
                ctx.fillStyle = 'rgba(229, 214, 240, 0.75)';
                drawTextFitted(ctx, 'SISTEMA DE PUNTOS', marginX + colW / 2, panelY + panelH * 0.81, colW - 36, 16, '800 "Space Grotesk", sans-serif', 13);
                ctx.fillStyle = '#4ade80';
                drawTextFitted(ctx, `Ganador +${ptsGanador} · Sets +${ptsSets} · Dif. +${ptsDiffExacta}`, marginX + colW / 2, panelY + panelH * 0.90, colW - 36, 18.5, '900 "Space Grotesk", sans-serif', 13.5);
            }
        } else {
            const lCx = marginX + colW / 2;
            const lCy = panelY + (isStory ? panelH * 0.44 : panelH / 2);
            ctx.textAlign = 'center';
            ctx.fillStyle = '#d4af37';
            drawTextFitted(ctx, yaJugado ? 'REPARTO DE PUNTOS' : 'PUNTOS MÁXIMOS', lCx, lCy - (isStory ? 34 : 26), colW - 36, isStory ? 18 : 15, '900 "Space Grotesk", sans-serif', 12);
            ctx.fillStyle = '#4ade80';
            const lHero = yaJugado ? `+${ptsGanador} / +${ptsSets} / +${ptsDiffExacta}` : `HASTA +${maxPtsInPlay} PTS`;
            drawTextFitted(ctx, lHero, lCx, lCy + (isStory ? 12 : 10), colW - 36, isStory ? 38 : 31, '900 "Space Grotesk", sans-serif', 18);
            ctx.fillStyle = 'rgba(229, 214, 240, 0.82)';
            const lSub = yaJugado
                ? `Ganador +${ptsGanador} · Sets +${ptsSets} · Dif. +${ptsDiffExacta}`
                : (isDerbyMatch ? 'Partido Derby ×2 en VCV Play' : 'Juega gratis en VCV Play');
            drawTextFitted(ctx, lSub, lCx, lCy + (isStory ? 46 : 38), colW - 32, isStory ? 18 : 15.5, '700 "Plus Jakarta Sans", sans-serif', 12);
        }

        // PANEL DERECHO
        const rxPanel = marginX + colW + gap;
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.24)';
        ctx.lineWidth = 1.25;
        drawRoundedBoxPath(ctx, rxPanel, panelY, colW, panelH, 20);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        let rEye = 'SISTEMA DE PUNTOS';
        let rHero = `HASTA +${maxPtsInPlay} PTS`;
        let rCol = '#4ade80';
        let rSub = `Ganador +${ptsGanador} · Sets +${ptsSets} · Dif. +${ptsDiffExacta}`;

        if (!yaJugado && canHaveMvp) {
            rEye = 'MVP VALCYL';
            rHero = 'VOTACIÓN AL FINALIZAR';
            rCol = '#f3ce5e';
            rSub = hasTeamPerf
                ? `Con ${teamPerf.shortTeam}: ${teamPerf.avgPts} pts/p · +${pctMvp}% MVP`
                : `Vota al terminar y suma +${pctMvp}% extra`;
        } else if (hasTeamPerf) {
            rEye = `CON ${teamPerf.team.toUpperCase()}`;
            rHero = `${teamPerf.avgPts} PTS / PARTIDO`;
            rCol = '#f3ce5e';
            rSub = `Récord: ${teamPerf.recordPts} pts · ${teamPerf.winnerHits}/${teamPerf.matchesPlayed} gan.`;
        } else if (hasLeagueMedia) {
            rEye = 'TU MEDIA EN ESTA LIGA';
            rHero = `${leagueStats.mediaPuntos} PTS / JORNADA`;
            rCol = '#f3ce5e';
            rSub = `Récord: ${leagueStats.recordJornada} pts · Pos. media: ${leagueStats.mediaPos}`;
        } else if (yaJugado) {
            rEye = 'COMPETICIÓN';
            rHero = `${cat} · J.${jNum}`;
            rCol = '#ffffff';
            rSub = 'Resultados y tabla en VCV Play';
        }

        const rCx = rxPanel + colW / 2;
        const rCy = panelY + (isStory ? panelH * 0.40 : panelH / 2);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#d4af37';
        drawTextFitted(ctx, rEye, rCx, rCy - (isStory ? 34 : 26), colW - 36, isStory ? 18 : 15, '900 "Space Grotesk", sans-serif', 12);
        ctx.fillStyle = rCol;
        drawTextFitted(ctx, rHero, rCx, rCy + (isStory ? 12 : 10), colW - 36, isStory ? 36 : 30, '900 "Space Grotesk", sans-serif', 18);
        ctx.fillStyle = 'rgba(229, 214, 240, 0.85)';
        drawTextFitted(ctx, rSub, rCx, rCy + (isStory ? 46 : 38), colW - 32, isStory ? 18 : 15.5, '700 "Plus Jakarta Sans", sans-serif', 12);

        if (isStory) {
            drawEditorialRule(ctx, rxPanel + 24, rxPanel + colW - 24, panelY + panelH * 0.72, 0.25, 1.2, 0.05);
            ctx.fillStyle = '#f3ce5e';
            drawTextFitted(ctx, canHaveMvp ? 'BONUS MVP VALCYL' : 'APROXIMACIÓN EN DIF.', rCx, panelY + panelH * 0.81, colW - 36, 16, '800 "Space Grotesk", sans-serif', 13);
            ctx.fillStyle = 'rgba(229, 214, 240, 0.85)';
            const botRightSub = canHaveMvp
                ? `+${pctMvp}% extra si aciertas el MVP`
                : `Margen de ±${Math.max(0, maxDistancia - 1)} pts en diferencia`;
            drawTextFitted(ctx, botRightSub, rCx, panelY + panelH * 0.90, colW - 36, 18.5, '700 "Plus Jakarta Sans", sans-serif', 13.5);
        }
    }

    // 6. FOOTER BIEN ANCLADO
    const footY = isStory ? 1812 : 1044;
    const footerTxt = 'VALLADOLID CLUB VOLEIBOL   ·   VCVPLAY.COM';
    ctx.font = `800 ${isStory ? 21 : 18.5}px "Space Grotesk", sans-serif`;
    const footW = ctx.measureText(footerTxt).width;
    if (vcvCrest) {
        const iconSize = isStory ? 26 : 23;
        const footStart = midX - (iconSize + 12 + footW) / 2;
        ctx.save();
        ctx.globalAlpha = 0.72;
        drawImageContain(ctx, vcvCrest, footStart, footY - iconSize * 0.76, iconSize, iconSize);
        ctx.restore();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
        ctx.textAlign = 'left';
        ctx.fillText(footerTxt, footStart + iconSize + 12, footY);
    } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
        ctx.textAlign = 'center';
        ctx.fillText(footerTxt, midX, footY);
    }
}

// =========================================================================
// CLASIFICACIÓN DE LIGA — EDITORIAL MODERNO (1080x1080 & 1080x1920)
// =========================================================================
async function dibujarTarjetaJornadaCanvas(ctx, W, H, uName, nReal, data) {
    const isStory = H > W;
    const midX = W / 2;
    const marginX = isStory ? 68 : 56;
    const liga = window.currentShareLiga || (data.ligas ? data.ligas[0] : 'General');
    const shareMode = window.currentRankingMode || 'general';
    const computedShare = (typeof window.getComputedRankingForLiga === 'function')
        ? window.getComputedRankingForLiga(data, liga, shareMode)
        : null;
    const ranking = computedShare ? computedShare.ranking : ((data.clasificaciones && data.clasificaciones[liga]) ? data.clasificaciones[liga] : []);

    let pos = '-';
    let realRankNum = 0;
    let pts = 0;
    const userIndex = ranking.findIndex(r => String(r.jugador || '').toLowerCase() === String(uName || '').toLowerCase());
    if (userIndex !== -1) {
        const entry = ranking[userIndex];
        uName = entry.jugador || uName;
        realRankNum = entry.realRank || (ranking.findIndex(x => x.puntos === entry.puntos) + 1);
        pos = '#' + realRankNum;
        pts = entry.puntos || 0;
    }

    const top3Entries = ranking.slice(0, 3).map((r) => ({
        jugador: r.jugador,
        puntos: r.puntos || 0,
        realRank: r.realRank || (ranking.findIndex(x => x.puntos === r.puntos) + 1)
    }));

    // Cargar escudo VCV + avatar real del jugador y avatares del Top 3
    const [vcvCrestPrimary, vcvCrestFallback, myAvatar, ...topAvatars] = await Promise.all([
        cargarImagenCanvas(`files/images/escudos/valcyl_vcv.png?v=${SHARE_ASSET_VER}`),
        cargarImagenCanvas(`files/images/logo_vcv_circle.png?v=${SHARE_ASSET_VER}`),
        loadUserAvatarEntry(data, uName),
        ...top3Entries.map(t => (String(t.jugador || '').toLowerCase() === String(uName || '').toLowerCase() ? Promise.resolve(null) : loadUserAvatarEntry(data, t.jugador)))
    ]);
    const vcvCrest = vcvCrestPrimary || vcvCrestFallback;
    top3Entries.forEach((t, idx) => {
        t.avatar = (String(t.jugador || '').toLowerCase() === String(uName || '').toLowerCase()) ? myAvatar : (topAvatars[idx] || { img: null, emoji: null, initials: String(t.jugador || 'VC').substring(0, 2).toUpperCase() });
    });

    const drawUserMedallion = (cx, cy, r, avEntry, ringColor = '#d4af37', lineWidth = 3, isLeader = false) =>
        drawShareUserMedallion(ctx, cx, cy, r, avEntry, ringColor, lineWidth, isLeader);

    // 1. ATMÓSFERA FULL-BLEED + CABECERA
    const shareSubLabel = shareMode === 'vuelta1'
        ? '1ª VUELTA · OCT–DIC'
        : (shareMode === 'vuelta2' ? '2ª VUELTA · ENE–FINAL' : (shareMode === 'ultimas4' ? 'ÚLTIMAS 4 JORNADAS' : 'JORNADA ' + (data.jornada || 'ACTUAL')));
    pintarAtmosferaEditorialCanvas(ctx, W, H, { secondaryAccentRgb: '212, 175, 55' });
    drawEditorialHeaderCanvas(ctx, W, H, vcvCrest, 'LIGA ' + liga.toUpperCase(), shareSubLabel);

    // Tipografía fantasma gigante + Escudo VCV marca de agua sutil
    ctx.save();
    if (vcvCrest) {
        ctx.save();
        ctx.globalAlpha = 0.055;
        const wmSize = isStory ? 380 : 280;
        drawImageContain(ctx, vcvCrest, W - marginX - wmSize + 40, isStory ? 230 : 120, wmSize, wmSize);
        ctx.restore();
    }
    ctx.font = `900 ${isStory ? 340 : 250}px "Space Grotesk", sans-serif`;
    ctx.textAlign = 'left';
    const ghostTag = realRankNum > 0 ? ('#' + realRankNum) : 'TOP';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.022)';
    ctx.fillText(ghostTag, marginX - 16, isStory ? 560 : 415);
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.11)';
    ctx.lineWidth = 2;
    ctx.strokeText(ghostTag, marginX - 16, isStory ? 560 : 415);
    ctx.restore();

    // Calcular stats históricas
    let stats = (typeof window.calculateUserStatsHelper === 'function') ? window.calculateUserStatsHelper(uName, liga) : null;
    let mPts = stats ? stats.mediaPuntos : '-';
    let mPos = stats ? stats.mediaPos : '-';
    let recJ = stats ? stats.recordJornada : '-';

    // 2. ZONA HERO PERFIL + IDENTIDAD DEL JUGADOR
    if (!isStory) {
        // SQUARE (1080x1080)
        const avR = 64;
        const avCx = marginX + avR + 24;
        const avCy = 228;
        const halo = ctx.createRadialGradient(avCx, avCy, 14, avCx, avCy, 118);
        halo.addColorStop(0, 'rgba(212, 175, 55, 0.30)');
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath(); ctx.arc(avCx, avCy, 118, 0, Math.PI * 2); ctx.fill();

        drawUserMedallion(avCx, avCy, avR, myAvatar, realRankNum === 1 ? '#ffd700' : '#d4af37', 3.5, realRankNum === 1);

        const infoX = avCx + avR + 34;
        const infoMaxW = (W - marginX) - infoX;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#d4af37';
        const partCountTxt = ranking.length > 0 ? `CLASIFICACIÓN OFICIAL  ·  ${ranking.length} PARTICIPANTES` : 'CLASIFICACIÓN OFICIAL VCV PLAY';
        drawTextFitted(ctx, partCountTxt, infoX, avCy - 28, infoMaxW, 16, '900 "Space Grotesk", sans-serif', 12);

        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.85)';
        ctx.shadowBlur = 18;
        ctx.fillStyle = '#ffffff';
        drawTextFitted(ctx, '@' + uName, infoX, avCy + 24, infoMaxW, 56, '900 "Space Grotesk", sans-serif', 28);
        ctx.restore();

        const subIdentity = (nReal && nReal !== uName) ? `${nReal.toUpperCase()}  ·  LIGA ${liga.toUpperCase()}` : `LIGA ${liga.toUpperCase()}`;
        ctx.fillStyle = 'rgba(229, 214, 240, 0.80)';
        drawTextFitted(ctx, subIdentity, infoX, avCy + 56, infoMaxW, 18, '700 "Space Grotesk", sans-serif', 12);

        drawEditorialRule(ctx, marginX, W - marginX, 336, 0.48, 1.5, 0);

        // 3. DISPLAY GEMELO MONUMENTAL: POSICIÓN | PUNTOS (Y = 356..584)
        const leftMid = Math.round((marginX + midX) / 2);
        const rightMid = Math.round((midX + (W - marginX)) / 2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(midX, 372); ctx.lineTo(midX, 574); ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(229, 214, 240, 0.72)';
        ctx.font = '800 16px "Space Grotesk", sans-serif';
        ctx.fillText('POSICIÓN EN LIGA', leftMid, 396);

        ctx.save();
        ctx.shadowColor = 'rgba(212, 175, 55, 0.25)';
        ctx.shadowBlur = 24;
        ctx.fillStyle = '#f3ce5e';
        drawTextFitted(ctx, pos, leftMid, 520, 400, 128, '900 "Space Grotesk", sans-serif', 64);
        ctx.restore();

        const topPctTxt = (realRankNum > 0 && ranking.length > 0)
            ? `TOP ${Math.max(1, Math.round((realRankNum / ranking.length) * 100))}% DE LA LIGA`
            : 'CLASIFICACIÓN PENDIENTE';
        ctx.fillStyle = '#d4af37';
        drawTextFitted(ctx, topPctTxt, leftMid, 562, 380, 15, '800 "Space Grotesk", sans-serif', 11);

        ctx.fillStyle = 'rgba(229, 214, 240, 0.72)';
        ctx.font = '800 16px "Space Grotesk", sans-serif';
        ctx.fillText('PUNTOS TOTALES', rightMid, 396);

        ctx.save();
        ctx.shadowColor = 'rgba(46, 204, 113, 0.25)';
        ctx.shadowBlur = 24;
        ctx.fillStyle = '#2ecc71';
        drawTextFitted(ctx, String(pts), rightMid, 520, 400, 128, '900 "Space Grotesk", sans-serif', 64);
        ctx.restore();

        ctx.fillStyle = 'rgba(46, 204, 113, 0.85)';
        drawTextFitted(ctx, 'PUNTOS ACUMULADOS', rightMid, 562, 380, 15, '800 "Space Grotesk", sans-serif', 11);

        drawEditorialRule(ctx, marginX, W - marginX, 602, 0.45, 1.5, 0);

        // 4. RENDIMIENTO SWISS 3 COLUMNAS (Y = 626..788)
        ctx.fillStyle = '#d4af37';
        ctx.font = '900 15px "Space Grotesk", sans-serif';
        ctx.textAlign = 'left';
        const perfTitle = 'RENDIMIENTO DESTACADO EN LA TEMPORADA';
        ctx.fillText(perfTitle, marginX, 640);
        const ptW = ctx.measureText(perfTitle).width;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(marginX + ptW + 16, 635); ctx.lineTo(W - marginX, 635); ctx.stroke();

        const kpiData = [
            { label: 'MEDIA / JORNADA', val: mPts + ' pts', col: '#f3ce5e' },
            { label: 'POSICIÓN MEDIA', val: '#' + mPos, col: '#ffffff' },
            { label: 'RÉCORD JORNADA', val: recJ + ' pts', col: '#2ecc71' }
        ];
        const colW = (W - marginX * 2) / 3;
        const kpiCy = 720;
        kpiData.forEach((kp, idx) => {
            const cx = marginX + colW * idx + colW / 2;
            ctx.fillStyle = kp.col;
            ctx.textAlign = 'center';
            drawTextFitted(ctx, kp.val, cx, kpiCy + 4, colW - 24, 48, '900 "Space Grotesk", sans-serif', 22);
            ctx.fillStyle = 'rgba(205, 190, 216, 0.78)';
            drawTextFitted(ctx, kp.label, cx, kpiCy + 38, colW - 24, 14, '800 "Space Grotesk", sans-serif', 10);
            if (idx < 2) {
                const dx = marginX + colW * (idx + 1);
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
                ctx.lineWidth = 1.4;
                ctx.beginPath(); ctx.moveTo(dx, kpiCy - 40); ctx.lineTo(dx, kpiCy + 44); ctx.stroke();
            }
        });

        drawEditorialRule(ctx, marginX, W - marginX, 792, 0.42, 1.4, 0);

        // 5. TIRA INFERIOR: PODIO TOP 3 ABIERTO DE LA LIGA (Y = 816..980)
        ctx.fillStyle = '#d4af37';
        ctx.font = '900 15px "Space Grotesk", sans-serif';
        ctx.textAlign = 'left';
        const podSqLbl = 'LÍDERES DE LA LIGA';
        ctx.fillText(podSqLbl, marginX, 836);
        const podSqW = ctx.measureText(podSqLbl).width;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(marginX + podSqW + 16, 831); ctx.lineTo(W - marginX, 831); ctx.stroke();

        const podioRowY = 910;

        if (top3Entries.length > 0) {
            const podCols = top3Entries.length;
            const podSlotW = (W - marginX * 2) / podCols;
            top3Entries.forEach((tp, idx) => {
                const slotCx = marginX + podSlotW * idx + podSlotW / 2;
                const rankCol = tp.realRank === 1 ? '#ffd700' : (tp.realRank === 2 ? '#e2e8f0' : '#f59e0b');
                const isMe = String(tp.jugador || '').toLowerCase() === String(uName || '').toLowerCase();
                const avR2 = 24;
                const unitW = avR2 * 2 + 12 + 195;
                const cx = Math.round(slotCx - Math.min(podSlotW - 16, unitW) / 2 + avR2);

                drawUserMedallion(cx, podioRowY, avR2, tp.avatar, rankCol, isMe ? 3 : 2, false);

                const tx = cx + avR2 + 12;
                const tw = (marginX + podSlotW * (idx + 1) - 10) - tx;
                ctx.textAlign = 'left';
                ctx.fillStyle = rankCol;
                ctx.font = '900 13px "Space Grotesk", sans-serif';
                ctx.fillText(`${tp.realRank}º PUESTO`, tx, podioRowY - 12);

                ctx.fillStyle = isMe ? '#2ecc71' : '#ffffff';
                drawTextFitted(ctx, '@' + tp.jugador, tx, podioRowY + 12, tw, 20, '900 "Space Grotesk", sans-serif', 12);

                ctx.fillStyle = 'rgba(229, 214, 240, 0.80)';
                drawTextFitted(ctx, `${tp.puntos} pts`, tx, podioRowY + 32, tw, 15, '700 "Space Grotesk", sans-serif', 11);
            });
        }
    } else {
        // STORY (1080x1920)
        const avR = 90;
        const avCy = 342;
        const halo = ctx.createRadialGradient(midX, avCy, 18, midX, avCy, 170);
        halo.addColorStop(0, 'rgba(212, 175, 55, 0.34)');
        halo.addColorStop(0.55, 'rgba(138, 43, 182, 0.24)');
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath(); ctx.arc(midX, avCy, 170, 0, Math.PI * 2); ctx.fill();

        drawUserMedallion(midX, avCy, avR, myAvatar, realRankNum === 1 ? '#ffd700' : '#d4af37', 4, realRankNum === 1);

        ctx.fillStyle = '#d4af37';
        ctx.textAlign = 'center';
        const catSub = ranking.length > 0 ? `LIGA ${liga.toUpperCase()}  ·  ${ranking.length} PARTICIPANTES` : `LIGA ${liga.toUpperCase()}`;
        drawTextFitted(ctx, catSub, midX, 472, W - 140, 19, '900 "Space Grotesk", sans-serif', 13);

        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.88)';
        ctx.shadowBlur = 22;
        ctx.fillStyle = '#ffffff';
        drawTextFitted(ctx, '@' + uName, midX, 536, W - 140, 68, '900 "Space Grotesk", sans-serif', 32);
        ctx.restore();

        if (nReal && nReal !== uName) {
            ctx.fillStyle = 'rgba(229, 214, 240, 0.82)';
            drawTextFitted(ctx, nReal.toUpperCase(), midX, 576, W - 180, 21, '700 "Space Grotesk", sans-serif', 13);
        }

        drawEditorialRule(ctx, marginX, W - marginX, 616, 0.50, 1.5, 0);

        // 3. DISPLAY GEMELO MONUMENTAL VERTICAL (Y = 640..960)
        const leftMid = Math.round((marginX + midX) / 2);
        const rightMid = Math.round((midX + (W - marginX)) / 2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(midX, 666); ctx.lineTo(midX, 940); ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(229, 214, 240, 0.74)';
        ctx.font = '800 18px "Space Grotesk", sans-serif';
        ctx.fillText('POSICIÓN ACTUAL', leftMid, 696);

        ctx.save();
        ctx.shadowColor = 'rgba(212, 175, 55, 0.28)';
        ctx.shadowBlur = 28;
        ctx.fillStyle = '#f3ce5e';
        drawTextFitted(ctx, pos, leftMid, 856, 410, 160, '900 "Space Grotesk", sans-serif', 74);
        ctx.restore();

        const topPctTxt = (realRankNum > 0 && ranking.length > 0)
            ? `TOP ${Math.max(1, Math.round((realRankNum / ranking.length) * 100))}% EN LIGA`
            : 'SIN CLASIFICAR';
        ctx.fillStyle = '#d4af37';
        drawTextFitted(ctx, topPctTxt, leftMid, 912, 390, 17, '800 "Space Grotesk", sans-serif', 12);

        ctx.fillStyle = 'rgba(229, 214, 240, 0.74)';
        ctx.font = '800 18px "Space Grotesk", sans-serif';
        ctx.fillText('PUNTOS TOTALES', rightMid, 696);

        ctx.save();
        ctx.shadowColor = 'rgba(46, 204, 113, 0.28)';
        ctx.shadowBlur = 28;
        ctx.fillStyle = '#2ecc71';
        drawTextFitted(ctx, String(pts), rightMid, 856, 410, 160, '900 "Space Grotesk", sans-serif', 74);
        ctx.restore();

        ctx.fillStyle = 'rgba(46, 204, 113, 0.88)';
        drawTextFitted(ctx, 'PUNTOS ACUMULADOS', rightMid, 912, 390, 17, '800 "Space Grotesk", sans-serif', 12);

        drawEditorialRule(ctx, marginX, W - marginX, 968, 0.45, 1.5, 0);

        // 4. RENDIMIENTO SWISS 3 COLUMNAS + BONUS MVP (Y = 995..1265)
        ctx.fillStyle = '#d4af37';
        ctx.font = '900 17px "Space Grotesk", sans-serif';
        ctx.textAlign = 'left';
        const perfLbl = 'RENDIMIENTO DESTACADO EN LA TEMPORADA';
        ctx.fillText(perfLbl, marginX, 1018);
        const plW = ctx.measureText(perfLbl).width;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(marginX + plW + 18, 1012); ctx.lineTo(W - marginX, 1012); ctx.stroke();

        const kpiData = [
            { label: 'MEDIA / JORNADA', val: mPts + ' pts', col: '#f3ce5e' },
            { label: 'POSICIÓN MEDIA', val: '#' + mPos, col: '#ffffff' },
            { label: 'RÉCORD JORNADA', val: recJ + ' pts', col: '#2ecc71' }
        ];
        const colW = (W - marginX * 2) / 3;
        const kpiCy = 1112;
        kpiData.forEach((kp, idx) => {
            const cx = marginX + colW * idx + colW / 2;
            ctx.fillStyle = kp.col;
            ctx.textAlign = 'center';
            drawTextFitted(ctx, kp.val, cx, kpiCy + 6, colW - 26, 54, '900 "Space Grotesk", sans-serif', 24);
            ctx.fillStyle = 'rgba(205, 190, 216, 0.78)';
            drawTextFitted(ctx, kp.label, cx, kpiCy + 42, colW - 26, 15, '800 "Space Grotesk", sans-serif', 11);
            if (idx < 2) {
                const dx = marginX + colW * (idx + 1);
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
                ctx.lineWidth = 1.5;
                ctx.beginPath(); ctx.moveTo(dx, kpiCy - 46); ctx.lineTo(dx, kpiCy + 48); ctx.stroke();
            }
        });

        const podioStartY = 1220;
        drawEditorialRule(ctx, marginX, W - marginX, podioStartY, 0.45, 1.5, 0);

        // 5. PODIO TOP 3 ABIERTO DE LA LIGA (Y = podioStartY+58..1680)
        const podTitleY = podioStartY + 60;
        drawVectorTrophy(ctx, marginX + 14, podTitleY - 6, 24, '#d4af37');
        ctx.fillStyle = '#d4af37';
        ctx.font = '900 18px "Space Grotesk", sans-serif';
        ctx.textAlign = 'left';
        const podLbl = `PODIO ACTUAL  ·  LIGA ${liga.toUpperCase()}`;
        ctx.fillText(podLbl, marginX + 38, podTitleY);
        const podW = ctx.measureText(podLbl).width;
        if (marginX + 38 + podW + 24 < W - marginX) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
            ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.moveTo(marginX + 38 + podW + 18, podTitleY - 6); ctx.lineTo(W - marginX, podTitleY - 6); ctx.stroke();
        }

        if (top3Entries.length > 0) {
            const rowStartY = podTitleY + 44;
            const rowH = 114;
            top3Entries.forEach((tp, idx) => {
                const ry = rowStartY + idx * rowH;
                const cy = ry + rowH / 2;
                const isMe = String(tp.jugador || '').toLowerCase() === String(uName || '').toLowerCase();
                const rankCol = tp.realRank === 1 ? '#ffd700' : (tp.realRank === 2 ? '#e2e8f0' : '#f59e0b');

                if (isMe) {
                    const hlGrad = ctx.createLinearGradient(marginX, 0, W - marginX, 0);
                    hlGrad.addColorStop(0, 'rgba(46, 204, 113, 0.14)');
                    hlGrad.addColorStop(1, 'rgba(46, 204, 113, 0)');
                    ctx.fillStyle = hlGrad;
                    ctx.fillRect(marginX, ry + 6, W - marginX * 2, rowH - 12);
                    ctx.fillStyle = '#2ecc71';
                    ctx.fillRect(marginX, ry + 6, 4, rowH - 12);
                }

                // Rank number
                ctx.fillStyle = rankCol;
                ctx.font = '900 38px "Space Grotesk", sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText(`${tp.realRank}º`, marginX + 42, cy + 13);

                // Circular user medallion
                drawUserMedallion(marginX + 124, cy, 32, tp.avatar, rankCol, 2.5, tp.realRank === 1);

                // Handle + optional tag
                ctx.fillStyle = isMe ? '#2ecc71' : '#ffffff';
                ctx.textAlign = 'left';
                drawTextFitted(ctx, '@' + tp.jugador, marginX + 180, cy + (isMe ? -2 : 9), 520, 32, '900 "Space Grotesk", sans-serif', 18);
                if (isMe) {
                    ctx.fillStyle = 'rgba(46, 204, 113, 0.90)';
                    ctx.font = '800 14px "Space Grotesk", sans-serif';
                    ctx.fillText('TU POSICIÓN EN EL PODIO', marginX + 180, cy + 22);
                }

                // Points right aligned
                ctx.fillStyle = rankCol;
                ctx.textAlign = 'right';
                drawTextFitted(ctx, `${tp.puntos} PTS`, W - marginX - 10, cy + 11, 210, 34, '900 "Space Grotesk", sans-serif', 18);

                if (idx < top3Entries.length - 1) {
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
                    ctx.lineWidth = 1.2;
                    ctx.beginPath(); ctx.moveTo(marginX, ry + rowH); ctx.lineTo(W - marginX, ry + rowH); ctx.stroke();
                }
            });
        } else {
            ctx.fillStyle = 'rgba(229, 214, 240, 0.72)';
            ctx.textAlign = 'center';
            drawTextFitted(ctx, 'Aún no hay puntuaciones registradas en esta liga', midX, podTitleY + 120, W - 160, 24, '700 "Plus Jakarta Sans", sans-serif', 14);
        }
    }

    drawEditorialFooterCanvas(ctx, W, H, vcvCrest);
}

