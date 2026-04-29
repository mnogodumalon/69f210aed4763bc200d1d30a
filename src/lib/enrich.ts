import type { EnrichedBestellrunden, EnrichedEinzelbestellungen, EnrichedGerichte } from '@/types/enriched';
import type { Bestellrunden, Einzelbestellungen, Gerichte, Restaurants } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => String(r.fields[f] ?? '')).join(' ').trim();
}

interface GerichteMaps {
  restaurantsMap: Map<string, Restaurants>;
}

export function enrichGerichte(
  gerichte: Gerichte[],
  maps: GerichteMaps
): EnrichedGerichte[] {
  return gerichte.map(r => ({
    ...r,
    restaurantName: resolveDisplay(r.fields.restaurant, maps.restaurantsMap, 'restaurant_name'),
  }));
}

interface BestellrundenMaps {
  restaurantsMap: Map<string, Restaurants>;
}

export function enrichBestellrunden(
  bestellrunden: Bestellrunden[],
  maps: BestellrundenMaps
): EnrichedBestellrunden[] {
  return bestellrunden.map(r => ({
    ...r,
    restaurantName: resolveDisplay(r.fields.restaurant, maps.restaurantsMap, 'restaurant_name'),
  }));
}

interface EinzelbestellungenMaps {
  bestellrundenMap: Map<string, Bestellrunden>;
  gerichteMap: Map<string, Gerichte>;
}

export function enrichEinzelbestellungen(
  einzelbestellungen: Einzelbestellungen[],
  maps: EinzelbestellungenMaps
): EnrichedEinzelbestellungen[] {
  return einzelbestellungen.map(r => ({
    ...r,
    order_roundName: resolveDisplay(r.fields.order_round, maps.bestellrundenMap, 'round_name'),
    dishName: resolveDisplay(r.fields.dish, maps.gerichteMap, 'dish_name'),
  }));
}
