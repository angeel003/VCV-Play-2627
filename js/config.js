// ==================================================================
// CONFIGURACIÓN GLOBAL, ESTADO Y UTILIDADES
// ==================================================================

window._imgCacheBust = '20261214_v1';

// Helpers globales de seguridad XSS (HTML, atributos JS y URLs)
window.vcvEsc = function(val) {
    if (val === null || val === undefined) return '';
    return String(val)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
};
window.vcvEscAttr = function(val) {
    if (val === null || val === undefined) return '';
    return String(val)
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\r/g, '')
        .replace(/\n/g, ' ');
};
window.vcvSafeUrl = function(url) {
    const raw = String(url || '').trim();
    if (!raw) return '';
    if (/^(https?:\/\/|\/|files\/|data:image\/(png|jpeg|jpg|webp|gif);base64,)/i.test(raw)) {
        return window.vcvEsc(raw);
    }
    return '';
};

// Helper global para acortar nombres de equipo largos en pantallas móviles (sin tocar los datos reales de BD)
window.formatTeamShort = function(name) {
    if (!name) return '';
    const raw = String(name).trim();
    const norm = raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
    if (norm.includes('burgos') && norm.includes('universidad')) return 'CV Burgos UBU';
    if (norm.includes('canada real') && norm.includes('santo domingo')) return 'Sto. Domingo';
    if (norm.includes('club deportivo voleibol salamanca')) return 'CDV Salamanca';
    if (norm.includes('universidad de valladolid') && norm.includes('vcv')) return raw;
    if (norm.includes('rivas ciudad del deporte')) return 'Rivas CD';
    if (norm.includes('galdakao boleibol taldea')) return 'Galdakao BT';
    if (norm.includes('club voleibol las rozas')) return 'CV Las Rozas';

    let out = raw
        .replace(/^Club Deportivo Voleibol\s+/i, 'CDV ')
        .replace(/^Club Voleibol\s+/i, 'CV ')
        .replace(/^Club Deportivo\s+/i, 'CD ')
        .replace(/^Asociaci[oó]n Deportiva\s+/i, 'AD ')
        .replace(/^Universidad de\s+/i, 'Univ. ');
    return out;
};

// Helper global para renderizar iconos Lucide de forma acotada a un contenedor
window.renderLucideIcons = function(root) {
    try {
        if (typeof lucide === 'undefined' || typeof lucide.createIcons !== 'function') return;
        const pendingSelector = 'i[data-lucide], [data-lucide]:not(svg)';
        if (root) {
            const target = (typeof root === 'string') ? document.getElementById(root) : root;
            if (!target) return;
            if (target.querySelectorAll && target.querySelectorAll(pendingSelector).length === 0) return;
            lucide.createIcons({ root: target });
        } else {
            if (document.querySelectorAll && document.querySelectorAll(pendingSelector).length === 0) return;
            lucide.createIcons();
        }
    } catch (e) {
        try { if (typeof lucide !== 'undefined') lucide.createIcons(); } catch (e2) {}
    }
};

// Helper canónico para resolver el nombre de archivo del escudo sin duplicados
window.getEscudoSlug = function(teamName) {
    if (!teamName) return '';
    const norm = String(teamName).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
    
    // 1. Equipos de Palencia (DISTINGUIR AMBOS CLUBES DIFERENTES)
    if (norm.includes('palencia 2028') || norm.includes('cyl palencia')) {
        return 'cyl_palencia_2028';
    }
    if (norm.includes('palencia')) {
        return 'cv_palencia';
    }
    
    // 2. Burgos / UBU
    if (norm.includes('burgos') || norm.includes('ubu')) {
        return 'cv_burgos_ubu';
    }
    
    // 3. Segovoley
    if (norm.includes('segovoley')) {
        return 'cd_segovoley';
    }
    
    // 4. Salamanca
    if (norm.includes('salamanca')) {
        return 'cd_voleibol_salamanca';
    }
    
    // 5. Alcorcon
    if (norm.includes('alcorcon')) {
        return 'cuv_alcorcon';
    }
    
    // 6. Sporting Santo Domingo / Cañada Real / Moreno Sáez (Soria)
    if (norm.includes('sporting') || norm.includes('canada real') || norm.includes('moreno saez') || norm.includes('santo domingo')) {
        return 'canada_real_sporting_santo_domingo';
    }
    
    // 7. Las Rozas
    if (norm.includes('rozas')) {
        return 'cv_las_rozas';
    }
    
    // 8. Collado Villalba
    if (norm.includes('villalba')) {
        return 'cox_cv_collado_villalba';
    }
    
    // 9. Covadonga
    if (norm.includes('covadonga')) {
        return 'rgc_covadonga';
    }
    
    // 10. Maristas Inmaculada
    if (norm.includes('marista') || norm.includes('inmaculada')) {
        return 'maristas_inmaculada';
    }

    // 11. Río Duero Soria (2ª Masc y 2ª Fem)
    if (norm.includes('rio duero') || (norm.includes('duero') && norm.includes('soria'))) {
        return 'rio_duero_soria';
    }

    // 12. Cisneros Alter / Cisneros La Laguna (Superliga 2)
    if (norm.includes('cisnero')) {
        return 'cisneros_la_laguna';
    }

    // 13. CV Muralla de Ávila (2ª Femenina)
    if (norm.includes('muralla') || norm.includes('avila')) {
        return 'cv_muralla_de_avila';
    }

    // 14. AULE (Universidad de León)
    if (norm === 'aule' || norm.includes('aule')) {
        return 'aule';
    }

    // 15. Rivas
    if (norm.includes('rivas')) {
        return 'rivas_ciudad_del_deporte';
    }
    
    // Por defecto: slug estándar sin tildes ni símbolos
    return norm.replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
};

