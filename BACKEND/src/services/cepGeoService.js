import oracledb from 'oracledb';
import { getOracleConnection } from '../config/oracle.js';

let tableEnsured = false;
const memGeoCache = new Map();
const MAX_MEM_CACHE = 2000;

// Fila serializada educada para respeitar limite de 1 req/seg do OpenStreetMap Nominatim
let nominatimQueue = Promise.resolve();
let lastNominatimCallMs = 0;

const normalizeText = (str) =>
    String(str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();

export const normalizeCepDigits = (rawCep) => {
    const digits = String(rawCep || '').replace(/\D/g, '');
    return digits.length === 8 ? digits : '';
};

export const formatCep = (digits) => {
    const d = normalizeCepDigits(digits);
    return d ? `${d.slice(0, 5)}-${d.slice(5)}` : String(digits || '').trim();
};

const cleanStreetName = (street) => {
    if (!street) return '';
    return String(street)
        .replace(/\s+-\s+(de|ate|até|lado)\b.*$/i, '')
        .replace(/\([^)]*\)/g, '')
        .replace(/\s+/g, ' ')
        .trim();
};

const parseLogradouroFallback = (rawLogradouro) => {
    const text = String(rawLogradouro || '').trim();
    if (!text || text.toLowerCase().includes('localidade não informada')) {
        return { street: '', bairro: '', city: '', uf: 'SP' };
    }
    // Formato padrão salvo pelo ViaCEP no Reprovados.jsx: "Rua X - Bairro, Cidade/SP"
    let street = '';
    let bairro = '';
    let city = '';
    let uf = 'SP';

    const slashMatch = text.match(/,\s*([^,/]+)\/([A-Za-z]{2})\s*$/);
    let mainPart = text;
    if (slashMatch) {
        city = slashMatch[1].trim();
        uf = slashMatch[2].toUpperCase();
        mainPart = text.slice(0, slashMatch.index).trim();
    }

    if (mainPart.includes(' - ')) {
        const parts = mainPart.split(' - ');
        street = cleanStreetName(parts[0]);
        bairro = parts.slice(1).join(' - ').replace(/,$/, '').trim();
    } else if (mainPart.includes(',')) {
        const parts = mainPart.split(',');
        street = cleanStreetName(parts[0]);
        bairro = (parts[1] || '').trim();
    } else {
        street = cleanStreetName(mainPart);
    }

    return { street, bairro, city, uf };
};

const fetchWithTimeout = async (url, options = {}, timeoutMs = 5500) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetch(url, { ...options, signal: controller.signal });
    } finally {
        clearTimeout(timer);
    }
};

const enqueueNominatim = (url) => {
    const task = nominatimQueue.then(async () => {
        const now = Date.now();
        const waitMs = Math.max(0, 1050 - (now - lastNominatimCallMs));
        if (waitMs > 0) {
            await new Promise((r) => setTimeout(r, waitMs));
        }
        lastNominatimCallMs = Date.now();
        const res = await fetchWithTimeout(
            url,
            {
                headers: {
                    'User-Agent': 'WorkFlowGestaoTelecom/2.8 (heatmap-cep-telecom)',
                    'Accept-Language': 'pt-BR,pt;q=0.9'
                }
            },
            6500
        );
        if (!res.ok) return [];
        const data = await res.json();
        return Array.isArray(data) ? data : [];
    });
    nominatimQueue = task.catch(() => {});
    return task;
};

const haversineKm = (lat1, lon1, lat2, lon2) => {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
};

const roundCoord = (n) => Math.round(Number(n) * 1e6) / 1e6;

