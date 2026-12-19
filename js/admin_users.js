// ==================================================================
// ADMIN: PERMISOS, PRONÓSTICOS, SOLICITUDES Y EDITOR DE USUARIOS
// ==================================================================
// ------------------------------------------------------------------
// GESTOR DE PERMISOS (MVP Y RESULTADOS POR EQUIPO)
// ------------------------------------------------------------------
window.cargarListaPermisosUsuarios = function() {
    const box = document.getElementById('adminListaUsuariosPermisos');
    const btn = document.getElementById('btnCargarPermisosUsuarios');
    if (!box) return;
    box.innerHTML = '<div style="color:var(--text-muted); font-size:0.75rem; text-align:center; padding:10px;">⏳ Cargando usuarios y permisos...</div>';
    if (btn) btn.disabled = true;

    fetchSeguro(scriptURL, {
        method: 'POST',
        body: JSON.stringify({
            action: 'get_usuarios_permisos',
            usuario: currentUser,
            password: currentPassword
        }),
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }
    })
    .then(r => r.json())
    .then(d => {
        if (btn) btn.disabled = false;
        if (d.status !== 'success' || !Array.isArray(d.usuarios)) {
            box.innerHTML = `<div style="color:#e74c3c; font-size:0.75rem; padding:8px;">${d.message || 'Error al cargar usuarios.'}</div>`;
            return;
        }

        const buscadorCont = document.getElementById('adminBuscadorPermisosCont');
        if (buscadorCont) buscadorCont.style.display = 'block';
        const txtFiltro = document.getElementById('filtroPermisosUsuarios');
        if (txtFiltro) txtFiltro.value = '';

        if (d.usuarios.length === 0) {
            box.innerHTML = '<div style="color:var(--text-muted); font-size:0.75rem; padding:8px;">No hay usuarios registrados.</div>';
            return;
        }

        let h = '';
        let availableTeams = (Array.isArray(d.equipos_disponibles) && d.equipos_disponibles.length > 0)
            ? d.equipos_disponibles
            : ((window.appData && Array.isArray(window.appData.equipos_totales_publicos)) ? window.appData.equipos_totales_publicos : ['VCV', 'CyL Palencia 2028']);

        d.usuarios.forEach((u, idx) => {
            let isMvp = (u.permiso_mvp === 'X');
            let resVal = (u.permiso_resultados || '').trim();
            let isRoot = (u.admin_web === 'X');

            // Parsear equipos que ya tiene asignados
            let assignedList = resVal.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
            let hasAll = (resVal === 'TODOS' || resVal === 'X');

            let teamPills = availableTeams.map((team, tIdx) => {
                let isChecked = hasAll || assignedList.includes(team.toLowerCase());
                return `
                <label style="display:inline-flex; align-items:center; gap:4px; background:var(--bg-card); border:1px solid var(--border-color); padding:3px 7px; border-radius:12px; font-size:0.7rem; cursor:pointer; user-select:none;">
                    <input type="checkbox" class="team_chk_${idx}" value="${team.replace(/"/g, '&quot;')}" ${isChecked ? 'checked' : ''} style="cursor:pointer; width:12px; height:12px;">
                    <span>${team}</span>
                </label>`;
            }).join('');

            let searchAttr = `${(u.usuario || '').toLowerCase()} ${(u.nombre_real || '').toLowerCase()}`;

            h += `
            <div class="user-perm-card" data-search="${searchAttr}" style="background:var(--bg-general); border:1px solid var(--border-color); border-radius:8px; padding:12px; font-size:0.78rem; display:flex; flex-direction:column; gap:8px;">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <div>
                        <strong style="color:var(--secondary-color); font-size:0.85rem;">@${u.usuario}</strong>
                        <span style="font-size:0.75rem; color:var(--text-muted); margin-left:6px;">${u.nombre_real}</span>
                    </div>
                    ${isRoot ? '<span style="font-size:0.65rem; background:#e67e22; color:#fff; padding:2px 6px; border-radius:4px; font-weight:800;">ADMIN ROOT</span>' : ''}
                </div>
                
                <div style="display:flex; gap:12px; align-items:center; flex-wrap:wrap;">
                    <label style="display:flex; align-items:center; gap:6px; font-size:0.75rem; cursor:pointer; margin:0; background:rgba(230,126,34,0.1); border:1px solid rgba(230,126,34,0.3); padding:4px 8px; border-radius:6px;">
                        <input type="checkbox" id="perm_mvp_${idx}" ${isMvp ? 'checked' : ''} style="cursor:pointer;">
                        <span>⭐ <b>Gestor MVP Superliga</b> (candidatos y ganador)</span>
                    </label>
                </div>

                <div style="display:flex; flex-direction:column; gap:6px; margin-top:4px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
                        <span style="font-size:0.72rem; font-weight:700; color:var(--text-main);">🔗 Equipos para Links de Partidos (Streaming / Acta / Stats):</span>
                        <div style="display:flex; gap:6px;">
                            <button type="button" onclick="window.toggleAllUserTeams(${idx}, true)" class="btn" style="padding:2px 6px; font-size:0.65rem; background:transparent; border:1px solid var(--border-color); border-radius:4px; cursor:pointer; color:var(--text-muted);">
                                Marcar Todos
                            </button>
                            <button type="button" onclick="window.toggleAllUserTeams(${idx}, false)" class="btn" style="padding:2px 6px; font-size:0.65rem; background:transparent; border:1px solid var(--border-color); border-radius:4px; cursor:pointer; color:var(--text-muted);">
                                Desmarcar
                            </button>
                        </div>
                    </div>

                    <div style="display:flex; flex-wrap:wrap; gap:5px; max-height:130px; overflow-y:auto; padding:6px; background:var(--bg-input); border:1px solid var(--border-color); border-radius:6px;">
                        ${teamPills}
                    </div>
                </div>

                <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:4px; flex-wrap:wrap;">
                    <button type="button" class="btn" onclick="window.adminRestablecerPasswordUsuario('${window.vcvEscAttr(u.usuario)}')" style="padding:6px 12px; font-size:0.75rem; background:rgba(231,76,60,0.12); border:1px solid #e74c3c; color:#e74c3c; font-weight:800; border-radius:6px; cursor:pointer; display:inline-flex; align-items:center; gap:5px;" title="Restablecer contraseña de este usuario">
                        🔑 Cambiar Contraseña
                    </button>
                    <button type="button" id="btn_save_perm_${idx}" class="btn" onclick="window.guardarPermisosUsuarioEspecifico('${window.vcvEscAttr(u.usuario)}', ${idx})" style="padding:6px 14px; font-size:0.75rem; background:rgba(230,126,34,0.15); border:1px solid #e67e22; color:#e67e22; font-weight:800; border-radius:6px; cursor:pointer; display:inline-flex; align-items:center; gap:5px;">
                        💾 Guardar Permisos
                    </button>
                </div>
            </div>`;
        });

        box.innerHTML = h;
    })
    .catch(err => {
        if (btn) btn.disabled = false;
        box.innerHTML = '<div style="color:#e74c3c; font-size:0.75rem; padding:8px;">Error de conexión.</div>';
    });
};

window.filtrarUsuariosPermisos = function(query) {
    const q = (query || '').toLowerCase().trim();
    const cards = document.querySelectorAll('.user-perm-card');
    cards.forEach(card => {
        const s = card.getAttribute('data-search') || '';
        if (!q || s.includes(q)) {
            card.style.display = 'flex';
        } else {
            card.style.display = 'none';
        }
    });
};

window.toggleAllUserTeams = function(idx, checkAll) {
    const cbs = document.querySelectorAll(`.team_chk_${idx}`);
    cbs.forEach(cb => { cb.checked = Boolean(checkAll); });
};

window.guardarPermisosUsuarioEspecifico = function(targetUser, idx) {
    const chkMvp = document.getElementById(`perm_mvp_${idx}`);
    const btn = document.getElementById(`btn_save_perm_${idx}`);
    if (!chkMvp) return;

    const valMvp = chkMvp.checked ? 'X' : '';

    // Recoger equipos seleccionados
    const cbs = document.querySelectorAll(`.team_chk_${idx}:checked`);
    const allCbs = document.querySelectorAll(`.team_chk_${idx}`);
    let valRes = '';
    
    if (cbs.length > 0) {
        if (allCbs.length > 0 && cbs.length === allCbs.length) {
            valRes = 'TODOS';
        } else {
            valRes = Array.from(cbs).map(cb => cb.value.trim()).join(', ');
        }
    }

    const oldBtnText = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.innerText = "⏳ Guardando..."; }

    fetchSeguro(scriptURL, {
        method: 'POST',
        body: JSON.stringify({
            action: 'save_usuario_permisos',
            usuario: currentUser,
            password: currentPassword,
            target_usuario: targetUser,
            permiso_mvp: valMvp,
            permiso_resultados: valRes
        }),
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }
    })
    .then(r => r.json())
    .then(d => {
        if (btn) { btn.disabled = false; btn.innerHTML = oldBtnText; }
        if (d.status === 'success') {
            mostrarToast(d.message || "Permisos guardados con éxito.");
        } else {
            alert("Error: " + (d.message || "No se pudieron guardar los permisos."));
        }
    })
    .catch(err => {
        if (btn) { btn.disabled = false; btn.innerHTML = oldBtnText; }
        alert("Error de conexión al guardar permisos.");
    });
};
// ------------------------------------------------------------------
// ------------------------------------------------------------------
// RESTABLECIMIENTO DE CONTRASEÑA POR EL ADMINISTRADOR
// ------------------------------------------------------------------
window.adminRestablecerPasswordUsuario = function(targetUser) {
    if (!targetUser) return;
    const nuevaClave = prompt(`Introduce la nueva contraseña temporal para @${targetUser} (mínimo 3 caracteres):`, "vcv1234");
    if (nuevaClave === null) return;
    const pwdTrim = nuevaClave.trim();
    if (!pwdTrim || pwdTrim.length < 3) {
        alert("⚠️ La contraseña debe tener al menos 3 caracteres.");
        return;
    }

    if (!confirm(`¿Estás seguro de que deseas cambiar la contraseña de @${targetUser} a "${pwdTrim}"?`)) {
        return;
    }

    fetchSeguro(scriptURL, {
        method: 'POST',
        body: JSON.stringify({
            action: 'admin_reset_password',
            usuario: currentUser,
            password: currentPassword,
            target_user: targetUser,
            new_password: pwdTrim
        }),
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }
    })
    .then(r => r.json())
    .then(d => {
        if (d.status === 'success') {
            alert(`✅ ¡Contraseña restablecida con éxito!

Usuario: @${targetUser}
Nueva Contraseña: ${pwdTrim}

Ya puedes facilitársela al usuario para que inicie sesión.`);
        } else {
            alert(`❌ Error al restablecer la contraseña:

${d.message || 'Error desconocido'}`);
        }
    })
    .catch(err => {
        alert(`❌ Error de conexión al restablecer contraseña: ${err.message}`);
    });
};

