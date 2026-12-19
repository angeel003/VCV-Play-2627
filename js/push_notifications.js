// ============================================================================
// 🔔 GESTOR DE NOTIFICACIONES WEB PUSH NATIVAS (VCV PLAY)
// ============================================================================

(function() {
    'use strict';

    const DEFAULT_VAPID_PUBKEY = "BDjj89ovSrHJETapDzfFm3yumfAtm_BrhC_VTRf3pFugEorSgbLZziTgi8t2mogEGuVkpI1OEnzJfhE89LH1BJ4";

    function isSameVapidKey(sub, pubKeyStr) {
        try {
            if (!sub || !sub.options || !sub.options.applicationServerKey || !pubKeyStr) return true;
            const current = new Uint8Array(sub.options.applicationServerKey);
            const expected = urlBase64ToUint8Array(pubKeyStr);
            if (current.length !== expected.length) return false;
            for (let i = 0; i < current.length; i++) {
                if (current[i] !== expected[i]) return false;
            }
            return true;
        } catch (e) {
            return true;
        }
    }

    function urlBase64ToUint8Array(base64String) {
        const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
        const base64 = (base64String + padding)
            .replace(/\-/g, '+')
            .replace(/_/g, '/');
        const rawData = window.atob(base64);
        const outputArray = new Uint8Array(rawData.length);
        for (let i = 0; i < rawData.length; ++i) {
            outputArray[i] = rawData.charCodeAt(i);
        }
        return outputArray;
    }

    function getDeviceInfo() {
        const ua = navigator.userAgent || '';
        const isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        const isAndroid = /Android/i.test(ua);
        const isWindows = /Windows/i.test(ua);
        const isMac = /Macintosh|Mac OS X/i.test(ua) && !isIOS;
        const isStandalone = (window.navigator.standalone === true) || 
                             Boolean(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);

        let type = 'pc';
        let name = 'Ordenador';
        let icon = '💻';
        if (isIOS) { type = 'ios'; name = 'iPhone / iPad'; icon = '🍏'; }
        else if (isAndroid) { type = 'android'; name = 'Android'; icon = '🤖'; }
        else if (isWindows) { type = 'windows'; name = 'Windows'; icon = '💻'; }
        else if (isMac) { type = 'mac'; name = 'Mac'; icon = '🍎'; }

        return { isIOS, isAndroid, isWindows, isMac, isStandalone, type, name, icon };
    }

    function isPushSupported() {
        return ('serviceWorker' in navigator) && ('PushManager' in window) && ('Notification' in window);
    }

    function renderDeviceHelpBanner(devInfo, isActivo = false) {
        if (isActivo) {
            return `
                <div style="background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.35); border-radius: 9px; padding: 10px 14px; margin-bottom: 14px; font-size:0.76rem; color:#10b981; display:flex; align-items:center; gap:10px;">
                    <span style="font-size:1.15rem; flex-shrink:0;">✅</span>
                    <span style="line-height:1.35;"><b>Dispositivo sincronizado</b>: Recibirás recordatorios automáticos de tus partidos directamente en la pantalla de este <b>${devInfo.name}</b>.</span>
                </div>
            `;
        }

        if (devInfo.isIOS) {
            if (!devInfo.isStandalone) {
                return `
                    <div style="background: rgba(245, 158, 11, 0.12); border: 1px solid rgba(245, 158, 11, 0.4); border-radius: 10px; padding: 12px 14px; margin-bottom: 14px; text-align: left;">
                        <div style="display:flex; align-items:center; gap:8px; font-weight:800; color:#f59e0b; font-size:0.83rem; margin-bottom: 6px;">
                            <span>📲</span> <span>Paso previo necesario en iPhone / iPad (iOS):</span>
                        </div>
                        <p style="margin: 0 0 8px 0; font-size: 0.74rem; color: #fde68a; line-height: 1.4;">
                            Apple no permite notificaciones en pestañas normales de Safari. Para recibirlas debes instalar la web en tu pantalla de inicio:
                        </p>
                        <div style="background: rgba(0,0,0,0.3); border-radius: 8px; padding: 8px 10px; font-size: 0.72rem; color: var(--text-main); line-height: 1.55;">
                            <b>1.</b> Pulsa el botón <b>Compartir</b> de Safari <svg style="display:inline; vertical-align:middle; width:13px; height:13px; margin:0 2px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg> (icono cuadrado con flecha hacia arriba).<br>
                            <b>2.</b> Desplaza el menú hacia abajo y toca <b>"Añadir a la pantalla de inicio"</b>.<br>
                            <b>3.</b> Abre <b>VCV Play</b> desde ese nuevo icono y activa las notificaciones aquí.
                        </div>
                    </div>
                `;
            } else {
                return `
                    <div style="background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.35); border-radius: 8px; padding: 8px 12px; margin-bottom: 12px; font-size:0.75rem; color:#10b981; display:flex; align-items:center; gap:8px;">
                        <span>🍏</span> <span><b>Acceso directo activo en iPhone</b>: Pulsa "Activar en este dispositivo" y luego confirma <b>"Permitir"</b> en el aviso de iOS.</span>
                    </div>
                `;
            }
        } else if (devInfo.isAndroid) {
            return `
                <div style="background: rgba(59, 130, 246, 0.1); border: 1px solid rgba(59, 130, 246, 0.25); border-radius: 8px; padding: 8px 12px; margin-bottom: 12px; font-size:0.74rem; color:#93c5fd; display:flex; align-items:center; gap:8px;">
                    <span>🤖</span> <span><b>En Android</b>: Pulsa el interruptor de abajo y selecciona <b>"Permitir"</b> cuando tu navegador te solicite permiso.</span>
                </div>
            `;
        } else if (devInfo.isWindows || devInfo.isMac) {
            return `
                <div style="background: rgba(168, 85, 247, 0.1); border: 1px solid rgba(168, 85, 247, 0.25); border-radius: 8px; padding: 8px 12px; margin-bottom: 12px; font-size:0.74rem; color:#d8b4fe; display:flex; align-items:center; gap:8px;">
                    <span>💻</span> <span><b>En Ordenador</b>: Al activar, haz clic en <b>"Permitir"</b> en el aviso emergente superior de tu navegador.</span>
                </div>
            `;
        }
        return '';
    }

    function renderDeviceGuideDetails(devInfo) {
        return `
            <details id="pushDeviceGuideDetails" style="margin-top: 14px; background: rgba(0, 0, 0, 0.3); border: 1px solid rgba(192, 132, 252, 0.2); border-radius: 10px; padding: 10px 12px; font-size: 0.75rem;">
                <summary style="font-weight: 700; color: #f5c542; cursor: pointer; display: flex; align-items: center; justify-content: space-between; user-select: none;">
                    <span style="display:flex; align-items:center; gap:6px;">
                        <span>ℹ️</span> <span>¿Cómo activar en cada tipo de dispositivo?</span>
                    </span>
                    <span style="font-size: 0.68rem; color: var(--text-muted);">(ver ayuda)</span>
                </summary>
                <div style="margin-top: 10px; display:flex; flex-direction:column; gap:10px;">
                    <!-- iPhone / iPad -->
                    <div style="background: rgba(28, 10, 38, 0.6); border-radius: 8px; padding: 10px 12px; border-left: 3px solid #f59e0b; ${devInfo.isIOS ? 'box-shadow: 0 0 10px rgba(245, 158, 11, 0.2);' : ''}">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                            <strong style="color: #f5c542; font-size: 0.78rem;">🍏 iPhone / iPad (iOS 16.4 o superior):</strong>
                            ${devInfo.isIOS ? '<span style="font-size:0.65rem; background:#f59e0b; color:#000; padding:1px 6px; border-radius:4px; font-weight:800;">Tu dispositivo</span>' : ''}
                        </div>
                        <div style="color: #d1d5db; line-height: 1.5; font-size: 0.72rem;">
                            1. Abre <b>vcvplay.com</b> en <b>Safari</b>.<br>
                            2. Toca el botón <b>Compartir</b> [ ↑ ] en la barra inferior del navegador.<br>
                            3. Baja y selecciona <b>"Añadir a la pantalla de inicio"</b>.<br>
                            4. Abre la app desde el nuevo icono en tu pantalla de inicio, ve a tu <b>Perfil</b> y activa el interruptor de notificaciones. Cuando el sistema pregunte si deseas permitirlas, pulsa <b>Permitir</b>.
                        </div>
                    </div>

                    <!-- Android -->
                    <div style="background: rgba(28, 10, 38, 0.6); border-radius: 8px; padding: 10px 12px; border-left: 3px solid #3b82f6; ${devInfo.isAndroid ? 'box-shadow: 0 0 10px rgba(59, 130, 246, 0.2);' : ''}">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                            <strong style="color: #60a5fa; font-size: 0.78rem;">🤖 Móviles Android (Chrome, Edge, Samsung Internet):</strong>
                            ${devInfo.isAndroid ? '<span style="font-size:0.65rem; background:#3b82f6; color:#fff; padding:1px 6px; border-radius:4px; font-weight:800;">Tu dispositivo</span>' : ''}
                        </div>
                        <div style="color: #d1d5db; line-height: 1.5; font-size: 0.72rem;">
                            1. Pulsa el interruptor <b>"Activar en este dispositivo"</b>.<br>
                            2. En la ventana emergente que aparece en pantalla, selecciona <b>"Permitir"</b>.<br>
                            <i>(Consejo: Puedes pulsar el menú ⋮ de Chrome y seleccionar <b>"Instalar aplicación"</b> para tenerla como app en tu móvil).</i>
                        </div>
                    </div>

                    <!-- PC / Mac -->
                    <div style="background: rgba(28, 10, 38, 0.6); border-radius: 8px; padding: 10px 12px; border-left: 3px solid #a855f7; ${(devInfo.isWindows || devInfo.isMac) ? 'box-shadow: 0 0 10px rgba(168, 85, 247, 0.2);' : ''}">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                            <strong style="color: #c084fc; font-size: 0.78rem;">💻 Ordenador (Windows / Mac - Chrome, Edge, Firefox, Brave):</strong>
                            ${(devInfo.isWindows || devInfo.isMac) ? '<span style="font-size:0.65rem; background:#a855f7; color:#fff; padding:1px 6px; border-radius:4px; font-weight:800;">Tu dispositivo</span>' : ''}
                        </div>
                        <div style="color: #d1d5db; line-height: 1.5; font-size: 0.72rem;">
                            1. Pulsa el interruptor <b>"Activar en este dispositivo"</b>.<br>
                            2. En la esquina superior izquierda de tu navegador, pulsa <b>"Permitir"</b>.<br>
                            <i>Si por error las bloqueaste anteriormente, haz clic en el icono del candado 🔒 junto a la URL del navegador y cambia el permiso de Notificaciones a "Permitir".</i>
                        </div>
                    </div>
                </div>
            </details>
        `;
    }

    async function getServiceWorkerRegistration() {
        if (!('serviceWorker' in navigator)) return null;
        try {
            let reg = await navigator.serviceWorker.getRegistration();
            if (!reg) {
                reg = await navigator.serviceWorker.register('sw.js?v=20261129_v15');
            }
            await navigator.serviceWorker.ready;
            return reg;
        } catch (e) {
            console.warn('[Push] Error obteniendo Service Worker:', e);
            return null;
        }
    }

    // Estado local en memoria
    let pendingPushConfigPromise = null;
    let pendingPushConfigUser = '';
    let pushConfigSyncedUser = '';
    let currentPushConfig = {
        dispositivo_suscrito: false,
        opciones_2horas: true,
        opciones_solo_olvidos: false,
        opciones_viernes: true,
        opciones_descongelacion: true,
        opciones_mvp: true,
        equipos_config: {}, // { "Equipo": { activo: true/false, solo_olvidos: true/false } }
        public_key: DEFAULT_VAPID_PUBKEY
    };

    function getCredentials() {
        let usr = (typeof currentUser !== 'undefined' && currentUser) ? currentUser : (window.currentUser || (window.appData && window.appData.usuario) || '');
        let pwd = (typeof currentPassword !== 'undefined' && currentPassword) ? currentPassword : (window.currentPassword || '');
        if (!pwd) {
            try {
                const s = localStorage.getItem('vcv_saved_session');
                if (s) {
                    const parsed = JSON.parse(s);
                    if (!usr) usr = parsed.usuario;
                    pwd = parsed.password;
                }
            } catch(e) {}
        }
        return { usr, pwd };
    }

    // Helper para obtener la lista de equipos disponibles para el usuario
    function getAvailableTeamsForUser() {
        const usr = window.currentUser || (window.appData && window.appData.usuario);
        const uBadges = (window.appData && window.appData.insignias && window.appData.insignias[usr]) ? window.appData.insignias[usr] : [];
        const isUserAdmin = uBadges.some(b => b.type === 'admin');

        // Para usuarios normales, mostrar ESTRICTAMENTE sus equipos con permiso
        if (!isUserAdmin && window.appData && Array.isArray(window.appData.mis_equipos_siguiendo) && window.appData.mis_equipos_siguiendo.length > 0) {
            return [...window.appData.mis_equipos_siguiendo].filter(Boolean).sort();
        }

        // Para administradores (o fallback), todos los equipos del club
        const set = new Set();
        if (window.appData) {
            if (Array.isArray(window.appData.mis_equipos_siguiendo)) {
                window.appData.mis_equipos_siguiendo.forEach(t => { if (t) set.add(t); });
            }
            if (Array.isArray(window.appData.equipos)) {
                window.appData.equipos.forEach(p => { if (p.equipo_local) set.add(p.equipo_local); });
            }
            if (Array.isArray(window.appData.todos_partidos)) {
                window.appData.todos_partidos.forEach(p => { if (p.equipo_local) set.add(p.equipo_local); });
            }
        }
        return Array.from(set).filter(Boolean).sort();
    }

    // --- CARGAR ESTADO Y CONFIGURACIÓN ---
    window.cargarEstadoPush = async function(opts = {}) {
        // Cargar respaldo local primero
        try {
            const rawLocal = localStorage.getItem('vcv_push_config_local');
            if (rawLocal) {
                const parsedLocal = JSON.parse(rawLocal);
                Object.assign(currentPushConfig, parsedLocal);
            }
        } catch(e) {}

        if (!isPushSupported()) return currentPushConfig;
        const { usr, pwd } = getCredentials();
        if (!usr || usr === 'lectura' || usr === 'Invitado') return currentPushConfig;

        if (!opts.force && pushConfigSyncedUser === usr) {
            return currentPushConfig;
        }
        if (pendingPushConfigPromise && pendingPushConfigUser === usr && !opts.force) {
            return pendingPushConfigPromise;
        }

        pendingPushConfigUser = usr;
        pendingPushConfigPromise = (async () => {
            try {
                const swPromise = getServiceWorkerRegistration()
                    .then(reg => reg ? reg.pushManager.getSubscription() : null)
                    .then(sub => { currentPushConfig.dispositivo_suscrito = Boolean(sub); })
                    .catch(() => {});

                const preloadedCfg = (!opts.force && window.appData && window.appData.usuario === usr && window.appData.push_config)
                    ? window.appData.push_config
                    : null;

                const applyServerConfig = (cfg) => {
                    if (!cfg) return;
                    currentPushConfig.opciones_2horas = cfg.opciones_2horas !== false;
                    currentPushConfig.opciones_solo_olvidos = Boolean(cfg.opciones_solo_olvidos);
                    currentPushConfig.opciones_viernes = cfg.opciones_viernes !== false;
                    currentPushConfig.opciones_descongelacion = cfg.opciones_descongelacion !== false;
                    currentPushConfig.opciones_mvp = cfg.opciones_mvp !== false;
                    if (cfg.equipos_config && typeof cfg.equipos_config === 'object') {
                        currentPushConfig.equipos_config = cfg.equipos_config;
                    }
                    if (cfg.public_key) {
                        currentPushConfig.public_key = cfg.public_key;
                    }
                    pushConfigSyncedUser = usr;
                };

                const serverPromise = preloadedCfg
                    ? Promise.resolve(applyServerConfig(preloadedCfg))
                    : ((typeof fetchSeguro === 'function' && window.scriptURL)
                        ? fetchSeguro(window.scriptURL, {
                            method: 'POST',
                            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                            body: JSON.stringify({
                                action: 'obtener_config_push',
                                usuario: usr,
                                password: pwd
                            })
                        }).then(r => r.json()).then(data => {
                            if (data && data.status === 'success' && data.config) {
                                applyServerConfig(data.config);
                            }
                        }).catch(e => {
                            console.warn('[Push] Error cargando config de push:', e);
                        })
                        : Promise.resolve());

                await Promise.all([swPromise, serverPromise]);

                // Resuscripción automática y silenciosa si la clave VAPID del servidor cambió
                try {
                    if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && typeof fetchSeguro === 'function' && window.scriptURL) {
                        const reg = await getServiceWorkerRegistration();
                        const existingSub = reg ? await reg.pushManager.getSubscription() : null;
                        const activePubKey = currentPushConfig.public_key || DEFAULT_VAPID_PUBKEY;
                        if (existingSub && !isSameVapidKey(existingSub, activePubKey)) {
                            await existingSub.unsubscribe().catch(() => {});
                            const newSub = await reg.pushManager.subscribe({
                                userVisibleOnly: true,
                                applicationServerKey: urlBase64ToUint8Array(activePubKey)
                            });
                            await fetchSeguro(window.scriptURL, {
                                method: 'POST',
                                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                                body: JSON.stringify({
                                    action: 'guardar_suscripcion_push',
                                    usuario: usr,
                                    password: pwd,
                                    suscripcion: newSub.toJSON(),
                                    opciones_2horas: currentPushConfig.opciones_2horas,
                                    opciones_solo_olvidos: currentPushConfig.opciones_solo_olvidos,
                                    opciones_viernes: currentPushConfig.opciones_viernes,
                                    opciones_descongelacion: currentPushConfig.opciones_descongelacion,
                                    opciones_mvp: currentPushConfig.opciones_mvp,
                                    equipos_config: currentPushConfig.equipos_config || {}
                                })
                            });
                            currentPushConfig.dispositivo_suscrito = true;
                            console.info('[Push] Suscripción actualizada silenciosamente a la nueva clave VAPID.');
                        }
                    }
                } catch (eResub) {
                    console.warn('[Push] No se pudo completar la resuscripción automática:', eResub);
                }

                try { localStorage.setItem('vcv_push_config_local', JSON.stringify(currentPushConfig)); } catch(e) {}
            } catch (e) {
                console.warn('[Push] Error cargando config de push:', e);
            } finally {
                pendingPushConfigPromise = null;
            }
            return currentPushConfig;
        })();

        return pendingPushConfigPromise;
    };

    // --- ACTIVAR / DESACTIVAR PUSH EN ESTE DISPOSITIVO ---
    window.togglePushDispositivo = async function(activar) {
        const statusBadge = document.getElementById('pushStatusBadge');
        const feedbackDiv = document.getElementById('pushConfigFeedback');
        const optionsBox = document.getElementById('pushSubOptionsBox');

        const devInfo = getDeviceInfo();
        if (activar && devInfo.isIOS && !devInfo.isStandalone) {
            if (feedbackDiv) {
                feedbackDiv.style.display = 'block';
                feedbackDiv.style.color = '#f59e0b';
                feedbackDiv.innerHTML = '⚠️ <b>En iPhone / iPad</b>: Apple exige añadir primero la app a tu pantalla de inicio pulsando <b>Compartir [↑]</b> en Safari y eligiendo <b>"Añadir a la pantalla de inicio"</b>.';
            }
            const toggleInput = document.getElementById('switchPushDispositivo');
            if (toggleInput) toggleInput.checked = false;
            const guide = document.getElementById('pushDeviceGuideDetails');
            if (guide) guide.open = true;
            return;
        }

        if (!isPushSupported()) {
            if (feedbackDiv) {
                feedbackDiv.style.display = 'block';
                feedbackDiv.style.color = '#ef4444';
                if (devInfo.isIOS) {
                    feedbackDiv.innerHTML = '📱 <b>En iPhone / iPad</b>: Apple requiere que añadas VCV Play a la <b>pantalla de inicio</b> (Botón Compartir [↑] -> "Añadir a pantalla de inicio") para habilitar notificaciones push.';
                } else {
                    feedbackDiv.textContent = '❌ Tu navegador actual no es compatible con notificaciones Push nativas.';
                }
            }
            const toggleInput = document.getElementById('switchPushDispositivo');
            if (toggleInput) toggleInput.checked = false;
            return;
        }

        const { usr, pwd } = getCredentials();
        if (!usr || usr === 'lectura' || usr === 'Invitado') {
            alert('Debes iniciar sesión para activar las notificaciones.');
            return;
        }

        const toggleInput = document.getElementById('switchPushDispositivo');
        if (toggleInput) toggleInput.disabled = true;

        try {
            if (activar) {
                if (feedbackDiv) {
                    feedbackDiv.style.display = 'block';
                    feedbackDiv.style.color = '#eab308';
                    feedbackDiv.textContent = '⏳ Solicitando permiso al navegador...';
                }

                let perm = Notification.permission;
                if (perm === 'default') {
                    perm = await Notification.requestPermission();
                }

                if (perm !== 'granted') {
                    if (feedbackDiv) {
                        feedbackDiv.style.display = 'block';
                        feedbackDiv.style.color = '#ef4444';
                        feedbackDiv.textContent = '⚠️ Permiso denegado. Permite las notificaciones en el icono del candado 🔒 de tu navegador para activarlas.';
                    }
                    const toggleInput = document.getElementById('switchPushDispositivo');
                    if (toggleInput) toggleInput.checked = false;
                    return;
                }

                const reg = await getServiceWorkerRegistration();
                if (!reg) throw new Error('No se pudo inicializar el Service Worker');

                let sub = await reg.pushManager.getSubscription();
                const pubKey = currentPushConfig.public_key || DEFAULT_VAPID_PUBKEY;
                if (sub && !isSameVapidKey(sub, pubKey)) {
                    await sub.unsubscribe().catch(() => {});
                    sub = null;
                }
                if (!sub) {
                    sub = await reg.pushManager.subscribe({
                        userVisibleOnly: true,
                        applicationServerKey: urlBase64ToUint8Array(pubKey)
                    });
                }

                // Guardar suscripción y preferencias
                const chk2h = document.getElementById('chkPush2Horas');
                const chkVie = document.getElementById('chkPushViernes');

                const chkDescong = document.getElementById('chkPushDescongelacion');
                const chkMvp = document.getElementById('chkPushMvp');

                const op2h = chk2h ? chk2h.checked : currentPushConfig.opciones_2horas;
                const opOlv = 0;
                const opVie = chkVie ? chkVie.checked : currentPushConfig.opciones_viernes;
                const opDescong = chkDescong ? chkDescong.checked : (currentPushConfig.opciones_descongelacion !== false);
                const opMvp = chkMvp ? chkMvp.checked : (currentPushConfig.opciones_mvp !== false);
                const eqCfg = window.recopilarEquiposPushConfig();

                currentPushConfig.dispositivo_suscrito = true;
                currentPushConfig.opciones_2horas = op2h;
                currentPushConfig.opciones_solo_olvidos = opOlv;
                currentPushConfig.opciones_viernes = opVie;
                currentPushConfig.opciones_descongelacion = opDescong;
                currentPushConfig.opciones_mvp = opMvp;
                currentPushConfig.equipos_config = eqCfg;

                // Guardar respaldo en localStorage
                try { localStorage.setItem('vcv_push_config_local', JSON.stringify(currentPushConfig)); } catch(e){}

                let serverSaved = false;
                let errMsg = '';
                try {
                    const res = await fetchSeguro(window.scriptURL, {
                        method: 'POST',
                        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                        body: JSON.stringify({
                            action: 'guardar_suscripcion_push',
                            usuario: usr,
                            password: pwd,
                            suscripcion: sub.toJSON(),
                            opciones_2horas: op2h,
                            opciones_solo_olvidos: opOlv,
                            opciones_viernes: opVie,
                            opciones_descongelacion: opDescong,
                            opciones_mvp: opMvp,
                            equipos_config: eqCfg
                        })
                    });
                    const data = await res.json();
                    if (data && data.status === 'success') {
                        serverSaved = true;
                    } else if (data && data.message) {
                        errMsg = data.message;
                    }
                } catch(netErr) {
                    errMsg = netErr.message;
                }

                if (statusBadge) {
                    statusBadge.textContent = 'Activas';
                    statusBadge.style.background = 'rgba(16, 185, 129, 0.2)';
                    statusBadge.style.color = '#10b981';
                }
                if (optionsBox) optionsBox.style.opacity = '1';

                if (feedbackDiv) {
                    feedbackDiv.style.display = 'block';
                    if (serverSaved) {
                        feedbackDiv.style.color = '#10b981';
                        feedbackDiv.textContent = '✅ ¡Notificaciones activadas en este dispositivo!';
                    } else if (errMsg.includes('Acción desconocida')) {
                        feedbackDiv.style.color = '#f5c542';
                        feedbackDiv.textContent = '✅ Notificaciones activas en tu navegador (Pendiente despliegue de rama dev para sincronizar BD)';
                    } else {
                        feedbackDiv.style.color = '#10b981';
                        feedbackDiv.textContent = '✅ Notificaciones registradas correctamente en este dispositivo.';
                    }
                    setTimeout(() => { if (feedbackDiv) feedbackDiv.style.display = 'none'; }, 4000);
                }
            } else {
                // Desactivar
                let endpointToDelete = undefined;
                const reg = await getServiceWorkerRegistration();
                if (reg) {
                    const sub = await reg.pushManager.getSubscription();
                    if (sub) {
                        endpointToDelete = sub.endpoint;
                        await sub.unsubscribe();
                    }
                }

                try {
                    await fetchSeguro(window.scriptURL, {
                        method: 'POST',
                        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                        body: JSON.stringify({
                            action: 'eliminar_suscripcion_push',
                            usuario: usr,
                            password: pwd,
                            endpoint: endpointToDelete
                        })
                    });
                } catch(e) {}

                currentPushConfig.dispositivo_suscrito = false;
                try { localStorage.setItem('vcv_push_config_local', JSON.stringify(currentPushConfig)); } catch(e){}

                if (statusBadge) {
                    statusBadge.textContent = 'Desactivadas';
                    statusBadge.style.background = 'rgba(255, 255, 255, 0.08)';
                    statusBadge.style.color = 'var(--text-muted)';
                }
                if (optionsBox) optionsBox.style.opacity = '0.5';
                if (feedbackDiv) {
                    feedbackDiv.style.display = 'block';
                    feedbackDiv.style.color = 'var(--text-muted)';
                    feedbackDiv.textContent = 'Notificaciones desactivadas para este dispositivo.';
                    setTimeout(() => { if (feedbackDiv) feedbackDiv.style.display = 'none'; }, 3000);
                }
                setTimeout(() => {
                    if (typeof window.renderUserPushSettings === 'function') {
                        window.renderUserPushSettings();
                    }
                }, 350);
            }
        } catch (err) {
            console.error('[Push] Error al cambiar estado de push:', err);
            if (feedbackDiv) {
                feedbackDiv.style.display = 'block';
                feedbackDiv.style.color = '#ef4444';
                feedbackDiv.textContent = '❌ Error: ' + err.message;
            }
            const toggleInput = document.getElementById('switchPushDispositivo');
            if (toggleInput) toggleInput.checked = currentPushConfig.dispositivo_suscrito;
        } finally {
            const toggleInput = document.getElementById('switchPushDispositivo');
            if (toggleInput) toggleInput.disabled = false;
        }
    };

    // Helper para recopilar la configuración por equipo de la UI
    window.recopilarEquiposPushConfig = function() {
        const eqCfg = {};
        const activeCheckboxes = document.querySelectorAll('.chk-team-push-active');
        activeCheckboxes.forEach(chk => {
            const team = chk.getAttribute('data-team');
            if (!team) return;
            const olvidoChk = document.querySelector(`.chk-team-push-olvido[data-team="${team}"]`);
            eqCfg[team] = {
                activo: chk.checked,
                solo_olvidos: olvidoChk ? olvidoChk.checked : false
            };
        });
        return eqCfg;
    };

    // --- ACCIONES RÁPIDAS PARA EQUIPOS ---
    window.pushMarcarTodosEquipos = function(activar) {
        document.querySelectorAll('.chk-team-push-active').forEach(chk => {
            chk.checked = activar;
            const team = chk.getAttribute('data-team');
            const olvidoChk = document.querySelector(`.chk-team-push-olvido[data-team="${team}"]`);
            if (olvidoChk) {
                olvidoChk.disabled = !activar;
            }
        });
        window.guardarAjustesPush();
    };

    window.pushMarcarTodosSoloOlvidos = function(forzar) {
        const checkboxes = Array.from(document.querySelectorAll('.chk-team-push-olvido')).filter(c => !c.disabled);
        if (checkboxes.length === 0) return;
        const allChecked = checkboxes.every(c => c.checked);
        const nuevoEstado = (forzar !== undefined) ? forzar : !allChecked;
        checkboxes.forEach(chk => {
            chk.checked = nuevoEstado;
        });
        window.guardarAjustesPush();
    };

    // --- GUARDAR AJUSTES DE PREFERENCIAS (Con Anti-rebote / Debounce de 600ms para proteger la base de datos) ---
    let guardarPushDebounceTimer = null;

    window.guardarAjustesPush = function(inmediato = false) {
        const feedbackDiv = document.getElementById('pushConfigFeedback');
        const { usr, pwd } = getCredentials();
        if (!usr || usr === 'lectura' || usr === 'Invitado') return;

        const chk2h = document.getElementById('chkPush2Horas');
        const chkVie = document.getElementById('chkPushViernes');

        const chkDescong = document.getElementById('chkPushDescongelacion');
        const chkMvp = document.getElementById('chkPushMvp');

        const op2h = chk2h ? chk2h.checked : currentPushConfig.opciones_2horas;
        const opOlv = 0;
        const opVie = chkVie ? chkVie.checked : currentPushConfig.opciones_viernes;
        const opDescong = chkDescong ? chkDescong.checked : (currentPushConfig.opciones_descongelacion !== false);
        const opMvp = chkMvp ? chkMvp.checked : (currentPushConfig.opciones_mvp !== false);
        const eqCfg = window.recopilarEquiposPushConfig();

        currentPushConfig.opciones_2horas = op2h;
        currentPushConfig.opciones_solo_olvidos = opOlv;
        currentPushConfig.opciones_viernes = opVie;
        currentPushConfig.opciones_descongelacion = opDescong;
        currentPushConfig.opciones_mvp = opMvp;
        currentPushConfig.equipos_config = eqCfg;

        // Actualizar la campanita e in-app notificaciones si están renderizadas
        if (typeof window.renderNotificaciones === 'function' && window.appNotificaciones) {
            window.renderNotificaciones(window.appNotificaciones);
        }

        // Persistir copia local inmediatamente
        try { localStorage.setItem('vcv_push_config_local', JSON.stringify(currentPushConfig)); } catch(e){}

        // Actualizar interfaz visual al instante
        document.querySelectorAll('.chk-team-push-active').forEach(chk => {
            const team = chk.getAttribute('data-team');
            const olvidoChk = document.querySelector(`.chk-team-push-olvido[data-team="${team}"]`);
            if (olvidoChk) {
                olvidoChk.disabled = !chk.checked;
                const olvidoLabel = olvidoChk.nextElementSibling;
                if (olvidoLabel) {
                    olvidoLabel.style.color = chk.checked ? '#f59e0b' : 'var(--text-muted)';
                }
                if (olvidoChk.parentElement) {
                    olvidoChk.parentElement.style.background = chk.checked ? 'rgba(245, 158, 11, 0.12)' : 'rgba(255,255,255,0.03)';
                    olvidoChk.parentElement.style.borderColor = chk.checked ? 'rgba(245, 158, 11, 0.28)' : 'rgba(255,255,255,0.08)';
                }
            }
        });

        const eqCard = document.getElementById('pushEquiposCard');
        if (eqCard) {
            eqCard.style.display = op2h ? 'block' : 'none';
        }

        // Si el usuario sigue pulsando, reiniciamos el temporizador para enviar 1 sola petición final
        if (guardarPushDebounceTimer) {
            clearTimeout(guardarPushDebounceTimer);
            guardarPushDebounceTimer = null;
        }

        if (feedbackDiv) {
            feedbackDiv.style.display = 'block';
            feedbackDiv.style.color = '#38bdf8';
            feedbackDiv.textContent = '⏳ Guardando cambios...';
        }

        const enviarServidor = async () => {
            try {
                const res = await fetchSeguro(window.scriptURL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                    body: JSON.stringify({
                        action: 'guardar_suscripcion_push',
                        usuario: usr,
                        password: pwd,
                        solo_preferencias: true,
                        opciones_2horas: op2h,
                        opciones_solo_olvidos: opOlv,
                        opciones_viernes: opVie,
                        opciones_descongelacion: opDescong,
                        opciones_mvp: opMvp,
                        equipos_config: eqCfg
                    })
                });
                const data = await res.json();
                if (data && data.status === 'success') {
                    if (feedbackDiv) {
                        feedbackDiv.style.display = 'block';
                        feedbackDiv.style.color = '#10b981';
                        feedbackDiv.textContent = '💾 Preferencias guardadas';
                        setTimeout(() => { if (feedbackDiv) feedbackDiv.style.display = 'none'; }, 2000);
                    }
                }
            } catch (e) {
                console.warn('[Push] Error guardando preferencias en servidor:', e);
                if (feedbackDiv) {
                    feedbackDiv.style.display = 'block';
                    feedbackDiv.style.color = '#10b981';
                    feedbackDiv.textContent = '💾 Preferencias guardadas localmente';
                    setTimeout(() => { if (feedbackDiv) feedbackDiv.style.display = 'none'; }, 2000);
                }
            }
        };

        if (inmediato === true) {
            enviarServidor();
        } else {
            // Anti-rebote: Espera 600ms desde el último clic antes de escribir en la base de datos
            guardarPushDebounceTimer = setTimeout(enviarServidor, 600);
        }
    };

    // --- BANNER INFORMATIVO EN LA PESTAÑA PARTIDOS (DEBAJO DE 'HOLA USUARIO') ---
    window.renderPushPromoBannerPartidos = function() {
        const bannerContainer = document.getElementById('pushPromoBannerPartidos');
        if (!bannerContainer) return;

        // Si el usuario ya lo descartó, no mostrarlo
        try {
            if (localStorage.getItem('vcv_push_promo_dismissed') === 'true') {
                bannerContainer.innerHTML = '';
                return;
            }
        } catch(e) {}

        const usr = window.currentUser || (window.appData && window.appData.usuario);
        if (!usr || usr === 'lectura' || usr === 'Invitado') {
            bannerContainer.innerHTML = '';
            return;
        }

        // Si ya está suscrito en este dispositivo (en memoria o caché local), ocultar el aviso promocional
        let isSubCached = Boolean(currentPushConfig && currentPushConfig.dispositivo_suscrito);
        if (!isSubCached) {
            try {
                const rawCfg = localStorage.getItem('vcv_push_config_local');
                if (rawCfg) {
                    const parsedCfg = JSON.parse(rawCfg);
                    if (parsedCfg && parsedCfg.dispositivo_suscrito) isSubCached = true;
                }
            } catch(e) {}
        }
        if (isSubCached) {
            bannerContainer.innerHTML = '';
            return;
        }

        bannerContainer.innerHTML = `
            <div id="pushPromoBannerCard" style="background: linear-gradient(135deg, rgba(93, 23, 137, 0.45) 0%, rgba(28, 10, 38, 0.9) 100%); border: 1px solid rgba(212, 175, 55, 0.35); border-radius: 12px; padding: 12px 14px; position: relative; box-shadow: 0 4px 14px rgba(0,0,0,0.25); margin-bottom: 12px; animation: fadeIn 0.4s ease-out;">
                <button type="button" onclick="window.dismissPushPromoBanner()" title="Ocultar aviso" style="position: absolute; top: 6px; right: 8px; background: transparent; border: none; color: var(--text-muted); font-size: 1.25rem; line-height: 1; cursor: pointer; padding: 2px 6px; border-radius: 4px;">&times;</button>
                <div style="display:flex; align-items:flex-start; gap: 10px; padding-right: 18px;">
                    <span style="font-size: 1.35rem; flex-shrink: 0; margin-top: 1px; display:inline-block; animation: pulse 2s infinite;">🔔</span>
                    <div style="min-width: 0;">
                        <strong style="color: #f5c542; font-size: 0.88rem; display: block; margin-bottom: 3px; font-weight: 800; letter-spacing: 0.2px;">
                            ¡Nuevo! Recordatorios 2 horas antes
                        </strong>
                        <p style="color: #e2e8f0; font-size: 0.77rem; margin: 0 0 8px 0; line-height: 1.4;">
                            Recibe un aviso automático en tu móvil u ordenador antes de los partidos de tus equipos para que nunca te quedes sin hacer tus predicciones.
                        </p>
                        <button type="button" onclick="window.irAjustesNotificacionesPerfil()" style="background: linear-gradient(90deg, #d4af37, #f5c542); color: #000; border: none; border-radius: 8px; padding: 6px 14px; font-size: 0.76rem; font-weight: 800; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 2px 8px rgba(212, 175, 55, 0.35);">
                            <span>⚙️ Configurar en mi Perfil</span>
                            <span style="font-size: 0.85rem;">&rarr;</span>
                        </button>
                    </div>
                </div>
            </div>
        `;
    };

    window.dismissPushPromoBanner = function() {
        try { localStorage.setItem('vcv_push_promo_dismissed', 'true'); } catch(e) {}
        const b = document.getElementById('pushPromoBannerPartidos');
        if (b) b.innerHTML = '';
    };

    window.irAjustesNotificacionesPerfil = function() {
        const navBtn = document.querySelector('.nav-item-v2[onclick*="enlacesRfevbSection"]');
        if (typeof window.switchTabV2 === 'function') {
            window.switchTabV2('enlacesRfevbSection', navBtn);
        } else if (typeof window.switchTab === 'function') {
            window.switchTab('enlacesRfevbSection');
        }
        setTimeout(() => {
            const el = document.getElementById('userPushSettingsContainer');
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                const card = el.querySelector('div');
                if (card) {
                    card.style.transition = 'box-shadow 0.4s ease, border-color 0.4s ease';
                    card.style.boxShadow = '0 0 24px rgba(212, 175, 55, 0.65)';
                    card.style.borderColor = '#f5c542';
                    setTimeout(() => {
                        card.style.boxShadow = '';
                        card.style.borderColor = '';
                    }, 1600);
                }
            }
        }, 200);
    };

    // --- RENDERIZAR INTERFAZ DE USUARIO EN LA PESTAÑA PERFIL ---
    window.renderUserPushSettings = async function() {
        const container = document.getElementById('userPushSettingsContainer');
        if (!container) return;

        const usr = window.currentUser || (window.appData && window.appData.usuario);
        if (!usr || usr === 'lectura' || usr === 'Invitado') {
            container.innerHTML = '';
            return;
        }

// Protección gestionada en servidor

        const devInfo = getDeviceInfo();
        const supported = isPushSupported();
        let perm = supported ? Notification.permission : 'unsupported';
        await window.cargarEstadoPush();

        const isActivo = currentPushConfig.dispositivo_suscrito && perm === 'granted';

        let statusText = 'Desactivadas';
        let statusBg = 'rgba(255, 255, 255, 0.08)';
        let statusColor = 'var(--text-muted)';

        if (!supported) {
            if (devInfo.isIOS && !devInfo.isStandalone) {
                statusText = 'Añadir a pantalla de inicio';
                statusBg = 'rgba(245, 158, 11, 0.2)';
                statusColor = '#f59e0b';
            } else {
                statusText = 'No compatible';
                statusBg = 'rgba(239, 68, 68, 0.15)';
                statusColor = '#ef4444';
            }
        } else if (isActivo) {
            statusText = 'Activas';
            statusBg = 'rgba(16, 185, 129, 0.2)';
            statusColor = '#10b981';
        } else if (perm === 'denied') {
            statusText = 'Bloqueadas en navegador';
            statusBg = 'rgba(239, 68, 68, 0.15)';
            statusColor = '#ef4444';
        }

        // Construir listado de equipos configurables
        const teams = getAvailableTeamsForUser();
        let teamsRowsHtml = '';
        if (teams.length === 0) {
            teamsRowsHtml = '<div style="font-size:0.75rem; color:var(--text-muted); text-align:center; padding:8px;">No hay equipos asignados o en cartelera en este momento.</div>';
        } else {
            teams.forEach(t => {
                const teamData = (currentPushConfig.equipos_config && currentPushConfig.equipos_config[t]) !== undefined
                    ? currentPushConfig.equipos_config[t]
                    : { activo: true, solo_olvidos: currentPushConfig.opciones_solo_olvidos };
                
                const isTeamActivo = (typeof teamData === 'object') ? (teamData.activo !== false) : Boolean(teamData);
                const isTeamOlvido = (typeof teamData === 'object') ? Boolean(teamData.solo_olvidos) : false;

                teamsRowsHtml += `
                    <div style="display:flex; justify-content:space-between; align-items:center; background: rgba(28, 10, 38, 0.7); padding: 7px 8px; border-radius: 8px; border: 1px solid rgba(192, 132, 252, 0.15); gap: 6px;">
                        <label style="display:flex; align-items:center; gap:6px; margin:0; cursor:pointer; flex: 1; min-width: 0;">
                            <input type="checkbox" class="chk-team-push-active" data-team="${t}" ${isTeamActivo ? 'checked' : ''} onchange="window.guardarAjustesPush()" style="accent-color: var(--secondary-color); transform: scale(1.08); cursor:pointer; flex-shrink:0;">
                            <span style="font-size: 0.76rem; font-weight: 700; color: var(--text-main); line-height: 1.25; white-space: normal; word-break: break-word;">${t}</span>
                        </label>
                        <label style="display:flex; align-items:center; gap: 4px; margin: 0; cursor: pointer; white-space: nowrap; flex-shrink: 0; background: ${isTeamActivo ? 'rgba(245, 158, 11, 0.12)' : 'rgba(255,255,255,0.03)'}; border: 1px solid ${isTeamActivo ? 'rgba(245, 158, 11, 0.28)' : 'rgba(255,255,255,0.08)'}; padding: 3px 6px; border-radius: 6px;" title="Avisar únicamente si todavía no has pronosticado el partido">
                            <input type="checkbox" class="chk-team-push-olvido" data-team="${t}" ${isTeamOlvido ? 'checked' : ''} ${!isTeamActivo ? 'disabled' : ''} onchange="window.guardarAjustesPush()" style="accent-color: #f59e0b; transform: scale(0.9); margin: 0; cursor:pointer;">
                            <span style="font-size: 0.66rem; font-weight: 700; color: ${isTeamActivo ? '#f59e0b' : 'var(--text-muted)'}; line-height: 1;">Solo olvidos</span>
                        </label>
                    </div>
                `;
            });
        }

        container.innerHTML = `
            <div style="background: rgba(0, 0, 0, 0.25); border: 1px solid rgba(192, 132, 252, 0.2); border-radius: 14px; padding: 18px; margin-top: 16px; text-align: left; box-shadow: 0 4px 16px rgba(0,0,0,0.2);">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom: 12px; gap: 10px; width:100%; box-sizing:border-box;">
                    <div style="display:flex; align-items:center; gap:8px; min-width:0; flex:1 1 auto;">
                        <span style="font-size: 1.25rem; flex-shrink:0; line-height:1;">🔔</span>
                        <h4 style="margin:0; font-size: 0.95rem; font-weight: 800; color: #f5c542; letter-spacing: 0.2px; line-height:1.3; word-break:break-word;">Avisos y Notificaciones Push</h4>
                    </div>
                    <span id="pushStatusBadge" style="font-size: 0.72rem; font-weight: 700; padding: 4px 10px; border-radius: 12px; background: ${statusBg}; color: ${statusColor}; flex-shrink:0; white-space:nowrap; text-align:center; line-height:1.2;">
                        ${statusText}
                    </span>
                </div>

                <p style="font-size: 0.78rem; color: #bfa9c9; margin: 0 0 14px 0; line-height: 1.4;">
                    Recibe recordatorios automáticos en tu dispositivo antes de que comiencen los partidos de tus equipos para que nunca te quedes sin hacer tu predicción.
                </p>

                ${renderDeviceHelpBanner(devInfo, isActivo)}

                <!-- SWITCH PRINCIPAL: ACTIVAR EN ESTE DISPOSITIVO -->
                <div style="display:flex; align-items:center; justify-content:space-between; background: rgba(28, 10, 38, 0.85); border: 1px solid rgba(192, 132, 252, 0.25); padding: 12px 14px; border-radius: 10px; margin-bottom: 12px; gap: 12px; width: 100%; box-sizing: border-box;">
                    <div style="display:flex; flex-direction:column; min-width:0; flex: 1 1 auto;">
                        <span style="font-size: 0.86rem; font-weight: 700; color: var(--text-main); line-height: 1.35; display:block; margin: 0 0 2px 0;">Activar en este dispositivo</span>
                        <span style="font-size: 0.72rem; color: var(--text-muted); line-height: 1.25; display:block; margin: 0;">Alertas nativas de VCV Play</span>
                    </div>
                    <label style="position: relative; display: inline-block; width: 46px; height: 26px; min-width: 46px; margin: 0; cursor: pointer; flex-shrink: 0;">
                        <input type="checkbox" id="switchPushDispositivo" ${isActivo ? 'checked' : ''} ${(!supported && (!devInfo.isIOS || devInfo.isStandalone)) ? 'disabled' : ''} onchange="window.togglePushDispositivo(this.checked)" style="opacity: 0; width: 0; height: 0; position: absolute;">
                        <span style="position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0; background-color: ${isActivo ? '#10b981' : 'rgba(255,255,255,0.2)'}; transition: .3s; border-radius: 34px;">
                            <span style="position: absolute; content: ''; height: 20px; width: 20px; left: ${isActivo ? '23px' : '3px'}; bottom: 3px; background-color: white; transition: .3s; border-radius: 50%; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"></span>
                        </span>
                    </label>
                </div>

                <!-- SUB-OPCIONES DE RECORDATORIO -->
                <div id="pushSubOptionsBox" style="opacity: ${isActivo ? '1' : '0.55'}; transition: opacity 0.3s; display:flex; flex-direction:column; gap:12px; padding: 4px 0;">
                    
                    <!-- ⏱️ RECORDATORIO 2 HORAS ANTES -->
                    <div style="background: rgba(28, 10, 38, 0.4); border: 1px solid rgba(192, 132, 252, 0.15); border-radius: 10px; padding: 12px;">
                        <label style="display:flex; align-items:flex-start; gap: 10px; cursor: pointer; user-select:none;">
                            <input type="checkbox" id="chkPush2Horas" ${currentPushConfig.opciones_2horas ? 'checked' : ''} onchange="window.guardarAjustesPush()" style="margin-top: 2px; transform: scale(1.2); accent-color: var(--secondary-color); cursor:pointer;">
                            <div>
                                <div style="font-size: 0.84rem; font-weight: 700; color: var(--text-main);">⏱️ Recordatorio 2 horas antes de cada partido</div>
                                <div style="font-size: 0.72rem; color: #bfa9c9;">Te avisa con 2 horas de antelación al inicio del encuentro.</div>
                            </div>
                        </label>



                        <!-- LISTA DE EQUIPOS PERSONALIZADA (PER-TEAM CONFIG) -->
                        <div id="pushEquiposCard" style="margin-top: 12px; background: rgba(0,0,0,0.3); border: 1px solid rgba(192, 132, 252, 0.2); border-radius: 8px; padding: 10px 8px; display: ${currentPushConfig.opciones_2horas ? 'block' : 'none'};">
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 6px; flex-wrap: wrap; gap: 6px; padding: 0 2px;">
                                <span style="font-size: 0.76rem; font-weight: 800; color: #f5c542; display:flex; align-items:center; gap: 4px;">
                                    🏐 Equipos:
                                </span>
                                <div style="display:flex; gap: 4px; flex-wrap: wrap;">
                                    <button type="button" onclick="window.pushMarcarTodosEquipos(true)" style="padding: 4px 8px; font-size: 0.68rem; font-weight: 600; background: rgba(255,255,255,0.08); border: 1px solid var(--border-color); color: var(--text-main); border-radius: 6px; cursor: pointer;">Todos</button>
                                    <button type="button" onclick="window.pushMarcarTodosEquipos(false)" style="padding: 4px 8px; font-size: 0.68rem; font-weight: 600; background: rgba(255,255,255,0.08); border: 1px solid var(--border-color); color: var(--text-muted); border-radius: 6px; cursor: pointer;">Ninguno</button>
                                    <button type="button" onclick="window.pushMarcarTodosSoloOlvidos()" style="padding: 4px 8px; font-size: 0.68rem; font-weight: 700; background: rgba(245, 158, 11, 0.15); border: 1px solid rgba(245, 158, 11, 0.4); color: #f59e0b; border-radius: 6px; cursor: pointer;" title="Activar o desactivar «Solo olvidos» en todos los equipos">Solo olvidos</button>
                                </div>
                            </div>
                            <div style="font-size: 0.66rem; color: #bfa9c9; margin: 0 2px 8px 2px; line-height: 1.3;">
                                «Solo olvidos» avisa únicamente si aún no has hecho predicción.
                            </div>

                            <div style="display:flex; flex-direction:column; gap: 6px; max-height: 250px; overflow-y: auto; padding-right: 2px; scrollbar-width: thin;">
                                ${teamsRowsHtml}
                            </div>
                        </div>
                    </div>

                    <!-- 📅 RESUMEN VIERNES -->
                    <div style="background: rgba(28, 10, 38, 0.4); border: 1px solid rgba(192, 132, 252, 0.15); border-radius: 10px; padding: 12px;">
                        <label style="display:flex; align-items:flex-start; gap: 10px; cursor: pointer; user-select:none;">
                            <input type="checkbox" id="chkPushViernes" ${currentPushConfig.opciones_viernes ? 'checked' : ''} onchange="window.guardarAjustesPush()" style="margin-top: 2px; transform: scale(1.15); accent-color: var(--secondary-color); cursor:pointer;">
                            <div>
                                <div style="font-size: 0.82rem; font-weight: 700; color: var(--text-main);">📅 Resumen de la jornada los viernes</div>
                                <div style="font-size: 0.72rem; color: #bfa9c9;">Aviso con la lista de encuentros que se juegan el fin de semana.</div>
                            </div>
                        </label>
                    </div>

                    <!-- 🏆 DESCONGELACIÓN DE CLASIFICACIONES -->
                    <div style="background: rgba(28, 10, 38, 0.4); border: 1px solid rgba(192, 132, 252, 0.15); border-radius: 10px; padding: 12px;">
                        <label style="display:flex; align-items:flex-start; gap: 10px; cursor: pointer; user-select:none;">
                            <input type="checkbox" id="chkPushDescongelacion" ${currentPushConfig.opciones_descongelacion !== false ? 'checked' : ''} onchange="window.guardarAjustesPush()" style="margin-top: 2px; transform: scale(1.15); accent-color: var(--secondary-color); cursor:pointer;">
                            <div>
                                <div style="font-size: 0.82rem; font-weight: 700; color: var(--text-main);">🏆 Clasificaciones actualizadas de la jornada</div>
                                <div style="font-size: 0.72rem; color: #bfa9c9;">Te avisa cuando las clasificaciones se descongelan y se publican los puntos definitivos.</div>
                            </div>
                        </label>
                    </div>

                    <!-- 👑 VOTACIÓN MVP VALCYL (SM2) -->
                    <div style="background: rgba(28, 10, 38, 0.4); border: 1px solid rgba(192, 132, 252, 0.15); border-radius: 10px; padding: 12px;">
                        <label style="display:flex; align-items:flex-start; gap: 10px; cursor: pointer; user-select:none;">
                            <input type="checkbox" id="chkPushMvp" ${currentPushConfig.opciones_mvp !== false ? 'checked' : ''} onchange="window.guardarAjustesPush()" style="margin-top: 2px; transform: scale(1.15); accent-color: var(--secondary-color); cursor:pointer;">
                            <div>
                                <div style="font-size: 0.82rem; font-weight: 700; color: var(--text-main);">👑 Votación MVP VALCYL (Superliga 2)</div>
                                <div style="font-size: 0.72rem; color: #bfa9c9;">Avisos de apertura y recordatorio 1 hora antes de que finalice la votación si no has votado.</div>
                            </div>
                        </label>
                    </div>
                </div>

                <div id="pushConfigFeedback" style="font-size: 0.75rem; line-height: 1.4; margin-top: 10px; margin-bottom: 6px; display: none; padding: 8px 12px; border-radius: 6px; background: rgba(0,0,0,0.35); box-sizing: border-box; width: 100%; word-break: break-word;"></div>

                ${renderDeviceGuideDetails(devInfo)}
            </div>
        `;

        // Sincronizar animación suave del switch principal
        const sw = document.getElementById('switchPushDispositivo');
        if (sw) {
            sw.addEventListener('change', function() {
                const knob = this.nextElementSibling.querySelector('span');
                const track = this.nextElementSibling;
                if (this.checked) {
                    track.style.backgroundColor = '#10b981';
                    knob.style.left = '23px';
                } else {
                    track.style.backgroundColor = 'rgba(255,255,255,0.2)';
                    knob.style.left = '3px';
                }
            });
        }
    };

    // ============================================================================
    // 🔒 FUNCIONES DE ADMINISTRACIÓN Y PRUEBAS (SOLO ADMINS)
    // ============================================================================

    window.initAdminPushPanel = async function() {
        const adminWrapper = document.getElementById('adminPushLogsTable');
        if (!adminWrapper) return;

        const { usr, pwd } = getCredentials();
        if (!usr || (!pwd && !window.vcvSessionToken)) return;

        // 1. Cargar estado de 'Modo Pruebas (Solo Administradores)'
        try {
            const resModo = await fetchSeguro(window.scriptURL, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({ action: 'get_modo_pruebas_notif', usuario: usr, password: pwd })
            });
            const dataModo = await resModo.json();
            const swModo = document.getElementById('adminSoloAdminsPushSwitch');
            const txtModo = document.getElementById('adminSoloAdminsStatusText');
            if (swModo && dataModo && dataModo.status === 'success') {
                swModo.checked = Boolean(dataModo.solo_admin);
                if (txtModo) {
                    txtModo.textContent = dataModo.solo_admin 
                        ? '🛡️ ACTIVO: Envíos restringidos exclusivamente a administradores.'
                        : '🌐 INACTIVO: Las notificaciones pueden enviarse a todos los usuarios.';
                    txtModo.style.color = dataModo.solo_admin ? '#10b981' : '#f59e0b';
                }
            }
        } catch(e) {
            console.warn('[Admin Push] Error consultando modo pruebas:', e);
        }

        // 2. Poblar selector de partidos para pruebas
        if (window.poblarSelectorPartidosAdmin) {
            window.poblarSelectorPartidosAdmin();
        }

        // 3. Cargar logs
        window.adminCargarLogsNotificaciones();
    };

    window.adminCambiarModoPruebas = async function(activarSoloAdmin) {
        const { usr, pwd } = getCredentials();
        const txtModo = document.getElementById('adminSoloAdminsStatusText');
        const feedback = document.getElementById('adminPushActionFeedback');

        try {
            const res = await fetchSeguro(window.scriptURL, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({
                    action: 'set_modo_pruebas_notif',
                    usuario: usr,
                    password: pwd,
                    solo_admin: activarSoloAdmin
                })
            });
            const data = await res.json();
            if (data && data.status === 'success') {
                if (txtModo) {
                    txtModo.textContent = data.solo_admin 
                        ? '🛡️ ACTIVO: Envíos restringidos exclusivamente a administradores.'
                        : '🌐 INACTIVO: Las notificaciones pueden enviarse a todos los usuarios.';
                    txtModo.style.color = data.solo_admin ? '#10b981' : '#f59e0b';
                }
                if (feedback) {
                    feedback.style.display = 'block';
                    feedback.style.background = 'rgba(16, 185, 129, 0.15)';
                    feedback.style.color = '#10b981';
                    feedback.textContent = data.message;
                    setTimeout(() => { if (feedback) feedback.style.display = 'none'; }, 3500);
                }
            } else {
                throw new Error(data.message || 'Error al actualizar modo pruebas');
            }
        } catch(e) {
            alert('Error: ' + e.message);
        }
    };

    window.adminEnviarPushPrueba = async function() {
        const { usr, pwd } = getCredentials();
        const feedback = document.getElementById('adminPushActionFeedback');

        if (feedback) {
            feedback.style.display = 'block';
            feedback.style.background = 'rgba(212, 175, 55, 0.15)';
            feedback.style.color = '#f5c542';
            feedback.textContent = '⏳ Enviando notificación Push de prueba...';
        }

        try {
            const res = await fetchSeguro(window.scriptURL, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({
                    action: 'enviar_push_prueba_admin',
                    usuario: usr,
                    password: pwd,
                    target_usuario: usr,
                    titulo: '🏐 VCV Play - Notificación de Prueba',
                    mensaje: `¡Hola @${usr}! Tu navegador y dispositivo reciben alertas nativas a la perfección.`
                })
            });
            const data = await res.json();
            if (data && data.status === 'success') {
                if (feedback) {
                    feedback.style.background = 'rgba(16, 185, 129, 0.2)';
                    feedback.style.color = '#10b981';
                    feedback.textContent = data.message;
                }
            } else {
                if (feedback) {
                    feedback.style.background = 'rgba(239, 68, 68, 0.2)';
                    feedback.style.color = '#ef4444';
                    feedback.textContent = '❌ ' + (data.message || 'Fallo al enviar push de prueba');
                }
            }
            window.adminCargarLogsNotificaciones();
        } catch (e) {
            if (feedback) {
                feedback.style.background = 'rgba(239, 68, 68, 0.2)';
                feedback.style.color = '#ef4444';
                feedback.textContent = '❌ Error de red: ' + e.message;
            }
        }
    };

    window.poblarSelectorPartidosAdmin = function() {
        const selectPartidos = document.getElementById('adminSelectPartidoPushPrueba');
        if (!selectPartidos) return;

        const rawPartidos = (window.appData && (window.appData.todos_partidos || window.appData.equipos || window.appData.partidos)) || [];
        if (!Array.isArray(rawPartidos) || rawPartidos.length === 0) return;

        const currentVal = selectPartidos.value;
        selectPartidos.innerHTML = '<option value="">-- Próximos partidos en 2h (Automático) --</option>';

        const uniqueMap = new Map();
        rawPartidos.forEach(p => {
            if (p && p.id_partido && !uniqueMap.has(p.id_partido)) {
                uniqueMap.set(p.id_partido, p);
            }
        });

        const sorted = Array.from(uniqueMap.values()).sort((a,b) => (a.timestamp||0) - (b.timestamp||0));
        sorted.forEach(p => {
            const opt = document.createElement('option');
            opt.value = p.id_partido;
            const horaStr = p.hora ? ` ${p.hora}` : '';
            const fechaStr = (p.fecha ? p.fecha + horaStr : '') || (p.timestamp ? new Date(p.timestamp).toLocaleString('es-ES', { timeZone: 'Europe/Madrid' }) : '');
            const eqLoc = p.equipo_local || p.local || 'Local';
            const eqRiv = p.rival || p.visitante || 'Visitante';
            opt.textContent = `[${p.id_partido}] ${eqLoc} vs ${eqRiv} (${fechaStr})`;
            selectPartidos.appendChild(opt);
        });

        if (currentVal) selectPartidos.value = currentVal;
    };

    window.adminDispararCron2Horas = async function(forzarPartido = false) {
        const { usr, pwd } = getCredentials();
        const feedback = document.getElementById('adminPushActionFeedback');
        const selPart = document.getElementById('adminSelectPartidoPushPrueba');
        const chkIgn = document.getElementById('chkAdminIgnorarFiltros');
        const selectedVal = selPart ? selPart.value : '';
        const forzarId = (forzarPartido || selectedVal) ? selectedVal : undefined;
        const ignorarFiltros = chkIgn ? chkIgn.checked : true;

        if (feedback) {
            feedback.style.display = 'block';
            feedback.style.background = 'rgba(37, 99, 235, 0.15)';
            feedback.style.color = '#93c5fd';
            feedback.textContent = forzarId
                ? `⏳ Simulando aviso para el partido ${forzarId}...`
                : '⏳ Buscando partidos en las próximas 2 horas...';
        }

        try {
            const res = await fetchSeguro(window.scriptURL, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({
                    action: 'cron_recordatorio_2horas',
                    usuario: usr,
                    password: pwd,
                    forzar_partido_id: forzarId,
                    ignorar_filtros_prueba: ignorarFiltros
                })
            });
            const data = await res.json();
            if (data && data.status === 'success') {
                if (feedback) {
                    const hasSent = data.enviados > 0;
                    feedback.style.background = hasSent ? 'rgba(16, 185, 129, 0.2)' : 'rgba(234, 179, 8, 0.2)';
                    feedback.style.color = hasSent ? '#10b981' : '#facc15';
                    let extra = data.solo_admin ? ' [Modo Admins: Solo administradores evaluados]' : '';
                    let hint = '';
                    if (!hasSent && !forzarId) {
                        hint = ' 👉 Elige un partido en el desplegable de abajo y pulsa ⚡ Forzar para probarlo ya.';
                    }
                    feedback.textContent = `ℹ️ ${data.message} (${data.partidos_encontrados} partidos evaluados, ${data.enviados} notificaciones enviadas)${extra}${hint}`;
                }
            } else {
                if (feedback) {
                    feedback.style.background = 'rgba(239, 68, 68, 0.2)';
                    feedback.style.color = '#ef4444';
                    feedback.textContent = '❌ ' + (data.message || 'Error en cron 2 horas');
                }
            }
            if (typeof window.adminCargarLogsNotificaciones === 'function') {
                window.adminCargarLogsNotificaciones();
            }
        } catch(e) {
            if (feedback) {
                feedback.style.background = 'rgba(239, 68, 68, 0.2)';
                feedback.style.color = '#ef4444';
                feedback.textContent = '❌ Error de red: ' + e.message;
            }
        }
    };

    
    window.adminDispararCronViernes = async function(forzar = true) {
        const { usr, pwd } = getCredentials();
        const feedback = document.getElementById('adminPushActionFeedback');
        const chkIgn = document.getElementById('chkAdminIgnorarFiltros');
        const ignorarFiltros = chkIgn ? chkIgn.checked : true;

        if (feedback) {
            feedback.style.display = 'block';
            feedback.style.background = 'rgba(16, 185, 129, 0.15)';
            feedback.style.color = '#6ee7b7';
            feedback.textContent = '📅 Evaluando y enviando resumen de la jornada de los viernes...';
        }

        try {
            const res = await fetchSeguro(window.scriptURL, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({
                    action: 'cron_resumen_viernes',
                    usuario: usr,
                    password: pwd,
                    forzar_viernes: forzar,
                    ignorar_filtros_prueba: ignorarFiltros
                })
            });
            const data = await res.json();
            if (data && data.status === 'success') {
                if (feedback) {
                    const hasSent = data.enviados > 0;
                    feedback.style.background = hasSent ? 'rgba(16, 185, 129, 0.2)' : 'rgba(234, 179, 8, 0.2)';
                    feedback.style.color = hasSent ? '#10b981' : '#facc15';
                    let extra = data.solo_admin ? ' [Modo Admins: Solo administradores evaluados]' : '';
                    feedback.textContent = `📅 ${data.message} (${data.enviados_viernes !== undefined ? data.enviados_viernes : data.enviados} envíos de viernes)${extra}`;
                }
            } else {
                if (feedback) {
                    feedback.style.background = 'rgba(239, 68, 68, 0.2)';
                    feedback.style.color = '#ef4444';
                    feedback.textContent = '❌ ' + (data.message || 'Error en resumen viernes');
                }
            }
            if (typeof window.adminCargarLogsNotificaciones === 'function') {
                window.adminCargarLogsNotificaciones();
            }
        } catch(e) {
            if (feedback) {
                feedback.style.background = 'rgba(239, 68, 68, 0.2)';
                feedback.style.color = '#ef4444';
                feedback.textContent = '❌ Error de conexión: ' + e.message;
            }
        }
    };

