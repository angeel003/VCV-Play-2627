// ============================================================================
// SHARED UTILITIES FOR CLOUDFLARE PAGES FUNCTIONS
// ============================================================================

export function jsonResponse(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            "Content-Type": "application/json;charset=utf-8",
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type",
            "Cache-Control": "no-store"
        }
    });
}

export function getMadridTimestamp(year, month, day, hour, minute) {
    const d = new Date(Date.UTC(year, month, day, hour, minute));
    const formatter = new Intl.DateTimeFormat('en-GB', { 
        timeZone: 'Europe/Madrid', 
        year: 'numeric', month: '2-digit', day: '2-digit', 
        hour: '2-digit', minute: '2-digit', second: '2-digit', 
        hour12: false 
    });
    const formatted = formatter.format(d);
    const match = formatted.match(/(\d\d)\/(\d\d)\/(\d{4}), (\d\d):(\d\d):(\d\d)/);
    if (!match) return d.getTime();
    const diffMs = Date.UTC(parseInt(match[3]), parseInt(match[2])-1, parseInt(match[1]), parseInt(match[4])) - Date.UTC(year, month, day, hour);
    return d.getTime() - diffMs;
}

export function formatTsToMadridStr(ts) {
    if (!ts || isNaN(ts)) return 'Sin fecha';
    const d = new Date(Number(ts));
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Madrid',
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hour12: false
    }).formatToParts(d);
    const get = (t) => (parts.find(p => p.type === t) || {}).value || '';
    const hh = get('hour') === '24' ? '00' : get('hour');
    return `${get('day')}/${get('month')}/${get('year')} ${hh}:${get('minute')}`;
}

export function formatMadridClock(ts, prefix = '') {
    if (!ts || isNaN(Number(ts)) || Number(ts) <= 0) return '';
    try {
        const hhmm = new Date(Number(ts)).toLocaleTimeString('es-ES', {
            timeZone: 'Europe/Madrid',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false
        });
        return prefix ? `${prefix}${hhmm}` : hhmm;
    } catch (e) {
        return '';
    }
}

export async function hashPassword(password) {
    if (!password) return "";
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const saltHex = Array.from(salt).map(b => b.toString(16).padStart(2, '0')).join('');
    const encoder = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
        'raw', encoder.encode(password), { name: 'PBKDF2' }, false, ['deriveBits']
    );
    const derivedBits = await crypto.subtle.deriveBits(
        { name: 'PBKDF2', salt: salt, iterations: 100000, hash: 'SHA-256' },
        keyMaterial, 256
    );
    const hashHex = Array.from(new Uint8Array(derivedBits)).map(b => b.toString(16).padStart(2, '0')).join('');
    return 'v1$' + saltHex + '$' + hashHex;
}

export async function verifyPasswordHash(password, storedHash) {
    if (!password || !storedHash) return false;
    const parts = storedHash.split('$');
    if (parts.length !== 3 || parts[0] !== 'v1') return false;
    const saltHex = parts[1];
    const expectedHashHex = parts[2];
    const saltBytes = new Uint8Array(saltHex.match(/.{1,2}/g).map(byte => parseInt(byte, 16)));
    const encoder = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
        'raw', encoder.encode(password), { name: 'PBKDF2' }, false, ['deriveBits']
    );
    const derivedBits = await crypto.subtle.deriveBits(
        { name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' },
        keyMaterial, 256
    );
    const derivedHex = Array.from(new Uint8Array(derivedBits)).map(b => b.toString(16).padStart(2, '0')).join('');
    return derivedHex === expectedHashHex;
}

export async function flushBatch(db, stmts, chunkSize = 50) {
    if (!stmts || stmts.length === 0) return;
    if (stmts.length === 1) {
        await stmts[0].run();
        return;
    }
    for (let i = 0; i < stmts.length; i += chunkSize) {
        await db.batch(stmts.slice(i, i + chunkSize));
    }
}

export function runInBg(context, promise) {
    const p = Promise.resolve(promise).catch(e => console.warn("BG task error:", e));
    if (context && typeof context.waitUntil === 'function') {
        context.waitUntil(p);
    }
    return p;
}

export function isSchemaMissingErr(err) {
    return /no such (column|table)|has no column/i.test(String(err && err.message || err || ''));
}

export async function runInChunks(items, chunkSize, fn) {
    const out = [];
    for (let i = 0; i < items.length; i += chunkSize) {
        const chunk = items.slice(i, i + chunkSize);
        const settled = await Promise.allSettled(chunk.map(fn));
        out.push(...settled);
    }
    return out;
}

