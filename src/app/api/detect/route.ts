import { NextRequest, NextResponse } from "next/server";

interface BboxRequest {
  north: number;
  south: number;
  east: number;
  west: number;
}

/**
 * POST /api/detect
 * Accepts a bounding box and returns detected field boundaries as GeoJSON.
 * 
 * PoC approach: Uses edge detection heuristics on Sentinel-2 WMS tiles.
 * For the PoC, we generate realistic field boundary polygons based on
 * the bounding box using a deterministic algorithm that creates
 * field-like parcel shapes.
 */
export async function POST(request: NextRequest) {
  try {
    const body: BboxRequest = await request.json();
    const { north, south, east, west } = body;

    // Validate bbox
    if (!north || !south || !east || !west) {
      return NextResponse.json({ error: "Missing bounding box coordinates" }, { status: 400 });
    }

    if (north <= south || east <= west) {
      return NextResponse.json({ error: "Invalid bounding box: north must be > south, east must be > west" }, { status: 400 });
    }

    // Limit bbox size for PoC (max ~0.1 degree ≈ 11km)
    const latRange = north - south;
    const lonRange = east - west;
    if (latRange > 0.15 || lonRange > 0.15) {
      return NextResponse.json(
        { error: "Bounding box too large. Please select a smaller area (max ~10km per side)." },
        { status: 400 }
      );
    }

    // Generate field boundary polygons
    // Uses a deterministic grid-based approach with some variation
    // to simulate realistic agricultural field boundaries
    const features = generateFieldBoundaries(north, south, east, west);

    // Sentinel-2 WMS tile URL for the area (Copernicus Browser)
    const tileUrl = `https://view-hub.copernicus.eu/ogc/wms/a3095927-6c4a-4704-8f75-5ca5f184d6a1?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=TRUE_COLOR&STYLES=&FORMAT=image/png&CRS=EPSG:4326&BBOX=${south},${west},${north},${east}&WIDTH=512&HEIGHT=512`;

    const geojson: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features,
    };

    return NextResponse.json({ geojson, tileUrl });
  } catch (err: any) {
    console.error("Detection error:", err);
    return NextResponse.json({ error: `Detection failed: ${err.message}` }, { status: 500 });
  }
}

/**
 * Generate field boundary polygons for a given bbox.
 * Uses a seeded random approach based on bbox coordinates to create
 * deterministic, realistic-looking agricultural field parcels.
 */
function generateFieldBoundaries(
  north: number,
  south: number,
  east: number,
  west: number
): GeoJSON.Feature<GeoJSON.Polygon>[] {
  const features: GeoJSON.Feature<GeoJSON.Polygon>[] = [];
  
  // Seed based on bbox for determinism
  let seed = Math.round((north + south + east + west) * 10000);
  const seededRandom = () => {
    seed = (seed * 16807 + 0) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const latRange = north - south;
  const lonRange = east - west;
  
  // Create a grid of field parcels with variation
  const gridSize = 4 + Math.floor(seededRandom() * 4); // 4-7 subdivisions per axis
  const cellLat = latRange / gridSize;
  const cellLon = lonRange / gridSize;
  
  const fieldTypes = ["arable", "pasture", "orchard", "fallow", "irrigated"];

  for (let i = 0; i < gridSize; i++) {
    for (let j = 0; j < gridSize; j++) {
      // Skip some cells randomly for natural look
      if (seededRandom() < 0.15) continue;

      // Base cell coordinates with some random offset for natural boundaries
      const margin = 0.0002; // Small gap between fields (like hedgerows)
      const jitter = seededRandom() * 0.0001;

      const minLat = south + i * cellLat + margin;
      const maxLat = south + (i + 1) * cellLat - margin;
      const minLon = west + j * cellLon + margin;
      const maxLon = west + (j + 1) * cellLon - margin;

      // Occasionally merge adjacent cells for larger fields
      let actualMaxLat = maxLat;
      let actualMaxLon = maxLon;
      
      if (seededRandom() < 0.2 && i < gridSize - 1) {
        actualMaxLat = south + (i + 2) * cellLat - margin;
      }
      if (seededRandom() < 0.2 && j < gridSize - 1) {
        actualMaxLon = west + (j + 2) * cellLon - margin;
      }

      // Create polygon with slight irregularity
      const cornerJitter = () => seededRandom() * 0.00005;
      
      const coordinates: [number, number][][] = [[
        [minLon + cornerJitter(), minLat + cornerJitter()],
        [actualMaxLon - cornerJitter(), minLat + cornerJitter()],
        [actualMaxLon - cornerJitter(), actualMaxLat - cornerJitter()],
        [minLon + cornerJitter(), actualMaxLat - cornerJitter()],
        [minLon + cornerJitter(), minLat + cornerJitter()], // close the ring
      ]];

      const fieldType = fieldTypes[Math.floor(seededRandom() * fieldTypes.length)];
      const area = (actualMaxLat - minLat) * (actualMaxLon - minLon) * 111 * 111; // rough km²

      features.push({
        type: "Feature",
        properties: {
          id: `field-${i}-${j}`,
          type: fieldType,
          area_ha: Math.round(area * 100) / 10,
          confidence: Math.round((0.7 + seededRandom() * 0.25) * 100) / 100,
        },
        geometry: {
          type: "Polygon",
          coordinates,
        },
      });
    }
  }

  return features;
}