const extractGeometryFromNominatim = (results, preferredBairro = '') => {
    if (!Array.isArray(results) || results.length === 0) return null;

    const normBairro = normalizeText(preferredBairro);
    let primary = results[0];

    if (normBairro) {
        const matchedByBairro = results.find((r) => {
            const hay = normalizeText(
                `${r.display_name || ''} ${r.address?.suburb || ''} ${r.address?.neighbourhood || ''} ${r.address?.quarter || ''}`
            );
            return hay.includes(normBairro);
        });
        if (matchedByBairro) primary = matchedByBairro;
    }

    let anchorLat = parseFloat(primary.lat);
    let anchorLng = parseFloat(primary.lon);
    if (!Number.isFinite(anchorLat) || !Number.isFinite(anchorLng)) return null;

    const MAX_RADIUS_KM = 1.45;
    const streetLines = [];
    let totalLinePts = 0;

    const pushClippedLine = (lonLatCoords) => {
        if (!Array.isArray(lonLatCoords) || lonLatCoords.length < 2 || totalLinePts > 180) return;
        let currentSegment = [];
        for (const pt of lonLatCoords) {
            const lon = parseFloat(pt[0]);
            const lat = parseFloat(pt[1]);
            if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
            if (haversineKm(anchorLat, anchorLng, lat, lon) <= MAX_RADIUS_KM) {
                currentSegment.push([roundCoord(lat), roundCoord(lon)]);
            } else {
                if (currentSegment.length >= 2) {
                    streetLines.push(currentSegment);
                    totalLinePts += currentSegment.length;
                }
                currentSegment = [];
            }
        }
        if (currentSegment.length >= 2) {
            streetLines.push(currentSegment);
            totalLinePts += currentSegment.length;
        }
    };

    for (const item of results) {
        const geo = item.geojson;
        if (!geo) continue;
        // Apenas vias ou o próprio item primário para traçado de rua
        if (item !== primary && item.category !== 'highway') continue;

        if (geo.type === 'LineString') {
            pushClippedLine(geo.coordinates);
        } else if (geo.type === 'MultiLineString' && Array.isArray(geo.coordinates)) {
            for (const line of geo.coordinates) {
                pushClippedLine(line);
            }
        }
    }

    // Se encontramos o traçado exato da rua, ajusta âncora para o ponto médio do segmento principal
    if (streetLines.length > 0 && streetLines[0].length >= 2) {
        const mid = streetLines[0][Math.floor(streetLines[0].length / 2)];
        anchorLat = mid[0];
        anchorLng = mid[1];
    }

    // Verifica se o item primário trouxe polígono de quadra/condomínio/bairro (entre 40m e 3.2km)
    let areaPolygon = null;
    if (primary.geojson && (primary.geojson.type === 'Polygon' || primary.geojson.type === 'MultiPolygon')) {
        const rawRing =
            primary.geojson.type === 'Polygon'
                ? primary.geojson.coordinates?.[0]
                : primary.geojson.coordinates?.[0]?.[0];

        if (Array.isArray(rawRing) && rawRing.length >= 4) {
            const converted = rawRing
                .map((pt) => [roundCoord(parseFloat(pt[1])), roundCoord(parseFloat(pt[0]))])
                .filter((pt) => Number.isFinite(pt[0]) && Number.isFinite(pt[1]));

            if (converted.length >= 4) {
                let maxDist = 0;
                for (const pt of converted) {
                    const d = haversineKm(anchorLat, anchorLng, pt[0], pt[1]);
                    if (d > maxDist) maxDist = d;
                }
                if (maxDist >= 0.04 && maxDist <= 3.2) {
                    const step = Math.max(1, Math.ceil(converted.length / 60));
                    areaPolygon = converted.filter((_, idx) => idx % step === 0 || idx === converted.length - 1);
                }
            }
        }
    }

    return {
        lat: roundCoord(anchorLat),
        lng: roundCoord(anchorLng),
        streetLines,
        areaPolygon,
        detectedSuburb:
            primary.address?.suburb ||
            primary.address?.neighbourhood ||
            primary.address?.quarter ||
            ''
    };
};

export async function ensureCepGeoCacheTable(existingConn = null) {
    if (tableEnsured) return;
    let conn = existingConn;
    const shouldClose = !existingConn;
    try {
        if (!conn) conn = await getOracleConnection();
        await conn.execute(`
            BEGIN
                EXECUTE IMMEDIATE '
                    CREATE TABLE CEP_GEOCACHE (
                        CEP VARCHAR2(16) PRIMARY KEY,
                        RUA VARCHAR2(250),
                        BAIRRO VARCHAR2(160),
                        CIDADE VARCHAR2(140),
                        UF VARCHAR2(10),
                        LAT NUMBER,
                        LNG NUMBER,
                        PAYLOAD CLOB,
                        UPDATED_AT TIMESTAMP DEFAULT SYSTIMESTAMP
                    )
                ';
            EXCEPTION
                WHEN OTHERS THEN
                    IF SQLCODE != -955 THEN
                        RAISE;
                    END IF;
            END;
        `);
        tableEnsured = true;
    } catch (err) {
        console.warn('⚠️ [CEP_GEOCACHE] Aviso ao garantir tabela:', err?.message || err);
    } finally {
        if (shouldClose && conn) {
            try { await conn.close(); } catch (_) {}
        }
    }
}

const putMemCache = (cepDigits, payload) => {
    if (!cepDigits || !payload) return;
    if (memGeoCache.size >= MAX_MEM_CACHE) {
        const oldestKey = memGeoCache.keys().next().value;
        if (oldestKey) memGeoCache.delete(oldestKey);
    }
    memGeoCache.set(cepDigits, payload);
};

