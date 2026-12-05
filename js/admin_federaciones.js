// ==========================================================================
// ORGANIZACIÓN POR TEMAS Y BÚSQUEDA RÁPIDA DE LA INTRANET ADMIN
// ==========================================================================
window.cambiarAdminCategoria = function(catName, keepSearch = false) {
    const roles = window._userAdminRoles;
    if (roles && !roles.isAdmin) {
        if (typeof window.aplicarVisibilidadIntranet === 'function') {
            window.aplicarVisibilidadIntranet();
        }
        return;
    }

    if (!keepSearch) {
        const searchInput = document.getElementById('adminQuickSearch');
        if (searchInput && searchInput.value) {
            searchInput.value = '';
            const clearBtn = document.getElementById('adminQuickSearchClear');
            if (clearBtn) clearBtn.style.display = 'none';
        }
        const noResultsMsg = document.getElementById('adminSearchNoResults');
        if (noResultsMsg) noResultsMsg.style.display = 'none';
    }

    try { sessionStorage.setItem('vcv_admin_tab', catName); } catch(e) {}

    // Botones de pestañas
    const navBtns = document.querySelectorAll('.admin-tab-btn');
    navBtns.forEach(btn => {
        if (btn.getAttribute('data-admin-cat') === catName) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    // Paneles de categoría
    const catPanels = document.querySelectorAll('.admin-category-panel');
    catPanels.forEach(panel => {
        const pCat = panel.getAttribute('data-admin-cat');
        const header = panel.querySelector('.admin-category-header');
        if (catName === 'todas') {
            panel.style.display = 'block';
            if (header) header.classList.add('show-header');
            const tools = panel.querySelectorAll('.admin-collapsible, .admin-card-block');
            tools.forEach(t => t.style.display = '');
        } else if (pCat === catName) {
            panel.style.display = 'block';
            if (header) header.classList.remove('show-header');
            const tools = panel.querySelectorAll('.admin-collapsible, .admin-card-block');
            tools.forEach(t => t.style.display = '');
        } else {
            panel.style.display = 'none';
            if (header) header.classList.remove('show-header');
        }
    });

    // Mensaje explicativo
    const infoText = document.getElementById('adminCatInfoText');
    if (infoText) {
        const descMap = {
            'usuarios': '👥 <b>Usuarios y Accesos:</b> Registro de cuentas, ligas asignadas, creación manual, contraseñas, permisos especiales y buzón de sugerencias.',
            'partidos': '🏐 <b>Partidos y Competición:</b> Subir resultados de jornadas, gestión de plantilla y MVP de Superliga 2, porras de aficionados y comprobación de horarios oficiales (RFEVB y FVCyL).',
            'rankings': '❄️ <b>Rankings y Clasificaciones:</b> Control de congelación de fin de semana, descongelado inmediato y configuración de ligas activas.',
            'sistema': '⚙️ <b>Servidor y Sistema:</b> Modo mantenimiento web, monitor silencioso de accesos, sincronizaciones de servidor, pruebas push y optimización D1.',
            'todas': '📋 <b>Todas las herramientas:</b> Vista completa desplegada y agrupada por categorías temáticas.'
        };
        infoText.innerHTML = descMap[catName] || '';
    }
};

window.filtrarHerramientasAdmin = function(query) {
    const roles = window._userAdminRoles;
    if (roles && !roles.isAdmin) {
        if (typeof window.aplicarVisibilidadIntranet === 'function') {
            window.aplicarVisibilidadIntranet();
        }
        return;
    }
    const q = (query || '').trim().toLowerCase();
    const clearBtn = document.getElementById('adminQuickSearchClear');
    if (clearBtn) clearBtn.style.display = q ? 'block' : 'none';

    const catPanels = document.querySelectorAll('.admin-category-panel');
    const noResultsMsg = document.getElementById('adminSearchNoResults');
    const infoText = document.getElementById('adminCatInfoText');

    if (!q) {
        if (noResultsMsg) noResultsMsg.style.display = 'none';
        if (infoText) infoText.style.display = 'block';
        let savedTab = 'usuarios';
        try { savedTab = sessionStorage.getItem('vcv_admin_tab') || 'usuarios'; } catch(e) {}
        window.cambiarAdminCategoria(savedTab, true);
        return;
    }

    if (infoText) infoText.style.display = 'none';

    let totalMatches = 0;
    catPanels.forEach(panel => {
        let panelMatches = 0;
        const tools = panel.querySelectorAll('.admin-collapsible, .admin-card-block');
        tools.forEach(tool => {
            const summary = tool.querySelector('summary');
            const titleText = (summary ? (summary.textContent || summary.innerText) : '') || '';
            const fullText = (tool.textContent || tool.innerText) || '';
            const matches = titleText.toLowerCase().includes(q) || fullText.toLowerCase().includes(q);
            if (matches) {
                tool.style.display = '';
                panelMatches++;
                totalMatches++;
            } else {
                tool.style.display = 'none';
            }
        });

        const header = panel.querySelector('.admin-category-header');
        if (panelMatches > 0) {
            panel.style.display = 'block';
            if (header) header.classList.add('show-header');
        } else {
            panel.style.display = 'none';
            if (header) header.classList.remove('show-header');
        }
    });

    // Desactivar pestaña activa para indicar modo búsqueda
    const navBtns = document.querySelectorAll('.admin-tab-btn');
    navBtns.forEach(btn => btn.classList.remove('active'));

    if (noResultsMsg) {
        if (totalMatches === 0) {
            noResultsMsg.style.display = 'block';
            noResultsMsg.innerHTML = `🔍 No se encontraron herramientas que coincidan con "<b>${query.replace(/</g, '&lt;')}</b>"`;
        } else {
            noResultsMsg.style.display = 'none';
        }
    }
};

// Escuchar mensajes push enviados desde el Service Worker
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', function(event) {
        if (event.data && event.data.action === 'abrirSolicitudesAdmin') {
            if (typeof window.abrirSolicitudesAdmin === 'function') {
                window.abrirSolicitudesAdmin();
            }
        } else if (event.data && event.data.action === 'abrirSolicitudesResetAdmin') {
            if (typeof window.abrirSolicitudesResetAdmin === 'function') {
                window.abrirSolicitudesResetAdmin();
            }
        }
    });
}

