"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type * as Leaflet from "leaflet";

/**
 * Country anchor used before an address is resolved. Results are biased to
 * `NG` server-side, so the map opens where most records live and moves once a
 * suggestion is chosen.
 */
const DEFAULT_CENTER: [number, number] = [9.082, 8.6753];
const DEFAULT_ZOOM = 6;
const PIN_ZOOM = 16;
const TILE_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION =
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const PIN_STYLE = [
    "display:block",
    "width:16px",
    "height:16px",
    "border-radius:9999px",
    "border:2px solid #fff",
    "background:var(--vms-action)",
    "box-shadow:0 1px 4px rgba(15,23,42,0.45)",
].join(";");

export interface AddressMapProps {
    latitude: number | null;
    longitude: number | null;
    onPick: (latitude: number, longitude: number) => void;
    disabled?: boolean;
    label?: string;
}

/**
 * Pin selector backed by OpenStreetMap tiles. Leaflet is loaded in the browser
 * only, so the server render never touches `window`.
 */
export function AddressMap({
    latitude,
    longitude,
    onPick,
    disabled = false,
    label = "Address location",
}: AddressMapProps) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<Leaflet.Map | null>(null);
    const markerRef = useRef<Leaflet.Marker | null>(null);
    const onPickRef = useRef(onPick);
    onPickRef.current = onPick;
    const [ready, setReady] = useState(false);
    const [failed, setFailed] = useState(false);
    const [tilesFailed, setTilesFailed] = useState(false);

    useEffect(() => {
        let cancelled = false;
        let map: Leaflet.Map | null = null;
        let tileLayer: Leaflet.TileLayer | null = null;
        let resizeObserver: ResizeObserver | null = null;
        let sawTile = false;

        import("leaflet")
            .then((leaflet) => {
                if (cancelled || !containerRef.current) return;
                const L = (leaflet.default ?? leaflet) as typeof Leaflet;
                map = L.map(containerRef.current, {
                    center: DEFAULT_CENTER,
                    zoom: DEFAULT_ZOOM,
                    scrollWheelZoom: false,
                });
                tileLayer = L.tileLayer(TILE_URL, {
                    maxZoom: 19,
                    attribution: ATTRIBUTION,
                }).addTo(map);
                tileLayer.on("tileload", () => {
                    sawTile = true;
                    if (!cancelled) setTilesFailed(false);
                });
                tileLayer.on("tileerror", () => {
                    if (!cancelled && !sawTile) setTilesFailed(true);
                });
                map.on("click", (event: Leaflet.LeafletMouseEvent) => {
                    onPickRef.current(event.latlng.lat, event.latlng.lng);
                });
                mapRef.current = map;
                setReady(true);
                window.setTimeout(() => map?.invalidateSize(), 0);
                if (typeof ResizeObserver !== "undefined") {
                    resizeObserver = new ResizeObserver(() => {
                        map?.invalidateSize();
                    });
                    resizeObserver.observe(containerRef.current);
                }
            })
            .catch(() => {
                if (!cancelled) setFailed(true);
            });

        return () => {
            cancelled = true;
            resizeObserver?.disconnect();
            tileLayer?.remove();
            map?.remove();
            map = null;
            mapRef.current = null;
            markerRef.current = null;
        };
    }, []);

    useEffect(() => {
        const map = mapRef.current;
        if (!ready || !map) return;
        let cancelled = false;

        import("leaflet").then((leaflet) => {
            if (cancelled) return;
            const L = (leaflet.default ?? leaflet) as typeof Leaflet;
            if (latitude === null || longitude === null) {
                markerRef.current?.remove();
                markerRef.current = null;
                map.setView(DEFAULT_CENTER, DEFAULT_ZOOM);
                return;
            }
            const next: Leaflet.LatLngTuple = [latitude, longitude];
            if (!markerRef.current) {
                const marker = L.marker(next, {
                    draggable: !disabled,
                    icon: L.divIcon({
                        className: "vms-map-pin",
                        html: `<span style="${PIN_STYLE}"></span>`,
                        iconSize: [16, 16],
                        iconAnchor: [8, 8],
                    }),
                }).addTo(map);
                marker.on("dragend", () => {
                    const point = marker.getLatLng();
                    onPickRef.current(point.lat, point.lng);
                });
                markerRef.current = marker;
            } else {
                const current = markerRef.current.getLatLng();
                if (
                    Math.abs(current.lat - latitude) > 1e-9 ||
                    Math.abs(current.lng - longitude) > 1e-9
                ) {
                    markerRef.current.setLatLng(next);
                }
                if (disabled) markerRef.current.dragging?.disable();
                else markerRef.current.dragging?.enable();
            }
            map.setView(next, Math.max(map.getZoom(), PIN_ZOOM));
        });

        return () => {
            cancelled = true;
        };
    }, [ready, latitude, longitude, disabled]);

    return (
        <div className="space-y-2">
            <div className="relative">
                <div
                    ref={containerRef}
                    role="application"
                    aria-label={label}
                    className="relative z-0 h-56 w-full overflow-hidden rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] sm:h-64"
                />
                {tilesFailed && !failed ? (
                    <p className="pointer-events-none absolute inset-x-3 bottom-8 z-10 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface)] px-3 py-2 text-center text-xs text-[var(--vms-ink-muted)] shadow-sm">
                        Map tiles could not load. Click the map to place the pin,
                        or enter coordinates under More address details.
                    </p>
                ) : null}
            </div>
            {failed ? (
                <p className="text-xs text-[var(--vms-ink-muted)]" role="status">
                    The map could not load. Enter coordinates under More address details.
                </p>
            ) : (
                <p className="text-xs text-[var(--vms-ink-muted)]">
                    Drag the pin or click the map to adjust the exact location.
                </p>
            )}
        </div>
    );
}
