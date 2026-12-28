import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
    Flame,
    MapPin,
    Layers,
    Maximize2,
    Minimize2,
    Crosshair,
    ExternalLink,
    Loader2,
    Sparkles,
    Navigation,
    Sun,
    Moon,
    Globe,
    Users,
    Building2
} from 'lucide-react';
import { geolocalizarCepsAPI } from '../services/api';
import { getFirstName } from '../utils/nameFormatter';

const LOCAL_CACHE_KEY = 'wf_cep_geocache_v1';

const loadLocalGeoCache = () => {
    try {
        const raw = localStorage.getItem(LOCAL_CACHE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
        return {};
    }
};

const saveLocalGeoCache = (cacheObj) => {
    try {
        const entries = Object.entries(cacheObj || {});
        const trimmed = entries.length > 400 ? Object.fromEntries(entries.slice(-400)) : cacheObj;
        localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(trimmed));
    } catch (_) {}
};

export const normalizeCepDigitsClient = (raw) => {
    const d = String(raw || '').replace(/\D/g, '');
    return d.length === 8 ? d : '';
};

// Paleta LUT de 256 níveis focada em MANCHA AMARELA vibrante sobre rua/bairro,
// evoluindo para âmbar/laranja-quente no epicentro quando há alta concentração
const buildYellowThermalLUT = () => {
    const lut = new Uint8ClampedArray(256 * 4);
    for (let i = 0; i < 256; i++) {
        const idx = i * 4;
        if (i < 10) {
            lut[idx] = 0;
            lut[idx + 1] = 0;
            lut[idx + 2] = 0;
            lut[idx + 3] = 0;
            continue;
        }
        let r, g, b, a;
        if (i < 75) {
            // Halo externo do bairro/região: Amarelo Solar Luminoso (#FEF08A -> #FDE047)
            const t = (i - 10) / 65;
            r = Math.round(254 - t * 1);
            g = Math.round(240 - t * 16);
            b = Math.round(138 - t * 67);
            a = Math.round(45 + t * 85); // 0.18 -> 0.51
        } else if (i < 165) {
            // Corpo principal da mancha amarela na rua/quadra (#FDE047 -> #FACC15 -> #EAB308)
            const t = (i - 75) / 90;
            r = Math.round(253 - t * 19);
            g = Math.round(224 - t * 45);
            b = Math.round(71 - t * 63);
            a = Math.round(130 + t * 52); // 0.51 -> 0.71
        } else if (i < 220) {
            // Alta densidade (#EAB308 -> #F59E0B)
            const t = (i - 165) / 55;
            r = Math.round(234 + t * 11);
            g = Math.round(179 - t * 21);
            b = Math.round(8 + t * 3);
            a = Math.round(182 + t * 24); // 0.71 -> 0.81
        } else {
            // Epicentro crítico acumulado (#F59E0B -> #EF4444) cercado pela mancha amarela
            const t = (i - 220) / 35;
            r = Math.round(245 - t * 6);
            g = Math.round(158 - t * 90);
            b = Math.round(11 + t * 57);
            a = Math.round(206 + t * 22); // 0.81 -> 0.89
        }
        lut[idx] = r;
        lut[idx + 1] = g;
        lut[idx + 2] = b;
        lut[idx + 3] = a;
    }
    return lut;
};

const THERMAL_LUT = buildYellowThermalLUT();

// Interpola pontos ao longo de cada segmento de rua (~35m) para que a mancha amarela acompanhe o formato exato da via
const sampleStreetPoints = (streetLines = []) => {
    const pts = [];
    for (const line of streetLines) {
        if (!Array.isArray(line) || line.length === 0) continue;
        for (let i = 0; i < line.length - 1; i++) {
            const [lat1, lng1] = line[i];
            const [lat2, lng2] = line[i + 1];
            const dLat = lat2 - lat1;
            const dLng = lng2 - lng1;
            const approxMeters = Math.hypot(dLat * 111320, dLng * 102000);
            const steps = Math.max(1, Math.min(12, Math.ceil(approxMeters / 35)));
            for (let s = 0; s <= steps; s++) {
                const t = s / steps;
                pts.push([lat1 + dLat * t, lng1 + dLng * t]);
            }
        }
    }
    return pts;
};

// Convex Hull 2D (Monotone Chain) + margem suave para desenhar a Zona Amarela do Bairro
const computePaddedBairroPolygon = (pointsLatLng, padDeg = 0.0022) => {
    if (!pointsLatLng || pointsLatLng.length === 0) return null;

    // Expande cada ponto em um octógono suave (~220m) para criar uma mancha orgânica de bairro
    const expanded = [];
    for (const [lat, lng] of pointsLatLng) {
        for (let k = 0; k < 8; k++) {
            const ang = (k * Math.PI) / 4;
            expanded.push([lat + Math.sin(ang) * padDeg, lng + Math.cos(ang) * (padDeg * 1.08)]);
        }
    }

    if (expanded.length < 3) return null;
    const sorted = [...expanded].sort((a, b) => (a[1] === b[1] ? a[0] - b[0] : a[1] - b[1]));
    const cross = (o, a, b) => (a[1] - o[1]) * (b[0] - o[0]) - (a[0] - o[0]) * (b[1] - o[1]);

    const lower = [];
    for (const p of sorted) {
        while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
            lower.pop();
        }
        lower.push(p);
    }
    const upper = [];
    for (let i = sorted.length - 1; i >= 0; i--) {
        const p = sorted[i];
        while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
            upper.pop();
        }
        upper.push(p);
    }
    upper.pop();
    lower.pop();
    return lower.concat(upper);
};

