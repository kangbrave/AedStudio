// Lightweight EXIF GPS/DateTime Reader & Indonesian Reverse Geocoding Engine
// Zero external dependencies, <128 KB binary header slice, works statically on Netlify & AI Studio

export interface TimemarkResolvedLocation {
  address: string; // Lokasi lengkap: misal "Jl. Bebedahan, Malangbong, Garut 44188"
  coords: string;  // Koordinat GPS: misal "-7.056840, 108.086420"
  lat: number;
  lon: number;
  source: 'gps' | 'exif' | 'manual';
}

export interface ExifTimemarkMetadata {
  lat?: number;
  lon?: number;
  dateObj?: Date;
  timeStr?: string;
  dateStr?: string;
}

export function formatIndonesianClockAndDate(date: Date): { timeStr: string; dateStr: string } {
  const offsetMin = -date.getTimezoneOffset();
  let tzLabel = 'WIB';
  if (offsetMin === 480) tzLabel = 'WITA';
  else if (offsetMin === 540) tzLabel = 'WIT';
  else if (offsetMin !== 420) tzLabel = 'WIB';

  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const timeStr = `${hh}:${mm} ${tzLabel}`;
  const dateStr = date.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
  return { timeStr, dateStr };
}

export function formatGpsCoordinatePair(lat: number, lon: number): string {
  const ns = lat >= 0 ? 'LU' : 'LS';
  const ew = lon >= 0 ? 'BT' : 'BB';
  return `${lat.toFixed(6)}, ${lon.toFixed(6)} (${Math.abs(lat).toFixed(4)}°${ns} ${Math.abs(lon).toFixed(4)}°${ew})`;
}

