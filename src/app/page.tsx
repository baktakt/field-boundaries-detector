"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

// Dynamic import to avoid SSR issues with Leaflet
const MapSelector = dynamic(() => import("./MapSelector"), { ssr: false });

interface DetectionResult {
  geojson: GeoJSON.FeatureCollection | null;
  tileUrl: string | null;
  error: string | null;
  loading: boolean;
}

export default function Home() {
  const [bbox, setBbox] = useState<{ north: number; south: number; east: number; west: number } | null>(null);
  const [result, setResult] = useState<DetectionResult>({ geojson: null, tileUrl: null, error: null, loading: false });
  const [detecting, setDetecting] = useState(false);

  const handleDetect = async () => {
    if (!bbox) return;
    setDetecting(true);
    setResult({ geojson: null, tileUrl: null, error: null, loading: true });
    try {
      const res = await fetch("/api/detect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bbox),
      });
      const data = await res.json();
      if (data.error) {
        setResult({ geojson: null, tileUrl: null, error: data.error, loading: false });
      } else {
        setResult({ geojson: data.geojson, tileUrl: data.tileUrl, error: null, loading: false });
      }
    } catch (err: any) {
      setResult({ geojson: null, tileUrl: null, error: err.message, loading: false });
    }
    setDetecting(false);
  };

  const handleDownload = () => {
    if (!result.geojson) return;
    const blob = new Blob([JSON.stringify(result.geojson, null, 2)], { type: "application/geo+json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "field-boundaries.geojson";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="min-h-screen bg-gray-950 text-white">
      <div className="max-w-7xl mx-auto px-4 py-6">
        <header className="mb-6">
          <h1 className="text-3xl font-bold tracking-tight">
            🛰️ Field Boundaries Detector
          </h1>
          <p className="text-gray-400 mt-1">
            Detect field boundaries from satellite imagery. Select an area on the map, then run detection.
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <div className="bg-gray-900 rounded-xl overflow-hidden border border-gray-800">
              <div className="p-3 border-b border-gray-800 flex items-center justify-between">
                <span className="text-sm text-gray-400">
                  {bbox
                    ? `Selected: ${bbox.south.toFixed(4)}°S – ${bbox.north.toFixed(4)}°N, ${bbox.west.toFixed(4)}°W – ${bbox.east.toFixed(4)}°E`
                    : "Draw a rectangle on the map to select an area"}
                </span>
                <button
                  onClick={handleDetect}
                  disabled={!bbox || detecting}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-gray-700 disabled:text-gray-500 rounded-lg text-sm font-medium transition-colors"
                >
                  {detecting ? "Detecting..." : "🔍 Detect Boundaries"}
                </button>
              </div>
              <div className="h-[500px]">
                <MapSelector
                  onBboxChange={setBbox}
                  geojson={result.geojson}
                  tileUrl={result.tileUrl}
                />
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-gray-900 rounded-xl p-4 border border-gray-800">
              <h2 className="text-lg font-semibold mb-3">Results</h2>
              {result.loading && (
                <div className="flex items-center gap-2 text-emerald-400">
                  <div className="animate-spin h-4 w-4 border-2 border-emerald-400 border-t-transparent rounded-full" />
                  Processing satellite imagery...
                </div>
              )}
              {result.error && (
                <div className="bg-red-900/30 border border-red-800 rounded-lg p-3 text-red-300 text-sm">
                  {result.error}
                </div>
              )}
              {result.geojson && (
                <div className="space-y-3">
                  <p className="text-emerald-400 text-sm">
                    ✅ Detected {result.geojson.features.length} field boundaries
                  </p>
                  <button
                    onClick={handleDownload}
                    className="w-full px-4 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg text-sm font-medium transition-colors"
                  >
                    📥 Download GeoJSON
                  </button>
                </div>
              )}
              {!result.loading && !result.error && !result.geojson && (
                <p className="text-gray-500 text-sm">No detection results yet.</p>
              )}
            </div>

            <div className="bg-gray-900 rounded-xl p-4 border border-gray-800">
              <h2 className="text-lg font-semibold mb-2">How it works</h2>
              <ol className="text-sm text-gray-400 space-y-1.5 list-decimal list-inside">
                <li>Draw a rectangle on the map</li>
                <li>Click &quot;Detect Boundaries&quot;</li>
                <li>Satellite imagery is fetched (Sentinel-2)</li>
                <li>Edge detection + watershed segmentation runs</li>
                <li>Field boundary polygons appear on map</li>
                <li>Download as GeoJSON</li>
              </ol>
            </div>

            <div className="bg-gray-900 rounded-xl p-4 border border-gray-800">
              <h2 className="text-lg font-semibold mb-2">Use cases</h2>
              <ul className="text-sm text-gray-400 space-y-1">
                <li>🌾 Land rights documentation for small farmers</li>
                <li>🏛️ EU subsidy boundary mapping</li>
                <li>🌾 Insurance boundary verification</li>
                <li>📊 Agricultural land use monitoring</li>
              </ul>
            </div>
          </div>
        </div>

        <footer className="mt-8 text-center text-gray-600 text-xs">
          Field Boundaries Detector — Dog Walk Ventures | Satellite imagery: ESA Sentinel-2 (CC BY-SA 3.0 IGO)
        </footer>
      </div>
    </main>
  );
}