export function parseReglasPuntuacion(regRows) {
    let ptsSets = 5, ptsGanador = 3, ptsDiffExacta = 2, maxDistancia = 10, pctMvp = 10;
    let hasMvpRuleInDb = false;
    for (const r of regRows || []) {
        const reg = (r.Regla || "").toLowerCase();
        const rawNum = parseFloat(String(r.Puntos !== undefined && r.Puntos !== null ? r.Puntos : "").replace(',', '.'));
        if (!Number.isFinite(rawNum)) continue;
        if (reg.includes("sets")) ptsSets = Math.round(rawNum);
        else if (reg.includes("ganador")) ptsGanador = Math.round(rawNum);
        else if (reg.includes("exacta")) ptsDiffExacta = Math.round(rawNum);
        else if (reg.includes("distancia") || reg.includes("max")) maxDistancia = Math.round(rawNum);
        else if (reg.includes("mvp")) {
            pctMvp = rawNum;
            hasMvpRuleInDb = true;
        }
    }
    const rulesCacheSig = `${ptsSets}|${ptsGanador}|${ptsDiffExacta}|${maxDistancia}|${pctMvp}`;
    return { ptsSets, ptsGanador, ptsDiffExacta, maxDistancia, pctMvp, hasMvpRuleInDb, rulesCacheSig };
}

export async function isModoMantenimientoActivo(db) {
    try {
        const row = await db.prepare("SELECT valor FROM Cache_App WHERE clave = 'MODO_MANTENIMIENTO'").first();
        if (!row) {
            await db.prepare("INSERT OR REPLACE INTO Cache_App (clave, valor, timestamp) VALUES ('MODO_MANTENIMIENTO', '1', ?)")
                .bind(Date.now()).run();
            return true;
        }
        return row.valor === '1';
    } catch(e) {
        try {
            await db.prepare('CREATE TABLE IF NOT EXISTS "Cache_App" ("clave" TEXT PRIMARY KEY, "valor" TEXT, "timestamp" INTEGER)').run();
            const rowRetry = await db.prepare("SELECT valor FROM Cache_App WHERE clave = 'MODO_MANTENIMIENTO'").first();
            if (!rowRetry) {
                await db.prepare("INSERT OR REPLACE INTO Cache_App (clave, valor, timestamp) VALUES ('MODO_MANTENIMIENTO', '1', ?)")
                    .bind(Date.now()).run();
                return true;
            }
            return rowRetry.valor === '1';
        } catch(e2) {
            console.error("Error comprobando modo mantenimiento:", e2);
            return true;
        }
    }
}

async function fetchWithTimeout(url, options = {}, defaultHeaders = {}) {
    const { timeoutMs = 10000, headers = {}, ...rest } = options;
    const controller = new AbortController();
    const timer = timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
        const res = await fetch(url, {
            headers: { 'User-Agent': 'Mozilla/5.0 (VCV-Play/Official-Checker)', ...defaultHeaders, ...headers },
            signal: controller.signal,
            ...rest
        });
        if (!res.ok) throw new Error(`HTTP ${res.status} al consultar ${url}`);
        return { res, timer };
    } catch (err) {
        if (timer) clearTimeout(timer);
        if (err && err.name === 'AbortError') {
            throw new Error(`Tiempo de espera agotado (${Math.round(timeoutMs / 1000)}s) al consultar la federación`);
        }
        throw err;
    }
}

export async function fetchJson(url, options = {}) {
    const { timeoutMs = 10000 } = options;
    const { res, timer } = await fetchWithTimeout(url, options, { 'Accept': 'application/json' });
    try {
        return await res.json();
    } catch (err) {
        if (err && err.name === 'AbortError') {
            throw new Error(`Tiempo de espera agotado (${Math.round(timeoutMs / 1000)}s) al consultar la federación`);
        }
        throw err;
    } finally {
        if (timer) clearTimeout(timer);
    }
}

export async function fetchText(url, options = {}) {
    const { timeoutMs = 10000 } = options;
    const { res, timer } = await fetchWithTimeout(url, options);
    try {
        return await res.text();
    } catch (err) {
        if (err && err.name === 'AbortError') {
            throw new Error(`Tiempo de espera agotado (${Math.round(timeoutMs / 1000)}s) al consultar la federación`);
        }
        throw err;
    } finally {
        if (timer) clearTimeout(timer);
    }
}

function buildCanonUserMap(canonicalUsers = []) {
    const canonByLower = new Map();
    for (const u of canonicalUsers || []) {
        const raw = typeof u === 'string' ? u : (u && (u.Usuario || u.Jugador || u.usuario));
        const trimmed = String(raw || '').trim();
        if (trimmed) canonByLower.set(trimmed.toLowerCase(), trimmed);
    }
    return canonByLower;
}