// ============================================================================
// VERIFICADOR DE HORARIOS OFICIALES (RFEVB EsVoley + FVCyL Leverade)
// ============================================================================
window._adminHorariosCache = [];

function _escHorarioHtml(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function _actualizarBadgeYBotonHorarios() {
    const pendientes = (window._adminHorariosCache || []).filter(c => !c._applied && (c.cambio_fecha_hora || c.cambio_pabellon || c.campo_invertido));
    const aplicablesAuto = pendientes.filter(c => !c.fed_finalizado);
    const badge = document.getElementById('badgeCambiosHorariosAdmin');
    const btnAll = document.getElementById('btnAplicarTodosHorariosFed');

    if (badge) {
        badge.style.display = 'inline-block';
        if (pendientes.length > 0) {
            badge.textContent = pendientes.length === 1 ? '1 cambio' : `${pendientes.length} cambios`;
            badge.style.background = 'rgba(243, 156, 18, 0.25)';
            badge.style.color = '#f5c542';
            badge.style.border = '1px solid #f39c12';
        } else {
            badge.textContent = 'Al día';
            badge.style.background = 'rgba(46, 204, 113, 0.2)';
            badge.style.color = '#2ecc71';
            badge.style.border = '1px solid #2ecc71';
        }
    }
    if (btnAll) {
        btnAll.style.display = aplicablesAuto.length > 0 ? 'flex' : 'none';
    }
}

window._renderListaCambiosHorarios = function() {
    const lista = document.getElementById('adminHorariosLista');
    if (!lista) return;

    const cambios = window._adminHorariosCache || [];
    _actualizarBadgeYBotonHorarios();

    if (cambios.length === 0) {
        lista.innerHTML = `
            <div style="background: rgba(46, 204, 113, 0.12); border: 1px solid rgba(46, 204, 113, 0.4); border-radius: 10px; padding: 14px; text-align: center; color: #2ecc71; font-size: 0.82rem; font-weight: 700;">
                ✅ Todo al día: los horarios y pabellones coinciden con RFEVB y FVCyL.
            </div>`;
        return;
    }

    lista.innerHTML = cambios.map((c, idx) => {
        const safeId = _escHorarioHtml(c.id_partido);
        const fedColor = c.federacion === 'RFEVB' ? '#9b59b6' : '#3498db';
        const isApplied = Boolean(c._applied);
        const isFedFinished = Boolean(c.fed_finalizado);
        const isSwapped = Boolean(c.campo_invertido);
        const borderCol = isApplied
            ? 'rgba(46, 204, 113, 0.5)'
            : (isFedFinished ? 'rgba(231, 76, 60, 0.65)' : (isSwapped ? 'rgba(155, 89, 182, 0.65)' : 'rgba(243, 156, 18, 0.45)'));
        const bgCol = isApplied ? 'rgba(46, 204, 113, 0.08)' : (isFedFinished ? 'rgba(231, 76, 60, 0.08)' : 'rgba(0, 0, 0, 0.28)');

        const tags = [];
        tags.push(`<span style="background:${fedColor}22; color:${fedColor}; border:1px solid ${fedColor}66; padding:2px 6px; border-radius:4px; font-size:0.68rem; font-weight:800;">${_escHorarioHtml(c.federacion)}</span>`);
        if (c.categoria) tags.push(`<span style="background:rgba(255,255,255,0.08); color:var(--text-main); padding:2px 6px; border-radius:4px; font-size:0.68rem; font-weight:700;">${_escHorarioHtml(c.categoria)}</span>`);
        if (c.jornada) tags.push(`<span style="background:rgba(255,255,255,0.06); color:var(--text-muted); padding:2px 6px; border-radius:4px; font-size:0.68rem; font-weight:700;">J.${_escHorarioHtml(c.jornada)}</span>`);
        if (c.es_canarias) tags.push(`<span style="background:rgba(241,196,15,0.18); color:#f1c40f; border:1px solid rgba(241,196,15,0.4); padding:2px 6px; border-radius:4px; font-size:0.68rem; font-weight:800;">Canarias (+1h peninsular)</span>`);
        if (isSwapped) tags.push(`<span style="background:rgba(155,89,182,0.22); color:#d2a8ff; border:1px solid #9b59b6; padding:2px 6px; border-radius:4px; font-size:0.68rem; font-weight:800;">CAMPO INVERTIDO</span>`);
        if (isFedFinished) tags.push(`<span style="background:rgba(231,76,60,0.24); color:#ff7675; border:1px solid #e74c3c; padding:2px 6px; border-radius:4px; font-size:0.68rem; font-weight:800;">FINALIZADO EN FEDERACIÓN</span>`);
        if (c.postponed) tags.push(`<span style="background:rgba(231,76,60,0.2); color:#ff6b6b; border:1px solid #e74c3c; padding:2px 6px; border-radius:4px; font-size:0.68rem; font-weight:800;">APLAZADO</span>`);
        if (c.canceled) tags.push(`<span style="background:rgba(231,76,60,0.25); color:#ff6b6b; border:1px solid #e74c3c; padding:2px 6px; border-radius:4px; font-size:0.68rem; font-weight:800;">CANCELADO</span>`);

        const warnFinishedHtml = isFedFinished ? `
            <div style="margin-top:6px; padding:7px 9px; border-radius:6px; background:rgba(231,76,60,0.14); border:1px solid rgba(231,76,60,0.4); color:#ffb3b3; font-size:0.72rem; line-height:1.35;">
                ⚠️ <b>Atención:</b> Este partido ya figura como <b>finalizado</b> en la federación. Las casillas están desmarcadas por seguridad; revisa si ya se jugó o si se invirtió el orden de campo antes de aplicar.
            </div>` : '';

        const ubiRow = isSwapped ? `
            <div style="background:rgba(155,89,182,0.14); border:1px solid rgba(155,89,182,0.4); border-radius:6px; padding:7px 9px; margin-top:6px; font-size:0.75rem;">
                <label style="display:flex; align-items:flex-start; gap:7px; cursor:${isApplied ? 'default' : 'pointer'}; margin:0;">
                    <input type="checkbox" id="chkHorarioUbi_${idx}" ${!isFedFinished ? 'checked' : ''} ${isApplied ? 'disabled' : ''} style="margin-top:2px;">
                    <div style="flex:1; min-width:0;">
                        <div style="font-weight:800; color:#d2a8ff; margin-bottom:2px;">Cambio de campo (Local / Visitante)</div>
                        <div style="color:var(--text-muted);">BD actual: <span style="text-decoration:line-through; color:#e74c3c;">${_escHorarioHtml(c.db_ubicacion || '')}</span></div>
                        <div style="color:var(--text-main);">Federación: <b style="color:#2ecc71;">${_escHorarioHtml(c.fed_ubicacion || '')}</b></div>
                    </div>
                </label>
            </div>` : '';

        const fechaRow = c.cambio_fecha_hora ? `
            <div style="background:rgba(243,156,18,0.1); border:1px solid rgba(243,156,18,0.3); border-radius:6px; padding:7px 9px; margin-top:6px; font-size:0.75rem;">
                <label style="display:flex; align-items:flex-start; gap:7px; cursor:${isApplied ? 'default' : 'pointer'}; margin:0;">
                    <input type="checkbox" id="chkHorarioFecha_${idx}" ${c.cambio_fecha_hora && !isFedFinished ? 'checked' : ''} ${isApplied ? 'disabled' : ''} style="margin-top:2px;">
                    <div style="flex:1; min-width:0;">
                        <div style="font-weight:800; color:#f5c542; margin-bottom:2px;">Cambio de fecha / hora</div>
                        <div style="color:var(--text-muted);">BD actual: <span style="text-decoration:line-through; color:#e74c3c;">${_escHorarioHtml(c.db_fecha)}</span></div>
                        <div style="color:var(--text-main);">Federación: <b style="color:#2ecc71;">${_escHorarioHtml(c.fed_fecha)}</b></div>
                    </div>
                </label>
            </div>` : `
            <div style="font-size:0.72rem; color:var(--text-muted); margin-top:5px;">
                Fecha y hora sin cambios: <b>${_escHorarioHtml(c.db_fecha)}</b>
            </div>`;

        const pabRow = c.cambio_pabellon ? `
            <div style="background:rgba(52,152,219,0.1); border:1px solid rgba(52,152,219,0.3); border-radius:6px; padding:7px 9px; margin-top:6px; font-size:0.75rem;">
                <label style="display:flex; align-items:flex-start; gap:7px; cursor:${isApplied ? 'default' : 'pointer'}; margin:0;">
                    <input type="checkbox" id="chkHorarioPab_${idx}" ${c.cambio_pabellon && !isFedFinished ? 'checked' : ''} ${isApplied ? 'disabled' : ''} style="margin-top:2px;">
                    <div style="flex:1; min-width:0;">
                        <div style="font-weight:800; color:#5dade2; margin-bottom:2px;">Cambio de pabellón</div>
                        <div style="color:var(--text-muted);">BD actual: <span style="text-decoration:line-through; color:#e74c3c;">${_escHorarioHtml(c.db_pabellon)}</span></div>
                        <div style="color:var(--text-main);">Federación: <b style="color:#2ecc71;">${_escHorarioHtml(c.fed_pabellon)}</b></div>
                    </div>
                </label>
            </div>` : `
            <div style="font-size:0.72rem; color:var(--text-muted); margin-top:4px;">
                Pabellón sin cambios: <b>${_escHorarioHtml(c.db_pabellon)}</b>
            </div>`;

        const hasApplicable = c.cambio_fecha_hora || c.cambio_pabellon || isSwapped;
        const actionBtnHtml = isApplied
            ? `<div style="margin-top:8px; padding:6px 10px; border-radius:6px; background:rgba(46,204,113,0.18); color:#2ecc71; font-size:0.75rem; font-weight:800; text-align:center;">✅ Actualizado en la base de datos</div>`
            : (hasApplicable ? `
                <div style="margin-top:8px; display:flex; justify-content:flex-end;">
                    <button type="button" id="btnApplyHorario_${idx}" onclick="window.adminAplicarCambioHorario(${idx})" style="padding:7px 13px; border-radius:7px; border:none; background:linear-gradient(135deg, #27ae60, #2ecc71); color:#000; font-size:0.76rem; font-weight:800; cursor:pointer;">
                        Aplicar cambio
                    </button>
                </div>` : '');

        return `
            <div style="background:${bgCol}; border:1px solid ${borderCol}; border-radius:10px; padding:11px 12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:5px;">
                    <div style="display:flex; flex-wrap:wrap; gap:5px; align-items:center;">${tags.join('')}</div>
                    <code style="font-size:0.68rem; color:var(--text-muted);">${safeId}</code>
                </div>
                <div style="font-size:0.86rem; font-weight:800; color:var(--text-main);">${_escHorarioHtml(c.partido)}</div>
                ${warnFinishedHtml}
                ${ubiRow}
                ${fechaRow}
                ${pabRow}
                ${c.updated_at ? `<div style="font-size:0.66rem; color:var(--text-muted); margin-top:5px;">Última modificación en federación: ${_escHorarioHtml(c.updated_at)}</div>` : ''}
                ${actionBtnHtml}
            </div>`;
    }).join('');
};

window.adminComprobarHorariosOficiales = async function() {
    const btn = document.getElementById('btnComprobarHorariosFed');
    const lista = document.getElementById('adminHorariosLista');
    const resumen = document.getElementById('adminHorariosResumen');
    const chkPasados = document.getElementById('chkHorariosIncluirPasados');
    const incluirPasados = Boolean(chkPasados && chkPasados.checked);

    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '⏳ Consultando RFEVB y FVCyL...';
    }
    if (lista) {
        lista.innerHTML = '<div style="text-align:center; padding:16px; font-size:0.78rem; color:var(--text-muted);">Consultando APIs oficiales de EsVoley (RFEVB) y Leverade (FVCyL)...</div>';
    }

    try {
        const res = await fetchSeguro(scriptURL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'admin_check_official_schedules',
                usuario: currentUser,
                password: currentPassword,
                incluir_pasados: incluirPasados
            }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        }, 0);
        const data = await res.json();

        if (!data || data.status !== 'success') {
            throw new Error((data && data.message) || 'No se pudieron consultar las federaciones.');
        }

        window._adminHorariosCache = Array.isArray(data.changes) ? data.changes : [];
        const s = data.summary || {};

        if (resumen) {
            resumen.style.display = 'block';
            const errHtml = (s.errors && s.errors.length > 0)
                ? `<div style="margin-top:6px; color:#f39c12; font-size:0.72rem;">⚠️ Avisos de fuente: ${_escHorarioHtml(s.errors.join(' | '))}</div>`
                : '';
            resumen.innerHTML = `
                <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:6px; align-items:center;">
                    <span>Revisados <b>${s.total_checked || 0}</b> partidos (RFEVB: <b>${s.rfevb_checked || 0}</b> · FVCyL: <b>${s.fvcl_checked || 0}</b>)</span>
                    <span style="color:var(--text-muted); font-size:0.7rem;">${_escHorarioHtml(data.checked_at || '')}</span>
                </div>
                ${errHtml}`;
        }

        window._renderListaCambiosHorarios();
    } catch (err) {
        if (lista) {
            lista.innerHTML = `<div style="background:rgba(231,76,60,0.14); border:1px solid #e74c3c; border-radius:8px; padding:12px; color:#ff6b6b; font-size:0.78rem;">Error al comprobar horarios: ${_escHorarioHtml(err.message)}</div>`;
        }
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '🔍 Comprobar RFEVB + FVCyL ahora';
        }
    }
};

