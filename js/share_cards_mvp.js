// ==================================================================
// GENERADOR DE TARJETAS CANVAS: MVP VALCYL (SQUARE 1:1 & STORY 9:16)
// ==================================================================
async function dibujarTarjetaMvpCanvas(ctx, W, H, uName, nReal, data) {
    const idPart = window.currentShareMatchId;
    const match = findShareMatchById(data, idPart);
    if (!match) return;

    const midX = W / 2;
    const locName = (match.ubicacion === 'LOCAL') ? match.equipo_local : match.rival;
    const visName = (match.ubicacion === 'LOCAL') ? match.rival : match.equipo_local;
    const cat = (match.categoria || 'SUPERLIGA 2').toUpperCase();
    const jNum = match.jornada_eq || match.ronda_global || '-';
    const isClubCard = Boolean(window.isMvpAdminClubCard);

    const cands = (isClubCard && Array.isArray(window.currentShareCandidatesOverride) && window.currentShareCandidatesOverride.length > 0)
        ? window.currentShareCandidatesOverride
        : (Array.isArray(match.mvp_candidatos) ? match.mvp_candidatos.filter(Boolean) : []);
    const myVote = isClubCard ? null : ((data.mvp_votos && data.mvp_votos[idPart]) ? data.mvp_votos[idPart] : null);
    const isProclaimed = isClubCard ? true : !!match.mvp_oficial;
    const isVotingClosed = isMvpVotingClosedForMatch(match);
    const winnerOficial = (isClubCard && window.currentShareWinnerOverride)
        ? window.currentShareWinnerOverride
        : (match.mvp_oficial || (cands.length > 0 ? cands[0] : null));

    let primaryInfo = null;
    let isHit = false;
    if (isProclaimed) {
        if (myVote && !isClubCard) {
            const targetWinner = winnerOficial || match.mvp_oficial;
            if (typeof window.isSameMvpPlayer === 'function') {
                isHit = window.isSameMvpPlayer(targetWinner, myVote);
            } else {
                const dorOf = (String(targetWinner).match(/#(\d+)/) || [])[1];
                const dorVo = (String(myVote).match(/#(\d+)/) || [])[1];
                isHit = (dorOf && dorVo) ? (parseInt(dorOf, 10) === parseInt(dorVo, 10)) : (String(targetWinner).trim().toLowerCase() === String(myVote).trim().toLowerCase());
            }
        }
    }
    const focusVoteMode = Boolean(!isClubCard && isProclaimed && myVote && !isHit && window.currentShareMvpFocus === 'vote');
    if (focusVoteMode) {
        primaryInfo = window.parseCandInfo(myVote);
    } else if (isProclaimed) {
        primaryInfo = window.parseCandInfo(winnerOficial || match.mvp_oficial || (cands.length > 0 ? cands[0] : ''));
    } else if (myVote) {
        primaryInfo = window.parseCandInfo(myVote);
    } else if (cands.length > 0) {
        primaryInfo = window.parseCandInfo(cands[0]);
    }

    const rawStats = (isClubCard && Array.isArray(window.currentShareStatsOverride) && window.currentShareStatsOverride.length > 0)
        ? window.currentShareStatsOverride
        : (Array.isArray(match.mvp_stats) ? match.mvp_stats : []);
    const statsToShow = (isProclaimed && !focusVoteMode) ? rawStats.filter(s => s && String(s).trim() !== '').slice(0, 4) : [];
    const statsCount = statsToShow.length;

    const candInfos = cands.slice(0, 3).map(c => ({ raw: c, info: window.parseCandInfo(c) }));
    const [valcylLogoImg, valcylCleanLogoImg, vcvCrestPrimary, vcvCrestFallback, imgLoc, imgVis, mainImg, ...candImgs] = await Promise.all([
        cargarImagenCanvas(`files/images/valcyl_logo.png?v=${SHARE_ASSET_VER}`),
        cargarImagenCanvas(`files/images/valcyl_logo_lavender.png?v=${SHARE_ASSET_VER}`),
        cargarImagenCanvas(`files/images/escudos/valcyl_vcv.png?v=${SHARE_ASSET_VER}`),
        cargarImagenCanvas(`files/images/logo_vcv_circle.png?v=${SHARE_ASSET_VER}`),
        cargarEscudoCanvas(locName),
        cargarEscudoCanvas(visName),
        cargarFotoJugadorCanvas(primaryInfo),
        ...candInfos.map((ci) => cargarFotoJugadorCanvas(ci.info))
    ]);
    const valcylStampLogo = valcylCleanLogoImg || valcylLogoImg;
    const vcvCrest = vcvCrestPrimary || vcvCrestFallback;

    // 1. ATMÓSFERA FULL-BLEED + CABECERA
    pintarAtmosferaEditorialCanvas(ctx, W, H, { secondaryAccentRgb: isHit ? '46, 204, 113' : null });
    const rightHdr1 = isClubCard ? `${cat}  ·  JORNADA ${jNum}` : ((uName && uName !== 'Invitado' && uName !== 'Jugador') ? '@' + uName : `${cat}  ·  JORNADA ${jNum}`);
    const rightHdr2 = isClubCard ? 'PREMIO MVP VALCYL' : ((uName && uName !== 'Invitado' && uName !== 'Jugador') ? `${cat}  ·  JORNADA ${jNum}` : '');
    drawEditorialHeaderCanvas(ctx, W, H, vcvCrest, rightHdr1, rightHdr2);

    // 2. ESCUDOS EN EL FONDO + EQUIPOS ENFRENTADOS SIN RESULTADO (Y = 100..228)
    const crestSize = 144;
    const crestY = 98;
    if (imgLoc) {
        ctx.save(); ctx.globalAlpha = 0.14;
        drawImageContain(ctx, imgLoc, 56, crestY, crestSize, crestSize);
        ctx.restore();
    }
    if (imgVis) {
        ctx.save(); ctx.globalAlpha = 0.14;
        drawImageContain(ctx, imgVis, W - 56 - crestSize, crestY, crestSize, crestSize);
        ctx.restore();
    }

    const scoreY = 172;
    const locShort = String(locName || 'VCV').trim().toUpperCase();
    const visShort = String(visName || 'RIVAL').trim().toUpperCase();

    ctx.save();
    ctx.shadowColor = 'rgba(9, 2, 14, 0.96)';
    ctx.shadowBlur = 22;
    ctx.fillStyle = '#d4af37';
    ctx.textAlign = 'center';
    ctx.font = '900 40px "Space Grotesk", sans-serif';
    ctx.fillText('VS', midX, scoreY + 6);
    const halfW = Math.ceil(ctx.measureText('VS').width / 2);
    const off = halfW + 30;
    const maxTW = midX - off - 58;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.textAlign = 'right';
    drawTextFitted(ctx, locShort, midX - off, scoreY + 2, maxTW, 26, '900 "Space Grotesk", sans-serif', 14);
    ctx.textAlign = 'left';
    drawTextFitted(ctx, visShort, midX + off, scoreY + 2, maxTW, 26, '900 "Space Grotesk", sans-serif', 14);
    ctx.restore();

    // Regla dorada tras marcador
    const topRuleGrad = ctx.createLinearGradient(56, 0, W - 56, 0);
    topRuleGrad.addColorStop(0, 'rgba(212, 175, 55, 0)');
    topRuleGrad.addColorStop(0.5, 'rgba(212, 175, 55, 0.45)');
    topRuleGrad.addColorStop(1, 'rgba(212, 175, 55, 0)');
    ctx.strokeStyle = topRuleGrad;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(56, 228); ctx.lineTo(W - 56, 228); ctx.stroke();

    // 3. ESCENARIO HERO ASIMÉTRICO: JUGADOR SIN RECUADRO (IZQ) + EDITORIAL (DER)
    const heroZoneTop = 236;
    const heroFadeBottom = 772;
    const heroBoxH = heroFadeBottom - heroZoneTop;
    const leftCenterX = 272;

    // Tipografía fantasma gigante detrás del jugador
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '900 205px "Space Grotesk", sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
    ctx.fillText('MVP', leftCenterX, 428);
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.12)';
    ctx.lineWidth = 2;
    ctx.strokeText('MVP', leftCenterX, 428);

    if (primaryInfo && primaryInfo.dorsal) {
        ctx.font = '900 235px "Space Grotesk", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(212, 175, 55, 0.032)';
        ctx.fillText('#' + primaryInfo.dorsal, 512, 650);
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.13)';
        ctx.lineWidth = 2;
        ctx.strokeText('#' + primaryInfo.dorsal, 512, 650);
    }
    ctx.restore();

    // Foco luminoso tras la silueta
    const heroGlow = ctx.createRadialGradient(leftCenterX, heroZoneTop + heroBoxH * 0.44, 20, leftCenterX, heroZoneTop + heroBoxH * 0.46, 320);
    heroGlow.addColorStop(0, 'rgba(212, 175, 55, 0.28)');
    heroGlow.addColorStop(0.45, 'rgba(138, 43, 182, 0.26)');
    heroGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = heroGlow;
    ctx.fillRect(0, heroZoneTop, 560, heroBoxH);

    if (mainImg) {
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
        ctx.shadowBlur = 26;
        ctx.shadowOffsetY = 6;
        const sqHeroCfg = (typeof window.getJugadorHeroShareConfig === 'function')
            ? window.getJugadorHeroShareConfig(primaryInfo && primaryInfo.dorsal)
            : { heightScale: 1, centerOffsetRatio: 0 };
        drawImageContainBottomFaded(ctx, mainImg, 8, heroZoneTop + 8, 526, heroBoxH - 8, 0.72, 0.99, {
            fitMode: 'height',
            centerX: leftCenterX,
            heightScale: sqHeroCfg.heightScale,
            centerOffsetRatio: sqHeroCfg.centerOffsetRatio,
            fadeLeftX: [0, 62],
            fadeLeftTriggerX: 12,
            fadeRightX: [465, 595],
            fadeRightTriggerX: 515,
            fadeTopY: [heroZoneTop - 8, heroZoneTop + 62],
            fadeTopTriggerY: heroZoneTop
        });
        ctx.restore();
    } else if (primaryInfo) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
        ctx.font = '900 210px "Space Grotesk", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(primaryInfo.initials, leftCenterX, heroZoneTop + 340);
    }

    // Sello inclinado MVP VALCYL sobre el borde del jugador
    drawValcylMvpStamp(ctx, 424, 666, 80, -13, valcylStampLogo, cat);

    // COLUMNA EDITORIAL DERECHA (X = 540..1024)
    const colX = 540;
    const colW = W - 56 - colX; // 484px
    const noStatsCompact = (statsCount === 0);

    // Eyebrow vectorial + título (mantenemos el nombre en su posición natural sin subirlo arriba aunque haya estadísticas)
    const eyebrowY = noStatsCompact
        ? (isClubCard ? 398 : 374)
        : (statsCount <= 2 ? (isClubCard ? 378 : 356) : (isClubCard ? 364 : 344));
    const eyebrowText = focusVoteMode
        ? 'MI VOTO MVP VALCYL'
        : (isProclaimed
            ? 'MVP VALCYL DE LA JORNADA'
            : (myVote ? 'MI ELECCIÓN MVP VALCYL' : 'CANDIDATOS MVP VALCYL'));
    if (isProclaimed && !focusVoteMode) {
        drawVectorCrown(ctx, colX + 11, eyebrowY - 6, 20, 13, '#d4af37');
    } else {
        drawVectorStar(ctx, colX + 9, eyebrowY - 6, 9, '#ffd700');
    }
    ctx.fillStyle = '#d4af37';
    ctx.textAlign = 'left';
    drawTextFitted(ctx, eyebrowText, colX + 30, eyebrowY, colW - 32, 17, '900 "Space Grotesk", sans-serif', 13);

    // Nombre hero gigante (APODO)
    const displayApodo = String(primaryInfo ? primaryInfo.apodo : 'JUGADOR').toUpperCase();
    const apodoY = eyebrowY + (noStatsCompact ? 90 : 84);
    const apodoMaxSize = noStatsCompact ? (isClubCard ? 86 : 84) : (statsCount <= 2 ? 82 : 78);
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    drawTextFitted(ctx, displayApodo, colX, apodoY, colW, apodoMaxSize, '900 "Space Grotesk", sans-serif', 36);
    ctx.restore();

    // Sublínea #DORSAL · NOMBRE · POSICIÓN
    const subParts = [];
    if (primaryInfo && primaryInfo.dorsal) subParts.push('#' + primaryInfo.dorsal);
    if (primaryInfo && primaryInfo.nombre && primaryInfo.nombre.toLowerCase() !== String(primaryInfo.apodo || '').toLowerCase()) {
        subParts.push(primaryInfo.nombre.toUpperCase());
    }
    if (primaryInfo && primaryInfo.posicion) subParts.push(String(primaryInfo.posicion).toUpperCase());
    const subLine = subParts.join('  ·  ');
    const subY = apodoY + (noStatsCompact ? 40 : 38);
    if (subLine) {
        ctx.fillStyle = 'rgba(229, 214, 240, 0.85)';
        ctx.textAlign = 'left';
        drawTextFitted(ctx, subLine, colX, subY, colW, 18, '700 "Space Grotesk", sans-serif', 12);
    }

    // Separador fino en columna derecha
    const ruleY = subY + (noStatsCompact ? 28 : 26);
    const rRuleGrad = ctx.createLinearGradient(colX, 0, W - 56, 0);
    rRuleGrad.addColorStop(0, 'rgba(212, 175, 55, 0.55)');
    rRuleGrad.addColorStop(1, 'rgba(212, 175, 55, 0.08)');
    ctx.strokeStyle = rRuleGrad;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(colX, ruleY); ctx.lineTo(W - 56, ruleY); ctx.stroke();

    // Bloque abierto de estadísticas y/o estado de votación en columna derecha
    let kpiTop = ruleY + 12;
    const kpiBottom = 736;
    const pctMvpVal = (data.reglas && data.reglas.pct_mvp !== undefined) ? data.reglas.pct_mvp : 10;

    if (!isClubCard) {
        // Estado fan abierto (acento lateral vertical fino sin caja cerrada)
        let fanMain = '', fanAccent = '#f3ce5e', fanIcon = 'star';
        if (focusVoteMode) {
            const wInf = window.parseCandInfo(winnerOficial || match.mvp_oficial || '');
            fanMain = `GANADOR MVP VALCYL: ${wInf.dorsal ? '#' + wInf.dorsal + ' ' : ''}${wInf.apodo}`;
            fanAccent = '#f3ce5e';
            fanIcon = 'crown';
        } else if (isProclaimed) {
            if (isHit) {
                fanMain = `¡MVP ACERTADO!  ·  +${pctMvpVal}% BONUS EXTRA`;
                fanAccent = '#2ecc71';
                fanIcon = 'check';
            } else if (myVote) {
                const vInf = window.parseCandInfo(myVote);
                fanMain = `TU VOTO: ${vInf.dorsal ? '#' + vInf.dorsal + ' ' : ''}${vInf.apodo}  ·  ¡BUEN INTENTO!`;
                fanAccent = '#d8b4fe';
                fanIcon = 'star';
            } else {
                fanMain = 'SIN VOTO REGISTRADO EN ESTE PARTIDO';
                fanAccent = 'rgba(243, 206, 94, 0.85)';
                fanIcon = 'star';
            }
        } else {
            if (myVote) {
                fanMain = `VOTO REGISTRADO  ·  +${pctMvpVal}% BONUS SI GANA`;
                fanAccent = '#2ecc71';
                fanIcon = 'check';
            } else if (isVotingClosed) {
                fanMain = 'VOTACIÓN CERRADA  ·  GANADOR PRÓXIMAMENTE';
                fanAccent = '#f3ce5e';
                fanIcon = 'star';
            } else {
                fanMain = `VOTACIÓN ABIERTA  ·  GANA UN +${pctMvpVal}% EXTRA`;
                fanAccent = '#ffd700';
                fanIcon = 'star';
            }
        }

        const stStripY = kpiTop + 4;
        if (noStatsCompact) {
            const fanSub = focusVoteMode
                ? 'VOTADO POR TI EN ESTA JORNADA  ·  VCVPLAY.COM'
                : (isProclaimed
                    ? 'ELEGIDO POR EL CLUB Y LA AFICIÓN'
                    : (myVote
                        ? 'TU ELECCIÓN PARA EL PREMIO MVP VALCYL'
                        : (isVotingClosed
                            ? 'PENDIENTE DE PROCLAMACIÓN OFICIAL'
                            : 'ENTRA EN VCV PLAY Y VOTA POR TU FAVORITO')));
            ctx.fillStyle = fanAccent;
            ctx.fillRect(colX, stStripY + 4, 3.5, 50);
            if (fanIcon === 'check') drawVectorCheck(ctx, colX + 24, stStripY + 19, 9, fanAccent);
            else if (fanIcon === 'crown') drawVectorCrown(ctx, colX + 24, stStripY + 19, 16, 11, fanAccent);
            else drawVectorStar(ctx, colX + 24, stStripY + 19, 8, fanAccent);

            ctx.fillStyle = fanAccent;
            ctx.textAlign = 'left';
            drawTextFitted(ctx, fanMain, colX + 42, stStripY + 25, colW - 44, 17, '900 "Space Grotesk", sans-serif', 12);

            ctx.fillStyle = 'rgba(229, 214, 240, 0.78)';
            drawTextFitted(ctx, fanSub, colX + 42, stStripY + 50, colW - 44, 14, '700 "Space Grotesk", sans-serif', 11);
            kpiTop = stStripY + 66;
        } else {
            ctx.fillStyle = fanAccent;
            ctx.fillRect(colX, stStripY + 4, 3.5, 34);
            if (fanIcon === 'check') drawVectorCheck(ctx, colX + 24, stStripY + 21, 9, fanAccent);
            else if (fanIcon === 'crown') drawVectorCrown(ctx, colX + 24, stStripY + 21, 16, 11, fanAccent);
            else drawVectorStar(ctx, colX + 24, stStripY + 21, 8, fanAccent);

            ctx.fillStyle = fanAccent;
            ctx.textAlign = 'left';
            drawTextFitted(ctx, fanMain, colX + 42, stStripY + 27, colW - 44, 17, '900 "Space Grotesk", sans-serif', 12);

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
            ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.moveTo(colX, stStripY + 52); ctx.lineTo(W - 56, stStripY + 52); ctx.stroke();
            kpiTop = stStripY + 62;
        }
    }

    const drawSplitKpiCell = (st, cx, cyCenter, cellW, maxValSize = 48, maxLblSize = 16) => {
        const raw = String(st).trim();
        const colonIdx = raw.indexOf(':');
        if (colonIdx > 0 && colonIdx < raw.length - 1) {
            const labelPart = raw.slice(0, colonIdx).trim().toUpperCase();
            const valPart = raw.slice(colonIdx + 1).trim();
            const lblY = cyCenter - Math.round(maxValSize * 0.42) - 4;
            const valY = cyCenter + Math.round(maxValSize * 0.44);
            ctx.fillStyle = '#d4af37';
            ctx.textAlign = 'center';
            drawTextFitted(ctx, labelPart, cx, lblY, cellW - 18, maxLblSize, '800 "Plus Jakarta Sans", sans-serif', 11);
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            drawTextFitted(ctx, valPart, cx, valY, cellW - 18, maxValSize, '900 "Space Grotesk", sans-serif', 18);
        } else {
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            drawTextFitted(ctx, raw, cx, cyCenter + 10, cellW - 18, Math.round(maxValSize * 0.72), '900 "Space Grotesk", sans-serif', 15);
        }
    };

    const kpiBottomSq = 746;
    const kpiH = kpiBottomSq - kpiTop;
    if (statsCount === 0) {
        if (isClubCard) {
            const stStripY = ruleY + 18;
            ctx.fillStyle = '#d4af37';
            ctx.fillRect(colX, stStripY + 4, 3.5, 50);
            drawVectorStar(ctx, colX + 24, stStripY + 19, 8.5, '#ffd700');

            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'left';
            drawTextFitted(ctx, 'JUGADOR MÁS VALORADO', colX + 42, stStripY + 25, colW - 44, 19, '900 "Space Grotesk", sans-serif', 13);

            ctx.fillStyle = '#d4af37';
            drawTextFitted(ctx, 'ELEGIDO POR EL CLUB Y LA AFICIÓN', colX + 42, stStripY + 50, colW - 44, 14, '800 "Space Grotesk", sans-serif', 11);
        }
    } else if (statsCount === 1) {
        // 1 estadística: más abajo y bien grande
        const cy1 = Math.max(kpiTop + 44, kpiBottomSq - Math.round(kpiH * 0.38));
        drawSplitKpiCell(statsToShow[0], colX + colW / 2, cy1, colW, 64, 19);
    } else if (statsCount === 2) {
        // 2 estadísticas: más abajo y grandes
        const halfColW = colW / 2;
        const cyMid = Math.max(kpiTop + 42, kpiBottomSq - Math.round(kpiH * 0.40));
        drawSplitKpiCell(statsToShow[0], colX + halfColW * 0.5, cyMid, halfColW, 52, 17);
        drawSplitKpiCell(statsToShow[1], colX + halfColW * 1.5, cyMid, halfColW, 52, 17);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(colX + halfColW, Math.max(kpiTop + 14, cyMid - 44)); ctx.lineTo(colX + halfColW, kpiBottomSq - 10); ctx.stroke();
    } else if (statsCount === 3) {
        // 3 filas editoriales limpias separadas por hairlines (más abajo y letra más grande)
        const blockTop = kpiTop + Math.min(20, Math.round(kpiH * 0.08));
        const rowH = Math.floor((kpiBottomSq - blockTop) / 3);
        statsToShow.forEach((st, idx) => {
            const ry = blockTop + idx * rowH;
            const cy = ry + rowH / 2;
            const raw = String(st).trim();
            const cIdx = raw.indexOf(':');
            if (cIdx > 0 && cIdx < raw.length - 1) {
                const lbl = raw.slice(0, cIdx).trim().toUpperCase();
                const val = raw.slice(cIdx + 1).trim();
                ctx.fillStyle = '#d4af37';
                ctx.textAlign = 'left';
                drawTextFitted(ctx, lbl, colX + 4, cy + 6, colW * 0.44, 16, '900 "Space Grotesk", sans-serif', 11);
                ctx.fillStyle = '#ffffff';
                ctx.textAlign = 'right';
                drawTextFitted(ctx, val, colX + colW - 4, cy + 11, colW * 0.52, 34, '900 "Space Grotesk", sans-serif', 18);
            } else {
                ctx.fillStyle = '#ffffff';
                ctx.textAlign = 'left';
                drawTextFitted(ctx, raw, colX + 4, cy + 8, colW - 8, 28, '900 "Space Grotesk", sans-serif', 15);
            }
            if (idx < 2) {
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
                ctx.lineWidth = 1.2;
                ctx.beginPath(); ctx.moveTo(colX, ry + rowH); ctx.lineTo(colX + colW, ry + rowH); ctx.stroke();
            }
        });
    } else {
        // 4 stats: cuadrícula abierta Swiss 2x2 en cruz (+) más abajo y más legible
        const blockTop = kpiTop + Math.min(18, Math.round(kpiH * 0.07));
        const effH = kpiBottomSq - blockTop;
        const halfColW = colW / 2;
        const midRowY = blockTop + Math.round(effH / 2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.13)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(colX + 8, midRowY); ctx.lineTo(colX + colW - 8, midRowY);
        ctx.moveTo(colX + halfColW, blockTop + 8); ctx.lineTo(colX + halfColW, kpiBottomSq - 8);
        ctx.stroke();

        const r1Cy = blockTop + Math.round(effH * 0.25) - 6;
        const r2Cy = blockTop + Math.round(effH * 0.75) - 6;
        statsToShow.forEach((st, idx) => {
            const c = idx % 2;
            const r = Math.floor(idx / 2);
            drawSplitKpiCell(st, colX + halfColW * c + halfColW / 2, r === 0 ? r1Cy : r2Cy, halfColW, 38, 15);
        });
    }

    // 4. TIRA INFERIOR DE NOMINADOS CIRCULARES EN REJILLA (Y = 776..972)
    ctx.fillStyle = '#d4af37';
    ctx.font = '900 15px "Space Grotesk", sans-serif';
    ctx.textAlign = 'left';
    const nomLabel = 'CANDIDATOS NOMINADOS EN ESTE PARTIDO';
    ctx.fillText(nomLabel, 56, 796);
    const nomLabelW = ctx.measureText(nomLabel).width;

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(56 + nomLabelW + 16, 791);
    ctx.lineTo(W - 56, 791);
    ctx.stroke();

    const listCands = candInfos;
    const nCands = listCands.length || 1;
    const stripW = W - 112;
    const colSlotW = stripW / nCands;
    const nomCenterY = 890;
    const avR = nCands === 3 ? 42 : 46;
    const targetOfficialStr = (isClubCard && winnerOficial) ? winnerOficial : (winnerOficial || match.mvp_oficial);

    for (let i = 0; i < listCands.length; i++) {
        const cItem = listCands[i];
        const cInf = cItem.info;
        const cImg = candImgs[i];
        const slotCenterX = 56 + colSlotW * i + colSlotW / 2;

        const isOfficialThis = Boolean(isProclaimed && targetOfficialStr && (
            (typeof window.isSameMvpPlayer === 'function')
                ? window.isSameMvpPlayer(cItem.raw, targetOfficialStr)
                : (cItem.raw === targetOfficialStr || (cInf.dorsal && primaryInfo && cInf.dorsal === primaryInfo.dorsal))
        ));
        const isUserVoteThis = Boolean(!isClubCard && myVote && (
            (typeof window.isSameMvpPlayer === 'function')
                ? window.isSameMvpPlayer(cItem.raw, myVote)
                : (myVote === cItem.raw || (cInf.dorsal && window.parseCandInfo(myVote).dorsal === cInf.dorsal))
        ));

        const badgeTxt = isOfficialThis ? 'GANADOR MVP' : (isUserVoteThis ? 'TU VOTO MVP' : 'NOMINADO');
        const badgeCol = isOfficialThis ? '#ffd700' : (isUserVoteThis ? '#d8b4fe' : 'rgba(255, 255, 255, 0.48)');
        const nameTxt = (cInf.dorsal ? '#' + cInf.dorsal + ' ' : '') + cInf.apodo;
        const posTxt = cInf.posicion || cInf.nombre || '';

        const maxAllowedTxtW = colSlotW - (avR * 2 + 26);
        ctx.font = '900 13px "Space Grotesk", sans-serif';
        const w1 = ctx.measureText(badgeTxt).width;
        ctx.font = `900 ${nCands === 3 ? 23 : 26}px "Space Grotesk", sans-serif`;
        const w2 = ctx.measureText(nameTxt).width;
        ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
        const w3 = posTxt ? ctx.measureText(posTxt).width : 0;
        const measuredTxtW = Math.min(maxAllowedTxtW, Math.max(w1, w2, w3, 80));
        const unitTotalW = avR * 2 + 14 + measuredTxtW;

        const cx = Math.round(slotCenterX - unitTotalW / 2 + avR);
        const cy = nomCenterY;

        ctx.save();
        const avGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, avR);
        avGrad.addColorStop(0, isOfficialThis ? 'rgba(212, 175, 55, 0.34)' : (isUserVoteThis ? 'rgba(168, 85, 247, 0.38)' : 'rgba(93, 23, 137, 0.35)'));
        avGrad.addColorStop(1, 'rgba(15, 5, 22, 0.92)');
        ctx.fillStyle = avGrad;
        ctx.beginPath(); ctx.arc(cx, cy, avR, 0, Math.PI * 2); ctx.fill();

        ctx.save();
        ctx.beginPath(); ctx.arc(cx, cy, avR - 2, 0, Math.PI * 2); ctx.clip();
        if (valcylLogoImg) {
            ctx.save(); ctx.globalAlpha = 0.20;
            const wmD = (avR - 2) * 1.75;
            drawImageContain(ctx, valcylLogoImg, cx - wmD / 2, cy - wmD / 2, wmD, wmD);
            ctx.restore();
        }
        if (cImg) {
            const boxD = (avR - 1) * 2;
            drawImageContainBottom(ctx, cImg, cx - (avR - 1), cy - (avR - 1), boxD, boxD);
        } else {
            ctx.fillStyle = '#ffffff';
            ctx.font = `900 ${Math.round(avR * 0.72)}px "Space Grotesk", sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillText(cInf.initials, cx, cy + Math.round(avR * 0.24));
        }
        ctx.restore();

        ctx.strokeStyle = isOfficialThis ? '#ffd700' : (isUserVoteThis ? '#c084fc' : 'rgba(255, 255, 255, 0.24)');
        ctx.lineWidth = (isOfficialThis || isUserVoteThis) ? 3 : 1.5;
        ctx.beginPath(); ctx.arc(cx, cy, avR, 0, Math.PI * 2); ctx.stroke();

        if (isOfficialThis || isUserVoteThis) {
            const bx = cx + avR * 0.72;
            const by = cy - avR * 0.72;
            ctx.fillStyle = isOfficialThis ? '#ffd700' : '#c084fc';
            ctx.beginPath(); ctx.arc(bx, by, 13, 0, Math.PI * 2); ctx.fill();
            if (isOfficialThis) drawVectorCrown(ctx, bx, by + 1, 13, 9, '#16071f');
            else drawVectorStar(ctx, bx, by, 7, '#16071f');
        }
        ctx.restore();

        const txtX = cx + avR + 14;
        const txtMaxW = (56 + colSlotW * (i + 1) - 8) - txtX;
        ctx.textAlign = 'left';
        ctx.fillStyle = badgeCol;
        drawTextFitted(ctx, badgeTxt, txtX, cy - 22, txtMaxW, 13, '900 "Space Grotesk", sans-serif', 10);
        ctx.fillStyle = '#ffffff';
        drawTextFitted(ctx, nameTxt, txtX, cy + 5, txtMaxW, nCands === 3 ? 23 : 26, '900 "Space Grotesk", sans-serif', 14);
        if (posTxt) {
            ctx.fillStyle = 'rgba(205, 190, 216, 0.74)';
            drawTextFitted(ctx, posTxt, txtX, cy + 28, txtMaxW, 15, '600 "Plus Jakarta Sans", sans-serif', 11);
        }
    }

    drawEditorialFooterCanvas(ctx, W, H, vcvCrest);
}

// =========================================================================
// DISEÑO VERTICAL INSTAGRAM STORIES (1080 x 1920) EDITORIAL MODERNO - MVP
// =========================================================================
async function dibujarTarjetaMvpStoryCanvas(ctx, W, H, data, uName, nReal) {
    const idPart = window.currentShareMatchId;
    const match = findShareMatchById(data, idPart);
    if (!match) return;

    const midX = W / 2;
    const locName = (match.ubicacion === 'LOCAL') ? match.equipo_local : match.rival;
    const visName = (match.ubicacion === 'LOCAL') ? match.rival : match.equipo_local;
    const cat = (match.categoria || 'SUPERLIGA 2').toUpperCase();
    const jNum = match.jornada_eq || match.ronda_global || '-';
    const isClubCard = Boolean(window.isMvpAdminClubCard);

    const cands = (isClubCard && Array.isArray(window.currentShareCandidatesOverride) && window.currentShareCandidatesOverride.length > 0)
        ? window.currentShareCandidatesOverride
        : (Array.isArray(match.mvp_candidatos) ? match.mvp_candidatos.filter(Boolean) : []);
    const myVote = isClubCard ? null : ((data.mvp_votos && data.mvp_votos[idPart]) ? data.mvp_votos[idPart] : null);
    const isProclaimed = isClubCard ? true : !!match.mvp_oficial;
    const isVotingClosed = isMvpVotingClosedForMatch(match);
    const winnerStr = (isClubCard && window.currentShareWinnerOverride)
        ? window.currentShareWinnerOverride
        : (match.mvp_oficial || (cands.length > 0 ? cands[0] : ''));

    let primaryInfo = null;
    let isHit = false;
    if (isProclaimed) {
        if (myVote && !isClubCard && winnerStr) {
            if (typeof window.isSameMvpPlayer === 'function') {
                isHit = window.isSameMvpPlayer(winnerStr, myVote);
            } else {
                const dorOf = (String(winnerStr).match(/#(\d+)/) || [])[1];
                const dorVo = (String(myVote).match(/#(\d+)/) || [])[1];
                isHit = (dorOf && dorVo) ? (parseInt(dorOf, 10) === parseInt(dorVo, 10)) : (String(winnerStr).trim().toLowerCase() === String(myVote).trim().toLowerCase());
            }
        }
    }
    const focusVoteMode = Boolean(!isClubCard && isProclaimed && myVote && !isHit && window.currentShareMvpFocus === 'vote');
    if (focusVoteMode) {
        primaryInfo = window.parseCandInfo(myVote);
    } else if (isProclaimed) {
        primaryInfo = winnerStr ? window.parseCandInfo(winnerStr) : null;
    } else if (myVote) {
        primaryInfo = window.parseCandInfo(myVote);
    } else if (cands.length > 0) {
        primaryInfo = window.parseCandInfo(cands[0]);
    }

    const rawStats = (isClubCard && Array.isArray(window.currentShareStatsOverride) && window.currentShareStatsOverride.length > 0)
        ? window.currentShareStatsOverride
        : (Array.isArray(match.mvp_stats) ? match.mvp_stats : []);
    const statsToShow = (isProclaimed && !focusVoteMode) ? rawStats.filter(s => s && String(s).trim() !== '').slice(0, 4) : [];
    const statsCount = statsToShow.length;

    const candInfos = cands.slice(0, 3).map(c => ({ raw: c, info: window.parseCandInfo(c) }));
    const [valcylLogoImg, valcylCleanLogoImg, vcvCrestPrimary, vcvCrestFallback, imgLoc, imgVis, mainImg, ...candImgs] = await Promise.all([
        cargarImagenCanvas(`files/images/valcyl_logo.png?v=${SHARE_ASSET_VER}`),
        cargarImagenCanvas(`files/images/valcyl_logo_lavender.png?v=${SHARE_ASSET_VER}`),
        cargarImagenCanvas(`files/images/escudos/valcyl_vcv.png?v=${SHARE_ASSET_VER}`),
        cargarImagenCanvas(`files/images/logo_vcv_circle.png?v=${SHARE_ASSET_VER}`),
        cargarEscudoCanvas(locName),
        cargarEscudoCanvas(visName),
        cargarFotoJugadorCanvas(primaryInfo),
        ...candInfos.map((ci) => cargarFotoJugadorCanvas(ci.info))
    ]);
    const valcylStampLogo = valcylCleanLogoImg || valcylLogoImg;
    const vcvCrest = vcvCrestPrimary || vcvCrestFallback;

    // CAPA 0: ATMÓSFERA NOCTURNA FULL-BLEED + CABECERA EDITORIAL
    pintarAtmosferaEditorialCanvas(ctx, W, H, { secondaryAccentRgb: isHit ? '46, 204, 113' : null });
    const hasValidUser = !isClubCard && uName && uName !== 'Invitado' && uName !== 'Jugador';
    const rightHdr1 = hasValidUser ? '@' + uName : `${cat}  ·  JORNADA ${jNum}`;
    const rightHdr2 = hasValidUser ? `${cat}  ·  JORNADA ${jNum}` : (isClubCard ? 'PREMIO MVP VALCYL' : '');
    drawEditorialHeaderCanvas(ctx, W, H, vcvCrest, rightHdr1, rightHdr2);

    // CAPA 1: ESCUDOS GIGANTES EN EL FONDO DEL RESULTADO (Y = 186..422)
    const bgCrestSize = 236;
    const bgCrestY = 186;
    if (imgLoc) {
        ctx.save(); ctx.globalAlpha = 0.14;
        drawImageContain(ctx, imgLoc, 62, bgCrestY, bgCrestSize, bgCrestSize);
        ctx.restore();
    }
    if (imgVis) {
        ctx.save(); ctx.globalAlpha = 0.14;
        drawImageContain(ctx, imgVis, W - 62 - bgCrestSize, bgCrestY, bgCrestSize, bgCrestSize);
        ctx.restore();
    }

    // Tipografía fantasma gigante tras el jugador ("MVP" y "#DORSAL")
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '900 295px "Space Grotesk", sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.024)';
    ctx.fillText('MVP', midX, 645);
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.11)';
    ctx.lineWidth = 2.5;
    ctx.strokeText('MVP', midX, 645);

    if (primaryInfo && primaryInfo.dorsal) {
        ctx.font = '900 325px "Space Grotesk", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(212, 175, 55, 0.032)';
        ctx.fillText('#' + primaryInfo.dorsal, W - 52, 928);
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.12)';
        ctx.lineWidth = 2;
        ctx.strokeText('#' + primaryInfo.dorsal, W - 52, 928);
    }
    ctx.restore();

    // CAPA 2: EQUIPOS ENFRENTADOS FLOTANTES (Sin resultado ni cajas)
    const scoreY = 304;
    const locShort = String(locName || 'VCV').trim().toUpperCase();
    const visShort = String(visName || 'RIVAL').trim().toUpperCase();

    ctx.save();
    ctx.shadowColor = 'rgba(9, 2, 14, 0.96)';
    ctx.shadowBlur = 24;

    ctx.fillStyle = '#d4af37';
    ctx.textAlign = 'center';
    ctx.font = '900 44px "Space Grotesk", sans-serif';
    ctx.fillText('VS', midX, scoreY);
    const vsHalfW = Math.ceil(ctx.measureText('VS').width / 2);
    const teamEdgeOffset = vsHalfW + 34;
    const maxTeamW = midX - teamEdgeOffset - 64;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.textAlign = 'right';
    drawTextFitted(ctx, locShort, midX - teamEdgeOffset, scoreY - 4, maxTeamW, 28, '900 "Space Grotesk", sans-serif', 15);

    ctx.textAlign = 'left';
    drawTextFitted(ctx, visShort, midX + teamEdgeOffset, scoreY - 4, maxTeamW, 28, '900 "Space Grotesk", sans-serif', 15);
    ctx.restore();

    drawEditorialRule(ctx, 68, W - 68, 370, 0.45, 1.5, 0);

    // CAPA 3: JUGADOR HEROICO FUERA DE RECUADRO Y EN GRANDE
    const heroBoxTop = 376;
    const heroBoxH = isClubCard
        ? (statsCount === 0 ? 872 : 856)
        : (statsCount === 0 ? 824 : 810);
    const heroFadeBottom = heroBoxTop + heroBoxH;

    const heroGlow = ctx.createRadialGradient(midX, heroBoxTop + heroBoxH * 0.40, 30, midX, heroBoxTop + heroBoxH * 0.44, 460);
    heroGlow.addColorStop(0, 'rgba(212, 175, 55, 0.27)');
    heroGlow.addColorStop(0.45, 'rgba(138, 43, 182, 0.26)');
    heroGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = heroGlow;
    ctx.fillRect(0, heroBoxTop - 16, W, heroBoxH + 36);

    if (mainImg) {
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = 28;
        ctx.shadowOffsetY = 8;
        const stHeroCfg = (typeof window.getJugadorHeroShareConfig === 'function')
            ? window.getJugadorHeroShareConfig(primaryInfo && primaryInfo.dorsal)
            : { heightScale: 1, centerOffsetRatio: 0 };
        drawImageContainBottomFaded(ctx, mainImg, midX - 510, heroBoxTop, 1020, heroBoxH, 0.68, 0.96, {
            fitMode: 'height',
            centerX: midX,
            heightScale: stHeroCfg.heightScale,
            centerOffsetRatio: stHeroCfg.centerOffsetRatio,
            fadeLeftX: [0, 72],
            fadeLeftTriggerX: 12,
            fadeRightX: [W - 72, W],
            fadeRightTriggerX: W - 12,
            fadeTopY: [heroBoxTop - 16, heroBoxTop + 60],
            fadeTopTriggerY: heroBoxTop
        });
        ctx.restore();
    } else if (primaryInfo) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
        ctx.font = '900 280px "Space Grotesk", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(primaryInfo.initials, midX, heroBoxTop + 490);
    }

    // Sello inclinado MVP VALCYL sobre el jugador
    drawValcylMvpStamp(ctx, 796, isClubCard ? 934 : 906, 96, -13, valcylStampLogo, cat);

    // CAPA 4: TIPOGRAFÍA EDITORIAL PROTAGONISTA Y STATS ABIERTAS
    const typoStartY = isClubCard
        ? (statsCount === 0 ? 1166 : 1154)
        : (statsCount === 0 ? 1120 : 1110);

    ctx.font = '900 20px "Space Grotesk", sans-serif';
    const eyebrowLabel = focusVoteMode
        ? 'MI VOTO MVP VALCYL'
        : (isProclaimed
            ? 'MVP VALCYL DE LA JORNADA'
            : (myVote ? 'MI ELECCIÓN MVP VALCYL' : 'CANDIDATOS MVP VALCYL'));
    const ebLabelW = ctx.measureText(eyebrowLabel).width;
    const iconW = (isProclaimed && !focusVoteMode) ? 22 : 18, iconGap = 10;
    const ebTotalW = iconW + iconGap + ebLabelW;
    const ebLeft = midX - ebTotalW / 2;

    if (isProclaimed && !focusVoteMode) {
        drawVectorCrown(ctx, ebLeft + iconW / 2, typoStartY - 7, iconW, 15, '#d4af37');
    } else {
        drawVectorStar(ctx, ebLeft + iconW / 2, typoStartY - 7, 9, '#ffd700');
    }
    ctx.fillStyle = '#d4af37';
    ctx.textAlign = 'left';
    ctx.fillText(eyebrowLabel, ebLeft + iconW + iconGap, typoStartY);

    ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
    ctx.lineWidth = 1.8;
    const sideGap = 24;
    if (ebLeft - sideGap > 72) {
        ctx.beginPath();
        ctx.moveTo(72, typoStartY - 6);
        ctx.lineTo(ebLeft - sideGap, typoStartY - 6);
        ctx.moveTo(midX + ebTotalW / 2 + sideGap, typoStartY - 6);
        ctx.lineTo(W - 72, typoStartY - 6);
        ctx.stroke();
    }

    const displayApodo = String(primaryInfo ? primaryInfo.apodo : 'JUGADOR').toUpperCase();
    const apodoY = typoStartY + (isClubCard ? 92 : 86);
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.90)';
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    drawTextFitted(ctx, displayApodo, midX, apodoY, W - 120, isClubCard ? 96 : 90, '900 "Space Grotesk", sans-serif', 44);
    ctx.restore();

    const subMetaParts = [];
    if (primaryInfo && primaryInfo.dorsal) subMetaParts.push('#' + primaryInfo.dorsal);
    if (primaryInfo && primaryInfo.nombre && primaryInfo.nombre.toLowerCase() !== String(primaryInfo.apodo || '').toLowerCase()) {
        subMetaParts.push(primaryInfo.nombre.toUpperCase());
    }
    if (primaryInfo && primaryInfo.posicion) subMetaParts.push(String(primaryInfo.posicion).toUpperCase());

    const subMetaLine = subMetaParts.join('   ·   ');
    const subMetaY = apodoY + (isClubCard ? 42 : 40);
    if (subMetaLine) {
        ctx.fillStyle = 'rgba(229, 214, 240, 0.84)';
        ctx.textAlign = 'center';
        drawTextFitted(ctx, subMetaLine, midX, subMetaY, W - 140, 21, '700 "Space Grotesk", sans-serif', 13);
    }

    let kpiTopY = subMetaY + 32;
    const kpiBottomY = 1482;
    const pctMvpVal = (data.reglas && data.reglas.pct_mvp !== undefined) ? data.reglas.pct_mvp : 10;

    if (!isClubCard) {
        let fanMain = '', fanAccent = '#f3ce5e', fanIcon = 'star';
        if (focusVoteMode) {
            const wInf = window.parseCandInfo(winnerStr || match.mvp_oficial || '');
            fanMain = `GANADOR MVP VALCYL: ${wInf.dorsal ? '#' + wInf.dorsal + ' ' : ''}${wInf.apodo}`;
            fanAccent = '#f3ce5e';
            fanIcon = 'crown';
        } else if (isProclaimed) {
            if (isHit) {
                fanMain = `¡MVP ACERTADO!   ·   +${pctMvpVal}% BONUS EXTRA`;
                fanAccent = '#2ecc71';
                fanIcon = 'check';
            } else if (myVote) {
                const vInf = window.parseCandInfo(myVote);
                fanMain = `TU VOTO: ${vInf.dorsal ? '#' + vInf.dorsal + ' ' : ''}${vInf.apodo}   ·   ¡BUEN INTENTO!`;
                fanAccent = '#d8b4fe';
                fanIcon = 'star';
            } else {
                fanMain = 'SIN VOTO REGISTRADO EN ESTE PARTIDO';
                fanAccent = 'rgba(243, 206, 94, 0.88)';
                fanIcon = 'star';
            }
        } else {
            if (myVote) {
                fanMain = `VOTO REGISTRADO   ·   +${pctMvpVal}% BONUS SI GANA`;
                fanAccent = '#2ecc71';
                fanIcon = 'check';
            } else if (isVotingClosed) {
                fanMain = 'VOTACIÓN CERRADA   ·   GANADOR PRÓXIMAMENTE';
                fanAccent = '#f3ce5e';
                fanIcon = 'star';
            } else {
                fanMain = `VOTACIÓN ABIERTA   ·   GANA UN +${pctMvpVal}% EXTRA`;
                fanAccent = '#ffd700';
                fanIcon = 'star';
            }
        }

        const fanBandTop = subMetaY + 22;
        drawEditorialRule(ctx, 72, W - 72, fanBandTop, 0.45, 1.5, 0.08);
        const fanTextY = fanBandTop + 34;
        ctx.font = '900 20px "Space Grotesk", sans-serif';
        const fTxtW = Math.min(W - 200, ctx.measureText(fanMain).width);
        const fIconW = 22;
        const fStart = midX - (fIconW + 12 + fTxtW) / 2;
        if (fanIcon === 'check') drawVectorCheck(ctx, fStart + fIconW / 2, fanTextY - 6, 10, fanAccent);
        else if (fanIcon === 'crown') drawVectorCrown(ctx, fStart + fIconW / 2, fanTextY - 6, 18, 12, fanAccent);
        else drawVectorStar(ctx, fStart + fIconW / 2, fanTextY - 6, 9, fanAccent);

        ctx.fillStyle = fanAccent;
        ctx.textAlign = 'left';
        drawTextFitted(ctx, fanMain, fStart + fIconW + 12, fanTextY, W - 200, 20, '900 "Space Grotesk", sans-serif', 13);

        kpiTopY = fanBandTop + 54;
    }

    drawEditorialRule(ctx, 72, W - 72, kpiTopY, 0.50, 1.5, 0.08);
    drawEditorialRule(ctx, 72, W - 72, kpiBottomY, 0.50, 1.5, 0.08);

    const drawOpenKpi = (st, cx, cyCenter, colW, maxValSize = 52, maxLblSize = 18) => {
        const raw = String(st).trim();
        const colonIdx = raw.indexOf(':');
        if (colonIdx > 0 && colonIdx < raw.length - 1) {
            const labelPart = raw.slice(0, colonIdx).trim().toUpperCase();
            const valPart = raw.slice(colonIdx + 1).trim();
            const lblY = cyCenter - Math.round(maxValSize * 0.42) - 4;
            const valY = cyCenter + Math.round(maxValSize * 0.44);

            ctx.fillStyle = '#d4af37';
            ctx.textAlign = 'center';
            drawTextFitted(ctx, labelPart, cx, lblY, colW - 24, maxLblSize, '800 "Plus Jakarta Sans", sans-serif', 12);

            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            drawTextFitted(ctx, valPart, cx, valY, colW - 24, maxValSize, '900 "Space Grotesk", sans-serif', 20);
        } else {
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            drawTextFitted(ctx, raw, cx, cyCenter + 12, colW - 24, Math.round(maxValSize * 0.72), '900 "Space Grotesk", sans-serif', 16);
        }
    };

    const kpiAreaH = kpiBottomY - kpiTopY;
    if (statsCount === 0) {
        const midKpiY = kpiTopY + Math.round(kpiAreaH / 2);
        const headlineTxt = focusVoteMode
            ? 'TU ELECCIÓN EN LA JORNADA'
            : (isProclaimed ? 'JUGADOR MÁS VALORADO DEL PARTIDO' : 'ELIGE AL MVP DE ESTA JORNADA');
        ctx.font = '900 22px "Space Grotesk", sans-serif';
        const hw = Math.min(W - 220, ctx.measureText(headlineTxt).width);
        const starR = 10;
        const starTotalW = starR * 2 + 12 + hw;
        const hlStart = midX - starTotalW / 2;

        drawVectorStar(ctx, hlStart + starR, midKpiY - 12, starR, '#ffd700');
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        drawTextFitted(ctx, headlineTxt, hlStart + starR * 2 + 12, midKpiY - 5, W - 220, 22, '900 "Space Grotesk", sans-serif', 14);

        ctx.fillStyle = '#d4af37';
        ctx.textAlign = 'center';
        const subEmpty = focusVoteMode
            ? 'VOTADO POR TI EN ESTA JORNADA   ·   VCVPLAY.COM'
            : (isProclaimed
                ? 'ELEGIDO POR EL CLUB Y LA AFICIÓN   ·   TEMPORADA 2026/2027'
                : `ACIERTO = +${pctMvpVal}% DE BONUS EN TUS PUNTOS   ·   VCVPLAY.COM`);
        drawTextFitted(ctx, subEmpty, midX, midKpiY + 26, W - 180, 16, '800 "Space Grotesk", sans-serif', 11);
    } else if (statsCount <= 3) {
        const colW = (W - 144) / statsCount;
        const maxValSz = statsCount === 1 ? 76 : (statsCount === 2 ? 60 : 48);
        const maxLblSz = statsCount === 1 ? 22 : (statsCount === 2 ? 19 : 17);
        const centerY = Math.max(kpiTopY + 56, kpiBottomY - Math.round(kpiAreaH * 0.43));
        statsToShow.forEach((st, idx) => {
            const cx = 72 + colW * idx + colW / 2;
            drawOpenKpi(st, cx, centerY, colW, maxValSz, maxLblSz);
            if (idx < statsCount - 1) {
                const divX = 72 + colW * (idx + 1);
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.moveTo(divX, Math.max(kpiTopY + 18, centerY - 52));
                ctx.lineTo(divX, kpiBottomY - 18);
                ctx.stroke();
            }
        });
    } else {
        const halfW = (W - 144) / 2;
        const blockTopY = kpiTopY + Math.min(20, Math.round(kpiAreaH * 0.08));
        const effAreaH = kpiBottomY - blockTopY;
        const midRowY = blockTopY + Math.round(effAreaH / 2);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.13)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(72 + 24, midRowY);
        ctx.lineTo(W - 72 - 24, midRowY);
        ctx.moveTo(midX, blockTopY + 10);
        ctx.lineTo(midX, kpiBottomY - 10);
        ctx.stroke();

        const row1Cy = blockTopY + Math.round(effAreaH * 0.25) - 6;
        const row2Cy = blockTopY + Math.round(effAreaH * 0.75) - 6;
        statsToShow.forEach((st, idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const cx = 72 + halfW * col + halfW / 2;
            const cy = row === 0 ? row1Cy : row2Cy;
            drawOpenKpi(st, cx, cy, halfW, 40, 16);
        });
    }

    // CAPA 5: TIRA EDITORIAL DE NOMINADOS EN REJILLA + PIE LIMPIO (Y = 1506..1745)
    ctx.fillStyle = '#d4af37';
    ctx.font = '900 16px "Space Grotesk", sans-serif';
    ctx.textAlign = 'left';
    const nomLabel = 'CANDIDATOS NOMINADOS EN ESTE PARTIDO';
    ctx.fillText(nomLabel, 72, 1520);
    const nomLabelW = ctx.measureText(nomLabel).width;

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(72 + nomLabelW + 18, 1515);
    ctx.lineTo(W - 72, 1515);
    ctx.stroke();

    const listCands = candInfos;
    const nCands = listCands.length || 1;
    const stripW = W - 144;
    const colSlotW = stripW / nCands;
    const nomCenterY = 1606;
    const avR = nCands === 3 ? 43 : 48;
    const targetOfficialStr = (isClubCard && winnerStr) ? winnerStr : (winnerStr || match.mvp_oficial);

    for (let i = 0; i < listCands.length; i++) {
        const cItem = listCands[i];
        const cInf = cItem.info;
        const cImg = candImgs[i];
        const slotCenterX = 72 + colSlotW * i + colSlotW / 2;

        const isOfficialThis = Boolean(isProclaimed && targetOfficialStr && (
            (typeof window.isSameMvpPlayer === 'function')
                ? window.isSameMvpPlayer(cItem.raw, targetOfficialStr)
                : (cItem.raw === targetOfficialStr || (cInf.dorsal && primaryInfo && cInf.dorsal === primaryInfo.dorsal))
        ));
        const isUserVoteThis = Boolean(!isClubCard && myVote && (
            (typeof window.isSameMvpPlayer === 'function')
                ? window.isSameMvpPlayer(cItem.raw, myVote)
                : (myVote === cItem.raw || (cInf.dorsal && window.parseCandInfo(myVote).dorsal === cInf.dorsal))
        ));

        const badgeTxt = isOfficialThis ? 'GANADOR MVP' : (isUserVoteThis ? 'TU VOTO MVP' : 'NOMINADO');
        const badgeCol = isOfficialThis ? '#ffd700' : (isUserVoteThis ? '#d8b4fe' : 'rgba(255, 255, 255, 0.48)');
        const nameTxt = (cInf.dorsal ? '#' + cInf.dorsal + ' ' : '') + cInf.apodo;
        const posTxt = cInf.posicion || cInf.nombre || '';

        const maxAllowedTxtW = colSlotW - (avR * 2 + 28);
        ctx.font = '900 13px "Space Grotesk", sans-serif';
        const w1 = ctx.measureText(badgeTxt).width;
        ctx.font = `900 ${nCands === 3 ? 23 : 27}px "Space Grotesk", sans-serif`;
        const w2 = ctx.measureText(nameTxt).width;
        ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
        const w3 = posTxt ? ctx.measureText(posTxt).width : 0;
        const measuredTxtW = Math.min(maxAllowedTxtW, Math.max(w1, w2, w3, 80));
        const unitTotalW = avR * 2 + 14 + measuredTxtW;

        const cx = Math.round(slotCenterX - unitTotalW / 2 + avR);
        const cy = nomCenterY;

        ctx.save();
        const avGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, avR);
        avGrad.addColorStop(0, isOfficialThis ? 'rgba(212, 175, 55, 0.34)' : (isUserVoteThis ? 'rgba(168, 85, 247, 0.38)' : 'rgba(93, 23, 137, 0.35)'));
        avGrad.addColorStop(1, 'rgba(15, 5, 22, 0.92)');
        ctx.fillStyle = avGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, avR, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, avR - 2, 0, Math.PI * 2);
        ctx.clip();

        if (valcylLogoImg) {
            ctx.save();
            ctx.globalAlpha = 0.20;
            const wmD = (avR - 2) * 1.75;
            drawImageContain(ctx, valcylLogoImg, cx - wmD / 2, cy - wmD / 2, wmD, wmD);
            ctx.restore();
        }
        if (cImg) {
            const boxD = (avR - 1) * 2;
            drawImageContainBottom(ctx, cImg, cx - (avR - 1), cy - (avR - 1), boxD, boxD);
        } else {
            ctx.fillStyle = '#ffffff';
            ctx.font = `900 ${Math.round(avR * 0.72)}px "Space Grotesk", sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillText(cInf.initials, cx, cy + Math.round(avR * 0.24));
        }
        ctx.restore();

        ctx.strokeStyle = isOfficialThis ? '#ffd700' : (isUserVoteThis ? '#c084fc' : 'rgba(255, 255, 255, 0.24)');
        ctx.lineWidth = (isOfficialThis || isUserVoteThis) ? 3 : 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, avR, 0, Math.PI * 2);
        ctx.stroke();

        if (isOfficialThis || isUserVoteThis) {
            const bx = cx + avR * 0.72;
            const by = cy - avR * 0.72;
            ctx.fillStyle = isOfficialThis ? '#ffd700' : '#c084fc';
            ctx.beginPath();
            ctx.arc(bx, by, 14, 0, Math.PI * 2);
            ctx.fill();
            if (isOfficialThis) drawVectorCrown(ctx, bx, by + 1, 14, 10, '#16071f');
            else drawVectorStar(ctx, bx, by, 7, '#16071f');
        }
        ctx.restore();

        const txtX = cx + avR + 14;
        const txtMaxW = (72 + colSlotW * (i + 1) - 8) - txtX;
        ctx.textAlign = 'left';

        ctx.fillStyle = badgeCol;
        drawTextFitted(ctx, badgeTxt, txtX, cy - 22, txtMaxW, 13, '900 "Space Grotesk", sans-serif', 10);

        ctx.fillStyle = '#ffffff';
        drawTextFitted(ctx, nameTxt, txtX, cy + 5, txtMaxW, nCands === 3 ? 23 : 27, '900 "Space Grotesk", sans-serif', 14);

        if (posTxt) {
            ctx.fillStyle = 'rgba(205, 190, 216, 0.74)';
            drawTextFitted(ctx, posTxt, txtX, cy + 29, txtMaxW, 15, '600 "Plus Jakarta Sans", sans-serif', 11);
        }
    }

    drawEditorialFooterCanvas(ctx, W, H, vcvCrest);
}

