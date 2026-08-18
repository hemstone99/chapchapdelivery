export const MOMBASA = {
  lat: -4.0435,
  lng: 39.6682,
  zoom: 12,
  bounds: {
    south: -4.45,
    north: -3.82,
    west: 39.48,
    east: 39.88,
  },
};

export const LANDMARKS = [
  { name: 'Fort Jesus, Old Town', lat: -4.0629, lng: 39.6792 },
  { name: 'Nyali Centre', lat: -4.0215, lng: 39.7165 },
  { name: 'City Mall, Nyali', lat: -4.0208, lng: 39.725 },
  { name: 'Moi International Airport', lat: -4.0348, lng: 39.5942 },
  { name: 'Likoni Ferry', lat: -4.0748, lng: 39.6645 },
  { name: 'Bamburi Beach', lat: -3.9965, lng: 39.732 },
  { name: 'Changamwe', lat: -4.0265, lng: 39.63 },
  { name: 'Tudor', lat: -4.038, lng: 39.655 },
  { name: 'Kisauni', lat: -4.01, lng: 39.69 },
  { name: 'Shanzu', lat: -3.975, lng: 39.745 },
  { name: 'Mtwapa', lat: -3.95, lng: 39.744 },
  { name: 'Mama Ngina Waterfront', lat: -4.0615, lng: 39.672 },
  { name: 'Coast General Hospital', lat: -4.056, lng: 39.668 },
  { name: 'Kongowea Market', lat: -4.035, lng: 39.685 },
  { name: 'Nyali Bridge', lat: -4.043, lng: 39.679 },
  { name: 'Bombolulu', lat: -4.005, lng: 39.705 },
  { name: 'Mikindani', lat: -4.018, lng: 39.642 },
  { name: 'Port Reitz', lat: -4.042, lng: 39.61 },
];

export function haversine(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function inMombasa(lat: number, lng: number) {
  const b = MOMBASA.bounds;
  return lat >= b.south && lat <= b.north && lng >= b.west && lng <= b.east;
}