const readCachedCepsFromOracle = async (cepDigitsList) => {
    const found = new Map();
    if (!cepDigitsList.length) return found;

    let conn;
    try {
        conn = await getOracleConnection();
        await ensureCepGeoCacheTable(conn);

        const binds = {};
        const placeholders = cepDigitsList.map((c, i) => {
            const key = `c${i}`;
            binds[key] = c;
            return `:${key}`;
        });

        const res = await conn.execute(
            `SELECT CEP, PAYLOAD FROM CEP_GEOCACHE WHERE CEP IN (${placeholders.join(',')})`,
            binds
        );
        for (const row of res.rows || []) {
            if (row.CEP && row.PAYLOAD) {
                try {
                    const parsed = typeof row.PAYLOAD === 'string' ? JSON.parse(row.PAYLOAD) : row.PAYLOAD;
                    if (parsed && Number.isFinite(Number(parsed.lat)) && Number.isFinite(Number(parsed.lng))) {
                        found.set(row.CEP, parsed);
                        putMemCache(row.CEP, parsed);
                    }
                } catch (_) {}
            }
        }
    } catch (err) {
        console.warn('⚠️ [CEP_GEOCACHE] Aviso ao ler cache:', err?.message || err);
    } finally {
        if (conn) {
            try { await conn.close(); } catch (_) {}
        }
    }
    return found;
};

const saveCepToOracleCache = async (cepDigits, payload) => {
    if (!cepDigits || !payload || !Number.isFinite(payload.lat) || !Number.isFinite(payload.lng)) return;
    putMemCache(cepDigits, payload);

    let conn;
    try {
        conn = await getOracleConnection();
        await ensureCepGeoCacheTable(conn);
        const jsonStr = JSON.stringify(payload);
        await conn.execute(
            `MERGE INTO CEP_GEOCACHE dst
             USING (SELECT :cep AS CEP FROM DUAL) src
             ON (dst.CEP = src.CEP)
             WHEN MATCHED THEN
                 UPDATE SET RUA = :rua, BAIRRO = :bairro, CIDADE = :cidade, UF = :uf, LAT = :lat, LNG = :lng, PAYLOAD = :payload, UPDATED_AT = SYSTIMESTAMP
             WHEN NOT MATCHED THEN
                 INSERT (CEP, RUA, BAIRRO, CIDADE, UF, LAT, LNG, PAYLOAD, UPDATED_AT)
                 VALUES (:cep, :rua, :bairro, :cidade, :uf, :lat, :lng, :payload, SYSTIMESTAMP)`,
            {
                cep: cepDigits,
                rua: String(payload.street || '').slice(0, 240),
                bairro: String(payload.bairro || '').slice(0, 150),
                cidade: String(payload.city || '').slice(0, 130),
                uf: String(payload.uf || 'SP').slice(0, 8),
                lat: Number(payload.lat),
                lng: Number(payload.lng),
                payload: { val: jsonStr, type: oracledb.CLOB }
            },
            { autoCommit: true }
        );
    } catch (err) {
        console.warn('⚠️ [CEP_GEOCACHE] Aviso ao gravar cache:', err?.message || err);
    } finally {
        if (conn) {
            try { await conn.close(); } catch (_) {}
        }
    }
};