window.adminAplicarCambioHorario = async function(idx) {
    const item = (window._adminHorariosCache || [])[idx];
    if (!item || item._applied) return;

    const chkF = document.getElementById(`chkHorarioFecha_${idx}`);
    const chkP = document.getElementById(`chkHorarioPab_${idx}`);
    const chkU = document.getElementById(`chkHorarioUbi_${idx}`);
    const aplicarFecha = Boolean(chkF ? chkF.checked : (item.cambio_fecha_hora && !item.fed_finalizado));
    const aplicarPab = Boolean(chkP ? chkP.checked : (item.cambio_pabellon && !item.fed_finalizado));
    const aplicarUbi = Boolean(chkU ? chkU.checked : (item.campo_invertido && !item.fed_finalizado));

    if (!aplicarFecha && !aplicarPab && !aplicarUbi) {
        alert('Marca al menos Fecha/Hora, Pabellón o Campo para aplicar el cambio.');
        return;
    }

    const btn = document.getElementById(`btnApplyHorario_${idx}`);
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Guardando...';
    }

    try {
        const res = await fetchSeguro(scriptURL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'admin_apply_official_schedule_changes',
                usuario: currentUser,
                password: currentPassword,
                cambios: [{
                    id_partido: item.id_partido,
                    fecha: item.fed_fecha,
                    timestamp: item.fed_timestamp,
                    pabellon: item.fed_pabellon,
                    ubicacion: item.fed_ubicacion,
                    aplicar_fecha: aplicarFecha,
                    aplicar_pabellon: aplicarPab,
                    aplicar_ubicacion: aplicarUbi
                }]
            }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        });
        const data = await res.json();
        if (!data || data.status !== 'success') {
            throw new Error((data && data.message) || 'Error guardando el cambio.');
        }

        item._applied = true;
        // Sincronizar también en memoria local si los partidos están cargados
        if (window.appData) {
            const syncArr = (arr) => {
                if (!Array.isArray(arr)) return;
                arr.forEach(p => {
                    if (p.id_partido === item.id_partido) {
                        if (aplicarFecha && item.fed_timestamp > 0) p.timestamp = item.fed_timestamp;
                        if (aplicarPab && item.fed_pabellon) p.pabellon = item.fed_pabellon;
                        if (aplicarUbi && item.fed_ubicacion) p.ubicacion = item.fed_ubicacion;
                    }
                });
            };
            syncArr(window.appData.todos_partidos);
            syncArr(window.appData.equipos);
        }

        window._renderListaCambiosHorarios();
    } catch (err) {
        alert('Error aplicando cambio: ' + err.message);
        if (btn) {
            btn.disabled = false;
            btn.textContent = 'Aplicar cambio';
        }
    }
};

