/**
 * Utility for capturing and managing UTM parameters and client tracking
 */

export interface UTMTrackingData {
  utmSource: string;
  utmParameters: string;
  rawParams: Record<string, string>;
}

const STORAGE_KEY = 'andlay_utm_tracking_v1';

/**
 * Extracts UTM parameters from URL query string and persists to sessionStorage.
 * If query string lacks UTMs, it retrieves previously stored UTMs from session.
 */
export function getUTMData(): UTMTrackingData {
  if (typeof window === 'undefined') {
    return {
      utmSource: 'Direct / Organic',
      utmParameters: 'None',
      rawParams: {},
    };
  }

  try {
    const urlParams = new URLSearchParams(window.location.search);
    const captured: Record<string, string> = {};

    urlParams.forEach((value, key) => {
      const lowerKey = key.toLowerCase();
      if (
        lowerKey.startsWith('utm_') ||
        lowerKey === 'source' ||
        lowerKey === 'ref' ||
        lowerKey === 'gclid' ||
        lowerKey === 'fbclid'
      ) {
        captured[key] = value;
      }
    });

    // If UTM parameters were found in current URL, save to sessionStorage
    if (Object.keys(captured).length > 0) {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(captured));
    }

    // Try reading from sessionStorage if URL currently doesn't have UTMs
    let effectiveParams = captured;
    if (Object.keys(effectiveParams).length === 0) {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        try {
          effectiveParams = JSON.parse(saved);
        } catch {
          // Ignore parse errors
        }
      }
    }

    const utmSource =
      effectiveParams['utm_source'] ||
      effectiveParams['source'] ||
      effectiveParams['ref'] ||
      'Direct / Organic';

    // Format all UTM parameters into a clean readable string
    const entries = Object.entries(effectiveParams);
    let utmParameters = 'None';
    if (entries.length > 0) {
      utmParameters = entries.map(([k, v]) => `${k}=${v}`).join(', ');
    }

    return {
      utmSource,
      utmParameters,
      rawParams: effectiveParams,
    };
  } catch (e) {
    return {
      utmSource: 'Direct / Organic',
      utmParameters: 'None',
      rawParams: {},
    };
  }
}