window.adminEjecutarResetPasswordRapido = function() {
    const userInp = document.getElementById('adminResetTargetUser');
    const passInp = document.getElementById('adminResetNewPass');
    if (!userInp || !passInp) return;

    let targetUser = (userInp.value || '').trim();
    if (targetUser.startsWith('@')) targetUser = targetUser.substring(1).trim();
    const newPass = (passInp.value || '').trim();

    if (!targetUser) {
        alert("⚠️ Por favor, introduce el nombre de @usuario.");
        userInp.focus();
        return;
    }
    if (!newPass || newPass.length < 3) {
        alert("⚠️ La nueva contraseña debe tener al menos 3 caracteres.");
        passInp.focus();
        return;
    }

    if (!confirm(`¿Restablecer la contraseña de @${targetUser} a "${newPass}"?`)) {
        return;
    }

    fetchSeguro(scriptURL, {
        method: 'POST',
        body: JSON.stringify({
            action: 'admin_reset_password',
            usuario: currentUser,
            password: currentPassword,
            target_user: targetUser,
            new_password: newPass
        }),
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }
    })
    .then(r => r.json())
    .then(d => {
        if (d.status === 'success') {
            alert(`✅ ¡Contraseña restablecida con éxito!

Usuario: @${targetUser}
Nueva Contraseña: ${newPass}

El usuario ya puede acceder con esta clave.`);
            userInp.value = '';
            passInp.value = 'vcv1234';
        } else {
            alert(`❌ Error: ${d.message || 'No se pudo restablecer la contraseña.'}`);
        }
    })
    .catch(err => {
        alert(`❌ Error de red: ${err.message}`);
    });
};



// ==================================================================
// CONSULTA DE PREDICCIONES POR PARTIDO PARA ADMINISTRADORES
// ==================================================================

window._adminLoadedPronosticos = [];
window._adminCurrentSelectedMatch = null;

window.adminInicializarSeccionPredicciones = function() {
    const selEq = document.getElementById('adminPredEquipoSelect');
    if (!selEq) return;

    // Equipos del club por defecto (los mismos a los que se otorgan permisos)
    const clubTeams = [
        { team: 'Universidad de Valladolid VCV', label: 'Univ. de Valladolid (SM2)' },
        { team: 'VALCYL VCV', label: 'VALCYL VCV (1ª Nac. Masc.)' },
        { team: 'Valladolid CV Vacceas', label: 'VCV Vacceas (1ª Nac. Fem.)' },
        { team: 'CD San José', label: 'CD San José (1ª Nac. Fem.)' },
        { team: 'VCV Meseta', label: 'VCV Meseta (2ª Masc.)' },
        { team: 'Pegamo Abanto', label: 'Pegamo Abanto (2ª Masc.)' },
        { team: 'VCV Maria Molina', label: 'VCV Maria Molina (2ª Fem.)' },
        { team: 'Maristas Inmaculada', label: 'Maristas Inmaculada (2ª Fem.)' }
    ];

    // Detectar si hay más equipos en appData (equipos_totales_publicos o partidos)
    const dynamicSet = new Set(clubTeams.map(c => c.team));
    if (window.appData && Array.isArray(window.appData.equipos_totales_publicos)) {
        window.appData.equipos_totales_publicos.forEach(t => {
            if (t && !dynamicSet.has(t)) {
                clubTeams.push({ team: t, label: t });
                dynamicSet.add(t);
            }
        });
    }

    const curVal = selEq.value;
    if (selEq.options.length !== clubTeams.length) {
        selEq.innerHTML = '';
        clubTeams.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.team;
            opt.textContent = c.label;
            selEq.appendChild(opt);
        });

        if (curVal && dynamicSet.has(curVal)) {
            selEq.value = curVal;
        } else {
            selEq.selectedIndex = 0;
        }
    }

    window.adminOnPredEquipoChange(selEq.value, true);
};