window.adminAplicarTodosCambiosHorarios = async function() {
    const cache = window._adminHorariosCache || [];
    const payload = [];
    const idxs = [];

    cache.forEach((item, idx) => {
        if (item._applied) return;
        const chkF = document.getElementById(`chkHorarioFecha_${idx}`);
        const chkP = document.getElementById(`chkHorarioPab_${idx}`);
        const chkU = document.getElementById(`chkHorarioUbi_${idx}`);
        const aplicarFecha = Boolean(chkF ? chkF.checked : (item.cambio_fecha_hora && !item.fed_finalizado));
        const aplicarPab = Boolean(chkP ? chkP.checked : (item.cambio_pabellon && !item.fed_finalizado));
        const aplicarUbi = Boolean(chkU ? chkU.checked : (item.campo_invertido && !item.fed_finalizado));
        if (aplicarFecha || aplicarPab || aplicarUbi) {
            idxs.push({ idx, aplicarFecha, aplicarPab, aplicarUbi });
            payload.push({
                id_partido: item.id_partido,
                fecha: item.fed_fecha,
                timestamp: item.fed_timestamp,
                pabellon: item.fed_pabellon,
                ubicacion: item.fed_ubicacion,
                aplicar_fecha: aplicarFecha,
                aplicar_pabellon: aplicarPab,
                aplicar_ubicacion: aplicarUbi
            });
        }
    });

    if (payload.length === 0) return;

    const btnAll = document.getElementById('btnAplicarTodosHorariosFed');
    if (btnAll) {
        btnAll.disabled = true;
        btnAll.textContent = `⏳ Aplicando (${payload.length})...`;
    }

    try {
        const res = await fetchSeguro(scriptURL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'admin_apply_official_schedule_changes',
                usuario: currentUser,
                password: currentPassword,
                cambios: payload
            }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        });
        const data = await res.json();
        if (!data || data.status !== 'success') {
            throw new Error((data && data.message) || 'Error aplicando cambios.');
        }

        idxs.forEach(({ idx, aplicarFecha, aplicarPab, aplicarUbi }) => {
            const item = cache[idx];
            item._applied = true;
            if (window.appData) {
                const syncArr = (arr) => {
                    if (!Array.isArray(arr)) return;
                    arr.forEach(p => {
                        if (p.id_partido === item.id_partido) {
                            if (aplicarFecha && item.fed_timestamp > 0) p.timestamp = item.fed_timestamp;
                            if (aplicarPab && item.fed_pabellon) p.pabellon = item.fed_pabellon;
                            if (aplicarUbi && item.fed_ubicacion) p.ubicacion = item.fed_ubicacion;
                        }
                    });
                };
                syncArr(window.appData.todos_partidos);
                syncArr(window.appData.equipos);
            }
        });

        window._renderListaCambiosHorarios();
    } catch (err) {
        alert('Error aplicando cambios: ' + err.message);
    } finally {
        if (btnAll) {
            btnAll.disabled = false;
            btnAll.innerHTML = '✅ Aplicar todos los cambios';
        }
    }
};