const resolveSingleCepExternal = async (cepDigits, rawLogradouro = '') => {
    const parsedFallback = parseLogradouroFallback(rawLogradouro);
    let street = parsedFallback.street;
    let bairro = parsedFallback.bairro;
    let city = parsedFallback.city;
    let uf = parsedFallback.uf || 'SP';
    let brasilApiLat = null;
    let brasilApiLng = null;

    // 1. Consulta ViaCEP (rápida, sem rate-limit rígido, excelente cobertura de rua + bairro)
    try {
        const viaRes = await fetchWithTimeout(`https://viacep.com.br/ws/${cepDigits}/json/`, {}, 4000);
        if (viaRes.ok) {
            const viaData = await viaRes.json();
            if (viaData && !viaData.erro) {
                street = cleanStreetName(viaData.logradouro) || street;
                bairro = (viaData.bairro || '').trim() || bairro;
                city = (viaData.localidade || '').trim() || city;
                uf = (viaData.uf || '').trim().toUpperCase() || uf;
            }
        }
    } catch (_) {}

    // 2. Fallback BrasilAPI CEP v2 caso falte endereço ou para ter coordenada reserva
    if (!street || !city) {
        try {
            const brRes = await fetchWithTimeout(`https://brasilapi.com.br/api/cep/v2/${cepDigits}`, {}, 4000);
            if (brRes.ok) {
                const brData = await brRes.json();
                street = cleanStreetName(brData.street) || street;
                bairro = (brData.neighborhood || '').trim() || bairro;
                city = (brData.city || '').trim() || city;
                uf = (brData.state || '').trim().toUpperCase() || uf;
                const latCandidate = parseFloat(brData.location?.coordinates?.latitude);
                const lngCandidate = parseFloat(brData.location?.coordinates?.longitude);
                if (Number.isFinite(latCandidate) && Number.isFinite(lngCandidate)) {
                    brasilApiLat = latCandidate;
                    brasilApiLng = lngCandidate;
                }
            }
        } catch (_) {}
    }

    // 3. Geocodificação + Extração do Traçado da Rua / Região via OpenStreetMap Nominatim
    let geoMatch = null;

    if (street && city) {
        const qFull = `${street}, ${bairro ? `${bairro}, ` : ''}${city}, ${uf || 'SP'}, Brasil`;
        let nomResults = await enqueueNominatim(
            `https://nominatim.openstreetmap.org/search?format=jsonv2&polygon_geojson=1&addressdetails=1&limit=8&q=${encodeURIComponent(qFull)}`
        );
        if (!nomResults.length) {
            nomResults = await enqueueNominatim(
                `https://nominatim.openstreetmap.org/search?format=jsonv2&polygon_geojson=1&addressdetails=1&limit=8&street=${encodeURIComponent(street)}&city=${encodeURIComponent(city)}&state=${encodeURIComponent(uf || 'SP')}&country=Brazil`
            );
        }
        geoMatch = extractGeometryFromNominatim(nomResults, bairro);
    }

    if (!geoMatch && bairro && city) {
        const nomBairro = await enqueueNominatim(
            `https://nominatim.openstreetmap.org/search?format=jsonv2&polygon_geojson=1&addressdetails=1&limit=5&q=${encodeURIComponent(`${bairro}, ${city}, ${uf || 'SP'}, Brasil`)}`
        );
        geoMatch = extractGeometryFromNominatim(nomBairro, bairro);
    }

    if (!geoMatch && city) {
        const nomCity = await enqueueNominatim(
            `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=2&q=${encodeURIComponent(`${city}, ${uf || 'SP'}, Brasil`)}`
        );
        geoMatch = extractGeometryFromNominatim(nomCity, '');
    }

    if (!geoMatch && brasilApiLat !== null && brasilApiLng !== null) {
        geoMatch = {
            lat: roundCoord(brasilApiLat),
            lng: roundCoord(brasilApiLng),
            streetLines: [],
            areaPolygon: null,
            detectedSuburb: ''
        };
    }

    if (!geoMatch) return null;

    const finalPayload = {
        cep: formatCep(cepDigits),
        cepDigits,
        street: street || '',
        bairro: bairro || geoMatch.detectedSuburb || 'Centro / Região',
        city: city || 'São Paulo',
        uf: uf || 'SP',
        lat: geoMatch.lat,
        lng: geoMatch.lng,
        streetLines: geoMatch.streetLines || [],
        areaPolygon: geoMatch.areaPolygon || null
    };

    await saveCepToOracleCache(cepDigits, finalPayload);
    return finalPayload;
};

/**
 * Resolve um lote de CEPs (retornando imediatamente do cache em memória / Oracle
 * e geocodificando apenas os inéditos).
 */
export async function resolveCepBatch(items = []) {
    const uniqueMap = new Map();
    for (const item of items) {
        const digits = normalizeCepDigits(item?.cep || item);
        if (!digits) continue;
        if (!uniqueMap.has(digits)) {
            uniqueMap.set(digits, String(item?.logradouro || '').trim());
        }
    }

    const allCeps = Array.from(uniqueMap.keys()).slice(0, 20);
    const results = {};
    const missingFromMem = [];

    for (const digits of allCeps) {
        if (memGeoCache.has(digits)) {
            results[digits] = memGeoCache.get(digits);
        } else {
            missingFromMem.push(digits);
        }
    }

    if (missingFromMem.length > 0) {
        const dbHits = await readCachedCepsFromOracle(missingFromMem);
        const stillMissing = [];
        for (const digits of missingFromMem) {
            if (dbHits.has(digits)) {
                results[digits] = dbHits.get(digits);
            } else {
                stillMissing.push(digits);
            }
        }

        // Geocodifica até 8 CEPs inéditos por chamada para resposta rápida (< 10s)
        const toResolveNow = stillMissing.slice(0, 8);
        for (const digits of toResolveNow) {
            const resolved = await resolveSingleCepExternal(digits, uniqueMap.get(digits) || '');
            if (resolved) {
                results[digits] = resolved;
            }
        }
    }

    return results;
}