function adminNormString(s) {
    return (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

window.adminOnPredEquipoChange = function(eq, autoLoad = true) {
    const selJor = document.getElementById('adminPredJornadaSelect');
    if (!selJor) return;

    if (!eq) {
        const selEq = document.getElementById('adminPredEquipoSelect');
        if (selEq && selEq.value) eq = selEq.value;
        else eq = 'Universidad de Valladolid VCV';
    }

    const normEq = adminNormString(eq);
    const pool = (window.appData && Array.isArray(window.appData.todos_partidos) && window.appData.todos_partidos.length > 0)
        ? window.appData.todos_partidos
        : ((window.appData && Array.isArray(window.appData.equipos)) ? window.appData.equipos : []);

    const matchesEq = pool.filter(p => {
        const loc = adminNormString(p.equipo_local);
        const riv = adminNormString(p.rival);
        const cat = adminNormString(p.categoria);
        return loc === normEq || riv === normEq || cat === normEq || loc.includes(normEq) || normEq.includes(loc);
    });

    const jornadasSet = new Set();
    matchesEq.forEach(p => {
        const isAwayDerby = adminNormString(p.rival) === normEq && adminNormString(p.equipo_local) !== normEq && p.ronda_global;
        const j = isAwayDerby ? String(p.ronda_global).trim() : String(p.jornada_eq || p.ronda_global || '').trim();
        if (j) jornadasSet.add(j);
    });

    let sortedJornadas = Array.from(jornadasSet).sort((a, b) => {
        const nA = parseInt(a), nB = parseInt(b);
        if (!isNaN(nA) && !isNaN(nB)) return nA - nB;
        return a.localeCompare(b);
    });

    // Si por cualquier motivo no hay jornadas en memoria (ej. appData aún cargando o equipo con partidos solo en BD),
    // generar jornadas estándar de la liga (1..22 para SM2/1ª Nac, 1..14 para 2ª Div) para que el admin NUNCA vea "Sin jornadas"
    if (sortedJornadas.length === 0) {
        const isSegunda = normEq.includes('2a') || normEq.includes('segunda') || normEq.includes('meseta') || normEq.includes('abanto') || normEq.includes('molina') || normEq.includes('marista');
        const totalJor = isSegunda ? 14 : 22;
        for (let i = 1; i <= totalJor; i++) {
            sortedJornadas.push(String(i));
        }
    }

    const curSelectedJor = selJor.value;
    selJor.innerHTML = '';
    sortedJornadas.forEach(j => {
        const opt = document.createElement('option');
        opt.value = j;
        opt.textContent = `Jornada ${j}`;
        selJor.appendChild(opt);
    });

    if (curSelectedJor && sortedJornadas.includes(curSelectedJor)) {
        selJor.value = curSelectedJor;
    } else {
        // Seleccionar por defecto la jornada más próxima o actual
        let selectedJor = sortedJornadas[0] || '1';
        const now = Date.now();
        const upcoming = matchesEq.find(p => p.timestamp && p.timestamp >= now);
        if (upcoming && sortedJornadas.includes(String(upcoming.jornada_eq || upcoming.ronda_global))) {
            selectedJor = String(upcoming.jornada_eq || upcoming.ronda_global);
        } else {
            const played = matchesEq.filter(p => p.timestamp && p.timestamp < now);
            if (played.length > 0) {
                played.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
                selectedJor = String(played[0].jornada_eq || played[0].ronda_global || sortedJornadas[0]);
            }
        }
        selJor.value = selectedJor;
    }

    if (autoLoad) {
        window.adminCargarPrediccionesPartido();
    }
};

window.adminOnPredJornadaChange = function(jor) {
    window.adminCargarPrediccionesPartido();
};

window.adminCargarPrediccionesPartido = async function() {
    const selEq = document.getElementById('adminPredEquipoSelect');
    const selJor = document.getElementById('adminPredJornadaSelect');
    const infoCont = document.getElementById('adminPredInfoPartido');
    const listCont = document.getElementById('adminPredListaCont');
    const controlesCont = document.getElementById('adminPredControles');
    if (!selEq || !selJor || !infoCont || !listCont) return;

    const eq = selEq.value;
    const jor = selJor.value;
    if (!eq || !jor) {
        infoCont.innerHTML = '<div style="color:var(--text-muted); text-align:center;">Selecciona equipo y jornada.</div>';
        listCont.innerHTML = '';
        if (controlesCont) controlesCont.style.display = 'none';
        return;
    }

    const normEq = adminNormString(eq);
    const pool = (window.appData && Array.isArray(window.appData.todos_partidos) && window.appData.todos_partidos.length > 0)
        ? window.appData.todos_partidos
        : ((window.appData && Array.isArray(window.appData.equipos)) ? window.appData.equipos : []);

    let partido = pool.find(p => {
        const loc = adminNormString(p.equipo_local);
        const riv = adminNormString(p.rival);
        const cat = adminNormString(p.categoria);
        const isAwayDerby = riv === normEq && loc !== normEq && p.ronda_global;
        const j = isAwayDerby ? String(p.ronda_global).trim() : String(p.jornada_eq || p.ronda_global || '').trim();
        return (loc === normEq || riv === normEq || cat === normEq || loc.includes(normEq) || normEq.includes(loc)) && j === jor;
    });
    window._adminPredSelectedMatchId = partido ? (partido.id_partido || partido.ID_Partido || '') : '';

    function renderMatchHeader(m) {
        const locClub = (m.equipo_local || m.Equipo_Local || 'Local').trim();
        const rivClub = (m.rival || m.Rival || 'Rival').trim();
        const ubi = (m.ubicacion || m.Ubicacion || 'LOCAL').toUpperCase();
        const isLocal = (ubi === 'LOCAL' || ubi === 'CASA');
        const teamCasa = isLocal ? locClub : rivClub;
        const teamFuera = isLocal ? rivClub : locClub;

        const fecha = m.fecha || m.Fecha || (m.timestamp ? new Date(m.timestamp).toLocaleString('es-ES', { timeZone: 'Europe/Madrid' }) : 'Por definir');
        const pab = m.pabellon || m.Pabellon || 'Por definir';
        const setsOficial = m.oficial_sets ? String(m.oficial_sets).trim() : (m.Sets_Oficiales || '');
        const estado = m.estado || m.Estado || 'ABIERTO';
        const idP = m.id_partido || m.ID_Partido || '';

        infoCont.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:6px; margin-bottom:6px;">
                <div style="font-weight:800; color:var(--text-main); font-size:0.92rem;">
                    <span style="${isLocal ? 'color:var(--secondary-color); font-weight:800;' : ''}">${teamCasa}</span>
                    <span style="color:var(--text-muted); font-weight:normal; font-size:0.8rem; margin:0 4px;">(Local) vs</span>
                    <span style="${!isLocal ? 'color:var(--secondary-color); font-weight:800;' : ''}">${teamFuera}</span>
                    <span style="color:var(--text-muted); font-weight:normal; font-size:0.8rem; margin-left:4px;">(Visitante)</span>
                </div>
                <div style="display:flex; gap:4px; align-items:center;">
                    <span style="font-size:0.68rem; font-weight:800; padding:2px 6px; border-radius:4px; background:${isLocal ? 'rgba(46,204,113,0.15); color:#2ecc71;' : 'rgba(52,152,219,0.15); color:#3498db;'}">
                        ${isLocal ? `🏠 ${locClub} juega en Casa` : `✈️ ${locClub} juega Fuera`}
                    </span>
                    <span style="font-size:0.68rem; font-weight:800; padding:2px 6px; border-radius:4px; background:${setsOficial ? 'rgba(52,152,219,0.15); color:#3498db;' : (estado === 'CERRADO' ? 'rgba(231,76,60,0.15); color:#e74c3c;' : 'rgba(46,204,113,0.15); color:#2ecc71;')}">
                        ${setsOficial ? `FINAL: ${setsOficial}` : estado}
                    </span>
                </div>
            </div>
            <div style="display:flex; flex-wrap:wrap; gap:12px; font-size:0.72rem; color:var(--text-muted);">
                <span>📅 ${fecha}</span>
                <span>📍 ${pab}</span>
                <span style="font-family:monospace; opacity:0.7;">ID: ${idP}</span>
            </div>
        `;
    }

    if (partido) {
        window._adminCurrentSelectedMatch = partido;
        renderMatchHeader(partido);
    } else {
        infoCont.innerHTML = `<div style="text-align:center; padding:10px; color:var(--text-muted); font-size:0.8rem;">
            <span style="display:inline-block; animation:spin 1s linear infinite;">⏳</span> Localizando partido en el servidor...
        </div>`;
    }

    listCont.innerHTML = `
        <div style="text-align:center; padding:20px; color:var(--text-muted); font-size:0.8rem;">
            <span style="display:inline-block; animation:spin 1s linear infinite;">⏳</span> Cargando pronósticos registrados...
        </div>
    `;

    try {
        const rawRes = await fetchSeguro(scriptURL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'get_pronosticos_partido_data',
                id_partido: partido ? (partido.id_partido || partido.ID_Partido) : '',
                equipo: eq,
                categoria: partido ? (partido.categoria || partido.Categoria || '') : '',
                jornada: jor,
                usuario: (typeof currentUser !== 'undefined') ? currentUser : '',
                password: (typeof currentPassword !== 'undefined') ? currentPassword : ''
            }),
            headers: { 'Content-Type': 'application/json' }
        });

        const resp = (rawRes && typeof rawRes.json === 'function') ? await rawRes.json() : rawRes;
        if (!resp || resp.status !== 'success') {
            infoCont.innerHTML = `<div style="color:var(--text-muted); text-align:center;">No se encontró partido para ${eq} - Jornada ${jor}.</div>`;
            listCont.innerHTML = `<div style="color:#e74c3c; font-size:0.78rem; text-align:center; padding:12px;">${resp && resp.message ? resp.message : 'No se pudo encontrar el partido o los pronósticos.'}</div>`;
            if (controlesCont) controlesCont.style.display = 'none';
            return;
        }

        if (resp.partido) {
            partido = resp.partido;
            if (!partido.equipo_local && partido.Equipo_Local) partido.equipo_local = partido.Equipo_Local;
            if (!partido.rival && partido.Rival) partido.rival = partido.Rival;
            if (!partido.ubicacion && partido.Ubicacion) partido.ubicacion = partido.Ubicacion;
            if (!partido.fecha && partido.Fecha) partido.fecha = partido.Fecha;
            if (!partido.pabellon && partido.Pabellon) partido.pabellon = partido.Pabellon;
            if (!partido.estado && partido.Estado) partido.estado = partido.Estado;
            if (!partido.id_partido && partido.ID_Partido) partido.id_partido = partido.ID_Partido;
            window._adminCurrentSelectedMatch = partido;
            renderMatchHeader(partido);
        }

        window._adminLoadedPronosticos = resp.pronosticos || [];
        if (controlesCont) controlesCont.style.display = window._adminLoadedPronosticos.length > 0 ? 'block' : 'none';

        const buscador = document.getElementById('adminPredBuscador');
        if (buscador) buscador.value = '';

        window.adminRenderizarListaPredicciones(window._adminLoadedPronosticos);
    } catch(err) {
        listCont.innerHTML = `<div style="color:#e74c3c; font-size:0.78rem; text-align:center; padding:12px;">Error de conexión: ${err.message}</div>`;
    }
};

window.adminFiltrarPredicciones = function(query) {
    const q = (query || '').toLowerCase().trim();
    if (!window._adminLoadedPronosticos) return;
    if (!q) {
        window.adminRenderizarListaPredicciones(window._adminLoadedPronosticos);
        return;
    }
    const filtrados = window._adminLoadedPronosticos.filter(p => {
        const u = (p.usuario || '').toLowerCase();
        const n = (p.nombre_real || '').toLowerCase();
        return u.includes(q) || n.includes(q);
    });
    window.adminRenderizarListaPredicciones(filtrados, q);
};

window.adminRenderizarListaPredicciones = function(list, filtro = '') {
    const listCont = document.getElementById('adminPredListaCont');
    const resumenCont = document.getElementById('adminPredResumen');
    if (!listCont) return;

    const totalGlobal = (window._adminLoadedPronosticos || []).length;
    const partido = window._adminCurrentSelectedMatch || {};

    const locClub = (partido.equipo_local || 'Local').trim();
    const rivClub = (partido.rival || 'Rival').trim();
    const ubi = (partido.ubicacion || 'LOCAL').toUpperCase();
    const isLocal = (ubi === 'LOCAL');
    const teamCasa = isLocal ? locClub : rivClub;
    const teamFuera = isLocal ? rivClub : locClub;

    if (!list || list.length === 0) {
        listCont.innerHTML = filtro
            ? `<div style="color:var(--text-muted); font-size:0.78rem; text-align:center; padding:16px;">No se encontraron usuarios que coincidan con "${filtro}".</div>`
            : `<div style="color:var(--text-muted); font-size:0.78rem; text-align:center; padding:20px; background:rgba(255,255,255,0.02); border-radius:8px;">
                Ningún usuario ha registrado pronóstico para este partido todavía.
               </div>`;
        if (resumenCont) resumenCont.innerHTML = `<span>Total registrados: <b>0</b></span>`;
        return;
    }

    // Helper para determinar el equipo ganador pronosticado
    function getWinnerTeam(p) {
        if (p.sets && p.sets.includes('-')) {
            const [s1, s2] = p.sets.split('-').map(x => parseInt(x));
            if (!isNaN(s1) && !isNaN(s2)) {
                if (s1 > s2) return teamCasa;
                if (s2 > s1) return teamFuera;
            }
        }
        const s = (p.signo || '').toLowerCase();
        if (s.includes('favor')) return teamCasa;
        if (s.includes('contra')) return teamFuera;
        return teamCasa;
    }

    let votosCasa = 0;
    let votosFuera = 0;
    (window._adminLoadedPronosticos || []).forEach(p => {
        const w = getWinnerTeam(p);
        if (w === teamCasa) votosCasa++;
        else if (w === teamFuera) votosFuera++;
    });

    const pctCasa = totalGlobal > 0 ? Math.round((votosCasa / totalGlobal) * 100) : 0;
    const pctFuera = totalGlobal > 0 ? Math.round((votosFuera / totalGlobal) * 100) : 0;

    const colorCasa = (teamCasa === locClub) ? '#2ecc71' : '#e67e22';
    const colorFuera = (teamFuera === locClub) ? '#2ecc71' : '#e67e22';

    if (resumenCont) {
        resumenCont.innerHTML = `
            <span>Mostrando <b>${list.length}</b> de <b>${totalGlobal}</b> pronósticos</span>
            <div style="display:flex; gap:10px; flex-wrap:wrap;">
                <span style="color:${colorCasa}; font-weight:700;">Gana ${teamCasa}: ${votosCasa} (${pctCasa}%)</span>
                <span style="color:${colorFuera}; font-weight:700;">Gana ${teamFuera}: ${votosFuera} (${pctFuera}%)</span>
            </div>
        `;
    }

    const oficialSets = partido.oficial_sets ? String(partido.oficial_sets).trim() : null;

    let html = '';
    list.forEach(p => {
        const u = p.usuario || '';
        const n = p.nombre_real || '';
        const hasDiffName = n && n.toLowerCase() !== u.toLowerCase();
        const sets = p.sets || '-';
        const winnerTeam = getWinnerTeam(p);
        const isClubWinner = (winnerTeam === locClub);
        const colorWinner = isClubWinner ? '#2ecc71' : '#e67e22';
        const ptsDif = (p.puntos_dif !== undefined && p.puntos_dif !== null && p.puntos_dif !== '') ? `+${p.puntos_dif} pts dif.` : '';
        const ts = p.timestamp || 'Hora no registrada';

        let aciertoBadge = '';
        if (oficialSets && sets && sets.includes('-') && oficialSets.includes('-')) {
            const [predS1, predS2] = sets.split('-').map(x => parseInt(x));
            const [ofS1, ofS2] = oficialSets.split('-').map(x => parseInt(x));
            const exacto = (predS1 === ofS1 && predS2 === ofS2);
            const mismoGanador = ((predS1 > predS2 && ofS1 > ofS2) || (predS1 < predS2 && ofS1 < ofS2));
            if (exacto) {
                aciertoBadge = `<span style="font-size:0.68rem; font-weight:800; padding:2px 6px; border-radius:4px; background:rgba(46,204,113,0.2); color:#2ecc71; border:1px solid #2ecc71;">🎯 Pleno (+5 pts)</span>`;
            } else if (mismoGanador) {
                aciertoBadge = `<span style="font-size:0.68rem; font-weight:800; padding:2px 6px; border-radius:4px; background:rgba(52,152,219,0.2); color:#3498db; border:1px solid #3498db;">✔ Acertó Ganador (+3 pts)</span>`;
            } else {
                aciertoBadge = `<span style="font-size:0.68rem; font-weight:600; padding:2px 6px; border-radius:4px; background:rgba(231,76,60,0.12); color:#e74c3c;">Falló resultado</span>`;
            }
        }

        html += `
            <div style="background:var(--bg-general); border:1px solid var(--border-color); border-radius:8px; padding:10px 12px; display:flex; flex-direction:column; gap:6px; box-shadow:0 1px 4px rgba(0,0,0,0.05);">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
                    <div style="display:flex; align-items:center; gap:8px;">
                        <div style="width:28px; height:28px; border-radius:50%; background:linear-gradient(135deg, var(--vcv-morado), #e67e22); color:#fff; display:flex; align-items:center; justify-content:center; font-weight:800; font-size:0.75rem;">
                            ${(u.charAt(0) || 'U').toUpperCase()}
                        </div>
                        <div>
                            <span style="font-weight:800; color:var(--text-main); font-size:0.84rem;">@${u}</span>
                            ${hasDiffName ? `<span style="font-size:0.72rem; color:var(--text-muted); margin-left:4px;">(${n})</span>` : ''}
                        </div>
                    </div>
                    <div style="display:flex; align-items:center; gap:6px;">
                        ${aciertoBadge}
                        <span style="font-size:0.82rem; font-weight:900; padding:3px 8px; border-radius:6px; background:rgba(230,126,34,0.15); color:#e67e22; border:1px solid rgba(230,126,34,0.3);">
                            ${sets}
                        </span>
                    </div>
                </div>

                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; font-size:0.72rem; padding-top:4px; border-top:1px dashed rgba(255,255,255,0.06);">
                    <div style="display:flex; align-items:center; gap:6px;">
                        <span style="font-weight:800; color:${colorWinner}; font-size:0.76rem;">
                            🏆 Gana ${winnerTeam}
                        </span>
                        ${ptsDif ? `<span style="color:var(--text-muted); font-size:0.72rem;">(${ptsDif})</span>` : ''}
                    </div>
                    <div style="display:flex; align-items:center; gap:4px; color:var(--text-muted);">
                        <i class="fas fa-clock" style="font-size:0.7rem; color:var(--secondary-color);"></i>
                        <span style="font-family:monospace; font-size:0.72rem; color:var(--text-main); font-weight:600;">${ts}</span>
                    </div>
                </div>
            </div>
        `;
    });

    listCont.innerHTML = html;
};

// Auto-inicializar la sección de predicciones al cargar el DOM si existe el panel
if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', function() {
        if (typeof window.adminInicializarSeccionPredicciones === 'function') {
            try { window.adminInicializarSeccionPredicciones(); } catch(e) {}
        }
    });
}

// ==============================================================================
// 📝 GESTIÓN DE SOLICITUDES DE REGISTRO (ADMIN)
// ==============================================================================

window.abrirSolicitudesAdmin = function() {
    // 1. Cambiar a la pestaña de administración/perfil
    if (typeof window.switchTabV2 === 'function') {
        const navBtn = document.querySelector('.nav-item-v2[onclick*="enlacesRfevbSection"]');
        window.switchTabV2('enlacesRfevbSection', navBtn);
    } else if (typeof window.switchTab === 'function') {
        window.switchTab('enlacesRfevbSection');
    }

    // 2. Abrir el details principal de Admin
    const mainDet = document.getElementById('adminMainDetails');
    if (mainDet) mainDet.open = true;

    // 2.5 Cambiar a la categoría 'usuarios'
    if (typeof window.cambiarAdminCategoria === 'function') {
        window.cambiarAdminCategoria('usuarios');
    }

    // 3. Abrir la sección de solicitudes de registro
    const sec = document.getElementById('secAdminSolicitudesRegistro');
    if (sec) {
        sec.open = true;
        setTimeout(() => {
            sec.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 150);
    }

    // 4. Cargar la lista actualizada de solicitudes
    if (typeof window.cargarSolicitudesRegistroAdmin === 'function') {
        window.cargarSolicitudesRegistroAdmin();
    }
};

window.abrirSolicitudesResetAdmin = function() {
    if (typeof window.switchTabV2 === 'function') {
        const navBtn = document.querySelector('.nav-item-v2[onclick*="enlacesRfevbSection"]');
        window.switchTabV2('enlacesRfevbSection', navBtn);
    } else if (typeof window.switchTab === 'function') {
        window.switchTab('enlacesRfevbSection');
    }

    const mainDet = document.getElementById('adminMainDetails');
    if (mainDet) mainDet.open = true;

    if (typeof window.cambiarAdminCategoria === 'function') {
        window.cambiarAdminCategoria('usuarios');
    }

    const sec = document.getElementById('secAdminResetPassword');
    if (sec) {
        sec.open = true;
        setTimeout(() => {
            sec.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 150);
    }

    if (typeof window.cargarSolicitudesResetPasswordAdmin === 'function') {
        window.cargarSolicitudesResetPasswordAdmin();
    }
};

window.cargarSolicitudesRegistroAdmin = async function(silent = false) {
    const box = document.getElementById('adminSolicitudesRegistroBox');
    const badge = document.getElementById('badgeAdminSolicitudes');
    if (!box && !silent) return;

    if (!silent && box) {
        box.innerHTML = '<div style="text-align:center; color:var(--text-muted); padding:16px;">⏳ Cargando solicitudes de registro...</div>';
    }

    try {
        const res = await fetchSeguro(scriptURL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'get_solicitudes_registro',
                usuario: currentUser,
                password: currentPassword
            }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        });
        const data = await res.json();

        if (data && data.status === 'success') {
            const solicitudes = data.solicitudes || [];
            const ligasDisponibles = data.ligas_disponibles || [];
            const pendientes = data.pendientes !== undefined ? data.pendientes : solicitudes.filter(s => s.Estado === 'PENDIENTE').length;

            if (badge) {
                badge.innerText = pendientes;
                if (pendientes > 0) {
                    badge.style.background = '#e67e22';
                    badge.style.color = '#fff';
                    badge.style.display = 'inline-block';
                } else {
                    badge.style.background = 'rgba(255,255,255,0.1)';
                    badge.style.color = 'var(--text-muted)';
                }
            }

            const catBadge = document.getElementById('badgeAdminCatUsuarios');
            if (catBadge) {
                if (pendientes > 0) {
                    catBadge.innerText = pendientes;
                    catBadge.style.display = 'inline-block';
                } else {
                    catBadge.style.display = 'none';
                }
            }

            if (silent) return;

            window._adminSolicitudesTab = window._adminSolicitudesTab || 'pendientes';
            const tabActual = window._adminSolicitudesTab;
            const resueltasCount = solicitudes.length - pendientes;

            const tabsHeaderHtml = `
                <div style="display:flex; gap:8px; margin-bottom:12px; border-bottom:1px solid rgba(255,255,255,0.08); padding-bottom:10px;">
                    <button type="button" onclick="window.cambiarTabSolicitudes('pendientes')" style="padding:6px 14px; font-size:0.78rem; font-weight:800; border-radius:20px; border:1px solid ${tabActual === 'pendientes' ? '#f39c12' : 'transparent'}; background:${tabActual === 'pendientes' ? 'rgba(243,156,18,0.2)' : 'rgba(255,255,255,0.06)'}; color:${tabActual === 'pendientes' ? '#f39c12' : 'var(--text-muted)'}; cursor:pointer; transition:all 0.2s;">
                        ⏳ Pendientes (${pendientes})
                    </button>
                    <button type="button" onclick="window.cambiarTabSolicitudes('historial')" style="padding:6px 14px; font-size:0.78rem; font-weight:800; border-radius:20px; border:1px solid ${tabActual === 'historial' ? '#3498db' : 'transparent'}; background:${tabActual === 'historial' ? 'rgba(52,152,219,0.2)' : 'rgba(255,255,255,0.06)'}; color:${tabActual === 'historial' ? '#3498db' : 'var(--text-muted)'}; cursor:pointer; transition:all 0.2s;">
                        📜 Historial / Resueltas (${resueltasCount})
                    </button>
                </div>
            `;

            const listToShow = solicitudes.filter(s => {
                if (tabActual === 'pendientes') return s.Estado === 'PENDIENTE';
                return s.Estado !== 'PENDIENTE';
            });

            if (listToShow.length === 0) {
                if (tabActual === 'pendientes') {
                    box.innerHTML = `
                        ${tabsHeaderHtml}
                        <div style="text-align:center; padding:24px 12px; background:rgba(0,0,0,0.15); border-radius:10px; border:1px dashed var(--border-color);">
                            <span style="font-size:2rem; display:block; margin-bottom:6px;">✅</span>
                            <b style="color:var(--text-main); font-size:0.92rem;">No hay solicitudes pendientes de revisión</b>
                            <p style="margin:4px 0 0 0; font-size:0.75rem; color:var(--text-muted);">
                                Todas las solicitudes han sido resueltas. Cuando un nuevo usuario solicite cuenta, aparecerá aquí.
                            </p>
                        </div>
                    `;
                } else {
                    box.innerHTML = `
                        ${tabsHeaderHtml}
                        <div style="text-align:center; padding:24px 12px; background:rgba(0,0,0,0.15); border-radius:10px; border:1px dashed var(--border-color);">
                            <span style="font-size:1.8rem; display:block; margin-bottom:6px;">📜</span>
                            <b style="color:var(--text-main); font-size:0.9rem;">Historial de solicitudes vacío</b>
                            <p style="margin:4px 0 0 0; font-size:0.75rem; color:var(--text-muted);">
                                Aún no hay solicitudes resueltas previamente en el sistema.
                            </p>
                        </div>
                    `;
                }
                return;
            }

            let html = tabsHeaderHtml;
            listToShow.forEach(sol => {
                const isPendiente = sol.Estado === 'PENDIENTE';
                const isAprobada = sol.Estado === 'APROBADA';
                const isRechazada = sol.Estado === 'RECHAZADA';

                let estadoBadge = '';
                let borderColor = 'var(--border-color)';
                let bgCard = 'rgba(0,0,0,0.2)';

                if (isPendiente) {
                    estadoBadge = '<span style="font-size:0.7rem; font-weight:800; padding:2px 8px; border-radius:6px; background:rgba(243, 156, 18, 0.2); color:#f39c12; border:1px solid rgba(243, 156, 18, 0.4);">⏳ Pendiente de Aprobación</span>';
                    borderColor = 'rgba(243, 156, 18, 0.45)';
                    bgCard = 'rgba(243, 156, 18, 0.05)';
                } else if (isAprobada) {
                    estadoBadge = '<span style="font-size:0.7rem; font-weight:800; padding:2px 8px; border-radius:6px; background:rgba(46, 204, 113, 0.2); color:#2ecc71; border:1px solid rgba(46, 204, 113, 0.4);">✅ Aprobada / Verificada</span>';
                    borderColor = 'rgba(46, 204, 113, 0.3)';
                } else if (isRechazada) {
                    estadoBadge = '<span style="font-size:0.7rem; font-weight:800; padding:2px 8px; border-radius:6px; background:rgba(231, 76, 60, 0.2); color:#e74c3c; border:1px solid rgba(231, 76, 60, 0.4);">❌ Rechazada</span>';
                    borderColor = 'rgba(231, 76, 60, 0.3)';
                }

                let ligasPedidasArr = [];
                try {
                    ligasPedidasArr = sol.Ligas_Solicitadas ? JSON.parse(sol.Ligas_Solicitadas) : [];
                } catch(e) {
                    ligasPedidasArr = [];
                }

                let fechaSol = '';
                if (sol.Fecha_Solicitud) {
                    try {
                        fechaSol = new Date(sol.Fecha_Solicitud).toLocaleString('es-ES', { timeZone: 'Europe/Madrid', dateStyle: 'short', timeStyle: 'short' });
                    } catch(e) { fechaSol = String(sol.Fecha_Solicitud); }
                }

                let camposEdicionHtml = '';
                let ligasCheckboxesHtml = '';
                if (isPendiente) {
                    camposEdicionHtml = `
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:8px;">
                            <div>
                                <label style="font-size:0.72rem; color:var(--text-muted); font-weight:700; display:block; margin-bottom:3px;">Nombre de Usuario (@usuario):</label>
                                <input type="text" id="sol_usuario_${sol.id}" value="${sol.Usuario || ''}" placeholder="usuario" style="width:100%; padding:8px 10px; border-radius:6px; background:var(--bg-input); border:1px solid var(--border-color); color:var(--text-main); font-size:0.8rem; box-sizing:border-box; font-weight:700;">
                            </div>
                            <div>
                                <label style="font-size:0.72rem; color:var(--text-muted); font-weight:700; display:block; margin-bottom:3px;">Nombre Completo / Apodo:</label>
                                <input type="text" id="sol_nombre_${sol.id}" value="${sol.Nombre_Real || ''}" style="width:100%; padding:8px 10px; border-radius:6px; background:var(--bg-input); border:1px solid var(--border-color); color:var(--text-main); font-size:0.8rem; box-sizing:border-box;">
                            </div>
                        </div>
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:8px;">
                            <div>
                                <label style="font-size:0.72rem; color:var(--text-muted); font-weight:700; display:block; margin-bottom:3px;">Equipo / Vinculación con el club:</label>
                                <input type="text" id="sol_equipo_${sol.id}" value="${sol.Equipo_Club || ''}" placeholder="Ej. Superliga 2, Juvenil, Aficionado..." style="width:100%; padding:8px 10px; border-radius:6px; background:var(--bg-input); border:1px solid var(--border-color); color:var(--text-main); font-size:0.8rem; box-sizing:border-box;">
                            </div>
                            <div>
                                <label style="font-size:0.72rem; color:var(--text-muted); font-weight:700; display:block; margin-bottom:3px;">Aviso al usuario en pantalla (opcional):</label>
                                <input type="text" id="sol_aviso_${sol.id}" placeholder="Ej. Nombre modificado por no cumplir normas..." style="width:100%; padding:8px 10px; border-radius:6px; background:var(--bg-input); border:1px solid var(--border-color); color:var(--text-main); font-size:0.8rem; box-sizing:border-box;">
                            </div>
                        </div>
                    `;

                    ligasCheckboxesHtml = `
                        <div style="margin-top:10px; padding:10px; background:rgba(0,0,0,0.25); border-radius:8px; border:1px solid var(--border-color);">
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; flex-wrap:wrap; gap:4px;">
                                <div style="font-size:0.72rem; color:var(--text-muted); font-weight:700; text-transform:uppercase;">
                                    Asignar a Ligas al aprobar (actualiza partidos y predicciones):
                                </div>
                                <span style="font-size:0.68rem; color:#f39c12; font-weight:600;">(Global por defecto)</span>
                            </div>
                            <div id="sol_ligas_${sol.id}" style="display:flex; gap:6px; flex-wrap:wrap;">
                                ${ligasDisponibles.map(liga => {
                                    const isGlobal = liga === 'Global';
                                    const checked = (isGlobal || ligasPedidasArr.includes(liga)) ? 'checked' : '';
                                    return `
                                        <label style="margin:0; cursor:pointer; font-size:0.76rem; background:var(--bg-input); padding:5px 10px; border-radius:6px; border:1px solid var(--border-color); display:inline-flex; align-items:center; gap:5px; user-select:none;">
                                            <input type="checkbox" value="${liga}" ${checked} style="accent-color:var(--secondary-color); cursor:pointer;">
                                            <span>${liga}</span>
                                        </label>
                                    `;
                                }).join('')}
                            </div>
                        </div>
                    `;
                }

                html += `
                    <div style="background:${bgCard}; border:1px solid ${borderColor}; border-radius:12px; padding:14px; display:flex; flex-direction:column; gap:8px;">
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; flex-wrap:wrap;">
                            <div>
                                <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                                    <strong style="color:var(--text-main); font-size:0.95rem;">@${sol.Usuario}</strong>
                                    ${sol.Usuario_Original ? `<span style="font-size:0.72rem; color:var(--text-muted);">(Original: @${sol.Usuario_Original})</span>` : ''}
                                    ${estadoBadge}
                                </div>
                                <div style="font-size:0.78rem; color:var(--text-muted); margin-top:2px;">
                                    👤 <b>${sol.Nombre_Real}</b> &nbsp;|&nbsp; ✉️ <a href="mailto:${sol.Email}" style="color:var(--secondary-color); text-decoration:none;">${sol.Email}</a>
                                </div>
                                ${sol.Motivo_Rechazo ? `<div style="font-size:0.74rem; color:#e74c3c; margin-top:2px;">❌ <b>Motivo:</b> ${sol.Motivo_Rechazo}</div>` : ''}
                            </div>
                            <div style="font-size:0.7rem; color:var(--text-muted); text-align:right;">
                                📅 ${fechaSol}
                            </div>
                        </div>

                        ${isPendiente ? camposEdicionHtml : `
                            <div style="font-size:0.76rem; color:var(--text-muted); display:flex; gap:12px; flex-wrap:wrap; margin-top:4px;">
                                <span>🏐 <b>Equipo:</b> ${sol.Equipo_Club || 'No especificado'}</span>
                                ${ligasPedidasArr.length > 0 ? `<span>🏆 <b>Ligas:</b> ${ligasPedidasArr.join(', ')}</span>` : ''}
                            </div>
                        `}

                        ${isPendiente ? ligasCheckboxesHtml : ''}

                        ${isPendiente ? `
                            <div style="display:flex; gap:8px; margin-top:6px; flex-wrap:wrap;">
                                <button type="button" class="btn" onclick="window.adminResolverSolicitud(${sol.id}, 'APROBAR')" style="flex:1; min-width:160px; padding:9px 14px; font-size:0.8rem; font-weight:800; border-radius:8px; background:#27ae60; color:#fff; border:none; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:6px; box-shadow:0 2px 8px rgba(39,174,96,0.3);">
                                    <span>✅</span> <span>Aprobar y Asignar Ligas</span>
                                </button>
                                <button type="button" class="btn" onclick="window.adminResolverSolicitud(${sol.id}, 'RECHAZAR')" style="padding:9px 14px; font-size:0.8rem; font-weight:800; border-radius:8px; background:rgba(231,76,60,0.15); color:#e74c3c; border:1px solid #e74c3c; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:6px;">
                                    <span>❌</span> <span>Rechazar</span>
                                </button>
                            </div>
                        ` : `
                            <div style="font-size:0.7rem; color:var(--text-muted); border-top:1px dashed rgba(255,255,255,0.08); padding-top:6px; margin-top:2px;">
                                ${sol.Revisado_Por ? `Revisado por <b>@${sol.Revisado_Por}</b>` : ''}
                                ${sol.Fecha_Resolucion ? `el ${new Date(sol.Fecha_Resolucion).toLocaleString('es-ES', { timeZone: 'Europe/Madrid', dateStyle: 'short', timeStyle: 'short' })}` : ''}
                            </div>
                        `}
                    </div>
                `;
            });

            box.innerHTML = html;
        } else {
            if (!silent && box) {
                box.innerHTML = `<div style="text-align:center; color:#e74c3c; padding:12px;">❌ Error al cargar solicitudes: ${(data && data.message) || 'Error desconocido'}</div>`;
            }
        }
    } catch(err) {
        if (!silent && box) {
            box.innerHTML = '<div style="text-align:center; color:#e74c3c; padding:12px;">❌ Error de conexión al cargar solicitudes.</div>';
        }
    }
};

window.adminResolverSolicitud = async function(id, decision) {
    if (!id || !decision) return;

    let ligasSel = [];
    let nombreReal = '';
    let equipoClub = '';
    let nuevoUsuario = '';
    let avisoModeracion = '';
    let motivoRechazo = '';

    if (decision === 'APROBAR') {
        const cont = document.getElementById(`sol_ligas_${id}`);
        if (cont) {
            const cbs = cont.querySelectorAll('input[type="checkbox"]:checked');
            ligasSel = Array.from(cbs).map(cb => cb.value);
        }
        if (!ligasSel.includes('Global')) {
            ligasSel.unshift('Global');
        }

        const inputUsr = document.getElementById(`sol_usuario_${id}`);
        if (inputUsr) nuevoUsuario = inputUsr.value.trim().replace(/^@/, '');

        const inputNom = document.getElementById(`sol_nombre_${id}`);
        if (inputNom) nombreReal = inputNom.value.trim();

        const inputEq = document.getElementById(`sol_equipo_${id}`);
        if (inputEq) equipoClub = inputEq.value.trim();

        const inputAv = document.getElementById(`sol_aviso_${id}`);
        if (inputAv) avisoModeracion = inputAv.value.trim();

        const usrText = nuevoUsuario ? `@${nuevoUsuario}` : 'este usuario';
        const confirmMsg = `¿Confirmas la verificación y aprobación de ${usrText} con acceso a ${ligasSel.length} liga(s) (${ligasSel.join(', ')})?`;
        if (!confirm(confirmMsg)) return;
    } else {
        const mot = prompt('¿Estás seguro de que deseas rechazar esta solicitud de registro?\n\nIndica el motivo del rechazo (opcional, se le mostrará al usuario si intenta acceder):', 'No cumple los requisitos de registro del club');
        if (mot === null) return;
        motivoRechazo = mot.trim();
    }

    try {
        const res = await fetchSeguro(scriptURL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'resolver_solicitud_registro',
                usuario: currentUser,
                password: currentPassword,
                id: id,
                decision: decision,
                nuevo_usuario: nuevoUsuario,
                nombre_real: nombreReal,
                equipo_club: equipoClub,
                aviso_moderacion: avisoModeracion,
                motivo_rechazo: motivoRechazo,
                ligas_seleccionadas: ligasSel
            }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        });
        const data = await res.json();

        if (data && data.status === 'success') {
            if (typeof mostrarToast === 'function') {
                mostrarToast(data.message || 'Solicitud resuelta con éxito');
            } else {
                alert(data.message);
            }
            window.cargarSolicitudesRegistroAdmin();
            if (typeof window.adminCargarUsuariosLigas === 'function') {
                window.adminCargarUsuariosLigas();
            }
        } else {
            alert('Error: ' + ((data && data.message) || 'No se pudo resolver la solicitud'));
        }
    } catch(err) {
        alert('Error de conexión al resolver la solicitud.');
    }
};

window.cambiarTabSolicitudes = function(tab) {
    window._adminSolicitudesTab = tab;
    window.cargarSolicitudesRegistroAdmin();
};

// ==============================================================================
// 🏆 GESTIÓN INTEGRAL DE PERFIL Y LIGAS POR USUARIO (ADMIN)
// ==============================================================================

window.adminCargarUsuariosLigas = async function() {
    const sel = document.getElementById('selAdminGestionLigasUsuario');
    if (!sel) return;

    const prevVal = sel.value;
    sel.innerHTML = '<option value="">⏳ Cargando usuarios...</option>';

    try {
        const res = await fetchSeguro(scriptURL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'get_usuarios_ligas_admin',
                usuario: currentUser,
                password: currentPassword
            }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        });
        const data = await res.json();

        if (data && data.status === 'success') {
            window._adminUsuariosLigasCache = data;
            window.adminRenderizarOpcionesUsuariosLigas(data.usuarios || [], prevVal);
        } else {
            sel.innerHTML = '<option value="">❌ Error al cargar usuarios</option>';
        }
    } catch(err) {
        sel.innerHTML = '<option value="">❌ Error de conexión</option>';
    }
};

window.adminRenderizarOpcionesUsuariosLigas = function(usuarios, selectVal) {
    const sel = document.getElementById('selAdminGestionLigasUsuario');
    if (!sel) return;

    let opts = '<option value="">-- Elige un usuario (' + usuarios.length + ' usuarios) --</option>';
    usuarios.forEach(u => {
        const ligasCount = (u.ligas || []).length;
        const uEsc = window.vcvEsc ? window.vcvEsc(u.usuario) : u.usuario;
        const nEsc = window.vcvEsc ? window.vcvEsc(u.nombre_real) : u.nombre_real;
        opts += `<option value="${uEsc}">@${uEsc} (${nEsc}) [${ligasCount} ligas]</option>`;
    });
    sel.innerHTML = opts;

    if (selectVal && usuarios.some(u => u.usuario === selectVal)) {
        sel.value = selectVal;
        window.adminOnSelectUsuarioLigas();
    } else {
        const pCont = document.getElementById('adminGestionPerfilFormContainer');
        if (pCont) pCont.style.display = 'none';
    }
};

window.adminFiltrarUsuariosLigas = function(q) {
    if (!window._adminUsuariosLigasCache || !window._adminUsuariosLigasCache.usuarios) return;
    const normSearch = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^@/, '').trim();
    const term = normSearch(q);
    const sel = document.getElementById('selAdminGestionLigasUsuario');
    const prev = sel ? sel.value : '';

    const filtrados = !term ? window._adminUsuariosLigasCache.usuarios : window._adminUsuariosLigasCache.usuarios.filter(u => {
        return normSearch(u.usuario).includes(term) || normSearch(u.nombre_real).includes(term) || normSearch(u.correo).includes(term);
    });
    window.adminRenderizarOpcionesUsuariosLigas(filtrados, prev);
};

window.adminOnSelectUsuarioLigas = async function() {
    const sel = document.getElementById('selAdminGestionLigasUsuario');
    const pCont = document.getElementById('adminGestionPerfilFormContainer');
    if (!sel || !pCont) return;

    const targetUser = sel.value;
    if (!targetUser) {
        pCont.style.display = 'none';
        return;
    }

    pCont.style.display = 'block';
    pCont.style.opacity = '0.5';
    pCont.style.pointerEvents = 'none';

    try {
        const res = await fetchSeguro(scriptURL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'admin_get_user_full_profile',
                usuario: currentUser,
                password: currentPassword,
                target_usuario: targetUser
            }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        });
        const data = await res.json();

        if (data && data.status === 'success' && data.perfil) {
            const p = data.perfil;
            window._adminCurrentEditingUser = p.usuario;

            const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val || ''; };
            const setChk = (id, chk) => { const el = document.getElementById(id); if (el) el.checked = Boolean(chk); };

            setVal('adminEditUsuario', p.usuario);
            setVal('adminEditNombreReal', p.nombre_real);
            setVal('adminEditCorreo', p.correo);
            setVal('adminEditPassword', '');
            setVal('adminEditEquipoClub', p.equipo_club);
            setVal('adminEditJugadorDe', p.jugador_de);
            setVal('adminEditEntrenadorDe', p.entrenador_de);
            setVal('adminEditExjugador', p.exjugador);
            setVal('adminEditStaff', p.staff);
            setVal('adminEditVerificado', p.verificado || 'APROBADO');
            setVal('adminEditPermisoResultados', p.permiso_resultados);
            setVal('adminEditAvatarUrl', p.avatar_url);
            setVal('adminEditAvisoModeracion', p.aviso_moderacion);
            setVal('adminEditBorrarAvatarFlag', '0');

            setVal('adminEditGenero', p.genero || 'M');
            setVal('adminEditLesionDesc', p.lesion_desc || '');
            setVal('adminEditCustomEmoji', p.custom_emoji || '');
            setVal('adminEditCustomDesc', p.custom_desc || '');
            setVal('adminEditMotivoBaneo', p.motivo_baneo || '');

            setChk('adminEditLesionado', p.lesionado === 'X');
            setChk('adminEditBaneado', Boolean(p.baneado));
            if (typeof window.adminToggleBaneoInputs === 'function') {
                window.adminToggleBaneoInputs(Boolean(p.baneado));
            }

            setChk('adminEditAdminWeb', p.admin_web === 'X');
            setChk('adminEditPermisoMvp', p.permiso_mvp === 'X');

            // Render avatar preview
            const avPrev = document.getElementById('adminEditAvatarPreview');
            if (avPrev) {
                if (p.avatar_url && window.vcvSafeUrl(p.avatar_url)) {
                    avPrev.innerHTML = `<img src="${window.vcvSafeUrl(p.avatar_url)}" style="width:100%; height:100%; object-fit:cover;">`;
                } else if (p.avatar && p.avatar.startsWith('data:image') && window.vcvSafeUrl(p.avatar)) {
                    avPrev.innerHTML = `<img src="${window.vcvSafeUrl(p.avatar)}" style="width:100%; height:100%; object-fit:cover;">`;
                } else {
                    avPrev.innerHTML = `<span style="font-size:1.4rem;">👤</span>`;
                }
            }

            // Render ligas checkboxes
            const chkCont = document.getElementById('adminGestionLigasCheckboxes');
            if (chkCont) {
                const ligasDisp = data.ligas_disponibles || [];
                const activeLigas = p.ligas || [];
                chkCont.innerHTML = ligasDisp.map(liga => {
                    const isChecked = activeLigas.includes(liga) ? 'checked' : '';
                    return `
                        <label style="margin:0; cursor:pointer; font-size:0.8rem; background:var(--bg-input); padding:7px 12px; border-radius:8px; border:1px solid var(--border-color); display:inline-flex; align-items:center; gap:7px; user-select:none; transition:all 0.2s;">
                            <input type="checkbox" class="chk-admin-user-liga" value="${liga}" ${isChecked} style="accent-color:var(--secondary-color); cursor:pointer; width:16px; height:16px;">
                            <span style="font-weight:700;">${liga}</span>
                        </label>
                    `;
                }).join('');
            }
        } else {
            alert('Error al cargar perfil del usuario: ' + ((data && data.message) || 'Error desconocido'));
        }
    } catch(err) {
        alert('Error de conexión al cargar datos del usuario.');
    } finally {
        pCont.style.opacity = '1';
        pCont.style.pointerEvents = 'auto';
    }
};

window.adminBorrarAvatarUsuario = function() {
    const flag = document.getElementById('adminEditBorrarAvatarFlag');
    const avPrev = document.getElementById('adminEditAvatarPreview');
    const avUrl = document.getElementById('adminEditAvatarUrl');
    if (flag) flag.value = '1';
    if (avUrl) avUrl.value = '';
    if (avPrev) avPrev.innerHTML = `<span style="font-size:1.4rem;">👤</span>`;
    if (typeof mostrarToast === 'function') {
        mostrarToast('Foto de perfil marcada para eliminar. Pulsa "Guardar Cambios" para confirmar.');
    }
};

window.adminGuardarPerfilCompleto = async function() {
    const targetUser = window._adminCurrentEditingUser;
    if (!targetUser) {
        alert('No hay ningún usuario seleccionado.');
        return;
    }

    const nuevoUsuario = (document.getElementById('adminEditUsuario')?.value || '').trim().replace(/^@/, '');
    const nombreReal = (document.getElementById('adminEditNombreReal')?.value || '').trim();
    const correo = (document.getElementById('adminEditCorreo')?.value || '').trim();
    const newPassword = (document.getElementById('adminEditPassword')?.value || '').trim();
    const equipoClub = (document.getElementById('adminEditEquipoClub')?.value || '').trim();
    const jugadorDe = (document.getElementById('adminEditJugadorDe')?.value || '').trim();
    const entrenadorDe = (document.getElementById('adminEditEntrenadorDe')?.value || '').trim();
    const exjugador = (document.getElementById('adminEditExjugador')?.value || '').trim();
    const staff = (document.getElementById('adminEditStaff')?.value || '').trim();
    const verificado = document.getElementById('adminEditVerificado')?.value || 'APROBADO';
    const permisoResultados = (document.getElementById('adminEditPermisoResultados')?.value || '').trim();
    const avatarUrl = (document.getElementById('adminEditAvatarUrl')?.value || '').trim();
    const avisoModeracion = (document.getElementById('adminEditAvisoModeracion')?.value || '').trim();
    const borrarAvatar = document.getElementById('adminEditBorrarAvatarFlag')?.value === '1';

    const adminWeb = document.getElementById('adminEditAdminWeb')?.checked ? 'X' : '';
    const permisoMvp = document.getElementById('adminEditPermisoMvp')?.checked ? 'X' : '';

    const genero = document.getElementById('adminEditGenero')?.value || 'M';
    const lesionado = document.getElementById('adminEditLesionado')?.checked ? 'X' : '';
    const lesionDesc = (document.getElementById('adminEditLesionDesc')?.value || '').trim();
    const customEmoji = (document.getElementById('adminEditCustomEmoji')?.value || '').trim();
    const customDesc = (document.getElementById('adminEditCustomDesc')?.value || '').trim();
    const baneado = Boolean(document.getElementById('adminEditBaneado')?.checked);
    const motivoBaneo = (document.getElementById('adminEditMotivoBaneo')?.value || '').trim();

    const cbs = document.querySelectorAll('.chk-admin-user-liga:checked');
    const selectedLigas = Array.from(cbs).map(cb => cb.value);

    const btn = document.getElementById('btnAdminGuardarPerfilCompleto');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<span>⏳</span> <span>Guardando todos los cambios...</span>';
    }

    try {
        const res = await fetchSeguro(scriptURL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'admin_save_user_full_profile',
                usuario: currentUser,
                password: currentPassword,
                target_usuario: targetUser,
                nuevo_usuario: nuevoUsuario,
                nombre_real: nombreReal,
                correo: correo,
                new_password: newPassword,
                equipo_club: equipoClub,
                jugador_de: jugadorDe,
                entrenador_de: entrenadorDe,
                exjugador: exjugador,
                staff: staff,
                genero: genero,
                lesionado: lesionado,
                lesion_desc: lesionDesc,
                custom_emoji: customEmoji,
                custom_desc: customDesc,
                baneado: baneado,
                motivo_baneo: motivoBaneo,
                admin_web: adminWeb,
                permiso_mvp: permisoMvp,
                permiso_resultados: permisoResultados,
                verificado: verificado,
                borrar_avatar: borrarAvatar,
                avatar_url: avatarUrl,
                aviso_moderacion: avisoModeracion,
                ligas_seleccionadas: selectedLigas
            }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        });
        const data = await res.json();

        if (data && data.status === 'success') {
            const canonicalUser = data.usuario || nuevoUsuario || targetUser;
            window._adminCurrentEditingUser = canonicalUser;
            if (typeof mostrarToast === 'function') {
                mostrarToast(data.message || `Perfil de @${canonicalUser} actualizado correctamente`);
            } else {
                alert(data.message);
            }
            await window.adminCargarUsuariosLigas();
            const sel = document.getElementById('selAdminGestionLigasUsuario');
            if (sel) {
                sel.value = canonicalUser;
                window.adminOnSelectUsuarioLigas();
            }
        } else {
            alert('Error: ' + ((data && data.message) || 'No se pudo guardar el perfil'));
        }
    } catch(err) {
        alert('Error de conexión al guardar el perfil.');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '<span>💾</span> <span>Guardar Todos los Cambios del Perfil</span>';
        }
    }
};

window.adminToggleBaneoInputs = function(isBanned) {
    const box = document.getElementById('adminBaneoMotivoContainer');
    const badge = document.getElementById('badgeEstadoBaneo');
    if (box) {
        box.style.display = isBanned ? 'block' : 'none';
    }
    if (badge) {
        if (isBanned) {
            badge.innerText = '🚫 SUSPENDIDO (BANEADO)';
            badge.style.background = 'rgba(231, 76, 60, 0.25)';
            badge.style.color = '#e74c3c';
        } else {
            badge.innerText = '✅ ACTIVO';
            badge.style.background = 'rgba(46, 204, 113, 0.2)';
            badge.style.color = '#2ecc71';
        }
    }
};

window.adminGuardarLigasUsuario = function() {
    window.adminGuardarPerfilCompleto();
};

window.adminEliminarUsuarioDefinitivo = async function() {
    const targetUser = window._adminCurrentEditingUser;
    if (!targetUser) {
        alert('No hay ningún usuario seleccionado.');
        return;
    }

    if (currentUser && targetUser.toLowerCase() === currentUser.toLowerCase()) {
        alert('No puedes eliminar tu propia cuenta de administrador.');
        return;
    }

    const conf = confirm(`⚠️ ATENCIÓN: ¿Estás completamente seguro de que deseas ELIMINAR al usuario @${targetUser}?\n\nEsta acción borrará definitivamente su cuenta, credenciales, pronósticos, votos y permisos de todas las tablas de la base de datos. Esta acción no se puede deshacer.`);
    if (!conf) return;

    const conf2 = prompt(`Escribe el nombre de usuario "@${targetUser}" (o "${targetUser}") para confirmar la eliminación definitiva:`);
    if (!conf2 || conf2.trim().replace(/^@/, '').toLowerCase() !== targetUser.toLowerCase()) {
        alert('Operación cancelada. El nombre de confirmación no coincide.');
        return;
    }

    const btn = document.getElementById('btnAdminEliminarUsuarioDefinitivo');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<span>⏳</span> <span>Eliminando usuario y datos...</span>';
    }

    try {
        const res = await fetchSeguro(scriptURL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'admin_delete_user',
                usuario: currentUser,
                password: currentPassword,
                target_usuario: targetUser
            }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        });
        const data = await res.json();
        if (data && data.status === 'success') {
            alert(data.message || `Usuario @${targetUser} eliminado con éxito.`);
            const card = document.getElementById('adminCardEdicionUsuarioLigas');
            if (card) card.style.display = 'none';
            window._adminCurrentEditingUser = null;
            await window.adminCargarUsuariosLigas();
        } else {
            alert('Error al eliminar usuario: ' + ((data && data.message) || 'Error desconocido'));
        }
    } catch(err) {
        alert('Error de conexión al eliminar usuario: ' + err.message);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '<span>🗑️</span> <span>Eliminar Usuario Definitivamente de la Base de Datos</span>';
        }
    }
};

// ------------------------------------------------------------------
// 🔑 GESTIÓN DE SOLICITUDES DE RECUPERACIÓN DE CONTRASEÑA (ADMIN)
// ------------------------------------------------------------------
window.cargarSolicitudesResetPasswordAdmin = async function(silent = false) {
    const box = document.getElementById('adminResetPasswordBox');
    const badge = document.getElementById('badgeAdminResetPassword');
    if (!box && !silent) return;
    if (!silent && box) {
        box.innerHTML = '<div style="text-align:center; color:var(--text-muted); padding:14px;">⏳ Cargando solicitudes...</div>';
    }
    try {
        const res = await fetchSeguro(scriptURL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'get_solicitudes_reset_password',
                usuario: currentUser,
                password: currentPassword
            }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        });
        const data = await res.json();
        if (!data || data.status !== 'success') return;

        const solicitudes = data.solicitudes || [];
        const pendientes = data.pendientes !== undefined ? data.pendientes : solicitudes.filter(s => s.Estado === 'PENDIENTE').length;

        if (badge) {
            badge.innerText = pendientes;
            badge.style.background = pendientes > 0 ? '#e74c3c' : 'rgba(255,255,255,0.1)';
            badge.style.color = pendientes > 0 ? '#fff' : 'var(--text-muted)';
        }
        if (silent || !box) return;

        if (solicitudes.length === 0) {
            box.innerHTML = '<div style="text-align:center; color:var(--text-muted); padding:14px;">No hay solicitudes de recuperación de contraseña.</div>';
            return;
        }

        const esc = (s) => String(s || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
        const hasResueltas = solicitudes.some(s => s.Estado !== 'PENDIENTE');
        const headerCleanBtn = hasResueltas ? `
            <div style="display:flex; justify-content:flex-end; margin-bottom:2px;">
                <button type="button" onclick="window.resolverSolicitudResetPassword(0, 'OCULTAR_RESUELTAS')" style="padding:5px 10px; border-radius:6px; border:1px solid rgba(255,255,255,0.2); background:rgba(255,255,255,0.06); color:var(--text-muted); font-weight:700; font-size:0.72rem; cursor:pointer;">🧹 Ocultar ya resueltas</button>
            </div>` : '';

        box.innerHTML = headerCleanBtn + solicitudes.map(s => {
            const fecha = s.Fecha_Solicitud ? new Date(s.Fecha_Solicitud).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
            const isPend = s.Estado === 'PENDIENTE';
            const tipo = String(s.Tipo || 'PASSWORD').toUpperCase();
            const isUserRec = tipo === 'USUARIO';
            const tempSuggest = 'VCV' + String(Math.floor(1000 + Math.random() * 9000));
            return `
            <div id="resetSolCard_${s.id}" style="background:var(--bg-general); border:1px solid ${isPend ? (isUserRec ? 'rgba(52,152,219,0.5)' : 'rgba(231,76,60,0.45)') : 'var(--border-color)'}; border-radius:10px; padding:12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
                    <div>
                        <span style="font-size:0.65rem; font-weight:800; padding:2px 6px; border-radius:4px; margin-right:6px; background:${isUserRec ? 'rgba(52,152,219,0.2)' : 'rgba(231,76,60,0.2)'}; color:${isUserRec ? '#5dade2' : '#ff7675'};">${isUserRec ? '👤 USUARIO' : '🔑 CONTRASEÑA'}</span>
                        <b style="color:var(--secondary-color); font-size:0.88rem;">@${esc(s.Usuario)}</b>
                        <span style="font-size:0.75rem; color:var(--text-muted); margin-left:6px;">${esc(s.Correo)}</span>
                    </div>
                    <span style="font-size:0.68rem; font-weight:800; padding:2px 8px; border-radius:99px; background:${isPend ? 'rgba(231,76,60,0.18)' : 'rgba(46,204,113,0.15)'}; color:${isPend ? '#ff7675' : '#2ecc71'};">${esc(s.Estado)} · ${fecha}</span>
                </div>
                ${isPend ? (isUserRec ? `
                <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center; margin-top:8px;">
                    <button type="button" onclick="window.resolverSolicitudResetPassword(${s.id}, 'APROBAR', 'USUARIO')" style="flex:1; padding:7px 11px; border-radius:6px; border:none; background:#3498db; color:#fff; font-weight:800; font-size:0.76rem; cursor:pointer;">✉️ Enviar usuario por correo</button>
                    <button type="button" onclick="window.resolverSolicitudResetPassword(${s.id}, 'DESCARTAR', 'USUARIO')" style="padding:7px 10px; border-radius:6px; border:1px solid rgba(255,255,255,0.2); background:transparent; color:var(--text-muted); font-weight:700; font-size:0.75rem; cursor:pointer;">🗑️ Descartar</button>
                    <button type="button" onclick="window.resolverSolicitudResetPassword(${s.id}, 'OCULTAR', 'USUARIO')" style="padding:7px 10px; border-radius:6px; border:1px solid rgba(255,255,255,0.15); background:rgba(255,255,255,0.05); color:var(--text-muted); font-weight:700; font-size:0.75rem; cursor:pointer;" title="Ocultar sin borrar de BD">👁️‍🗨️ Ocultar</button>
                </div>` : `
                <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center; margin-top:8px;">
                    <input type="text" id="resetTmpPwd_${s.id}" value="${tempSuggest}" placeholder="Clave temporal" style="flex:1; min-width:120px; padding:6px 9px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-input); color:var(--text-main); font-size:0.8rem; font-weight:700;">
                    <button type="button" onclick="window.resolverSolicitudResetPassword(${s.id}, 'APROBAR', 'PASSWORD')" style="padding:6px 11px; border-radius:6px; border:none; background:#2ecc71; color:#000; font-weight:800; font-size:0.75rem; cursor:pointer;">🔑 Asignar clave</button>
                    <button type="button" onclick="window.resolverSolicitudResetPassword(${s.id}, 'DESCARTAR', 'PASSWORD')" style="padding:6px 10px; border-radius:6px; border:1px solid rgba(255,255,255,0.2); background:transparent; color:var(--text-muted); font-weight:700; font-size:0.75rem; cursor:pointer;">🗑️ Descartar</button>
                    <button type="button" onclick="window.resolverSolicitudResetPassword(${s.id}, 'OCULTAR', 'PASSWORD')" style="padding:6px 10px; border-radius:6px; border:1px solid rgba(255,255,255,0.15); background:rgba(255,255,255,0.05); color:var(--text-muted); font-weight:700; font-size:0.75rem; cursor:pointer;" title="Ocultar sin borrar de BD">👁️‍🗨️ Ocultar</button>
                </div>`) : `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:6px;">
                    <span style="font-size:0.72rem; color:var(--text-muted);">Revisado por: ${esc(s.Revisado_Por || 'Admin')}</span>
                    <button type="button" onclick="window.resolverSolicitudResetPassword(${s.id}, 'OCULTAR', '${tipo}')" style="padding:4px 9px; border-radius:6px; border:1px solid rgba(255,255,255,0.18); background:rgba(255,255,255,0.06); color:var(--text-muted); font-weight:700; font-size:0.72rem; cursor:pointer;" title="Ocultar de esta lista sin borrar de la base de datos">👁️‍🗨️ Ocultar</button>
                </div>`}
            </div>`;
        }).join('');
    } catch (_) {
        if (!silent && box) {
            box.innerHTML = '<div style="text-align:center; color:#ff6b81; padding:12px;">Error al cargar solicitudes.</div>';
        }
    }
};

window.resolverSolicitudResetPassword = async function(id, resolucion, tipo = 'PASSWORD') {
    const isUserRec = String(tipo).toUpperCase() === 'USUARIO';
    const pwdInput = document.getElementById(`resetTmpPwd_${id}`);
    const newPwd = pwdInput ? pwdInput.value.trim() : '';
    if (!isUserRec && resolucion === 'APROBAR' && (!newPwd || newPwd.length < 4)) {
        alert('La contraseña temporal debe tener al menos 4 caracteres.');
        return;
    }
    if (resolucion === 'DESCARTAR' && !confirm('¿Descartar esta solicitud?')) return;

    try {
        const res = await fetchSeguro(scriptURL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'resolve_solicitud_reset_password',
                usuario: currentUser,
                password: currentPassword,
                id,
                resolucion,
                new_password: newPwd
            }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        });
        const data = await res.json();
        if (data && data.status === 'success') {
            if (resolucion === 'APROBAR') {
                const isUserResp = String(data.tipo || tipo).toUpperCase() === 'USUARIO';
                const bodyMail = isUserResp
                    ? `Hola,\n\nTu nombre de usuario en VCV Play es: ${data.usuario}\n\nRecuerda que puedes iniciar sesión con tu usuario (${data.usuario}) o con tu correo (${data.correo}) y tu contraseña.`
                    : `Hola @${data.usuario},\n\nHemos revisado tu solicitud de recuperación de contraseña en VCV Play.\nTu nueva contraseña temporal es: ${data.new_password}\n\nPuedes iniciar sesión con tu correo (${data.correo}) o con tu usuario (${data.usuario}) y esta contraseña.`;
                const subjectMail = isUserResp ? 'VCV Play - Recordatorio de usuario' : 'VCV Play - Contraseña temporal';
                const mailtoUrl = `mailto:${encodeURIComponent(data.correo)}?subject=${encodeURIComponent(subjectMail)}&body=${encodeURIComponent(bodyMail)}`;
                try { await navigator.clipboard.writeText(bodyMail); } catch (_) {}
                const card = document.getElementById(`resetSolCard_${id}`);
                if (card) {
                    card.innerHTML = isUserResp ? `
                    <div style="color:#5dade2; font-weight:800; font-size:0.82rem; margin-bottom:6px;">✅ Recordatorio listo para @${data.usuario}</div>
                    <div style="font-size:0.74rem; color:var(--text-muted); margin-bottom:8px;">Texto copiado al portapapeles. Destinatario: <b>${data.correo}</b></div>
                    <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
                        <a href="${mailtoUrl}" style="display:inline-block; padding:6px 12px; border-radius:6px; background:#3498db; color:#fff; font-weight:800; font-size:0.75rem; text-decoration:none;">✉️ Abrir correo para enviar</a>
                        <button type="button" onclick="window.resolverSolicitudResetPassword(${id}, 'OCULTAR', 'USUARIO')" style="padding:6px 10px; border-radius:6px; border:1px solid rgba(255,255,255,0.2); background:rgba(255,255,255,0.06); color:var(--text-muted); font-weight:700; font-size:0.75rem; cursor:pointer;">👁️‍🗨️ Ocultar</button>
                    </div>` : `
                    <div style="color:#2ecc71; font-weight:800; font-size:0.82rem; margin-bottom:6px;">✅ Clave temporal asignada a @${data.usuario}: <code>${data.new_password}</code></div>
                    <div style="font-size:0.74rem; color:var(--text-muted); margin-bottom:8px;">Texto copiado al portapapeles. Envíalo únicamente a su correo registrado: <b>${data.correo}</b></div>
                    <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
                        <a href="${mailtoUrl}" style="display:inline-block; padding:6px 12px; border-radius:6px; background:var(--secondary-color); color:#000; font-weight:800; font-size:0.75rem; text-decoration:none;">✉️ Abrir correo para enviar</a>
                        <button type="button" onclick="window.resolverSolicitudResetPassword(${id}, 'OCULTAR', 'PASSWORD')" style="padding:6px 10px; border-radius:6px; border:1px solid rgba(255,255,255,0.2); background:rgba(255,255,255,0.06); color:var(--text-muted); font-weight:700; font-size:0.75rem; cursor:pointer;">👁️‍🗨️ Ocultar</button>
                    </div>`;
                }
                if (isUserResp) {
                    try { window.location.href = mailtoUrl; } catch (_) {}
                }
                if (typeof window.cargarSolicitudesResetPasswordAdmin === 'function') {
                    window.cargarSolicitudesResetPasswordAdmin(true);
                }
            } else {
                if (typeof mostrarToast === 'function') mostrarToast(data.message || 'Solicitud descartada');
                window.cargarSolicitudesResetPasswordAdmin();
            }
        } else {
            alert((data && data.message) || 'Error al resolver solicitud.');
        }
    } catch (_) {
        alert('Error de conexión.');
    }
};