// ========================================================================
// VERIFICADOR DE RESULTADOS OFICIALES (RFEVB EsVoley + FVCyL Leverade)
// ========================================================================
window._adminResultadosCache = [];

function _actualizarBadgeYBotonResultados() {
    const pendientes = (window._adminResultadosCache || []).filter(r => !r._applied);
    const badge = document.getElementById('badgeResultadosAdmin');
    const btnAll = document.getElementById('btnAplicarTodosResultadosFed');

    if (badge) {
        badge.style.display = 'inline-block';
        if (pendientes.length > 0) {
            badge.textContent = pendientes.length === 1 ? '1 pendiente' : `${pendientes.length} pendientes`;
            badge.style.background = 'rgba(46, 204, 113, 0.25)';
            badge.style.color = '#2ecc71';
            badge.style.border = '1px solid #2ecc71';
        } else {
            badge.textContent = 'Al día';
            badge.style.background = 'rgba(255, 255, 255, 0.08)';
            badge.style.color = 'var(--text-muted)';
            badge.style.border = '1px solid rgba(255, 255, 255, 0.15)';
        }
    }
    if (btnAll) {
        btnAll.style.display = pendientes.length > 0 ? 'flex' : 'none';
        if (pendientes.length > 0) {
            btnAll.innerHTML = `⚡ Aplicar todos los resultados (${pendientes.length})`;
        }
    }
}

