// ==========================================
// LOGICA DE COMPARTIR TARJETA CANVAS
// ==========================================
window.currentShareMode = null; // 'match', 'jornada' o 'mvp'
window.currentShareFormat = 'square'; // 'square' (1080x1080) o 'story' (1080x1920)
window.currentShareMatchId = null;
window.currentShareLiga = null;
window.currentShareMvpFocus = 'winner'; // 'winner' o 'vote' cuando hay ganador y voto distinto

function getShareSourceData() {
    const app = window.appData || null;
    const hist = window.historialDataCache || null;
    if (app && hist && app !== hist) {
        return {
            ...hist,
            ...app,
            todos_partidos: (Array.isArray(app.todos_partidos) && app.todos_partidos.length > 0) ? app.todos_partidos : hist.todos_partidos,
            equipos: (Array.isArray(app.equipos) && app.equipos.length > 0) ? app.equipos : hist.equipos,
            predicciones_usuario: { ...(hist.predicciones_usuario || {}), ...(app.predicciones_usuario || {}) },
            mvp_votos: { ...(hist.mvp_votos || {}), ...(app.mvp_votos || {}) }
        };
    }
    return app || hist || {};
}

function findShareMatchById(data, idPart) {
    if (!idPart) return null;
    const searchSources = [data, window.appData, window.historialDataCache];
    for (const src of searchSources) {
        if (!src || typeof src !== 'object') continue;
        let m = null;
        if (Array.isArray(src.equipos)) m = src.equipos.find(x => x && x.id_partido === idPart);
        if (!m && Array.isArray(src.todos_partidos)) m = src.todos_partidos.find(x => x && x.id_partido === idPart);
        if (!m && Array.isArray(src.partidos_jugados)) m = src.partidos_jugados.find(x => x && x.id_partido === idPart);
        if (!m && Array.isArray(src.calendario_procesado)) m = src.calendario_procesado.find(x => x && x.id_partido === idPart);
        if (m) return m;
    }
    return null;
}

function isMvpVotingClosedForMatch(match) {
    if (!match) return false;
    if (match.mvp_oficial) return true;
    let cierreTs = match.mvp_cierre_votacion_ts ? parseInt(match.mvp_cierre_votacion_ts, 10) : 0;
    const pubTs = match.mvp_publicacion_ts ? parseInt(match.mvp_publicacion_ts, 10) : 0;
    if (!cierreTs && pubTs > 0) cierreTs = pubTs - 3 * 3600000;
    return Boolean(cierreTs > 0 && Date.now() >= cierreTs);
}

function ocultarControlesAdminModalTarjeta() {
    const winnerSelectorContainer = document.getElementById('shareMvpWinnerSelectorContainer');
    if (winnerSelectorContainer) winnerSelectorContainer.style.display = 'none';
    const focusSelectorContainer = document.getElementById('shareMvpFocusSelectorContainer');
    if (focusSelectorContainer) focusSelectorContainer.style.display = 'none';
    const formatSelectorContainer = document.getElementById('shareMvpFormatSelectorContainer');
    if (formatSelectorContainer) formatSelectorContainer.style.display = 'none';
    const btnAdminDl = document.getElementById('btnAdminShareDownloadPng');
    if (btnAdminDl) btnAdminDl.style.display = 'none';
    window.isMvpAdminClubCard = false;
    window.currentShareFormat = 'square';
    window.currentShareMvpFocus = 'winner';
    window.currentShareWinnerOverride = null;
    window.currentShareStatsOverride = null;
    window.currentShareCandidatesOverride = null;
}

window.syncMvpFocusUi = function(focus) {
    const safeFocus = (focus === 'vote') ? 'vote' : 'winner';
    window.currentShareMvpFocus = safeFocus;
    const btnW = document.getElementById('btnShareMvpFocusWinner');
    const btnV = document.getElementById('btnShareMvpFocusVote');
    if (btnW && btnV) {
        if (safeFocus === 'vote') {
            btnW.style.border = '1px solid var(--border-color)';
            btnW.style.background = 'var(--bg-input)';
            btnW.style.color = 'var(--text-muted)';
            btnV.style.border = '1.5px solid var(--secondary-color)';
            btnV.style.background = 'rgba(212,175,55,0.2)';
            btnV.style.color = '#ffd700';
        } else {
            btnW.style.border = '1.5px solid var(--secondary-color)';
            btnW.style.background = 'rgba(212,175,55,0.2)';
            btnW.style.color = '#ffd700';
            btnV.style.border = '1px solid var(--border-color)';
            btnV.style.background = 'var(--bg-input)';
            btnV.style.color = 'var(--text-muted)';
        }
    }
};

window.cambiarEnfoqueMvpTarjeta = async function(focus) {
    window.syncMvpFocusUi(focus);
    if (typeof window.dibujarTarjetaCompartir === 'function') {
        await window.dibujarTarjetaCompartir();
    }
};

function mostrarSelectorFormatoModalTarjeta(fmtDefault = 'square') {
    const safeFmt = (fmtDefault === 'story') ? 'story' : 'square';
    window.currentShareFormat = safeFmt;
    const formatSelectorContainer = document.getElementById('shareMvpFormatSelectorContainer');
    if (formatSelectorContainer) formatSelectorContainer.style.display = 'block';
    if (typeof window.syncMvpFormatUi === 'function') {
        window.syncMvpFormatUi(safeFmt, false);
    } else {
        const btnSq = document.getElementById('btnShareFmtSquare');
        const btnSt = document.getElementById('btnShareFmtStory');
        if (btnSq && btnSt) {
            if (safeFmt === 'story') {
                btnSq.style.border = '1px solid var(--border-color)';
                btnSq.style.background = 'var(--bg-input)';
                btnSq.style.color = 'var(--text-muted)';
                btnSt.style.border = '1.5px solid var(--secondary-color)';
                btnSt.style.background = 'rgba(212,175,55,0.2)';
                btnSt.style.color = '#ffd700';
            } else {
                btnSq.style.border = '1.5px solid var(--secondary-color)';
                btnSq.style.background = 'rgba(212,175,55,0.2)';
                btnSq.style.color = '#ffd700';
                btnSt.style.border = '1px solid var(--border-color)';
                btnSt.style.background = 'var(--bg-input)';
                btnSt.style.color = 'var(--text-muted)';
            }
        }
    }
}

if (typeof window.cambiarFormatoTarjeta !== 'function') {
    window.cambiarFormatoTarjeta = async function(fmt) {
        const safeFmt = (fmt === 'story') ? 'story' : 'square';
        window.currentShareFormat = safeFmt;
        if (typeof window.syncMvpFormatUi === 'function') {
            window.syncMvpFormatUi(safeFmt, Boolean(window.isMvpAdminClubCard));
        }
        if (typeof window.dibujarTarjetaCompartir === 'function') {
            await window.dibujarTarjetaCompartir();
        }
    };
}
if (typeof window.cambiarFormatoMvpTarjeta !== 'function') {
    window.cambiarFormatoMvpTarjeta = window.cambiarFormatoTarjeta;
}

window.closeShareCardModal = function() {
    const modal = document.getElementById('shareCardModal');
    if (modal) modal.style.display = 'none';
    ocultarControlesAdminModalTarjeta();
};

window.abrirModalCompartirPartido = function(idPart) {
    if (window._vcvCanvasImgCache) window._vcvCanvasImgCache.clear();
    ocultarControlesAdminModalTarjeta();
    window.currentShareMode = 'match';
    window.currentShareMatchId = idPart;
    mostrarSelectorFormatoModalTarjeta('square');
    const ligaSelector = document.getElementById('shareLigaSelectorContainer');
    if (ligaSelector) ligaSelector.style.display = 'none';
    const modal = document.getElementById('shareCardModal');
    if (modal) modal.style.display = 'flex';
    window.dibujarTarjetaCompartir();
};

