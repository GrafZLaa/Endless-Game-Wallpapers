// A coarse marine climatology for a point and a day of the year, used when the ship is placed on the map in the
// free mode: sea-surface temperature, surface chlorophyll (water colour), the prevailing wind and the cloudiness.
// It is a zonal model with the main boundary currents, tuned to a few anchors (an estimate, not an atlas):
//  - SST: ~28 °C at the equator, ~15 °C at 45°, ~6 °C at 62°; seasonal swing ±1 °C at the equator to ±4 °C in
//    mid-latitudes; North Atlantic Drift +3 °C (Norwegian Sea), Labrador Current -7 °C, Kuroshio +2 °C,
//    Oyashio -3 °C;
//  - chlorophyll: subtropical gyres ~0.07 mg/m3, a spring bloom at higher latitudes that peaks later further
//    north (PAP observatory 49°N 16.5°W: ~0.55 at the end of April, ~0.15 by June; Irminger Sea in late May ~0.8);
//  - wind: doldrums, trade winds, horse latitudes, westerlies (stronger in winter), polar easterlies.
import { waterOptics } from './regions.js';

const D2R = Math.PI / 180;
const lerpTable = (t, x) => {
  if (x <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) if (x <= t[i][0]) { const [x0, y0] = t[i - 1], [x1, y1] = t[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); }
  return t[t.length - 1][1];
};
const bump = (lat, lon, la0, la1, lo0, lo1, soft = 4) => {
  const s = (x, a, b) => Math.min(1, Math.max(0, (x - a) / soft)) * Math.min(1, Math.max(0, (b - x) / soft));
  return s(lat, la0, la1) * s(lon, lo0, lo1);
};

export function climateAt(lat, lon, doy) {
  const a = Math.abs(lat), north = lat >= 0;
  lon = ((lon + 540) % 360) - 180;
  // +1 at the warmest time of the year for the sea (late August in the north, February in the south)
  const summer = Math.cos(2 * Math.PI * (doy - (north ? 236 : 54)) / 365);
  let sst = 28 * Math.cos(a * D2R) ** 1.5 - 1 + summer * (1 + 3 * Math.sin(Math.min(a, 90) * 2 * D2R));
  sst += 3 * bump(lat, lon, 54, 74, -22, 20) - 7 * bump(lat, lon, 42, 64, -66, -46) + 2 * bump(lat, lon, 24, 40, 122, 150) - 3 * bump(lat, lon, 38, 52, 140, 165);
  sst = Math.max(-1.8, Math.min(30.5, sst));
  // chlorophyll: base by latitude plus the spring bloom
  const base = lerpTable([[0, 0.18], [8, 0.12], [14, 0.07], [32, 0.08], [40, 0.15], [48, 0.18], [58, 0.25], [70, 0.3]], a);
  const amp = lerpTable([[34, 0], [42, 0.3], [48, 0.37], [56, 0.6], [62, 0.8], [72, 0.8]], a);
  const peak = 120 + (a - 48) * 2.5 + (north ? 0 : 182);
  const dd = ((doy - peak + 547) % 365) - 182;
  const chl = base + amp * Math.exp(-((dd / 25) ** 2));
  // prevailing 10 m wind (m/s) and its direction (bearing it blows FROM)
  let wind = lerpTable([[0, 4], [6, 5], [12, 7], [22, 7.5], [30, 5.5], [36, 7], [45, 9], [55, 10], [62, 9], [72, 8]], a);
  if (a > 35) wind += 2.5 * Math.max(0, -summer) * Math.min(1, (a - 35) / 10);
  const from = a < 30 ? (north ? 60 : 120) : a < 62 ? (north ? 250 : 290) : (north ? 80 : 100);
  const cloud = Math.min(0.95, lerpTable([[0, 0.62], [8, 0.55], [18, 0.4], [28, 0.42], [38, 0.62], [48, 0.78], [58, 0.84], [70, 0.82]], a) + 0.05 * Math.max(0, -summer));
  const swell = lerpTable([[0, 0.6], [15, 0.9], [30, 0.9], [42, 1.3], [55, 1.6], [70, 1.3]], a);
  const weather = wind >= 16 ? 'gale' : cloud > 0.8 ? (wind > 11 ? 'rain' : 'overcast') : cloud > 0.6 ? 'cloudy' : cloud > 0.42 ? 'fair' : 'clear';
  return { sst: +sst.toFixed(1), chl: +chl.toFixed(3), wind: +wind.toFixed(1), from, cloud: +cloud.toFixed(2), swell, weather };
}

// a water region for a point on the map (same shape as REGIONS entries)
export function climateRegion(lat, lon, doy) {
  const c = climateAt(lat, lon, doy);
  const ns = `${Math.abs(lat).toFixed(1)}° ${lat >= 0 ? 'с. ш.' : 'ю. ш.'}`, ew = `${Math.abs(lon).toFixed(1)}° ${lon >= 0 ? 'в. д.' : 'з. д.'}`;
  return { name: `Открытый океан · ${ns} ${ew}`, latitude: lat, longitude: lon, timezone: Math.round(lon / 15), temperature: c.sst, ...waterOptics(c.chl), climate: c };
}