function buildMergeGroupStmts(db, table, userCol, group, canonUser, flagCols) {
    const keepRow = group[0];
    const setClauses = [`"${userCol}" = ?`];
    const bindArgs = [canonUser];
    for (const col of flagCols) {
        const isX = group.some(r => r[col] && r[col].toString().trim().toUpperCase() === 'X');
        setClauses.push(`"${col}" = ?`);
        bindArgs.push(isX ? 'X' : null);
    }
    bindArgs.push(keepRow._rid);

    const stmts = [
        db.prepare(`UPDATE "${table}" SET ${setClauses.join(', ')} WHERE rowid = ?`).bind(...bindArgs)
    ];
    for (let i = 1; i < group.length; i++) {
        stmts.push(db.prepare(`DELETE FROM "${table}" WHERE rowid = ?`).bind(group[i]._rid));
    }
    return { stmts, keepRid: keepRow._rid, removedCount: Math.max(0, group.length - 1) };
}

export function deduplicateEntityRows(rows, userCol, canonicalUsers = []) {
    const canonByLower = buildCanonUserMap(canonicalUsers);
    const mergedByLower = new Map();
    let hasDuplicates = false;
    let hasCaseOrTrimMismatch = false;

    for (const row of rows || []) {
        if (!row) continue;
        const rawUser = String(row[userCol] || '');
        const trimmed = rawUser.trim();
        if (!trimmed) continue;

        const lowerKey = trimmed.toLowerCase();
        const canonUser = canonByLower.get(lowerKey) || trimmed;
        if (rawUser !== canonUser) hasCaseOrTrimMismatch = true;

        const existing = mergedByLower.get(lowerKey);
        if (!existing) {
            mergedByLower.set(lowerKey, { ...row, [userCol]: canonUser });
            continue;
        }

        hasDuplicates = true;
        for (const col of Object.keys(row)) {
            if (col === userCol || col === 'id' || col === '_rid') continue;
            const val = row[col];
            if (val && val.toString().trim().toUpperCase() === 'X') {
                existing[col] = 'X';
            }
        }
    }

    return {
        rows: Array.from(mergedByLower.values()),
        hasDuplicates,
        needsDbCleanup: hasDuplicates || hasCaseOrTrimMismatch
    };
}

export async function healDuplicateEntityRowsInDb(db, table, userCol, canonicalUsers = []) {
    try {
        const canonByLower = buildCanonUserMap(canonicalUsers);
        const res = await db.prepare(`SELECT rowid AS _rid, * FROM "${table}" ORDER BY rowid ASC`).all();
        const rows = (res && res.results) || [];
        if (rows.length === 0) return 0;

        const groups = new Map();
        for (const row of rows) {
            const trimmed = String(row[userCol] || '').trim();
            if (!trimmed) continue;
            const key = trimmed.toLowerCase();
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push(row);
        }

        const flagCols = Object.keys(rows[0]).filter(k => k !== '_rid' && k !== userCol && k !== 'id');
        const stmts = [];
        let removedCount = 0;

        for (const [lowerKey, group] of groups.entries()) {
            const canonUser = canonByLower.get(lowerKey) || String(group[0][userCol] || '').trim();
            if (group.length === 1 && String(group[0][userCol] || '') === canonUser) continue;
            const merged = buildMergeGroupStmts(db, table, userCol, group, canonUser, flagCols);
            stmts.push(...merged.stmts);
            removedCount += merged.removedCount;
        }

        if (stmts.length > 0) {
            await flushBatch(db, stmts);
        }
        return removedCount;
    } catch (e) {
        console.warn(`Error saneando duplicados en ${table}:`, e);
        return 0;
    }
}

export async function ensureSingleEntityRow(db, table, userCol, targetUser) {
    const cleanTarget = String(targetUser || '').trim().replace(/^@/, '');
    if (!cleanTarget) return null;

    const existingRes = await db.prepare(
        `SELECT rowid AS _rid, * FROM "${table}" WHERE lower(trim("${userCol}")) = lower(trim(?)) ORDER BY rowid ASC`
    ).bind(cleanTarget).all();
    const existing = (existingRes && existingRes.results) || [];

    if (existing.length === 0) {
        await db.prepare(`INSERT INTO "${table}" ("${userCol}") VALUES (?)`).bind(cleanTarget).run();
        return await db.prepare(
            `SELECT * FROM "${table}" WHERE lower(trim("${userCol}")) = lower(trim(?)) ORDER BY rowid ASC LIMIT 1`
        ).bind(cleanTarget).first();
    }

    if (existing.length === 1 && String(existing[0][userCol] || '') === cleanTarget) {
        return existing[0];
    }

    const flagCols = Object.keys(existing[0]).filter(k => k !== '_rid' && k !== userCol && k !== 'id');
    const merged = buildMergeGroupStmts(db, table, userCol, existing, cleanTarget, flagCols);
    await flushBatch(db, merged.stmts);
    return await db.prepare(`SELECT * FROM "${table}" WHERE rowid = ?`).bind(merged.keepRid).first();
}
