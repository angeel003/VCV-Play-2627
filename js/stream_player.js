// ============================================================================
// STREAM PLAYER MODULE: MINI-REPRODUCTOR INLINE, FLOTANTE IN-APP Y PIP EXTERNO
// ============================================================================
(function() {
    const state = {
        activeMatchId: null,
        mode: null, // 'inline' | 'floating' | 'docpip'
        inlineSlot: null,
        pipWindow: null,
        minimized: false,
        muted: false,
        muteToggledByUser: false,
        autoStarted: false,
        dismissedAutoPlayIds: new Set(),
        autoPlayInFlight: false
    };

    function findMatchById(matchId) {
        const data = window.appData || {};
        const lists = [data.equipos, data.todos_partidos, data.calendario_procesado];
        for (const arr of lists) {
            if (!Array.isArray(arr)) continue;
            const found = arr.find(m => m && String(m.id_partido) === String(matchId));
            if (found) return found;
        }
        return null;
    }

    const LIVE_MATCH_WINDOW_MS = 3 * 60 * 60 * 1000;

    function isMatchLiveNow(match, nowMs = Date.now()) {
        if (!match) return false;
        const hasOfficial = Boolean(match.oficial_sets && String(match.oficial_sets).trim() !== '');
        if (hasOfficial || match.estado === 'FINALIZADO') return false;
        const ts = Number(match.timestamp) || 0;
        if (ts <= 0) return false;
        const elapsed = nowMs - ts;
        return elapsed >= 0 && elapsed <= LIVE_MATCH_WINDOW_MS;
    }
    window.isMatchLiveNow = isMatchLiveNow;

    function isMatchFinishedForVod(match, nowMs = Date.now()) {
        if (!match) return false;
        const hasOfficial = Boolean(match.oficial_sets && String(match.oficial_sets).trim() !== '');
        if (hasOfficial || match.estado === 'FINALIZADO') return true;
        const ts = Number(match.timestamp) || 0;
        return ts > 0 && (nowMs - ts) > LIVE_MATCH_WINDOW_MS;
    }

    function shouldOpenDirectExternal(match, srcInfo) {
        if (!srcInfo) return true;
        if (srcInfo.canEmbed) return false;
        if (srcInfo.needsResolve) {
            // Siroko TV solo tiene reproductor embebible cuando el partido ya terminó y está grabado
            return !isMatchFinishedForVod(match);
        }
        return true;
    }

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    window.resolveStreamSource = function(rawUrl, opts = {}) {
        const cleanUrl = String(rawUrl || '').trim();
        if (!cleanUrl) return { canEmbed: false, kind: 'external', provider: 'Streaming', embedUrl: '', rawUrl: '' };
        const muted = Boolean(opts && opts.muted);

        let parsed;
        try {
            parsed = new URL(cleanUrl);
        } catch (e) {
            return { canEmbed: false, kind: 'external', provider: 'Streaming', embedUrl: '', rawUrl: cleanUrl };
        }

        const host = parsed.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
        const path = parsed.pathname || '';

        // 1. YouTube (watch, live, youtu.be, shorts, embed)
        let ytId = '';
        if (host === 'youtu.be') {
            ytId = path.replace(/^\/+/, '').split('/')[0];
        } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
            if (path.startsWith('/watch')) {
                ytId = parsed.searchParams.get('v') || '';
            } else {
                const segs = path.replace(/^\/+/, '').split('/');
                if (['live', 'embed', 'shorts', 'v'].includes(segs[0]) && segs[1]) {
                    ytId = segs[1];
                }
            }
        }
        if (ytId) {
            const safeYtId = encodeURIComponent(ytId);
            const originParam = (window.location && window.location.origin && /^https?:\/\//i.test(window.location.origin))
                ? `&origin=${encodeURIComponent(window.location.origin)}`
                : '';
            return {
                canEmbed: true,
                kind: 'iframe',
                provider: 'YouTube',
                embedUrl: `https://www.youtube.com/embed/${safeYtId}?autoplay=1${muted ? '&mute=1' : ''}&enablejsapi=1${originParam}&rel=0&playsinline=1&modestbranding=1`,
                rawUrl: cleanUrl
            };
        }

        // 2. Twitch (canal o VOD)
        if (host === 'twitch.tv') {
            const parentHost = (window.location && window.location.hostname) ? window.location.hostname : 'localhost';
            const segs = path.replace(/^\/+/, '').split('/').filter(Boolean);
            if (segs[0] === 'videos' && segs[1]) {
                return {
                    canEmbed: true,
                    kind: 'iframe',
                    provider: 'Twitch',
                    embedUrl: `https://player.twitch.tv/?video=${encodeURIComponent(segs[1])}&parent=${encodeURIComponent(parentHost)}&autoplay=true${muted ? '&muted=true' : ''}`,
                    rawUrl: cleanUrl
                };
            }
            if (segs[0]) {
                return {
                    canEmbed: true,
                    kind: 'iframe',
                    provider: 'Twitch',
                    embedUrl: `https://player.twitch.tv/?channel=${encodeURIComponent(segs[0])}&parent=${encodeURIComponent(parentHost)}&autoplay=true${muted ? '&muted=true' : ''}`,
                    rawUrl: cleanUrl
                };
            }
        }

        // 3. Vimeo
        if (host === 'vimeo.com') {
            const vid = path.replace(/^\/+/, '').split('/')[0];
            if (vid && /^\d+$/.test(vid)) {
                return {
                    canEmbed: true,
                    kind: 'iframe',
                    provider: 'Vimeo',
                    embedUrl: `https://player.vimeo.com/video/${vid}?autoplay=1${muted ? '&muted=1' : ''}`,
                    rawUrl: cleanUrl
                };
            }
        }

        // 4. Siroko TV (/tv/es/embed/12345 directo o /tv/es/video/... pendiente de resolver)
        if (host === 'siroko.com' && path.startsWith('/tv/')) {
            if (/\/tv\/(?:[a-z]{2}\/)?embed\/\d+/i.test(path)) {
                return {
                    canEmbed: true,
                    kind: 'iframe',
                    provider: 'Siroko TV',
                    embedUrl: `${parsed.origin}${path}`,
                    rawUrl: cleanUrl
                };
            }
            const knownEntry = LOCAL_SIROKO_EMBEDS[path];
            if (knownEntry && typeof knownEntry === 'object' && knownEntry.isLive) {
                return {
                    canEmbed: false,
                    isLive: true,
                    needsResolve: true,
                    kind: 'external',
                    provider: 'Siroko TV',
                    embedUrl: '',
                    rawUrl: cleanUrl,
                    cacheKey: path
                };
            }
            const knownPathEmb = typeof knownEntry === 'string' ? knownEntry : '';
            return {
                canEmbed: Boolean(knownPathEmb),
                needsResolve: true,
                kind: knownPathEmb ? 'iframe' : 'external',
                provider: 'Siroko TV',
                embedUrl: knownPathEmb || '',
                rawUrl: cleanUrl,
                cacheKey: path
            };
        }

        // 5. Archivo multimedia directo
        if (/\.(mp4|webm|ogg|m3u8)(\?|$)/i.test(cleanUrl)) {
            return {
                canEmbed: true,
                kind: 'video',
                provider: 'Vídeo Directo',
                embedUrl: cleanUrl,
                rawUrl: cleanUrl
            };
        }

        // 6. Plataformas que bloquean iframe (TikTok, etc.)
        let provider = 'Web Externa';
        if (host.includes('tiktok.com')) provider = 'TikTok';
        else if (host.includes('instagram.com')) provider = 'Instagram';
        else if (host.includes('facebook.com') || host.includes('fb.watch')) provider = 'Facebook';

        return {
            canEmbed: false,
            kind: 'external',
            provider,
            embedUrl: '',
            rawUrl: cleanUrl
        };
    };

    const LOCAL_SIROKO_EMBEDS = {
        '/tv/es/video/sm2-26-27-gr-c-jornada-1-universidad-de-granada-universidad-de-valladolid-vcv': 'https://www.siroko.com/tv/es/embed/9597',
        '/tv/es/video/sm2-gr-c-26-27-jornada-2-universidad-de-valladolid-vcv-cde-parla-voley': 'https://www.siroko.com/tv/es/embed/9759',
        '/tv/es/video/sm2-jornada-4-universidad-de-valladolid-vcv-club-voleibol-oviedo': 'https://www.siroko.com/tv/es/embed/10082',
        '/tv/es/video/sm2-grupo-c-26-27-jornada-5-club-voleibol-dumbria-universidad-de-valladolid-vcv': 'https://www.siroko.com/tv/es/embed/10298',
        '/tv/es/video/sm2-grupo-c-jornada-6-universidad-de-valladolid-vcv-arenal-emeve': 'https://www.siroko.com/tv/es/embed/10529',
        '/tv/es/video/sm2-grupo-c-jornada-7-voley-playa-madrid-universidad-de-valladolid-vcv': 'https://www.siroko.com/tv/es/embed/10893',
        '/tv/es/video/sm2-grupo-c-26-27-jornada-8-universidad-de-valladolid-vcv-cox-cv-collado-villalba': 'https://www.siroko.com/tv/es/embed/11132'
    };
    const resolvedSirokoCache = new Map();

    async function resolveStreamSourceAsync(rawUrl, opts = {}) {
        const base = window.resolveStreamSource(rawUrl, opts);
        if (!base.needsResolve) return base;
        if (resolvedSirokoCache.has(base.rawUrl)) {
            const cached = resolvedSirokoCache.get(base.rawUrl);
            if (cached && cached.expiresAt > Date.now()) {
                if (cached.is_live) {
                    return { ...base, canEmbed: false, isLive: true, isProcessing: false, kind: 'external', embedUrl: '' };
                }
                if (cached.is_processing) {
                    return { ...base, canEmbed: false, isLive: false, isProcessing: true, kind: 'external', embedUrl: '' };
                }
                if (cached.embed_url) {
                    return { ...base, canEmbed: true, isLive: false, isProcessing: false, kind: 'iframe', embedUrl: cached.embed_url };
                }
            }
        }
        try {
            const endpoint = window.scriptURL || '/api/vcv';
            const res = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'resolve_stream_embed', url: base.rawUrl })
            });
            if (res.ok) {
                const json = await res.json();
                if (json && json.status === 'success') {
                    const ttl = (json.is_live || json.is_processing) ? 90000 : 3600000;
                    resolvedSirokoCache.set(base.rawUrl, { ...json, expiresAt: Date.now() + ttl });
                    if (json.is_live) {
                        return { ...base, canEmbed: false, isLive: true, isProcessing: false, kind: 'external', embedUrl: '' };
                    }
                    if (json.is_processing) {
                        return { ...base, canEmbed: false, isLive: false, isProcessing: true, kind: 'external', embedUrl: '' };
                    }
                    if (json.embed_url) {
                        return { ...base, canEmbed: true, isLive: false, isProcessing: false, kind: 'iframe', embedUrl: json.embed_url };
                    }
                }
            }
        } catch (e) {}
        return base;
    }

    window.buildStreamingBtnHtml = function(eq, opts = {}) {
        if (!eq) return '';
        const options = typeof opts === 'string' ? { extraStyle: opts, showDisabled: true } : (opts || {});
        const showDisabled = options.showDisabled !== false;
        const extraStyle = options.extraStyle || '';
        const hasStream = Boolean(eq.streaming && String(eq.streaming).trim() !== '');
        if (!hasStream) {
            return showDisabled
                ? `<button type="button" class="btn-streaming-v2 disabled" disabled style="${extraStyle}"><i data-lucide="play-square" style="width:13px;height:13px;"></i> Sin enlace</button>`
                : '';
        }
        const srcInfo = window.resolveStreamSource(eq.streaming);
        if (shouldOpenDirectExternal(eq, srcInfo)) {
            return `<a href="${escapeHtml(srcInfo.rawUrl)}" target="_blank" rel="noopener noreferrer" class="btn-streaming-v2 active" style="${extraStyle}" title="Ver en ${escapeHtml(srcInfo.provider)}"><i data-lucide="external-link" style="width:12px;height:12px;"></i> Streaming</a>`;
        }
        const rawId = String(eq.id_partido || '');
        const attrId = escapeHtml(rawId);
        const jsId = rawId.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        const isActive = state.activeMatchId && String(state.activeMatchId) === rawId;
        const label = isActive ? 'Viendo' : 'Streaming';
        return `<button type="button" class="btn-streaming-v2 active ${isActive ? 'is-playing' : ''}" data-stream-btn="${attrId}" style="${extraStyle}" onclick="window.toggleInlineStream('${jsId}', this)"><i data-lucide="${isActive ? 'tv' : 'play'}" style="width:13px;height:13px;"></i> ${label}</button>`;
    };

    function refreshAllStreamButtons() {
        document.querySelectorAll('[data-stream-btn]').forEach(btn => {
            const id = btn.getAttribute('data-stream-btn');
            const isPlaying = Boolean(state.activeMatchId && String(state.activeMatchId) === String(id));
            btn.classList.toggle('is-playing', isPlaying);
            btn.innerHTML = isPlaying
                ? '<i data-lucide="tv" style="width:13px;height:13px;"></i> Viendo'
                : '<i data-lucide="play" style="width:13px;height:13px;"></i> Streaming';
        });
        if (typeof window.renderLucideIcons === 'function') {
            window.renderLucideIcons();
        } else if (window.lucide) {
            window.lucide.createIcons();
        }
    }

    function getMatchTitle(match) {
        if (!match) return 'Directo VCV Play';
        const loc = match.ubicacion === 'LOCAL' ? match.equipo_local : (match.rival || match.equipo_local);
        const vis = match.ubicacion === 'LOCAL' ? match.rival : match.equipo_local;
        return `${loc || ''} vs ${vis || ''}`.trim();
    }

    function buildMediaMarkup(srcInfo, titleStr, mediaBoxId, opts = {}) {
        if (srcInfo.kind === 'iframe') {
            return `
            <div class="stream-media-stage" id="${mediaBoxId}">
                <iframe
                    src="${escapeHtml(srcInfo.embedUrl)}"
                    title="${escapeHtml(titleStr)}"
                    data-stream-provider="${escapeHtml(srcInfo.provider)}"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                    allowfullscreen
                    playsinline
                    referrerpolicy="strict-origin-when-cross-origin">
                </iframe>
            </div>`;
        }
        if (srcInfo.kind === 'video') {
            const mutedAttr = (opts && opts.muted) ? ' muted' : '';
            return `
            <div class="stream-media-stage" id="${mediaBoxId}">
                <video src="${escapeHtml(srcInfo.embedUrl)}" controls autoplay${mutedAttr} playsinline></video>
            </div>`;
        }
        const isMobile = /Android|iPhone|iPad|iPod/i.test((navigator && navigator.userAgent) || '');
        const badgeTxt = srcInfo.isLive
            ? `🔴 DIRECTO EN ${escapeHtml(srcInfo.provider).toUpperCase()}`
            : (srcInfo.isProcessing
                ? `⏳ GRABACIÓN EN PROCESO · ${escapeHtml(srcInfo.provider).toUpperCase()}`
                : `📺 ${escapeHtml(srcInfo.provider)}`);
        const descHtml = srcInfo.isLive
            ? `El directo en vivo de <b>${escapeHtml(srcInfo.provider)}</b> solo se reproduce desde su propia web (los partidos ya grabados sí se ven aquí). Ábrelo directamente para verlo en vivo.`
            : (srcInfo.isProcessing
                ? `El directo acaba de terminar y <b>${escapeHtml(srcInfo.provider)}</b> todavía está procesando y publicando el vídeo en diferido. En cuanto lo habiliten se podrá reproducir aquí directamente.`
                : `<b>${escapeHtml(srcInfo.provider)}</b> no permite incrustar su reproductor dentro de otras webs; ábrelo directamente en su web/app.`);
        const extLabel = srcInfo.isLive
            ? `Ver directo en ${escapeHtml(srcInfo.provider)} ↗`
            : (srcInfo.isProcessing
                ? `Comprobar en ${escapeHtml(srcInfo.provider)} ↗`
                : `Abrir en ${escapeHtml(srcInfo.provider)} ↗`);
        const popupBtnHtml = isMobile
            ? ''
            : `<button type="button" class="stream-ext-btn primary" onclick="window.openExternalStreamPopup('${escapeHtml(srcInfo.rawUrl).replace(/'/g, '&#39;')}')">
                    🗗 Ventana flotante
                </button>`;
        const extBtnClass = isMobile ? 'stream-ext-btn primary' : 'stream-ext-btn secondary';
        return `
        <div class="stream-external-stage" id="${mediaBoxId}">
            <div class="stream-ext-badge">${badgeTxt}</div>
            <p class="stream-ext-desc">
                ${descHtml}
            </p>
            <div class="stream-ext-actions">
                ${popupBtnHtml}
                <a href="${escapeHtml(srcInfo.rawUrl)}" target="_blank" rel="noopener noreferrer" class="${extBtnClass}">
                    ${extLabel}
                </a>
            </div>
        </div>`;
    }

    const ICON_SVG = {
        pip: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 9V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10c0 1.1.9 2 2 2h4"/><rect width="10" height="7" x="12" y="13" rx="2"/></svg>',
        fs: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" x2="14" y1="3" y2="10"/><line x1="3" x2="10" y1="21" y2="14"/></svg>',
        unfs: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" x2="21" y1="10" y2="3"/><line x1="3" x2="10" y1="21" y2="14"/></svg>',
        ext: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" x2="21" y1="14" y2="3"/></svg>',
        min: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
        exp: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6"/></svg>',
        close: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',
        muted: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/></svg>',
        unmuted: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>'
    };

    function canControlMute(srcInfo) {
        return Boolean(
            srcInfo &&
            srcInfo.canEmbed &&
            (srcInfo.kind === 'video' || ['YouTube', 'Twitch', 'Vimeo'].includes(srcInfo.provider))
        );
    }

    function applyMediaMute(stage, nextMuted) {
        if (!stage) return;
        const videoEl = stage.querySelector('video');
        if (videoEl) {
            videoEl.muted = nextMuted;
            if (!nextMuted) {
                if (typeof videoEl.volume === 'number' && videoEl.volume === 0) {
                    videoEl.volume = 1;
                }
                if (videoEl.paused && typeof videoEl.play === 'function') {
                    try {
                        const playRes = videoEl.play();
                        if (playRes && typeof playRes.catch === 'function') playRes.catch(() => {});
                    } catch (e) {}
                }
            }
            return;
        }
        const iframe = stage.querySelector('iframe');
        if (!iframe) return;
        const provider = iframe.getAttribute('data-stream-provider') || '';
        if (provider === 'YouTube') {
            if (iframe.contentWindow && typeof iframe.contentWindow.postMessage === 'function') {
                const postYt = (func, args = []) => {
                    iframe.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
                };
                if (nextMuted) {
                    postYt('mute');
                } else {
                    postYt('unMute');
                    postYt('setVolume', [100]);
                    postYt('playVideo');
                }
            }
        } else if (provider === 'Vimeo') {
            if (iframe.contentWindow && typeof iframe.contentWindow.postMessage === 'function') {
                iframe.contentWindow.postMessage(JSON.stringify({ method: 'setMuted', value: nextMuted }), '*');
                iframe.contentWindow.postMessage(JSON.stringify({ method: 'setVolume', value: nextMuted ? 0 : 1 }), '*');
            }
        } else if (provider === 'Twitch' && iframe.src) {
            try {
                const u = new URL(iframe.src);
                u.searchParams.set('muted', nextMuted ? 'true' : 'false');
                u.searchParams.set('autoplay', 'true');
                iframe.src = u.toString();
            } catch (e) {}
        }
    }

    function bindIframeMuteSync(containerEl, mediaId, srcInfo) {
        if (!containerEl || !srcInfo || !['YouTube', 'Vimeo'].includes(srcInfo.provider)) return;
        const stage = containerEl.querySelector(`#${mediaId}`) || (typeof document.getElementById === 'function' ? document.getElementById(mediaId) : null);
        const iframe = stage ? stage.querySelector('iframe') : null;
        if (!iframe || typeof iframe.addEventListener !== 'function') return;
        iframe.addEventListener('load', () => {
            if (state.muteToggledByUser) {
                applyMediaMute(stage, state.muted);
            }
        }, { once: true });
    }

    window.toggleStreamMute = function(mediaBoxId, btnEl) {
        const nextMuted = !state.muted;
        state.muted = nextMuted;
        state.muteToggledByUser = true;

        const targetBtn = btnEl || (typeof document.querySelector === 'function' ? document.querySelector(`[data-stream-mute-btn="${mediaBoxId}"]`) : null);
        if (targetBtn) {
            if (targetBtn.classList && typeof targetBtn.classList.toggle === 'function') {
                targetBtn.classList.toggle('is-muted', nextMuted);
            }
            targetBtn.innerHTML = nextMuted ? ICON_SVG.muted : ICON_SVG.unmuted;
            const label = nextMuted ? 'Activar sonido' : 'Silenciar';
            targetBtn.title = label;
            if (typeof targetBtn.setAttribute === 'function') {
                targetBtn.setAttribute('aria-label', label);
                targetBtn.setAttribute('aria-pressed', nextMuted ? 'true' : 'false');
            }
        }

        const stage = typeof document.getElementById === 'function' ? document.getElementById(mediaBoxId) : null;
        applyMediaMute(stage, nextMuted);
    };

    function canCrossAppPip(srcInfo) {
        if (!srcInfo || !srcInfo.canEmbed) return false;
        const isMobile = /Android|iPhone|iPad|iPod/i.test((navigator && navigator.userAgent) || '');
        if (srcInfo.type === 'video') {
            const proto = (typeof HTMLVideoElement !== 'undefined') ? HTMLVideoElement.prototype : null;
            return Boolean(
                document.pictureInPictureEnabled ||
                (proto && (typeof proto.requestPictureInPicture === 'function' || typeof proto.webkitSetPresentationMode === 'function'))
            );
        }
        const hasDocPip = Boolean('documentPictureInPicture' in window && window.documentPictureInPicture && typeof window.documentPictureInPicture.requestWindow === 'function');
        return hasDocPip || !isMobile;
    }

    function buildPlayerCardHtml(match, srcInfo, contextMode, opts = {}) {
        const titleStr = getMatchTitle(match);
        const mediaId = contextMode === 'floating' ? 'vcv-stream-media-floating' : `vcv-stream-media-${escapeHtml(match.id_partido)}`;
        const isFloating = contextMode === 'floating';
        const safeJsId = escapeHtml(match.id_partido).replace(/'/g, '&#39;');

        const pipOrCompactBtn = isFloating
            ? `<button type="button" class="stream-ctrl-btn stream-ctrl-icon" title="${state.minimized ? 'Expandir mini-reproductor' : 'Minimizar barra'}" aria-label="Minimizar o expandir" onclick="window.toggleFloatingStreamCompact()">${state.minimized ? ICON_SVG.exp : ICON_SVG.min}</button>`
            : (canCrossAppPip(srcInfo)
                ? `<button type="button" class="stream-ctrl-btn stream-ctrl-icon" title="Ventana flotante (sobre otras apps)" aria-label="Ventana flotante" onclick="window.openSmartFloatingStream('${safeJsId}', '${mediaId}')">${ICON_SVG.pip}</button>`
                : '');

        const isMuted = Boolean(opts && opts.muted);
        const muteBtn = canControlMute(srcInfo)
            ? `<button type="button" class="stream-ctrl-btn stream-ctrl-icon ${isMuted ? 'is-muted' : ''}" data-stream-mute-btn="${mediaId}" title="${isMuted ? 'Activar sonido' : 'Silenciar'}" aria-label="${isMuted ? 'Activar sonido' : 'Silenciar'}" aria-pressed="${isMuted ? 'true' : 'false'}" onclick="window.toggleStreamMute('${mediaId}', this)">${isMuted ? ICON_SVG.muted : ICON_SVG.unmuted}</button>`
            : '';

        const hasOfficial = Boolean(match.oficial_sets && String(match.oficial_sets).trim() !== '');
        const isPlayingNow = isMatchLiveNow(match);
        const inlineLabel = isPlayingNow
            ? `En directo · ${srcInfo.provider}`
            : (hasOfficial ? `Diferido · ${srcInfo.provider}` : `Streaming · ${srcInfo.provider}`);

        const metaHtml = isFloating
            ? `<div class="stream-player-meta">
                    <span class="stream-live-dot"></span>
                    <span class="stream-player-title" title="${escapeHtml(titleStr)}">${escapeHtml(titleStr)}</span>
                </div>`
            : `<div class="stream-player-meta is-compact-label">
                    <span class="stream-live-dot ${isPlayingNow ? '' : 'is-vod'}"></span>
                    <span class="stream-player-title">${escapeHtml(inlineLabel)}</span>
                </div>`;

        return `
        <div class="stream-player-shell ${isFloating ? 'is-floating' : 'is-inline'} ${isFloating && state.minimized ? 'is-compact' : ''}">
            <div class="stream-player-bar" ${isFloating ? 'data-stream-drag-handle="1"' : ''}>
                ${metaHtml}
                <div class="stream-player-controls">
                    ${pipOrCompactBtn}
                    ${muteBtn}
                    <a href="${escapeHtml(srcInfo.rawUrl)}" target="_blank" rel="noopener noreferrer" class="stream-ctrl-btn stream-ctrl-icon" title="Abrir en web/app original" aria-label="Abrir enlace original">${ICON_SVG.ext}</a>
                    <button type="button" class="stream-ctrl-btn stream-ctrl-icon close" title="Cerrar reproductor" aria-label="Cerrar reproductor" onclick="window.closeStreamPlayer()">${ICON_SVG.close}</button>
                </div>
            </div>
            <div class="stream-player-body">
                ${buildMediaMarkup(srcInfo, titleStr, mediaId, opts)}
            </div>
        </div>`;
    }

    function clearInlineSlot() {
        document.querySelectorAll('.stream-inline-slot').forEach(slot => {
            slot.innerHTML = '';
            slot.style.display = 'none';
        });
        state.inlineSlot = null;
    }

    function removeFloatingShell() {
        const el = document.getElementById('vcvFloatingPlayer');
        if (el) el.remove();
    }

    function closeDocPipIfOpen() {
        if (state.pipWindow && !state.pipWindow.closed) {
            try { state.pipWindow.close(); } catch (e) {}
        }
        state.pipWindow = null;
    }

    window.closeStreamPlayer = function(opts = {}) {
        if (state.activeMatchId && !(opts && opts.skipDismiss)) {
            state.dismissedAutoPlayIds.add(String(state.activeMatchId));
        }
        clearInlineSlot();
        removeFloatingShell();
        closeDocPipIfOpen();
        if (document.body && document.body.classList) {
            document.body.classList.remove('stream-fs-lock');
        }
        state.activeMatchId = null;
        state.mode = null;
        state.minimized = false;
        state.muted = false;
        state.muteToggledByUser = false;
        state.autoStarted = false;
        refreshAllStreamButtons();
    };

    window.toggleInlineStream = async function(matchId, btnEl, opts = {}) {
        const match = findMatchById(matchId);
        if (!match || !match.streaming) return;

        const isAutoPlay = Boolean(opts && opts.autoPlay);
        const isMuted = Boolean(opts && opts.muted);
        const skipScroll = Boolean((opts && opts.skipScroll) || isAutoPlay);

        const card = btnEl ? btnEl.closest('.vcv-card-v2') : document.getElementById(`card-v2-${matchId}`);
        let slot = card ? card.querySelector('.stream-inline-slot') : null;

        // Si ya está abierto inline en esta misma tarjeta -> cerrar solo si es clic manual
        if (state.activeMatchId === String(matchId) && state.mode === 'inline' && slot && slot === state.inlineSlot && slot.isConnected) {
            if (isAutoPlay) return;
            window.closeStreamPlayer();
            return;
        }

        if (!isAutoPlay) {
            state.dismissedAutoPlayIds.delete(String(matchId));
        }

        const initialInfo = window.resolveStreamSource(match.streaming, { muted: isMuted });
        let srcInfo = initialInfo;

        if (isAutoPlay) {
            if (!initialInfo.canEmbed && !initialInfo.needsResolve) {
                return;
            }
            if (initialInfo.needsResolve) {
                if (shouldOpenDirectExternal(match, initialInfo)) {
                    return;
                }
                srcInfo = await resolveStreamSourceAsync(match.streaming, { muted: isMuted });
                if (!srcInfo || !srcInfo.canEmbed) return;
                if (state.dismissedAutoPlayIds.has(String(matchId))) return;
                if (state.activeMatchId && (String(state.activeMatchId) !== String(matchId) || (state.inlineSlot && state.inlineSlot.isConnected))) {
                    return;
                }
            }
        } else if (shouldOpenDirectExternal(match, initialInfo)) {
            const pop = (typeof window.open === 'function')
                ? window.open(initialInfo.rawUrl, '_blank', 'noopener,noreferrer')
                : null;
            if (pop) return;
            if (initialInfo.provider === 'Siroko TV') {
                srcInfo = { ...initialInfo, isLive: true, isProcessing: false };
            }
        }

        // Cerrar cualquier reproductor previo
        clearInlineSlot();
        removeFloatingShell();
        closeDocPipIfOpen();

        if (!slot && card) {
            slot = document.createElement('div');
            slot.className = 'stream-inline-slot';
            card.appendChild(slot);
        }

        if (!slot) {
            if (isAutoPlay) return;
            window.dockStreamFloating(matchId);
            return;
        }

        state.activeMatchId = String(matchId);
        state.mode = 'inline';
        state.inlineSlot = slot;
        state.minimized = false;
        state.muted = isMuted;
        state.muteToggledByUser = false;
        state.autoStarted = isAutoPlay;

        if (!isAutoPlay && initialInfo.needsResolve && !shouldOpenDirectExternal(match, initialInfo)) {
            if (!initialInfo.canEmbed) {
                slot.innerHTML = `<div class="stream-player-shell is-inline"><div class="stream-external-stage"><div class="stream-ext-badge">📺 ${escapeHtml(initialInfo.provider)}</div><p class="stream-ext-desc">Cargando reproductor del partido...</p></div></div>`;
                slot.style.display = 'block';
            }
            srcInfo = await resolveStreamSourceAsync(match.streaming, { muted: isMuted });
            if (state.activeMatchId !== String(matchId) || state.mode !== 'inline') return;
            if (!srcInfo || !srcInfo.canEmbed) {
                const extUrl = (srcInfo && srcInfo.rawUrl) || match.streaming;
                const pop = (typeof window.open === 'function')
                    ? window.open(extUrl, '_blank', 'noopener,noreferrer')
                    : null;
                if (pop) {
                    window.closeStreamPlayer({ skipDismiss: true });
                    return;
                }
                if (srcInfo && srcInfo.provider === 'Siroko TV' && !isMatchFinishedForVod(match)) {
                    srcInfo = { ...srcInfo, isLive: true, isProcessing: false };
                }
            }
        }

        slot.innerHTML = buildPlayerCardHtml(match, srcInfo, 'inline', { muted: isMuted });
        slot.style.display = 'block';
        bindIframeMuteSync(slot, `vcv-stream-media-${match.id_partido}`, srcInfo);
        refreshAllStreamButtons();

        if (!skipScroll) {
            setTimeout(() => {
                try { slot.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
            }, 60);
        }
    };

    window.autoPlayLiveStreamsIfNeeded = async function() {
        if (state.autoPlayInFlight) return;
        state.autoPlayInFlight = true;
        try {
            const appSec = document.getElementById('appSection');
            const cartSec = document.getElementById('carteleraSection');
            if (!appSec || appSec.style.display === 'none' || !cartSec || !cartSec.classList.contains('active-tab')) {
                return;
            }

            if (state.mode === 'floating' || state.mode === 'docpip') {
                return;
            }

            if (state.activeMatchId && state.mode === 'inline') {
                if (state.inlineSlot && state.inlineSlot.isConnected) {
                    return;
                }
                const existingCard = document.getElementById(`card-v2-${state.activeMatchId}`);
                const isCardVisible = Boolean(
                    existingCard &&
                    existingCard.closest('#contenedorPartidos') &&
                    !existingCard.classList.contains('is-hidden') &&
                    existingCard.style.display !== 'none'
                );
                if (isCardVisible) {
                    const prevId = state.activeMatchId;
                    const prevMuted = state.muted;
                    const prevAuto = state.autoStarted;
                    state.inlineSlot = null;
                    state.activeMatchId = null;
                    state.mode = null;
                    await window.toggleInlineStream(prevId, null, {
                        muted: prevMuted,
                        autoPlay: prevAuto,
                        skipScroll: true
                    });
                    return;
                }
                state.activeMatchId = null;
                state.mode = null;
                state.inlineSlot = null;
                state.muted = false;
                state.autoStarted = false;
            }

            const cards = document.querySelectorAll('#contenedorPartidos .vcv-card-v2[id^="card-v2-"]');
            for (let i = 0; i < cards.length; i++) {
                const card = cards[i];
                if (!card || card.classList.contains('is-hidden') || card.style.display === 'none') continue;
                const matchId = card.id.slice('card-v2-'.length);
                if (!matchId || state.dismissedAutoPlayIds.has(matchId)) continue;

                const match = findMatchById(matchId);
                if (!match || !match.streaming || !String(match.streaming).trim()) continue;
                if (!isMatchLiveNow(match)) continue;

                const initial = window.resolveStreamSource(match.streaming, { muted: true });
                if (initial.canEmbed) {
                    await window.toggleInlineStream(matchId, null, { muted: true, autoPlay: true, skipScroll: true });
                    return;
                }
                if (initial.needsResolve && !shouldOpenDirectExternal(match, initial)) {
                    const resolved = await resolveStreamSourceAsync(match.streaming, { muted: true });
                    if (state.activeMatchId || state.dismissedAutoPlayIds.has(matchId)) return;
                    if (resolved && resolved.canEmbed) {
                        await window.toggleInlineStream(matchId, null, { muted: true, autoPlay: true, skipScroll: true });
                        return;
                    }
                }
            }
        } finally {
            state.autoPlayInFlight = false;
        }
    };

    function attachDragToFloating(containerEl) {
        const handle = containerEl.querySelector('[data-stream-drag-handle]');
        if (!handle) return;

        let startX = 0, startY = 0, origLeft = 0, origTop = 0, dragging = false;

        handle.addEventListener('pointerdown', (e) => {
            if (e.target && e.target.closest('button, a')) return;
            dragging = true;
            const rect = containerEl.getBoundingClientRect();
            origLeft = rect.left;
            origTop = rect.top;
            startX = e.clientX;
            startY = e.clientY;
            containerEl.style.right = 'auto';
            containerEl.style.bottom = 'auto';
            containerEl.style.left = origLeft + 'px';
            containerEl.style.top = origTop + 'px';
            try { handle.setPointerCapture(e.pointerId); } catch (err) {}
        });

        handle.addEventListener('pointermove', (e) => {
            if (!dragging) return;
            const dx = e.clientX - startX;
            const dy = e.clientY - startY;
            const maxX = Math.max(8, window.innerWidth - containerEl.offsetWidth - 8);
            const maxY = Math.max(8, window.innerHeight - containerEl.offsetHeight - 8);
            const nextLeft = Math.min(maxX, Math.max(8, origLeft + dx));
            const nextTop = Math.min(maxY, Math.max(8, origTop + dy));
            containerEl.style.left = nextLeft + 'px';
            containerEl.style.top = nextTop + 'px';
        });

        const stopDrag = () => { dragging = false; };
        handle.addEventListener('pointerup', stopDrag);
        handle.addEventListener('pointercancel', stopDrag);
    }

    window.dockStreamFloating = async function(matchId) {
        const match = findMatchById(matchId);
        if (!match || !match.streaming) return;

        clearInlineSlot();
        closeDocPipIfOpen();
        removeFloatingShell();

        state.activeMatchId = String(matchId);
        state.mode = 'floating';
        state.minimized = false;
        state.muted = false;
        state.muteToggledByUser = false;

        const srcInfo = await resolveStreamSourceAsync(match.streaming);
        if (state.activeMatchId !== String(matchId) || state.mode !== 'floating') return;

        const container = document.createElement('div');
        container.id = 'vcvFloatingPlayer';
        container.className = 'vcv-floating-stream-wrap';
        container.innerHTML = buildPlayerCardHtml(match, srcInfo, 'floating', { muted: false });
        document.body.appendChild(container);
        bindIframeMuteSync(container, 'vcv-stream-media-floating', srcInfo);
        attachDragToFloating(container);
        refreshAllStreamButtons();
    };

    window.toggleFloatingStreamCompact = function() {
        const container = document.getElementById('vcvFloatingPlayer');
        if (!container) return;
        state.minimized = !state.minimized;
        const shell = container.querySelector('.stream-player-shell');
        if (shell) shell.classList.toggle('is-compact', state.minimized);
        const btn = container.querySelector('button[onclick*="toggleFloatingStreamCompact"]');
        if (btn) btn.innerHTML = state.minimized ? ICON_SVG.exp : ICON_SVG.min;
    };

    function togglePseudoFullscreen(shell) {
        if (!shell) return;
        const nextFs = !shell.classList.contains('is-pseudo-fullscreen');
        shell.classList.toggle('is-pseudo-fullscreen', nextFs);
        shell.classList.remove('is-compact');
        state.minimized = false;
        const floatWrap = shell.closest('.vcv-floating-stream-wrap');
        if (floatWrap) {
            floatWrap.classList.toggle('has-pseudo-fs', nextFs);
        }
        if (document.body && document.body.classList) {
            document.body.classList.toggle('stream-fs-lock', nextFs);
        }
        const fsBtn = shell.querySelector('button[onclick*="fullscreenStreamPlayer"]');
        if (fsBtn) fsBtn.innerHTML = nextFs ? ICON_SVG.unfs : ICON_SVG.fs;
    }

    window.fullscreenStreamPlayer = function(mediaBoxId) {
        const stage = document.getElementById(mediaBoxId);
        if (!stage) return;
        const shell = stage.closest('.stream-player-shell');
        if (shell && shell.classList.contains('is-pseudo-fullscreen')) {
            togglePseudoFullscreen(shell);
            return;
        }

        const videoEl = stage.querySelector('video');
        if (videoEl && typeof videoEl.webkitEnterFullscreen === 'function') {
            try {
                videoEl.webkitEnterFullscreen();
                return;
            } catch (e) {}
        }

        const target = videoEl || stage;
        const fsEnabled = (document.fullscreenEnabled !== false) && (document.webkitFullscreenEnabled !== false);
        const req = fsEnabled ? (target.requestFullscreen || target.webkitRequestFullscreen || target.msRequestFullscreen) : null;
        if (req) {
            let fallbackTimer = null;
            const onFsError = () => {
                if (fallbackTimer) clearTimeout(fallbackTimer);
                togglePseudoFullscreen(shell);
            };
            if (typeof document.addEventListener === 'function') {
                document.addEventListener('fullscreenerror', onFsError, { once: true });
                document.addEventListener('webkitfullscreenerror', onFsError, { once: true });
            }
            // En WebViews / PWAs de Android que ignoran requestFullscreen sin lanzar excepción ni evento
            fallbackTimer = setTimeout(() => {
                const activeFs = document.fullscreenElement || document.webkitFullscreenElement;
                if (!activeFs) {
                    togglePseudoFullscreen(shell);
                }
            }, 350);
            try {
                const res = req.call(target);
                if (res && typeof res.then === 'function') {
                    res.then(() => {
                        if (fallbackTimer) clearTimeout(fallbackTimer);
                    }).catch(() => onFsError());
                }
                return;
            } catch (e) {
                onFsError();
                return;
            }
        }

        // Fallback para iPhone / iOS Safari (donde Apple bloquea requestFullscreen en div/iframe)
        togglePseudoFullscreen(shell);
    };

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('resize', () => {
            const floatEl = document.getElementById('vcvFloatingPlayer');
            if (!floatEl || floatEl.classList.contains('has-pseudo-fs')) return;
            if (!floatEl.style.left && !floatEl.style.top) return;
            const maxX = Math.max(8, window.innerWidth - floatEl.offsetWidth - 8);
            const maxY = Math.max(8, window.innerHeight - floatEl.offsetHeight - 8);
            const curL = parseFloat(floatEl.style.left);
            const curT = parseFloat(floatEl.style.top);
            if (!isNaN(curL)) floatEl.style.left = Math.min(maxX, Math.max(8, curL)) + 'px';
            if (!isNaN(curT)) floatEl.style.top = Math.min(maxY, Math.max(8, curT)) + 'px';
        });
    }
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                const fsShell = document.querySelector('.stream-player-shell.is-pseudo-fullscreen');
                if (fsShell) togglePseudoFullscreen(fsShell);
            }
        });
    }

    window.openExternalStreamPopup = function(url) {
        if (!url) return;
        const w = Math.min(520, Math.max(340, Math.round(window.screen.availWidth * 0.36)));
        const h = Math.round(w * 9 / 16) + 48;
        const left = Math.max(20, window.screen.availWidth - w - 24);
        const top = Math.max(20, window.screen.availHeight - h - 60);
        const pop = window.open(
            url,
            'vcv_stream_popup',
            `popup=yes,width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=no`
        );
        if (!pop) {
            window.open(url, '_blank', 'noopener,noreferrer');
        }
    };

    window.openSmartFloatingStream = async function(matchId, mediaBoxId) {
        const match = findMatchById(matchId);
        if (!match || !match.streaming) return;
        const srcInfo = await resolveStreamSourceAsync(match.streaming);

        // 1. Vídeo nativo HTML5 -> Picture-in-Picture del sistema operativo (móvil y escritorio)
        const stage = document.getElementById(mediaBoxId);
        const videoEl = stage ? stage.querySelector('video') : null;
        if (videoEl) {
            if (typeof videoEl.requestPictureInPicture === 'function') {
                try {
                    await videoEl.requestPictureInPicture();
                    return;
                } catch (e) {}
            }
            if (typeof videoEl.webkitSetPresentationMode === 'function') {
                try {
                    videoEl.webkitSetPresentationMode('picture-in-picture');
                    return;
                } catch (e) {}
            }
        }

        // 2. YouTube en escritorio: Document PiP abre un documento about:blank donde Chromium
        // no siempre envía el HTTP Referer y YouTube devuelve Error 153. Abrir una ventana flotante
        // nativa de YouTube evita el error al 100% y permite usar PiP/controles nativos.
        const isMobile = /Android|iPhone|iPad|iPod/i.test((navigator && navigator.userAgent) || '');
        if (srcInfo.provider === 'YouTube' && !isMobile) {
            clearInlineSlot();
            removeFloatingShell();
            closeDocPipIfOpen();
            state.activeMatchId = null;
            state.mode = null;
            refreshAllStreamButtons();
            window.openExternalStreamPopup(srcInfo.rawUrl);
            return;
        }

        // 3. Chrome/Edge escritorio (otros proveedores embebibles) -> Document Picture-in-Picture
        if (srcInfo.canEmbed && 'documentPictureInPicture' in window && typeof window.documentPictureInPicture.requestWindow === 'function') {
            try {
                closeDocPipIfOpen();
                const pipWin = await window.documentPictureInPicture.requestWindow({
                    width: 440,
                    height: 270
                });
                state.pipWindow = pipWin;
                state.mode = 'docpip';

                const doc = pipWin.document;
                doc.head.innerHTML = `<meta name="referrer" content="strict-origin-when-cross-origin"><title>${escapeHtml(getMatchTitle(match))}</title><style>
                    html, body { margin:0; padding:0; width:100%; height:100%; background:#0b0611; color:#fff; font-family:system-ui,sans-serif; overflow:hidden; display:flex; flex-direction:column; }
                    .pip-bar { display:flex; align-items:center; justify-content:space-between; padding:6px 10px; background:#190c26; font-size:12px; font-weight:700; border-bottom:1px solid rgba(212,175,55,0.3); }
                    .pip-frame { flex:1; width:100%; border:0; background:#000; }
                </style>`;
                doc.body.innerHTML = `
                    <div class="pip-bar"><span>🔴 ${escapeHtml(getMatchTitle(match))}</span></div>
                    <iframe class="pip-frame" src="${escapeHtml(srcInfo.embedUrl)}" title="${escapeHtml(getMatchTitle(match))}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen" allowfullscreen playsinline referrerpolicy="strict-origin-when-cross-origin"></iframe>
                `;

                clearInlineSlot();
                removeFloatingShell();
                refreshAllStreamButtons();

                pipWin.addEventListener('pagehide', () => {
                    if (state.pipWindow === pipWin) {
                        state.pipWindow = null;
                        state.activeMatchId = null;
                        state.mode = null;
                        refreshAllStreamButtons();
                    }
                });
                return;
            } catch (err) {
                console.warn('Document PiP no disponible o cancelado:', err);
            }
        }

        // 4. Fallback: en escritorio abre ventana emergente flotante; en móvil sin PiP nativo no se simula mini-reproductor
        if (!srcInfo.canEmbed || !isMobile) {
            window.openExternalStreamPopup(srcInfo.rawUrl);
            return;
        }
        if (typeof window.mostrarToast === 'function') {
            window.mostrarToast('Tu dispositivo no permite Picture-in-Picture sobre otras apps para este reproductor; usa ↗ para abrirlo en su app.');
        }
    };
    window.openStreamCrossAppPiP = window.openSmartFloatingStream;
})();