window._renderListaResultadosOficiales = function() {
    const lista = document.getElementById('adminResultadosLista');
    if (!lista) return;

    const items = window._adminResultadosCache || [];
    _actualizarBadgeYBotonResultados();

    if (items.length === 0) {
        const errs = Array.isArray(window._adminResultadosErrors) ? window._adminResultadosErrors : [];
        if (errs.length > 0) {
            lista.innerHTML = `
                <div style="background: rgba(243, 156, 18, 0.14); border: 1px solid rgba(243, 156, 18, 0.5); border-radius: 10px; padding: 14px; text-align: center; color: #f8c471; font-size: 0.82rem; font-weight: 700;">
                    ⚠️ No se pudieron obtener resultados nuevos porque alguna federación no respondió a tiempo. Inténtalo de nuevo en unos segundos.
                </div>`;
        } else {
            lista.innerHTML = `
                <div style="background: rgba(46, 204, 113, 0.12); border: 1px solid rgba(46, 204, 113, 0.4); border-radius: 10px; padding: 14px; text-align: center; color: #2ecc71; font-size: 0.82rem; font-weight: 700;">
                    ✅ Todos los resultados coinciden o no hay partidos finalizados pendientes de anotar.
                </div>`;
        }
        return;
    }

    lista.innerHTML = items.map((r, idx) => {
        const safeId = _escHorarioHtml(r.id_partido);
        const fedColor = r.federacion === 'RFEVB' ? '#9b59b6' : '#3498db';
        const isApplied = Boolean(r._applied);
        const isNuevo = r.tipo_diferencia === 'NUEVO';
        const isCorrec = r.tipo_diferencia === 'CORRECCION';
        const isActa = r.tipo_diferencia === 'ACTA';
        const isSwapped = Boolean(r.campo_invertido);

        const borderCol = isApplied
            ? 'rgba(46, 204, 113, 0.5)'
            : (isNuevo ? 'rgba(46, 204, 113, 0.45)' : (isActa ? 'rgba(52, 152, 219, 0.45)' : 'rgba(243, 156, 18, 0.45)'));
        const bgCol = isApplied ? 'rgba(46, 204, 113, 0.08)' : 'rgba(0, 0, 0, 0.28)';

        const tags = [];
        tags.push(`<span style="background:${fedColor}22; color:${fedColor}; border:1px solid ${fedColor}66; padding:2px 6px; border-radius:4px; font-size:0.68rem; font-weight:800;">${_escHorarioHtml(r.federacion)}</span>`);
        if (r.categoria) tags.push(`<span style="background:rgba(255,255,255,0.08); color:var(--text-main); padding:2px 6px; border-radius:4px; font-size:0.68rem; font-weight:700;">${_escHorarioHtml(r.categoria)}</span>`);
        if (r.jornada) tags.push(`<span style="background:rgba(255,255,255,0.06); color:var(--text-muted); padding:2px 6px; border-radius:4px; font-size:0.68rem; font-weight:700;">J.${_escHorarioHtml(r.jornada)}</span>`);
        if (isNuevo) tags.push(`<span style="background:rgba(46,204,113,0.2); color:#2ecc71; border:1px solid #2ecc71; padding:2px 6px; border-radius:4px; font-size:0.68rem; font-weight:800;">NUEVO RESULTADO</span>`);
        if (isCorrec) tags.push(`<span style="background:rgba(243,156,18,0.22); color:#f5c542; border:1px solid #f39c12; padding:2px 6px; border-radius:4px; font-size:0.68rem; font-weight:800;">CORRECCIÓN</span>`);
        if (isActa) tags.push(`<span style="background:rgba(52,152,219,0.22); color:#5dade2; border:1px solid #3498db; padding:2px 6px; border-radius:4px; font-size:0.68rem; font-weight:800;">ACTA DISPONIBLE</span>`);
        if (isSwapped) tags.push(`<span style="background:rgba(155,89,182,0.22); color:#d2a8ff; border:1px solid #9b59b6; padding:2px 6px; border-radius:4px; font-size:0.68rem; font-weight:800;">CAMPO INVERTIDO</span>`);

        const setsComparisonHtml = `
            <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); border-radius:8px; padding:8px 10px; margin-top:8px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                    <span style="font-size:0.75rem; color:var(--text-muted); font-weight:700;">Resultado (Sets):</span>
                    <span style="font-size:0.88rem; font-weight:900; color:#2ecc71; background:rgba(46,204,113,0.15); padding:2px 8px; border-radius:6px; border:1px solid rgba(46,204,113,0.3);">${_escHorarioHtml(r.fed_sets)}</span>
                </div>
                ${r.db_sets ? (r.sets_diferentes
                    ? `<div style="font-size:0.7rem; color:var(--text-muted); margin-bottom:4px;">BD actual: <span style="text-decoration:line-through; color:#e74c3c; font-weight:700;">${_escHorarioHtml(r.db_sets)}</span> <span style="color:#e74c3c; font-weight:800;">(Difiere)</span></div>`
                    : `<div style="font-size:0.7rem; color:var(--text-muted); margin-bottom:4px;">BD actual: <span style="color:#2ecc71; font-weight:800;">${_escHorarioHtml(r.db_sets)}</span> <span style="color:#2ecc71; font-weight:700;">(Coincide ✅)</span></div>`
                ) : '<div style="font-size:0.7rem; color:#f39c12; margin-bottom:4px;">BD actual: Sin resultado registrado</div>'}
                
                <div style="margin-top:6px;">
                    <div style="font-size:0.73rem; color:var(--text-muted); font-weight:600; margin-bottom:2px;">Parciales:</div>
                    <div style="font-size:0.78rem; color:var(--text-main); font-weight:700; word-break:break-word;">${_escHorarioHtml(r.fed_parciales)}</div>
                    ${r.db_parciales && r.parciales_diferentes
                        ? `<div style="font-size:0.7rem; color:var(--text-muted); margin-top:2px;">BD actual: <span style="text-decoration:line-through; color:#e74c3c; font-weight:700;">${_escHorarioHtml(r.db_parciales)}</span> <span style="color:#e74c3c; font-weight:800;">(Difieren)</span></div>`
                        : (r.db_parciales ? `<div style="font-size:0.7rem; color:var(--text-muted); margin-top:2px;">BD actual: <span style="color:#2ecc71; font-weight:800;">${_escHorarioHtml(r.db_parciales)}</span> <span style="color:#2ecc71; font-weight:700;">(Coinciden ✅)</span></div>` : '')
                    }
                </div>
                ${isActa ? `<div style="margin-top:6px; font-size:0.72rem; color:#5dade2; background:rgba(52,152,219,0.12); border:1px dashed rgba(52,152,219,0.35); padding:5px 8px; border-radius:6px;">ℹ️ Marcador correcto en BD. La federación ha publicado el acta oficial para vincular.</div>` : ''}
            </div>`;

        const linksHtml = [];
        if (r.acta_url) {
            linksHtml.push(`<a href="${_escHorarioHtml(r.acta_url)}" target="_blank" rel="noopener" style="display:inline-flex; align-items:center; gap:4px; font-size:0.72rem; color:#5dade2; text-decoration:none; padding:3px 7px; border-radius:4px; background:rgba(52,152,219,0.15); border:1px solid rgba(52,152,219,0.3);"><svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg> Ver Acta Oficial</a>`);
        }
        if (r.streaming) {
            linksHtml.push(`<a href="${_escHorarioHtml(r.streaming)}" target="_blank" rel="noopener" style="display:inline-flex; align-items:center; gap:4px; font-size:0.72rem; color:#e67e22; text-decoration:none; padding:3px 7px; border-radius:4px; background:rgba(230,126,34,0.15); border:1px solid rgba(230,126,34,0.3);"><svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect></svg> Streaming</a>`);
        }

        const btnLabel = isActa ? 'Guardar Acta Oficial' : (isCorrec ? 'Corregir resultado' : 'Aplicar resultado');
        const appliedLabel = isActa ? '✅ Acta oficial guardada' : '✅ Resultado aplicado y partido cerrado';

        const actionBtnHtml = isApplied
            ? `<div style="margin-top:8px; padding:6px 10px; border-radius:6px; background:rgba(46,204,113,0.18); color:#2ecc71; font-size:0.75rem; font-weight:800; text-align:center;">${appliedLabel}</div>`
            : `
                <div style="margin-top:8px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
                    <div style="display:flex; gap:6px; flex-wrap:wrap;">${linksHtml.join('')}</div>
                    <button type="button" id="btnApplyRes_${idx}" onclick="window.adminAplicarResultadoOficial(${idx})" style="padding:7px 13px; border-radius:7px; border:none; background:linear-gradient(135deg, #1abc9c, #2ecc71); color:#000; font-size:0.76rem; font-weight:800; cursor:pointer; box-shadow: 0 2px 6px rgba(46,204,113,0.3);">
                        ${btnLabel}
                    </button>
                </div>`;

        return `
            <div style="background:${bgCol}; border:1px solid ${borderCol}; border-radius:10px; padding:11px 12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:5px;">
                    <div style="display:flex; flex-wrap:wrap; gap:5px; align-items:center;">${tags.join('')}</div>
                    <code style="font-size:0.68rem; color:var(--text-muted);">${safeId}</code>
                </div>
                <div style="font-size:0.86rem; font-weight:800; color:var(--text-main);">${_escHorarioHtml(r.partido)}</div>
                ${setsComparisonHtml}
                ${actionBtnHtml}
            </div>`;
    }).join('');
};

