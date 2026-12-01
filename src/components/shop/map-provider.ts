export type MapProviderKind = "google" | "leaflet";

export function resolveMapProvider(
  envProvider?: string | null,
  googleApiKey?: string | null,
): MapProviderKind {
  const mode = (envProvider ?? "auto").trim().toLowerCase();
  const hasGoogleKey = Boolean((googleApiKey ?? "").trim());

  if (mode === "leaflet" || mode === "osm") {
    return "leaflet";
  }
  if (mode === "google") {
    return hasGoogleKey ? "google" : "leaflet";
  }
  return hasGoogleKey ? "google" : "leaflet";
}
