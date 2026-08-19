// Validates a US street address against the Census Bureau's free public
// geocoder -- no API key, no signup, no cost. Only checks the building/
// street address (line 1 + city/state/zip); apartment/unit numbers belong
// in address line 2 and aren't sent here, since the geocoder validates
// buildings, not sub-units within them.
//
// Fails OPEN on the geocoder itself being unreachable/erroring (network
// issue, timeout, unexpected response shape) -- a free government API
// having a bad moment shouldn't block a landlord from adding a real
// property. Only an explicit "we checked and found no match" blocks.
const CENSUS_GEOCODER_URL = "https://geocoding.geo.census.gov/geocoder/locations/address";

export async function isRealAddress(params: {
  addressLine1: string;
  city: string;
  state: string;
  zip: string;
}): Promise<boolean> {
  const url = new URL(CENSUS_GEOCODER_URL);
  url.searchParams.set("street", params.addressLine1);
  url.searchParams.set("city", params.city);
  url.searchParams.set("state", params.state);
  url.searchParams.set("zip", params.zip);
  url.searchParams.set("benchmark", "Public_AR_Current");
  url.searchParams.set("format", "json");

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return true;

    const data = await res.json();
    const matches = data?.result?.addressMatches;
    if (!Array.isArray(matches)) return true;

    return matches.length > 0;
  } catch {
    return true;
  }
}