window.adminComprobarResultadosOficiales = async function() {
    const btn = document.getElementById('btnComprobarResultadosFed');
    const lista = document.getElementById('adminResultadosLista');
    const resumen = document.getElementById('adminResultadosResumen');
    const chkSoloPend = document.getElementById('chkResultadosSoloPendientes');
    const soloPendientes = Boolean(chkSoloPend ? chkSoloPend.checked : true);

    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '⏳ Comprobando actas y marcadores...';
    }
    if (lista) {
        lista.innerHTML = '<div style="text-align:center; padding:16px; font-size:0.78rem; color:var(--text-muted);">Consultando marcadores y actas oficiales de EsVoley (RFEVB) y Leverade (FVCyL)...</div>';
    }

    try {
        const res = await fetchSeguro(scriptURL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'admin_check_official_results',
                usuario: currentUser,
                password: currentPassword,
                solo_pendientes: soloPendientes
            }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        }, 0);
        const data = await res.json();

        if (!data || data.status !== 'success') {
            throw new Error((data && data.message) || 'No se pudieron consultar los resultados oficiales.');
        }

        window._adminResultadosCache = Array.isArray(data.results) ? data.results : [];
        const s = data.summary || {};
        window._adminResultadosErrors = Array.isArray(s.errors) ? s.errors : [];

        if (resumen) {
            resumen.style.display = 'block';
            const errHtml = (s.errors && s.errors.length > 0)
                ? `<div style="margin-top:6px; color:#f39c12; font-size:0.72rem;">⚠️ Avisos de fuente: ${_escHorarioHtml(s.errors.join(' | '))}</div>`
                : '';
            const actaText = s.acta_count ? ` · ${s.acta_count} actas` : '';
            resumen.innerHTML = `
                <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:6px; align-items:center;">
                    <span>Revisados <b>${s.total_checked || 0}</b> partidos · Encontrados <b>${s.results_found || 0}</b> resultados (${s.new_count || 0} nuevos · ${s.correction_count || 0} correcciones${actaText})</span>
                    <span style="color:var(--text-muted); font-size:0.7rem;">${_escHorarioHtml(data.checked_at || '')}</span>
                </div>
                ${errHtml}`;
        }

        window._renderListaResultadosOficiales();
    } catch (err) {
        if (lista) {
            lista.innerHTML = `<div style="background:rgba(231,76,60,0.14); border:1px solid #e74c3c; border-radius:8px; padding:12px; color:#ff6b6b; font-size:0.78rem;">Error al comprobar resultados oficiales: ${_escHorarioHtml(err.message)}</div>`;
        }
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '🔍 Comprobar Resultados Oficiales ahora';
        }
    }
};