window.adminCargarLogsNotificaciones = async function() {
        const tableContainer = document.getElementById('adminPushLogsTable');
        if (!tableContainer) return;

        const { usr, pwd } = getCredentials();
        if (!usr || (!pwd && !window.vcvSessionToken)) return;

        try {
            const res = await fetchSeguro(window.scriptURL, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({
                    action: 'obtener_log_notificaciones',
                    usuario: usr,
                    password: pwd
                })
            });
            const data = await res.json();
            if (data && data.status === 'success' && Array.isArray(data.logs)) {
                if (data.logs.length === 0) {
                    tableContainer.innerHTML = '<div style="padding:10px; color:var(--text-muted); text-align:center;">No hay registros de notificaciones aún.</div>';
                    return;
                }

                let html = `
                    <table style="width: 100%; border-collapse: collapse; font-size: 0.72rem;">
                        <thead>
                            <tr style="border-bottom: 1px solid rgba(255,255,255,0.1); background: rgba(0,0,0,0.3); text-align: left; color: #bfa9c9;">
                                <th style="padding: 6px 8px;">Hora</th>
                                <th style="padding: 6px 8px;">Usuario</th>
                                <th style="padding: 6px 8px;">Tipo</th>
                                <th style="padding: 6px 8px;">Estado</th>
                            </tr>
                        </thead>
                        <tbody>
                `;
                data.logs.forEach(log => {
                    const isOk = (log.Estado || '').startsWith('ENVIADO');
                    const badgeColor = isOk ? '#10b981' : '#ef4444';
                    html += `
                        <tr style="border-bottom: 1px solid rgba(255,255,255,0.05);">
                            <td style="padding: 6px 8px; color: var(--text-muted); white-space:nowrap;">${log.Fecha || ''}</td>
                            <td style="padding: 6px 8px; font-weight: 700; color: #f5c542;">@${log.Usuario || ''}</td>
                            <td style="padding: 6px 8px; color: var(--text-main);" title="${log.Titulo || ''}: ${log.Mensaje || ''}">${log.Tipo || ''}</td>
                            <td style="padding: 6px 8px; font-weight: 700; color: ${badgeColor}; white-space:nowrap;">${log.Estado || ''}</td>
                        </tr>
                    `;
                });
                html += '</tbody></table>';
                tableContainer.innerHTML = html;
            }
        } catch(e) {
            tableContainer.innerHTML = `<div style="padding:10px; color:#ef4444; text-align:center;">Error al cargar registros: ${window.vcvEsc(e && e.message)}</div>`;
        }
    };


    window.probarNotificacionLocal = async function() {
        if (!('Notification' in window)) {
            alert('Tu navegador no soporta notificaciones emergentes.');
            return;
        }
        let perm = Notification.permission;
        if (perm === 'default') {
            perm = await Notification.requestPermission();
        }
        if (perm !== 'granted') {
            alert('Las notificaciones no están permitidas. Revisa el icono del candado en la barra de direcciones o la configuración de Windows.');
            return;
        }
        try {
            const reg = await getServiceWorkerRegistration();
            if (reg && reg.showNotification) {
                await reg.showNotification('🏐 VCV Play (Prueba Pantalla)', {
                    body: '¡La alerta emergente de Windows/dispositivo funciona correctamente!',
                    icon: 'files/images/icon_192.png',
                    tag: 'local-test-' + Date.now(),
                    renotify: true
                });
            } else {
                new Notification('🏐 VCV Play (Prueba Pantalla)', {
                    body: '¡La alerta emergente de Windows/dispositivo funciona correctamente!',
                    icon: 'files/images/icon_192.png'
                });
            }
        } catch(e) {
            alert('Error mostrando notificación local: ' + e.message);
        }
    };


    // ============================================================================
    // 🎯 DESPLAZAMIENTO INTELIGENTE AL PARTIDO DESDE LA NOTIFICACIÓN
    // ============================================================================

    window.scrollToPartido = function(idPartido) {
        if (!idPartido) return;

        // 1. Cambiar a la pestaña de Partidos si no estamos en ella
        if (typeof window.switchTabV2 === 'function') {
            const navBtn = document.querySelector('[onclick*="carteleraSection"]');
            window.switchTabV2('carteleraSection', navBtn);
        }

        // 2. Esperar a que el elemento del partido esté en el DOM y hacer scroll
        let attempts = 0;
        const interval = setInterval(() => {
            attempts++;
            const card = document.getElementById('card-v2-' + idPartido);
            if (card) {
                clearInterval(interval);
                card.scrollIntoView({ behavior: 'smooth', block: 'center' });

                // Efecto visual de resplandor dorado
                const prevTransition = card.style.transition;
                const prevBoxShadow = card.style.boxShadow;
                const prevBorder = card.style.border;
                card.style.transition = 'all 0.4s ease';
                card.style.border = '2px solid var(--vcv-dorado)';
                card.style.boxShadow = '0 0 24px rgba(212, 175, 55, 0.7)';
                setTimeout(() => {
                    card.style.boxShadow = prevBoxShadow;
                    card.style.border = prevBorder;
                    card.style.transition = prevTransition;
                }, 3000);
            } else if (attempts > 20) {
                clearInterval(interval);
            }
        }, 150);
    };

    // Escuchar mensajes del Service Worker (cuando la app ya estaba abierta)
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.addEventListener('message', (event) => {
            if (event.data && event.data.action === 'scrollToPartido' && event.data.id_partido) {
                window.scrollToPartido(event.data.id_partido);
            }
        });
    }

    // Comprobar parámetro ?partido=... en la URL al cargar la página
    document.addEventListener('DOMContentLoaded', () => {
        try {
            const urlParams = new URLSearchParams(window.location.search);
            const pId = urlParams.get('partido');
            if (pId) {
                setTimeout(() => window.scrollToPartido(pId), 600);
            }
        } catch(e) {}
    });


    // La sincronización push se inicia en segundo plano tras entrar en la app o al abrir la pestaña Perfil
})();
