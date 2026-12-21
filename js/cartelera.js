// ==================================================================
// RENDERIZADO DE CARTELERA Y TEMPORIZADORES
// ==================================================================

// LOGICA DE RENDERIZADO GLOBAL DE CARTELERA V2
// ------------------------------------------------------------------
window.renderCarteleraHTML = function(data) {
    if (!data || !data.equipos) return;
    if (typeof window.aplicarHorasMvpLocales === 'function') window.aplicarHorasMvpLocales(data);

    nowMs = Date.now();

    // Helper: clave de semana (Lunes 00:00 -> Domingo 23:59) para agrupar la jornada actual frente a la siguiente
    const getJornadaWeekKey = (eq) => {
        if (!eq || !eq.timestamp) return Infinity;
        const d = new Date(Number(eq.timestamp));
        if (isNaN(d.getTime())) return Infinity;
        const day = (d.getDay() + 6) % 7; // Lun=0 ... Dom=6
        return new Date(d.getFullYear(), d.getMonth(), d.getDate() - day).getTime();
    };

    // Helper: determinar si un partido ya se ha jugado, se ha cerrado o han pasado horas desde su inicio
    const isPartidoTerminado = (eq) => {
        if (!eq) return false;
        if (eq.estado === 'CERRADO' || eq.estado === 'FINALIZADO') return true;
        if (eq.oficial_sets && String(eq.oficial_sets).trim() !== '') return true;
        // Si han pasado más de 2.5 horas (150 min) desde el inicio del partido
        if (eq.timestamp && (nowMs - eq.timestamp > 2.5 * 60 * 60 * 1000)) return true;
        return false;
    };

    // Reordenar partidos manteniendo la jornada actual siempre arriba:
    // 1º Semana / jornada actual arriba (primero abiertos/en juego por orden próximo, y debajo los acabados más recientes primero)
    // 2º Debajo, partidos de próximas semanas en orden cronológico
    data.equipos.sort((a, b) => {
        const weekA = getJornadaWeekKey(a);
        const weekB = getJornadaWeekKey(b);
        if (weekA !== weekB) {
            return weekA - weekB;
        }
        const termA = isPartidoTerminado(a);
        const termB = isPartidoTerminado(b);
        if (termA !== termB) {
            return termA ? 1 : -1;
        }
        if (termA && termB) {
            const tsA = Number(a.timestamp) || 0;
            const tsB = Number(b.timestamp) || 0;
            return tsB - tsA;
        }
        const tsA = Number(a.timestamp) || Infinity;
        const tsB = Number(b.timestamp) || Infinity;
        return tsA - tsB;
    });
    
    equiposTotalesInfo = data.equipos;

    let htmlPartidos = ``;
    const normIdaKey = (str) => String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const firstLegByIdMap = {};
    const idaPool = (Array.isArray(data.todos_partidos) && data.todos_partidos.length > 0) ? data.todos_partidos : data.equipos;
    if (Array.isArray(idaPool)) {
        const orderedIda = [...idaPool].sort((a, b) =>
            ((Number(a && a.timestamp) || 0) - (Number(b && b.timestamp) || 0)) ||
            String((a && a.id_partido) || '').localeCompare(String((b && b.id_partido) || ''))
        );
        const firstByPair = {};
        for (const m of orderedIda) {
            if (!m || !m.equipo_local || !m.rival) continue;
            const t1 = normIdaKey(m.equipo_local);
            const t2 = normIdaKey(m.rival);
            if (!t1 || !t2) continue;
            const pairKey = `${normIdaKey(m.categoria)}::${t1 <= t2 ? `${t1}||${t2}` : `${t2}||${t1}`}`;
            if (!firstByPair[pairKey]) {
                firstByPair[pairKey] = m;
            } else if (m.id_partido) {
                firstLegByIdMap[m.id_partido] = firstByPair[pairKey];
            }
        }
    }
    const buildIdaRefHtml = (eq, localTeamName) => {
        if (!eq || !eq.id_partido) return '';
        const firstLeg = firstLegByIdMap[eq.id_partido];
        if (!firstLeg || !firstLeg.oficial_sets || !String(firstLeg.oficial_sets).includes('-')) return '';
        const sParts = String(firstLeg.oficial_sets).split('-');
        const fSetsL = parseInt(sParts[0], 10);
        const fSetsV = parseInt(sParts[1], 10);
        if (isNaN(fSetsL) || isNaN(fSetsV)) return '';

        const fLocalName = (firstLeg.ubicacion === 'LOCAL') ? firstLeg.equipo_local : firstLeg.rival;
        const sameSideAsCard = normIdaKey(fLocalName) === normIdaKey(localTeamName);
        const idaLeftSets = sameSideAsCard ? fSetsL : fSetsV;
        const idaRightSets = sameSideAsCard ? fSetsV : fSetsL;

        const alignedParciales = [];
        if (firstLeg.oficial_parciales && String(firstLeg.oficial_parciales).trim() !== '') {
            const chunks = String(firstLeg.oficial_parciales).split(/\s*,\s*|\s*;\s*/);
            for (const ch of chunks) {
                const nums = ch.split('-');
                if (nums.length === 2) {
                    const p1 = parseInt(nums[0], 10);
                    const p2 = parseInt(nums[1], 10);
                    if (!isNaN(p1) && !isNaN(p2)) {
                        alignedParciales.push(sameSideAsCard ? `${p1}-${p2}` : `${p2}-${p1}`);
                    }
                }
            }
        }
        const parcialesInline = alignedParciales.length > 0
            ? `<span style="opacity:0.38; margin:0 5px;">|</span><span style="opacity:0.85; font-weight:600;">${alignedParciales.join(' · ')}</span>`
            : '';
        return `<div class="ida-ref-mini" title="Resultado en el partido de ida" style="display:inline-flex; align-items:center; justify-content:center; flex-wrap:wrap; gap:2px; padding:4px 11px; border-radius:999px; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); color:var(--text-muted); font-size:0.68rem; line-height:1.2; font-variant-numeric:tabular-nums;"><span style="font-weight:800; color:var(--text-main); opacity:0.82;">Ida ${idaLeftSets}-${idaRightSets}</span>${parcialesInline}</div>`;
    };

    let equiposPermitidos = 0;
    let equiposCerrados = 0;
    nowMs = Date.now();
    data.equipos.forEach(eq => {
        if ((eq.permitido || window.isGuestMode) && eq.visibilidad === "MOSTRAR") {
            equiposPermitidos++;
            
            let isPredicted = false;
            let pSets = "", pPts = "", pSig = "";
            let ptsText = "", formStr = "";
            let savedLocalName = "", savedVisitName = "", formattedSets = "";
            
            if (data.predicciones_usuario && data.predicciones_usuario[eq.id_partido]) {
                isPredicted = true;
                pSets = data.predicciones_usuario[eq.id_partido].sets || "";
                pPts = data.predicciones_usuario[eq.id_partido].puntos || "";
                pSig = data.predicciones_usuario[eq.id_partido].signo || "";
                savedLocalName = (eq.ubicacion === 'LOCAL') ? eq.equipo_local : eq.rival;
                savedVisitName = (eq.ubicacion === 'LOCAL') ? eq.rival : eq.equipo_local;
                let winnerName = "";
                if (pSig.toLowerCase().includes('a favor')) winnerName = savedLocalName;
                else if (pSig.toLowerCase().includes('en contra')) winnerName = savedVisitName;
                formStr = winnerName ? `(+${pPts} pts para ${winnerName})` : `(${pPts} pts)`;
                if(pPts == 0) formStr = `(0 pts)`;
                formattedSets = String(pSets).replace('-', ' - ');
            }
            let valJornada = String(eq.jornada_eq || "").trim();
            let infoJornadaEq = "";
            if(valJornada) {
                infoJornadaEq = isNaN(valJornada) ? ` <span style="font-size:0.9rem; color:#666; font-weight:normal;">(${valJornada})</span>` : ` <span style="font-size:0.9rem; color:#666; font-weight:normal;">(Jornada ${valJornada})</span>`;
            }
            
            let iconoLoc = eq.ubicacion === "CASA" ? "🏠" : (eq.ubicacion === "FUERA" ? "✈️" : "");
            let streamIcon = eq.streaming ? ` <a href="${eq.streaming}" target="_blank" style="margin-left:8px; display:inline-block; vertical-align:middle;" title="Ver Streaming Oficial"><img loading="lazy" src="files/images/play_icon.png" style="width:16px; height:16px; display:block;"></a>` : "";
            let infoLocFecha = (iconoLoc || eq.timestamp) ? `<div style="font-size:0.9rem; color:#555; margin-bottom:4px; font-weight:bold;">${iconoLoc} ${formatFecha(eq.timestamp)}${streamIcon}</div>` : (streamIcon ? `<div style="margin-bottom:4px;">${streamIcon}</div>` : "");
            
            let categoryHtml = getCategoryHTML(eq.categoria);
            let destacadoHtml = "";

            if (eq.estado === "ABIERTO" || eq.estado === "CERRADO" || eq.estado === "FINALIZADO") {
                let fechaFormateada = window.formatMatchDate ? window.formatMatchDate(eq.timestamp) : (eq.timestamp ? new Date(eq.timestamp).toLocaleString() : "Por confirmar");

                let localTeamName = (eq.ubicacion === 'LOCAL') ? eq.equipo_local : eq.rival;
                let visitTeamName = (eq.ubicacion === 'LOCAL') ? eq.rival : eq.equipo_local;
                
                let abrevLocalRaw = (eq.ubicacion === 'LOCAL') ? eq.abrev_local : eq.abrev_rival;
                let abrevVisitRaw = (eq.ubicacion === 'LOCAL') ? eq.abrev_rival : eq.abrev_local;
                
                let localAbrev = (abrevLocalRaw || localTeamName.substring(0,3)).toUpperCase();
                let visitAbrev = (abrevVisitRaw || visitTeamName.substring(0,3)).toUpperCase();

                let safeLocalName = (window.getEscudoSlug ? window.getEscudoSlug(localTeamName) : localTeamName.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, ''));
                let safeVisitName = (window.getEscudoSlug ? window.getEscudoSlug(visitTeamName) : visitTeamName.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, ''));
                let idaSubHtml = buildIdaRefHtml(eq, localTeamName);
                let localLogo = `<picture><source srcset="files/images/escudos/${safeLocalName}.webp?v=20261216_v1" type="image/webp"><img loading="lazy" src="files/images/escudos/${safeLocalName}.png?v=20261216_v1" alt="${localTeamName}" onload="this.parentNode.parentNode.style.border='none'; this.parentNode.parentNode.style.background='transparent';" onerror="this.onerror=null; this.parentNode.outerHTML='<span style=\\'font-weight:900; font-size: 1.2rem;\\'>${localAbrev}</span>';" style="width:100%; height:100%; object-fit:contain;"></picture>`;
                let visitLogo = `<picture><source srcset="files/images/escudos/${safeVisitName}.webp?v=20261216_v1" type="image/webp"><img loading="lazy" src="files/images/escudos/${safeVisitName}.png?v=20261216_v1" alt="${visitTeamName}" onload="this.parentNode.parentNode.style.border='none'; this.parentNode.parentNode.style.background='transparent';" onerror="this.onerror=null; this.parentNode.outerHTML='<span style=\\'font-weight:900; font-size: 1.2rem;\\'>${visitAbrev}</span>';" style="width:100%; height:100%; object-fit:contain;"></picture>`;
                
                
                let btnStreaming = (typeof window.buildStreamingBtnHtml === 'function')
                    ? window.buildStreamingBtnHtml(eq)
                    : (eq.streaming
                        ? `<a href="${eq.streaming}" target="_blank" class="btn-streaming-v2 active" style="text-decoration:none;"><i data-lucide="play" style="width:14px;height:14px;"></i> Streaming</a>`
                        : `<button class="btn-streaming-v2 disabled" disabled><i data-lucide="play-square" style="width:14px;height:14px;"></i> Sin enlace</button>`);

                let catFilename = eq.categoria + ".svg";
                let catLower = (eq.categoria || "").toLowerCase();
                let isFvcl = false;
                if (catLower.includes("sm2") || catLower.includes("superliga 2")) catFilename = "SM2.svg";
                else if (catLower.includes("primera") && catLower.includes("masc")) catFilename = "1DIV_MASC.svg";
                else if (catLower.includes("1") && catLower.includes("masc")) catFilename = "1DIV_MASC.svg";
                else if (catLower.includes("primera") && catLower.includes("fem")) catFilename = "1DIV_FEM.svg";
                else if (catLower.includes("1") && catLower.includes("fem")) catFilename = "1DIV_FEM.svg";
                else if (catLower.includes("segunda") || catLower.includes("2")) {
                    catFilename = "fvcl.png";
                    isFvcl = true;
                }

                let shortCat = window.getShortCategory ? window.getShortCategory(eq.categoria) : (eq.categoria || "").toUpperCase();
                let cleanPab = window.cleanPabellon ? window.cleanPabellon(eq.pabellon) : (eq.pabellon || "");
                let curHeaderStyle = window.getCardHeaderStyle ? window.getCardHeaderStyle() : 'opt1';

                let catLogoHtml = "";
                if (isFvcl) {
                    catLogoHtml = `
                        <div style="display: flex; align-items: center; gap: 6px;">
                            <img loading="lazy" src="files/images/${catFilename}?v=20261108_v1" style="height: 24px; width: auto;" alt="FVCL" onerror="this.style.display='none'">
                            <span style="color: var(--secondary-color); font-weight: 800; font-size:0.75rem; white-space:nowrap;">
                              ${shortCat}
                            </span>
                        </div>`;
                } else {
                    catLogoHtml = `
                        <div style="display: flex; align-items: center; gap: 6px;">
                            <img loading="lazy" src="files/images/logo_esvoley.svg" style="height: 35px; width: auto;" alt="EsVoley" onerror="this.style.display='none'">
                            <img loading="lazy" src="files/images/${catFilename}?v=20261108_v1" style="height: 35px; width: auto;" alt="${eq.categoria}" onerror="this.style.display='none'; this.nextElementSibling.style.display='inline-block'; this.previousElementSibling.style.display='none';">
                            <span style="color: var(--secondary-color); font-weight: 800; font-size:0.75rem; display: none;">
                              ${shortCat}
                            </span>
                        </div>`;
                }

                // MVP VALCYL: Calcular bloque para mostrar en cartelera (tanto en partidos cerrados como si ya se han subido nominados/programado)
                let catL = (eq.categoria || '').toLowerCase();
                let isSuperliga = catL.includes('sm2') || catL.includes('superliga');
                let mvpCands = Array.isArray(eq.mvp_candidatos) ? eq.mvp_candidatos.filter(Boolean) : [];
                let myMvpVote = (window.appData && window.appData.mvp_votos) ? window.appData.mvp_votos[eq.id_partido] : null;
                let mvpOficial = eq.mvp_oficial || '';
                let mvpHtml = '';
                let isMvpVisible = eq.mvp_visible !== false && eq.mvp_visible !== 'OCULTAR';
                let pubTs = eq.mvp_publicacion_ts ? parseInt(eq.mvp_publicacion_ts) : 0;
                let cierreTs = eq.mvp_cierre_votacion_ts ? parseInt(eq.mvp_cierre_votacion_ts) : 0;
                let nowMs = Date.now();

                // Fallbacks si falta alguno pero el otro existe
                if (!cierreTs && pubTs > 0) {
                    cierreTs = pubTs - 3 * 3600000;
                }
                if (!pubTs && cierreTs > 0) {
                    let d15 = new Date(cierreTs);
                    d15.setHours(15, 0, 0, 0);
                    pubTs = d15.getTime();
                }

                let isVotingClosed = (cierreTs > 0 && nowMs >= cierreTs) || Boolean(mvpOficial && (pubTs <= 0 || nowMs >= pubTs));
                let isWinnerPublished = Boolean(mvpOficial) && (pubTs <= 0 || nowMs >= pubTs);

                if (isSuperliga && isMvpVisible && (pubTs > 0 || cierreTs > 0 || mvpCands.length >= 2 || mvpOficial)) {
                    if (isWinnerPublished) {
                        // 1. Ganador Oficial proclamado y publicado
                        let oInfo = (typeof window.parseCandInfo === 'function') ? window.parseCandInfo(mvpOficial) : { apodo: mvpOficial, photoSrc: '', initials: 'VC' };
                        let winnerThumbStyle = (typeof window.getJugadorThumbStyle === 'function') ? window.getJugadorThumbStyle(oInfo.dorsal) : '';
                        let myVoteNote = myMvpVote ? `<div style="font-size:0.68rem; color:var(--text-muted); margin-top:3px; word-break:break-word;">Tu voto en la jornada: <strong style="color:var(--text-main);">${(typeof window.parseCandInfo === 'function') ? window.parseCandInfo(myMvpVote).apodo : myMvpVote}</strong></div>` : '';

                        mvpHtml = `
                        <div class="mvp-winner-proclaimed-card" style="background: linear-gradient(135deg, rgba(212, 175, 55, 0.2), rgba(93, 23, 137, 0.25)); border: 1.5px solid var(--secondary-color); border-radius: 14px; padding: 10px 12px; margin-top: 12px; box-shadow: 0 4px 18px rgba(212, 175, 55, 0.25); display: flex; flex-direction: column; gap: 8px; width: 100%; box-sizing: border-box; min-width: 0;">
                            <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; min-width: 0;">
                                <div style="display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1 1 auto; overflow: hidden;">
                                    <div class="mvp-photo-wrapper mvp-winner-photo" style="position: relative; width: 58px; height: 58px; min-width: 58px; min-height: 58px; aspect-ratio: 1 / 1; border-radius: 10px; flex-shrink: 0; border: 2px solid var(--secondary-color); box-shadow: 0 0 12px rgba(212, 175, 55, 0.45); overflow: hidden; display: flex; align-items: flex-end; justify-content: center; background: radial-gradient(circle at 50% 80%, rgba(212, 175, 55, 0.25) 0%, rgba(93, 23, 137, 0.4) 60%, rgba(17, 5, 25, 0.9) 100%);">
                                        <img loading="lazy" src="${oInfo.photoSrc}" alt="${oInfo.apodo}" class="mvp-photo-img" style="width: 100%; height: 100%; object-fit: contain; object-position: bottom center; ${winnerThumbStyle}" onerror="this.onerror=null; this.outerHTML='<span style=\'font-weight:900; font-size:1.15rem; color:var(--secondary-color);\'>${oInfo.initials}</span>';">
                                    </div>
                                    <div style="min-width: 0; flex: 1 1 auto; overflow: hidden;">
                                        <div style="font-size: 0.68rem; font-weight: 800; color:var(--secondary-color); text-transform: uppercase; letter-spacing: 0.5px; display: flex; align-items: center; gap: 5px; margin-bottom: 2px;">
                                            <span>👑 MVP VALCYL</span>
                                            <button type="button" onclick="window.mostrarInfoBonusMvp(event)" title="Información sobre la bonificación y elección del MVP" style="background: rgba(212,175,55,0.2); border: 1px solid var(--secondary-color); color: var(--secondary-color); width: 16px; height: 16px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 0.65rem; font-weight: 900; cursor: pointer; padding: 0; line-height: 1; flex-shrink: 0;">
                                                ?
                                            </button>
                                        </div>
                                        <div style="font-size: clamp(0.92rem, 3.5vw, 1.05rem); font-weight: 900; color: #fff; display: flex; align-items: center; gap: 5px; flex-wrap: wrap; line-height: 1.2;">
                                            <span style="word-break: break-word;">${oInfo.dorsal ? '#' + oInfo.dorsal + ' ' : ''}${oInfo.apodo}</span>
                                            ${oInfo.posicion ? `<span style="font-size:0.7rem; color:var(--text-muted); font-weight:600; background:rgba(255,255,255,0.08); padding:1px 5px; border-radius:4px; flex-shrink: 0;">${oInfo.posicion}</span>` : ''}
                                        </div>
                                        ${(function() {
                                            let statsList = Array.isArray(eq.mvp_stats) ? eq.mvp_stats.filter(Boolean) : [];
                                            if (statsList.length === 0) return '';
                                            let badges = statsList.map(st => `
                                                <span style="display:inline-flex; align-items:center; gap:3px; font-size:0.68rem; font-weight:700; color:#fff; background:rgba(0,0,0,0.4); border:1px solid rgba(212,175,55,0.35); padding:2px 6px; border-radius:6px; max-width: 100%; word-break: break-word;">
                                                    <span style="color:var(--secondary-color); flex-shrink:0;">⚡</span> <span>${st}</span>
                                                </span>
                                            `).join('');
                                            return `<div style="display:flex; flex-wrap:wrap; gap:4px; margin-top:5px;">${badges}</div>`;
                                        })()}
                                        ${myVoteNote}
                                    </div>
                                </div>
                                <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; flex-shrink: 0;">
                                    <div style="font-size: 1.5rem; line-height: 1; filter: drop-shadow(0 0 8px rgba(212,175,55,0.7));">
                                        🏆
                                    </div>
                                    <button type="button" onclick="window.abrirModalCompartirMVP('${eq.id_partido}')" title="Compartir MVP" aria-label="Compartir MVP" style="background: rgba(212,175,55,0.18); border: 1px solid var(--secondary-color); color: var(--secondary-color); border-radius: 8px; width: 28px; height: 28px; padding: 0; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: all 0.2s ease; flex-shrink: 0;">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/></svg>
                                    </button>
                                </div>
                            </div>
                        </div>`;
                    } else if (!isVotingClosed) {
                        // 2. Votación ABIERTA (cuenta atrás hasta el cierre de votaciones, por defecto 12:00)
                        let isLastHourCard = (!myMvpVote && cierreTs > 0 && (cierreTs - nowMs <= 3600000) && (cierreTs - nowMs > 0));
                        let cardBg = isLastHourCard ? 'rgba(239, 68, 68, 0.12)' : 'rgba(212, 175, 55, 0.08)';
                        let cardBorder = isLastHourCard ? '1.5px solid rgba(239, 68, 68, 0.5)' : '1px solid rgba(212, 175, 55, 0.35)';
                        let labelColor = isLastHourCard ? '#f87171' : 'var(--secondary-color)';
                        let labelText = isLastHourCard ? '⚠️ ¡ÚLTIMA HORA (Queda 1h)!' : '👑 MVP VALCYL:';
                        let subLabelText = isLastHourCard ? 'Cierra en' : 'Votación abierta · Cierra en';

                        let widgetHtml = (mvpCands.length >= 2 && mvpCands.length <= 3 && typeof window.renderMvpWidgetContent === 'function') 
                            ? `<div id="mvp-widget-${eq.id_partido}" style="margin-top: 10px; width: 100%;">${window.renderMvpWidgetContent(eq.id_partido, mvpCands, myMvpVote, false)}</div>` 
                            : '';
                        mvpHtml = `
                        <div class="reloj-mvp-card" style="background: ${cardBg}; border: ${cardBorder}; border-radius: 8px; padding: 6px 10px; margin-top: 8px; display: flex; align-items: center; justify-content: space-between; gap: 8px;">
                            <div style="display: flex; align-items: center; gap: 6px; font-size: 0.72rem; color: var(--text-muted); flex-wrap: wrap;">
                                <span style="color: ${labelColor}; font-weight: 800;">${labelText}</span>
                                <span>${subLabelText}</span>
                                <span class="reloj-mvp" data-target="${cierreTs}" data-type="cierre" style="font-size: 0.75rem; font-weight: 800; color: ${labelColor}; font-family: 'Space Grotesk', monospace;">...</span>
                                ${isLastHourCard ? '<span style="color: #facc15; font-weight: 800; margin-left: 2px;">· ¡Aún no has votado!</span>' : ''}
                            </div>
                            <span style="font-size: 0.85rem; opacity: 0.9;" title="${isLastHourCard ? 'Última hora para votar' : 'Votación abierta'}">${isLastHourCard ? '⏳' : '🗳️'}</span>
                        </div>
                        ${widgetHtml}`;
                    } else {
                        // 3. Votación CERRADA, pero ganador aún no desvelado (entre las 12:00 y las 15:00 o pendiente de publicación por admin)
                        let widgetHtml = (mvpCands.length >= 2 && mvpCands.length <= 3 && typeof window.renderMvpWidgetContent === 'function') 
                            ? `<div id="mvp-widget-${eq.id_partido}" style="margin-top: 10px; width: 100%;">${window.renderMvpWidgetContent(eq.id_partido, mvpCands, myMvpVote, true)}</div>` 
                            : '';
                        
                        let clockOrPendingHtml = '';
                        if (pubTs > 0 && nowMs < pubTs) {
                            clockOrPendingHtml = `
                            <div class="reloj-mvp-card" style="background: rgba(212, 175, 55, 0.08); border: 1px solid rgba(212, 175, 55, 0.35); border-radius: 8px; padding: 6px 10px; margin-top: 8px; display: flex; align-items: center; justify-content: space-between; gap: 8px;">
                                <div style="display: flex; align-items: center; gap: 6px; font-size: 0.72rem; color: var(--text-muted); flex-wrap: wrap;">
                                    <span style="color: #e67e22; font-weight: 800;">🔒 Votación cerrada:</span>
                                    <span>El ganador se revela en</span>
                                    <span class="reloj-mvp" data-target="${pubTs}" data-type="publicacion" style="font-size: 0.75rem; font-weight: 800; color: var(--secondary-color); font-family: 'Space Grotesk', monospace;">...</span>
                                </div>
                                <span style="font-size: 0.85rem; opacity: 0.8;" title="Ganador programado">⏳</span>
                            </div>`;
                        } else {
                            clockOrPendingHtml = `
                            <div style="background: rgba(212, 175, 55, 0.08); border: 1px solid rgba(212, 175, 55, 0.35); border-radius: 8px; padding: 6px 10px; margin-top: 8px; display: flex; align-items: center; justify-content: space-between; gap: 8px;">
                                <div style="display: flex; align-items: center; gap: 6px; font-size: 0.72rem; color: var(--text-muted); flex-wrap: wrap;">
                                    <span style="color: #e67e22; font-weight: 800;">🔒 Votación cerrada:</span>
                                    <span style="color: #fff; font-weight: 700;">El ganador se publicará en breves</span>
                                </div>
                                <span style="font-size: 0.85rem; opacity: 0.8;">📢</span>
                            </div>`;
                        }
                        mvpHtml = `${clockOrPendingHtml}${widgetHtml}`;
                    }
                }
                
                let isPartidoFinalizado = eq.estado === "CERRADO" || eq.estado === "FINALIZADO" || (eq.oficial_sets && String(eq.oficial_sets).trim() !== "");
                if (isPartidoFinalizado) {
                    let miPronSets = isPredicted ? (pSets || '-').replace('-', ' - ') : (window.isGuestMode ? 'Solo lectura' : 'Sin datos');
                    let miPronDetalle = window.isGuestMode ? '<span>Modo Invitado</span>' : 'Sin predicción';
                    if (isPredicted) {
                        let isWinnerLocal = pSig.toLowerCase().includes('a favor');
                        let isWinnerVisit = pSig.toLowerCase().includes('en contra');
                        let winnerSafe = isWinnerLocal ? safeLocalName : (isWinnerVisit ? safeVisitName : '');
                        let winnerAbrev = isWinnerLocal ? localAbrev : (isWinnerVisit ? visitAbrev : '');

                        if (pPts == 0) {
                            miPronDetalle = `<span>Empate en puntos (0 pts)</span>`;
                        } else if (winnerSafe) {
                            miPronDetalle = `
                            <div style="display:inline-flex; align-items:center; justify-content:center; gap:6px;">
                                <span>+${pPts} pts</span>
                                <picture style="display:inline-flex; vertical-align:middle;">
                                    <source srcset="files/images/escudos/${winnerSafe}.webp?v=20261216_v1" type="image/webp">
                                    <img loading="lazy" src="files/images/escudos/${winnerSafe}.png?v=20261216_v1" alt="" onerror="this.onerror=null; this.parentNode.outerHTML='<span style=\'font-weight:800; font-size:0.75rem;\'>${winnerAbrev}</span>';" style="width:22px; height:22px; object-fit:contain;">
                                </picture>
                            </div>`;
                        } else {
                            miPronDetalle = `<span>Dif: ${pPts} pts</span>`;
                        }
                    }

                    // Puntuación oficial de sets
                    let setsL = 0;
                    let setsV = 0;
                    let hasOfficialSets = false;
                    if (eq.oficial_sets && String(eq.oficial_sets).includes('-')) {
                        let parts = String(eq.oficial_sets).split('-');
                        setsL = parseInt(parts[0]) || 0;
                        setsV = parseInt(parts[1]) || 0;
                        hasOfficialSets = true;
                    }

                    let localGana = setsL > setsV;
                    let visitGana = setsV > setsL;

                    let isDerby = (typeof window.isMatchDerbyForUser === 'function')
                        ? window.isMatchDerbyForUser(eq, window.appData)
                        : Boolean(eq.es_derby);
                    let isVcvLocal = (eq.ubicacion === 'LOCAL');
                    let isVcvWin = (isVcvLocal && localGana) || (!isVcvLocal && visitGana);

                    let outcomeBadge = "";
                    let cardBorderHighlight = "";

                    if (hasOfficialSets) {
                        if (isDerby) {
                            let winnerAbrev = localGana ? localAbrev : (visitGana ? visitAbrev : '');
                            outcomeBadge = winnerAbrev
                                ? `<span style="background: rgba(212, 175, 55, 0.16); color: var(--vcv-dorado); border: 1px solid rgba(212, 175, 55, 0.45); padding: 3px 8px; border-radius: 6px; font-size: 0.7rem; font-weight: 800; display: inline-flex; align-items: center; gap: 4px;"><i data-lucide="trophy" style="width:12px;height:12px;"></i> GANA ${winnerAbrev}</span>`
                                : `<span style="background: rgba(212, 175, 55, 0.16); color: var(--vcv-dorado); border: 1px solid rgba(212, 175, 55, 0.45); padding: 3px 8px; border-radius: 6px; font-size: 0.7rem; font-weight: 800; display: inline-flex; align-items: center; gap: 4px;">DERBY</span>`;
                            cardBorderHighlight = 'border-left: 4px solid var(--vcv-dorado); border-color: var(--secondary-color); box-shadow: 0 0 20px rgba(212, 175, 55, 0.3);';
                        } else {
                            outcomeBadge = isVcvWin
                                ? `<span style="background: rgba(46, 204, 113, 0.16); color: #2ecc71; border: 1px solid rgba(46, 204, 113, 0.35); padding: 3px 8px; border-radius: 6px; font-size: 0.7rem; font-weight: 800; display: inline-flex; align-items: center; gap: 4px;"><i data-lucide="check" style="width:12px;height:12px;"></i> VICTORIA</span>`
                                : `<span style="background: rgba(231, 76, 60, 0.16); color: #e74c3c; border: 1px solid rgba(231, 76, 60, 0.35); padding: 3px 8px; border-radius: 6px; font-size: 0.7rem; font-weight: 800; display: inline-flex; align-items: center; gap: 4px;">DERROTA</span>`;
                            cardBorderHighlight = isVcvWin
                                ? 'border-left: 4px solid #2ecc71;'
                                : 'border-left: 4px solid rgba(231, 76, 60, 0.5);';
                        }
                    } else {
                        outcomeBadge = `<span style="background: rgba(255, 255, 255, 0.08); color: var(--text-muted); border: 1px solid rgba(255, 255, 255, 0.2); padding: 3px 8px; border-radius: 6px; font-size: 0.7rem; font-weight: 800; display: inline-flex; align-items: center; gap: 4px;">CERRADO</span>`;
                        if (isDerby) cardBorderHighlight = 'border-color: var(--secondary-color); box-shadow: 0 0 20px rgba(212, 175, 55, 0.4);';
                    }

                    // Parciales formateados con chips elegantes y Total de Puntos
                    let parcialesHtml = "";
                    if (eq.oficial_parciales && String(eq.oficial_parciales).trim() !== "") {
                        let rawChips = String(eq.oficial_parciales).split(/\s*,\s*|\s*;\s*/);
                        let totalPtsL = 0;
                        let totalPtsV = 0;
                        let validSetsCount = 0;

                        let chipsHtml = rawChips.map((pStr, idx) => {
                            let pParts = pStr.trim().split('-');
                            if (pParts.length === 2) {
                                let pL = parseInt(pParts[0]);
                                let pV = parseInt(pParts[1]);
                                if (!isNaN(pL) && !isNaN(pV)) {
                                    totalPtsL += pL;
                                    totalPtsV += pV;
                                    validSetsCount++;
                                }
                                let colL = pL > pV ? 'color: var(--vcv-dorado); font-weight: 800;' : 'color: var(--text-muted); font-weight: 600;';
                                let colV = pV > pL ? 'color: var(--vcv-dorado); font-weight: 800;' : 'color: var(--text-muted); font-weight: 600;';
                                return `<span title="Set ${idx+1}" style="display:inline-flex; align-items:center; gap:3px; padding:3px 7px; border-radius:6px; background:rgba(255,255,255,0.06); font-size:0.75rem; border:1px solid rgba(255,255,255,0.09);">
                                    <span style="${colL}">${pL}</span>
                                    <span style="color:var(--text-muted); opacity:0.6; font-size:0.65rem;">-</span>
                                    <span style="${colV}">${pV}</span>
                                </span>`;
                            }
                            return `<span style="padding:2px 6px; border-radius:6px; background:rgba(255,255,255,0.05); font-size:0.75rem; color:var(--text-muted);">${pStr}</span>`;
                        }).join('');

                        let totalBadgeHtml = "";
                        if (validSetsCount > 0) {
                            let diffOficial = Math.abs(totalPtsL - totalPtsV);
                            let ganadorPuntosAbrev = totalPtsL > totalPtsV ? localAbrev : (totalPtsV > totalPtsL ? visitAbrev : '');
                            let difLabel = diffOficial === 0 ? 'Empate' : `+${diffOficial}${ganadorPuntosAbrev ? ' ' + ganadorPuntosAbrev : ''}`;
                            
                            totalBadgeHtml = `
                            <span title="Puntos totales oficiales del partido y diferencia final para comparar con tu pronóstico" style="display:inline-flex; align-items:center; gap:5px; padding:3px 8px; border-radius:6px; background:rgba(212,175,55,0.12); border:1px solid rgba(212,175,55,0.35); font-size:0.75rem; font-weight:800; color:var(--text-main); ">
                                <span style="color:var(--vcv-dorado); font-size:0.68rem; text-transform:uppercase; letter-spacing:0.5px;">Total Puntos:</span>
                                <span style="${totalPtsL > totalPtsV ? 'color:var(--vcv-dorado); font-weight:900;' : 'color:var(--text-muted);'}">${totalPtsL}</span>
                                <span style="color:var(--text-muted); opacity:0.6; font-size:0.65rem;">-</span>
                                <span style="${totalPtsV > totalPtsL ? 'color:var(--vcv-dorado); font-weight:900;' : 'color:var(--text-muted);'}">${totalPtsV}</span>
                                <span style="color:var(--vcv-dorado); font-size:0.72rem; font-weight:900;">(${difLabel})</span>
                            </span>`;
                        }

                        parcialesHtml = `
                        <div style="margin-top:12px; padding-top:10px; border-top:1px dashed var(--border-color); display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; text-align:center;">
                            <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:6px;">
                                <span style="font-size:0.7rem; color:var(--text-muted); font-weight:700; text-transform:uppercase; letter-spacing:0.5px; margin-right:2px;">Parciales:</span>
                                ${chipsHtml}
                            </div>
                            ${totalBadgeHtml ? `<div>${totalBadgeHtml}</div>` : ''}
                        </div>`;
                    }

                    // Tu Pronóstico: Banner integrado y estilizado
                    let tuPronosticoBannerHtml = window.isGuestMode ? `
                        <div style="margin-top:10px; padding:8px 12px; background:rgba(212,175,55,0.08); border:1px dashed rgba(212,175,55,0.35); border-radius:10px; display:flex; align-items:center; justify-content:space-between; gap:8px;">
                            <div style="font-size:0.75rem; color:var(--secondary-color); font-weight:800;">
                                🔒 Modo Invitado
                            </div>
                            <div style="font-size:0.72rem; color:var(--text-muted);">
                                Regístrate para guardar pronósticos
                            </div>
                        </div>` : `
                        <div style="margin-top:10px; padding:9px 12px; background:${isPredicted ? 'rgba(16, 185, 129, 0.08)' : 'rgba(255,255,255,0.03)'}; border:1px solid ${isPredicted ? 'rgba(16, 185, 129, 0.35)' : 'var(--border-color)'}; border-radius:10px; display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
                            <div style="display:flex; align-items:center; gap:6px;">
                                <i data-lucide="${isPredicted ? 'check-circle-2' : 'help-circle'}" style="width:14px; height:14px; color:${isPredicted ? 'var(--success)' : 'var(--text-muted)'}; flex-shrink:0;"></i>
                                <span style="font-size:0.68rem; font-weight:800; color:${isPredicted ? 'var(--success)' : 'var(--text-muted)'}; text-transform:uppercase; letter-spacing:0.5px;">Tu Pronóstico:</span>
                                <span style="font-size:1.05rem; font-weight:900; color:${isPredicted ? 'var(--text-main)' : 'var(--text-muted)'}; font-family:'Space Grotesk', sans-serif;">${miPronSets}</span>
                            </div>
                            <div style="font-size:0.75rem; color:var(--text-main); font-weight:700; margin-left:auto;">
                                ${miPronDetalle}
                            </div>
                        </div>`;

                    const safeActaUrl = (eq.acta && /^https?:\/\//i.test(String(eq.acta).trim()))
                        ? String(eq.acta).trim().replace(/"/g, '&quot;')
                        : '';
                    let btnActaHtml = safeActaUrl ? `
                    <a href="${safeActaUrl}" target="_blank" rel="noopener noreferrer" title="Ver Acta Oficial del partido" class="btn-acta-v2" onclick="event.stopPropagation();">
                        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                        <span>Acta</span>
                    </a>` : '';

                    const safeStatsUrl = (eq.stats_url && /^https?:\/\//i.test(String(eq.stats_url).trim()))
                        ? String(eq.stats_url).trim().replace(/"/g, '&quot;')
                        : '';
                    let btnStatsHtml = safeStatsUrl ? `
                    <a href="${safeStatsUrl}" target="_blank" rel="noopener noreferrer" title="Ver Estadísticas Oficiales del partido (Federación)" class="btn-stats-v2" onclick="event.stopPropagation();">
                        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>
                        <span>Estadísticas</span>
                    </a>` : '';

                    let btnShareHtml = `
                    <button onclick="window.abrirModalCompartirPartido('${eq.id_partido}')" title="Compartir este partido" style="background:transparent; border:none; color:#c794ce; width:26px; height:26px; min-width:26px; display:inline-flex; align-items:center; justify-content:center; cursor:pointer; padding:0; flex-shrink:0; opacity:0.85; transition:all 0.2s ease;" onmouseover="this.style.opacity='1'; this.style.transform='scale(1.15)';" onmouseout="this.style.opacity='0.85'; this.style.transform='none';">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/></svg>
                    </button>`;

                    let headerStripHtml = `
                    <div class="match-header-strip-v2 opt4-header" style="display:flex; flex-direction:column; gap:5px; width:100%; margin-bottom:12px; padding-bottom:8px; border-bottom:1px solid var(--border-color);">
                        <div style="display:flex; justify-content:space-between; align-items:center; width:100%; gap:8px;">
                            <div style="display:flex; align-items:center; gap:6px; min-width:0;">
                                ${catLogoHtml}
                            </div>
                            <div style="display:flex; align-items:center; justify-content:flex-end; gap:8px; margin-left:auto; flex-shrink:0;">
                                ${btnShareHtml}
                                <div style="text-align: right; color:var(--text-muted); font-size:0.78rem; white-space:nowrap;">
                                    <i data-lucide="calendar" style="width: 12px; height: 12px; display: inline-block; vertical-align: middle; margin-top:-2px; flex-shrink:0;"></i> ${fechaFormateada}
                                </div>
                            </div>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; width:100%; gap:8px; font-size:0.73rem;">
                            <div style="display:flex; align-items:center; gap:6px; flex-shrink:0; flex-wrap:wrap;">
                                ${outcomeBadge}
                                ${isDerby ? `<div style="background:linear-gradient(90deg, #b06000, #d4af37); color:#fff; padding:2px 7px; border-radius:6px; font-size:0.68rem; font-weight:900; display:inline-flex; align-items:center; gap:4px; box-shadow: 0 2px 6px rgba(212, 175, 55, 0.4);">🔥 DERBY <span onclick="document.getElementById('infoDerbyModal').style.display='flex'; event.stopPropagation();" style="display:flex; align-items:center; justify-content:center; width:14px; height:14px; background:rgba(255,255,255,0.2); border-radius:50%; cursor:pointer;"><svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><circle cx="12" cy="17" r="0.5"/><circle cx="12" cy="12" r="10"/></svg></span></div>` : ''}
                            </div>
                            ${cleanPab ? `
                            <div style="color:var(--text-muted); text-align:right; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0; flex:1; margin-left:auto;" title="${cleanPab}">
                                <i data-lucide="map-pin" style="width: 11px; height: 11px; display: inline-block; vertical-align: middle; margin-top:-2px; opacity:0.8;"></i> <span>${cleanPab}</span>
                            </div>` : ''}
                        </div>
                    </div>`;

                    htmlPartidos += `
                    <div class="vcv-card-v2" id="card-v2-${eq.id_partido}"  data-category="${eq.categoria}" style="padding: 16px; margin-bottom: 12px; ${cardBorderHighlight}">
                        ${headerStripHtml}

                        <div class="teams-versus-container-v2" style="margin-bottom: 12px;">
                            <div class="team-box-v2">
                                <div class="team-avatar-v2">${localLogo}</div>
                                <span class="team-name-v2" title="${window.vcvEsc(localTeamName)}" style="${hasOfficialSets && localGana ? 'font-weight:900; color:var(--text-main);' : ''}">${window.vcvEsc(window.formatTeamShort(localTeamName))}</span>
                                <span class="team-role-v2" style="color: var(--success); font-weight:800;">🏠 LOCAL</span>
                                ${isDerby && localGana ? '<span class="derby-win-pill">🏆 GANA</span>' : ''}
                            </div>
                            <div class="vs-divider-v2" style="display:flex; flex-direction:column; align-items:center; gap:3px; min-width:85px;">
                                <div style="font-size: 0.68rem; color:var(--vcv-dorado); font-weight:800; text-transform:uppercase; letter-spacing:0.5px; opacity:0.52;">
                                    J. ${eq.jornada_eq || '-'}
                                </div>
                                ${hasOfficialSets ? `
                                <div style="display:flex; align-items:center; gap:6px;">
                                    <span style="font-size:1.85rem; font-weight:900; color:${localGana ? 'var(--vcv-dorado)' : 'var(--text-muted)'}; line-height:1; font-family:'Space Grotesk', sans-serif;">${setsL}</span>
                                    <span style="font-size:1.1rem; font-weight:800; color:var(--text-muted); opacity:0.6;">-</span>
                                    <span style="font-size:1.85rem; font-weight:900; color:${visitGana ? 'var(--vcv-dorado)' : 'var(--text-muted)'}; line-height:1; font-family:'Space Grotesk', sans-serif;">${setsV}</span>
                                </div>
                                <span style="font-size:0.62rem; font-weight:800; letter-spacing:0.5px; padding:1px 6px; border-radius:4px; background:rgba(255,255,255,0.08); color:var(--text-muted);">
                                    FINAL
                                </span>` : `
                                <div class="vcv-live-slot" data-live-id="${eq.id_partido}" style="display:flex; flex-direction:column; align-items:center; gap:3px;">
                                    <div style="font-size: 0.85rem; font-weight:900; color:var(--text-muted); opacity:0.45;">VS</div>
                                    <span style="font-size:0.62rem; font-weight:800; padding:1px 6px; border-radius:4px; background:rgba(230,126,34,0.15); color:#e67e22; border:1px solid rgba(230,126,34,0.3);">EN JUEGO</span>
                                </div>
                                `}
                                ${btnStreaming}
                            </div>
                            <div class="team-box-v2">
                                <div class="team-avatar-v2">${visitLogo}</div>
                                <span class="team-name-v2" title="${window.vcvEsc(visitTeamName)}" style="${hasOfficialSets && visitGana ? 'font-weight:900; color:var(--text-main);' : ''}">${window.vcvEsc(window.formatTeamShort(visitTeamName))}</span>
                                <span class="team-role-v2" style="color: var(--text-muted); font-weight:800;">✈️ VISITANTE</span>
                                ${isDerby && visitGana ? '<span class="derby-win-pill">🏆 GANA</span>' : ''}
                            </div>
                        </div>
                        ${idaSubHtml ? `<div class="vcv-ida-row" style="display:flex; justify-content:center; align-items:center; width:100%; margin:-4px 0 8px;">${idaSubHtml}</div>` : ''}

                        <div class="stream-inline-slot"></div>
                        ${parcialesHtml}
                        ${tuPronosticoBannerHtml}
                        ${mvpHtml}
                        ${(btnActaHtml || btnStatsHtml) ? `
                        <div class="match-actions-footer" style="display:flex; align-items:center; justify-content:center; gap:8px; margin-top:14px; padding-top:10px; border-top:1px solid rgba(255,255,255,0.06); flex-wrap:wrap;">
                            ${btnActaHtml}
                            ${btnStatsHtml}
                        </div>` : ''}
                    </div>`;
                } else {
                    // PARTIDO ABIERTO / PROXIMO
                    let inputsControlHtml = "";
                    if (window.isGuestMode) {
                        inputsControlHtml = `
                        <div style="text-align:center; padding: 12px; background: rgba(212, 175, 55, 0.08); border: 1px dashed rgba(212, 175, 55, 0.35); border-radius: 12px; margin-top: 10px;">
                            <span style="font-size: 0.82rem; color: var(--secondary-color); font-weight: 800; display: block; margin-bottom: 2px;">🔒 Pronósticos disponibles para usuarios registrados</span>
                            <span style="font-size: 0.75rem; color: var(--text-muted);">Pásate por la pestaña <b>¡Únete!</b> para solicitar tu cuenta gratuita.</span>
                        </div>`;
                    } else {
                        // Comprobar estrictamente si el plazo ya ha vencido antes de pintar ningún botón
                        let isPlazoFinalizado = Boolean((eq.timestamp && eq.timestamp > 0 && nowMs >= eq.timestamp) || eq.estado === 'CERRADO' || eq.estado === 'FINALIZADO');

                        if (isPlazoFinalizado) {
                            if (isPredicted) {
                                inputsControlHtml = `
                                <div class="summary-v2" id="summary-v2-${eq.id_partido}" style="display:block; margin-bottom: 4px;">
                                    <div id="summary-text-${eq.id_partido}">
                                        ${(typeof window.buildCompactPredTicket === 'function')
                                            ? window.buildCompactPredTicket('Pronóstico guardado', formattedSets, formStr)
                                            : `<div style="background: rgba(16, 185, 129, 0.10); border: 1px solid rgba(16, 185, 129, 0.34); border-radius: 12px; padding: 9px 12px; display: flex; align-items: center; justify-content: space-between; gap: 10px; text-align: left;"><div style="display:flex; align-items:center; gap:9px; min-width:0;"><span style="width:22px; height:22px; border-radius:50%; background:rgba(16,185,129,0.22); color:var(--success); display:inline-flex; align-items:center; justify-content:center; flex-shrink:0;"><i data-lucide="check" style="width:13px; height:13px; stroke-width:3;"></i></span><div style="min-width:0;"><div style="font-size:0.72rem; font-weight:800; color:var(--success); line-height:1.15;">Pronóstico guardado</div><div style="font-size:0.72rem; color:var(--text-muted); font-weight:600; line-height:1.2; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${String(formStr || '').replace(/^\(\s*|\s*\)$/g, '')}</div></div></div><div style="padding:4px 10px; border-radius:8px; background:rgba(16,185,129,0.18); border:1px solid rgba(16,185,129,0.34); font-family:'Space Grotesk', sans-serif; font-variant-numeric:tabular-nums; font-size:0.92rem; font-weight:900; color:#6ee7b7; white-space:nowrap; flex-shrink:0;">${formattedSets}</div></div>`}
                                    </div>
                                </div>`;
                            } else {
                                inputsControlHtml = `
                                <div style="text-align:center; margin-top:10px; padding:12px; background:var(--bg-input); border-radius:12px; border:1px dashed var(--border-color);">
                                    <span style="font-size: 0.85rem; color: var(--text-muted); font-weight:bold;">🔒 El plazo para predecir este partido está cerrado.</span>
                                </div>`;
                            }
                        } else {
                            inputsControlHtml = `
                            <div class="summary-v2" id="summary-v2-${eq.id_partido}" style="${isPredicted ? 'display:block;' : 'display:none;'} margin-bottom: 12px;">
                                <div id="summary-text-${eq.id_partido}">
                                ${isPredicted ? `<div style="background: rgba(16, 185, 129, 0.10); border: 1px solid rgba(16, 185, 129, 0.34); border-radius: 12px; padding: 9px 12px; display: flex; align-items: center; justify-content: space-between; gap: 10px; text-align: left;"><div style="display:flex; align-items:center; gap:9px; min-width:0;"><span style="width:22px; height:22px; border-radius:50%; background:rgba(16,185,129,0.22); color:var(--success); display:inline-flex; align-items:center; justify-content:center; flex-shrink:0;"><i data-lucide="check" style="width:13px; height:13px; stroke-width:3;"></i></span><div style="min-width:0;"><div style="font-size:0.72rem; font-weight:800; color:var(--success); line-height:1.15;">Pronóstico guardado</div><div style="font-size:0.72rem; color:var(--text-muted); font-weight:600; line-height:1.2; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${String(formStr || '').replace(/^\(\s*|\s*\)$/g, '')}</div></div></div><div style="padding:4px 10px; border-radius:8px; background:rgba(16,185,129,0.18); border:1px solid rgba(16,185,129,0.34); font-family:'Space Grotesk', sans-serif; font-variant-numeric:tabular-nums; font-size:0.92rem; font-weight:900; color:#6ee7b7; white-space:nowrap; flex-shrink:0;">${formattedSets}</div></div>` : ``}
                                </div>
                            </div>

                            <!-- HIDDEN INPUTS -->
                            <input type="hidden" id="e${eq.id_partido}_sets" value="${pSets}">
                            <input type="hidden" id="e${eq.id_partido}_puntos" value="${pPts || '14'}">
                            <input type="hidden" id="e${eq.id_partido}_signo" value="${pSig}">

                            <div class="inputs-eq" id="inputs_eq_${eq.id_partido}" style="${isPredicted ? 'display:none;' : 'display:block;'}">
                                <div class="sets-grid-label-v2">
                                  <span>Resultado</span>
                                </div>
                                <div class="sets-selector-grid-v2">
                                    <button type="button" class="set-option-btn-v2 ${pSets === '3-0' ? 'selected' : ''}" onclick="seleccionarSetV2(this, '3-0', '${eq.id_partido}')">3-0</button>
                                    <button type="button" class="set-option-btn-v2 ${pSets === '3-1' ? 'selected' : ''}" onclick="seleccionarSetV2(this, '3-1', '${eq.id_partido}')">3-1</button>
                                    <button type="button" class="set-option-btn-v2 ${pSets === '3-2' ? 'selected' : ''}" onclick="seleccionarSetV2(this, '3-2', '${eq.id_partido}')">3-2</button>
                                    <button type="button" class="set-option-btn-v2 ${pSets === '2-3' ? 'selected' : ''}" onclick="seleccionarSetV2(this, '2-3', '${eq.id_partido}')">2-3</button>
                                    <button type="button" class="set-option-btn-v2 ${pSets === '1-3' ? 'selected' : ''}" onclick="seleccionarSetV2(this, '1-3', '${eq.id_partido}')">1-3</button>
                                    <button type="button" class="set-option-btn-v2 ${pSets === '0-3' ? 'selected' : ''}" onclick="seleccionarSetV2(this, '0-3', '${eq.id_partido}')">0-3</button>
                                </div>

                                <div class="points-diff-container-v2">
                                  <div class="points-header-v2">
                                    <span style="font-size: 0.75rem; color: var(--text-main); font-weight: 700; text-transform: uppercase; display:flex; align-items:center; justify-content:center; gap:5px; letter-spacing:0.5px;">DIFERENCIA DE PUNTOS <i data-lucide="help-circle" style="width:14px; height:14px; cursor:pointer; color:var(--primary-color);" onclick="document.getElementById(\'guiaModal\').style.display=\'flex\'"></i></span>
                                  </div>
                                  <div class="points-controls-row-v2">
                                    <div class="stepper-container-v2">
                                      <button type="button" class="btn-step-v2" id="btn-step-minus-${eq.id_partido}" onclick="cambiarPuntosV2('${eq.id_partido}', -1)">-</button>
                                      <div class="stepper-value-v2">
                                        <input type="number" id="val-v2-${eq.id_partido}" value="${pPts || '14'}" oninput="sincronizarPuntosV2(\'${eq.id_partido}\')" style="background:transparent; border:none; text-align:center; font-size:1.3rem; font-weight:900; color:var(--secondary-color); width:46px; max-width:46px; outline:none; -moz-appearance:textfield; padding:0; margin:0; height:30px;">
                                        <small>PTS</small>
                                      </div>
                                      <button type="button" class="btn-step-v2" id="btn-step-plus-${eq.id_partido}" onclick="cambiarPuntosV2('${eq.id_partido}', 1)">+</button>
                                    </div>
                                    <div class="sign-selector-v2">
                                      <button type="button" class="sign-btn-v2 sign-plus-v2 ${pSig === 'A favor' ? 'selected' : ''}" id="signo-plus-v2-${eq.id_partido}" title="${window.vcvEsc(localTeamName)}" onclick="cambiarSignoV2('${eq.id_partido}', this, true)">
                                        <span style="font-size:0.72rem;">${window.vcvEsc(window.formatTeamShort(localTeamName))}</span>
                                      </button>
                                      <button type="button" class="sign-btn-v2 sign-minus-v2 ${pSig === 'En contra' ? 'selected' : ''}" id="signo-minus-v2-${eq.id_partido}" title="${window.vcvEsc(visitTeamName)}" onclick="cambiarSignoV2('${eq.id_partido}', this, false)">
                                        <span style="font-size:0.72rem;">${window.vcvEsc(window.formatTeamShort(visitTeamName))}</span>
                                      </button>
                                    </div>
                                  </div>
                                </div>
                            </div>
                            
                            <button type="button" id="btn-save-${eq.id_partido}" onclick="handleSaveOrModifyV2('${eq.id_partido}')" style="width:100%; margin-top:10px; padding:12px; border-radius:10px; ${isPredicted ? "background:transparent; color:var(--text-muted); font-weight:800; border:1px solid var(--border-color);" : "background:var(--secondary-color); color:#000; font-weight:800; border:none;"} cursor:pointer; transition: all 0.2s;">
                                ${isPredicted ? "Modificar Predicción" : "Guardar Predicción"}
                            </button>`;
                        }
                    }

                    const safeActaUrl = (eq.acta && /^https?:\/\//i.test(String(eq.acta).trim()))
                        ? String(eq.acta).trim().replace(/"/g, '&quot;')
                        : '';
                    let btnActaHtml = safeActaUrl ? `
                    <a href="${safeActaUrl}" target="_blank" rel="noopener noreferrer" title="Ver Acta Oficial del partido" class="btn-acta-v2" onclick="event.stopPropagation();">
                        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                        <span>Acta</span>
                    </a>` : '';

                    const safeStatsUrl = (eq.stats_url && /^https?:\/\//i.test(String(eq.stats_url).trim()))
                        ? String(eq.stats_url).trim().replace(/"/g, '&quot;')
                        : '';
                    let btnStatsHtml = safeStatsUrl ? `
                    <a href="${safeStatsUrl}" target="_blank" rel="noopener noreferrer" title="Ver Estadísticas Oficiales del partido (Federación)" class="btn-stats-v2" onclick="event.stopPropagation();">
                        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>
                        <span>Estadísticas</span>
                    </a>` : '';

                    let btnShareHtml = `
                    <button onclick="window.abrirModalCompartirPartido('${eq.id_partido}')" title="Compartir este partido" style="background:transparent; border:none; color:#c794ce; width:26px; height:26px; min-width:26px; display:inline-flex; align-items:center; justify-content:center; cursor:pointer; padding:0; flex-shrink:0; opacity:0.85; transition:all 0.2s ease;" onmouseover="this.style.opacity='1'; this.style.transform='scale(1.15)';" onmouseout="this.style.opacity='0.85'; this.style.transform='none';">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/></svg>
                    </button>`;

                    const isOpenDerby = (typeof window.isMatchDerbyForUser === 'function')
                        ? window.isMatchDerbyForUser(eq, window.appData)
                        : Boolean(eq.es_derby);

                    let headerStripHtml = `
                    <div class="match-header-strip-v2 opt4-header" style="display:flex; flex-direction:column; gap:5px; width:100%; margin-bottom:12px; padding-bottom:8px; border-bottom:1px solid var(--border-color);">
                        <div style="display:flex; justify-content:space-between; align-items:center; width:100%; gap:8px;">
                            <div style="display:flex; align-items:center; gap:6px; min-width:0;">
                                ${catLogoHtml}
                            </div>
                            <div style="display:flex; align-items:center; justify-content:flex-end; gap:8px; margin-left:auto; flex-shrink:0;">
                                ${btnShareHtml}
                                <div style="text-align: right; color:var(--text-muted); font-size:0.78rem; white-space:nowrap;">
                                    <i data-lucide="calendar" style="width: 12px; height: 12px; display: inline-block; vertical-align: middle; margin-top:-2px; flex-shrink:0;"></i> ${fechaFormateada}
                                </div>
                            </div>
                        </div>
                        ${(isOpenDerby || cleanPab) ? `
                        <div style="display:flex; justify-content:space-between; align-items:center; width:100%; gap:8px; font-size:0.73rem;">
                            <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                                ${isOpenDerby ? `<div style="background:linear-gradient(90deg, #b06000, #d4af37); color:#fff; padding:2px 7px; border-radius:6px; font-size:0.68rem; font-weight:900; display:inline-flex; align-items:center; gap:4px; box-shadow: 0 2px 6px rgba(212, 175, 55, 0.4);">🔥 DERBY <span onclick="document.getElementById('infoDerbyModal').style.display='flex'; event.stopPropagation();" style="display:flex; align-items:center; justify-content:center; width:14px; height:14px; background:rgba(255,255,255,0.2); border-radius:50%; cursor:pointer;"><svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><circle cx="12" cy="17" r="0.5"/><circle cx="12" cy="12" r="10"/></svg></span></div>` : ''}
                            </div>
                            ${cleanPab ? `
                            <div style="color:var(--text-muted); text-align:right; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0; flex:1; margin-left:auto;" title="${cleanPab}">
                                <i data-lucide="map-pin" style="width: 11px; height: 11px; display: inline-block; vertical-align: middle; margin-top:-2px; opacity:0.8;"></i> <span>${cleanPab}</span>
                            </div>` : ''}
                        </div>` : ''}
                    </div>`;

                    htmlPartidos += `
                    <div class="vcv-card-v2 ${isPredicted ? 'collapsed' : ''}" id="card-v2-${eq.id_partido}"  data-category="${eq.categoria}" ${isOpenDerby ? 'style="box-shadow: 0 0 20px rgba(212, 175, 55, 0.4); border-color: var(--secondary-color);"' : ''}>
                        ${headerStripHtml}

                        <div class="teams-versus-container-v2">
                            <div class="team-box-v2">
                              <div class="team-avatar-v2">${localLogo}</div>
                              <span class="team-name-v2" title="${window.vcvEsc(localTeamName)}">${window.vcvEsc(window.formatTeamShort(localTeamName))}</span>
                              <span class="team-role-v2" style="color: var(--success)">LOCAL</span>
                            </div>
                            <div class="vs-divider-v2" style="display:flex; flex-direction:column; align-items:center; gap:5px;">
                              <div style="font-size:0.75rem; color:var(--text-muted); font-weight:800; background:var(--bg-general); padding:2px 8px; border-radius:12px; border:1px solid var(--border-color); margin-bottom:-3px; white-space:nowrap; opacity:0.52;">J. ${eq.jornada_eq}</div>
                              <div class="vcv-live-slot" data-live-id="${eq.id_partido}" style="display:flex; flex-direction:column; align-items:center; gap:3px;">
                                <div style="opacity:0.45;">VS</div>
                              </div>
                              ${btnStreaming}
                            </div>
                            <div class="team-box-v2">
                              <div class="team-avatar-v2">${visitLogo}</div>
                              <span class="team-name-v2" title="${window.vcvEsc(visitTeamName)}">${window.vcvEsc(window.formatTeamShort(visitTeamName))}</span>
                              <span class="team-role-v2" style="color: var(--text-muted)">VISITANTE</span>
                            </div>
                        </div>
                        ${idaSubHtml ? `<div class="vcv-ida-row" style="display:flex; justify-content:center; align-items:center; width:100%; margin:6px 0 2px;">${idaSubHtml}</div>` : ''}
                        <div class="stream-inline-slot"></div>
                        <div style="text-align: center; margin-top: 10px; margin-bottom: 5px;">
                            <div class="reloj-partido" data-ts="${eq.timestamp}" data-eq="${eq.id_partido}" style="display:inline-block;"></div>
                        </div>

                        ${inputsControlHtml}
                        ${mvpHtml}
                        ${destacadoHtml}
                        ${(btnActaHtml || btnStatsHtml) ? `
                        <div class="match-actions-footer" style="display:flex; align-items:center; justify-content:center; gap:8px; margin-top:14px; padding-top:10px; border-top:1px solid rgba(255,255,255,0.06); flex-wrap:wrap;">
                            ${btnActaHtml}
                            ${btnStatsHtml}
                        </div>` : ''}
                    </div>`;
                }
            }
        }
    });

    if (equiposPermitidos === 0) {
        const nowEmptyMs = Date.now();
        const futurosPermitidos = (Array.isArray(data.todos_partidos) ? data.todos_partidos : [])
            .filter(m => m && Number(m.timestamp) > nowEmptyMs && !(m.oficial_sets && String(m.oficial_sets).trim() !== ''))
            .sort((a, b) => Number(a.timestamp) - Number(b.timestamp));
        const proximoPartido = futurosPermitidos[0] || null;

        let proximoHtml = '';
        if (proximoPartido) {
            let fechaLarga = '';
            let horaStr = '';
            try {
                const dt = new Date(Number(proximoPartido.timestamp));
                const rawFecha = new Intl.DateTimeFormat('es-ES', {
                    timeZone: 'Europe/Madrid',
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long'
                }).format(dt);
                fechaLarga = rawFecha.charAt(0).toUpperCase() + rawFecha.slice(1);
                horaStr = new Intl.DateTimeFormat('es-ES', {
                    timeZone: 'Europe/Madrid',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false
                }).format(dt);
            } catch (_) {}

            const localTxt = window.vcvEsc ? window.vcvEsc(proximoPartido.equipo_local || '') : (proximoPartido.equipo_local || '');
            const rivalTxt = window.vcvEsc ? window.vcvEsc(proximoPartido.rival || '') : (proximoPartido.rival || '');
            proximoHtml = `
                <div style="margin-top:18px; font-size:0.86rem; color:var(--text-muted); line-height:1.5;">
                    <div style="text-transform:uppercase; letter-spacing:0.9px; font-size:0.68rem; font-weight:700; opacity:0.7; margin-bottom:4px;">Próximo partido</div>
                    <div style="font-size:1.05rem; font-weight:800; color:var(--vcv-dorado, #f5c542); font-family:'Space Grotesk', sans-serif;">${fechaLarga}${horaStr ? ` · ${horaStr}` : ''}</div>
                    ${(localTxt && rivalTxt) ? `<div style="font-size:0.8rem; opacity:0.8; margin-top:2px;">${localTxt} vs ${rivalTxt}</div>` : ''}
                </div>`;
        }

        htmlPartidos = `
            <div style="text-align:center; padding:54px 20px 44px; background:transparent; border:none;">
                <div style="display:inline-flex; align-items:center; justify-content:center; width:46px; height:46px; border-radius:50%; background:rgba(199,148,206,0.12); color:#e2a6ea; margin-bottom:14px;">
                    <i data-lucide="calendar-clock" style="width:22px; height:22px;"></i>
                </div>
                <div style="font-family:'Space Grotesk', sans-serif; font-size:1.15rem; font-weight:800; color:var(--text-main); letter-spacing:-0.2px;">No hay partidos próximamente</div>
                <div style="font-size:0.86rem; color:var(--text-muted); margin-top:6px; max-width:300px; margin-left:auto; margin-right:auto; line-height:1.45;">
                    Ahora mismo no hay pronósticos abiertos ni partidos en juego.
                </div>
                ${proximoHtml}
                <div style="margin-top:24px;">
                    <button type="button" onclick="if(typeof switchTabV2==='function') switchTabV2('calendarioSection', document.querySelector('.nav-item-v2[onclick*=calendarioSection]'));" style="display:inline-flex; align-items:center; gap:8px; background:rgba(199,148,206,0.14); color:#f3e8ff; border:1px solid rgba(199,148,206,0.38); padding:10px 20px; border-radius:999px; font-size:0.85rem; font-weight:700; cursor:pointer; transition:all 0.2s ease;">
                        <i data-lucide="calendar" style="width:16px; height:16px;"></i>
                        <span>Ir al calendario</span>
                    </button>
                </div>
            </div>`;
        const bSub = document.getElementById('btnSubmit');
        if (bSub) bSub.style.display = "none";
    } else if (equiposPermitidos === equiposCerrados || window.isGuestMode) {
        const bSub = document.getElementById('btnSubmit');
        if (bSub) bSub.style.display = "none";
    }
    
    if (window.isGuestMode) {
        htmlPartidos += `
        <div style="text-align:center; margin-top:24px; padding:16px 12px; border-top:1px dashed var(--border-color);">
            <button type="button" onclick="window.cerrarSesionApp()" style="background:transparent; color:var(--text-muted); border:1px solid var(--border-color); padding:10px 18px; border-radius:12px; font-size:0.85rem; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:8px; transition:all 0.2s;">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                <span>Volver al inicio de sesión</span>
            </button>
        </div>`;
    }

    // Bloque de acceso directo / aviso de votación MVP VALCYL disponible
    let bannerContainer = document.getElementById('mvpBannerAviso');
    if (!bannerContainer) {
        const perfilTop = document.getElementById('perfilUsuarioTop');
        if (perfilTop && perfilTop.parentNode) {
            bannerContainer = document.createElement('div');
            bannerContainer.id = 'mvpBannerAviso';
            perfilTop.parentNode.insertBefore(bannerContainer, perfilTop.nextSibling);
        }
    }

    if (bannerContainer) {
        let activeMvpMatch = null;
        const matchesPool = (Array.isArray(data.equipos) && data.equipos.length > 0) 
            ? data.equipos 
            : ((Array.isArray(data.todos_partidos)) ? data.todos_partidos : []);

        activeMvpMatch = matchesPool.find(eq => {
            let catL = (eq.categoria || '').toLowerCase();
            let isSuperliga = catL.includes('sm2') || catL.includes('superliga');
            let mvpCands = Array.isArray(eq.mvp_candidatos) ? eq.mvp_candidatos.filter(Boolean) : [];
            let isMvpVisible = eq.mvp_visible !== false && eq.mvp_visible !== 'OCULTAR';
            let pubTs = eq.mvp_publicacion_ts ? parseInt(eq.mvp_publicacion_ts) : 0;
            let isWinnerPublished = Boolean(eq.mvp_oficial) && (pubTs <= 0 || Date.now() >= pubTs);
            return isSuperliga && isMvpVisible && mvpCands.length >= 2 && !isWinnerPublished;
        });

        if (activeMvpMatch) {
            let myVote = (data.mvp_votos && data.mvp_votos[activeMvpMatch.id_partido]) ? data.mvp_votos[activeMvpMatch.id_partido] : null;
            let rivalName = activeMvpMatch.rival || '';
            const normR = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            if ((normR(activeMvpMatch.rival).includes('valladolid') || normR(activeMvpMatch.rival).includes('vcv')) && !normR(activeMvpMatch.equipo_local).includes('valladolid')) {
                rivalName = activeMvpMatch.equipo_local;
            }
            let matchLabel = rivalName ? ` vs ${rivalName}` : '';
            
            let cTs = activeMvpMatch.mvp_cierre_votacion_ts ? parseInt(activeMvpMatch.mvp_cierre_votacion_ts) : 0;
            let pTs = activeMvpMatch.mvp_publicacion_ts ? parseInt(activeMvpMatch.mvp_publicacion_ts) : 0;
            if (!cTs && pTs > 0) {
                let d = new Date(pTs);
                if (d.getHours() === 12) cTs = pTs;
                else { let d12 = new Date(pTs); d12.setHours(12, 0, 0, 0); cTs = d12.getTime(); }
            }
            let isClosed = cTs > 0 && Date.now() >= cTs;
            let isLastHour = !isClosed && cTs > 0 && (cTs - Date.now() <= 3600000) && (cTs - Date.now() > 0);

            let subtitleText = '';
            let btnLabel = '';
            let badgeHtml = `<span style="font-size: 0.68rem; background: var(--secondary-color); color: #000; font-weight: 800; padding: 1px 6px; border-radius: 6px; text-transform: uppercase;">Activa</span>`;
            let bannerBg = 'linear-gradient(135deg, rgba(212, 175, 55, 0.18), rgba(93, 23, 137, 0.32))';
            let bannerBorder = '1.5px solid var(--secondary-color)';
            let titleText = '¡Votación MVP VALCYL disponible!';
            let bannerIcon = '👑';

            if (isClosed) {
                const pad = n => String(n).padStart(2, '0');
                let horaPub = '15:00';
                if (pTs > 0) {
                    const dPub = new Date(pTs);
                    horaPub = `${pad(dPub.getHours())}:${pad(dPub.getMinutes())}`;
                }
                subtitleText = `Votaciones cerradas. El MVP VALCYL se publicará a las ${horaPub}. Toca para ver los nominados 👇`;
                btnLabel = myVote ? 'Ver mi voto 🔒' : 'Ver nominados 🔒';
                badgeHtml = `<span style="font-size: 0.68rem; background: rgba(255, 255, 255, 0.2); color: #fff; font-weight: 800; padding: 1px 6px; border-radius: 6px; text-transform: uppercase;">Cerrada</span>`;
            } else if (isLastHour && !myVote) {
                subtitleText = `⚠️ ¡Queda menos de 1 hora para el cierre de votación! Aún no has votado 👇`;
                btnLabel = '¡Votar ya! ⚡';
                badgeHtml = `<span style="font-size: 0.68rem; background: #ef4444; color: #fff; font-weight: 800; padding: 2px 7px; border-radius: 6px; text-transform: uppercase; animation: pulse-badge 1.5s infinite;">⚠️ Queda 1h</span>`;
                bannerBg = 'linear-gradient(135deg, rgba(239, 68, 68, 0.22), rgba(212, 175, 55, 0.28))';
                bannerBorder = '1.5px solid #f59e0b';
                titleText = '¡Última hora para votar al MVP VALCYL!';
                bannerIcon = '⏳';

                if (typeof mostrarToast === 'function') {
                    const toastKey = 'toast_mvp_1h_' + activeMvpMatch.id_partido;
                    if (!sessionStorage.getItem(toastKey)) {
                        sessionStorage.setItem(toastKey, '1');
                        mostrarToast('👑 ¡Queda menos de 1 hora para votar al MVP VALCYL! No olvides emitir tu voto.', 5000);
                    }
                }
            } else {
                subtitleText = myVote
                    ? `Ya has emitido tu voto. Toca aquí para ver o cambiar tu elección 👇`
                    : `¡Ya está disponible la votación del MVP VALCYL! Toca aquí para votar 👇`;
                btnLabel = myVote ? 'Ver voto ✨' : 'Votar MVP 👑';
            }

            bannerContainer.innerHTML = `
            <div class="mvp-aviso-banner" onclick="window.scrollToMvpWidget('${activeMvpMatch.id_partido}')" style="background: ${bannerBg}; border: ${bannerBorder}; border-radius: 14px; padding: 12px 14px; margin-bottom: 14px; display: flex; align-items: center; justify-content: space-between; gap: 10px; cursor: pointer; box-shadow: 0 4px 18px rgba(212, 175, 55, 0.22); transition: transform 0.15s ease, box-shadow 0.15s ease;" onmouseenter="this.style.transform='scale(1.01)';" onmouseleave="this.style.transform='none';">
                <div style="display: flex; align-items: center; gap: 10px; min-width: 0;">
                    <div style="width: 38px; height: 38px; border-radius: 10px; background: rgba(212, 175, 55, 0.22); border: 1px solid var(--secondary-color); display: flex; align-items: center; justify-content: center; font-size: 1.3rem; flex-shrink: 0;">
                        ${bannerIcon}
                    </div>
                    <div style="min-width: 0; text-align: left;">
                        <div style="font-size: 0.88rem; font-weight: 900; color: #fff; display: flex; align-items: center; gap: 6px;">
                            <span>${titleText}</span>
                            ${badgeHtml}
                        </div>
                        <div style="font-size: 0.74rem; color: var(--text-muted); margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                            ${subtitleText}
                        </div>
                    </div>
                </div>
                <div style="background: var(--secondary-color); color: #000; font-weight: 900; font-size: 0.75rem; padding: 7px 12px; border-radius: 8px; white-space: nowrap; flex-shrink: 0; display: flex; align-items: center; gap: 4px;">
                    <span>${btnLabel}</span>
                </div>
            </div>`;
            bannerContainer.style.display = 'block';
        } else {
            bannerContainer.innerHTML = '';
            bannerContainer.style.display = 'none';
        }
    }

window.buildCompactPredTicket = function(title, formattedSets, rawFormStr) {
    const cleanSub = String(rawFormStr || '').replace(/^\(\s*|\s*\)$/g, '').trim();
    const esc = (typeof window.vcvEsc === 'function') ? window.vcvEsc : (s => String(s || ''));
    return `<div style="background: rgba(16, 185, 129, 0.10); border: 1px solid rgba(16, 185, 129, 0.34); border-radius: 12px; padding: 9px 12px; display: flex; align-items: center; justify-content: space-between; gap: 10px; text-align: left;">
        <div style="display: flex; align-items: center; gap: 9px; min-width: 0;">
            <span style="width: 22px; height: 22px; border-radius: 50%; background: rgba(16, 185, 129, 0.22); color: var(--success); display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;">
                <i data-lucide="check" style="width: 13px; height: 13px; stroke-width: 3;"></i>
            </span>
            <div style="min-width: 0;">
                <div style="font-size: 0.72rem; font-weight: 800; color: var(--success); line-height: 1.15;">${esc(title || 'Pronóstico guardado')}</div>
                ${cleanSub ? `<div style="font-size: 0.72rem; color: var(--text-muted); font-weight: 600; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${esc(cleanSub)}</div>` : ''}
            </div>
        </div>
        <div style="padding: 4px 10px; border-radius: 8px; background: rgba(16, 185, 129, 0.18); border: 1px solid rgba(16, 185, 129, 0.34); font-family: 'Space Grotesk', sans-serif; font-variant-numeric: tabular-nums; font-size: 0.92rem; font-weight: 900; color: #6ee7b7; white-space: nowrap; flex-shrink: 0;">${esc(formattedSets)}</div>
    </div>`;
};

    document.getElementById('contenedorPartidos').innerHTML = htmlPartidos;
    const appMsg = document.getElementById('appMessage');
    if (appMsg && window.isGuestMode) appMsg.style.display = 'none';
    if(window.updateCategoryFilter) window.updateCategoryFilter();
    if(typeof iniciarRelojes === 'function') iniciarRelojes();
    if(window.renderLucideIcons) window.renderLucideIcons('carteleraSection');
    else if(window.lucide) lucide.createIcons();
    if (typeof window.autoPlayLiveStreamsIfNeeded === 'function') {
        requestAnimationFrame(() => window.autoPlayLiveStreamsIfNeeded());
    }
    if (typeof window.initLiveScoresPolling === 'function') {
        window.initLiveScoresPolling();
    }
};

// -------------------------------------------------------------
// MARCADORES EN DIRECTO (Superliga 2 & Primera División RFEVB)
// Consulta cada 25s solo si hay partidos EN JUEGO y la pestaña está visible
// -------------------------------------------------------------
window.actualizarMarcadoresEnVivo = async function() {
    try {
        if (document.visibilityState && document.visibilityState !== 'visible') return;
        const slots = document.querySelectorAll('.vcv-live-slot[data-live-id]');
        if (!slots || slots.length === 0) return;
        if (typeof fetchSeguro !== 'function' || typeof scriptURL === 'undefined') return;

        const res = await fetchSeguro(scriptURL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action: 'get_live_scores' })
        }, 0);
        const data = await res.json();
        if (!data || data.status !== 'success' || !data.live) return;

        slots.forEach(slot => {
            const id = slot.getAttribute('data-live-id');
            const info = data.live[id];
            if (!info) return;
            const sL = Number(info.sets_local || 0);
            const sV = Number(info.sets_visit || 0);
            const cur = info.current_set;
            const isFin = Boolean(info.is_finished);
            const showCurrent = (!isFin && cur && (cur.l > 0 || cur.v > 0));
            const liveBoxHtml = isFin
                ? `<span style="font-size:0.62rem; font-weight:800; letter-spacing:0.5px; padding:2px 8px; border-radius:999px; background:rgba(255,255,255,0.10); color:var(--text-muted);">FINAL (prov.)</span>`
                : `<div class="vcv-live-badge" style="flex-direction:column; gap:2px; padding:4px 10px; border-radius:10px; line-height:1.15;">
                    <span style="display:inline-flex; align-items:center; gap:4px; font-size:0.6rem; font-weight:800; letter-spacing:0.45px;"><span class="vcv-live-dot"></span>EN VIVO</span>
                    ${showCurrent ? `<span style="font-size:0.74rem; font-weight:900; color:#fff; font-family:'Space Grotesk', sans-serif; font-variant-numeric:tabular-nums; white-space:nowrap;">Set ${cur.set} · ${cur.l}-${cur.v}</span>` : ''}
                  </div>`;
            const parcsHtml = (Array.isArray(info.parciales) && info.parciales.length > 0)
                ? `<div style="font-size:0.64rem; font-weight:700; color:var(--text-muted); font-variant-numeric:tabular-nums; text-align:center; line-height:1.2;">${info.parciales.join(' · ')}</div>`
                : '';
            slot.innerHTML = `
                <div style="display:flex; align-items:center; gap:6px;">
                    <span style="font-size:1.85rem; font-weight:900; color:${sL > sV ? 'var(--secondary-color)' : 'var(--text-main)'}; line-height:1; font-family:'Space Grotesk', sans-serif; font-variant-numeric:tabular-nums;">${sL}</span>
                    <span style="font-size:1.1rem; font-weight:800; color:var(--text-muted); opacity:0.6;">-</span>
                    <span style="font-size:1.85rem; font-weight:900; color:${sV > sL ? 'var(--secondary-color)' : 'var(--text-main)'}; line-height:1; font-family:'Space Grotesk', sans-serif; font-variant-numeric:tabular-nums;">${sV}</span>
                </div>
                ${liveBoxHtml}
                ${parcsHtml}
            `;
        });
    } catch (_) {}
};

window.initLiveScoresPolling = function() {
    const slots = document.querySelectorAll('.vcv-live-slot[data-live-id]');
    if (!slots || slots.length === 0) {
        if (window._vcvLivePollTimer) {
            clearInterval(window._vcvLivePollTimer);
            window._vcvLivePollTimer = null;
        }
        return;
    }
    window.actualizarMarcadoresEnVivo();
    if (!window._vcvLivePollTimer) {
        window._vcvLivePollTimer = setInterval(() => {
            if (document.querySelectorAll('.vcv-live-slot[data-live-id]').length > 0) {
                window.actualizarMarcadoresEnVivo();
            } else {
                clearInterval(window._vcvLivePollTimer);
                window._vcvLivePollTimer = null;
            }
        }, 25000);
    }
};


// -------------------------------------------------------------

function iniciarRelojes() {
    if(intervalCountdown) clearInterval(intervalCountdown);
    const actualizarTodosLosRelojes = () => {
        const now = new Date().getTime();

        // Actualizar cuentas atrás de publicación del MVP VALCYL
        document.querySelectorAll('.reloj-mvp').forEach(el => {
            const targetTs = parseInt(el.getAttribute('data-target'));
            if (!targetTs) return;
            const diffMvp = targetTs - now;
            const type = el.getAttribute('data-type');
            if (diffMvp <= 0) {
                el.innerText = (type === 'cierre') ? "🔒 Cerrando..." : "⏳ Publicando...";
                el.style.color = "var(--secondary-color)";
                if (!el.getAttribute('data-refreshed')) {
                    el.setAttribute('data-refreshed', 'true');
                    setTimeout(() => {
                        if (typeof window.renderCarteleraHTML === 'function') {
                            window.renderCarteleraHTML(window.appData);
                        }
                    }, 1500);
                }
            } else {
                const h = Math.floor(diffMvp / (1000 * 60 * 60));
                const m = Math.floor((diffMvp % (1000 * 60 * 60)) / (1000 * 60));
                const s = Math.floor((diffMvp % (1000 * 60)) / 1000);
                const pad = n => String(n).padStart(2, '0');
                if (h > 0) {
                    el.innerText = `${pad(h)}h ${pad(m)}m ${pad(s)}s`;
                } else {
                    el.innerText = `${pad(m)}m ${pad(s)}s`;
                }
            }
        });
        document.querySelectorAll('.reloj-partido').forEach(el => {
            const ts = parseInt(el.getAttribute('data-ts'));
            const eqId = el.getAttribute('data-eq');
            if(!ts) { el.style.display = 'none'; return; }
            
            const diff = ts - now;
            const limite = 0; 

            const applyStyle = (bg, color, text) => {
                el.innerHTML = text;
                el.style.backgroundColor = bg;
                el.style.color = color;
                el.style.border = '1px solid ' + color;
                el.style.borderRadius = '8px';
                el.style.padding = '6px 12px';
                el.style.fontSize = '0.75rem';
                el.style.fontWeight = '800';
            };

            const darkBg = 'var(--bg-input)';
            const red = 'var(--danger)';
            const blue = '#3498db';
            const yellow = 'var(--secondary-color)';
            const green = 'var(--success)';
            const gray = 'var(--text-muted)';

            if (isGuestMode) {
                if (diff <= 0 && diff > -14400000) {
                    applyStyle('rgba(231,76,60,0.1)', red, " Partido en curso");
                    if (diff > -10800000 && !el.getAttribute('data-live-stream-checked')) {
                        el.setAttribute('data-live-stream-checked', '1');
                        if (typeof window.autoPlayLiveStreamsIfNeeded === 'function') {
                            window.autoPlayLiveStreamsIfNeeded();
                        }
                    }
                } else if (diff <= -14400000) {
                    const inputs = document.getElementById('inputs_eq_' + eqId);
                    if(inputs) {
                        if(!inputs.querySelector('span') || inputs.querySelector('span').innerText !== 'El plazo para predecir este partido está cerrado.') { inputs.innerHTML = '<div style="text-align:center; margin-top:15px; padding:12px; background:var(--bg-input); border-radius:12px; border:1px dashed var(--border-color);"><span style="font-size: 0.85rem; color: var(--text-muted); font-weight:bold;">El plazo para predecir este partido está cerrado.</span></div>'; }
                    }
                    const btnSave = document.getElementById('btn-save-' + eqId);
                    if (btnSave) btnSave.style.display = 'none';
                    applyStyle('rgba(255,255,255,0.05)', gray, " Partido Finalizado");
                } else {
                    let d = Math.floor(diff / (1000 * 60 * 60 * 24));
                    let h = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
                    let m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
                    let s = Math.floor((diff % (1000 * 60)) / 1000);
                    let timeStr = "";
                    if (d > 0) timeStr = `${d}d ${h}h ${m}m ${s}s`;
                    else if (h > 0) timeStr = `${h}h ${m}m ${s}s`;
                    else if (m > 0) timeStr = `${m}m ${s}s`;
                    else timeStr = `${s}s`;
                    applyStyle('rgba(52,152,219,0.1)', blue, ` Empieza en: ${timeStr}`);
                }
            } else {
                if (diff <= limite && diff > -14400000) {
                    const inputs = document.getElementById('inputs_eq_' + eqId);
                    if(inputs) {
                        if(!inputs.querySelector('span') || inputs.querySelector('span').innerText !== 'El plazo para predecir este partido está cerrado.') { inputs.innerHTML = '<div style="text-align:center; margin-top:15px; padding:12px; background:var(--bg-input); border-radius:12px; border:1px dashed var(--border-color);"><span style="font-size: 0.85rem; color: var(--text-muted); font-weight:bold;">El plazo para predecir este partido está cerrado.</span></div>'; }
                    }
                    const btnSave = document.getElementById('btn-save-' + eqId);
                    if (btnSave) btnSave.style.display = 'none';
                    applyStyle('rgba(231,76,60,0.1)', red, " PREDICCIONES CERRADAS");
                    if (diff > -10800000 && !el.getAttribute('data-live-stream-checked')) {
                        el.setAttribute('data-live-stream-checked', '1');
                        if (typeof window.autoPlayLiveStreamsIfNeeded === 'function') {
                            window.autoPlayLiveStreamsIfNeeded();
                        }
                    }
                } else if (diff <= -14400000) {
                    const inputs = document.getElementById('inputs_eq_' + eqId);
                    if(inputs) {
                        if(!inputs.querySelector('span') || inputs.querySelector('span').innerText !== 'El plazo para predecir este partido está cerrado.') { inputs.innerHTML = '<div style="text-align:center; margin-top:15px; padding:12px; background:var(--bg-input); border-radius:12px; border:1px dashed var(--border-color);"><span style="font-size: 0.85rem; color: var(--text-muted); font-weight:bold;">El plazo para predecir este partido está cerrado.</span></div>'; }
                    }
                    const btnSave = document.getElementById('btn-save-' + eqId);
                    if (btnSave) btnSave.style.display = 'none';
                    applyStyle('rgba(255,255,255,0.05)', gray, " Partido Finalizado");
                } else {
                    let diffLimit = diff - limite;
                    let d = Math.floor(diffLimit / (1000 * 60 * 60 * 24));
                    let h = Math.floor((diffLimit % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
                    let m = Math.floor((diffLimit % (1000 * 60 * 60)) / (1000 * 60));
                    let s = Math.floor((diffLimit % (1000 * 60)) / 1000);
                    let timeStr = "";
                    if (d > 0) timeStr = `${d}d ${h}h ${m}m ${s}s`;
                    else if (h > 0) timeStr = `${h}h ${m}m ${s}s`;
                    else if (m > 0) timeStr = `${m}m ${s}s`;
                    else timeStr = `${s}s`;
                    
                    if (d > 0 || h > 0) {
                        applyStyle('rgba(212,175,55,0.1)', yellow, ` Faltan: ${timeStr}`);
                    } else {
                        applyStyle('rgba(231,76,60,0.1)', red, ` Faltan: ${timeStr}`);
                    }
                }
            }
        });
    };
    actualizarTodosLosRelojes(); // Ejecución síncrona inmediata (frame 0) para evitar parpadeos
    intervalCountdown = setInterval(actualizarTodosLosRelojes, 1000);
}

function iniciarRelojTotales() {
    if(intervalTotalesCountdown) clearInterval(intervalTotalesCountdown);
    const deadline = new Date("2026-10-10T12:00:00").getTime();
    intervalTotalesCountdown = setInterval(() => {
        const el = document.getElementById('relojTotales');
        if(!el) return;
        const now = new Date().getTime();
        const diff = deadline - now;
        if(diff <= 0) {
            el.innerHTML = "";
            el.style.display = "none";
        } else {
            let d = Math.floor(diff / (1000 * 60 * 60 * 24));
            let h = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            let m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
            let s = Math.floor((diff % (1000 * 60)) / 1000);
            el.innerHTML = `⏳ Cierra en: ${d}d ${h}h ${m}m ${s}s`;
        }
    }, 1000);
}

window.historialDataCache = null;

window.iniciarRelojes = iniciarRelojes;


// Acceso directo con desplazamiento suave hacia el widget de votación de MVP
window.scrollToMvpWidget = function(idPart) {
    let target = document.getElementById('mvp-widget-' + idPart) || document.getElementById('card-v2-' + idPart);
    if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        target.style.transition = 'box-shadow 0.4s ease, border-color 0.4s ease';
        let oldShadow = target.style.boxShadow;
        let oldBorder = target.style.borderColor;
        target.style.boxShadow = '0 0 25px rgba(212, 175, 55, 0.85)';
        target.style.borderColor = 'var(--secondary-color)';
        setTimeout(() => {
            target.style.boxShadow = oldShadow;
            target.style.borderColor = oldBorder;
        }, 2200);
    }
};