export function parseManualCoordinateString(raw: string): { lat: number; lon: number } | null {
  const cleaned = raw.replace(/gps\s*:?/i, '').trim();
  const matches = cleaned.match(/-?\d+(?:\.\d+)?/g);
  if (!matches || matches.length < 2) return null;
  const lat = parseFloat(matches[0]);
  const lon = parseFloat(matches[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon };
}

function normalizeIndonesianStreet(raw: string): string {
  let s = raw.trim();
  s = s.replace(/^jalan\s+/i, 'Jl. ');
  s = s.replace(/^jln\.?\s+/i, 'Jl. ');
  s = s.replace(/^gang\s+/i, 'Gg. ');
  s = s.replace(/^kampung\s+/i, 'Kp. ');
  return s;
}

function stripAdminPrefix(raw: string): string {
  return raw
    .trim()
    .replace(/^(kecamatan|kec\.?|kabupaten|kab\.?|distrik|kapanewon|kemantren)\s+/i, '')
    .trim();
}

/**
 * Resolves GPS (lat, lon) into a complete Indonesian street address:
 * e.g. "Jl. Bebedahan, Malangbong, Garut 44188"
 */
export async function reverseGeocodeIndonesia(lat: number, lon: number): Promise<string> {
  // Primary: OpenStreetMap Nominatim (rich street + kecamatan + kabupaten/kota + kode pos in Indonesia)
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 6500);
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat.toFixed(6)
    )}&lon=${encodeURIComponent(lon.toFixed(6))}&zoom=18&addressdetails=1&accept-language=id`;

    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' }
    });
    window.clearTimeout(timer);

    if (res.ok) {
      const data = await res.json();
      const addr: Record<string, string | undefined> = data?.address || {};

      // 1. Jalan / Kampung / Desa terdekat
      const rawStreet =
        addr.road ||
        addr.pedestrian ||
        addr.residential ||
        addr.living_street ||
        addr.footway ||
        addr.path ||
        addr.hamlet ||
        addr.neighbourhood ||
        addr.quarter ||
        addr.subdivision ||
        addr.amenity ||
        addr.building ||
        addr.village ||
        '';

      let streetPart = rawStreet ? normalizeIndonesianStreet(rawStreet) : '';
      if (streetPart && addr.house_number && !streetPart.includes(addr.house_number)) {
        streetPart = `${streetPart} No. ${addr.house_number}`;
      }

      // 2. Desa / Kelurahan (jika berbeda dari jalan)
      const villageRaw = addr.village || addr.quarter || addr.neighbourhood || '';
      const villageClean = villageRaw ? stripAdminPrefix(villageRaw) : '';

      // 3. Kecamatan (suburb / municipality / city_district / town)
      const subdistrictRaw =
        addr.municipality ||
        addr.city_district ||
        addr.suburb ||
        addr.town ||
        addr.district ||
        '';
      const subdistrictPart = subdistrictRaw ? stripAdminPrefix(subdistrictRaw) : '';

      // 4. Kabupaten / Kota + Kode Pos
      const regencyOrCityRaw =
        addr.city ||
        addr.county ||
        addr.regency ||
        addr.state_district ||
        addr.state ||
        '';
      let cityPart = regencyOrCityRaw ? stripAdminPrefix(regencyOrCityRaw) : '';
      const postcode = (addr.postcode || '').trim();

      const segments: string[] = [];
      const pushUnique = (val: string) => {
        if (!val) return;
        const lower = val.toLowerCase();
        if (!segments.some((s) => s.toLowerCase() === lower || s.toLowerCase().includes(lower))) {
          segments.push(val);
        }
      };

      pushUnique(streetPart);
      if (!streetPart && villageClean) {
        pushUnique(villageClean);
      } else if (
        villageClean &&
        subdistrictPart &&
        villageClean.toLowerCase() !== subdistrictPart.toLowerCase() &&
        segments.length < 2 &&
        streetPart.length < 22
      ) {
        pushUnique(villageClean);
      }
      pushUnique(subdistrictPart);

      if (cityPart && postcode) {
        segments.push(`${cityPart} ${postcode}`);
      } else if (cityPart) {
        pushUnique(cityPart);
      } else if (postcode && segments.length > 0) {
        segments[segments.length - 1] = `${segments[segments.length - 1]} ${postcode}`;
      }

      if (segments.length >= 2) {
        return segments.join(', ');
      }
      if (typeof data?.display_name === 'string' && data.display_name.trim()) {
        return data.display_name
          .split(',')
          .map((p: string) => p.trim())
          .filter((p: string) => p && p.toLowerCase() !== 'indonesia')
          .slice(0, 4)
          .join(', ');
      }
    }
  } catch {
    // Proceed to fallback provider
  }

  // Fallback: BigDataCloud client-side reverse geocoder (CORS-open, fast)
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5500);
    const bdcUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
      lat
    )}&longitude=${encodeURIComponent(lon)}&localityLanguage=id`;
    const res = await fetch(bdcUrl, { signal: controller.signal });
    window.clearTimeout(timer);

    if (res.ok) {
      const d = await res.json();
      const locality = stripAdminPrefix(String(d?.locality || ''));
      const city = stripAdminPrefix(String(d?.city || d?.principalSubdivision || ''));
      const postcode = String(d?.postcode || '').trim();
      const parts: string[] = [];
      if (locality) parts.push(locality);
      if (city && city.toLowerCase() !== locality.toLowerCase()) {
        parts.push(postcode ? `${city} ${postcode}` : city);
      } else if (postcode && parts.length > 0) {
        parts[parts.length - 1] = `${parts[parts.length - 1]} ${postcode}`;
      }
      if (parts.length > 0) return parts.join(', ');
    }
  } catch {
    // Ignore network error
  }

  return `Lokasi Terverifikasi (${lat.toFixed(5)}, ${lon.toFixed(5)})`;
}

/**
 * Fetches high-accuracy device GPS and resolves full Indonesian street address + GPS coordinates
 */