window.abrirModalCompartirMVP = function(idPart) {
    if (window._vcvCanvasImgCache) window._vcvCanvasImgCache.clear();
    ocultarControlesAdminModalTarjeta();
    window.currentShareMode = 'mvp';
    window.currentShareMatchId = idPart;
    mostrarSelectorFormatoModalTarjeta('square');
    const ligaSelector = document.getElementById('shareLigaSelectorContainer');
    if (ligaSelector) ligaSelector.style.display = 'none';

    const data = getShareSourceData();
    const match = findShareMatchById(data, idPart);
    const myVote = (data.mvp_votos && idPart) ? data.mvp_votos[idPart] : null;
    let showFocusToggle = false;
    if (match && match.mvp_oficial && myVote) {
        let isHit = false;
        if (typeof window.isSameMvpPlayer === 'function') {
            isHit = window.isSameMvpPlayer(match.mvp_oficial, myVote);
        } else {
            const dorOf = (String(match.mvp_oficial).match(/#(\d+)/) || [])[1];
            const dorVo = (String(myVote).match(/#(\d+)/) || [])[1];
            isHit = (dorOf && dorVo) ? (parseInt(dorOf, 10) === parseInt(dorVo, 10)) : (String(match.mvp_oficial).trim().toLowerCase() === String(myVote).trim().toLowerCase());
        }
        showFocusToggle = !isHit;
    }
    const focusSelectorContainer = document.getElementById('shareMvpFocusSelectorContainer');
    if (focusSelectorContainer) {
        focusSelectorContainer.style.display = showFocusToggle ? 'block' : 'none';
        if (showFocusToggle && typeof window.syncMvpFocusUi === 'function') {
            window.syncMvpFocusUi('winner');
        }
    }

    const modal = document.getElementById('shareCardModal');
    if (modal) modal.style.display = 'flex';
    window.dibujarTarjetaCompartir();
};

window.abrirModalCompartirJornada = function(ligaDefault) {
    if (window._vcvCanvasImgCache) window._vcvCanvasImgCache.clear();
    ocultarControlesAdminModalTarjeta();
    window.currentShareMode = 'jornada';
    window.currentShareLiga = ligaDefault || (window.currentLiga || (window.appData && window.appData.ligas ? window.appData.ligas[0] : ''));
    mostrarSelectorFormatoModalTarjeta('square');

    const ligaSelector = document.getElementById('shareLigaSelectorContainer');
    const select = document.getElementById('shareLigaSelect');
    if (select && window.appData && window.appData.ligas) {
        select.innerHTML = window.appData.ligas.map(l => `<option value="${l}" ${l === window.currentShareLiga ? 'selected' : ''}>Liga ${l}</option>`).join('');
    }
    if (ligaSelector) ligaSelector.style.display = 'block';

    const modal = document.getElementById('shareCardModal');
    if (modal) modal.style.display = 'flex';
    window.dibujarTarjetaCompartir();
};

window.cambiarLigaCompartir = function(nuevaLiga) {
    window.currentShareLiga = nuevaLiga;
    window.dibujarTarjetaCompartir();
};

const SHARE_ASSET_VER = '20261216_v1';
let canvasFontsReadyPromise = null;

function waitForCanvasFonts() {
    if (!document.fonts) return Promise.resolve();
    if (!canvasFontsReadyPromise) {
        canvasFontsReadyPromise = Promise.race([
            Promise.all([
                document.fonts.ready,
                document.fonts.load('700 40px "Space Grotesk"'),
                document.fonts.load('700 20px "Plus Jakarta Sans"'),
                document.fonts.load('800 20px "Plus Jakarta Sans"')
            ]).catch(() => {}),
            new Promise(r => setTimeout(r, 1200))
        ]);
    }
    return canvasFontsReadyPromise;
}

// Helper para cargar imagen asíncrona en Canvas (con caché en memoria y decode)
function cargarImagenCanvas(src) {
    if (!src) return Promise.resolve(null);
    const cache = window._vcvCanvasImgCache || (window._vcvCanvasImgCache = new Map());
    if (cache.has(src)) return cache.get(src);
    const p = new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = async () => {
            try {
                if (typeof img.decode === 'function') await img.decode();
            } catch (e) {}
            resolve(img);
        };
        img.onerror = () => {
            cache.delete(src);
            resolve(null);
        };
        img.src = src;
    });
    cache.set(src, p);
    return p;
}

// Helper para cargar escudo de club (.png alta resolución primero con fallback a .webp)
async function cargarEscudoCanvas(teamName) {
    const slug = (window.getEscudoSlug ? window.getEscudoSlug(teamName) : String(teamName || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, ''));
    if (!slug) return null;
    const imPng = await cargarImagenCanvas(`files/images/escudos/${slug}.png?v=${SHARE_ASSET_VER}`);
    if (imPng) return imPng;
    return await cargarImagenCanvas(`files/images/escudos/${slug}.webp?v=${SHARE_ASSET_VER}`);
}

// Helper para cargar recorte de jugador usando URL estable para aprovechar caché HTTP/memoria
async function cargarFotoJugadorCanvas(info) {
    if (!info) return null;
    const ver = window._imgCacheBust ? String(window._imgCacheBust) : SHARE_ASSET_VER;
    if (info.dorsal) {
        let im = await cargarImagenCanvas(`files/images/jugadores/dorsal_${info.dorsal}.png?v=${ver}`);
        if (im) return im;
        im = await cargarImagenCanvas(`files/images/jugadores/dorsal_${info.dorsal}.jpeg?v=${ver}`);
        if (im) return im;
        im = await cargarImagenCanvas(`files/images/jugadores/dorsal_${info.dorsal}.jpg?v=${ver}`);
        if (im) return im;
        return await cargarImagenCanvas(`files/images/jugadores/dorsal_${info.dorsal}.webp?v=${ver}`);
    }
    if (info.photoSrc) {
        let src = info.photoSrc;
        if (!src.includes('?v=')) {
            src += (src.includes('?') ? '&' : '?') + 'v=' + ver;
        }
        return await cargarImagenCanvas(src);
    }
    return null;
}

// Helper: Atmósfera nocturna full-bleed estilo estudio deportivo (sin cajas rígidas)
function pintarAtmosferaEditorialCanvas(ctx, W, H, opts = {}) {
    const isStory = H > W;
    const baseGrad = ctx.createLinearGradient(0, 0, 0, H);
    baseGrad.addColorStop(0, '#1e0b2b');
    baseGrad.addColorStop(0.42, '#13061c');
    baseGrad.addColorStop(0.76, '#0b0311');
    baseGrad.addColorStop(1, '#060109');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, W, H);

    // Foco dorado superior derecho (efecto estadio)
    const flareGold = ctx.createRadialGradient(W * 0.78, H * 0.14, 20, W * 0.78, H * 0.14, isStory ? 760 : 620);
    flareGold.addColorStop(0, 'rgba(212, 175, 55, 0.22)');
    flareGold.addColorStop(0.45, 'rgba(212, 175, 55, 0.06)');
    flareGold.addColorStop(1, 'rgba(212, 175, 55, 0)');
    ctx.fillStyle = flareGold;
    ctx.fillRect(0, 0, W, H);

    // Foco morado eléctrico izquierdo-central
    const flarePurple = ctx.createRadialGradient(W * 0.18, H * 0.44, 30, W * 0.18, H * 0.44, isStory ? 780 : 620);
    flarePurple.addColorStop(0, 'rgba(138, 43, 182, 0.28)');
    flarePurple.addColorStop(0.55, 'rgba(93, 23, 137, 0.10)');
    flarePurple.addColorStop(1, 'rgba(93, 23, 137, 0)');
    ctx.fillStyle = flarePurple;
    ctx.fillRect(0, 0, W, H);

    if (opts.secondaryAccentRgb) {
        const flareBottom = ctx.createRadialGradient(W * 0.72, H * 0.76, 20, W * 0.72, H * 0.76, isStory ? 620 : 480);
        flareBottom.addColorStop(0, `rgba(${opts.secondaryAccentRgb}, 0.13)`);
        flareBottom.addColorStop(0.55, `rgba(${opts.secondaryAccentRgb}, 0.04)`);
        flareBottom.addColorStop(1, `rgba(${opts.secondaryAccentRgb}, 0)`);
        ctx.fillStyle = flareBottom;
        ctx.fillRect(0, 0, W, H);
    }

    // Bandas diagonales arquitectónicas sutiles (dinamismo deportivo)
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.015)';
    ctx.beginPath();
    ctx.moveTo(W * 0.36, 0);
    ctx.lineTo(W * 0.78, 0);
    ctx.lineTo(W * 0.22, H);
    ctx.lineTo(-W * 0.20, H);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(212, 175, 55, 0.05)';
    ctx.lineWidth = 1.5;
    for (let i = -2; i <= 6; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 220, 0);
        ctx.lineTo(i * 220 - (isStory ? 520 : 340), H);
        ctx.stroke();
    }
    ctx.restore();

    // Ticks minimalistas en las 4 esquinas (detalle editorial sin caja cerrada)
    ctx.save();
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.36)';
    ctx.lineWidth = 2.5;
    const m = isStory ? 34 : 26;
    const tick = 26;
    ctx.beginPath(); ctx.moveTo(m, m + tick); ctx.lineTo(m, m); ctx.lineTo(m + tick, m); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W - m - tick, m); ctx.lineTo(W - m, m); ctx.lineTo(W - m, m + tick); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(m, H - m - tick); ctx.lineTo(m, H - m); ctx.lineTo(m + tick, H - m); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W - m - tick, H - m); ctx.lineTo(W - m, H - m); ctx.lineTo(W - m, H - m - tick); ctx.stroke();
    ctx.restore();
}

// Helpers vectoriales nítidos para Canvas (evita emojis borrosos del sistema)
function drawVectorCrown(ctx, cx, cy, w, h, color) {
    ctx.save();
    ctx.fillStyle = color;
    const hw = w / 2, hh = h / 2;
    ctx.beginPath();
    ctx.moveTo(cx - hw, cy + hh * 0.45);
    ctx.lineTo(cx - hw * 0.92, cy - hh * 0.72);
    ctx.lineTo(cx - hw * 0.42, cy - hh * 0.05);
    ctx.lineTo(cx, cy - hh * 0.95);
    ctx.lineTo(cx + hw * 0.42, cy - hh * 0.05);
    ctx.lineTo(cx + hw * 0.92, cy - hh * 0.72);
    ctx.lineTo(cx + hw, cy + hh * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(cx - hw * 0.88, cy + hh * 0.62, hw * 1.76, Math.max(2, h * 0.18));
    ctx.restore();
}

function drawVectorStar(ctx, cx, cy, outerR, color) {
    ctx.save();
    ctx.fillStyle = color;
    const innerR = outerR * 0.44;
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
        const rad = (k % 2 === 0) ? outerR : innerR;
        const ang = -Math.PI / 2 + (k * Math.PI) / 5;
        const px = cx + Math.cos(ang) * rad;
        const py = cy + Math.sin(ang) * rad;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function drawVectorTarget(ctx, cx, cy, r, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.8, r * 0.18);
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.56, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(2, r * 0.22), 0, Math.PI * 2); ctx.fill();
    ctx.restore();
}

