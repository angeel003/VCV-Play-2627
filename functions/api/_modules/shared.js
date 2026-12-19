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
            "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Cron-Secret",
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store"
        }
    });
}

export function timingSafeEqualStr(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string') return false;
    const enc = new TextEncoder();
    const ba = enc.encode(a);
    const bb = enc.encode(b);
    if (ba.length !== bb.length) return false;
    let diff = 0;
    for (let i = 0; i < ba.length; i++) diff |= (ba[i] ^ bb[i]);
    return diff === 0;
}

export async function sha256Hex(str) {
    const data = new TextEncoder().encode(String(str || ''));
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function ensureSesionesSchema(db) {
    await db.prepare(`CREATE TABLE IF NOT EXISTS "Sesiones" (
        "token_hash" TEXT PRIMARY KEY,
        "usuario" TEXT NOT NULL,
        "created_at" INTEGER NOT NULL,
        "expires_at" INTEGER NOT NULL
    )`).run();
    await db.prepare('CREATE INDEX IF NOT EXISTS idx_sesiones_usuario ON "Sesiones"("usuario")').run().catch(() => {});
    await db.prepare('CREATE INDEX IF NOT EXISTS idx_sesiones_expires ON "Sesiones"("expires_at")').run().catch(() => {});
}

export async function createSessionToken(db, usuario, ttlDays = 30) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const token = Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
    const tokenHash = await sha256Hex(token);
    const now = Date.now();
    const expiresAt = now + (ttlDays * 86400000);
    try {
        await db.prepare('INSERT INTO "Sesiones" ("token_hash", "usuario", "created_at", "expires_at") VALUES (?, ?, ?, ?)')
            .bind(tokenHash, usuario, now, expiresAt).run();
    } catch (err) {
        if (isSchemaMissingErr(err)) {
            await ensureSesionesSchema(db);
            await db.prepare('INSERT INTO "Sesiones" ("token_hash", "usuario", "created_at", "expires_at") VALUES (?, ?, ?, ?)')
                .bind(tokenHash, usuario, now, expiresAt).run();
        } else {
            throw err;
        }
    }
    return token;
}

export async function verifySessionToken(db, token) {
    if (!token || typeof token !== 'string' || token.length < 32) return null;
    try {
        const tokenHash = await sha256Hex(token);
        const row = await db.prepare('SELECT "usuario", "expires_at" FROM "Sesiones" WHERE "token_hash" = ?')
            .bind(tokenHash).first();
        if (!row) return null;
        if (!row.expires_at || Date.now() > Number(row.expires_at)) {
            await db.prepare('DELETE FROM "Sesiones" WHERE "token_hash" = ?').bind(tokenHash).run().catch(() => {});
            return null;
        }
        return await db.prepare('SELECT * FROM "Usuarios" WHERE lower("Usuario") = lower(?)')
            .bind(row.usuario).first();
    } catch (err) {
        return null;
    }
}

export async function revokeSessionToken(db, token) {
    if (!token || typeof token !== 'string') return;
    try {
        const tokenHash = await sha256Hex(token);
        await db.prepare('DELETE FROM "Sesiones" WHERE "token_hash" = ?').bind(tokenHash).run();
    } catch (err) {}
}

export async function isAdminUser(db, canonicalUsuario) {
    if (!canonicalUsuario) return false;
    try {
        const ins = await db.prepare('SELECT "Admin Web" FROM "Insignias" WHERE lower("Usuario") = lower(?)')
            .bind(canonicalUsuario).first();
        return Boolean(ins && ins["Admin Web"] === "X");
    } catch (e) {
        return false;
    }
}

export async function requireAdminUser(ctx, msg = 'No tienes permisos de administrador.') {
    const user = await ctx.getAuthUser();
    if (!user) return { error: jsonResponse({ status: 'error', message: 'Credenciales incorrectas o sesión caducada.' }, 401) };
    if (user.is_banned) return { error: jsonResponse({ status: 'error', code: 'USUARIO_BANEADO', message: 'Tu cuenta ha sido bloqueada / suspendida.', motivo_baneo: user.motivo_baneo }, 403) };
    const isAdm = await isAdminUser(ctx.db, user.Usuario);
    if (!isAdm) return { error: jsonResponse({ status: 'error', message: msg }, 403) };
    return { user };
}

export function isValidCronRequest(ctx) {
    if (ctx._internalCronAuth === true) return true;
    const expected = (ctx.env && ctx.env.CRON_SECRET) ? String(ctx.env.CRON_SECRET).trim() : '';
    if (!expected) return false;
    const req = ctx.request;
    const headerSecret = req && req.headers ? (req.headers.get('X-Cron-Secret') || '') : '';
    const authHeader = req && req.headers ? (req.headers.get('Authorization') || '') : '';
    const bearerSecret = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
    if (headerSecret && timingSafeEqualStr(headerSecret.trim(), expected)) return true;
    if (bearerSecret && timingSafeEqualStr(bearerSecret, expected)) return true;
    if (ctx.body && ctx.body.cron_secret && timingSafeEqualStr(String(ctx.body.cron_secret).trim(), expected)) return true;
    return false;
}

export async function requireCronOrAdmin(ctx) {
    if (isValidCronRequest(ctx)) return { ok: true, isCron: true };
    const user = await ctx.getAuthUser();
    if (!user) return { error: jsonResponse({ status: 'error', message: 'No autorizado.' }, 401) };
    const isAdm = await isAdminUser(ctx.db, user.Usuario);
    if (!isAdm) return { error: jsonResponse({ status: 'error', message: 'No tienes permisos de administrador.' }, 403) };
    return { ok: true, user, isCron: false };
}

export async function getTableColumns(db, tableName) {
    const allowedTables = new Set(['Ligas', 'Insignias', 'Permisos_Equipos', 'Permisos_Secreta', 'Ligas_Equipos']);
    if (!allowedTables.has(tableName)) return new Set();
    try {
        const res = await db.prepare(`PRAGMA table_info("${tableName}")`).all();
        return new Set(((res && res.results) || []).map(c => c.name));
    } catch (e) {
        return new Set();
    }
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
    return timingSafeEqualStr(derivedHex, expectedHashHex);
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