// Detección única de derby: solo si el usuario tiene ambos equipos dentro de una misma liga
window.isMatchDerbyForUser = function(match, data) {
    if (!match) return false;
    const d = data || window.appData || {};
    if (Array.isArray(d.ligas) && d.ligas.length > 0 && Array.isArray(d.ligas_equipos) && d.ligas_equipos.length > 0) {
        const l1 = String(match.equipo_local || '').trim().toLowerCase();
        const l2 = String(match.rival || '').trim().toLowerCase();
        if (!l1 || !l2) return false;
        for (const ligaName of d.ligas) {
            const row = d.ligas_equipos.find(r => r && r.Liga && r.Liga.trim().toLowerCase() === String(ligaName || '').trim().toLowerCase());
            if (!row) continue;
            let has1 = false;
            let has2 = false;
            for (const col of Object.keys(row)) {
                if (col === 'Liga' || col === 'id') continue;
                const v = row[col];
                if (v && (String(v).toUpperCase() === 'X' || v === true || v === 1)) {
                    const cLow = col.trim().toLowerCase();
                    if (cLow === l1) has1 = true;
                    if (cLow === l2) has2 = true;
                }
            }
            if (has1 && has2) return true;
        }
        return false;
    }
    return Boolean(match.es_derby);
};



// POLYFILL PARA REINTENTOS AUTOMATICOS (Soluciona los errores 500 y timeouts del primer login)
var fetchSeguro = (url, options, retries = 1) => {
    const bustUrl = url + (url.includes('?') ? '&' : '?') + 't=' + new Date().getTime();
    let reqOpts = options;
    if (window.vcvSessionToken && reqOpts && typeof reqOpts.body === 'string' && String(url || '').includes('/api/vcv')) {
        try {
            const parsed = JSON.parse(reqOpts.body);
            if (parsed && typeof parsed === 'object' && !parsed.session_token) {
                parsed.session_token = window.vcvSessionToken;
                reqOpts = Object.assign({}, reqOpts, { body: JSON.stringify(parsed) });
            }
        } catch (_) {}
    }
    return fetch(bustUrl, reqOpts)
        .then(async res => {
            const text = await res.text();
            let data;
            try {
                data = JSON.parse(text);
            } catch(e) {
                const looksLikeHtml = /<(?:!doctype|html|head|body|title|h1)\b/i.test(text || '');
                const cleanMsg = looksLikeHtml
                    ? `Error del servidor (HTTP ${res.status || 500}). Por favor, inténtalo de nuevo.`
                    : ((text && text.length > 260) ? (text.slice(0, 260) + '...') : (text || `HTTP ${res.status} ${res.statusText}`));
                data = { status: 'error', message: cleanMsg };
            }
            if (data && data.code === 'USUARIO_BANEADO' && typeof window.mostrarPantallaBaneo === 'function') {
                window.mostrarPantallaBaneo(data.motivo_baneo || data.message);
            }
            if (!res.ok && data && data.message) {
                // If it's a 4xx or 5xx with a JSON message, resolve it so caller can show d.message or handle it
                return { json: () => Promise.resolve(data), ok: res.ok, status: res.status };
            }
            return { json: () => Promise.resolve(data), ok: res.ok, status: res.status };
        })
        .catch(err => {
            if (retries > 0) return new Promise(r => setTimeout(r, 1000)).then(() => fetchSeguro(url, options, retries - 1));
            throw new Error(err && err.message ? err.message : "Tiempo de espera agotado al conectar con el servidor.");
        });
};


  // Comprobar si venimos de darle al botón Atrás para hacer la animación de la izquierda
  if (sessionStorage.getItem('vcv_slide_left') === 'true') {
      document.getElementById('loginSection').classList.add('slide-in-left');
      sessionStorage.removeItem('vcv_slide_left');
  }

// Nueva API ultrarrápida conectada a Cloudflare D1
// Si estamos en producción o en wrangler pages dev local con funciones, usa /api/vcv.
// Si estamos en un servidor local (VS Code Live Server, python http.server, etc.), apunta a la API remota de Cloudflare Pages para que todo funcione sin configurar nada más.
var isDev = window.location.pathname.includes('dev') || window.location.hostname.includes('dev');
var isLocalStaticServer = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') && window.location.port !== '' && window.location.port !== '8788';
var scriptURL = (isLocalStaticServer)
    ? 'https://vcvplay.com/api/vcv'
    : ((window.location.hostname.includes('pages.dev') || window.location.hostname.includes('vcvplay.com') || window.location.port === '8788') ? '/api/vcv' : 'https://vcvplay.com/api/vcv');
window.scriptURL = scriptURL;

// --- PERSISTENCIA LOCAL / CACHÉ DE HORA MVP (CIERRE Y PUBLICACIÓN) ---
window.getLocalMvpPubMap = function() {
    try {
        const raw = localStorage.getItem('vcv_local_mvp_pub_map');
        return raw ? JSON.parse(raw) : {};
    } catch(e) { return {}; }
};
window.setLocalMvpPubTs = function(idPart, pubTs) {
    if (!idPart) return;
    try {
        const map = window.getLocalMvpPubMap();
        map[idPart] = pubTs;
        localStorage.setItem('vcv_local_mvp_pub_map', JSON.stringify(map));
    } catch(e) {}
};
window.getLocalMvpCierreMap = function() {
    try {
        const raw = localStorage.getItem('vcv_local_mvp_cierre_map');
        return raw ? JSON.parse(raw) : {};
    } catch(e) { return {}; }
};
window.setLocalMvpCierreTs = function(idPart, cierreTs) {
    if (!idPart) return;
    try {
        const map = window.getLocalMvpCierreMap();
        map[idPart] = cierreTs;
        localStorage.setItem('vcv_local_mvp_cierre_map', JSON.stringify(map));
    } catch(e) {}
};
window.aplicarHorasMvpLocales = function(data) {
    if (!data) return;
    const pubMap = window.getLocalMvpPubMap();
    const cierreMap = window.getLocalMvpCierreMap();
    
        const applyToMatch = p => {
        if (!p || !p.id_partido) return;
        if (pubMap && pubMap[p.id_partido] && pubMap[p.id_partido] > 0) {
            p.mvp_publicacion_ts = pubMap[p.id_partido];
        }
        if (cierreMap && cierreMap[p.id_partido] && cierreMap[p.id_partido] > 0) {
            p.mvp_cierre_votacion_ts = cierreMap[p.id_partido];
        }
        // Fallback automatico si falta cierre: 3 horas antes de la publicacion (ej: 12:00 si pub es 15:00)
        if (!p.mvp_cierre_votacion_ts && p.mvp_publicacion_ts > 0) {
            p.mvp_cierre_votacion_ts = p.mvp_publicacion_ts - 3 * 3600000;
        }

        // CADUCIDAD: Si ya hay ganador oficial y han transcurrido mas de 24 horas desde la publicacion o proclamacion, ocultar
        const refPub = p.mvp_publicacion_ts || p.mvp_proclamado_ts || 0;
        if (p.mvp_oficial && refPub > 0 && (Date.now() - refPub > 24 * 60 * 60 * 1000)) {
            p.visibilidad = 'OCULTAR';
            p.mvp_visible = false;
        }
    };
    if (Array.isArray(data.equipos)) data.equipos.forEach(applyToMatch);
    if (Array.isArray(data.todos_partidos)) data.todos_partidos.forEach(applyToMatch);
};