function drawVectorTrophy(ctx, cx, cy, size, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.8, size * 0.12);
    const hs = size / 2;
    // Copa
    ctx.beginPath();
    ctx.moveTo(cx - hs * 0.72, cy - hs * 0.72);
    ctx.lineTo(cx + hs * 0.72, cy - hs * 0.72);
    ctx.quadraticCurveTo(cx + hs * 0.66, cy + hs * 0.20, cx, cy + hs * 0.30);
    ctx.quadraticCurveTo(cx - hs * 0.66, cy + hs * 0.20, cx - hs * 0.72, cy - hs * 0.72);
    ctx.fill();
    // Asas
    ctx.beginPath();
    ctx.arc(cx - hs * 0.74, cy - hs * 0.36, hs * 0.28, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + hs * 0.74, cy - hs * 0.36, hs * 0.28, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    // Tallo + Base
    ctx.fillRect(cx - hs * 0.12, cy + hs * 0.28, hs * 0.24, hs * 0.36);
    ctx.fillRect(cx - hs * 0.48, cy + hs * 0.64, hs * 0.96, hs * 0.22);
    ctx.restore();
}

function drawVectorCheck(ctx, cx, cy, r, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, r * 0.20);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.44, cy + r * 0.04);
    ctx.lineTo(cx - r * 0.10, cy + r * 0.38);
    ctx.lineTo(cx + r * 0.46, cy - r * 0.34);
    ctx.stroke();
    ctx.restore();
}

function drawVectorLock(ctx, cx, cy, size, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    const w = size * 0.78, h = size * 0.56;
    ctx.lineWidth = Math.max(1.8, size * 0.14);
    ctx.beginPath();
    ctx.arc(cx, cy - h * 0.32, w * 0.30, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, cy - h * 0.18, w, h, Math.max(2, size * 0.14));
    ctx.fill();
    ctx.restore();
}

function drawVectorFlame(ctx, cx, cy, size, color) {
    ctx.save();
    ctx.fillStyle = color;
    const h = size;
    ctx.beginPath();
    ctx.moveTo(cx, cy - h * 0.55);
    ctx.bezierCurveTo(cx + h * 0.48, cy - h * 0.08, cx + h * 0.42, cy + h * 0.45, cx, cy + h * 0.52);
    ctx.bezierCurveTo(cx - h * 0.42, cy + h * 0.45, cx - h * 0.48, cy - h * 0.08, cx, cy - h * 0.55);
    ctx.fill();
    ctx.restore();
}

function drawVectorPin(ctx, cx, cy, size, color) {
    ctx.save();
    ctx.fillStyle = color;
    const r = size * 0.36;
    const topCy = cy - size * 0.14;
    const tipY = cy + size * 0.52;
    ctx.beginPath();
    ctx.arc(cx, topCy, r, Math.PI * 0.85, Math.PI * 0.15, false);
    ctx.lineTo(cx, tipY);
    ctx.closePath();
    ctx.moveTo(cx + r * 0.40, topCy);
    ctx.arc(cx, topCy, r * 0.40, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    ctx.restore();
}

function drawEditorialHeaderCanvas(ctx, W, H, vcvCrest, rightPrimary, rightSecondary, rightColor = '#f3ce5e') {
    const isStory = H > W;
    const marginX = isStory ? 68 : 56;
    const topY = isStory ? 122 : 48;

    let topBrandX = marginX;
    if (vcvCrest) {
        const crestS = isStory ? 42 : 40;
        drawImageContain(ctx, vcvCrest, marginX - 2, topY, crestS, crestS);
        topBrandX = marginX + crestS + 10;
    }

    ctx.fillStyle = '#d4af37';
    ctx.font = `900 ${isStory ? 25 : 24}px "Space Grotesk", sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText('VCV PLAY', topBrandX, topY + 26);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.font = `700 ${isStory ? 17 : 15}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText('TEMPORADA 2026/2027', topBrandX, topY + (isStory ? 48 : 45));

    if (rightPrimary) {
        ctx.fillStyle = rightColor;
        ctx.textAlign = 'right';
        drawTextFitted(ctx, rightPrimary, W - marginX, topY + (rightSecondary ? 24 : 30), 390, isStory ? 22 : 22, '900 "Space Grotesk", sans-serif', 14);
    }
    if (rightSecondary) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.textAlign = 'right';
        drawTextFitted(ctx, rightSecondary, W - marginX, topY + (isStory ? 47 : 44), 390, isStory ? 16 : 15, '700 "Plus Jakarta Sans", sans-serif', 12);
    }
}

function drawEditorialFooterCanvas(ctx, W, H, vcvCrest) {
    const isStory = H > W;
    const midX = W / 2;
    const footY = isStory ? 1726 : 1034;
    const footerTxt = 'VALLADOLID CLUB VOLEIBOL   ·   VCVPLAY.COM';
    ctx.font = `800 ${isStory ? 19 : 17}px "Space Grotesk", sans-serif`;
    const footW = ctx.measureText(footerTxt).width;
    if (vcvCrest) {
        const iconSize = isStory ? 24 : 21;
        const footTotal = iconSize + 11 + footW;
        const footStart = midX - footTotal / 2;
        ctx.save();
        ctx.globalAlpha = 0.65;
        drawImageContain(ctx, vcvCrest, footStart, footY - (iconSize * 0.76), iconSize, iconSize);
        ctx.restore();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
        ctx.textAlign = 'left';
        ctx.fillText(footerTxt, footStart + iconSize + 11, footY);
    } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
        ctx.textAlign = 'center';
        ctx.fillText(footerTxt, midX, footY);
    }
}

window.dibujarTarjetaCompartir = function() {
    const canvas = document.getElementById('shareCardCanvas');
    if (!canvas) return Promise.resolve();

    const seq = (window._shareCanvasRenderSeq = (window._shareCanvasRenderSeq || 0) + 1);
    const isStale = () => seq !== window._shareCanvasRenderSeq;

    const task = (async () => {
        await waitForCanvasFonts();
        if (isStale()) return;

        const isStory = (window.currentShareFormat === 'story');
        const W = 1080;
        const H = isStory ? 1920 : 1080;

        const offCanvas = document.createElement('canvas');
        offCanvas.width = W;
        offCanvas.height = H;
        const octx = offCanvas.getContext('2d');
        octx.imageSmoothingEnabled = true;
        octx.imageSmoothingQuality = 'high';

        const data = getShareSourceData();

        let uName = (typeof currentUser !== 'undefined' && currentUser) ? currentUser : (window.currentUser || (data.usuario || ''));
        if (!uName || uName === 'Invitado') {
            try {
                const ses = JSON.parse(localStorage.getItem('vcv_saved_session') || '{}');
                if (ses.usuario) uName = ses.usuario;
            } catch(e) {}
        }
        if (!uName) uName = 'Jugador';
        const nReal = data.nombre_real || (uName !== 'Jugador' && uName !== 'Invitado' ? uName : '');

        if (window.currentShareMode === 'match') {
            await dibujarTarjetaPartidoCanvas(octx, W, H, uName, nReal, data);
        } else if (window.currentShareMode === 'mvp') {
            if (isStory) {
                await dibujarTarjetaMvpStoryCanvas(octx, W, H, data, uName, nReal);
            } else {
                await dibujarTarjetaMvpCanvas(octx, W, H, uName, nReal, data);
            }
        } else {
            await dibujarTarjetaJornadaCanvas(octx, W, H, uName, nReal, data);
        }

        if (isStale()) return;

        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.clearRect(0, 0, W, H);
        ctx.drawImage(offCanvas, 0, 0);
    })();

    window._activeShareRenderPromise = task;
    return task;
};

// Downsampling progresivo (mitad por paso) para preservar nitidez en logos/retratos grandes
function drawImageStepped(ctx, img, dx, dy, dw, dh) {
    if (!img || dw <= 0 || dh <= 0) return;
    const sw = img.naturalWidth || img.width || 0;
    const sh = img.naturalHeight || img.height || 0;
    if (!sw || !sh) return;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const targetW = Math.max(1, Math.round(dw));
    const targetH = Math.max(1, Math.round(dh));
    if (sw <= targetW * 1.9 && sh <= targetH * 1.9) {
        ctx.drawImage(img, dx, dy, dw, dh);
        return;
    }

    try {
        let curSource = img;
        let cw = sw;
        let ch = sh;
        let steps = 0;
        while ((cw * 0.5 >= targetW * 1.05 || ch * 0.5 >= targetH * 1.05) && steps < 6) {
            const nw = Math.max(targetW, Math.round(cw * 0.5));
            const nh = Math.max(targetH, Math.round(ch * 0.5));
            if (nw === cw && nh === ch) break;
            const stepCanvas = document.createElement('canvas');
            stepCanvas.width = nw;
            stepCanvas.height = nh;
            const sctx = stepCanvas.getContext('2d');
            sctx.imageSmoothingEnabled = true;
            sctx.imageSmoothingQuality = 'high';
            sctx.drawImage(curSource, 0, 0, nw, nh);
            curSource = stepCanvas;
            cw = nw;
            ch = nh;
            steps++;
        }
        ctx.drawImage(curSource, dx, dy, dw, dh);
    } catch (e) {
        ctx.drawImage(img, dx, dy, dw, dh);
    }
}

