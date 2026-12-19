// ==================================================================
// CARTELERA V2 INTERACTIVA, PRONÓSTICOS Y MODALES
// ==================================================================


    // --- V2 INTERACTIVE LOGIC ---
    document.addEventListener("DOMContentLoaded", () => {
        if (typeof window.renderLucideIcons === 'function') {
            window.renderLucideIcons(['tituloPrincipalSeccion', 'bottomNavWrapperV2', 'guiaModal']);
        } else if (window.lucide) {
            lucide.createIcons();
        }
    });

    function seleccionarSetV2(btn, val, matchId) {
      const hiddenInput = document.getElementById('e' + matchId + '_sets');
      if (hiddenInput) {
          hiddenInput.value = val;
      }
      const container = btn.parentElement;
      container.querySelectorAll('.set-option-btn-v2').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
    }
    
    
    function sincronizarPuntosV2(matchId) {
      const hiddenInput = document.getElementById('e' + matchId + '_puntos');
      const valInput = document.getElementById('val-v2-' + matchId);
      if (hiddenInput && valInput) {
          let current = parseInt(valInput.value);
          if (isNaN(current) || current < 0) {
              current = 0;
          }
          hiddenInput.value = current;
          actualizarEstadoEmpate(matchId, current);
      }
    }

    function actualizarEstadoEmpate(matchId, next) {
      const plusBtn = document.getElementById('signo-plus-v2-' + matchId);
      const minusBtn = document.getElementById('signo-minus-v2-' + matchId);
      const signInput = document.getElementById('e' + matchId + '_signo');
      const minusStep = document.getElementById('btn-step-minus-' + matchId);
      
      if (next === 0) {
          if (minusStep) {
              minusStep.disabled = true;
              minusStep.style.background = 'var(--secondary-color)';
              minusStep.style.color = '#000';
              minusStep.style.opacity = '1';
              minusStep.style.cursor = 'not-allowed';
          }
          if(plusBtn) {
              plusBtn.classList.add('tied-btn');
              plusBtn.disabled = true;
              plusBtn.style.pointerEvents = 'none';
          }
          if(minusBtn) {
              minusBtn.classList.add('tied-btn');
              minusBtn.disabled = true;
              minusBtn.style.pointerEvents = 'none';
          }
          if(signInput) signInput.value = 'Empate';
      } else {
          if (minusStep) {
              minusStep.disabled = false;
              minusStep.style.background = '';
              minusStep.style.color = '';
              minusStep.style.opacity = '1';
              minusStep.style.cursor = 'pointer';
          }
          if(plusBtn) {
              plusBtn.classList.remove('tied-btn');
              plusBtn.disabled = false;
              plusBtn.style.pointerEvents = 'auto';
          }
          if(minusBtn) {
              minusBtn.classList.remove('tied-btn');
              minusBtn.disabled = false;
              minusBtn.style.pointerEvents = 'auto';
          }
          if(signInput && signInput.value === 'Empate') {
              signInput.value = '';
              if(plusBtn) plusBtn.classList.remove('selected');
              if(minusBtn) minusBtn.classList.remove('selected');
          }
      }
    }

    function cambiarPuntosV2(matchId, delta) {
      const hiddenInput = document.getElementById('e' + matchId + '_puntos');
      const valSpan = document.getElementById('val-v2-' + matchId);
      const plusBtn = document.getElementById('signo-plus-v2-' + matchId);
      const minusBtn = document.getElementById('signo-minus-v2-' + matchId);
      const signInput = document.getElementById('e' + matchId + '_signo');

      if (hiddenInput && valSpan) {
          let current = parseInt(hiddenInput.value);
          if (isNaN(current)) current = 14; 
          let next = current + delta;
          if (next < 0) next = 0; 
          
          hiddenInput.value = next;
          if (valSpan.tagName === "INPUT") valSpan.value = next; else valSpan.innerText = next;

          actualizarEstadoEmpate(matchId, next);
      }
    }

    
    function cambiarSignoV2(matchId, btn, isLocal) {
      const hiddenInput = document.getElementById('e' + matchId + '_signo');
      if (hiddenInput) {
          hiddenInput.value = isLocal ? 'A favor' : 'En contra';
      }
      const plusBtn = document.getElementById('signo-plus-v2-' + matchId);
      const minusBtn = document.getElementById('signo-minus-v2-' + matchId);
      if(plusBtn) plusBtn.classList.remove('selected');
      if(minusBtn) minusBtn.classList.remove('selected');
      
      btn.classList.add('selected');
    }
    
    
    
    // Observer for Bottom Nav
    document.addEventListener("DOMContentLoaded", () => {
        const appSec = document.getElementById('appSection');
        const navWrap = document.getElementById('bottomNavWrapperV2');
        if(appSec && navWrap) {
            const observer = new MutationObserver(() => {
                if(appSec.style.display !== 'none') {
                    navWrap.style.display = 'block';
                } else {
                    navWrap.style.display = 'none';
                }
            });
            observer.observe(appSec, { attributes: true, attributeFilter: ['style'] });
        }
    });

    function switchTabV2(sectionId, btn) {
        if (typeof window.ocultarOverlayAutoLogin === 'function') window.ocultarOverlayAutoLogin();
        
        // Mapear alias amigables de pestañas
        if (sectionId === 'perfil' || sectionId === 'perfilSection') sectionId = 'enlacesRfevbSection';
        if (sectionId === 'partidos' || sectionId === 'cartelera') sectionId = 'carteleraSection';
        if (sectionId === 'ranking' || sectionId === 'clasificaciones') sectionId = 'clasificacionesSection';
        if (sectionId === 'calendario') sectionId = 'calendarioSection';
        if (sectionId === 'predicciones' || sectionId === 'historial') sectionId = 'historialSection';

        // Hide all sections in appSection
        const sections = ['carteleraSection', 'clasificacionesSection', 'historialSection', 'calendarioSection', 'enlacesRfevbSection', 'guestInfoSection', 'patrosGuestSection'];
        sections.forEach(s => {
            const el = document.getElementById(s);
            if (el) el.classList.remove('active-tab');
        });
        
        // Show target section
        const target = document.getElementById(sectionId);
        if (target) {
            target.classList.add('active-tab');
        }

        // Update active button state
        if (!btn) {
            btn = document.querySelector(`.nav-item-v2[onclick*="${sectionId}"]`);
        }
        document.querySelectorAll('.nav-item-v2').forEach(b => b.classList.remove('active'));
        if (btn) btn.classList.add('active');

        const didRunDeferred = Boolean(window._pendingDeferredTabs && typeof window._pendingDeferredTabs[sectionId] === 'function');
        if (typeof window.runDeferredTabRender === 'function') {
            window.runDeferredTabRender(sectionId);
        }

        if (sectionId === 'enlacesRfevbSection') {
            if (!didRunDeferred) {
                if (typeof window.renderMyProfileCard === 'function') {
                    window.renderMyProfileCard();
                } else if (typeof window.renderUserPushSettings === 'function') {
                    window.renderUserPushSettings();
                }
            }
        }
        if (sectionId === 'carteleraSection' && typeof window.autoPlayLiveStreamsIfNeeded === 'function') {
            requestAnimationFrame(() => window.autoPlayLiveStreamsIfNeeded());
        }
        if (sectionId === 'calendarioSection' || sectionId === 'calendario') {
            if (!didRunDeferred && typeof window.initCalendar === 'function') window.initCalendar();
        }
        
        if (typeof window.renderLucideIcons === 'function') {
            if (target) setTimeout(() => window.renderLucideIcons(target), 20);
        } else if (window.lucide) {
            setTimeout(() => lucide.createIcons(), 30);
        }
        if (typeof window.updateAllBadgeScrollFades === 'function') setTimeout(window.updateAllBadgeScrollFades, 40);
        if (typeof window.observeBadgeScrollContainers === 'function') setTimeout(window.observeBadgeScrollContainers, 40);

        window.scrollTo({ top: 0, behavior: 'auto' });
        if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(() => {
                const navEl = document.getElementById('bottomNavV2');
                if (navEl) void navEl.offsetHeight;
            });
        }
    }
    window.switchTabV2 = switchTabV2;

    window.recargarDatosAppSilencioso = async function(silentToast = false) {
        if (!currentUser || (!currentPassword && !window.vcvSessionToken)) return;
        try {
            const res = await fetchSeguro(scriptURL, {
                method: 'POST',
                body: JSON.stringify(currentPassword ? { action: 'login', usuario: currentUser, password: currentPassword } : { action: 'login', usuario: currentUser, session_token: window.vcvSessionToken }),
                headers: { 'Content-Type': 'text/plain;charset=utf-8' }
            });
            const data = await res.json();
            if (data && data.status === 'success') {
                if (typeof window.aplicarHorasMvpLocales === 'function') window.aplicarHorasMvpLocales(data);
                window.appData = data;
                if (Array.isArray(data.plantilla_superliga) && data.plantilla_superliga.length > 0) {
                    try { localStorage.setItem('vcv_plantilla_superliga_cache', JSON.stringify(data.plantilla_superliga)); } catch(e) {}
                }
                if (typeof window.renderCarteleraHTML === 'function') window.renderCarteleraHTML(data);
                if (typeof window.initCalendar === 'function') window.initCalendar();
                if (typeof window.renderHistorialV2 === 'function') window.renderHistorialV2(data);
                if (typeof window.renderRankingV2 === 'function') window.renderRankingV2();
                if (typeof window.updateHeaderStats === 'function') window.updateHeaderStats();
                if (typeof window.renderMyProfileCard === 'function') window.renderMyProfileCard();
                if (!silentToast && typeof mostrarToast === 'function') mostrarToast('✓ Datos actualizados', 1800);
            }
        } catch(e) {
            console.error("Error al recargar silenciosamente:", e);
        }
    };

    document.addEventListener("DOMContentLoaded", () => {
        // Initialize first tab as active
        const firstSec = document.getElementById('carteleraSection');
        if (firstSec) firstSec.classList.add('active-tab');
    });

    function handleSaveOrModifyV2(idPart) {
        // Bloqueo preventivo de seguridad: comprobar si el plazo está vencido
        const matchObj = (window.appData && Array.isArray(window.appData.equipos)) ? window.appData.equipos.find(m => m.id_partido === idPart) : null;
        if (matchObj) {
            const nowTs = Date.now();
            const vencido = Boolean((matchObj.timestamp && matchObj.timestamp > 0 && nowTs >= matchObj.timestamp) || matchObj.estado === 'CERRADO' || matchObj.estado === 'FINALIZADO');
            if (vencido) {
                alert("🔒 El plazo para realizar o modificar predicciones de este partido ya ha finalizado.");
                return;
            }
        }
        const card = document.getElementById('card-v2-' + idPart);
        const btn = document.getElementById('btn-save-' + idPart);
        const summary = document.getElementById('summary-v2-' + idPart);
        const inputs = document.getElementById('inputs_eq_' + idPart);
        const isCollapsed = card.classList.contains('collapsed');

        if (isCollapsed) {
            card.classList.remove('collapsed');
            summary.style.display = 'none';
            inputs.style.display = 'block';
            btn.innerText = 'Guardar Predicción';
            btn.style.background = 'var(--secondary-color)';
            btn.style.color = '#000';
            btn.style.border = 'none';
        } else {
            const s = document.getElementById('e' + idPart + '_sets').value;
            const p = document.getElementById('e' + idPart + '_puntos').value;
            const sig = document.getElementById('e' + idPart + '_signo').value;

            if (!s || !p || !sig) {
                alert('Faltan campos por rellenar en este partido.');
                return;
            }
            if(window.isGuestMode) { alert("Modo invitado. No puedes guardar."); return; }
            if(!currentUser) { alert("Tu sesión ha expirado."); window.location.reload(); return; }

            // OPTIMISTIC UI UPDATE
            const selectedSignBtn = document.querySelector(`#signo-plus-v2-${idPart}.selected`) || document.querySelector(`#signo-minus-v2-${idPart}.selected`);
            let signText = selectedSignBtn ? selectedSignBtn.innerText : (sig === 'Empate' ? 'Empate' : sig);
            if(p == 0) signText = "Empate";
            
            let localAb = document.querySelector(`#card-v2-${idPart} .team-name-v2`) ? document.querySelectorAll(`#card-v2-${idPart} .team-name-v2`)[0].innerText : '';
            let visitAb = document.querySelector(`#card-v2-${idPart} .team-name-v2`) ? document.querySelectorAll(`#card-v2-${idPart} .team-name-v2`)[1].innerText : '';
            let winnerName = "";
            if (sig.toLowerCase().includes('a favor')) winnerName = localAb;
            else if (sig.toLowerCase().includes('en contra')) winnerName = visitAb;
            let formStr = winnerName ? `(+${p} pts para ${winnerName})` : `(${p} pts)`;
            if(p==0) formStr = `(0 pts)`;
            let formattedS = s.replace('-', ' - ');
            const sumEl = document.getElementById('summary-text-' + idPart);
            if (sumEl) {
                sumEl.innerHTML = (typeof window.buildCompactPredTicket === 'function')
                    ? window.buildCompactPredTicket('Pronóstico guardado', formattedS, formStr)
                    : `<div style="background: rgba(16, 185, 129, 0.10); border: 1px solid rgba(16, 185, 129, 0.34); border-radius: 12px; padding: 9px 12px; display: flex; align-items: center; justify-content: space-between; gap: 10px; text-align: left;"><div style="display:flex; align-items:center; gap:9px; min-width:0;"><span style="width:22px; height:22px; border-radius:50%; background:rgba(16,185,129,0.22); color:var(--success); display:inline-flex; align-items:center; justify-content:center; flex-shrink:0;"><i data-lucide="check" style="width:13px; height:13px; stroke-width:3;"></i></span><div style="min-width:0;"><div style="font-size:0.72rem; font-weight:800; color:var(--success); line-height:1.15;">Pronóstico guardado</div><div style="font-size:0.72rem; color:var(--text-muted); font-weight:600; line-height:1.2; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${String(formStr || '').replace(/^\(\s*|\s*\)$/g, '')}</div></div></div><div style="padding:4px 10px; border-radius:8px; background:rgba(16,185,129,0.18); border:1px solid rgba(16,185,129,0.34); font-family:'Space Grotesk', sans-serif; font-variant-numeric:tabular-nums; font-size:0.92rem; font-weight:900; color:#6ee7b7; white-space:nowrap; flex-shrink:0;">${formattedS}</div></div>`;
            }
            if (typeof window.renderLucideIcons === 'function') {
                setTimeout(() => window.renderLucideIcons('summary-text-' + idPart), 10);
            } else if (window.lucide) {
                setTimeout(() => window.lucide.createIcons(), 10);
            }

            card.classList.add('collapsed');
            inputs.style.display = 'none';
            summary.style.display = 'block';
            
            const oldBtnHtml = btn.innerHTML;
            btn.innerHTML = 'Guardando... <span class="spinner-border spinner-border-sm" style="width:12px;height:12px;border-width:2px;margin-left:5px;"></span>';
            btn.style.background = 'transparent';
            btn.style.color = 'var(--text-muted)';
            btn.style.border = '1px solid var(--border-color)';
            btn.disabled = true;

            let singlePred = {};
            singlePred[idPart] = { sets: s, puntos: p, signo: sig };

            fetchSeguro(scriptURL, {
                method: 'POST',
                body: JSON.stringify({ action: 'save', usuario: currentUser, password: currentPassword, predicciones: singlePred }),
                headers: { 'Content-Type': 'text/plain;charset=utf-8' }
            }).then(res => res.json()).then(data => {
                if(data.status === "success") {
                    btn.disabled = false;
                    btn.innerText = 'Modificar Predicción';
                    if(window.appData) {
                        window.appData.predicciones_usuario = window.appData.predicciones_usuario || {};
                        window.appData.predicciones_usuario[idPart] = { sets: s, puntos: p, signo: sig };
                    }
                    if(typeof updateProgressBar === 'function') updateProgressBar();

                    // Micro-animación: Destello dorado y confeti
                    if (typeof window.vcvHaptic === 'function') window.vcvHaptic('success');
                    card.classList.add('save-success-glow');
                    setTimeout(() => card.classList.remove('save-success-glow'), 1200);
                    if (typeof confetti === 'function') {
                        confetti({
                            particleCount: 45,
                            spread: 60,
                            origin: { y: 0.75 },
                            colors: ['#d4af37', '#7b3382', '#ffffff', '#f3ce5e']
                        });
                    }
                } else {
                    alert('Error al guardar: ' + data.message);
                    card.classList.remove('collapsed');
                    summary.style.display = 'none';
                    inputs.style.display = 'block';
                    btn.innerHTML = oldBtnHtml;
                    btn.style.background = 'var(--secondary-color)';
                    btn.style.color = '#000';
                    btn.style.border = 'none';
                    btn.disabled = false;
                }
            }).catch(err => {
                alert('Error de conexión.');
                card.classList.remove('collapsed');
                summary.style.display = 'none';
                inputs.style.display = 'block';
                btn.innerHTML = oldBtnHtml;
                btn.style.background = 'var(--secondary-color)';
                btn.style.color = '#000';
                btn.style.border = 'none';
                btn.disabled = false;
            });
        }
    }

    // Prevenir envío global de formulario (cada partido se guarda individualmente en V2)
    const prediccionFormEl = document.getElementById('prediccionForm');
    if (prediccionFormEl) {
        prediccionFormEl.addEventListener('submit', function(e) {
            e.preventDefault();
            return false;
        });
    }

    // Al pulsar Enter en el input de puntos de un partido, guardar solo ese partido
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' && e.target && e.target.id && e.target.id.startsWith('val-v2-')) {
            e.preventDefault();
            e.target.blur();
            handleSaveOrModifyV2(e.target.id.replace('val-v2-', ''));
        }
    });
    
    // --- VOTACIÓN MVP SUPERLIGA CON ATENUACIÓN Y CENTRADO SUAVE ---
    window.parseCandInfo = function(candStr) {
        if (!candStr) return { dorsal: null, nombre: '', apodo: 'Jugador', posicion: '', photoSrc: 'files/images/jugadores/dorsal_0.png', initials: 'VC', raw: '' };
        
        let dorsal = null;
        let nombre = '';
        let apodo = '';
        let posicion = '';
        
        let s = String(candStr).trim();
        let dorMatch = s.match(/#(\d+)/);
        if (dorMatch) dorsal = parseInt(dorMatch[1]);
        
        let posMatch = s.match(/\[([^\]]+)\]/);
        if (posMatch) posicion = posMatch[1].trim();

        let apMatch = s.match(/\(([^)]+)\)/);
        if (apMatch) apodo = apMatch[1].trim();
        
        let cleaned = s.replace(/#\d+\s*/, '').replace(/\s*\([^)]+\)/, '').replace(/\s*\[[^\]]+\]/, '').trim();
        if (cleaned) nombre = cleaned;
        
        // Consultar la plantilla oficial para enriquecer datos del dorsal exacto
        let plantilla = (typeof window.getPlantillaSuperligaActual === 'function') ? window.getPlantillaSuperligaActual() : ((window.appData && window.appData.plantilla_superliga) || []);
        if (dorsal && Array.isArray(plantilla) && plantilla.length > 0) {
            let found = plantilla.find(p => parseInt(p.dorsal) === dorsal);
            if (found) {
                if (found.nombre) nombre = found.nombre;
                if (found.apodo) apodo = found.apodo;
                if (found.posicion) posicion = found.posicion;
            }
        } else if (!dorsal && Array.isArray(plantilla) && plantilla.length > 0) {
            let normS = s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            let found = plantilla.find(p => {
                let pAp = (p.apodo || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                let pNom = (p.nombre || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                return (pAp && (normS.includes(pAp) || pAp.includes(normS))) ||
                       (pNom && (normS.includes(pNom) || pNom.includes(normS))) ||
                       (normS.includes('novella') && parseInt(p.dorsal) === 7) ||
                       (normS.includes('fabian') && parseInt(p.dorsal) === 21);
            });
            if (found) {
                dorsal = parseInt(found.dorsal);
                if (found.nombre) nombre = found.nombre;
                if (found.apodo) apodo = found.apodo;
                if (found.posicion) posicion = found.posicion;
            }
        }
        
        if (!apodo) apodo = (nombre ? nombre.split(' ')[0] : 'Jugador');
        if (!nombre) nombre = apodo;
        
        let dorKey = dorsal || 0;
        let photoSrc = (typeof window.getJugadorPhotoUrl === 'function') ? window.getJugadorPhotoUrl(dorKey) : `files/images/jugadores/dorsal_${dorKey}.png`;
        let initials = apodo.substring(0, 2).toUpperCase();

        return { dorsal, nombre, apodo, posicion, photoSrc, initials, raw: candStr };
    };

    window.renderMvpWidgetContent = function(idPart, cands, myVote, isClosed) {
        if (!Array.isArray(cands) || cands.length < 2 || cands.length > 3) return '';
        
        let votedIdx = -1;
        if (myVote) {
            votedIdx = cands.findIndex(c => (typeof window.isSameMvpPlayer === 'function')
                ? window.isSameMvpPlayer(c, myVote)
                : c === myVote);
        }

        let isVoted = (votedIdx >= 0);
        let votedCand = isVoted ? cands[votedIdx] : null;
        let votedInfo = votedCand ? window.parseCandInfo(votedCand) : null;

        let slotsHtml = cands.map((cand, idx) => {
            let info = window.parseCandInfo(cand);
            let displayPos = (info.posicion && info.posicion.toLowerCase() !== 'jugador') ? info.posicion : '';
            let isThisVoted = (idx === votedIdx);
            
            let cardStateClass = '';
            
            if (isVoted) {
                if (isThisVoted) {
                    cardStateClass = 'is-voted-state';
                } else {
                    cardStateClass = 'is-dimmed-state';
                }
            }
            if (isClosed) {
                cardStateClass += ' is-closed-state';
            }

            let clickAttr = isClosed 
                ? 'onclick="return false;" style="cursor: default;" title="' + (isThisVoted ? 'Tu voto registrado' : 'Votación cerrada') + '"' 
                : `onclick="votarMvpPartido('${idPart}', '${cand.replace(/'/g, "\\'")}', ${idx}, '${encodeURIComponent(JSON.stringify(cands))}')" title="${isThisVoted ? 'Jugador votado' : 'Votar a ' + info.apodo}"`;

            const thumbStyle = (typeof window.getJugadorThumbStyle === 'function') ? window.getJugadorThumbStyle(info.dorsal) : '';

            return `
            <div class="mvp-card-slot" id="mvp-slot-${idPart}-${idx}" data-idx="${idx}" style="${cands.length === 2 ? 'max-width: 220px;' : ''}">
                <div class="mvp-card-btn ${cardStateClass}" id="mvp-cand-${idPart}-${idx}" ${clickAttr}>
                    <div class="mvp-photo-wrapper">
                        <img loading="lazy" src="${info.photoSrc}" alt="${info.apodo}" class="mvp-photo-img" style="${thumbStyle}" onerror="window.handleJugadorImgError(this, ${info.dorsal || 0}, '${info.initials}');">
                        ${info.dorsal ? `<span class="mvp-dorsal-tag">#${info.dorsal}</span>` : ''}
                    </div>
                    <div class="mvp-name-label" title="${info.nombre || info.apodo}">${info.apodo}</div>
                    ${info.nombre && info.nombre.toLowerCase() !== info.apodo.toLowerCase() ? `<div style="font-size:0.67rem; color:var(--text-muted); text-align:center; line-height:1.2; word-break:normal; overflow-wrap:normal; width:100%; box-sizing:border-box; padding:0 8px; font-weight:600;">${info.nombre}</div>` : ''}
                    ${displayPos ? `<div class="mvp-sub-label">${displayPos}</div>` : ''}
                    ${isThisVoted ? '<span class="mvp-voted-badge">TU MVP VALCYL</span>' : (isClosed && !isVoted ? '<span class="mvp-voted-badge" style="background: rgba(255,255,255,0.15); color: #ccc; border: 1px solid rgba(255,255,255,0.25);">NOMINADO</span>' : '')}
                </div>
            </div>`;
        }).join('');

        let headerText = '⭐ Elige al MVP VALCYL del Partido';
        if (isClosed) {
            headerText = isVoted ? '🔒 Votación Cerrada · Tu Elección' : '🔒 Votación Cerrada · Nominados';
        } else if (isVoted) {
            headerText = '✨ Tu Voto para el MVP VALCYL';
        }

        const shareBtnIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/></svg>`;
        const makePanelShareBtn = (label) => `
            <button type="button" onclick="window.abrirModalCompartirMVP('${idPart}')" title="${label}" aria-label="${label}" style="background: rgba(212,175,55,0.18); border: 1px solid var(--secondary-color); color: var(--secondary-color); border-radius: 8px; width: 34px; height: 34px; min-width: 34px; padding: 0; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; transition: all 0.2s ease;">
                ${shareBtnIconSvg}
            </button>`;

        let bottomPanelHtml = '';
        if (isClosed) {
            if (isVoted) {
                bottomPanelHtml = `
                <div class="mvp-bottom-confirmation-panel is-visible" id="mvp-panel-${idPart}" style="background: rgba(212, 175, 55, 0.08); border-color: rgba(212, 175, 55, 0.3);">
                    <div style="display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1;">
                        <div style="font-size: 1.3rem; flex-shrink: 0;">🔒</div>
                        <div style="min-width: 0; flex: 1;">
                            <div style="font-size: 0.68rem; font-weight: 800; color: var(--secondary-color); text-transform: uppercase; letter-spacing: 0.5px;">
                                VOTACIÓN CERRADA · TU VOTO REGISTRADO
                            </div>
                            <div id="mvp-panel-text-${idPart}" style="font-size: 0.88rem; font-weight: 800; color: #fff; line-height: 1.25; word-break: break-word;">
                                ${votedInfo ? `${votedInfo.dorsal ? '#' + votedInfo.dorsal + ' ' : ''}${votedInfo.apodo && votedInfo.nombre && votedInfo.apodo.toLowerCase() !== votedInfo.nombre.toLowerCase() ? `${votedInfo.apodo} - ${votedInfo.nombre}` : (votedInfo.nombre || votedInfo.apodo)} ${votedInfo.posicion ? `(${votedInfo.posicion})` : ''}` : ''}
                            </div>
                        </div>
                    </div>
                    ${makePanelShareBtn('Compartir mi voto')}
                </div>`;
            } else {
                bottomPanelHtml = `
                <div class="mvp-bottom-confirmation-panel is-visible" id="mvp-panel-${idPart}" style="background: rgba(255, 255, 255, 0.05); border-color: rgba(255, 255, 255, 0.15);">
                    <div style="display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1;">
                        <div style="font-size: 1.2rem; flex-shrink: 0;">🔒</div>
                        <div style="min-width: 0; flex: 1;">
                            <div style="font-size: 0.68rem; font-weight: 800; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px;">
                                PLAZO DE VOTACIÓN FINALIZADO
                            </div>
                            <div style="font-size: 0.82rem; font-weight: 700; color: #ddd; line-height: 1.25;">
                                Las votaciones para este partido han concluido.
                            </div>
                        </div>
                    </div>
                    ${makePanelShareBtn('Compartir')}
                </div>`;
            }
        } else {
            bottomPanelHtml = `
            <div class="mvp-bottom-confirmation-panel ${isVoted ? 'is-visible' : ''}" id="mvp-panel-${idPart}">
                <div style="display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1;">
                    <div style="font-size: 1.3rem; flex-shrink: 0;">🏆</div>
                    <div style="min-width: 0; flex: 1;">
                        <div style="font-size: 0.68rem; font-weight: 800; color: var(--secondary-color); text-transform: uppercase; letter-spacing: 0.5px;">
                            HAS VOTADO POR (MVP VALCYL)
                        </div>
                        <div id="mvp-panel-text-${idPart}" style="font-size: 0.88rem; font-weight: 800; color: #fff; line-height: 1.25; word-break: break-word;">
                            ${votedInfo ? `${votedInfo.dorsal ? '#' + votedInfo.dorsal + ' ' : ''}${votedInfo.apodo && votedInfo.nombre && votedInfo.apodo.toLowerCase() !== votedInfo.nombre.toLowerCase() ? `${votedInfo.apodo} - ${votedInfo.nombre}` : (votedInfo.nombre || votedInfo.apodo)} ${votedInfo.posicion ? `(${votedInfo.posicion})` : ''}` : ''}
                        </div>
                    </div>
                </div>
                ${makePanelShareBtn('Compartir mi voto')}
            </div>`;
        }

        let provisionalBanner = '';
        if (window.appData && (window.appData.es_provisional || window.appData.verificado === 'PENDIENTE') && !isClosed) {
            provisionalBanner = `
            <div style="background: rgba(255, 179, 0, 0.12); border: 1px dashed rgba(255, 179, 0, 0.4); border-radius: 8px; padding: 6px 10px; margin-bottom: 10px; font-size: 0.72rem; color: #ffca28; text-align: center; font-weight: 600;">
                ⏳ Tu cuenta está en revisión. La votación de MVP se activará en cuanto el administrador la apruebe.
            </div>`;
        }

        return `
        <div style="background: linear-gradient(180deg, rgba(37, 11, 54, 0.45) 0%, rgba(20, 6, 30, 0.6) 100%); border: 1.5px solid rgba(212, 175, 55, 0.35); border-radius: 14px; padding: 12px 12px; box-shadow: 0 4px 16px rgba(0,0,0,0.3); position:relative;">
            <div style="font-size:0.75rem; font-weight:900; color:var(--secondary-color); text-transform:uppercase; letter-spacing:0.6px; margin-bottom:12px; display:flex; align-items:center; justify-content:center; gap:6px; flex-wrap:wrap;">
                <span id="mvp-header-${idPart}">${headerText}</span>
                <button type="button" onclick="window.mostrarInfoBonusMvp(event)" title="Información sobre la bonificación de puntos por MVP y elección" style="background: rgba(212,175,55,0.18); border: 1px solid var(--secondary-color); color: var(--secondary-color); width: 18px; height: 18px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 0.68rem; font-weight: 900; cursor: pointer; padding: 0; line-height: 1;">
                    ?
                </button>
                <button type="button" onclick="window.abrirModalCompartirMVP('${idPart}')" title="Compartir MVP VALCYL" aria-label="Compartir MVP VALCYL" style="background: rgba(212,175,55,0.18); border: 1px solid var(--secondary-color); color: var(--secondary-color); border-radius: 50%; width: 22px; height: 22px; padding: 0; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; margin-left: 2px; transition: all 0.2s ease;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/></svg>
                </button>
            </div>
            ${provisionalBanner}
            <div class="mvp-candidates-grid" id="mvp-grid-${idPart}" style="${cands.length === 2 ? 'justify-content: center; gap: 16px;' : ''}">
                ${slotsHtml}
            </div>
            ${bottomPanelHtml}
        </div>`;
    };

    window.mostrarInfoBonusMvp = function(e) {
        if (e) e.stopPropagation();
        const data = getShareSourceData();
        let pctMvpVal = (data.reglas && data.reglas.pct_mvp !== undefined) ? data.reglas.pct_mvp : 10;
        const elMvpPctModal = document.getElementById('infoMvpBonusPct');
        if (elMvpPctModal) elMvpPctModal.innerText = `+${pctMvpVal}%`;
        const elMvpEjemploModal = document.getElementById('infoMvpBonusEjemplo');
        if (elMvpEjemploModal) {
            let bonusEj = Math.ceil(12 * (pctMvpVal / 100));
            elMvpEjemploModal.innerHTML = `El cálculo se redondea siempre hacia arriba. Por ejemplo, si logras 12 puntos y aciertas el MVP, ganas <b>+${bonusEj} pts extra</b> (total ${12 + bonusEj} pts).`;
        }
        const m = document.getElementById('infoMvpBonusModal');
        if (m) m.style.display = 'flex';
    };

    window._mvpVoteCooldowns = window._mvpVoteCooldowns || {};

    window.votarMvpPartido = function(idPart, jugador, selectedIdx, candsEncoded) {
        if(window.isGuestMode) { alert("Modo invitado. Inicia sesión para votar."); return; }
        if(!currentUser) { alert("Tu sesión ha expirado."); window.location.reload(); return; }
        if(!idPart || !jugador) return;

        // Comprobar si el usuario es provisional / pendiente de aprobación
        if (window.appData && (window.appData.es_provisional || window.appData.verificado === 'PENDIENTE')) {
            if (typeof mostrarToast === 'function') {
                mostrarToast("⏳ Tu cuenta aún está en revisión. Podrás votar al MVP una vez aprobada.", 4000);
            } else {
                alert("⏳ Tu cuenta aún está en revisión por el administrador. Podrás votar al MVP una vez aprobada.");
            }
            return;
        }

        // Comprobar si la votación para este partido está cerrada
        let pMatch = null;
        if (window.appData && Array.isArray(window.appData.equipos)) pMatch = window.appData.equipos.find(p => p.id_partido === idPart);
        if (!pMatch && window.appData && Array.isArray(window.appData.todos_partidos)) pMatch = window.appData.todos_partidos.find(p => p.id_partido === idPart);
        if (pMatch) {
            let cierreTs = pMatch.mvp_cierre_votacion_ts ? parseInt(pMatch.mvp_cierre_votacion_ts) : 0;
            let pubTs = pMatch.mvp_publicacion_ts ? parseInt(pMatch.mvp_publicacion_ts) : 0;
            if (!cierreTs && pubTs > 0) {
                let d = new Date(pubTs);
                if (d.getHours() === 12) cierreTs = pubTs;
                else { let d12 = new Date(pubTs); d12.setHours(12, 0, 0, 0); cierreTs = d12.getTime(); }
            }
            if ((cierreTs > 0 && Date.now() >= cierreTs) || (pMatch.mvp_oficial && (pubTs <= 0 || Date.now() >= pubTs))) {
                if (typeof mostrarToast === 'function') mostrarToast("Las votaciones para el MVP ya están cerradas.");
                return;
            }
        }

        // Si ya ha votado a este mismo jugador, no hacer nada
        if (window.appData && window.appData.mvp_votos && window.appData.mvp_votos[idPart] === jugador) {
            return;
        }

        // Cooldown de 5 segundos entre cambios de voto por partido para evitar spam
        const now = Date.now();
        const lastVoteTime = window._mvpVoteCooldowns[idPart] || 0;
        const cooldownRemaining = Math.ceil((5000 - (now - lastVoteTime)) / 1000);
        if (cooldownRemaining > 0) {
            if (typeof mostrarToast === 'function') {
                mostrarToast(`Espera ${cooldownRemaining}s para volver a cambiar tu voto`, 2500);
            }
            return;
        }
        window._mvpVoteCooldowns[idPart] = now;
        if (typeof window.vcvHaptic === 'function') window.vcvHaptic('vote');

        let cands = [];
        try { cands = JSON.parse(decodeURIComponent(candsEncoded)); } catch(e) {}

        const info = (typeof window.parseCandInfo === 'function') ? window.parseCandInfo(jugador) : { apodo: jugador };

        const widget = document.getElementById('mvp-widget-' + idPart);
        if (widget) {
            const allCards = widget.querySelectorAll('.mvp-card-btn');
            allCards.forEach((c, idx) => {
                let badge = c.querySelector('.mvp-voted-badge');
                if (idx !== selectedIdx) {
                    c.classList.remove('is-voted-state');
                    c.classList.add('is-dimmed-state');
                    if (badge) badge.remove();
                } else {
                    c.classList.remove('is-dimmed-state');
                    c.classList.add('is-voted-state');
                    if (!badge) {
                        const newBadge = document.createElement('span');
                        newBadge.className = 'mvp-voted-badge';
                        newBadge.innerText = 'TU MVP VALCYL';
                        c.appendChild(newBadge);
                    }
                }
            });
            
            const header = document.getElementById(`mvp-header-${idPart}`);
            if (header) header.innerText = '✨ Tu Voto para el MVP VALCYL';

            const panel = document.getElementById(`mvp-panel-${idPart}`);
            const panelText = document.getElementById(`mvp-panel-text-${idPart}`);
            if (panel && panelText) {
                panelText.innerText = `${info.dorsal ? '#' + info.dorsal + ' ' : ''}${info.apodo && info.nombre && info.apodo.toLowerCase() !== info.nombre.toLowerCase() ? `${info.apodo} - ${info.nombre}` : (info.nombre || info.apodo)} ${info.posicion ? `(${info.posicion})` : ''}`;
                panel.classList.add('is-visible');
            }
        }

        if(!window.appData) window.appData = {};
        if(!window.appData.mvp_votos) window.appData.mvp_votos = {};
        window.appData.mvp_votos[idPart] = jugador;

        fetchSeguro(scriptURL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'vote_mvp',
                usuario: currentUser,
                password: currentPassword,
                id_partido: idPart,
                jugador: jugador
            }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        })
        .then(res => res.json())
        .then(data => {
            if(data && data.status === 'success') {
                if (typeof window.vcvHaptic === 'function') window.vcvHaptic('success');
                mostrarToast("¡Voto MVP registrado!");
            } else if (data && data.status === 'error') {
                mostrarToast(data.message || "Las votaciones para el MVP ya están cerradas.");
                if (window.appData && window.appData.mvp_votos) {
                    delete window.appData.mvp_votos[idPart];
                }
                if (typeof window.renderCarteleraHTML === 'function') {
                    window.renderCarteleraHTML(window.appData);
                }
            } else {
                mostrarToast("¡Voto MVP registrado (modo pruebas)!");
            }
        })
        .catch(err => {
            mostrarToast("¡Voto MVP registrado localmente (modo pruebas)!");
        });
    };

    (function() {
        const masterFaq = document.getElementById('masterFaq');
        if(masterFaq) {
            masterFaq.addEventListener('toggle', function(e) {
                if(this.open) {
                    setTimeout(() => {
                        this.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }, 150);
                }
            });
        }
    })();

    
    
    

window.updateProgressBar = function() {
        if(!window.appData) return;
        let totalOpen = 0;
        let predictedOpen = 0;
        if(window.appData.equipos) {
            window.appData.equipos.forEach(eq => {
                if(eq.estado === "ABIERTO" && eq.visibilidad === "MOSTRAR" && eq.permitido) {
                    totalOpen++;
                    let savedVal = (window.appData.predicciones_usuario && window.appData.predicciones_usuario[eq.id_partido]) ? window.appData.predicciones_usuario[eq.id_partido] : null;
                    let hasSaved = (savedVal && savedVal.sets);
                    
                    let elSet = document.getElementById(`e${eq.id_partido}_sets`);
                    let hasInput = elSet && elSet.value.trim() !== "";
                    
                    if(hasSaved || hasInput) predictedOpen++;
                }
            });
        }
        let porcentaje = totalOpen > 0 ? Math.round((predictedOpen / totalOpen) * 100) : 100;
        let bar = document.getElementById('user-progress-bar');
        let lbl = document.getElementById('user-progress-label');
        if(bar) bar.style.width = porcentaje + '%';
        if(lbl) lbl.innerText = porcentaje + '% Listo';
    };
    
    // Alias for the scattered calls
    function updateProgressBar() {
        window.updateProgressBar();
    }
    
    // --- CATEGORY FILTER LOGIC ---
    window.updateCategoryFilter = function() {
        const contenedor = document.getElementById('contenedorPartidos');
        const wrapper = document.getElementById('categoryFilterWrapper');
        if(!contenedor || !wrapper) return;
            // Find all match cards (v2 and guest)
            const cards = contenedor.querySelectorAll('.vcv-card-v2, .card.mb-3');
            let categories = new Set();
            let totalCount = 0;
            
            cards.forEach(card => {
                const catAttr = card.getAttribute('data-category');
                if(catAttr) {
                    let cat = catAttr.trim().toUpperCase();
                    card._normalizedCat = cat;
                    categories.add(cat);
                    totalCount++;
                }
            });

            if(categories.size <= 1) {
                wrapper.innerHTML = ''; // No need for filter if 0 or 1 category
                wrapper.style.display = 'none';
                return;
            }

            // Build buttons
            let html = `<button type="button" class="cat-filter-btn active" data-filter="all">Todos (${totalCount})</button>`;
            
            Array.from(categories).sort().forEach(cat => {
                // Count how many matches in this category
                let count = Array.from(cards).filter(c => c._normalizedCat === cat).length;
                
                // Format category name nicely (e.g. "Superliga Masc 2")
                // Fallback title case for unknown categories
                let displayName = cat.replace(/_/g, ' ').toLowerCase().split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
                
                if(cat === "SM2") displayName = "Superliga Masc. 2";
                else if(cat === "1DIV_MASC") displayName = "1ª Masc";
                else if(cat === "1DIV_FEM") displayName = "1ª Fem";
                else if(cat === "2DIV_MASC") displayName = "2ª Masc";
                else if(cat === "2DIV_FEM") displayName = "2ª Fem";
                else if(cat === "JUNIOR_MASC") displayName = "Junior Masc";
                else if(cat === "JUNIOR_FEM") displayName = "Junior Fem";
                else if(cat === "JUV_MASC") displayName = "Juv Masc";
                else if(cat === "JUV_FEM") displayName = "Juv Fem";
                else if(cat === "CAD_MASC") displayName = "Cad Masc";
                else if(cat === "CAD_FEM") displayName = "Cad Fem";
                
                html += `<button type="button" class="cat-filter-btn" data-filter="${cat}">${displayName} (${count})</button>`;
            });

            wrapper.innerHTML = html;
            wrapper.style.display = 'flex';

            // Add click listeners
            const btns = wrapper.querySelectorAll('.cat-filter-btn');
            btns.forEach(btn => {
                btn.addEventListener('click', function() {
                    // Update active class
                    btns.forEach(b => b.classList.remove('active'));
                    this.classList.add('active');

                    const filter = this.getAttribute('data-filter');
                    
                    // Filter cards
                    cards.forEach(card => {
                        if(filter === 'all' || card._normalizedCat === filter) {
                            card.classList.remove('is-hidden');
                            card.style.removeProperty('display');
                        } else {
                            card.classList.add('is-hidden');
                            card.style.setProperty('display', 'none', 'important');
                        }
                    });
                });
            });
        }

        


// ---------------------------------------------------
// LOGICA DE CALENDARIO
// ---------------------------------------------------



// LOGICA DE INSIGNIAS
function loadInsigniasUI() {
    if(!window.appData) return;
    
    // Mostrar solo los equipos a los que el usuario tiene permiso para apostar
    let teamsArray = window.appData.mis_equipos_siguiendo || [];

    let catMap = {};
    if (window.appData && window.appData.todos_partidos) {
        window.appData.todos_partidos.forEach(p => {
            if (p.equipo_local && p.categoria) catMap[p.equipo_local] = p.categoria;
            if (p.rival && p.categoria) catMap[p.rival] = p.categoria;
        });
    }

    let chkHtmlJug = '';
    let chkHtmlEnt = '';
    teamsArray.forEach(t => {
        let cat = catMap[t];
        let displayStr = cat ? `${t} - ${cat}` : t;
        chkHtmlJug += `<label style="display:block; font-size:0.85rem; color:var(--text-main); padding: 4px 0;"><input type="checkbox" value="${displayStr}" class="chk-jugador" style="margin-right:6px;"> ${displayStr}</label>`;
        chkHtmlEnt += `<label style="display:block; font-size:0.85rem; color:var(--text-main); padding: 4px 0;"><input type="checkbox" value="${displayStr}" class="chk-entrenador" style="margin-right:6px;"> ${displayStr}</label>`;
    });

    const divJug = document.getElementById('insJugadorList');
    const divEnt = document.getElementById('insEntrenadorList');
    if(divJug) divJug.innerHTML = chkHtmlJug;
    if(divEnt) divEnt.innerHTML = chkHtmlEnt;

    // Load current values
    let raw = window.appData.mi_insignia_raw;
    if(raw) {
        if(raw["Genero"] === "F") { document.querySelector('input[name="ins_genero"][value="F"]').checked = true; }
        
        let rawJugador = raw["Jugador de"] || "";
        let rawEntrenador = raw["Entrenador de"] || "";
        
        teamsArray.forEach(t => {
            let cat = catMap[t];
            if (cat) {
                rawJugador = rawJugador.replace(`${t}, ${cat}`, `${t} - ${cat}`);
                rawEntrenador = rawEntrenador.replace(`${t}, ${cat}`, `${t} - ${cat}`);
            }
        });

        let jTeams = rawJugador ? rawJugador.split(',').map(s => s.trim()) : [];
        let jExternos = [];
        let validJ = [];
        document.querySelectorAll('.chk-jugador').forEach(chk => {
            validJ.push(chk.value);
            if(jTeams.includes(chk.value)) chk.checked = true;
        });
        jTeams.forEach(t => { if(!validJ.includes(t) && t !== "") jExternos.push(t); });
        document.getElementById('insOtroJugador').value = jExternos.join(', ');

        let eTeams = rawEntrenador ? rawEntrenador.split(',').map(s => s.trim()) : [];
        let eExternos = [];
        let validE = [];
        document.querySelectorAll('.chk-entrenador').forEach(chk => {
            validE.push(chk.value);
            if(eTeams.includes(chk.value)) chk.checked = true;
        });
        eTeams.forEach(t => { if(!validE.includes(t) && t !== "") eExternos.push(t); });
        document.getElementById('insOtroEntrenador').value = eExternos.join(', ');

        document.getElementById('insExjugador').checked = (raw["Exjugador"] === "X");
        document.getElementById('insStaff').value = raw["Directiva / Staff"] || '';

          if(document.getElementById('insLesionado')) {
              document.getElementById('insLesionado').checked = (raw["Lesionado"] === "X");
              if(raw["Lesionado"] === "X") document.getElementById('insLesionadoDesc').style.display = 'block';
              document.getElementById('insLesionadoDesc').value = raw["Lesion_Desc"] || '';
              
              document.getElementById('insCustom').checked = (raw["Custom_Badge"] === "X");
              if(raw["Custom_Badge"] === "X") {
                  document.getElementById('insCustomContainer').style.display = 'block';
                  if(document.getElementById('btnDeleteCustom')) document.getElementById('btnDeleteCustom').style.display = 'block';
              } else {
                  if(document.getElementById('btnDeleteCustom')) document.getElementById('btnDeleteCustom').style.display = 'none';
              }
              document.getElementById('insCustomEmoji').value = raw["Custom_Emoji"] || '';
              document.getElementById('insCustomDesc').value = raw["Custom_Desc"] || '';

              
              
              if(document.getElementById('insAvatar')) {
                  document.getElementById('insAvatar').checked = (raw["Avatar"] === "X");
                  if(raw["Avatar"] === "X") {
                      document.getElementById('insAvatarContainer').style.display = 'block';
                      if(document.getElementById('btnDeleteAvatar')) document.getElementById('btnDeleteAvatar').style.display = 'block';
                  } else {
                      if(document.getElementById('btnDeleteAvatar')) document.getElementById('btnDeleteAvatar').style.display = 'none';
                  }
                  document.getElementById('insAvatarUrl').value = raw["Avatar_Url"] || '';
              }

          }

    }
}

const btnRequestInsigniasEl = document.getElementById('btnRequestInsignias');
if (btnRequestInsigniasEl) btnRequestInsigniasEl.addEventListener('click', function() {
    let btn = this;
    let msgBox = document.getElementById('msgRequestInsignias');
    
    let lastReq = localStorage.getItem('lastBadgeRequestTime');
    let now = Date.now();
    if (lastReq && (now - parseInt(lastReq)) < 60000) {
        let remaining = Math.ceil((60000 - (now - parseInt(lastReq))) / 1000);
        msgBox.style.display = "block";
        msgBox.className = "alert-box alert-error";
        msgBox.style.background = "#ffcccb";
        msgBox.style.color = "#c0392b";
        msgBox.innerText = `Por favor, espera ${remaining} segundos antes de enviar otra petición.`;
        return;
    }
    
    let gen = document.querySelector('input[name="ins_genero"]:checked').value;
    
    let jChecked = Array.from(document.querySelectorAll('.chk-jugador:checked')).map(c => c.value);
    let jOtro = document.getElementById('insOtroJugador').value.trim();
    if(jOtro) jChecked.push(jOtro);
    let finalJugadorDe = jChecked.join(', ');

    let eChecked = Array.from(document.querySelectorAll('.chk-entrenador:checked')).map(c => c.value);
    let eOtro = document.getElementById('insOtroEntrenador').value.trim();
    if(eOtro) eChecked.push(eOtro);
    let finalEntrenadorDe = eChecked.join(', ');

    let exj = document.getElementById('insExjugador').checked;
    let stf = document.getElementById('insStaff').value.trim();

      let les = document.getElementById('insLesionado').checked;
      let lesDesc = document.getElementById('insLesionadoDesc').value.trim();
      let custom = document.getElementById('insCustom').checked;
      let customEmoji = sanitizeImgUrl(document.getElementById('insCustomEmoji').value.trim());
      let customDesc = document.getElementById('insCustomDesc').value.trim();
      let avatar = document.getElementById('insAvatar') ? document.getElementById('insAvatar').checked : false;
      let avatarUrl = document.getElementById('insAvatarUrl') ? sanitizeImgUrl(document.getElementById('insAvatarUrl').value.trim()) : '';


    let payload = {
        genero: gen,
        jugador_de: finalJugadorDe,
        entrenador_de: finalEntrenadorDe,
        exjugador: exj ? 'X' : '',
        staff: stf,
        lesionado: les ? 'X' : '',
        lesionado_desc: lesDesc,
        custom: custom ? 'X' : '',
        custom_emoji: customEmoji,
        custom_desc: customDesc,
        avatar: avatar ? 'X' : '',
        avatar_url: avatarUrl
    };

    btn.disabled = true; msgBox.style.display = "none";
    localStorage.setItem('lastBadgeRequestTime', Date.now().toString());
    fetchSeguro(scriptURL, { 
        method: 'POST', 
        body: JSON.stringify({ action: 'request_badge_update', usuario: currentUser, password: currentPassword, payload: JSON.stringify(payload) }), 
        headers: { 'Content-Type': 'text/plain;charset=utf-8' } 
    }).then(res => res.json()).then(data => {
        msgBox.style.display = "block";
        if(data.status === "success") {
            msgBox.className = "alert-box alert-success"; msgBox.innerText = "¡Petición enviada! Un administrador revisará y aprobará tus nuevas insignias pronto.";
        } else {
            msgBox.className = "alert-box alert-danger"; msgBox.innerText = data.message;
        }
    }).catch(err => { msgBox.className = "alert-box alert-danger"; msgBox.innerText = "Error: " + err.message; msgBox.style.display = "block"; })
    .finally(() => { btn.disabled = false; });
});


window.seleccionarSetV2 = seleccionarSetV2;
window.sincronizarPuntosV2 = sincronizarPuntosV2;
window.actualizarEstadoEmpate = actualizarEstadoEmpate;
window.cambiarPuntosV2 = cambiarPuntosV2;
window.cambiarSignoV2 = cambiarSignoV2;
window.handleSaveOrModifyV2 = handleSaveOrModifyV2;
window.updateProgressBar = updateProgressBar;
if (typeof loadInsigniasUI === 'function') window.loadInsigniasUI = loadInsigniasUI;