export async function detectBrowserLocationComplete(): Promise<TimemarkResolvedLocation> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    throw new Error('Fitur GPS tidak tersedia di peramban perangkat ini.');
  }

  const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 30000
    });
  }).catch((err: GeolocationPositionError | Error) => {
    if ('code' in err && err.code === 1) {
      throw new Error('Izin akses lokasi ditolak. Aktifkan izin lokasi di browser atau ketik alamat manual.');
    }
    throw new Error('Sinyal GPS belum terkunci. Pastikan GPS aktif atau masukkan koordinat secara manual.');
  });

  const lat = pos.coords.latitude;
  const lon = pos.coords.longitude;
  const coords = formatGpsCoordinatePair(lat, lon);
  const address = await reverseGeocodeIndonesia(lat, lon);

  return {
    address,
    coords,
    lat,
    lon,
    source: 'gps'
  };
}

/**
 * Ultra-lightweight JPEG APP1 EXIF binary parser (reads max 128 KB slice from File, 0 external libraries).
 * Extracts GPS Latitude/Longitude & Original Capture Timestamp if embedded by smartphone camera.
 */
export async function extractExifGpsAndTime(file: File): Promise<ExifTimemarkMetadata | null> {
  if (!file.type.includes('jpeg') && !file.type.includes('jpg') && !/\.(jpe?g)$/i.test(file.name)) {
    return null;
  }

  try {
    const slice = file.slice(0, 131072);
    const buf = await slice.arrayBuffer();
    const view = new DataView(buf);
    if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) {
      return null;
    }

    let offset = 2;
    while (offset + 4 < view.byteLength) {
      const marker = view.getUint16(offset, false);
      offset += 2;
      if (marker === 0xffda || marker === 0xffd9) break;
      const segLen = view.getUint16(offset, false);
      if (segLen < 2 || offset + segLen > view.byteLength) break;

      // APP1 Exif header: "Exif\0\0"
      if (
        marker === 0xffe1 &&
        segLen >= 14 &&
        view.getUint32(offset + 2, false) === 0x45786966 &&
        view.getUint16(offset + 6, false) === 0x0000
      ) {
        return parseTiffBlock(view, offset + 8, segLen - 8);
      }
      offset += segLen;
    }
  } catch {
    return null;
  }
  return null;
}