// Helper para dibujar imagen preservando proporciones (object-fit: contain)
function drawImageContain(ctx, img, x, y, maxW, maxH) {
    if (!img) return;
    const iw = img.naturalWidth || img.width || 0;
    const ih = img.naturalHeight || img.height || 0;
    if (!iw || !ih) return;
    const ratio = Math.min(maxW / iw, maxH / ih);
    const nw = iw * ratio;
    const nh = ih * ratio;
    const nx = x + (maxW - nw) / 2;
    const ny = y + (maxH - nh) / 2;
    drawImageStepped(ctx, img, nx, ny, nw, nh);
}

// Helper para dibujar recortes de jugadores alineados abajo (object-position: bottom center)
function drawImageContainBottom(ctx, img, x, y, maxW, maxH) {
    if (!img) return;
    const iw = img.naturalWidth || img.width || 0;
    const ih = img.naturalHeight || img.height || 0;
    if (!iw || !ih) return;
    const ratio = Math.min(maxW / iw, maxH / ih);
    const nw = iw * ratio;
    const nh = ih * ratio;
    const nx = x + (maxW - nw) / 2;
    const ny = y + (maxH - nh);
    drawImageStepped(ctx, img, nx, ny, nw, nh);
}

const _imageVisibleAlphaBoundsCache = new WeakMap();

// Detecta el rectángulo visible real (alpha > 12) para evitar que los márgenes transparentes empequeñezcan a jugadores con pose ancha
function getImageVisibleAlphaBounds(img) {
    const iw = img.naturalWidth || img.width || 0;
    const ih = img.naturalHeight || img.height || 0;
    const fallback = { sx: 0, sy: 0, sw: iw, sh: ih };
    if (!iw || !ih) return fallback;
    if (_imageVisibleAlphaBoundsCache.has(img)) return _imageVisibleAlphaBoundsCache.get(img);

    try {
        const probeSize = 128;
        const probe = document.createElement('canvas');
        probe.width = probeSize;
        probe.height = probeSize;
        const pctx = probe.getContext('2d');
        pctx.clearRect(0, 0, probeSize, probeSize);
        pctx.drawImage(img, 0, 0, probeSize, probeSize);
        const data = pctx.getImageData(0, 0, probeSize, probeSize).data;

        let minX = probeSize, minY = probeSize, maxX = -1, maxY = -1;
        for (let py = 0; py < probeSize; py++) {
            for (let px = 0; px < probeSize; px++) {
                if (data[(py * probeSize + px) * 4 + 3] > 12) {
                    if (px < minX) minX = px;
                    if (px > maxX) maxX = px;
                    if (py < minY) minY = py;
                    if (py > maxY) maxY = py;
                }
            }
        }
        if (maxX < minX || maxY < minY) {
            _imageVisibleAlphaBoundsCache.set(img, fallback);
            return fallback;
        }

        const scaleX = iw / probeSize;
        const scaleY = ih / probeSize;
        const padX = Math.max(2, Math.ceil(scaleX) + 2);
        const padY = Math.max(2, Math.ceil(scaleY) + 2);

        const sx = Math.max(0, Math.floor(minX * scaleX) - padX);
        const sy = Math.max(0, Math.floor(minY * scaleY) - padY);
        const ex = Math.min(iw, Math.ceil((maxX + 1) * scaleX) + padX);
        const rawEy = Math.min(ih, Math.ceil((maxY + 1) * scaleY) + padY);
        const ey = (rawEy >= ih * 0.97) ? ih : rawEy;

        const bounds = { sx, sy, sw: Math.max(1, ex - sx), sh: Math.max(1, ey - sy) };
        _imageVisibleAlphaBoundsCache.set(img, bounds);
        return bounds;
    } catch (e) {
        _imageVisibleAlphaBoundsCache.set(img, fallback);
        return fallback;
    }
}

// Ajuste fino de altura y desplazamiento horizontal en tarjetas compartidas / Wrapped para igualar estatura entre poses anchas
window.JUGADOR_HERO_SHARE_CONFIG = {
    4:  { heightScale: 1.24, centerOffsetRatio: 0.04 },
    6:  { heightScale: 1.00, centerOffsetRatio: -0.04 },
    10: { heightScale: 0.96, centerOffsetRatio: 0.00 },
    21: { heightScale: 1.02, centerOffsetRatio: 0.05 }
};
window.getJugadorHeroShareConfig = function(dorsal) {
    return window.JUGADOR_HERO_SHARE_CONFIG[Number(dorsal)] || { heightScale: 1.0, centerOffsetRatio: 0.0 };
};

// Helper para dibujar recortes de jugadores igualando altura y disolviendo suavemente base o bordes que solapen con texto/límites
function drawImageContainBottomFaded(ctx, img, x, y, maxW, maxH, fadeStartRatio = 0.70, fadeEndRatio = 0.97, opts = null) {
    if (!img) return;
    const iw = img.naturalWidth || img.width || 0;
    const ih = img.naturalHeight || img.height || 0;
    if (!iw || !ih) return;

    const cfg = opts || {};
    const { sx, sy, sw, sh } = getImageVisibleAlphaBounds(img);
    let nw, nh, nx, ny;
    if (cfg.fitMode === 'height') {
        const hScale = Number(cfg.heightScale) > 0 ? Number(cfg.heightScale) : 1;
        const ratio = (maxH * hScale) / sh;
        nw = Math.max(1, Math.round(sw * ratio));
        nh = Math.max(1, Math.round(sh * ratio));
        const cx = (cfg.centerX !== undefined && cfg.centerX !== null) ? cfg.centerX : (x + maxW / 2);
        const offsetRatio = Number(cfg.centerOffsetRatio) || 0;
        nx = Math.round(cx - nw / 2 + offsetRatio * nw);
        ny = Math.round(y + (maxH - nh));
    } else {
        const ratio = Math.min(maxW / sw, maxH / sh);
        nw = Math.max(1, Math.round(sw * ratio));
        nh = Math.max(1, Math.round(sh * ratio));
        nx = Math.round(x + (maxW - nw) / 2);
        ny = Math.round(y + (maxH - nh));
    }

    let sourceImg = img;
    if (sx > 0 || sy > 0 || sw < iw || sh < ih) {
        try {
            const trimCanvas = document.createElement('canvas');
            trimCanvas.width = sw;
            trimCanvas.height = sh;
            const tctx = trimCanvas.getContext('2d');
            tctx.clearRect(0, 0, sw, sh);
            tctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
            sourceImg = trimCanvas;
        } catch (e) {
            sourceImg = img;
        }
    }

    try {
        const off = document.createElement('canvas');
        off.width = Math.max(1, nw);
        off.height = Math.max(1, nh);
        const octx = off.getContext('2d');
        octx.imageSmoothingEnabled = true;
        octx.imageSmoothingQuality = 'high';
        octx.clearRect(0, 0, off.width, off.height);
        drawImageStepped(octx, sourceImg, 0, 0, off.width, off.height);

        octx.globalCompositeOperation = 'destination-out';
        const applyFade = (gx0, gy0, gx1, gy1, rx, ry, rw, rh) => {
            if (rw <= 0 || rh <= 0) return;
            const grad = octx.createLinearGradient(gx0, gy0, gx1, gy1);
            grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
            grad.addColorStop(0.35, 'rgba(0, 0, 0, 0.22)');
            grad.addColorStop(0.70, 'rgba(0, 0, 0, 0.68)');
            grad.addColorStop(1, 'rgba(0, 0, 0, 1)');
            octx.fillStyle = grad;
            octx.fillRect(rx, ry, rw, rh);
        };

        // Difuminado inferior estándar (0 = visible arriba -> 1 = borrado abajo)
        const fadeY1 = Math.floor(off.height * fadeStartRatio);
        const fadeY2 = Math.max(fadeY1 + 2, Math.ceil(off.height * fadeEndRatio));
        applyFade(0, fadeY1, 0, fadeY2, 0, fadeY1, off.width, off.height - fadeY1);

        // Difuminado derecho si solapa con texto o borde derecho
        if (Array.isArray(cfg.fadeRightX)) {
            const trigR = cfg.fadeRightTriggerX !== undefined ? cfg.fadeRightTriggerX : cfg.fadeRightX[0];
            if ((nx + nw) > trigR) {
                const lr0 = cfg.fadeRightX[0] - nx;
                const lr1 = cfg.fadeRightX[1] - nx;
                if (lr0 < off.width && lr1 > lr0) {
                    const rx = Math.max(0, Math.floor(lr0));
                    applyFade(lr0, 0, lr1, 0, rx, 0, off.width - rx, off.height);
                }
            }
        }

        // Difuminado izquierdo si sobresale al margen izquierdo
        if (Array.isArray(cfg.fadeLeftX)) {
            const trigL = cfg.fadeLeftTriggerX !== undefined ? cfg.fadeLeftTriggerX : cfg.fadeLeftX[1];
            if (nx < trigL) {
                const ll0 = cfg.fadeLeftX[0] - nx;
                const ll1 = cfg.fadeLeftX[1] - nx;
                if (ll1 > 0 && ll1 > ll0) {
                    applyFade(ll1, 0, ll0, 0, 0, 0, Math.min(off.width, Math.ceil(ll1)), off.height);
                }
            }
        }

        // Difuminado superior si sobresale hacia el separador superior
        if (Array.isArray(cfg.fadeTopY)) {
            const trigT = cfg.fadeTopTriggerY !== undefined ? cfg.fadeTopTriggerY : cfg.fadeTopY[1];
            if (ny < trigT) {
                const lt0 = cfg.fadeTopY[0] - ny;
                const lt1 = cfg.fadeTopY[1] - ny;
                if (lt1 > 0 && lt1 > lt0) {
                    applyFade(0, lt1, 0, lt0, 0, 0, off.width, Math.min(off.height, Math.ceil(lt1)));
                }
            }
        }

        octx.globalCompositeOperation = 'source-over';

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(off, nx, ny, nw, nh);
    } catch (e) {
        drawImageStepped(ctx, sourceImg, nx, ny, nw, nh);
    }
}