// --- PON AQUÍ TUS ENLACES DE GITHUB CUANDO LOS TENGAS ---
var URL_BADGE_GENERIC = "https://upload.wikimedia.org/wikipedia/commons/e/e4/Twitter_Verified_Badge.svg"; 
// --------------------------------------------------------

var currentUser = ""; var currentPassword = ""; var equiposTotalesInfo = [];
var intervalCountdown = null;
var intervalTotalesCountdown = null;
var currentJornadaGlobal = 0;


  var isGuestMode = false;



function formatFecha(ts) {
    if(!ts) return "";
    let d = new Date(ts);
    return d.toLocaleDateString('es-ES', {day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit'});
}

function sanitizeImgUrl(url) {
    if(!url) return "";
    url = url.trim();
    if(url.startsWith('https://imgur.com/') && !url.includes('/a/') && !url.includes('/gallery/')) {
        let id = url.split('imgur.com/')[1].split('?')[0];
        if(id && !id.includes('.')) {
            return `https://i.imgur.com/${id}.jpeg`;
        }
    }
    return url;
}


async function directDeleteAvatar() {
    if(!confirm("¿Estás seguro de que quieres borrar tu foto de perfil al instante?")) return;
    try {
        let res = await fetchSeguro(scriptURL, { 
            method: 'POST', 
            body: JSON.stringify({ action: 'delete_avatar', usuario: currentUser, password: currentPassword }), 
            headers: { 'Content-Type': 'text/plain;charset=utf-8' } 
        });
        let data = await res.json();
        if (data.status === 'success') {
            mostrarToast("Foto borrada.");
            if(document.getElementById('insAvatarUrl')) document.getElementById('insAvatarUrl').value = '';
            if(document.getElementById('avatarUploadStatus')) document.getElementById('avatarUploadStatus').textContent = 'Sin foto';
            if(document.getElementById('insAvatar')) {
                document.getElementById('insAvatar').checked = false;
                if (document.getElementById('insAvatarContainer')) document.getElementById('insAvatarContainer').style.display = 'none';
            }
            if (typeof window.recargarDatosAppSilencioso === 'function') {
                window.recargarDatosAppSilencioso(true);
            }
        } else {
            mostrarToast("Error al borrar: " + data.message);
        }
    } catch(e) {
        mostrarToast("Error de conexión");
    }
}

async function directDeleteCustomBadge() {
    if(!confirm("¿Estás seguro de que quieres borrar tu insignia personalizada al instante?")) return;
    try {
        let res = await fetchSeguro(scriptURL, { 
            method: 'POST', 
            body: JSON.stringify({ action: 'delete_custom_badge', usuario: currentUser, password: currentPassword }), 
            headers: { 'Content-Type': 'text/plain;charset=utf-8' } 
        });
        let data = await res.json();
        if (data.status === 'success') {
            mostrarToast("Insignia borrada.");
            if (document.getElementById('insCustomEmoji')) document.getElementById('insCustomEmoji').value = '';
            if (document.getElementById('insCustomDesc')) document.getElementById('insCustomDesc').value = '';
            if (document.getElementById('customUploadStatus')) document.getElementById('customUploadStatus').textContent = 'Sin foto';
            if (document.getElementById('insCustom')) document.getElementById('insCustom').checked = false;
            if (document.getElementById('insCustomContainer')) document.getElementById('insCustomContainer').style.display = 'none';
            if (typeof window.recargarDatosAppSilencioso === 'function') {
                window.recargarDatosAppSilencioso(true);
            }
        } else {
            mostrarToast("Error al borrar: " + data.message);
        }
    } catch(e) {
        mostrarToast("Error de conexión");
    }
}

async function uploadToImgBB(input, targetUrlId, targetStatusId) {
    const file = input.files[0];
    if (!file) return;

    const statusSpan = document.getElementById(targetStatusId);
    statusSpan.textContent = "Subiendo...";
    statusSpan.style.color = "#3498db";

    const formData = new FormData();
    formData.append('image', file);

    const API_KEY = 'e972b481c99f7bf7a305bebab9e14a04'; // Reemplazar con API Key

    try {
        const response = await fetch(`https://api.imgbb.com/1/upload?key=${API_KEY}`, {
            method: 'POST',
            body: formData
        });
        const data = await response.json();

        if (data.success) {
            document.getElementById(targetUrlId).value = data.data.url;
            statusSpan.textContent = "¡Subida con éxito!";
            statusSpan.style.color = "#2ecc71";
        } else {
            statusSpan.textContent = "Error al subir";
            statusSpan.style.color = "#e74c3c";
            console.error(data);
        }
    } catch (err) {
        statusSpan.textContent = "Error de red";
        statusSpan.style.color = "#e74c3c";
        console.error(err);
    }
}


function renderBadgeIcon(b, sizeClasses, extraStyles) {
    if (!b || b.type === 'permiso_mvp' || b.type === 'permiso_resultados') {
        return '';
    }
    if (b.type === 'lesionado') {
        return `<span style="font-size:${extraStyles.includes('12px') ? '11px' : '20px'}; margin-right:4px; color: #ff3b30; font-weight: 900; line-height: 1;">✚</span>`;
    }
        if (b.type === 'podio' || (b.type && b.type.startsWith('podio_'))) {
        let isSmall = extraStyles.includes('12px') || extraStyles.includes('14px') || extraStyles.includes('15px') || extraStyles.includes('16px');
        if (b.subType === 'cuchara' || b.type === 'podio_cuchara') {
            let sz = isSmall ? '15px' : '22px';
            return `<span style="display:inline-flex; align-items:center; justify-content:center; vertical-align:middle; line-height:1;" title="${b.title || 'Cuchara de Madera'}"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" style="width:${sz}; height:${sz}; display:inline-block; vertical-align:middle; filter:drop-shadow(0 1px 2px rgba(0,0,0,0.3));"><line x1="7" y1="25" x2="19" y2="13" stroke="#8B5A2B" stroke-width="3" stroke-linecap="round"/><line x1="8.5" y1="23.5" x2="18.5" y2="13.5" stroke="#CD853F" stroke-width="1.6" stroke-linecap="round"/><ellipse cx="23" cy="9" rx="6.5" ry="4.2" transform="rotate(-45 23 9)" fill="#CD853F" stroke="#8B5A2B" stroke-width="1.4"/><ellipse cx="23" cy="9" rx="4.2" ry="2.2" transform="rotate(-45 23 9)" fill="#DEB887"/></svg></span>`;
        }
        let sz = isSmall ? '13px' : '18px';
        return `<span style="font-size:${sz}; line-height: 1; display:inline-flex; align-items:center; justify-content:center; vertical-align:middle;" title="${b.title || ''}">${b.emoji || '🏅'}</span>`;
    }
    if (b.type === 'mvp') {
        let isSmall = extraStyles.includes('12px') || extraStyles.includes('14px') || extraStyles.includes('16px');
        let sz = isSmall ? '12px' : '16px';
        return `<span style="font-size:${sz}; margin-right:3px; color: #f1c40f; line-height: 1; display:inline-flex; align-items:center; justify-content:center; vertical-align:middle;">⭐</span>`;
    }
    if (b.type === 'custom') {
        let icon = sanitizeImgUrl(b.emoji || '✨');
        if (icon.toLowerCase().endsWith('.png') || icon.toLowerCase().endsWith('.jpg') || icon.toLowerCase().endsWith('.svg') || icon.toLowerCase().endsWith('.gif')) {
            let src = icon.includes('/') ? icon : 'files/images/' + icon;
            return `<img loading="lazy" src="${src}" class="${sizeClasses}" style="${extraStyles}">`;
        } else if (icon.startsWith('http')) {
            return `<img loading="lazy" src="${icon}" class="${sizeClasses}" style="${extraStyles}">`;
        } else {
            return `<span style="font-size:${extraStyles.includes('12px') ? '10px' : '18px'}; margin-right:4px;">${icon}</span>`;
        }
    }
    let cssColorClass = window.getBadgeCSS ? window.getBadgeCSS(b.type) : '';
    return `<img loading="lazy" src="${URL_BADGE_GENERIC}" class="${sizeClasses} ${cssColorClass}" style="${extraStyles}">`;
}

function getBadgeCSS(type) {
    if(type === 'admin') return 'badge-admin';
    if(type === 'staff') return 'badge-staff';
    if(type === 'entrenador') return 'badge-entrenador';
    if(type === 'jugador') return 'badge-jugador';
    if(type === 'exjugador') return 'badge-exjugador';
    return '';
}

function stripLeadingBadgeEmoji(str, emoji) {
    if (!str || typeof str !== 'string') return '';
    let res = str.trim();
    if (emoji && typeof emoji === 'string' && res.startsWith(emoji)) {
        res = res.slice(emoji.length).trim();
    }
    res = res.replace(/^(🥇|🥈|🥉|🎯|🥄🪵|🥄|🪵|⭐|✨)\s*/u, '');
    return res.trim();
}
window.stripLeadingBadgeEmoji = stripLeadingBadgeEmoji;

function extractTeamsList(raw) {
    if (!raw) return [];
    let rawStr = String(raw).trim();
    if (!rawStr) return [];
    let initialChunks = rawStr.split(/[;\n]|\s+y\s+/i).map(s => s.trim()).filter(Boolean);
    let teams = [];
    initialChunks.forEach(chunk => {
        let commaParts = chunk.split(',').map(p => p.trim()).filter(Boolean);
        for (let i = 0; i < commaParts.length; i++) {
            let part = commaParts[i];
            let nextPart = commaParts[i + 1];
            const isStrictCategoryOnly = nextPart && /^(SM2|SF2|Superliga\s*2|1[ªa]\s*Nacional(\s*(Masc\.?|Fem\.?))?|2[ªa]\s*(División\s*)?(Masc\.?|Fem\.?))$/i.test(nextPart.trim());
            const partAlreadyHasCat = part.includes(' - ') || part.includes(' – ');
            if (isStrictCategoryOnly && !partAlreadyHasCat) {
                teams.push(part + ' - ' + nextPart);
                i++;
            } else {
                teams.push(part);
            }
        }
    });
    return teams.filter(Boolean);
}
window.extractTeamsList = extractTeamsList;

function renderBadgeItemHtml(b, iconSize = "24px") {
    if (!b || b.type === 'permiso_mvp' || b.type === 'permiso_resultados') {
        return '';
    }

    let items = [];
    if (b.items && Array.isArray(b.items) && b.items.length > 0) {
        b.items.forEach(it => {
            let sub = extractTeamsList(it);
            items.push(...sub);
        });
    } else if ((b.type === 'jugador' || b.type === 'entrenador') && b.text) {
        let rawTeams = b.text.replace(/^(Jugador|Jugadora|Entrenador|Entrenadora)\s+de\s*:?\s*/i, '').trim();
        items = extractTeamsList(rawTeams);
    }

    // Si contiene 2 o más equipos, mostrarlos organizados en viñetas elegantes
    if (items.length > 1) {
        let rawTitle = b.roleTitle || b.title || ((b.type === 'entrenador') ? 'Entrenador de:' : (b.type === 'mvp' ? 'MVP de:' : 'Jugador de:'));
        let title = stripLeadingBadgeEmoji(rawTitle, b.emoji);
        if (!title.endsWith(':')) title += ':';
        let itemsHtml = items.map(it => `
            <div style="display:flex; align-items:center; gap:6px; font-size:0.8rem; color:var(--text-muted); margin-top:3px; padding-left:2px;">
                <span style="color:var(--secondary-color); font-size:0.7rem; line-height:1;">•</span>
                <span style="color:var(--text-main); font-weight:500;">${it}</span>
            </div>
        `).join('');

        return `
            <div style="display:flex; align-items:flex-start; gap: 12px; margin-bottom: 2px;">
                <div style="margin-top:2px; flex-shrink:0;">
                    ${renderBadgeIcon(b, "badge-icon", `width:${iconSize}; height:${iconSize};`) }
                </div>
                <div style="flex:1; text-align:left;">
                    <div style="font-size: 0.86rem; color: var(--text-main); font-weight: 700;">${title}</div>
                    <div style="margin-top:2px;">
                        ${itemsHtml}
                    </div>
                </div>
            </div>
        `;
    }

    // Si tras normalizar solo hay 1 equipo para jugador o entrenador
    if (items.length === 1 && (b.type === 'jugador' || b.type === 'entrenador')) {
        let rolePrefix = b.roleTitle ? b.roleTitle.replace(/:$/, '').replace(/\s+de$/i, '') : (b.type === 'entrenador' ? 'Entrenador' : 'Jugador');
        return `
            <div style="display:flex; align-items:center; gap: 12px;">
                <div style="flex-shrink:0;">
                    ${renderBadgeIcon(b, "badge-icon", `width:${iconSize}; height:${iconSize};`) }
                </div>
                <span style="font-size: 0.85rem; color: var(--text-main); font-weight: 500; text-align:left;">${rolePrefix} de ${items[0]}</span>
            </div>
        `;
    }

    // Formato estándar para una sola insignia o un solo equipo
    let text = stripLeadingBadgeEmoji(b.text || '', b.emoji);
    return `
        <div style="display:flex; align-items:center; gap: 12px;">
            <div style="flex-shrink:0;">
                ${renderBadgeIcon(b, "badge-icon", `width:${iconSize}; height:${iconSize};`) }
            </div>
            <span style="font-size: 0.85rem; color: var(--text-main); font-weight: 500; text-align:left;">${text}</span>
        </div>
    `;
}

// ------------------------------------------------------------------
// LÓGICA DEL TOOLTIP FLOTANTE PARA MÓVILES
// ------------------------------------------------------------------
function showMobileTooltip(e, text) {
    e.stopPropagation(); 
    const tooltip = document.getElementById('mobileTooltip');
    if (!tooltip) return;
    tooltip.innerText = text;
    
    const target = e.currentTarget || e.target;
    const rect = target.getBoundingClientRect();
    
    // Posicionar inicialmente para medir dimensiones reales
    tooltip.classList.add('show');
    const tipRect = tooltip.getBoundingClientRect();
    
    // Centrado horizontal con margen para que no se salga de la pantalla
    let left = rect.left + (rect.width / 2);
    const halfWidth = tipRect.width / 2;
    if (left - halfWidth < 12) {
        left = 12 + halfWidth;
    } else if (left + halfWidth > window.innerWidth - 12) {
        left = window.innerWidth - 12 - halfWidth;
    }
    
    // Posición vertical: si no cabe arriba o choca con la barra/notch, ponerlo debajo
    let top = rect.top;
    if (rect.top - tipRect.height - 12 < 70) {
        // Mostrar debajo del elemento si arriba choca con la cabecera/notch
        top = rect.bottom + 12;
        tooltip.style.transform = 'translate(-50%, 0)';
    } else {
        top = rect.top - 10;
        tooltip.style.transform = 'translate(-50%, -100%)';
    }
    
    tooltip.style.left = left + 'px';
    tooltip.style.top = top + 'px';
    
    clearTimeout(tooltip.timeoutId);
    tooltip.timeoutId = setTimeout(() => {
        tooltip.classList.remove('show');
    }, 3500); 
}

function hideMobileTooltip() {
    const tooltip = document.getElementById('mobileTooltip');
    if (tooltip && tooltip.classList.contains('show')) {
        clearTimeout(tooltip.timeoutId);
        tooltip.classList.remove('show');
    }
}

document.addEventListener('click', function(e) {
    hideMobileTooltip();
});

let _toastTimer = null;
function mostrarToast(mensaje, duracion = 2500) {
    const toast = document.getElementById('toastNotification');
    if (!toast) return;
    toast.innerHTML = mensaje;
    toast.classList.add('show-toast');
    if (_toastTimer) clearTimeout(_toastTimer);
    _toastTimer = setTimeout(() => {
        toast.classList.remove('show-toast');
    }, duracion);
}

// ------------------------------------------------------------------
// BOTÓN DE RECARGAR
// ------------------------------------------------------------------


// ------------------------------------------------------------------
window.mostrarToast = mostrarToast;
window.showMobileTooltip = showMobileTooltip;
window.hideMobileTooltip = hideMobileTooltip;
window.renderBadgeIcon = renderBadgeIcon;
window.getBadgeCSS = getBadgeCSS;

// ------------------------------------------------------------------
// UTILIDADES PARA CABECERAS Y PABELLONES DE PARTIDO (PRUEBA OPCION 1 VS OPCION 4)
// ------------------------------------------------------------------
window.getShortCategory = function(cat) {
    if (!cat) return "";
    let c = String(cat).trim();
    let lower = c.toLowerCase();
    if (lower.includes("superliga 2") || lower.includes("sm2")) {
        return lower.includes("fem") ? "SM2 FEM." : "SM2";
    }
    if ((lower.includes("primera") || lower.includes("1")) && lower.includes("masc")) {
        return "1ª NAC. MASC.";
    }
    if ((lower.includes("primera") || lower.includes("1")) && lower.includes("fem")) {
        return "1ª NAC. FEM.";
    }
    if ((lower.includes("segunda") || lower.includes("2")) && lower.includes("masc")) {
        return "2ª DIV. MASC.";
    }
    if ((lower.includes("segunda") || lower.includes("2")) && lower.includes("fem")) {
        return "2ª DIV. FEM.";
    }
    if (lower === "2ª masc." || lower === "2ª masc") return "2ª DIV. MASC.";
    if (lower === "2ª fem." || lower === "2ª fem") return "2ª DIV. FEM.";
    if (lower === "1ª masc." || lower === "1ª masc") return "1ª NAC. MASC.";
    if (lower === "1ª fem." || lower === "1ª fem") return "1ª NAC. FEM.";
    return c.toUpperCase();
};

window.cleanPabellon = function(pab) {
    if (!pab) return "";
    let s = String(pab).trim();
    if (!s || s.toLowerCase() === 'por definir' || s.toLowerCase() === 'pendiente') return "";
    s = s.replace(/\s*\([^)]*(?:c\/|calle|avda|avenida|carretera|s\/n|\d{5})[^)]*\)/gi, '');
    s = s.replace(/,\s*,/g, ',').replace(/\s+/g, ' ').trim();
    
    if (s === s.toUpperCase() && s.length > 2) {
        const words = s.split(' ');
        s = words.map((w, idx) => {
            const wLow = w.toLowerCase();
            if (idx > 0 && ['de', 'del', 'la', 'las', 'el', 'los', 'y', 'en'].includes(wLow)) {
                return wLow;
            }
            return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
        }).join(' ');
    }
    
    s = s.replace(/C\.?D\.?M\.?/gi, 'CDM')
         .replace(/\bUbu\b/gi, 'UBU')
         .replace(/\bVcv\b/gi, 'VCV')
         .replace(/\bCeip\b/gi, 'CEIP')
         .replace(/\bFcafd\b/gi, 'FCAFD')
         .replace(/\bChv\d*\b/gi, 'CHV1995')
         .replace(/\bSiglo Xxi\b/gi, 'Siglo XXI')
         .replace(/\bFdez\b/gi, 'Fdez.')
         .replace(/\bFdez\.\.?\b/g, 'Fdez.')
         .replace(/\bMun\.\.?\b/g, 'Mun.')
         .replace(/\bPol\.\.?\b/g, 'Pol.')
         .replace(/\bPab\.\.?\b/g, 'Pab.');

    if (s.length > 18) {
        s = s.replace(/Polideportivo Municipal/gi, 'Pol. Mun.')
             .replace(/Polideportivo/gi, 'Pol.')
             .replace(/Pabell[oó]n Municipal/gi, 'Pab. Mun.')
             .replace(/Pabell[oó]n/gi, 'Pab.')
             .replace(/Campus Deportivo/gi, 'Campus Dep.');
    }
    return s.trim();
};