window.adminSincronizarActasOficiales = async function() {
    const btn = document.getElementById('btnSyncActasFed');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '⏳ Sincronizando actas...';
    }
    try {
        const res = await fetchSeguro(scriptURL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'admin_sync_actas',
                usuario: currentUser,
                password: currentPassword
            }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        }, 0);
        const data = await res.json();
        if (!data || data.status !== 'success') {
            throw new Error((data && data.message) || 'Error al sincronizar actas');
        }
        if (data.actas_added > 0) {
            alert(`✅ ${data.message}`);
        } else {
            alert(`ℹ️ ${data.message}`);
        }
    } catch(e) {
        alert('Error al sincronizar actas oficiales: ' + e.message);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '📄 Sincronizar Actas Oficiales';
        }
    }
};

window.adminAplicarResultadoOficial = async function(idx) {
    const item = (window._adminResultadosCache || [])[idx];
    if (!item || item._applied) return;

    const btn = document.getElementById(`btnApplyRes_${idx}`);
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Guardando...';
    }

    try {
        const res = await fetchSeguro(scriptURL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'admin_apply_official_results',
                usuario: currentUser,
                password: currentPassword,
                resultados: [{
                    id_partido: item.id_partido,
                    sets: item.fed_sets,
                    parciales: item.fed_parciales,
                    streaming: item.streaming || '',
                    acta_url: item.acta_url || '',
                    cerrar_partido: true
                }]
            }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        });
        const data = await res.json();
        if (!data || data.status !== 'success') {
            throw new Error((data && data.message) || 'Error guardando el resultado oficial.');
        }

        item._applied = true;

        // Actualizar en memoria local para sincronizar cartelera y panel sin recargar
        if (window.appData) {
            ['equipos', 'todos_partidos'].forEach(arrKey => {
                if (Array.isArray(window.appData[arrKey])) {
                    let eq = window.appData[arrKey].find(p => p.id_partido === item.id_partido);
                    if (eq) {
                        eq.oficial_sets = item.fed_sets;
                        eq.oficial_parciales = item.fed_parciales;
                        eq.estado = 'CERRADO';
                        if (item.streaming && !eq.streaming) eq.streaming = item.streaming;
                        if (item.acta_url) eq.acta = item.acta_url;
                        eq.actualizado_por = currentUser;
                        eq.actualizado_fecha = new Date().toLocaleString('es-ES', { timeZone: 'Europe/Madrid' });
                    }
                }
            });
            if (typeof window.renderCarteleraHTML === 'function') {
                window.renderCarteleraHTML(window.appData);
            }
        }

        mostrarToast(`✅ Resultado oficial guardado para ${item.id_partido}`);
        window._renderListaResultadosOficiales();
    } catch (err) {
        alert('Error aplicando resultado: ' + err.message);
        if (btn) {
            btn.disabled = false;
            btn.textContent = 'Aplicar resultado';
        }
    }
};

window.adminAplicarTodosResultadosOficiales = async function() {
    const cache = window._adminResultadosCache || [];
    const pendientes = cache.filter(r => !r._applied);
    if (pendientes.length === 0) return;

    if (!confirm(`¿Quieres aplicar los ${pendientes.length} resultados oficiales a la vez? Se cerrarán los partidos y se actualizarán automáticamente las clasificaciones.`)) {
        return;
    }

    const btnAll = document.getElementById('btnAplicarTodosResultadosFed');
    if (btnAll) {
        btnAll.disabled = true;
        btnAll.innerHTML = `⏳ Aplicando (${pendientes.length})...`;
    }

    const payload = pendientes.map(item => ({
        id_partido: item.id_partido,
        sets: item.fed_sets,
        parciales: item.fed_parciales,
        streaming: item.streaming || '',
        acta_url: item.acta_url || '',
        cerrar_partido: true
    }));

    try {
        const res = await fetchSeguro(scriptURL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'admin_apply_official_results',
                usuario: currentUser,
                password: currentPassword,
                resultados: payload
            }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        });
        const data = await res.json();
        if (!data || data.status !== 'success') {
            throw new Error((data && data.message) || 'Error aplicando los resultados oficiales.');
        }

        pendientes.forEach(item => {
            item._applied = true;
            if (window.appData) {
                ['equipos', 'todos_partidos'].forEach(arrKey => {
                    if (Array.isArray(window.appData[arrKey])) {
                        let eq = window.appData[arrKey].find(p => p.id_partido === item.id_partido);
                        if (eq) {
                            eq.oficial_sets = item.fed_sets;
                            eq.oficial_parciales = item.fed_parciales;
                            eq.estado = 'CERRADO';
                            if (item.streaming && !eq.streaming) eq.streaming = item.streaming;
                            if (item.acta_url) eq.acta = item.acta_url;
                            eq.actualizado_por = currentUser;
                            eq.actualizado_fecha = new Date().toLocaleString('es-ES', { timeZone: 'Europe/Madrid' });
                        }
                    }
                });
            }
        });

        if (window.appData && typeof window.renderCarteleraHTML === 'function') {
            window.renderCarteleraHTML(window.appData);
        }

        mostrarToast(data.message || `✅ Se han aplicado ${pendientes.length} resultados oficiales.`);
        window._renderListaResultadosOficiales();
    } catch (err) {
        alert('Error aplicando resultados: ' + err.message);
    } finally {
        if (btnAll) {
            btnAll.disabled = false;
            btnAll.innerHTML = '⚡ Aplicar todos los resultados';
        }
    }
};