// Helper para auto-ajustar tamaño de fuente y que nunca se desborde del ancho máximo permitido
function drawTextFitted(ctx, text, x, y, maxW, baseFontSize, fontSpec = '"Plus Jakarta Sans", sans-serif', minFontSize = 14) {
    if (!text) return;
    let size = baseFontSize;
    
    // Extraer peso si viene incluido (ej: '900 sans-serif' o '800 "Space Grotesk"')
    let weight = 'normal';
    let family = fontSpec;
    const parts = fontSpec.trim().split(/\s+/);
    if (parts.length > 1 && (/^(normal|bold|bolder|lighter|[1-9]00)$/i.test(parts[0]))) {
        weight = parts[0];
        family = parts.slice(1).join(' ');
    }

    ctx.font = `${weight} ${size}px ${family}`;
    let measured = ctx.measureText(text).width;
    while (measured > maxW && size > minFontSize) {
        size -= 1;
        ctx.font = `${weight} ${size}px ${family}`;
        measured = ctx.measureText(text).width;
    }
    // Si aún con minFontSize sobrepasa, recortar con elipsis
    let displayText = String(text);
    if (measured > maxW) {
        while (displayText.length > 3 && ctx.measureText(displayText + '...').width > maxW) {
            displayText = displayText.slice(0, -1);
        }
        displayText = displayText + '...';
    }
    ctx.fillText(displayText, x, y);
}

function drawEditorialRule(ctx, x1, x2, y, alphaMid = 0.45, lineWidth = 1.5, alphaEdge = 0) {
    const grad = ctx.createLinearGradient(x1, 0, x2, 0);
    grad.addColorStop(0, `rgba(212, 175, 55, ${alphaEdge})`);
    grad.addColorStop(0.5, `rgba(212, 175, 55, ${alphaMid})`);
    grad.addColorStop(1, `rgba(212, 175, 55, ${alphaEdge})`);
    ctx.strokeStyle = grad;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();
}

function drawTextWrappedCentered(ctx, text, cx, startY, maxW, lineH, baseFontSize, fontSpec = '900 "Space Grotesk", sans-serif', minFontSize = 14, maxLines = 2) {
    const raw = String(text || '').trim();
    if (!raw) return 0;
    let weight = 'normal', family = fontSpec;
    const parts = fontSpec.trim().split(/\s+/);
    if (parts.length > 1 && (/^(normal|bold|bolder|lighter|[1-9]00)$/i.test(parts[0]))) {
        weight = parts[0];
        family = parts.slice(1).join(' ');
    }
    ctx.textAlign = 'center';
    ctx.font = `${weight} ${baseFontSize}px ${family}`;
    if (ctx.measureText(raw).width <= maxW || maxLines <= 1) {
        drawTextFitted(ctx, raw, cx, startY, maxW, baseFontSize, fontSpec, minFontSize);
        return 1;
    }

    const words = raw.split(/\s+/);
    if (words.length >= 2 && maxLines >= 2) {
        let bestSplit = -1;
        let bestDiff = Infinity;
        for (let i = 1; i < words.length; i++) {
            const l1 = words.slice(0, i).join(' ');
            const l2 = words.slice(i).join(' ');
            const w1 = ctx.measureText(l1).width;
            const w2 = ctx.measureText(l2).width;
            const diff = Math.abs(w1 - w2) + Math.max(0, Math.max(w1, w2) - maxW) * 3;
            if (diff < bestDiff) {
                bestDiff = diff;
                bestSplit = i;
            }
        }
        if (bestSplit > 0) {
            const line1 = words.slice(0, bestSplit).join(' ');
            const line2 = words.slice(bestSplit).join(' ');
            // Fit font so both lines look harmonious
            let sz = baseFontSize;
            ctx.font = `${weight} ${sz}px ${family}`;
            while (sz > minFontSize && (ctx.measureText(line1).width > maxW || ctx.measureText(line2).width > maxW)) {
                sz -= 1;
                ctx.font = `${weight} ${sz}px ${family}`;
            }
            const usedFontSpec = `${weight} ${family}`;
            drawTextFitted(ctx, line1, cx, startY, maxW, sz, usedFontSpec, minFontSize);
            drawTextFitted(ctx, line2, cx, startY + lineH, maxW, sz, usedFontSpec, minFontSize);
            return 2;
        }
    }
    drawTextFitted(ctx, raw, cx, startY, maxW, baseFontSize, fontSpec, minFontSize);
    return 1;
}

async function loadUserAvatarEntry(data, targetUser) {
    const cleanUser = String(targetUser || 'J').trim();
    const initials = (cleanUser.substring(0, 2) || 'VC').toUpperCase();
    const lowerUser = cleanUser.toLowerCase();

    // 1. Obtener badges del usuario (tolerante a mayúsculas/minúsculas y buscando en todas las fuentes disponibles)
    let badges = [];
    const searchInsigniasSources = [
        data && data.insignias,
        window.appData && window.appData.insignias,
        window.historialDataCache && window.historialDataCache.insignias
    ];

    for (const insObj of searchInsigniasSources) {
        if (!insObj || typeof insObj !== 'object') continue;
        if (Array.isArray(insObj[cleanUser])) {
            badges = insObj[cleanUser];
            break;
        }
        const foundKey = Object.keys(insObj).find(k => k.toLowerCase() === lowerUser);
        if (foundKey && Array.isArray(insObj[foundKey])) {
            badges = insObj[foundKey];
            break;
        }
    }

    // 2. Extraer avatar o custom badge
    let pickedBadge = badges.find(b => b && b.type === 'avatar' && (b.emoji || b.url || b.icon));
    if (!pickedBadge) {
        pickedBadge = badges.find(b => b && (b.type === 'custom' || b.type === 'insignia_personalizada') && (b.emoji || b.icon || b.url));
    }

    let raw = pickedBadge ? (pickedBadge.emoji || pickedBadge.icon || pickedBadge.url) : null;

    // 3. Fallback directo si es el usuario logueado o si coincide con la sesión
    if (!raw) {
        const isCurrent = (typeof currentUser !== 'undefined' && currentUser && currentUser.toLowerCase() === lowerUser) ||
                          (data && data.usuario && data.usuario.toLowerCase() === lowerUser) ||
                          (window.appData && window.appData.usuario && window.appData.usuario.toLowerCase() === lowerUser);
        if (isCurrent) {
            const rawIns = (data && data.mi_insignia_raw) || (window.appData && window.appData.mi_insignia_raw) || null;
            if (rawIns) {
                if (rawIns.Avatar_Url && String(rawIns.Avatar_Url).trim() !== '') {
                    raw = String(rawIns.Avatar_Url).trim();
                } else if (rawIns.Custom_Emoji && String(rawIns.Custom_Emoji).trim() !== '') {
                    raw = String(rawIns.Custom_Emoji).trim();
                }
            }
            if (!raw) {
                const checkDirectFields = [
                    data && data.avatar_url,
                    data && data.custom_emoji,
                    window.appData && window.appData.avatar_url,
                    window.appData && window.appData.custom_emoji
                ];
                for (const f of checkDirectFields) {
                    if (f && String(f).trim() !== '') {
                        raw = String(f).trim();
                        break;
                    }
                }
            }
        }
    }

    if (!raw || String(raw).trim() === '') {
        return { img: null, emoji: null, initials };
    }

    raw = String(raw).trim();
    if (typeof sanitizeImgUrl === 'function') raw = sanitizeImgUrl(raw);
    const lower = raw.toLowerCase();
    const isImageRef = lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.webp') || lower.endsWith('.svg') || lower.endsWith('.gif') || lower.startsWith('http') || lower.startsWith('data:image/');
    if (isImageRef) {
        const src = (raw.includes('/') || raw.startsWith('http') || raw.startsWith('data:image/')) ? raw : ('files/images/' + raw);
        const img = await cargarImagenCanvas(src);
        if (img) return { img, emoji: null, initials };
        return { img: null, emoji: null, initials };
    }
    return { img: null, emoji: raw, initials };
}