window.formatMatchDate = function(ts) {
    if (!ts || isNaN(Number(ts)) || Number(ts) <= 0) return "Fecha por confirmar";
    const dt = new Date(Number(ts));
    if (isNaN(dt.getTime())) return "Fecha por confirmar";
    const diaRaw = dt.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
    const hora = dt.getHours().toString().padStart(2, '0') + ':' + dt.getMinutes().toString().padStart(2, '0');
    const dia = diaRaw.charAt(0).toUpperCase() + diaRaw.slice(1).replace('.', '');
    return `${dia} · ${hora}`;
};

// --- UTILIDADES CANÓNICAS DE EMPAREJAMIENTO Y PORCENTAJES MVP VALCYL ---
window.normalizeMvpStr = function(str) {
    if (!str) return '';
    return String(str)
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\s+/g, ' ');
};

window.extractMvpDorsal = function(str) {
    if (!str) return null;
    const m = String(str).match(/#(\d+)/);
    if (!m) return null;
    const num = parseInt(m[1], 10);
    return isNaN(num) ? null : num;
};

window.isSameMvpPlayer = function(a, b) {
    if (!a || !b) return false;
    const nA = window.normalizeMvpStr(a);
    const nB = window.normalizeMvpStr(b);
    if (!nA || !nB) return false;
    if (nA === nB) return true;

    const dA = window.extractMvpDorsal(a);
    const dB = window.extractMvpDorsal(b);
    if (dA !== null && dB !== null) {
        return dA === dB;
    }

    const extractParts = (raw) => {
        const s = String(raw || '');
        const apMatch = s.match(/\(([^)]+)\)/);
        const apodo = apMatch ? window.normalizeMvpStr(apMatch[1]) : '';
        const cleaned = window.normalizeMvpStr(
            s.replace(/#\d+\s*/g, '').replace(/\s*\[[^\]]+\]/g, '').replace(/\s*\([^)]+\)/g, '')
        );
        return { apodo, cleaned };
    };
    const pA = extractParts(a);
    const pB = extractParts(b);

    if (pA.cleaned && pB.cleaned && pA.cleaned === pB.cleaned) return true;
    if (pA.apodo && pB.apodo && pA.apodo === pB.apodo) return true;
    if (pA.apodo && pB.cleaned && pA.apodo === pB.cleaned) return true;
    if (pB.apodo && pA.cleaned && pB.apodo === pA.cleaned) return true;
    return false;
};

window.calcularPorcentajesExactos = function(counts) {
    if (!Array.isArray(counts) || counts.length === 0) return [];
    const cleanCounts = counts.map(c => Math.max(0, parseInt(c, 10) || 0));
    const total = cleanCounts.reduce((acc, n) => acc + n, 0);
    if (total <= 0) return cleanCounts.map(() => 0);

    const exact = cleanCounts.map((c, idx) => {
        const raw = (c / total) * 100;
        const floored = Math.floor(raw);
        return { idx, count: c, floored, remainder: raw - floored };
    });
    let remainderSum = 100 - exact.reduce((acc, x) => acc + x.floored, 0);
    const ranked = [...exact].sort((a, b) =>
        (b.remainder - a.remainder) || (b.count - a.count) || (a.idx - b.idx)
    );
    const result = exact.map(x => x.floored);
    for (let i = 0; i < remainderSum && i < ranked.length; i++) {
        result[ranked[i].idx] += 1;
    }
    return result;
};

window.mergeMvpRecuentoWithCandidates = function(recuentoList, candsList) {
    const buckets = [];
    const rawRec = Array.isArray(recuentoList) ? recuentoList.filter(v => v && v.jugador) : [];
    const cands = Array.isArray(candsList) ? candsList.filter(c => c && String(c).trim() !== '') : [];

    if (cands.length > 0) {
        cands.forEach(cand => {
            const existing = buckets.find(b => window.isSameMvpPlayer(b.jugador, cand));
            if (!existing) {
                buckets.push({ jugador: cand, total: 0 });
            }
        });
        rawRec.forEach(item => {
            const count = Math.max(0, parseInt(item.total, 10) || 0);
            const target = buckets.find(b => window.isSameMvpPlayer(b.jugador, item.jugador));
            if (target) {
                target.total += count;
            }
        });
    } else {
        rawRec.forEach(item => {
            const count = Math.max(0, parseInt(item.total, 10) || 0);
            const target = buckets.find(b => window.isSameMvpPlayer(b.jugador, item.jugador));
            if (target) {
                target.total += count;
            } else {
                buckets.push({ jugador: item.jugador, total: count });
            }
        });
    }
    return buckets;
};

// Renderizado universal de insignias de categorías deportivas
function getCategoryHTML(catName) {
    if (!catName) return "";
    let safeName = catName.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
    let baseUrl = "files/categories/"; 
    let imgUrl = baseUrl + safeName + ".png";
    return `<img loading="lazy" src="${imgUrl}" class="cat-badge-img" alt="${catName}" title="${catName}" onerror="this.onerror=null; this.outerHTML='<div class=\\'cat-badge-text\\' title=\\'${catName}\\'>${catName}</div>';">`;
}
window.getCategoryHTML = getCategoryHTML;

// Compatibilidad con llamadas a carga de administración
window.loadAdminScript = function() {
    return Promise.resolve();
};

// Detalle festivo estacional:
// - 24–26 dic: gorro de Navidad + copos + "¡Feliz Navidad!"
// - 1–5 ene: badge 2027 encima del logo + destellos + "¡Feliz Año Nuevo!"
// - 6–8 ene: corona de los 3 Reyes Magos + estrellas + "¡Felices Reyes!"
window.aplicarTemaNavidadLogo = function() {
    try {
        const params = new URLSearchParams(window.location.search || '');
        const forceParam = (params.get('navidad') || '').toLowerCase();
        const now = new Date();
        const m = now.getMonth() + 1; // 1-12
        const d = now.getDate();      // 1-31

        let phase = null;
        if (forceParam === '0') {
            phase = null;
        } else if (forceParam === '25' || forceParam === '1' || forceParam === 'navidad') {
            phase = 'navidad';
        } else if (forceParam === '2027' || forceParam === 'anio' || forceParam === 'nuevo') {
            phase = 'anio_nuevo';
        } else if (forceParam === 'reyes') {
            phase = 'reyes';
        } else if (m === 12 && d >= 24 && d <= 26) {
            phase = 'navidad';
        } else if (m === 1 && d >= 1 && d <= 5) {
            phase = 'anio_nuevo';
        } else if (m === 1 && d >= 6 && d <= 8) {
            phase = 'reyes';
        }

        if (!phase) return;

        const buildHatSvg = (idx) => `<svg class="vcv-santa-hat" viewBox="8 8 68 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <defs>
                <linearGradient id="vcvHatRed_${idx}" x1="14" y1="12" x2="62" y2="48" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#f23b4c"/>
                    <stop offset="55%" stop-color="#c9182b"/>
                    <stop offset="100%" stop-color="#7c0b18"/>
                </linearGradient>
                <linearGradient id="vcvHatFold_${idx}" x1="20" y1="14" x2="46" y2="38" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#ff6b78" stop-opacity="0.65"/>
                    <stop offset="100%" stop-color="#c9182b" stop-opacity="0"/>
                </linearGradient>
                <linearGradient id="vcvFurGrad_${idx}" x1="36" y1="38" x2="36" y2="57" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#ffffff"/>
                    <stop offset="70%" stop-color="#edf0f7"/>
                    <stop offset="100%" stop-color="#cfd6e3"/>
                </linearGradient>
                <radialGradient id="vcvPomGrad_${idx}" cx="38%" cy="35%" r="65%">
                    <stop offset="0%" stop-color="#ffffff"/>
                    <stop offset="65%" stop-color="#eef1f8"/>
                    <stop offset="100%" stop-color="#c7cfde"/>
                </radialGradient>
            </defs>
            <!-- Sombra curva que abraza el borde del logo -->
            <path d="M11 52 Q36 45 61 52 C55 58, 17 58, 11 52 Z" fill="rgba(0,0,0,0.34)"/>
            <!-- Cuerpo de terciopelo rojo -->
            <path d="M14 45 C15 24, 29 9, 49 11 C61 12, 68 20, 67 27 C64 25, 58 25, 55 29 C53 33, 55 38, 57 44 Q36 39 14 45 Z" fill="url(#vcvHatRed_${idx})"/>
            <!-- Pliegue y brillo superior -->
            <path d="M19 41 C21 22, 33 12, 49 13 C56 14, 61 17, 63 21 C54 17, 41 19, 32 30 C27 35, 23 40, 19 41 Z" fill="url(#vcvHatFold_${idx})"/>
            <path d="M47 26 C52 24, 57 25, 61 28 C57 31, 55 36, 56 42 C51 39, 48 33, 47 26 Z" fill="#680814" opacity="0.45"/>
            <!-- Pompón esponjoso -->
            <circle cx="67.5" cy="27.5" r="8.5" fill="url(#vcvPomGrad_${idx})"/>
            <circle cx="64.5" cy="24.5" r="3" fill="#ffffff" opacity="0.7"/>
            <!-- Borde de pelo blanco curvado siguiendo el arco del logo -->
            <path d="M10 49 C10 44, 15 41, 20 42 C24 39, 30 39, 35 41 C40 39, 46 39, 50 42 C55 41, 61 44, 62 49 C61 53, 56 55, 51 53 C46 54, 41 53, 36 52 C31 53, 25 54, 20 53 C15 55, 10 53, 10 49 Z" fill="url(#vcvFurGrad_${idx})"/>
            <path d="M15 46 Q36 41 56 46" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" opacity="0.82"/>
        </svg>`;

        const buildReyesCrownSvg = (idx) => `<svg class="vcv-reyes-crown" viewBox="0 0 80 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <defs>
                <linearGradient id="vcvCrownGold_${idx}" x1="12" y1="8" x2="68" y2="42" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#fff3b0"/>
                    <stop offset="48%" stop-color="#f5c542"/>
                    <stop offset="100%" stop-color="#b9770e"/>
                </linearGradient>
            </defs>
            <!-- Corona real con 3 picos y 3 gemas (3 Reyes Magos) -->
            <path d="M12 38 L8 16 L26 26 L40 10 L54 26 L72 16 L68 38 Q40 34 12 38 Z" fill="url(#vcvCrownGold_${idx})" stroke="#6e4200" stroke-width="1.6" stroke-linejoin="round"/>
            <rect x="12" y="36" width="56" height="6" rx="3" fill="#e5a922" stroke="#6e4200" stroke-width="1.4"/>
            <!-- 3 gemas de los Reyes Magos -->
            <circle cx="24" cy="39" r="2.6" fill="#e63946"/>
            <circle cx="40" cy="39" r="2.8" fill="#2ec4b6"/>
            <circle cx="56" cy="39" r="2.6" fill="#3a86ff"/>
            <!-- Remates superiores -->
            <circle cx="8" cy="14" r="3.2" fill="#ffe58f"/>
            <circle cx="40" cy="8" r="3.8" fill="#fff3b0"/>
            <circle cx="72" cy="14" r="3.2" fill="#ffe58f"/>
        </svg>`;

        const buildYearArcSvg = (idx) => `<svg class="vcv-year-arc" viewBox="0 0 100 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <defs>
                <linearGradient id="vcvYearGold_${idx}" x1="15" y1="6" x2="85" y2="30" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#fff6c2"/>
                    <stop offset="48%" stop-color="#f5c542"/>
                    <stop offset="100%" stop-color="#d48c0c"/>
                </linearGradient>
                <path id="vcvYearArcPath_${idx}" d="M 12 34 Q 50 11 88 34"/>
            </defs>
            <text fill="url(#vcvYearGold_${idx})" stroke="#1f0a2c" stroke-width="3.6" paint-order="stroke" font-family="'Space Grotesk', Arial, sans-serif" font-size="25" font-weight="900" letter-spacing="1.5">
                <textPath href="#vcvYearArcPath_${idx}" startOffset="50%" text-anchor="middle">2027</textPath>
            </text>
        </svg>`;

        const logoTargets = document.querySelectorAll('.header-logo-circle, #loginSection .club-crest-v2');
        logoTargets.forEach((el, idx) => {
            if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
            if (el.querySelector('.vcv-santa-hat, .vcv-year-arc, .vcv-reyes-crown')) return;
            if (phase === 'navidad') {
                el.insertAdjacentHTML('beforeend', buildHatSvg(idx));
            } else if (phase === 'anio_nuevo') {
                el.insertAdjacentHTML('beforeend', buildYearArcSvg(idx));
            } else if (phase === 'reyes') {
                el.insertAdjacentHTML('beforeend', buildReyesCrownSvg(idx));
            }
        });

        // Detalles sutiles en la cabecera según fase
        const headerEl = document.getElementById('tituloPrincipalSeccion');
        if (headerEl && !headerEl.querySelector('.vcv-xmas-snow-layer')) {
            headerEl.classList.add('is-xmas-season');
            const snow = document.createElement('div');
            snow.className = 'vcv-xmas-snow-layer';
            const chars = phase === 'navidad'
                ? ['❄', '•', '❄', '•', '❄', '•', '❄']
                : phase === 'anio_nuevo'
                    ? ['✦', '•', '✨', '•', '✦', '•', '✨']
                    : ['★', '✦', '★', '•', '★', '✦', '★'];
            const colorStyle = phase === 'navidad' ? '' : 'color: rgba(255, 223, 128, 0.65);';
            const flakes = [
                { left: '8%',  dur: '6.5s', delay: '0s',    size: '8px' },
                { left: '22%', dur: '8.2s', delay: '-2.1s', size: '7px' },
                { left: '38%', dur: '7.4s', delay: '-4.0s', size: '9px' },
                { left: '54%', dur: '9.0s', delay: '-1.5s', size: '6px' },
                { left: '71%', dur: '6.8s', delay: '-3.3s', size: '8px' },
                { left: '86%', dur: '7.9s', delay: '-5.2s', size: '7px' },
                { left: '94%', dur: '8.6s', delay: '-0.8s', size: '9px' }
            ];
            snow.innerHTML = flakes.map((f, i) =>
                `<span class="vcv-xmas-flake" style="left:${f.left}; font-size:${f.size}; animation-duration:${f.dur}; animation-delay:${f.delay}; ${colorStyle}">${chars[i]}</span>`
            ).join('');
            headerEl.prepend(snow);
        }

        const msgByPhase = {
            navidad: '🎄 ¡Feliz Navidad!',
            anio_nuevo: '🥂 ¡Feliz Año Nuevo!',
            reyes: '👑 ¡Felices Reyes!'
        };
        const festiveText = msgByPhase[phase];
        if (festiveText) {
            const sub = document.querySelector('#tituloPrincipalSeccion .header-subtitle');
            if (sub) {
                sub.classList.add('is-xmas-day');
                const span = sub.querySelector('span');
                if (span) span.textContent = festiveText;
            }
            const loginSub = document.querySelector('#loginSection p');
            if (loginSub && loginSub.textContent.includes('App oficial')) {
                loginSub.textContent = `${festiveText} · App oficial del club`;
                loginSub.style.color = '#ffd166';
            }
        }
    } catch (e) {}
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', window.aplicarTemaNavidadLogo);
} else {
    window.aplicarTemaNavidadLogo();
}



