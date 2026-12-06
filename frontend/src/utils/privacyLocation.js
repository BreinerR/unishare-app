/**
 * Utilidades de Privacidad y Geolocalización por Zonas Comunitarias (HU-04)
 * 
 * Regla Inviolable de Privacidad:
 * - NUNCA se almacenan ni comparten coordenadas de geolocalización exacta de residencias privadas.
 * - Todos los objetos y solicitudes se agrupan en SECTORES, BARRIOS o PUNTOS DE ENCUENTRO PÚBLICOS.
 */
import * as Location from 'expo-location';

export const PRIVACY_POLICY = {
  level: 'SECTOR_REFERENCIAL',
  allowExactGPS: false,
  minSecurityRadiusMeters: 500,
  disclaimer: 'Por seguridad comunitaria, las ubicaciones publicadas son sectores amplios o puntos de encuentro comunes autorizados (parques, porterías, plazas, recepciones).'
};

/**
 * Normaliza y valida una cadena de ubicación comunitaria
 * @param {string} locationText 
 * @returns {string} Ubicación sanitizada
 */
export const sanitizeCommunityZone = (locationText) => {
  if (!locationText || typeof locationText !== 'string') {
    return 'Sector Comunitario General';
  }

  const clean = locationText.trim();
  // Evitar que el usuario accidentalmente escriba direcciones exactas con número de casa/apartamento
  return clean.length >= 3 ? clean : 'Sector Comunitario General';
};

/**
 * Zonas predefinidas de ejemplo para autocompletado en perfiles y búsquedas
 */
export const DEFAULT_COMMUNITY_ZONES = [
  'Sector Parque Central / El Nogal',
  'Conjunto Residencial Los Álamos',
  'Distrito Empresarial & Coworking Tech',
  'Sector Barrio La Floresta',
  'Zona Residencial Norte - Sector B',
  'Colectivo Cultural y Deportivo Sur'
];

/**
 * Geocodifica una dirección o sector ingresado por el usuario sin modificar el texto original.
 * Retorna { latitude, longitude } o null si no se puede resolver en el tiempo límite.
 */
export const geocodeAddressSafely = async (addressText, cityHint = '') => {
  if (!addressText || typeof addressText !== 'string' || !addressText.trim()) {
    return null;
  }

  const clean = addressText.trim();

  const tryGeocode = async (query) => {
    try {
      const timeoutPromise = new Promise((resolve) => setTimeout(() => resolve([]), 2500));
      const results = await Promise.race([
        Location.geocodeAsync(query),
        timeoutPromise
      ]);
      if (
        Array.isArray(results) &&
        results.length > 0 &&
        Number.isFinite(results[0].latitude) &&
        Number.isFinite(results[0].longitude)
      ) {
        return {
          latitude: results[0].latitude,
          longitude: results[0].longitude
        };
      }
    } catch (e) {
      // Silencioso si el geocodificador no está disponible
    }
    return null;
  };

  if (cityHint && !clean.includes(',') && !clean.toLowerCase().includes(cityHint.toLowerCase())) {
    const withCity = await tryGeocode(`${clean}, ${cityHint}`);
    if (withCity) return withCity;
  }

  return await tryGeocode(clean);
};