const TILE_CONFIGS = {
    ruas: {
        label: 'Mapa de Ruas',
        urls: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
            'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}&hl=pt-BR',
            'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
        ],
        attribution: '&copy; Esri &copy; OpenStreetMap',
        maxNativeZoom: 18,
        maxZoom: 19,
        darkFilter: false
    },
    radar: {
        label: 'Radar Escuro',
        urls: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
            'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}&hl=pt-BR',
            'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
        ],
        attribution: '&copy; Esri &copy; OpenStreetMap',
        maxNativeZoom: 18,
        maxZoom: 19,
        darkFilter: true
    },
    satelite: {
        label: 'Satélite + Ruas',
        urls: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
            'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}&hl=pt-BR'
        ],
        overlayUrls: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
            'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'
        ],
        attribution: '&copy; Esri &copy; OpenStreetMap',
        maxNativeZoom: 18,
        maxZoom: 19,
        darkFilter: false
    }
};

export function ReprovadosHeatMap({
    reprovadosData = [],
    selectedHeatCep,
    setSelectedHeatCep
}) {
    const isSystemDark =
        typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

    const [mapStyle, setMapStyle] = useState(isSystemDark ? 'radar' : 'ruas');
    const [motivoFilter, setMotivoFilter] = useState('TODOS');
    const [selectedBairro, setSelectedBairro] = useState('TODOS');
    const [showYellowStain, setShowYellowStain] = useState(true);
    const [showStreetTrace, setShowStreetTrace] = useState(true);
    const [showBairroZone, setShowBairroZone] = useState(true);
    const [showPins, setShowPins] = useState(true);
    const [isFullscreen, setIsFullscreen] = useState(false);

    const [geoCache, setGeoCache] = useState(() => loadLocalGeoCache());
    const [geocodingProgress, setGeocodingProgress] = useState({ active: false, done: 0, total: 0 });

    const wrapperRef = useRef(null);
    const mapContainerRef = useRef(null);
    const thermalCanvasRef = useRef(null);
    const offscreenCanvasRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const baseTileLayerRef = useRef(null);
    const labelTileLayerRef = useRef(null);
    const vectorLayerGroupRef = useRef(null);
    const markerLayerGroupRef = useRef(null);
    const hasInitialFitRef = useRef(false);

    // Filtra reprovados por motivo selecionado no painel do mapa
    const filteredReprovados = useMemo(() => {
        return (reprovadosData || []).filter((item) => {
            if (motivoFilter !== 'TODOS' && item.motivo !== motivoFilter) return false;
            return true;
        });
    }, [reprovadosData, motivoFilter]);

    // Agrupa por CEP enriquecido com coordenadas/rua/bairro do geoCache
    const heatEntries = useMemo(() => {
        const grouped = {};
        filteredReprovados.forEach((item) => {
            const rawCep = String(item.cep || 'SEM CEP').trim();
            const digits = normalizeCepDigitsClient(rawCep);
            const key = digits || rawCep;
            if (!grouped[key]) {
                grouped[key] = {
                    key,
                    cep: rawCep,
                    cepDigits: digits,
                    logradouro: item.logradouro || 'Localidade não informada',
                    total: 0,
                    motivos: {},
                    vendedores: new Set(),
                    itens: []
                };
            }
            grouped[key].total += 1;
            if (item.motivo) {
                grouped[key].motivos[item.motivo] = (grouped[key].motivos[item.motivo] || 0) + 1;
            }
            if (item.vendedor) grouped[key].vendedores.add(item.vendedor);
            grouped[key].itens.push(item);
        });

        const list = Object.values(grouped).map((entry) => {
            const geo = entry.cepDigits ? geoCache[entry.cepDigits] : null;
            let nivelCalor = 'BAIXO';
            let badgeColor = 'bg-yellow-500/15 text-yellow-600 dark:text-yellow-300 border-yellow-500/40';
            let termoIcon = '🟡';
            let termoLabel = 'Mancha Amarela (1 Reprovação)';
            let barWidth = Math.min(100, entry.total * 32);

            if (entry.total >= 3) {
                nivelCalor = 'CRITICO';
                badgeColor = 'bg-red-500/15 text-[#E3000F] dark:text-red-400 border-red-500/40 animate-pulse';
                termoIcon = '🔴';
                termoLabel = 'Zona Crítica (3+ Reprovações)';
            } else if (entry.total === 2) {
                nivelCalor = 'MODERADO';
                badgeColor = 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/40';
                termoIcon = '🟠';
                termoLabel = 'Zona de Alerta (2 Reprovações)';
            }

            const bairroResolved =
                geo?.bairro ||
                (() => {
                    const m = String(entry.logradouro || '').match(/-\s*([^,/]+),/);
                    return m ? m[1].trim() : 'Região Geral';
                })();

            return {
                ...entry,
                geo,
                bairro: bairroResolved,
                street: geo?.street || entry.logradouro,
                city: geo?.city || '',
                uf: geo?.uf || 'SP',
                vendedoresCount: entry.vendedores.size,
                vendedoresList: Array.from(entry.vendedores),
                nivelCalor,
                badgeColor,
                termoIcon,
                termoLabel,
                barWidth
            };
        });

        list.sort((a, b) => b.total - a.total);
        return list;
    }, [filteredReprovados, geoCache]);

    // Filtro por bairro
    const visibleEntries = useMemo(() => {
        if (selectedBairro === 'TODOS') return heatEntries;
        return heatEntries.filter((e) => e.bairro === selectedBairro);
    }, [heatEntries, selectedBairro]);

    const mappedEntries = useMemo(
        () => visibleEntries.filter((e) => e.geo && Number.isFinite(e.geo.lat) && Number.isFinite(e.geo.lng)),
        [visibleEntries]
    );

    // Ranking de bairros para chips de filtro rápido
    const bairrosSummary = useMemo(() => {
        const map = {};
        heatEntries.forEach((e) => {
            const b = e.bairro || 'Região Geral';
            if (!map[b]) map[b] = { bairro: b, total: 0, ceps: 0 };
            map[b].total += e.total;
            map[b].ceps += 1;
        });
        return Object.values(map).sort((a, b) => b.total - a.total);
    }, [heatEntries]);

    const activeEntry = useMemo(() => {
        if (!visibleEntries.length) return null;
        if (selectedHeatCep) {
            const found = visibleEntries.find(
                (e) => e.cep === selectedHeatCep || e.cepDigits === normalizeCepDigitsClient(selectedHeatCep)
            );
            if (found) return found;
        }
        return mappedEntries[0] || visibleEntries[0] || null;
    }, [visibleEntries, mappedEntries, selectedHeatCep]);

    // Geocodificação progressiva em lotes de 5 CEPs via Backend + Cache Oracle
    useEffect(() => {
        let cancelled = false;
        const missingItems = [];
        const seen = new Set();

        for (const item of reprovadosData || []) {
            const digits = normalizeCepDigitsClient(item.cep);
            if (!digits || seen.has(digits) || geoCache[digits]) continue;
            seen.add(digits);
            missingItems.push({ cep: digits, logradouro: item.logradouro || '' });
        }

        if (missingItems.length === 0) {
            setGeocodingProgress({ active: false, done: 0, total: 0 });
            return;
        }

        const runBatches = async () => {
            setGeocodingProgress({ active: true, done: 0, total: missingItems.length });
            const CHUNK = 5;
            let completed = 0;

            for (let i = 0; i < missingItems.length; i += CHUNK) {
                if (cancelled) break;
                const slice = missingItems.slice(i, i + CHUNK);
                try {
                    const res = await geolocalizarCepsAPI(slice);
                    if (!cancelled && res?.locations && Object.keys(res.locations).length > 0) {
                        setGeoCache((prev) => {
                            const merged = { ...prev, ...res.locations };
                            saveLocalGeoCache(merged);
                            return merged;
                        });
                    }
                } catch (err) {
                    console.warn('Aviso ao geocodificar lote de CEPs:', err?.message || err);
                }
                completed += slice.length;
                if (!cancelled) {
                    setGeocodingProgress({
                        active: completed < missingItems.length,
                        done: Math.min(completed, missingItems.length),
                        total: missingItems.length
                    });
                }
            }
        };

        runBatches();
        return () => {
            cancelled = true;
        };
    }, [reprovadosData]);

    // Desenho em tempo real da MANCHA AMARELA no Canvas HTML5 sincronizado com o zoom/pan do Leaflet
    const drawThermalCanvas = useCallback(() => {
        const map = mapInstanceRef.current;
        const canvas = thermalCanvasRef.current;
        if (!map || !canvas) return;

        const size = map.getSize();
        const width = Math.max(1, size.x);
        const height = Math.max(1, size.y);

        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
        }

        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, width, height);

        if (!showYellowStain || mappedEntries.length === 0) return;

        // Renderiza o campo térmico em 0.5x para performance de 60fps e suavidade orgânica
        const scale = 0.5;
        const wSmall = Math.max(1, Math.floor(width * scale));
        const hSmall = Math.max(1, Math.floor(height * scale));

        if (!offscreenCanvasRef.current) {
            offscreenCanvasRef.current = document.createElement('canvas');
        }
        const off = offscreenCanvasRef.current;
        if (off.width !== wSmall || off.height !== hSmall) {
            off.width = wSmall;
            off.height = hSmall;
        }

        const offCtx = off.getContext('2d', { willReadFrequently: true });
        offCtx.clearRect(0, 0, wSmall, hSmall);

        const zoom = map.getZoom();
        const centerLat = map.getCenter().lat;
        const metersPerPx =
            (156543.03392 * Math.cos((centerLat * Math.PI) / 180)) / Math.pow(2, zoom);

        // Raio da mancha regional/bairro (~310m no mundo real, limitado para ser bem visível em qualquer zoom)
        const regionRadiusPx = Math.max(30, Math.min(185, 310 / Math.max(0.5, metersPerPx))) * scale;
        // Raio da mancha acompanhando o corredor da rua (~105m no mundo real)
        const streetRadiusPx = Math.max(16, Math.min(92, 105 / Math.max(0.5, metersPerPx))) * scale;

        const drawAlphaStamp = (x, y, radius, alphaStrength) => {
            if (x < -radius || y < -radius || x > wSmall + radius || y > hSmall + radius) return;
            const grad = offCtx.createRadialGradient(x, y, radius * 0.08, x, y, radius);
            grad.addColorStop(0, `rgba(0, 0, 0, ${Math.min(1, alphaStrength)})`);
            grad.addColorStop(0.45, `rgba(0, 0, 0, ${Math.min(1, alphaStrength * 0.62)})`);
            grad.addColorStop(0.78, `rgba(0, 0, 0, ${Math.min(1, alphaStrength * 0.25)})`);
            grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            offCtx.fillStyle = grad;
            offCtx.beginPath();
            offCtx.arc(x, y, radius, 0, Math.PI * 2);
            offCtx.fill();
        };

        for (const entry of mappedEntries) {
            const { lat, lng, streetLines } = entry.geo;
            const weightBoost = Math.min(1, 0.44 + (entry.total - 1) * 0.22);

            // 1. Mancha Amarela Regional / Bairro centrada no CEP
            const centerPt = map.latLngToContainerPoint([lat, lng]);
            drawAlphaStamp(centerPt.x * scale, centerPt.y * scale, regionRadiusPx, weightBoost);

            // 2. Mancha Amarela Contínua sobre a Rua (seguindo cada curva do logradouro)
            if (Array.isArray(streetLines) && streetLines.length > 0) {
                const streetPts = sampleStreetPoints(streetLines);
                const perPointAlpha = Math.min(0.68, 0.30 + (entry.total - 1) * 0.14);
                for (const [sLat, sLng] of streetPts) {
                    const pt = map.latLngToContainerPoint([sLat, sLng]);
                    drawAlphaStamp(pt.x * scale, pt.y * scale, streetRadiusPx, perPointAlpha);
                }
            }
        }

        // Aplica a paleta LUT Amarela Solar -> Âmbar -> Crítico
        const imgData = offCtx.getImageData(0, 0, wSmall, hSmall);
        const data = imgData.data;
        for (let p = 0; p < data.length; p += 4) {
            const alphaVal = data[p + 3];
            if (alphaVal < 10) {
                data[p + 3] = 0;
                continue;
            }
            const lutIdx = alphaVal * 4;
            data[p] = THERMAL_LUT[lutIdx];
            data[p + 1] = THERMAL_LUT[lutIdx + 1];
            data[p + 2] = THERMAL_LUT[lutIdx + 2];
            data[p + 3] = THERMAL_LUT[lutIdx + 3];
        }
        offCtx.putImageData(imgData, 0, 0);

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(off, 0, 0, wSmall, hSmall, 0, 0, width, height);
    }, [mappedEntries, showYellowStain]);

    const drawThermalRef = useRef(drawThermalCanvas);
    useEffect(() => {
        drawThermalRef.current = drawThermalCanvas;
        drawThermalCanvas();
    }, [drawThermalCanvas]);

    // Inicializa a instância Leaflet uma única vez
    useEffect(() => {
        if (!mapContainerRef.current || mapInstanceRef.current) return;

        const map = L.map(mapContainerRef.current, {
            center: [-23.535, -46.775], // Grande SP / Osasco inicial
            zoom: 12,
            zoomControl: false,
            attributionControl: true
        });

        L.control.zoom({ position: 'bottomright' }).addTo(map);

        vectorLayerGroupRef.current = L.layerGroup().addTo(map);
        markerLayerGroupRef.current = L.layerGroup().addTo(map);
        mapInstanceRef.current = map;

        const handleRedraw = () => drawThermalRef.current && drawThermalRef.current();
        map.on('move zoom viewreset resize moveend zoomend', handleRedraw);

        const ro = new ResizeObserver(() => {
            map.invalidateSize();
            handleRedraw();
        });
        ro.observe(mapContainerRef.current);

        return () => {
            ro.disconnect();
            map.off('move zoom viewreset resize moveend zoomend', handleRedraw);
            map.remove();
            mapInstanceRef.current = null;
        };
    }, []);

    // Troca o estilo do mapa base (Ruas / Radar Escuro / Satélite) com failover automático de CDN
    useEffect(() => {
        const map = mapInstanceRef.current;
        if (!map) return;

        if (baseTileLayerRef.current) {
            map.removeLayer(baseTileLayerRef.current);
            baseTileLayerRef.current = null;
        }
        if (labelTileLayerRef.current) {
            map.removeLayer(labelTileLayerRef.current);
            labelTileLayerRef.current = null;
        }

        const cfg = TILE_CONFIGS[mapStyle] || TILE_CONFIGS.ruas;
        let urlIndex = 0;
        let errorCount = 0;

        const mountBaseLayer = (idx) => {
            const targetUrl = cfg.urls[idx] || cfg.urls[0];
            if (baseTileLayerRef.current) {
                map.removeLayer(baseTileLayerRef.current);
            }
            const layer = L.tileLayer(targetUrl, {
                attribution: cfg.attribution,
                maxNativeZoom: cfg.maxNativeZoom || 18,
                maxZoom: cfg.maxZoom || 19
            });
            layer.on('tileerror', () => {
                errorCount += 1;
                if (errorCount >= 3 && idx + 1 < cfg.urls.length && urlIndex === idx) {
                    urlIndex = idx + 1;
                    errorCount = 0;
                    mountBaseLayer(urlIndex);
                }
            });
            layer.addTo(map);
            layer.bringToBack();
            baseTileLayerRef.current = layer;
        };

        mountBaseLayer(0);

        if (Array.isArray(cfg.overlayUrls) && cfg.overlayUrls.length > 0) {
            const overlayGroup = L.layerGroup();
            cfg.overlayUrls.forEach((oUrl) => {
                L.tileLayer(oUrl, {
                    maxNativeZoom: 18,
                    maxZoom: 19,
                    pane: 'shadowPane'
                }).addTo(overlayGroup);
            });
            overlayGroup.addTo(map);
            labelTileLayerRef.current = overlayGroup;
        }

        setTimeout(() => {
            if (mapInstanceRef.current) {
                mapInstanceRef.current.invalidateSize();
                drawThermalRef.current && drawThermalRef.current();
            }
        }, 60);
    }, [mapStyle]);

    // Enquadra todos os CEPs mapeados
    const fitAllMappedCeps = useCallback(() => {
        const map = mapInstanceRef.current;
        if (!map || mappedEntries.length === 0) return;

        const boundsPts = [];
        for (const e of mappedEntries) {
            boundsPts.push([e.geo.lat, e.geo.lng]);
            if (Array.isArray(e.geo.streetLines)) {
                for (const line of e.geo.streetLines) {
                    for (const pt of line) boundsPts.push(pt);
                }
            }
        }
        if (boundsPts.length === 1) {
            map.flyTo(boundsPts[0], 16, { duration: 0.7 });
        } else if (boundsPts.length > 1) {
            map.flyToBounds(L.latLngBounds(boundsPts), { padding: [48, 48], maxZoom: 16, duration: 0.75 });
        }
    }, [mappedEntries]);

    // Primeiro enquadramento automático assim que os primeiros CEPs forem geocodificados
    useEffect(() => {
        if (!hasInitialFitRef.current && mappedEntries.length > 0) {
            hasInitialFitRef.current = true;
            fitAllMappedCeps();
        }
    }, [mappedEntries, fitAllMappedCeps]);

    // Renderiza camadas vetoriais: Zona do Bairro + Traçado Amarelo da Rua + Pinos Interativos
    useEffect(() => {
        const map = mapInstanceRef.current;
        const vectorGroup = vectorLayerGroupRef.current;
        const markerGroup = markerLayerGroupRef.current;
        if (!map || !vectorGroup || !markerGroup) return;

        vectorGroup.clearLayers();
        markerGroup.clearLayers();

        // 1. ZONAS DE BAIRRO (agrupa CEPs do mesmo bairro e desenha perímetro amarelo suave)
        if (showBairroZone && mappedEntries.length > 0) {
            const byBairro = {};
            for (const entry of mappedEntries) {
                const bKey = `${entry.bairro}__${entry.city}`;
                if (!byBairro[bKey]) {
                    byBairro[bKey] = {
                        bairro: entry.bairro,
                        total: 0,
                        pts: [],
                        explicitPolygons: []
                    };
                }
                byBairro[bKey].total += entry.total;
                byBairro[bKey].pts.push([entry.geo.lat, entry.geo.lng]);
                if (Array.isArray(entry.geo.streetLines)) {
                    for (const line of entry.geo.streetLines) {
                        for (const pt of line) byBairro[bKey].pts.push(pt);
                    }
                }
                if (Array.isArray(entry.geo.areaPolygon) && entry.geo.areaPolygon.length >= 4) {
                    byBairro[bKey].explicitPolygons.push(entry.geo.areaPolygon);
                }
            }

            Object.values(byBairro).forEach((bGroup) => {
                const polyCoords =
                    bGroup.explicitPolygons[0] || computePaddedBairroPolygon(bGroup.pts, 0.0021);
                if (polyCoords && polyCoords.length >= 3) {
                    const poly = L.polygon(polyCoords, {
                        color: '#EAB308',
                        weight: 2,
                        opacity: 0.75,
                        dashArray: '6 6',
                        fillColor: '#FACC15',
                        fillOpacity: 0.14
                    });
                    poly.bindTooltip(
                        `<div style="font-weight:900;font-size:11px;color:#854d0e;">🏘️ Bairro: ${bGroup.bairro} (${bGroup.total} reprov.)</div>`,
                        { sticky: true, direction: 'top' }
                    );
                    poly.addTo(vectorGroup);
                }
            });
        }

        // 2. TRAÇADO LUMINOSO AMARELO EM CIMA DA RUA
        if (showStreetTrace) {
            for (const entry of mappedEntries) {
                const isSelected = activeEntry?.key === entry.key;
                const lines = entry.geo.streetLines || [];
                if (lines.length > 0) {
                    for (const line of lines) {
                        // Halo externo amarelo largo tipo marca-texto sobre a rua
                        const outerHalo = L.polyline(line, {
                            color: isSelected ? '#FEF08A' : '#FACC15',
                            weight: isSelected ? 22 : 16,
                            opacity: isSelected ? 0.62 : 0.42,
                            lineCap: 'round',
                            lineJoin: 'round'
                        });
                        outerHalo.on('click', () => setSelectedHeatCep(entry.cep));
                        outerHalo.addTo(vectorGroup);

                        // Núcleo intenso da rua
                        const innerCore = L.polyline(line, {
                            color:
                                entry.nivelCalor === 'CRITICO'
                                    ? '#F97316'
                                    : entry.nivelCalor === 'MODERADO'
                                    ? '#F59E0B'
                                    : '#FDE047',
                            weight: isSelected ? 7 : 5,
                            opacity: 0.95,
                            lineCap: 'round',
                            lineJoin: 'round'
                        });
                        innerCore.bindTooltip(
                            `<div style="font-size:11px;font-weight:800;">🛣️ ${entry.street || entry.logradouro}<br/><span style="color:#ca8a04;">CEP ${entry.cep} • ${entry.total} reprovação(ões)</span></div>`,
                            { sticky: true }
                        );
                        innerCore.on('click', () => setSelectedHeatCep(entry.cep));
                        innerCore.addTo(vectorGroup);
                    }
                }
            }
        }

        // 3. MARCADORES / CONTADORES DE CEP
        if (showPins) {
            for (const entry of mappedEntries) {
                const isSelected = activeEntry?.key === entry.key;
                const bgGradient =
                    entry.nivelCalor === 'CRITICO'
                        ? 'linear-gradient(135deg, #FACC15 0%, #EA580C 55%, #E3000F 100%)'
                        : entry.nivelCalor === 'MODERADO'
                        ? 'linear-gradient(135deg, #FEF08A 0%, #F59E0B 100%)'
                        : 'linear-gradient(135deg, #FEF08A 0%, #FACC15 100%)';
                const textColor = entry.nivelCalor === 'CRITICO' ? '#FFFFFF' : '#171717';
                const ringShadow = isSelected
                    ? '0 0 0 5px rgba(250, 204, 21, 0.55), 0 6px 16px rgba(0,0,0,0.45)'
                    : '0 0 0 3px rgba(250, 204, 21, 0.32), 0 4px 10px rgba(0,0,0,0.35)';

                const icon = L.divIcon({
                    className: 'wf-heat-pin-wrapper',
                    html: `
                        <div style="
                            display:flex;
                            align-items:center;
                            justify-content:center;
                            min-width:${isSelected ? '36px' : '30px'};
                            height:${isSelected ? '36px' : '30px'};
                            padding:0 7px;
                            border-radius:9999px;
                            background:${bgGradient};
                            color:${textColor};
                            font-weight:900;
                            font-size:${isSelected ? '12px' : '11px'};
                            font-family:ui-monospace, SFMono-Regular, Menlo, monospace;
                            border:2px solid #FFFFFF;
                            box-shadow:${ringShadow};
                            transform:${isSelected ? 'scale(1.12)' : 'scale(1)'};
                            transition:transform 0.2s ease;
                            cursor:pointer;
                        ">
                            ${entry.total}x
                        </div>
                    `,
                    iconSize: [36, 36],
                    iconAnchor: [18, 18]
                });

                const marker = L.marker([entry.geo.lat, entry.geo.lng], {
                    icon,
                    zIndexOffset: isSelected ? 1000 : entry.total * 20
                });
                marker.bindTooltip(
                    `<div style="font-size:11px;line-height:1.35;">
                        <strong>CEP ${entry.cep}</strong> (${entry.total} reprov.)<br/>
                        <span>${entry.street || entry.logradouro}</span><br/>
                        <span style="color:#ca8a04;font-weight:700;">Bairro: ${entry.bairro}</span>
                    </div>`,
                    { direction: 'top', offset: [0, -14] }
                );
                marker.on('click', () => setSelectedHeatCep(entry.cep));
                marker.addTo(markerGroup);
            }
        }
    }, [mappedEntries, activeEntry, showStreetTrace, showBairroZone, showPins, setSelectedHeatCep]);

    // Voa suavemente até a rua/bairro quando o usuário clica em um CEP na lista
    const focusOnEntry = useCallback((entry) => {
        setSelectedHeatCep(entry.cep);
        const map = mapInstanceRef.current;
        if (!map || !entry?.geo) return;

        const lines = entry.geo.streetLines || [];
        if (lines.length > 0) {
            const pts = [];
            lines.forEach((l) => l.forEach((p) => pts.push(p)));
            if (pts.length >= 2) {
                map.flyToBounds(L.latLngBounds(pts), { padding: [70, 70], maxZoom: 17, duration: 0.75 });
                return;
            }
        }
        map.flyTo([entry.geo.lat, entry.geo.lng], 16, { duration: 0.75 });
    }, [setSelectedHeatCep]);

    // Enquadra um bairro específico ao clicar no chip do bairro
    const handleSelectBairro = (bairroName) => {
        setSelectedBairro(bairroName);
        const map = mapInstanceRef.current;
        if (!map) return;

        const targetList =
            bairroName === 'TODOS'
                ? heatEntries.filter((e) => e.geo)
                : heatEntries.filter((e) => e.bairro === bairroName && e.geo);

        if (targetList.length === 1) {
            map.flyTo([targetList[0].geo.lat, targetList[0].geo.lng], 16, { duration: 0.7 });
        } else if (targetList.length > 1) {
            const pts = targetList.map((e) => [e.geo.lat, e.geo.lng]);
            map.flyToBounds(L.latLngBounds(pts), { padding: [60, 60], maxZoom: 16, duration: 0.7 });
        }
    };

    const toggleFullscreen = () => {
        setIsFullscreen((prev) => !prev);
        setTimeout(() => {
            if (mapInstanceRef.current) {
                mapInstanceRef.current.invalidateSize();
                drawThermalCanvas();
            }
        }, 120);
    };

    return (
        <div
            ref={wrapperRef}
            className={
                isFullscreen
                    ? 'fixed inset-0 z-50 bg-neutral-50 dark:bg-neutral-950 p-4 overflow-auto flex flex-col gap-4'
                    : 'flex-1 overflow-auto bg-neutral-50/50 dark:bg-neutral-950/50 p-4 space-y-5 animate-fade-in'
            }
        >
            {/* CARDS DE RESUMO DO MAPA DE CALOR */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 shrink-0">
                <div className="p-3.5 rounded-2xl bg-gradient-to-br from-yellow-400/20 via-amber-400/10 to-yellow-500/5 border border-yellow-500/40 flex items-center justify-between shadow-sm">
                    <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-yellow-700 dark:text-yellow-300 block">
                            🟡 Manchas Amarelas no Mapa
                        </span>
                        <span className="text-2xl font-black text-neutral-900 dark:text-white">
                            {mappedEntries.length}{' '}
                            <span className="text-xs font-bold text-neutral-500 dark:text-neutral-400">
                                / {visibleEntries.length} CEPs
                            </span>
                        </span>
                    </div>
                    <Sparkles size={26} className="text-yellow-500" />
                </div>

                <div className="p-3.5 rounded-2xl bg-gradient-to-br from-red-500/15 to-red-600/5 border border-red-500/30 flex items-center justify-between">
                    <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-[#E3000F] block">
                            🔴 Ruas Críticas (3+ Reprov.)
                        </span>
                        <span className="text-2xl font-black text-neutral-900 dark:text-white">
                            {visibleEntries.filter((h) => h.nivelCalor === 'CRITICO').length}{' '}
                            <span className="text-xs text-neutral-400">CEPs</span>
                        </span>
                    </div>
                    <Flame size={26} className="text-[#E3000F] animate-pulse" />
                </div>

                <div className="p-3.5 rounded-2xl bg-gradient-to-br from-amber-500/15 to-orange-500/5 border border-amber-500/30 flex items-center justify-between">
                    <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 block">
                            🟠 Ruas em Alerta (2 Reprov.)
                        </span>
                        <span className="text-2xl font-black text-neutral-900 dark:text-white">
                            {visibleEntries.filter((h) => h.nivelCalor === 'MODERADO').length}{' '}
                            <span className="text-xs text-neutral-400">CEPs</span>
                        </span>
                    </div>
                    <Navigation size={26} className="text-amber-500" />
                </div>

                <div className="p-3.5 rounded-2xl bg-gradient-to-br from-neutral-800/10 to-neutral-900/5 dark:from-white/10 dark:to-white/5 border border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
                    <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block">
                            🏘️ Bairros Impactados
                        </span>
                        <span className="text-2xl font-black text-neutral-900 dark:text-white">
                            {bairrosSummary.length}{' '}
                            <span className="text-xs text-neutral-400">bairros</span>
                        </span>
                    </div>
                    <Building2 size={26} className="text-neutral-500 dark:text-neutral-300" />
                </div>
            </div>

            {/* BARRA DE FILTROS RÁPIDOS POR MOTIVO E BAIRRO */}
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-3.5 shadow-sm flex flex-col gap-3 shrink-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-black uppercase tracking-wider text-neutral-400 mr-1">
                            Motivo:
                        </span>
                        {['TODOS', 'CABEAMENTO', 'SOMENTE HFC', 'REPROVADO', 'CRÉDITO REPROVADO'].map((mot) => (
                            <button
                                key={mot}
                                type="button"
                                onClick={() => setMotivoFilter(mot)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                                    motivoFilter === mot
                                        ? 'bg-[#E3000F] text-white shadow-sm'
                                        : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700'
                                }`}
                            >
                                {mot === 'TODOS' ? 'Todos os Motivos' : mot}
                            </button>
                        ))}
                    </div>

                    {geocodingProgress.active && (
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-yellow-500/15 border border-yellow-500/40 text-yellow-700 dark:text-yellow-300 text-[11px] font-bold">
                            <Loader2 size={13} className="animate-spin" />
                            <span>
                                Pintando ruas e bairros no mapa ({geocodingProgress.done}/{geocodingProgress.total})...
                            </span>
                        </div>
                    )}
                </div>

                {bairrosSummary.length > 0 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
                        <span className="text-[10px] font-black uppercase tracking-wider text-neutral-400 shrink-0 mr-1">
                            Bairros:
                        </span>
                        <button
                            type="button"
                            onClick={() => handleSelectBairro('TODOS')}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 transition-all cursor-pointer ${
                                selectedBairro === 'TODOS'
                                    ? 'bg-yellow-400 text-neutral-950 font-black shadow-sm'
                                    : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700'
                            }`}
                        >
                            Todos ({heatEntries.length})
                        </button>
                        {bairrosSummary.slice(0, 12).map((b) => (
                            <button
                                key={b.bairro}
                                type="button"
                                onClick={() => handleSelectBairro(b.bairro)}
                                className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 transition-all cursor-pointer ${
                                    selectedBairro === b.bairro
                                        ? 'bg-yellow-400 text-neutral-950 font-black shadow-sm'
                                        : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-yellow-500/20'
                                }`}
                            >
                                {b.bairro} ({b.total})
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {/* PAINEL PRINCIPAL: LISTA LATERAL + MAPA COMPLETO INTERATIVO COM MANCHA AMARELA */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1 min-h-[540px]">
                {/* COLUNA ESQUERDA: LISTA DE CEPs / RUAS / BAIRROS */}
                <div className="lg:col-span-4 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 shadow-sm flex flex-col">
                    <div className="flex items-center justify-between pb-3 mb-3 border-b border-neutral-100 dark:border-neutral-800">
                        <div className="flex items-center gap-2">
                            <Flame size={17} className="text-yellow-500" />
                            <h3 className="font-black uppercase text-xs tracking-wider text-neutral-900 dark:text-white">
                                Ruas &amp; Regiões por CEP
                            </h3>
                        </div>
                        <span className="text-[10px] text-neutral-400 font-bold uppercase">
                            {visibleEntries.length} CEP(s)
                        </span>
                    </div>

                    <div className="space-y-2.5 overflow-y-auto max-h-[520px] pr-1 scrollbar-thin flex-1">
                        {visibleEntries.length === 0 ? (
                            <div className="text-center py-12 text-neutral-400 text-xs font-medium">
                                Nenhum CEP registrado para o filtro selecionado.
                            </div>
                        ) : (
                            visibleEntries.map((heat) => {
                                const isSelected = activeEntry?.key === heat.key;
                                return (
                                    <div
                                        key={heat.key}
                                        onClick={() => focusOnEntry(heat)}
                                        className={`p-3 rounded-xl border transition-all cursor-pointer ${
                                            isSelected
                                                ? 'border-yellow-400 bg-yellow-400/10 dark:bg-yellow-400/10 ring-1 ring-yellow-400 shadow-sm'
                                                : 'border-neutral-200 dark:border-neutral-800 hover:border-yellow-400/60 bg-white dark:bg-neutral-900/60'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-2 mb-1">
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span className="font-mono font-black text-xs text-neutral-900 dark:text-white shrink-0">
                                                    {heat.cep}
                                                </span>
                                                <span className="px-2 py-0.5 rounded-md bg-yellow-400/20 text-yellow-800 dark:text-yellow-300 text-[10px] font-bold truncate">
                                                    {heat.bairro}
                                                </span>
                                            </div>
                                            <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border shrink-0 ${heat.badgeColor}`}>
                                                {heat.termoIcon} {heat.total}x
                                            </span>
                                        </div>

                                        <p className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-300 truncate">
                                            {heat.street || heat.logradouro}
                                        </p>

                                        <div className="flex items-center justify-between mt-2 text-[10px] text-neutral-400">
                                            <span className="truncate">
                                                {Object.entries(heat.motivos)
                                                    .map(([m, q]) => `${m} (${q})`)
                                                    .join(' • ')}
                                            </span>
                                            <span className="shrink-0 ml-2 font-bold">
                                                {heat.geo ? '🟡 Mapeado' : '⏳ Localizando'}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

                {/* COLUNA DIREITA: MAPA INTERATIVO COMPLETO */}
                <div className="lg:col-span-8 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 shadow-sm flex flex-col gap-3">
                    {/* TOOLBAR SUPERIOR DO MAPA */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-neutral-100 dark:border-neutral-800">
                        {/* SELETOR DE ESTILO DO MAPA */}
                        <div className="flex items-center gap-1 bg-neutral-100 dark:bg-neutral-800 p-1 rounded-xl">
                            <button
                                type="button"
                                onClick={() => setMapStyle('ruas')}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-all cursor-pointer ${
                                    mapStyle === 'ruas'
                                        ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white shadow-sm'
                                        : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800'
                                }`}
                            >
                                <Sun size={12} /> Ruas
                            </button>
                            <button
                                type="button"
                                onClick={() => setMapStyle('radar')}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-all cursor-pointer ${
                                    mapStyle === 'radar'
                                        ? 'bg-neutral-900 text-yellow-300 shadow-sm'
                                        : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-200'
                                }`}
                            >
                                <Moon size={12} /> Radar Escuro
                            </button>
                            <button
                                type="button"
                                onClick={() => setMapStyle('satelite')}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-all cursor-pointer ${
                                    mapStyle === 'satelite'
                                        ? 'bg-emerald-600 text-white shadow-sm'
                                        : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800'
                                }`}
                            >
                                <Globe size={12} /> Satélite
                            </button>
                        </div>

                        {/* CAMADAS DA MANCHA AMARELA */}
                        <div className="flex flex-wrap items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() => setShowYellowStain((v) => !v)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                                    showYellowStain
                                        ? 'bg-yellow-400/20 border-yellow-500/60 text-yellow-800 dark:text-yellow-300'
                                        : 'bg-neutral-100 dark:bg-neutral-800 border-transparent text-neutral-400'
                                }`}
                                title="Ativar/desativar mancha térmica amarela sobre a região"
                            >
                                🟡 Mancha Amarela
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowStreetTrace((v) => !v)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                                    showStreetTrace
                                        ? 'bg-amber-400/20 border-amber-500/60 text-amber-800 dark:text-amber-300'
                                        : 'bg-neutral-100 dark:bg-neutral-800 border-transparent text-neutral-400'
                                }`}
                                title="Destacar o traçado exato da rua em amarelo"
                            >
                                🛣️ Rua Pintada
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowBairroZone((v) => !v)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                                    showBairroZone
                                        ? 'bg-yellow-500/15 border-yellow-500/50 text-yellow-800 dark:text-yellow-300'
                                        : 'bg-neutral-100 dark:bg-neutral-800 border-transparent text-neutral-400'
                                }`}
                                title="Delimitar perímetro do bairro"
                            >
                                🏘️ Bairro
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowPins((v) => !v)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                                    showPins
                                        ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 border-transparent'
                                        : 'bg-neutral-100 dark:bg-neutral-800 border-transparent text-neutral-400'
                                }`}
                            >
                                📍 Contadores
                            </button>
                            <button
                                type="button"
                                onClick={fitAllMappedCeps}
                                className="p-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 transition-colors cursor-pointer"
                                title="Enquadrar todas as manchas no mapa"
                            >
                                <Crosshair size={15} />
                            </button>
                            <button
                                type="button"
                                onClick={toggleFullscreen}
                                className="p-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 transition-colors cursor-pointer"
                                title={isFullscreen ? 'Sair da tela cheia' : 'Expandir mapa em tela cheia'}
                            >
                                {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                            </button>
                        </div>
                    </div>

                    {/* VIEWPORT DO MAPA LEAFLET + CANVAS DE MANCHA AMARELA */}
                    <style>{`
                        .wf-leaflet-host .leaflet-container {
                            width: 100% !important;
                            height: 100% !important;
                            background: ${mapStyle === 'radar' ? '#0f1117' : '#e5e7eb'} !important;
                        }
                        .wf-leaflet-host .leaflet-container img,
                        .wf-leaflet-host .leaflet-container img.leaflet-tile {
                            max-width: none !important;
                            max-height: none !important;
                        }
                        .wf-radar-mode .leaflet-tile-pane {
                            filter: invert(100%) hue-rotate(180deg) brightness(93%) contrast(96%) saturate(78%);
                        }
                    `}</style>
                    <div
                        className={`wf-leaflet-host ${mapStyle === 'radar' ? 'wf-radar-mode' : ''} relative flex-1 min-h-[450px] h-[480px] rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-800 bg-neutral-900`}
                    >
                        <div ref={mapContainerRef} className="absolute inset-0 w-full h-full z-10" />
                        <canvas
                            ref={thermalCanvasRef}
                            className="pointer-events-none absolute inset-0 z-[405]"
                        />

                        {/* LEGENDA TÉRMICA FLUTUANTE */}
                        <div className="absolute top-3 left-3 z-[420] bg-neutral-950/80 backdrop-blur-md text-white px-3 py-2 rounded-xl border border-white/10 shadow-lg pointer-events-none">
                            <span className="text-[9px] font-black uppercase tracking-widest text-yellow-300 block mb-1">
                                Intensidade da Mancha na Região
                            </span>
                            <div className="flex items-center gap-2 text-[10px] font-semibold">
                                <span className="inline-flex items-center gap-1">
                                    <span className="w-3 h-3 rounded-full bg-yellow-300 inline-block shadow-[0_0_8px_#fde047]" />
                                    1x Rua/Bairro
                                </span>
                                <span className="inline-flex items-center gap-1">
                                    <span className="w-3 h-3 rounded-full bg-amber-400 inline-block shadow-[0_0_8px_#fbbf24]" />
                                    2x Alerta
                                </span>
                                <span className="inline-flex items-center gap-1">
                                    <span className="w-3 h-3 rounded-full bg-gradient-to-r from-yellow-400 to-red-500 inline-block shadow-[0_0_8px_#ef4444]" />
                                    3+ Crítico
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* CARD DETALHADO DA RUA / CEP SELECIONADO */}
                    {activeEntry && (
                        <div className="p-3.5 rounded-xl bg-gradient-to-r from-yellow-400/10 via-amber-500/5 to-transparent border border-yellow-500/40 flex flex-col md:flex-row md:items-center justify-between gap-3">
                            <div className="space-y-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="px-2 py-0.5 rounded bg-yellow-400 text-neutral-950 font-mono font-black text-xs">
                                        CEP {activeEntry.cep}
                                    </span>
                                    <span className="text-xs font-black text-neutral-900 dark:text-white uppercase">
                                        🏘️ {activeEntry.bairro}
                                        {activeEntry.city ? ` • ${activeEntry.city}/${activeEntry.uf}` : ''}
                                    </span>
                                    <span className="text-[10px] font-bold text-amber-700 dark:text-yellow-300">
                                        ({activeEntry.total} reprovação(ões) • {activeEntry.vendedoresCount} vendedor(es))
                                    </span>
                                </div>
                                <p className="text-xs font-semibold text-neutral-700 dark:text-neutral-200 truncate">
                                    🛣️ {activeEntry.street || activeEntry.logradouro}
                                </p>
                                <div className="flex flex-wrap gap-1.5 pt-0.5">
                                    {activeEntry.itens.slice(0, 5).map((it) => (
                                        <span
                                            key={it.id}
                                            className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-[10px] text-neutral-700 dark:text-neutral-300"
                                        >
                                            <strong>Nº {it.numero || 'S/N'}</strong> • {it.motivo} ({getFirstName(it.vendedor)})
                                        </span>
                                    ))}
                                    {activeEntry.itens.length > 5 && (
                                        <span className="text-[10px] text-neutral-400 font-bold self-center">
                                            +{activeEntry.itens.length - 5} registro(s)
                                        </span>
                                    )}
                                </div>
                            </div>

                            <a
                                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                                    `${activeEntry.street || activeEntry.logradouro}, ${activeEntry.bairro}, ${activeEntry.cep}`
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-3.5 py-2 rounded-xl bg-neutral-900 dark:bg-yellow-400 text-white dark:text-neutral-950 text-xs font-black inline-flex items-center justify-center gap-1.5 shrink-0 hover:opacity-90 transition-opacity"
                            >
                                <ExternalLink size={13} />
                                Street View / Maps
                            </a>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
