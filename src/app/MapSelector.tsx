"use client";

import { useEffect, useRef, useCallback } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

interface MapSelectorProps {
  onBboxChange: (bbox: { north: number; south: number; east: number; west: number }) => void;
  geojson: GeoJSON.FeatureCollection | null;
  tileUrl: string | null;
}

export default function MapSelector({ onBboxChange, geojson, tileUrl }: MapSelectorProps) {
  const mapRef = useRef<L.Map | null>(null);
  const rectangleRef = useRef<L.Rectangle | null>(null);
  const geojsonLayerRef = useRef<L.GeoJSON | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const drawingRef = useRef(false);
  const startCornerRef = useRef<L.LatLng | null>(null);

  useEffect(() => {
    if (mapRef.current) return;

    const map = L.map("map-container", {
      center: [10.0, 0.0],
      zoom: 6,
    });

    // OpenStreetMap base layer
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;

    // Draw rectangle on map click-drag
    map.on("mousedown", (e: L.LeafletMouseEvent) => {
      if (e.originalEvent.button !== 0) return;
      drawingRef.current = true;
      startCornerRef.current = e.latlng;
      if (rectangleRef.current) {
        map.removeLayer(rectangleRef.current);
        rectangleRef.current = null;
      }
      map.dragging.disable();
    });

    map.on("mousemove", (e: L.LeafletMouseEvent) => {
      if (!drawingRef.current || !startCornerRef.current) return;
      const bounds = L.latLngBounds(startCornerRef.current, e.latlng);
      if (rectangleRef.current) {
        rectangleRef.current.setBounds(bounds);
      } else {
        rectangleRef.current = L.rectangle(bounds, {
          color: "#10b981",
          weight: 2,
          fillOpacity: 0.15,
        }).addTo(map);
      }
    });

    map.on("mouseup", (e: L.LeafletMouseEvent) => {
      if (!drawingRef.current || !startCornerRef.current) return;
      drawingRef.current = false;
      map.dragging.enable();

      const bounds = L.latLngBounds(startCornerRef.current, e.latlng);
      const ne = bounds.getNorthEast();
      const sw = bounds.getSouthWest();

      onBboxChange({
        north: ne.lat,
        south: sw.lat,
        east: ne.lng,
        west: sw.lng,
      });
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update GeoJSON overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (geojsonLayerRef.current) {
      map.removeLayer(geojsonLayerRef.current);
      geojsonLayerRef.current = null;
    }

    if (geojson) {
      geojsonLayerRef.current = L.geoJSON(geojson, {
        style: {
          color: "#f59e0b",
          weight: 2,
          fillOpacity: 0.1,
        },
      }).addTo(map);
    }
  }, [geojson]);

  // Update tile overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    if (tileUrl) {
      tileLayerRef.current = L.tileLayer(tileUrl, {
        opacity: 0.7,
        maxZoom: 18,
      }).addTo(map);
    }
  }, [tileUrl]);

  return <div id="map-container" className="w-full h-full" />;
}