// ==================================================================
// GESTOS TÁCTILES (DRAG/SWIPE) Y PWA PROMPT
// ==================================================================


if(document.getElementById('btnAdminClearCache')){
    document.getElementById('btnAdminClearCache').addEventListener('click', function(e) {
        e.preventDefault();
        let btn = this;
        let oldHTML = btn.innerHTML;
        btn.innerHTML = '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Recalculando...';
        btn.disabled = true;
        fetchSeguro(scriptURL, { 
            method: 'POST', 
            body: JSON.stringify({ action: 'clear_cache', usuario: currentUser, password: currentPassword }), 
            headers: { 'Content-Type': 'text/plain;charset=utf-8' } 
        })
        .then(res => res.json())
        .then(data => {
            alert(data.message);
            btn.innerHTML = oldHTML;
            btn.disabled = false;
        }).catch(err => {
            alert("Error: " + err);
            btn.innerHTML = oldHTML;
            btn.disabled = false;
        });
    });
}



window.guardarAjusteLigasFreeze = async function(e) {
    if(e) e.preventDefault();
    const btn = document.getElementById('btnSaveLigasFreeze');
    const oldText = btn.innerText;
    btn.disabled = true;
    btn.innerText = "Guardando...";

    const cfg = {};
    const cbs = document.querySelectorAll('.chk-liga-freeze');
    cbs.forEach(cb => {
        cfg[cb.value] = cb.checked;
    });

    try {
        let res = await fetchSeguro(scriptURL, {
            method: 'POST',
            body: JSON.stringify({ action: 'save_ligas_config', usuario: currentUser, password: currentPassword, config: cfg }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        });
        let d = await res.json();
        alert(d.message || "Ajuste guardado");
        if(d.status === 'success') {
            setTimeout(() => window.location.reload(), 500);
        }
    } catch(err) {
        alert("Error de conexión al guardar ajuste de ligas.");
    } finally {
        btn.disabled = false;
        btn.innerText = oldText;
    }
};

window.cambiarModoCongelacion = async function(modo) {
    var txtConfirm = "¿Confirmas cambiar el modo de congelación a " + modo + "?";
    if (modo === 'UNFREEZE') txtConfirm = "¿Descongelar ahora las clasificaciones? Todo el mundo verá los puntos en directo.";
    if (modo === 'FREEZE') txtConfirm = "¿Congelar manualmente las clasificaciones ahora?";
    if (modo === 'AUTO') txtConfirm = "¿Restablecer al horario automático de fin de semana?";

    if (!confirm(txtConfirm)) return;

    var btnU = document.getElementById('btnAdminUnfreezeNow');
    var btnF = document.getElementById('btnAdminFreezeNow');
    var btnA = document.getElementById('btnAdminAutoFreeze');
    if (btnU) btnU.disabled = true;
    if (btnF) btnF.disabled = true;
    if (btnA) btnA.disabled = true;

    try {
        var res = await fetchSeguro(scriptURL, {
            method: 'POST',
            body: JSON.stringify({ action: 'set_freeze_override', usuario: currentUser, password: currentPassword, mode: modo }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        });
        var d = await res.json();
        alert(d.message || "Modo actualizado con éxito");
        if (d.status === 'success') {
            window.location.reload();
        }
    } catch(err) {
        alert("Error de conexión al cambiar el modo de congelación.");
    } finally {
        if (btnU) btnU.disabled = false;
        if (btnF) btnF.disabled = false;
        if (btnA) btnA.disabled = false;
    }
};

window.aplicarIndicesBD = async function(e) {
    if (e) e.preventDefault();
    var btn = document.getElementById('btnApplyDbIndexes');
    var status = document.getElementById('adminDbIndexesStatus');
    var oldText = btn ? btn.innerText : '';
    if (btn) { btn.disabled = true; btn.innerText = '⏳ Aplicando...'; }
    if (status) status.innerHTML = '<span style="color:#e67e22; font-weight:600;">⏳ Creando y optimizando índices en Cloudflare D1...</span>';
    try {
        var res = await fetchSeguro(scriptURL, {
            method: 'POST',
            body: JSON.stringify({ action: 'apply_indexes', usuario: currentUser, password: currentPassword }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        });
        var d = await res.json();
        if (d.status === 'success') {
            if (status) status.innerHTML = '<span style="color:#27ae60; font-weight:bold;">✅ ' + (d.message || '¡Índices aplicados correctamente en D1!') + '</span>';
        } else {
            if (status) status.innerHTML = '<span style="color:#e74c3c;">❌ ' + (d.message || 'Error al aplicar índices.') + '</span>';
        }
    } catch(err) {
        if (status) status.innerHTML = '<span style="color:#e74c3c;">❌ Error de conexión: ' + err.message + '</span>';
    } finally {
        if (btn) { btn.disabled = false; btn.innerText = oldText; }
    }
};

// --- SOPORTE DE DESPLAZAMIENTO HORIZONTAL EN PC (RUEDA DEL RATÓN + CLICK & DRAG + DIFUMINADO) ---
(function() {
    let activeDragSlider = null;
    let dragStartX = 0;
    let dragInitialScroll = 0;
    let didDrag = false;

    function getSlider(target) {
        if (!target || !target.closest) return null;
        return target.closest('.category-filter-strip, #league-slider-container, .horizontal-drag-scroll, .ranking-badges-wrap, .user-badges-scroll-track');
    }

    function updateBadgeScrollFade(el) {
        if (!el) return;
        const scrollWidth = el.scrollWidth;
        const clientWidth = el.clientWidth;
        const scrollLeft = el.scrollLeft;

        if (clientWidth === 0 || scrollWidth <= clientWidth + 2) {
            el.style.maskImage = 'none';
            el.style.webkitMaskImage = 'none';
            return;
        }

        const isRanking = el.classList.contains('ranking-badges-wrap');
        const fadePx = isRanking ? '14px' : '22px';
        const atStart = scrollLeft <= 2;
        const atEnd = Math.ceil(scrollLeft + clientWidth) >= scrollWidth - 2;

        if (atStart && !atEnd) {
            const m = 'linear-gradient(to right, black calc(100% - ' + fadePx + '), transparent 100%)';
            el.style.maskImage = m;
            el.style.webkitMaskImage = m;
        } else if (atEnd && !atStart) {
            const m = 'linear-gradient(to right, transparent 0%, black ' + fadePx + ', black 100%)';
            el.style.maskImage = m;
            el.style.webkitMaskImage = m;
        } else if (!atStart && !atEnd) {
            const m = 'linear-gradient(to right, transparent 0%, black ' + fadePx + ', black calc(100% - ' + fadePx + '), transparent 100%)';
            el.style.maskImage = m;
            el.style.webkitMaskImage = m;
        } else {
            el.style.maskImage = 'none';
            el.style.webkitMaskImage = 'none';
        }
    }

    function updateAllBadgeScrollFades() {
        const list = document.querySelectorAll('.ranking-badges-wrap, .user-badges-scroll-track, .horizontal-drag-scroll');
        list.forEach(updateBadgeScrollFade);
    }

    window.updateBadgeScrollFade = updateBadgeScrollFade;
    window.updateAllBadgeScrollFades = updateAllBadgeScrollFades;

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver((entries) => {
            for (let entry of entries) {
                if (entry.target) updateBadgeScrollFade(entry.target);
            }
        });
    }

    window.observeBadgeScrollContainers = function() {
        if (!resizeObserver) return;
        document.querySelectorAll('.ranking-badges-wrap, .user-badges-scroll-track').forEach(el => {
            try { resizeObserver.observe(el); } catch(e) {}
        });
    };

    // 1. Rueda del ratón horizontal
    window.addEventListener('wheel', function(e) {
        const slider = getSlider(e.target);
        if (slider && slider.scrollWidth > slider.clientWidth) {
            // Si la rueda se mueve en vertical y no en horizontal
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                e.preventDefault();
                slider.scrollLeft += e.deltaY;
                updateBadgeScrollFade(slider);
            }
        }
    }, { passive: false });

    // 2. Click & Drag (Arrastrar con el cursor)
    window.addEventListener('mousedown', function(e) {
        if (e.button !== 0) return; // Solo clic izquierdo
        const slider = getSlider(e.target);
        if (slider && slider.scrollWidth > slider.clientWidth) {
            activeDragSlider = slider;
            didDrag = false;
            dragStartX = e.pageX;
            dragInitialScroll = slider.scrollLeft;
            slider.classList.add('is-dragging');
        }
    });

    window.addEventListener('mousemove', function(e) {
        if (!activeDragSlider) return;
        const walk = e.pageX - dragStartX;
        if (Math.abs(walk) > 10) {
            didDrag = true;
        }
        activeDragSlider.scrollLeft = dragInitialScroll - walk;
        updateBadgeScrollFade(activeDragSlider);
    });

    window.addEventListener('mouseup', function() {
        if (activeDragSlider) {
            activeDragSlider.classList.remove('is-dragging');
            activeDragSlider = null;
            setTimeout(function() { didDrag = false; }, 60);
        }
    });

    // 3. Prevenir clic accidental en botones si el usuario ha arrastrado
    window.addEventListener('click', function(e) {
        if (didDrag) {
            e.preventDefault();
            e.stopImmediatePropagation();
        }
    }, true);

    // 4. Escuchar evento scroll para actualizar difuminados en tiempo real (móvil y PC)
    window.addEventListener('scroll', function(e) {
        if (e.target && e.target.classList && (
            e.target.classList.contains('ranking-badges-wrap') ||
            e.target.classList.contains('user-badges-scroll-track') ||
            e.target.classList.contains('horizontal-drag-scroll')
        )) {
            updateBadgeScrollFade(e.target);
        }
    }, true);

    window.addEventListener('resize', updateAllBadgeScrollFades);
    window.addEventListener('orientationchange', updateAllBadgeScrollFades);
})();


// ==================================================================
// APPLE LIQUID GLASS FLOATING BOTTOM NAV + DESLIZAMIENTO TÁCTIL
// ==================================================================
(function initLiquidGlassBottomNav() {
    function setup() {
        const nav = document.getElementById('bottomNavV2');
        if (!nav || nav.dataset.liquidReady === '1') return;
        nav.dataset.liquidReady = '1';

        let pill = document.getElementById('vcvNavLiquidPill');
        if (!pill) {
            pill = document.createElement('div');
            pill.id = 'vcvNavLiquidPill';
            pill.className = 'vcv-nav-liquid-pill';
            nav.insertBefore(pill, nav.firstChild);
        }

        const getVisibleItems = () => Array.from(nav.querySelectorAll('.nav-item-v2')).filter(el => el.offsetParent !== null);

        const movePillTo = (item, scaleY = 1) => {
            if (!item || item.offsetParent === null) return;
            const navRect = nav.getBoundingClientRect();
            const itemRect = item.getBoundingClientRect();
            if (!navRect.width || !itemRect.width) return;
            const x = itemRect.left - navRect.left;
            pill.style.width = `${itemRect.width}px`;
            pill.style.transform = `translate3d(${x}px, 0, 0) scale(${scaleY === 1 ? 1 : 1.05}, ${scaleY})`;
            pill.style.opacity = '1';
        };

        const syncToActive = () => {
            const active = nav.querySelector('.nav-item-v2.active');
            if (active && active.offsetParent !== null) {
                movePillTo(active, 1);
            }
        };

        // Observar cambios de pestaña activa o visibilidad (invitado/normal)
        const mo = new MutationObserver(() => {
            if (!isDragging) requestAnimationFrame(syncToActive);
        });
        mo.observe(nav, { subtree: true, attributes: true, attributeFilter: ['class', 'style'] });

        // Observar el contenedor padre (#bottomNavWrapperV2) para cuando pasa de display:none a visible tras el login
        const wrapper = document.getElementById('bottomNavWrapperV2');
        if (wrapper) {
            const moWrap = new MutationObserver(() => {
                requestAnimationFrame(() => {
                    syncToActive();
                    setTimeout(syncToActive, 60);
                });
            });
            moWrap.observe(wrapper, { attributes: true, attributeFilter: ['style', 'class'] });
        }

        // ResizeObserver: en cuanto el dock tenga tamaño real (>0px), posicionar la lente al instante
        if (typeof ResizeObserver !== 'undefined') {
            const ro = new ResizeObserver(() => {
                if (!isDragging) requestAnimationFrame(syncToActive);
            });
            ro.observe(nav);
        }

        window.syncNavLiquidPill = syncToActive;

        let isDragging = false;
        let hasMoved = false;
        let startX = 0;
        let activePointerId = null;
        let hoveredItem = null;
        let pillWidth = 68;

        const clearHover = () => {
            nav.querySelectorAll('.is-liquid-hover').forEach(el => el.classList.remove('is-liquid-hover'));
        };

        const findClosestItem = (clientX) => {
            const items = getVisibleItems();
            let best = null;
            let bestDist = Infinity;
            for (const el of items) {
                const r = el.getBoundingClientRect();
                const center = r.left + r.width / 2;
                const d = Math.abs(clientX - center);
                if (d < bestDist) {
                    bestDist = d;
                    best = el;
                }
            }
            return best;
        };

        const positionPillAtPointer = (clientX) => {
            const navRect = nav.getBoundingClientRect();
            const pad = 6;
            const maxX = Math.max(pad, navRect.width - pillWidth - pad);
            let x = clientX - navRect.left - pillWidth / 2;
            x = Math.max(pad, Math.min(maxX, x));
            pill.style.width = `${pillWidth}px`;
            pill.style.transform = `translate3d(${x}px, 0, 0) scale(1.06, 1.09)`;
            pill.style.opacity = '1';
        };

        nav.addEventListener('pointerdown', (e) => {
            const items = getVisibleItems();
            if (items.length === 0) return;
            isDragging = true;
            hasMoved = false;
            startX = e.clientX;
            activePointerId = e.pointerId;
            const cur = nav.querySelector('.nav-item-v2.active') || items[0];
            pillWidth = cur ? cur.getBoundingClientRect().width : 68;
            hoveredItem = findClosestItem(e.clientX);
        });

        nav.addEventListener('pointermove', (e) => {
            if (!isDragging || e.pointerId !== activePointerId) return;
            if (!hasMoved && Math.abs(e.clientX - startX) > 6) {
                hasMoved = true;
                nav.classList.add('is-liquid-dragging');
                try { nav.setPointerCapture(e.pointerId); } catch (_) {}
            }
            if (!hasMoved) return;
            positionPillAtPointer(e.clientX);
            const target = findClosestItem(e.clientX);
            if (target && target !== hoveredItem) {
                clearHover();
                hoveredItem = target;
                target.classList.add('is-liquid-hover');
                if (typeof window.vcvHaptic === 'function') window.vcvHaptic('tick');
            }
        });

        const endDrag = (e) => {
            if (!isDragging || (activePointerId !== null && e.pointerId !== activePointerId)) return;
            const didSlide = hasMoved;
            const target = hoveredItem || findClosestItem(e.clientX);
            isDragging = false;
            hasMoved = false;
            activePointerId = null;
            hoveredItem = null;
            nav.classList.remove('is-liquid-dragging');
            clearHover();
            if (didSlide && target) {
                movePillTo(target, 1);
                if (!target.classList.contains('active')) {
                    target.click();
                }
            } else {
                requestAnimationFrame(syncToActive);
            }
        };

        nav.addEventListener('pointerup', endDrag);
        nav.addEventListener('pointercancel', endDrag);
        window.addEventListener('resize', () => requestAnimationFrame(syncToActive));
        window.addEventListener('orientationchange', () => setTimeout(syncToActive, 120));

        // Sincronización inicial (también cuando #bottomNavWrapperV2 pase de display:none a visible)
        setTimeout(syncToActive, 80);
        setTimeout(syncToActive, 350);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', setup);
    } else {
        setup();
    }
})();
