// ==================================================================
// GENERADOR DE TARJETAS CANVAS: PARTIDO Y CLASIFICACIÓN DE LIGA
// ==================================================================
// =========================================================================
// PARTIDOS Y PRONÓSTICOS — EDITORIAL MODERNO (1080x1080 & 1080x1920)
// =========================================================================
async function dibujarTarjetaPartidoCanvas(ctx, W, H, uName, nReal, data) {
    const idPart = window.currentShareMatchId;
    const match = findShareMatchById(data, idPart);
    if (!match) return;

    const isStory = H > W;
    const midX = W / 2;
    const marginX = isStory ? 68 : 56;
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
    const venueLabel = cleanPab ? cleanPab.toUpperCase() : `JORNADA ${jNum} · ${cat}`;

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

    // 1. ATMÓSFERA EDITORIAL FULL-BLEED + CABECERA
    const hasPred = Boolean(pUser && pUser.sets);
    pintarAtmosferaEditorialCanvas(ctx, W, H, { secondaryAccentRgb: (yaJugado && hasPred) ? '46, 204, 113' : null });

    const hdrRight1 = hasValidUser ? '@' + uName : `${cat}  ·  JORNADA ${jNum}`;
    const hdrRight2 = hasValidUser ? `${cat}  ·  JORNADA ${jNum}` : '';
    drawEditorialHeaderCanvas(ctx, W, H, vcvCrest, hdrRight1, hdrRight2);

    // 2. CINTA EDITORIAL DE ESTADO + FECHA (Sin cajas pesadas)
    const metaY = isStory ? 226 : 122;
    let statusLabel = 'ABIERTA';
    let statusColor = '#2ecc71';
    if (yaJugado) {
        statusLabel = 'FINALIZADO';
        statusColor = '#2ecc71';
    } else if (isCerrado) {
        statusLabel = isPastDeadline ? 'EN JUEGO / CERRADA' : 'CERRADA';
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

    const metaTokens = [];
    let isDerbyMatch = Boolean(match.es_derby);
    if (!isDerbyMatch && Array.isArray(data.mis_equipos_siguiendo)) {
        const hasLoc = data.mis_equipos_siguiendo.includes(match.equipo_local);
        const hasRiv = data.mis_equipos_siguiendo.includes(match.rival);
        if (hasLoc && hasRiv) isDerbyMatch = true;
    }
    if (isDerbyMatch) metaTokens.push({ text: 'DERBY ×2', color: '#ff6b81', icon: 'flame' });
    metaTokens.push({ text: statusLabel, color: statusColor, icon: (isCerrado && !yaJugado) ? 'lock' : 'dot' });
    metaTokens.push({ text: matchDateStr, color: 'rgba(229, 214, 240, 0.78)', icon: null });

    ctx.font = `900 ${isStory ? 17 : 15}px "Space Grotesk", sans-serif`;
    let metaTotalW = 0;
    metaTokens.forEach((tk, idx) => {
        if (tk.icon) tk.iconW = 20;
        else tk.iconW = 0;
        tk.txtW = ctx.measureText(tk.text).width;
        metaTotalW += tk.iconW + tk.txtW + (idx < metaTokens.length - 1 ? 34 : 0);
    });
    let mxCur = midX - metaTotalW / 2;
    metaTokens.forEach((tk, idx) => {
        if (tk.icon === 'flame') {
            drawVectorFlame(ctx, mxCur + 8, metaY - 5, 16, tk.color);
        } else if (tk.icon === 'lock') {
            drawVectorLock(ctx, mxCur + 8, metaY - 5, 13, tk.color);
        } else if (tk.icon === 'dot') {
            ctx.fillStyle = tk.color;
            ctx.beginPath(); ctx.arc(mxCur + 7, metaY - 5, 5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = tk.color;
        ctx.textAlign = 'left';
        ctx.fillText(tk.text, mxCur + tk.iconW, metaY);
        mxCur += tk.iconW + tk.txtW;
        if (idx < metaTokens.length - 1) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
            ctx.fillText('·', mxCur + 13, metaY);
            mxCur += 34;
        }
    });
    drawEditorialRule(ctx, marginX, W - marginX, metaY + (isStory ? 26 : 20), 0.35, 1.2, 0);

    // 3. ESCENARIO DE ENFRENTAMIENTO (Escudos fantasma + Focos + Escudos Hero + Marcador)
    const crestCenterY = isStory ? 445 : 246;
    const crestSize = isStory ? 196 : 146;
    const locX = isStory ? 218 : 204;
    const visX = W - locX;

    // Escudos gigantes fantasma de fondo
    const bgCrestSize = isStory ? 350 : 260;
    const bgCrestY = crestCenterY - bgCrestSize / 2;
    if (imgLoc) {
        ctx.save(); ctx.globalAlpha = 0.08;
        drawImageContain(ctx, imgLoc, isStory ? -20 : 12, bgCrestY, bgCrestSize, bgCrestSize);
        ctx.restore();
    }
    if (imgVis) {
        ctx.save(); ctx.globalAlpha = 0.08;
        drawImageContain(ctx, imgVis, W - (isStory ? -20 : 12) - bgCrestSize, bgCrestY, bgCrestSize, bgCrestSize);
        ctx.restore();
    }

    // Halos oscuros violetas tras cada escudo para máximo contraste (resalta logos blancos como Galdakao)
    const drawTeamHaloAndCrest = (cx, cy, img, labelFallback) => {
        const g = ctx.createRadialGradient(cx, cy, 12, cx, cy, isStory ? 148 : 112);
        g.addColorStop(0, 'rgba(138, 43, 182, 0.36)');
        g.addColorStop(0.55, 'rgba(93, 23, 137, 0.14)');
        g.addColorStop(1, 'rgba(9, 2, 14, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cx, cy, isStory ? 148 : 112, 0, Math.PI * 2); ctx.fill();

        if (img) {
            ctx.save();
            ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
            ctx.shadowBlur = 18;
            drawImageContain(ctx, img, cx - crestSize / 2, cy - crestSize / 2, crestSize, crestSize);
            ctx.restore();
        } else {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
            ctx.strokeStyle = 'rgba(212, 175, 55, 0.38)';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(cx, cy, crestSize * 0.44, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.font = `900 ${isStory ? 44 : 34}px "Space Grotesk", sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillText(String(labelFallback || 'VCV').substring(0, 3).toUpperCase(), cx, cy + 12);
        }
    };
    drawTeamHaloAndCrest(locX, crestCenterY, imgLoc, locName);
    drawTeamHaloAndCrest(visX, crestCenterY, imgVis, visName);

    // Marcador central / VS monumental sin caja
    ctx.save();
    ctx.shadowColor = 'rgba(9, 2, 14, 0.96)';
    ctx.shadowBlur = 24;
    const drawPinVenueCentered = (pinY) => {
        const pinSize = isStory ? 16 : 14;
        const pinGap = 8;
        const venueMaxW = isStory ? 350 : 292;
        let vFontPx = isStory ? 16 : 13.5;
        ctx.font = `800 ${vFontPx}px "Space Grotesk", sans-serif`;
        while (ctx.measureText(venueLabel).width > (venueMaxW - pinSize - pinGap) && vFontPx > 10.5) {
            vFontPx -= 0.5;
            ctx.font = `800 ${vFontPx}px "Space Grotesk", sans-serif`;
        }
        let finalVenueTxt = venueLabel;
        if (ctx.measureText(finalVenueTxt).width > (venueMaxW - pinSize - pinGap)) {
            while (finalVenueTxt.length > 3 && ctx.measureText(finalVenueTxt + '…').width > (venueMaxW - pinSize - pinGap)) {
                finalVenueTxt = finalVenueTxt.slice(0, -1);
            }
            finalVenueTxt += '…';
        }
        const vTxtW = ctx.measureText(finalVenueTxt).width;
        const vTotW = pinSize + pinGap + vTxtW;
        const vStart = midX - vTotW / 2;
        drawVectorPin(ctx, vStart + pinSize / 2, pinY - Math.round(vFontPx * 0.34), pinSize, '#f3ce5e');
        ctx.fillStyle = 'rgba(229, 214, 240, 0.88)';
        ctx.textAlign = 'left';
        ctx.fillText(finalVenueTxt, vStart + pinSize + pinGap, pinY);
    };

    if (yaJugado && hasOficialSets) {
        ctx.fillStyle = 'rgba(243, 206, 94, 0.78)';
        ctx.font = `900 ${isStory ? 15 : 13}px "Space Grotesk", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('MARCADOR OFICIAL', midX, crestCenterY - (isStory ? 66 : 48));

        const cleanScore = String(match.oficial_sets).replace(/\s*-\s*/, ' – ');
        ctx.fillStyle = '#ffffff';
        drawTextFitted(ctx, cleanScore, midX, crestCenterY + (isStory ? 38 : 26), isStory ? 340 : 280, isStory ? 116 : 88, '900 "Space Grotesk", sans-serif', 54);

        if (match.oficial_parciales && String(match.oficial_parciales).trim() !== '') {
            ctx.fillStyle = '#f3ce5e';
            const cleanParcs = String(match.oficial_parciales).split(/\s*,\s*/).join('   ·   ');
            drawTextFitted(ctx, cleanParcs, midX, crestCenterY + (isStory ? 78 : 58), isStory ? 430 : 390, isStory ? 18 : 15, '700 "Space Grotesk", sans-serif', 11);
        } else if (cleanPab) {
            drawPinVenueCentered(crestCenterY + (isStory ? 76 : 56));
        }
    } else {
        ctx.fillStyle = 'rgba(243, 206, 94, 0.72)';
        ctx.font = `900 ${isStory ? 16 : 13}px "Space Grotesk", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(isCerrado ? 'EN JUEGO / CERRADO' : 'ENFRENTAMIENTO', midX, crestCenterY - (isStory ? 46 : 38));

        ctx.fillStyle = '#d4af37';
        ctx.font = `900 ${isStory ? 104 : 78}px "Space Grotesk", sans-serif`;
        ctx.fillText('VS', midX, crestCenterY + (isStory ? 32 : 24));

        drawPinVenueCentered(crestCenterY + (isStory ? 72 : 55));
    }
    ctx.restore();

    // Nombres de equipo debajo de sus escudos + tags LOCAL / VISITANTE
    const teamNameY = isStory ? 592 : 344;
    const teamMaxW = isStory ? 360 : 310;
    ctx.fillStyle = '#ffffff';
    drawTextWrappedCentered(ctx, String(locName || 'VCV').toUpperCase(), locX, teamNameY, teamMaxW, isStory ? 32 : 27, isStory ? 26 : 23, '900 "Space Grotesk", sans-serif', 14, 2);
    drawTextWrappedCentered(ctx, String(visName || 'RIVAL').toUpperCase(), visX, teamNameY, teamMaxW, isStory ? 32 : 27, isStory ? 26 : 23, '900 "Space Grotesk", sans-serif', 14, 2);

    const roleTagY = isStory ? 664 : 412;
    ctx.font = `900 ${isStory ? 15 : 13}px "Space Grotesk", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#2ecc71';
    ctx.fillText('LOCAL', locX, roleTagY);
    ctx.fillStyle = 'rgba(183, 164, 190, 0.85)';
    ctx.fillText('VISITANTE', visX, roleTagY);

    const sepMatchY = isStory ? 726 : 440;
    drawEditorialRule(ctx, marginX, W - marginX, sepMatchY, 0.50, 1.5, 0);

    // 4. SECCIÓN DE PRONÓSTICO DEL USUARIO (Split Swiss o Display Abierto)
    const predHeaderY = isStory ? 776 : 478;
    const predHeaderTxt = (hasPred || yaJugado || isCerrado) ? 'MI PRONÓSTICO EN VCV PLAY' : 'PRONÓSTICO ABIERTO EN VCV PLAY';
    ctx.font = `900 ${isStory ? 19 : 16}px "Space Grotesk", sans-serif`;
    const phW = ctx.measureText(predHeaderTxt).width;
    const targetR = isStory ? 9 : 8;
    const phTotalW = targetR * 2 + 12 + phW;
    const phStart = midX - phTotalW / 2;
    drawVectorTarget(ctx, phStart + targetR, predHeaderY - 5, targetR, '#d4af37');
    ctx.fillStyle = '#d4af37';
    ctx.textAlign = 'left';
    ctx.fillText(predHeaderTxt, phStart + targetR * 2 + 12, predHeaderY);

    if (isStory) {
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.35)';
        ctx.lineWidth = 1.4;
        if (phStart - 22 > marginX) {
            ctx.beginPath();
            ctx.moveTo(marginX, predHeaderY - 5); ctx.lineTo(phStart - 22, predHeaderY - 5);
            ctx.moveTo(midX + phTotalW / 2 + 22, predHeaderY - 5); ctx.lineTo(W - marginX, predHeaderY - 5);
            ctx.stroke();
        }
    }

    // Cálculo completo de puntuación si ya se ha jugado y hay pronóstico
    const numRule = (raw, fb) => (raw !== undefined && raw !== null && raw !== '' && Number.isFinite(Number(raw))) ? Number(raw) : fb;
    let ptsGanador = numRule(data.reglas && data.reglas.ganador, 3);
    let ptsSets = numRule(data.reglas && data.reglas.sets, 5);
    let ptsDiffExacta = numRule(data.reglas && data.reglas.diff_exacta, 2);
    let maxDistancia = numRule(data.reglas && data.reglas.max_dist, 10);
    let pctMvp = numRule(data.reglas && data.reglas.pct_mvp, 10);

    let ptsConseguidos = 0;
    let earnedGanador = 0;
    let earnedSets = 0;
    let earnedDiff = 0;
    let isMvpHit = false;
    let bonusMvpVal = 0;

    if (pUser && pUser.sets && yaJugado) {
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
        if (match.mvp_oficial && ptsConseguidos > 0 && pctMvp > 0 && uVote) {
            if (typeof window.isSameMvpPlayer === 'function') {
                isMvpHit = window.isSameMvpPlayer(match.mvp_oficial, uVote);
            } else {
                let dorOf = (String(match.mvp_oficial).match(/#(\d+)/) || [])[1];
                let dorVo = (String(uVote).match(/#(\d+)/) || [])[1];
                isMvpHit = (dorOf && dorVo) ? (parseInt(dorOf, 10) === parseInt(dorVo, 10)) : (String(match.mvp_oficial).trim().toLowerCase() === String(uVote).trim().toLowerCase());
            }
            if (isMvpHit) {
                bonusMvpVal = Math.ceil(ptsConseguidos * (pctMvp / 100));
                ptsConseguidos += bonusMvpVal;
            }
        }
    } else if (match.mvp_oficial && uVote) {
        if (typeof window.isSameMvpPlayer === 'function') {
            isMvpHit = window.isSameMvpPlayer(match.mvp_oficial, uVote);
        } else {
            let dorOf = (String(match.mvp_oficial).match(/#(\d+)/) || [])[1];
            let dorVo = (String(uVote).match(/#(\d+)/) || [])[1];
            isMvpHit = (dorOf && dorVo) ? (parseInt(dorOf, 10) === parseInt(dorVo, 10)) : (String(match.mvp_oficial).trim().toLowerCase() === String(uVote).trim().toLowerCase());
        }
    }

    const ptsFinal = isDerbyMatch ? (ptsConseguidos * 2) : ptsConseguidos;
    const hasDerbyBonus = Boolean(isDerbyMatch && ptsConseguidos > 0);
    const predEndSepY = isStory ? 1316 : 746;

    const maxPtsInPlay = (ptsGanador + ptsSets + ptsDiffExacta) * (isDerbyMatch ? 2 : 1);
    const rawStepDiff = maxDistancia > 0 ? (ptsDiffExacta / maxDistancia) : 0;
    const stepDiffStr = Number.isInteger(rawStepDiff)
        ? String(rawStepDiff)
        : (rawStepDiff >= 1 ? rawStepDiff.toFixed(1).replace(/\.0$/, '') : rawStepDiff.toFixed(2).replace(/\.?0+$/, ''));

    if (hasPred) {
        const cleanPredSets = String(pUser.sets).replace(/\s*-\s*/, ' – ');
        const signoTxt = pUser.signo || '';
        const diffTxt = pUser.puntos !== undefined
            ? `Diferencia estimada: ${pUser.puntos} pts${signoTxt ? ' · ' + signoTxt : ''}`
            : signoTxt;

        if (!isStory) {
            // SQUARE (1080x1080): Split Swiss izquierdo (Pronóstico) | derecho (Veredicto)
            const leftMid = Math.round((marginX + midX) / 2);
            const rightMid = Math.round((midX + (W - marginX)) / 2);

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
            ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.moveTo(midX, 514); ctx.lineTo(midX, 718); ctx.stroke();

            ctx.fillStyle = 'rgba(229, 214, 240, 0.72)';
            ctx.font = '800 14px "Space Grotesk", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('RESULTADO PRONOSTICADO', leftMid, 536);

            ctx.save();
            ctx.shadowColor = 'rgba(212, 175, 55, 0.25)';
            ctx.shadowBlur = 22;
            ctx.fillStyle = '#ffffff';
            drawTextFitted(ctx, cleanPredSets, leftMid, 636, 400, 96, '900 "Space Grotesk", sans-serif', 54);
            ctx.restore();

            ctx.fillStyle = '#f3ce5e';
            drawTextFitted(ctx, diffTxt, leftMid, 686, 430, 18, '700 "Space Grotesk", sans-serif', 12);

            if (yaJugado) {
                ctx.fillStyle = 'rgba(229, 214, 240, 0.72)';
                ctx.font = '800 14px "Space Grotesk", sans-serif';
                ctx.fillText('PUNTOS EN ESTE PARTIDO', rightMid, 536);

                const ptsCol = ptsFinal > 0 ? '#2ecc71' : '#b7a4be';
                ctx.save();
                ctx.shadowColor = ptsFinal > 0 ? 'rgba(46, 204, 113, 0.25)' : 'rgba(0,0,0,0.4)';
                ctx.shadowBlur = 22;
                ctx.fillStyle = ptsCol;
                drawTextFitted(ctx, (ptsFinal > 0 ? '+' : '') + ptsFinal + ' PTS', rightMid, 634, 420, 84, '900 "Space Grotesk", sans-serif', 44);
                ctx.restore();

                const brkParts = [
                    `Ganador ${earnedGanador > 0 ? '+' + earnedGanador : '0'}`,
                    `Sets ${earnedSets > 0 ? '+' + earnedSets : '0'}`,
                    `Dif ${earnedDiff > 0 ? '+' + earnedDiff : '0'}`
                ];
                if (bonusMvpVal > 0) brkParts.push(`MVP +${bonusMvpVal}`);
                if (hasDerbyBonus) brkParts.push(`Derby ×2 (${ptsConseguidos}×2)`);
                const brkTxt = brkParts.join('  ·  ');
                ctx.fillStyle = 'rgba(229, 214, 240, 0.86)';
                drawTextFitted(ctx, brkTxt, rightMid, 686, 444, 15, '700 "Space Grotesk", sans-serif', 10);
            } else {
                drawVectorCheck(ctx, rightMid, 578, 20, '#2ecc71');
                ctx.fillStyle = '#2ecc71';
                drawTextFitted(ctx, 'PRONÓSTICO REGISTRADO', rightMid, 634, 420, 28, '900 "Space Grotesk", sans-serif', 18);
                ctx.fillStyle = 'rgba(229, 214, 240, 0.78)';
                const regSqSub = isCerrado
                    ? '¡Suerte en el partido! Puntos al finalizar'
                    : (isDerbyMatch ? `¡Derby ×2! Hasta +${maxPtsInPlay} pts en juego` : `¡Listo para sumar hasta +${maxPtsInPlay} pts!`);
                drawTextFitted(ctx, regSqSub, rightMid, 672, 420, 16, '600 "Plus Jakarta Sans", sans-serif', 12);
            }
        } else {
            // STORY (1080x1920): Display vertical monumental + Veredicto Swiss 3/4-col
            ctx.fillStyle = 'rgba(229, 214, 240, 0.72)';
            ctx.font = '800 17px "Space Grotesk", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('RESULTADO PRONOSTICADO', midX, 838);

            ctx.save();
            ctx.shadowColor = 'rgba(212, 175, 55, 0.26)';
            ctx.shadowBlur = 28;
            ctx.fillStyle = '#ffffff';
            drawTextFitted(ctx, cleanPredSets, midX, 958, 520, 128, '900 "Space Grotesk", sans-serif', 72);
            ctx.restore();

            ctx.fillStyle = '#f3ce5e';
            drawTextFitted(ctx, diffTxt, midX, 1012, W - 180, 22, '700 "Space Grotesk", sans-serif', 14);

            drawEditorialRule(ctx, 120, W - 120, 1054, 0.25, 1.2, 0.05);

            if (yaJugado) {
                ctx.fillStyle = 'rgba(229, 214, 240, 0.72)';
                ctx.font = '800 16px "Space Grotesk", sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText('PUNTUACIÓN CONSEGUIDA', midX, 1094);

                ctx.save();
                ctx.shadowColor = ptsFinal > 0 ? 'rgba(46, 204, 113, 0.28)' : 'rgba(0,0,0,0.4)';
                ctx.shadowBlur = 24;
                ctx.fillStyle = ptsFinal > 0 ? '#2ecc71' : '#b7a4be';
                drawTextFitted(ctx, (ptsFinal > 0 ? '+' : '') + ptsFinal + ' PTS', midX, hasDerbyBonus ? 1164 : 1178, 600, 84, '900 "Space Grotesk", sans-serif', 46);
                ctx.restore();

                if (hasDerbyBonus) {
                    ctx.fillStyle = '#f3ce5e';
                    drawTextFitted(ctx, `BASE +${ptsConseguidos} PTS  ·  BONUS DERBY ×2`, midX, 1198, W - 180, 15, '800 "Space Grotesk", sans-serif', 11);
                }

                // 3 o 4-column Swiss breakdown
                const brkCols = [
                    { lbl: 'GANADOR', val: earnedGanador > 0 ? `+${earnedGanador} pts` : '0 pts', col: earnedGanador > 0 ? '#2ecc71' : 'rgba(255,255,255,0.42)' },
                    { lbl: 'SETS EXACTOS', val: earnedSets > 0 ? `+${earnedSets} pts` : '0 pts', col: earnedSets > 0 ? '#2ecc71' : 'rgba(255,255,255,0.42)' },
                    { lbl: 'DIF. PUNTOS', val: earnedDiff > 0 ? `+${earnedDiff} pts` : '0 pts', col: earnedDiff > 0 ? '#2ecc71' : 'rgba(255,255,255,0.42)' }
                ];
                if (bonusMvpVal > 0) {
                    brkCols.push({ lbl: 'BONUS MVP', val: `+${bonusMvpVal} pts`, col: '#f3ce5e' });
                }
                const slotW = (W - marginX * 2) / brkCols.length;
                brkCols.forEach((bc, idx) => {
                    const bx = marginX + slotW * idx + slotW / 2;
                    ctx.fillStyle = 'rgba(205, 190, 216, 0.72)';
                    ctx.textAlign = 'center';
                    drawTextFitted(ctx, bc.lbl, bx, 1238, slotW - 20, 14, '800 "Space Grotesk", sans-serif', 11);
                    ctx.fillStyle = bc.col;
                    drawTextFitted(ctx, bc.val, bx, 1274, slotW - 20, 26, '900 "Space Grotesk", sans-serif', 16);
                    if (idx < brkCols.length - 1) {
                        const dx = marginX + slotW * (idx + 1);
                        ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
                        ctx.lineWidth = 1.2;
                        ctx.beginPath(); ctx.moveTo(dx, 1222); ctx.lineTo(dx, 1286); ctx.stroke();
                    }
                });
            } else {
                drawVectorCheck(ctx, midX, 1136, 22, '#2ecc71');
                ctx.fillStyle = '#2ecc71';
                ctx.textAlign = 'center';
                drawTextFitted(ctx, 'PRONÓSTICO REGISTRADO', midX, 1202, W - 160, 30, '900 "Space Grotesk", sans-serif', 18);
                ctx.fillStyle = 'rgba(229, 214, 240, 0.80)';
                const regStSub = isCerrado
                    ? 'Acumularás tus puntos automáticamente al terminar el partido'
                    : (isDerbyMatch ? `Derby ×2 · Hasta +${maxPtsInPlay} pts en juego al terminar el partido` : `Acumularás tus puntos automáticamente al terminar (hasta +${maxPtsInPlay} pts)`);
                drawTextFitted(ctx, regStSub, midX, 1246, W - 160, 19, '600 "Plus Jakarta Sans", sans-serif', 13);
            }
        }
    } else {
        // Sin predicción registrada: Invitación Matchday (si está abierto) o estado cerrado/disputado
        const isOpenForPreds = !yaJugado && !isCerrado;
        const emptyCy = isStory ? 1032 : 608;
        ctx.save();
        ctx.font = `900 ${isStory ? 186 : 128}px "Space Grotesk", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.032)';
        const wmTxt = isOpenForPreds ? `J.${jNum}` : (yaJugado ? 'FIN' : 'OFF');
        ctx.fillText(wmTxt, midX, emptyCy + (isStory ? 58 : 42));
        ctx.restore();

        const msgTitle = yaJugado
            ? 'PARTIDO DISPUTADO SIN PRONÓSTICO'
            : (isCerrado ? 'PLAZO DE PRONÓSTICOS CERRADO' : (isDerbyMatch ? '¡DERBY ×2! ¿QUIÉN CREES QUE GANARÁ?' : '¿CUÁL ES TU PRONÓSTICO PARA EL PARTIDO?'));
        const msgSub = yaJugado
            ? '¡Entra en VCV Play y consulta las clasificaciones actualizadas!'
            : (isCerrado
                ? '¡Sigue el encuentro en directo y consulta el desenlace en VCV Play!'
                : (cleanPab ? `Juega gratis en VCV Play antes del inicio en ${cleanPab}` : '¡Entra en VCV Play y haz tu pronóstico antes del inicio!'));

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        drawTextFitted(ctx, msgTitle, midX, emptyCy - (isStory ? 38 : 22), W - marginX * 2 - 40, isStory ? 31 : 25, '900 "Space Grotesk", sans-serif', 16);

        ctx.fillStyle = '#f3ce5e';
        drawTextFitted(ctx, msgSub, midX, emptyCy + (isStory ? 12 : 18), W - marginX * 2 - 40, isStory ? 21 : 18, '700 "Plus Jakarta Sans", sans-serif', 13);

        if (isOpenForPreds) {
            ctx.fillStyle = '#2ecc71';
            const inPlayTxt = isDerbyMatch ? `HASTA +${maxPtsInPlay} PTS EN JUEGO  (DERBY ×2)` : `HASTA +${maxPtsInPlay} PTS EN JUEGO`;
            drawTextFitted(ctx, inPlayTxt, midX, emptyCy + (isStory ? 68 : 58), W - marginX * 2 - 40, isStory ? 21 : 17, '900 "Space Grotesk", sans-serif', 13);

            ctx.fillStyle = 'rgba(205, 190, 216, 0.72)';
            const rulesHint = canHaveMvp
                ? 'Acierta ganador, resultado en sets, diferencia y vota al MVP VALCYL'
                : 'Acierta ganador, resultado en sets y diferencia de puntos en la cartelera';
            drawTextFitted(ctx, rulesHint, midX, emptyCy + (isStory ? 108 : 90), W - marginX * 2 - 40, isStory ? 16 : 14, '700 "Plus Jakarta Sans", sans-serif', 11);
        } else {
            ctx.fillStyle = 'rgba(205, 190, 216, 0.68)';
            const rulesHint = `GANADOR +${ptsGanador} PTS   ·   SETS EXACTOS +${ptsSets} PTS   ·   DIF. EXACTA +${ptsDiffExacta} PTS`;
            drawTextFitted(ctx, rulesHint, midX, emptyCy + (isStory ? 76 : 64), W - marginX * 2 - 40, isStory ? 16 : 14, '800 "Space Grotesk", sans-serif', 11);
        }
    }

    drawEditorialRule(ctx, marginX, W - marginX, predEndSepY, 0.44, 1.5, 0);

    // 5. SECCIÓN INFERIOR: SPOTLIGHT MVP VALCYL Ó LIGA + RENDIMIENTO CON ESE EQUIPO + REGLAS DE PUNTUACIÓN
    const showDynamicContext = (!mvpFocusInfo && candListInfo.length === 0);
    const showRulesStrip = (showDynamicContext && !yaJugado);
    const leagueCtx = (showDynamicContext && hasValidUser) ? resolveMatchLeagueContext(data, match, uName) : null;
    const teamPerf = showDynamicContext ? getUserTeamPerformanceStats(data, match, uName) : null;
    const hasTeamPerf = Boolean(teamPerf && teamPerf.matchesPlayed > 0);
    const leagueStats = (showDynamicContext && !hasTeamPerf && leagueCtx && typeof window.calculateUserStatsHelper === 'function')
        ? window.calculateUserStatsHelper(uName, leagueCtx.liga)
        : null;
    const hasLeagueMedia = Boolean(leagueStats && parseFloat(leagueStats.mediaPuntos) > 0);

    let botLabel = 'CLAVES DEL PARTIDO';
    if (hasMvpFeature) {
        botLabel = 'SEGUIMIENTO MVP VALCYL';
    } else if (!yaJugado && canHaveMvp) {
        botLabel = leagueCtx ? 'TU LIGA, MVP Y PUNTUACIÓN' : 'MVP Y SISTEMA DE PUNTUACIÓN';
    } else if (!yaJugado) {
        botLabel = leagueCtx
            ? (hasTeamPerf ? 'TU LIGA, EQUIPO Y PUNTUACIÓN' : 'TU LIGA Y PUNTUACIÓN')
            : 'EQUIPO Y SISTEMA DE PUNTUACIÓN';
    } else if (yaJugado) {
        botLabel = leagueCtx ? 'TU LIGA Y DETALLES DEL PARTIDO' : 'DETALLES DEL PARTIDO';
    }

    const botEyeY = showRulesStrip ? (isStory ? 1358 : 776) : (isStory ? 1368 : 782);
    ctx.fillStyle = '#d4af37';
    ctx.font = `900 ${isStory ? 16 : 15}px "Space Grotesk", sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(botLabel, marginX, botEyeY);
    const botLblW = ctx.measureText(botLabel).width;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(marginX + botLblW + 16, botEyeY - 5); ctx.lineTo(W - marginX, botEyeY - 5); ctx.stroke();

    if (mvpFocusInfo) {
        const avCy = isStory ? 1512 : 886;
        const avR = isStory ? 76 : 56;
        const avCx = marginX + avR + (isStory ? 18 : 10);

        ctx.save();
        const avGrad = ctx.createRadialGradient(avCx, avCy, 4, avCx, avCy, avR);
        avGrad.addColorStop(0, match.mvp_oficial ? 'rgba(212, 175, 55, 0.36)' : 'rgba(168, 85, 247, 0.38)');
        avGrad.addColorStop(1, 'rgba(15, 5, 22, 0.94)');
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
        ctx.beginPath(); ctx.arc(bx, by, isStory ? 18 : 15, 0, Math.PI * 2); ctx.fill();
        if (match.mvp_oficial) drawVectorCrown(ctx, bx, by + 1, isStory ? 18 : 15, isStory ? 12 : 10, '#16071f');
        else drawVectorStar(ctx, bx, by, isStory ? 9 : 8, '#16071f');
        ctx.restore();

        const txX = avCx + avR + (isStory ? 34 : 26);
        const txMaxW = (W - marginX) - txX;
        let topEyebrow = match.mvp_oficial ? 'GANADOR MVP VALCYL' : 'MI CANDIDATO A MVP VALCYL';
        let playerLine = `${mvpFocusInfo.dorsal ? '#' + mvpFocusInfo.dorsal + ' ' : ''}${String(mvpFocusInfo.apodo || '').toUpperCase()}`;
        let verdictLine = '';
        let verdictColor = '#f3ce5e';

        if (match.mvp_oficial) {
            if (isMvpHit) {
                verdictLine = bonusMvpVal > 0
                    ? `¡Acertaste tu voto! (+${bonusMvpVal} pts bonus aplicados)`
                    : `¡Acertaste tu voto! (+${pctMvp}% bonus sobre tus puntos)`;
                verdictColor = '#2ecc71';
            } else if (uVote) {
                const vInf = window.parseCandInfo(uVote);
                verdictLine = `Tu voto fue para ${vInf.dorsal ? '#' + vInf.dorsal + ' ' : ''}${vInf.apodo}`;
                verdictColor = '#d8b4fe';
            } else {
                verdictLine = `${mvpFocusInfo.posicion ? mvpFocusInfo.posicion + ' · ' : ''}Elegido por el club y la afición`;
            }
        } else {
            verdictLine = `Voto registrado · Si gana sumas un +${pctMvp}% extra`;
            verdictColor = '#2ecc71';
        }

        ctx.textAlign = 'left';
        ctx.fillStyle = match.mvp_oficial ? '#ffd700' : '#d8b4fe';
        drawTextFitted(ctx, topEyebrow, txX, avCy - (isStory ? 36 : 28), txMaxW, isStory ? 17 : 15, '900 "Space Grotesk", sans-serif', 12);

        ctx.fillStyle = '#ffffff';
        drawTextFitted(ctx, playerLine, txX, avCy + (isStory ? 12 : 10), txMaxW, isStory ? 46 : 38, '900 "Space Grotesk", sans-serif', 22);

        ctx.fillStyle = verdictColor;
        drawTextFitted(ctx, verdictLine, txX, avCy + (isStory ? 48 : 38), txMaxW, isStory ? 21 : 18, '700 "Plus Jakarta Sans", sans-serif', 13);
    } else if (candListInfo.length > 0) {
        // Sin oficial ni voto del usuario: mostrar los medallones de los candidatos
        const nC = candListInfo.length;
        const slotW = (W - marginX * 2) / nC;
        const avCy = isStory ? 1512 : 886;
        const avR = isStory ? 44 : 38;
        for (let i = 0; i < candListInfo.length; i++) {
            const cIt = candListInfo[i];
            const cInf = cIt.info;
            const cIm = candImgs[i];
            const nameTxt = (cInf.dorsal ? '#' + cInf.dorsal + ' ' : '') + cInf.apodo;
            const posTxt = cInf.posicion || cInf.nombre || '';
            const maxTxtW = slotW - (avR * 2 + 24);
            ctx.font = `900 ${isStory ? 22 : 20}px "Space Grotesk", sans-serif`;
            const mw = Math.min(maxTxtW, Math.max(ctx.measureText(nameTxt).width, 76));
            const cx = Math.round(marginX + slotW * i + slotW / 2 - (avR * 2 + 12 + mw) / 2 + avR);

            ctx.save();
            const gAv = ctx.createRadialGradient(cx, avCy, 3, cx, avCy, avR);
            gAv.addColorStop(0, 'rgba(93, 23, 137, 0.35)');
            gAv.addColorStop(1, 'rgba(15, 5, 22, 0.92)');
            ctx.fillStyle = gAv;
            ctx.beginPath(); ctx.arc(cx, avCy, avR, 0, Math.PI * 2); ctx.fill();
            ctx.save();
            ctx.beginPath(); ctx.arc(cx, avCy, avR - 2, 0, Math.PI * 2); ctx.clip();
            if (valcylLogoImg) {
                ctx.save(); ctx.globalAlpha = 0.20;
                drawImageContain(ctx, valcylLogoImg, cx - avR * 0.85, avCy - avR * 0.85, avR * 1.7, avR * 1.7);
                ctx.restore();
            }
            if (cIm) drawImageContainBottom(ctx, cIm, cx - (avR - 1), avCy - (avR - 1), (avR - 1) * 2, (avR - 1) * 2);
            else {
                ctx.fillStyle = '#fff';
                ctx.font = `900 ${Math.round(avR * 0.7)}px "Space Grotesk", sans-serif`;
                ctx.textAlign = 'center';
                ctx.fillText(cInf.initials, cx, avCy + 9);
            }
            ctx.restore();
            ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(cx, avCy, avR, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();

            const tx = cx + avR + 12;
            const tw = (marginX + slotW * (i + 1) - 8) - tx;
            ctx.textAlign = 'left';
            ctx.fillStyle = '#d4af37';
            drawTextFitted(ctx, 'NOMINADO MVP', tx, avCy - 16, tw, 12, '900 "Space Grotesk", sans-serif', 10);
            ctx.fillStyle = '#ffffff';
            drawTextFitted(ctx, nameTxt, tx, avCy + 8, tw, isStory ? 22 : 20, '900 "Space Grotesk", sans-serif', 13);
            if (posTxt) {
                ctx.fillStyle = 'rgba(205, 190, 216, 0.72)';
                drawTextFitted(ctx, posTxt, tx, avCy + 28, tw, 13, '600 "Plus Jakarta Sans", sans-serif', 10);
            }
        }
    } else {
        // Sin MVP proclamado ni candidatos todavía: Split Swiss 2 columnas (Tu Liga | Equipo / MVP) + tira inferior de reglas en próximos partidos
        const rowCy = showRulesStrip ? (isStory ? 1460 : 852) : (isStory ? 1524 : 896);
        const divY1 = showRulesStrip ? (isStory ? 1392 : 798) : (isStory ? 1442 : 828);
        const divY2 = showRulesStrip ? (isStory ? 1528 : 906) : (isStory ? 1608 : 962);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(midX, divY1); ctx.lineTo(midX, divY2); ctx.stroke();

        // COLUMNA IZQUIERDA: Posición del usuario en la liga de este partido (o máximo en juego / reparto si invitado)
        const leftMaxX = midX - 24;
        if (leagueCtx) {
            const avR = showRulesStrip ? (isStory ? 42 : 34) : (isStory ? 44 : 36);
            const avCx = marginX + avR + 4;
            const avCy = rowCy;
            const isLdr = leagueCtx.rank === 1;
            drawShareUserMedallion(ctx, avCx, avCy, avR, myAvatar, isLdr ? '#ffd700' : '#d4af37', 3, isLdr);

            const lx = avCx + avR + (isStory ? 22 : 18);
            const lw = leftMaxX - lx;
            ctx.textAlign = 'left';
            ctx.fillStyle = '#d4af37';
            drawTextFitted(ctx, `LIGA ${leagueCtx.liga.toUpperCase()}`, lx, avCy - (showRulesStrip ? (isStory ? 31 : 25) : (isStory ? 34 : 26)), lw, isStory ? 14.5 : 13, '900 "Space Grotesk", sans-serif', 10.5);

            const rankStr = `#${leagueCtx.rank}`;
            const ptsStr = `  ·  ${leagueCtx.pts} PTS`;
            let hFont = isStory ? 34 : 29;
            ctx.font = `900 ${hFont}px "Space Grotesk", sans-serif`;
            while (ctx.measureText(rankStr + ptsStr).width > lw && hFont > 17) {
                hFont -= 1;
                ctx.font = `900 ${hFont}px "Space Grotesk", sans-serif`;
            }
            const rwUsed = ctx.measureText(rankStr).width;
            ctx.fillStyle = '#f3ce5e';
            ctx.fillText(rankStr, lx, avCy + (isStory ? 11 : 10));
            ctx.fillStyle = '#ffffff';
            ctx.fillText(ptsStr, lx + rwUsed, avCy + (isStory ? 11 : 10));

            ctx.fillStyle = 'rgba(229, 214, 240, 0.78)';
            const subLigaTxt = `@${uName}  ·  DE ${leagueCtx.total} JUGADORES`;
            drawTextFitted(ctx, subLigaTxt, lx, avCy + (showRulesStrip ? (isStory ? 40 : 35) : (isStory ? 42 : 36)), lw, isStory ? 15.5 : 13.5, '700 "Plus Jakarta Sans", sans-serif', 10.5);
        } else {
            const leftMid = Math.round((marginX + leftMaxX) / 2);
            const lColW = (leftMaxX - marginX) - 10;
            ctx.textAlign = 'center';
            ctx.fillStyle = '#d4af37';
            drawTextFitted(ctx, yaJugado ? 'REPARTO DE PUNTOS' : 'PUNTOS MÁXIMOS', leftMid, rowCy - (showRulesStrip ? (isStory ? 31 : 25) : (isStory ? 34 : 26)), lColW, isStory ? 14.5 : 13, '900 "Space Grotesk", sans-serif', 10.5);

            ctx.fillStyle = '#2ecc71';
            const heroLeftTxt = yaJugado ? `+${ptsGanador} / +${ptsSets} / +${ptsDiffExacta}` : `HASTA +${maxPtsInPlay} PTS`;
            drawTextFitted(ctx, heroLeftTxt, leftMid, rowCy + (isStory ? 12 : 10), lColW, isStory ? 38 : 32, '900 "Space Grotesk", sans-serif', 18);

            ctx.fillStyle = 'rgba(229, 214, 240, 0.78)';
            const subLeftTxt = yaJugado
                ? `Ganador +${ptsGanador} · Sets +${ptsSets} · Dif. +${ptsDiffExacta}`
                : (isDerbyMatch ? 'Partido Derby ×2 en VCV Play' : 'Juega gratis en VCV Play');
            drawTextFitted(ctx, subLeftTxt, leftMid, rowCy + (showRulesStrip ? (isStory ? 40 : 35) : (isStory ? 44 : 36)), lColW, isStory ? 15.5 : 13.5, '700 "Plus Jakarta Sans", sans-serif', 10.5);
        }

        // COLUMNA DERECHA: Seguimiento MVP post-partido ó rendimiento específico con este equipo en concreto
        const rx = midX + 26;
        const rw = (W - marginX) - rx;
        const eyeRightY = rowCy - (showRulesStrip ? (isStory ? 31 : 25) : (isStory ? 34 : 26));
        const heroRightY = rowCy + (isStory ? 11 : 10);
        const subRightY = rowCy + (showRulesStrip ? (isStory ? 40 : 35) : (isStory ? 42 : 36));

        let rightEyeTxt = 'DETALLES DEL ENCUENTRO';
        let rightIcon = null;
        let rightHeroTxt = `${cat}  ·  JORNADA ${jNum}`;
        let rightHeroCol = '#ffffff';
        let rightHeroMaxPx = isStory ? 30 : 25;
        let rightSubTxt = cleanPab ? `Sede: ${cleanPab}` : 'Competición oficial en VCV Play';

        if (!yaJugado && canHaveMvp) {
            rightEyeTxt = 'MVP VALCYL';
            rightIcon = 'star';
            rightHeroTxt = 'VOTACIÓN AL FINALIZAR';
            rightHeroCol = '#f3ce5e';
            rightHeroMaxPx = isStory ? 27 : 23;
            rightSubTxt = hasTeamPerf
                ? `Con ${teamPerf.shortTeam}: ${teamPerf.avgPts} pts/p  ·  +${pctMvp}% extra MVP`
                : `Vota al terminar y suma un +${pctMvp}% extra`;
        } else if (yaJugado) {
            if (cleanPab) {
                rightEyeTxt = 'SEDE Y JORNADA';
                rightIcon = 'pin';
                rightHeroTxt = cleanPab.toUpperCase();
                rightHeroCol = '#ffffff';
                rightHeroMaxPx = isStory ? 28 : 24;
                rightSubTxt = hasTeamPerf
                    ? `Con ${teamPerf.shortTeam}: ${teamPerf.avgPts} pts/p  ·  Récord: ${teamPerf.recordPts} pts`
                    : (hasLeagueMedia
                        ? `Media en liga: ${leagueStats.mediaPuntos} pts/j  ·  Récord: ${leagueStats.recordJornada} pts`
                        : `${cat}  ·  Jornada ${jNum} disputada`);
            } else if (hasTeamPerf) {
                rightEyeTxt = `CON ${teamPerf.team.toUpperCase()}`;
                rightHeroTxt = `${teamPerf.avgPts} PTS / PARTIDO`;
                rightHeroCol = '#f3ce5e';
                rightHeroMaxPx = isStory ? 29 : 24;
                rightSubTxt = `Récord: ${teamPerf.recordPts} pts  ·  ${teamPerf.winnerHits}/${teamPerf.matchesPlayed} gan.  ·  ${teamPerf.exactSetsHits} sets ex.`;
            } else if (hasLeagueMedia) {
                rightEyeTxt = 'TU MEDIA EN ESTA LIGA';
                rightHeroTxt = `${leagueStats.mediaPuntos} PTS / JORNADA`;
                rightHeroCol = '#f3ce5e';
                rightHeroMaxPx = isStory ? 30 : 25;
                rightSubTxt = `Récord: ${leagueStats.recordJornada} pts  ·  Pos. media: ${leagueStats.mediaPos}`;
            } else {
                rightEyeTxt = 'DETALLES DEL PARTIDO';
                rightHeroTxt = `${cat}  ·  JORNADA ${jNum}`;
                rightHeroCol = '#ffffff';
                rightSubTxt = `Ganador +${ptsGanador}  ·  Sets +${ptsSets}  ·  Dif. exacta +${ptsDiffExacta}`;
            }
        } else if (hasTeamPerf) {
            rightEyeTxt = `CON ${teamPerf.team.toUpperCase()}`;
            rightHeroTxt = `${teamPerf.avgPts} PTS / PARTIDO`;
            rightHeroCol = '#f3ce5e';
            rightHeroMaxPx = isStory ? 29 : 24;
            rightSubTxt = `Récord: ${teamPerf.recordPts} pts  ·  ${teamPerf.winnerHits}/${teamPerf.matchesPlayed} gan.  ·  ${teamPerf.exactSetsHits} sets ex.`;
        } else if (hasLeagueMedia) {
            rightEyeTxt = 'TU RENDIMIENTO EN LIGA';
            rightHeroTxt = `${leagueStats.mediaPuntos} PTS / JORNADA`;
            rightHeroCol = '#f3ce5e';
            rightHeroMaxPx = isStory ? 29 : 24;
            rightSubTxt = `Récord personal: ${leagueStats.recordJornada} pts  ·  Pos. media: ${leagueStats.mediaPos}`;
        } else if (cleanPab) {
            rightEyeTxt = 'SEDE DEL ENCUENTRO';
            rightIcon = 'pin';
            rightHeroTxt = cleanPab.toUpperCase();
            rightHeroCol = '#ffffff';
            rightHeroMaxPx = isStory ? 27 : 23;
            rightSubTxt = `${cat}  ·  Jornada ${jNum}`;
        }

        ctx.textAlign = 'left';
        ctx.fillStyle = '#d4af37';
        drawTextFitted(ctx, rightEyeTxt, rx, eyeRightY, rw, isStory ? 14.5 : 13, '900 "Space Grotesk", sans-serif', 10.5);

        if (rightIcon) {
            const icSz = isStory ? 21 : 18;
            const icGap = 10;
            if (rightIcon === 'star') {
                drawVectorStar(ctx, rx + icSz / 2, heroRightY - Math.round(rightHeroMaxPx * 0.36), Math.round(icSz * 0.62), rightHeroCol);
            } else if (rightIcon === 'pin') {
                drawVectorPin(ctx, rx + icSz / 2, heroRightY - Math.round(rightHeroMaxPx * 0.35), icSz, '#f3ce5e');
            }
            ctx.fillStyle = rightHeroCol;
            drawTextFitted(ctx, rightHeroTxt, rx + icSz + icGap, heroRightY, rw - (icSz + icGap), rightHeroMaxPx, '900 "Space Grotesk", sans-serif', 15);
        } else {
            ctx.fillStyle = rightHeroCol;
            drawTextFitted(ctx, rightHeroTxt, rx, heroRightY, rw, rightHeroMaxPx, '900 "Space Grotesk", sans-serif', 15);
        }

        ctx.fillStyle = 'rgba(229, 214, 240, 0.80)';
        drawTextFitted(ctx, rightSubTxt, rx, subRightY, rw, isStory ? 15 : 13, '700 "Plus Jakarta Sans", sans-serif', 10);

        // TIRA INFERIOR EN PRÓXIMOS PARTIDOS: Desglose de puntos (Ganador, Sets exactos, Dif. exacta y Penalización por alejarse)
        if (showRulesStrip) {
            const ruleSplitY = isStory ? 1554 : 916;
            drawEditorialRule(ctx, marginX, W - marginX, ruleSplitY, 0.22, 1.1, 0);

            const ruleLblY = isStory ? 1598 : 944;
            const ruleValY = isStory ? 1642 : 978;
            const col4ValY = isStory ? 1628 : 969;
            const col4SubY = isStory ? 1658 : 993;

            const totalStripW = W - marginX * 2;
            const colFracs = [0.185, 0.215, 0.215, 0.385];
            const penHeroTxt = maxDistancia > 1 ? `-${stepDiffStr} PTS / POSICIÓN` : 'SOLO EXACTA';
            const maxMarginPts = Math.max(0, maxDistancia - 1);
            const penSubTxt = maxDistancia > 1
                ? `Hasta ±${maxMarginPts} ${maxMarginPts === 1 ? 'pto' : 'pts'} (a ±${maxDistancia}: 0 pts)`
                : (maxDistancia === 1 ? 'A ±1 o más: 0 pts' : 'Sin margen por aproximación');

            const stripCols = [
                { lbl: 'GANADOR', val: `+${ptsGanador} PTS`, col: '#2ecc71', sub: null },
                { lbl: 'SETS EXACTOS', val: `+${ptsSets} PTS`, col: '#2ecc71', sub: null },
                { lbl: 'DIF. EXACTA', val: `+${ptsDiffExacta} PTS`, col: '#f3ce5e', sub: null },
                { lbl: 'SI TE ALEJAS EN DIF.', val: penHeroTxt, col: '#e5d6f0', sub: penSubTxt }
            ];

            let curX = marginX;
            stripCols.forEach((sc, idx) => {
                const colW = totalStripW * colFracs[idx];
                const colCx = curX + colW / 2;
                ctx.textAlign = 'center';

                ctx.fillStyle = 'rgba(205, 190, 216, 0.74)';
                drawTextFitted(ctx, sc.lbl, colCx, ruleLblY, colW - 18, isStory ? 13 : 11.5, '800 "Space Grotesk", sans-serif', 9.5);

                if (sc.sub) {
                    ctx.fillStyle = sc.col;
                    drawTextFitted(ctx, sc.val, colCx, col4ValY, colW - 18, isStory ? 23 : 20, '900 "Space Grotesk", sans-serif', 13);
                    ctx.fillStyle = 'rgba(229, 214, 240, 0.72)';
                    drawTextFitted(ctx, sc.sub, colCx, col4SubY, colW - 16, isStory ? 14.5 : 12.5, '700 "Plus Jakarta Sans", sans-serif', 10);
                } else {
                    ctx.fillStyle = sc.col;
                    drawTextFitted(ctx, sc.val, colCx, ruleValY, colW - 18, isStory ? 28 : 24, '900 "Space Grotesk", sans-serif', 15);
                }

                curX += colW;
                if (idx < stripCols.length - 1) {
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
                    ctx.lineWidth = 1.2;
                    ctx.beginPath();
                    ctx.moveTo(curX, ruleLblY - (isStory ? 14 : 12));
                    ctx.lineTo(curX, isStory ? 1666 : 998);
                    ctx.stroke();
                }
            });
        }
    }

    drawEditorialFooterCanvas(ctx, W, H, vcvCrest);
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

