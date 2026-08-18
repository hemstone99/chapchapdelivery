import { cors } from './_auth.js';

const VIEWBOX = '39.48,-3.82,39.88,-4.45';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { q, lat, lng, from, to } = req.query || {};

    if (from && to) {
      const [lat1, lng1] = String(from).split(',').map(Number);
      const [lat2, lng2] = String(to).split(',').map(Number);
      const url = `https://router.project-osrm.org/route/v1/driving/${lng1},${lat1};${lng2},${lat2}?overview=full&geometries=geojson`;
      const r = await fetch(url);
      const j = await r.json();
      if (!j.routes?.[0]) {
        const d = haversine(lat1, lng1, lat2, lng2);
        return res.status(200).json({
          distance_km: Number(d.toFixed(2)),
          eta_mins: Math.max(4, Math.round((d / 22) * 60)),
          geometry: [
            [lat1, lng1],
            [lat2, lng2],
          ],
        });
      }
      const route = j.routes[0];
      const coords = (route.geometry?.coordinates || []).map((c) => [c[1], c[0]]);
      return res.status(200).json({
        distance_km: Number((route.distance / 1000).toFixed(2)),
        eta_mins: Math.max(4, Math.round(route.duration / 60)),
        geometry: coords,
      });
    }

    if (lat && lng) {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=17`;
      const r = await fetch(url, { headers: { 'User-Agent': 'ChapChap-Mombasa/1.0' } });
      const j = await r.json();
      return res.status(200).json({
        address: j.display_name || `${lat}, ${lng}`,
        lat: Number(lat),
        lng: Number(lng),
      });
    }

    if (q) {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(q + ' Mombasa Kenya')}&countrycodes=ke&viewbox=${VIEWBOX}&bounded=1&limit=6`;
      const r = await fetch(url, { headers: { 'User-Agent': 'ChapChap-Mombasa/1.0' } });
      const j = await r.json();
      const results = (Array.isArray(j) ? j : []).map((x) => ({
        address: x.display_name,
        lat: Number(x.lat),
        lng: Number(x.lon),
      }));
      return res.status(200).json(results);
    }

    res.status(400).json({ error: 'Provide q, lat/lng, or from/to' });
  } catch (err) {
    console.error('geo error', err);
    res.status(500).json({ error: err.message });
  }
}

function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