function parseTiffBlock(view: DataView, tiffStart: number, maxLen: number): ExifTimemarkMetadata | null {
  const limit = Math.min(view.byteLength, tiffStart + maxLen);
  if (tiffStart + 8 > limit) return null;

  const byteOrder = view.getUint16(tiffStart, false);
  const little = byteOrder === 0x4949; // "II"
  if (!little && byteOrder !== 0x4d4d) return null;

  if (view.getUint16(tiffStart + 2, little) !== 0x002a) return null;
  const ifd0Rel = view.getUint32(tiffStart + 4, little);
  const ifd0Off = tiffStart + ifd0Rel;
  if (ifd0Off + 2 > limit) return null;

  const readAscii = (valOffset: number, count: number): string => {
    let s = '';
    const end = Math.min(limit, valOffset + count);
    for (let i = valOffset; i < end; i++) {
      const ch = view.getUint8(i);
      if (ch === 0) break;
      s += String.fromCharCode(ch);
    }
    return s.trim();
  };

  const readRationalTriplet = (valOffset: number): number | null => {
    if (valOffset + 24 > limit) return null;
    const dNum = view.getUint32(valOffset, little);
    const dDen = view.getUint32(valOffset + 4, little) || 1;
    const mNum = view.getUint32(valOffset + 8, little);
    const mDen = view.getUint32(valOffset + 12, little) || 1;
    const sNum = view.getUint32(valOffset + 16, little);
    const sDen = view.getUint32(valOffset + 20, little) || 1;
    return dNum / dDen + mNum / mDen / 60 + sNum / sDen / 3600;
  };

  let dateRaw = '';
  let exifIfdPtr = 0;
  let gpsIfdPtr = 0;

  const numEntries0 = view.getUint16(ifd0Off, little);
  for (let i = 0; i < numEntries0; i++) {
    const entryOff = ifd0Off + 2 + i * 12;
    if (entryOff + 12 > limit) break;
    const tag = view.getUint16(entryOff, little);
    const count = view.getUint32(entryOff + 4, little);
    const valOrOff = view.getUint32(entryOff + 8, little);

    if (tag === 0x0132 && count > 4) {
      dateRaw = readAscii(tiffStart + valOrOff, count);
    } else if (tag === 0x8769) {
      exifIfdPtr = tiffStart + valOrOff;
    } else if (tag === 0x8825) {
      gpsIfdPtr = tiffStart + valOrOff;
    }
  }

  if (exifIfdPtr && exifIfdPtr + 2 <= limit) {
    const exifCount = view.getUint16(exifIfdPtr, little);
    for (let i = 0; i < exifCount; i++) {
      const entryOff = exifIfdPtr + 2 + i * 12;
      if (entryOff + 12 > limit) break;
      const tag = view.getUint16(entryOff, little);
      const count = view.getUint32(entryOff + 4, little);
      const valOrOff = view.getUint32(entryOff + 8, little);
      if ((tag === 0x9003 || tag === 0x9004) && count > 4) {
        const dt = readAscii(tiffStart + valOrOff, count);
        if (dt) {
          dateRaw = dt;
          break;
        }
      }
    }
  }

  let lat: number | undefined;
  let lon: number | undefined;

  if (gpsIfdPtr && gpsIfdPtr + 2 <= limit) {
    let latRef = 'N';
    let lonRef = 'E';
    let latDeg: number | null = null;
    let lonDeg: number | null = null;

    const gpsCount = view.getUint16(gpsIfdPtr, little);
    for (let i = 0; i < gpsCount; i++) {
      const entryOff = gpsIfdPtr + 2 + i * 12;
      if (entryOff + 12 > limit) break;
      const tag = view.getUint16(entryOff, little);
      const valOff = tiffStart + view.getUint32(entryOff + 8, little);

      if (tag === 0x0001) {
        const ch = String.fromCharCode(view.getUint8(entryOff + 8)).toUpperCase();
        if (ch === 'S' || ch === 'N') latRef = ch;
      } else if (tag === 0x0002) {
        latDeg = readRationalTriplet(valOff);
      } else if (tag === 0x0003) {
        const ch = String.fromCharCode(view.getUint8(entryOff + 8)).toUpperCase();
        if (ch === 'W' || ch === 'E') lonRef = ch;
      } else if (tag === 0x0004) {
        lonDeg = readRationalTriplet(valOff);
      }
    }

    if (latDeg !== null && lonDeg !== null && (latDeg !== 0 || lonDeg !== 0)) {
      lat = latRef === 'S' ? -latDeg : latDeg;
      lon = lonRef === 'W' ? -lonDeg : lonDeg;
    }
  }

  const out: ExifTimemarkMetadata = {};
  if (lat !== undefined && lon !== undefined) {
    out.lat = lat;
    out.lon = lon;
  }

  if (dateRaw) {
    // Format "YYYY:MM:DD HH:MM:SS"
    const m = dateRaw.match(/^(\d{4}):(\d{2}):(\d{2})\s+(\d{2}):(\d{2}):(\d{2})/);
    if (m) {
      const d = new Date(
        Number(m[1]),
        Number(m[2]) - 1,
        Number(m[3]),
        Number(m[4]),
        Number(m[5]),
        Number(m[6])
      );
      if (!Number.isNaN(d.getTime())) {
        out.dateObj = d;
        const formatted = formatIndonesianClockAndDate(d);
        out.timeStr = formatted.timeStr;
        out.dateStr = formatted.dateStr;
      }
    }
  }

  if (out.lat === undefined && !out.dateObj) return null;
  return out;
}