function drawShareUserMedallion(ctx, cx, cy, r, avEntry, ringColor = '#d4af37', lineWidth = 3, isLeader = false) {
    ctx.save();
    const bgGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    bgGrad.addColorStop(0, '#6a2c70');
    bgGrad.addColorStop(1, '#2d103d');
    ctx.fillStyle = bgGrad;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();

    if (avEntry && avEntry.img) {
        ctx.save();
        ctx.beginPath(); ctx.arc(cx, cy, r - 2, 0, Math.PI * 2); ctx.clip();
        const iw = avEntry.img.naturalWidth || avEntry.img.width || 1;
        const ih = avEntry.img.naturalHeight || avEntry.img.height || 1;
        const ratio = Math.max((r * 2) / iw, (r * 2) / ih);
        const nw = iw * ratio;
        const nh = ih * ratio;
        drawImageStepped(ctx, avEntry.img, cx - nw / 2, cy - nh / 2, nw, nh);
        ctx.restore();
    } else if (avEntry && avEntry.emoji) {
        ctx.save();
        ctx.fillStyle = '#ffffff';
        let emFontSz = Math.round(r * 1.15);
        ctx.font = `${emFontSz}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", "Segoe UI Symbol", "Android Emoji", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const emStr = String(avEntry.emoji).trim();
        const emW = ctx.measureText(emStr).width;
        const maxW = r * 1.7;
        if (emW > maxW && emW > 0) {
            emFontSz = Math.max(12, Math.round(emFontSz * (maxW / emW)));
            ctx.font = `${emFontSz}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", "Segoe UI Symbol", "Android Emoji", sans-serif`;
        }
        ctx.fillText(emStr, cx, cy + Math.round(r * 0.04));
        ctx.restore();
    } else {
        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.font = `900 ${Math.round(r * 0.78)}px "Space Grotesk", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText((avEntry && avEntry.initials) || 'VC', cx, cy + Math.round(r * 0.27));
        ctx.restore();
    }

    ctx.strokeStyle = ringColor;
    ctx.lineWidth = lineWidth;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();

    if (isLeader) {
        const bx = cx + r * 0.72;
        const by = cy - r * 0.72;
        ctx.fillStyle = '#ffd700';
        ctx.beginPath(); ctx.arc(bx, by, Math.max(12, Math.round(r * 0.28)), 0, Math.PI * 2); ctx.fill();
        drawVectorCrown(ctx, bx, by + 1, Math.max(12, Math.round(r * 0.28)), Math.max(8, Math.round(r * 0.19)), '#16071f');
    }
    ctx.restore();
}

function resolveMatchLeagueContext(data, match, uName) {
    if (!data || !data.clasificaciones || !uName) return null;
    const clasifKeys = Object.keys(data.clasificaciones);
    if (clasifKeys.length === 0) return null;
    const userLeagues = (Array.isArray(data.ligas) && data.ligas.length > 0) ? data.ligas : clasifKeys;
    const eqLocalL = String((match && match.equipo_local) || '').trim().toLowerCase();
    const eqRivalL = String((match && match.rival) || '').trim().toLowerCase();

    const matchesLeagueTeams = (ligaName) => {
        if (!ligaName || !Array.isArray(data.ligas_equipos) || data.ligas_equipos.length === 0) return false;
        const ligaLow = ligaName.trim().toLowerCase();
        for (const row of data.ligas_equipos) {
            if (row.Liga && row.Liga.trim().toLowerCase() === ligaLow) {
                for (const col in row) {
                    if (col !== 'Liga' && row[col] && (row[col].toString().toUpperCase() === 'X' || row[col] === true || row[col] === 1)) {
                        const cL = col.trim().toLowerCase();
                        if ((eqLocalL && cL === eqLocalL) || (eqRivalL && cL === eqRivalL)) return true;
                    }
                }
            }
            const eqName = String(row.Equipo || row.equipo || '').trim().toLowerCase();
            const val = row[ligaName];
            if (eqName && val && (val.toString().toUpperCase() === 'X' || val === true || val === 1)) {
                if ((eqLocalL && eqName === eqLocalL) || (eqRivalL && eqName === eqRivalL)) return true;
            }
        }
        return false;
    };

    const specificCandidates = userLeagues.filter(l => l && l.trim().toLowerCase() !== 'general' && Array.isArray(data.clasificaciones[l]) && matchesLeagueTeams(l));
    const ordered = [
        ...specificCandidates,
        ...userLeagues.filter(l => l && l.trim().toLowerCase() === 'general' && Array.isArray(data.clasificaciones[l])),
        ...userLeagues.filter(l => l && Array.isArray(data.clasificaciones[l]) && !specificCandidates.includes(l) && l.trim().toLowerCase() !== 'general')
    ];

    for (const liga of ordered) {
        const ranking = data.clasificaciones[liga] || [];
        if (ranking.length === 0) continue;
        const idx = ranking.findIndex(r => r && r.jugador === uName);
        if (idx !== -1) {
            const entry = ranking[idx];
            const realRank = ranking.findIndex(x => x && x.puntos === entry.puntos) + 1;
            return { liga, rank: realRank, pts: entry.puntos || 0, total: ranking.length };
        }
    }
    return null;
}

function formatMatchShortTeamName(name) {
    let s = String(name || '').trim();
    if (!s) return 'VCV';
    s = s.replace(/^Universidad de Valladolid\s+VCV$/i, 'Univ. Valladolid VCV');
    s = s.replace(/^Valladolid CV\s+/i, 'CV ');
    return s;
}

function getUserTeamPerformanceStats(data, match, uName) {
    if (!data || !match || !uName || uName === 'Invitado' || uName === 'Jugador') return null;
    const loggedUser = String(data.usuario || '').trim();
    if (loggedUser && uName !== loggedUser) return null;
    const predsMap = data.predicciones_usuario || data.mis_predicciones;
    if (!predsMap) return null;

    const locRaw = String(match.equipo_local || '').trim();
    const rivRaw = String(match.rival || '').trim();
    const followed = Array.isArray(data.mis_equipos_siguiendo) ? data.mis_equipos_siguiendo.filter(Boolean) : [];
    let targetTeam = locRaw;
    if (followed.length > 0 && rivRaw && !followed.includes(locRaw) && followed.includes(rivRaw)) {
        targetTeam = rivRaw;
    }
    const targetL = targetTeam.trim().toLowerCase();
    if (!targetL) return null;

    const rules = data.reglas || {};
    const numOr = (v, fb) => (v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v))) ? Number(v) : fb;
    const ptsGanador = numOr(rules.ganador, 3);
    const ptsSets = numOr(rules.sets, 5);
    const ptsDiffExacta = numOr(rules.diff_exacta, 2);
    const maxDistancia = numOr(rules.max_dist, 10);
    const pctMvp = numOr(rules.pct_mvp, 10);

    const pMap = {};
    (data.todos_partidos || []).forEach(p => { if (p && p.id_partido) pMap[p.id_partido] = p; });
    (data.equipos || []).forEach(p => { if (p && p.id_partido && !pMap[p.id_partido]) pMap[p.id_partido] = p; });

    let matchesPlayed = 0;
    let totalBasePts = 0;
    let recordPts = 0;
    let winnerHits = 0;
    let exactSetsHits = 0;

    for (const p of Object.values(pMap)) {
        const pLocL = String(p.equipo_local || '').trim().toLowerCase();
        const pRivL = String(p.rival || '').trim().toLowerCase();
        if (pLocL !== targetL && pRivL !== targetL) continue;
        if (!p.oficial_sets || !String(p.oficial_sets).includes('-')) continue;

        const pred = predsMap[p.id_partido];
        if (!pred || !pred.sets || !String(pred.sets).includes('-')) continue;

        const oSets = String(p.oficial_sets).split('-');
        const uSets = String(pred.sets).split('-');
        if (oSets.length !== 2 || uSets.length !== 2) continue;

        const oLocalWin = parseInt(oSets[0], 10) > parseInt(oSets[1], 10);
        const uLocalWin = parseInt(uSets[0], 10) > parseInt(uSets[1], 10);
        const ofNorm = String(p.oficial_sets).replace(/\s+/g, '');
        const uNorm = String(pred.sets).replace(/\s+/g, '');

        let mPts = 0;
        if (uLocalWin === oLocalWin) {
            mPts += ptsGanador;
            winnerHits++;
        }
        if (uNorm === ofNorm) {
            mPts += ptsSets;
            exactSetsHits++;
        }

        if (p.oficial_parciales && String(p.oficial_parciales).trim() !== '') {
            let oDiff = 0;
            const setsP = String(p.oficial_parciales).split(',');
            for (const sp of setsP) {
                const nums = sp.split('-');
                if (nums.length === 2) oDiff += (parseInt(nums[0], 10) - parseInt(nums[1], 10));
            }
            let uDiff = parseInt(pred.puntos, 10) || 0;
            if (pred.signo && String(pred.signo).toLowerCase().includes('en contra')) uDiff = -uDiff;
            const dist = Math.abs(oDiff - uDiff);
            if (dist === 0) mPts += ptsDiffExacta;
            else if (maxDistancia > 0 && dist < maxDistancia) {
                mPts += Math.round(ptsDiffExacta * ((maxDistancia - dist) / maxDistancia));
            }
        }

        if (p.mvp_oficial && mPts > 0 && pctMvp > 0 && data.mvp_votos && data.mvp_votos[p.id_partido]) {
            const rawVote = data.mvp_votos[p.id_partido];
            let isMvpHit = false;
            if (typeof window.isSameMvpPlayer === 'function') {
                isMvpHit = window.isSameMvpPlayer(p.mvp_oficial, rawVote);
            } else {
                const dorOf = (String(p.mvp_oficial).match(/#(\d+)/) || [])[1];
                const dorVo = (String(rawVote).match(/#(\d+)/) || [])[1];
                isMvpHit = (dorOf && dorVo)
                    ? (parseInt(dorOf, 10) === parseInt(dorVo, 10))
                    : (String(p.mvp_oficial).trim().toLowerCase() === String(rawVote).trim().toLowerCase());
            }
            if (isMvpHit) {
                mPts += Math.ceil(mPts * (pctMvp / 100));
            }
        }

        matchesPlayed++;
        totalBasePts += mPts;
        if (mPts > recordPts) recordPts = mPts;
    }

    if (matchesPlayed === 0) return null;
    const rawAvg = totalBasePts / matchesPlayed;
    const avgPts = Number.isInteger(rawAvg) ? String(rawAvg) : rawAvg.toFixed(1).replace(/\.0$/, '');

    return {
        team: targetTeam,
        shortTeam: formatMatchShortTeamName(targetTeam),
        matchesPlayed,
        totalPts: totalBasePts,
        avgPts,
        recordPts,
        winnerHits,
        exactSetsHits
    };
}

function createTintedLogoCanvas(img, color) {
    if (!img) return null;
    try {
        const w = img.naturalWidth || img.width || 0;
        const h = img.naturalHeight || img.height || 0;
        if (!w || !h) return null;
        const off = document.createElement('canvas');
        off.width = w;
        off.height = h;
        const octx = off.getContext('2d');
        octx.imageSmoothingEnabled = true;
        octx.imageSmoothingQuality = 'high';
        octx.clearRect(0, 0, w, h);
        octx.drawImage(img, 0, 0, w, h);
        octx.globalCompositeOperation = 'source-in';
        octx.fillStyle = color;
        octx.fillRect(0, 0, w, h);
        octx.globalCompositeOperation = 'source-over';
        return off;
    } catch (e) {
        return img;
    }
}

function drawArcedText(ctx, text, cx, cy, textRadius, isTop, font, color, extraTrackingPx = 1.6) {
    const str = String(text || '');
    if (!str) return;
    ctx.save();
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const chars = Array.from(str);
    const widths = chars.map(ch => ctx.measureText(ch).width);
    const totalLen = widths.reduce((a, b) => a + b, 0) + extraTrackingPx * Math.max(0, chars.length - 1);
    const totalTheta = totalLen / Math.max(1, textRadius);

    if (isTop) {
        let theta = -Math.PI / 2 - totalTheta / 2;
        for (let i = 0; i < chars.length; i++) {
            const w = widths[i];
            theta += (w / 2) / textRadius;
            const px = cx + Math.cos(theta) * textRadius;
            const py = cy + Math.sin(theta) * textRadius;
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(theta + Math.PI / 2);
            ctx.fillText(chars[i], 0, 0);
            ctx.restore();
            theta += (w / 2 + extraTrackingPx) / textRadius;
        }
    } else {
        let theta = Math.PI / 2 + totalTheta / 2;
        for (let i = 0; i < chars.length; i++) {
            const w = widths[i];
            theta -= (w / 2) / textRadius;
            const px = cx + Math.cos(theta) * textRadius;
            const py = cy + Math.sin(theta) * textRadius;
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(theta - Math.PI / 2);
            ctx.fillText(chars[i], 0, 0);
            ctx.restore();
            theta -= (w / 2 + extraTrackingPx) / textRadius;
        }
    }
    ctx.restore();
}

function drawValcylMvpStamp(ctx, cx, cy, r, angleDeg, valcylCleanImg, rawCat) {
    const k = r / 80;
    const cleanWhiteLogo = createTintedLogoCanvas(valcylCleanImg, '#ffffff') || valcylCleanImg;
    const catUpper = String(rawCat || 'SUPERLIGA 2').toUpperCase();
    const bottomTxt = (catUpper.includes('SM2') || catUpper.includes('SUPERLIGA') || catUpper === 'VOLEIBOL')
        ? 'SUPERLIGA 2'
        : catUpper.slice(0, 16);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((angleDeg * Math.PI) / 180);

    // Base oscura traslúcida con sombra proyectada sobre el jugador
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = Math.round(22 * k);
    ctx.shadowOffsetY = Math.round(6 * k);
    ctx.fillStyle = 'rgba(14, 4, 24, 0.88)';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Brillo radial metálico interior
    const innerSheen = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.05, 0, 0, r);
    innerSheen.addColorStop(0, 'rgba(243, 206, 94, 0.16)');
    innerSheen.addColorStop(0.55, 'rgba(93, 23, 137, 0.12)');
    innerSheen.addColorStop(1, 'rgba(10, 3, 16, 0.06)');
    ctx.fillStyle = innerSheen;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Anillo exterior metálico dorado
    const ringGrad = ctx.createLinearGradient(-r, -r, r, r);
    ringGrad.addColorStop(0, '#ffe694');
    ringGrad.addColorStop(0.35, '#d4af37');
    ringGrad.addColorStop(0.7, '#9c7310');
    ringGrad.addColorStop(1, '#f3ce5e');
    ctx.strokeStyle = ringGrad;
    ctx.lineWidth = Math.max(2.4, 2.8 * k);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // Pista fina exterior e interior
    const rTrackOuter = r - 5.5 * k;
    const rIn = r * 0.63;
    ctx.strokeStyle = 'rgba(243, 206, 94, 0.34)';
    ctx.lineWidth = Math.max(1, 1.1 * k);
    ctx.beginPath();
    ctx.arc(0, 0, rTrackOuter, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(22, 7, 38, 0.56)';
    ctx.beginPath();
    ctx.arc(0, 0, rIn, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(243, 206, 94, 0.72)';
    ctx.lineWidth = Math.max(1.2, 1.5 * k);
    ctx.beginPath();
    ctx.arc(0, 0, rIn, 0, Math.PI * 2);
    ctx.stroke();

    // Estrellas separadoras en el ecuador del anillo
    const textR = (rTrackOuter + rIn) * 0.5;
    drawVectorStar(ctx, -textR, 0, 4.2 * k, '#ffd700');
    drawVectorStar(ctx, textR, 0, 4.2 * k, '#ffd700');

    // Tipografía curva superior e inferior
    drawArcedText(
        ctx,
        'PREMIO MVP',
        0,
        0,
        textR,
        true,
        `900 ${Math.round(12 * k)}px "Space Grotesk", sans-serif`,
        '#ffd700',
        2.1 * k
    );
    drawArcedText(
        ctx,
        bottomTxt,
        0,
        0,
        textR,
        false,
        `900 ${Math.round(10.5 * k)}px "Space Grotesk", sans-serif`,
        'rgba(255, 255, 255, 0.92)',
        1.7 * k
    );

    // Logotipo central VALCYL en blanco nítido (ligero ajuste óptico arriba por el ancho inferior de VALVULERÍA)
    if (cleanWhiteLogo) {
        ctx.save();
        ctx.shadowColor = 'rgba(255, 215, 0, 0.25)';
        ctx.shadowBlur = Math.round(10 * k);
        const logoW = rIn * 1.32;
        const logoH = rIn * 1.15;
        drawImageContain(ctx, cleanWhiteLogo, -logoW / 2, -logoH / 2 - rIn * 0.05, logoW, logoH);
        ctx.restore();
    } else {
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `900 ${Math.round(18 * k)}px "Space Grotesk", sans-serif`;
        ctx.fillText('VALCYL', 0, -4 * k);
        ctx.fillStyle = '#f3ce5e';
        ctx.font = `800 ${Math.round(8.5 * k)}px "Space Grotesk", sans-serif`;
        ctx.fillText('VALVULERÍA', 0, 14 * k);
    }

    ctx.restore();
}


function getShareCardFilename() {
    const suffix = (window.currentShareFormat === 'story') ? '_story_1080x1920.png' : '_1080x1080.png';
    if (window.currentShareMode === 'mvp') {
        if (window.isMvpAdminClubCard) return 'mvp_valcyl_ganador' + suffix;
        return 'vcv_play_mvp' + suffix;
    }
    if (window.currentShareMode === 'match') {
        return 'vcv_play_partido' + suffix;
    }
    return 'vcv_play_clasificacion' + suffix;
}

window.ejecutarCompartirTarjeta = async function() {
    const canvas = document.getElementById('shareCardCanvas');
    if (!canvas) return;
    if (window._activeShareRenderPromise) {
        try { await window._activeShareRenderPromise; } catch(e) {}
    }

    const data = getShareSourceData();
    const uName = (typeof currentUser !== 'undefined' && currentUser) ? currentUser : (data.usuario || 'Jugador');
    let shareTitle = 'VCV Play 26/27';
    let shareText = '';
    const shareUrl = window.location.origin.includes('http') ? window.location.origin : 'https://vcvplay.com';
    let pctMvpVal = (data.reglas && data.reglas.pct_mvp !== undefined) ? data.reglas.pct_mvp : 10;

    if (window.currentShareMode === 'match') {
        const idPart = window.currentShareMatchId;
        const match = findShareMatchById(data, idPart);

        if (match) {
            const locName = (match.ubicacion === 'LOCAL') ? match.equipo_local : match.rival;
            const visName = (match.ubicacion === 'LOCAL') ? match.rival : match.equipo_local;
            const pUser = (data.predicciones_usuario && data.predicciones_usuario[match.id_partido])
                ? data.predicciones_usuario[match.id_partido]
                : ((data.mis_predicciones && data.mis_predicciones[match.id_partido]) || null);

            const hasOficialSets = Boolean(match.oficial_sets && String(match.oficial_sets).trim() !== '');
            const yaJugado = Boolean(hasOficialSets || match.estado === 'FINALIZADO' || (match.estado === 'CERRADO' && hasOficialSets));

            if (yaJugado) {
                if (pUser && pUser.sets) {
                    shareText = `🏐 Resultado final ${match.oficial_sets} en el ${locName} vs ${visName}. ¡Mi pronóstico fue ${pUser.sets}! Consulta el ranking en VCV Play:`;
                } else {
                    shareText = `🏐 Resultado final ${match.oficial_sets} en el ${locName} vs ${visName}. ¡Sigue las clasificaciones en VCV Play!`;
                }
            } else if (pUser && pUser.sets) {
                shareText = `🏐 ¡Mi pronóstico para el ${locName} vs ${visName} en VCV Play es ${pUser.sets}! ¿Te atreves a competir conmigo? 🏆 Regístrate gratis en:`;
            } else {
                shareText = `🏐 ¡Sigue el ${locName} vs ${visName} en VCV Play! Pronostica los resultados de los partidos del club y compite en el ranking:`;
            }
            shareTitle = `${locName} vs ${visName} | VCV Play`;
        } else {
            shareText = `🏐 ¡Echa un vistazo a mi pronóstico en VCV Play! Únete a la liga y compite con nosotros:`;
        }
    } else if (window.currentShareMode === 'mvp') {
        const idPart = window.currentShareMatchId;
        const match = findShareMatchById(data, idPart);

        const locName = match ? ((match.ubicacion === 'LOCAL') ? match.equipo_local : match.rival) : 'VCV';
        const visName = match ? ((match.ubicacion === 'LOCAL') ? match.rival : match.equipo_local) : 'Rival';
        const uVote = (data.mvp_votos && idPart) ? data.mvp_votos[idPart] : null;
        const votingClosed = isMvpVotingClosedForMatch(match);

        if (window.isMvpAdminClubCard) {
            let winOv = window.currentShareWinnerOverride || (match && match.mvp_oficial) || 'Jugador';
            let oInf = window.parseCandInfo(winOv);
            shareText = `👑 ¡MVP VALCYL! ${oInf.apodo} ha sido elegido como el Jugador Más Valioso en el partido ${locName} vs ${visName}. ¡Consulta los detalles en VCV Play!`;
            shareTitle = `👑 MVP VALCYL: ${oInf.apodo} | ${locName} vs ${visName}`;
        } else if (match && match.mvp_oficial) {
            let oInf = window.parseCandInfo(match.mvp_oficial);
            let isHit = false;
            if (uVote) {
                if (typeof window.isSameMvpPlayer === 'function') {
                    isHit = window.isSameMvpPlayer(match.mvp_oficial, uVote);
                } else {
                    let dorOf = (String(match.mvp_oficial).match(/#(\d+)/) || [])[1];
                    let dorVo = (String(uVote).match(/#(\d+)/) || [])[1];
                    if (dorOf && dorVo) isHit = (parseInt(dorOf, 10) === parseInt(dorVo, 10));
                    else isHit = (String(match.mvp_oficial).trim().toLowerCase() === String(uVote).trim().toLowerCase());
                }
            }

            if (isHit) {
                shareText = `👑 ¡Acerté el MVP VALCYL del partido ${locName} vs ${visName}! El ganador ha sido ${oInf.apodo} (+${pctMvpVal}% bonus ganado). ¡Juega tú también en VCV Play!`;
                shareTitle = `MVP VALCYL: ${oInf.apodo} | ${locName} vs ${visName}`;
            } else if (uVote && window.currentShareMvpFocus === 'vote') {
                let vInf = window.parseCandInfo(uVote);
                shareText = `⭐ ¡Mi voto MVP VALCYL en el ${locName} vs ${visName} fue para ${vInf.dorsal ? '#' + vInf.dorsal + ' ' : ''}${vInf.apodo}! El ganador final fue ${oInf.apodo}. ¡Juega en VCV Play!`;
                shareTitle = `Mi Voto MVP VALCYL: ${vInf.apodo} | ${locName} vs ${visName}`;
            } else {
                shareText = `👑 El MVP VALCYL del partido ${locName} vs ${visName} es ${oInf.apodo}. ¡Descubre todas las estadísticas y compite en VCV Play!`;
                shareTitle = `MVP VALCYL: ${oInf.apodo} | ${locName} vs ${visName}`;
            }
        } else if (uVote) {
            let vInf = window.parseCandInfo(uVote);
            shareText = `⭐ ¡Mi candidato a MVP VALCYL en el ${locName} vs ${visName} es ${vInf.dorsal ? '#' + vInf.dorsal + ' ' : ''}${vInf.apodo}! ¿Cuál es el tuyo? Vota en VCV Play:`;
            shareTitle = `Mi Voto MVP VALCYL: ${vInf.apodo} | VCV Play`;
        } else if (votingClosed) {
            shareText = `⭐ ¡Votación MVP VALCYL cerrada para el ${locName} vs ${visName}! Muy pronto conoceremos al ganador en VCV Play:`;
            shareTitle = `MVP VALCYL | ${locName} vs ${visName}`;
        } else {
            shareText = `⭐ ¡Vota al MVP VALCYL del partido ${locName} vs ${visName} en VCV Play y llévate un +${pctMvpVal}% de bonus en tus puntos! Regístrate gratis en:`;
            shareTitle = `Vota al MVP VALCYL | ${locName} vs ${visName}`;
        }
    } else {
        const liga = window.currentShareLiga || (data.ligas ? data.ligas[0] : 'General');
        let pos = '-';
        let pts = '0';
        if (data.clasificaciones && data.clasificaciones[liga]) {
            const ranking = data.clasificaciones[liga];
            const row = ranking.find(r => r.jugador === uName);
            if (row) {
                const realRank = ranking.findIndex(x => x.puntos === row.puntos) + 1;
                pos = '#' + realRank;
                pts = row.puntos;
            }
        }
        shareText = `🏆 ¡Voy ${pos} con ${pts} puntos en la Liga ${liga} de VCV Play! ¿Podrás superarme? Entra y juega gratis:`;
        shareTitle = `Ranking Liga ${liga} | VCV Play`;
    }

    canvas.toBlob(async function(blob) {
        if (!blob) {
            alert('No se pudo generar la imagen.');
            return;
        }
        const dlFilename = getShareCardFilename();
        const file = new File([blob], dlFilename, { type: 'image/png' });

        if (navigator.canShare && navigator.canShare({ files: [file] })) {
            try {
                await navigator.share({
                    title: shareTitle,
                    text: shareText,
                    url: shareUrl,
                    files: [file]
                });
            } catch(e) {
                // Cancelado por el usuario o navegador
            }
        } else if (navigator.share) {
            try {
                await navigator.share({
                    title: shareTitle,
                    text: shareText,
                    url: shareUrl
                });
            } catch(e) {}
        } else {
            window.descargarTarjetaCanvas();
        }
    }, 'image/png');
};

window.descargarTarjetaCanvas = async function() {
    const canvas = document.getElementById('shareCardCanvas');
    if (!canvas) return;
    if (window._activeShareRenderPromise) {
        try { await window._activeShareRenderPromise; } catch(e) {}
    }
    const filename = getShareCardFilename();
    if (canvas.toBlob) {
        canvas.toBlob(function(blob) {
            if (!blob) {
                const fallbackLink = document.createElement('a');
                fallbackLink.download = filename;
                fallbackLink.href = canvas.toDataURL('image/png');
                fallbackLink.click();
                return;
            }
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.download = filename;
            link.href = url;
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 10000);
        }, 'image/png');
        return;
    }
    const link = document.createElement('a');
    link.download = filename;
    link.href = canvas.toDataURL('image/png');
    link.click();
};

