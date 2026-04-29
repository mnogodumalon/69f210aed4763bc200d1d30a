import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Restaurants, Gerichte, Bestellrunden, Einzelbestellungen } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';

export function useDashboardData() {
  const [restaurants, setRestaurants] = useState<Restaurants[]>([]);
  const [gerichte, setGerichte] = useState<Gerichte[]>([]);
  const [bestellrunden, setBestellrunden] = useState<Bestellrunden[]>([]);
  const [einzelbestellungen, setEinzelbestellungen] = useState<Einzelbestellungen[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [restaurantsData, gerichteData, bestellrundenData, einzelbestellungenData] = await Promise.all([
        LivingAppsService.getRestaurants(),
        LivingAppsService.getGerichte(),
        LivingAppsService.getBestellrunden(),
        LivingAppsService.getEinzelbestellungen(),
      ]);
      setRestaurants(restaurantsData);
      setGerichte(gerichteData);
      setBestellrunden(bestellrundenData);
      setEinzelbestellungen(einzelbestellungenData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Silent background refresh (no loading state change → no flicker)
  useEffect(() => {
    async function silentRefresh() {
      try {
        const [restaurantsData, gerichteData, bestellrundenData, einzelbestellungenData] = await Promise.all([
          LivingAppsService.getRestaurants(),
          LivingAppsService.getGerichte(),
          LivingAppsService.getBestellrunden(),
          LivingAppsService.getEinzelbestellungen(),
        ]);
        setRestaurants(restaurantsData);
        setGerichte(gerichteData);
        setBestellrunden(bestellrundenData);
        setEinzelbestellungen(einzelbestellungenData);
      } catch {
        // silently ignore — stale data is better than no data
      }
    }
    function handleRefresh() { void silentRefresh(); }
    window.addEventListener('dashboard-refresh', handleRefresh);
    return () => window.removeEventListener('dashboard-refresh', handleRefresh);
  }, []);

  const restaurantsMap = useMemo(() => {
    const m = new Map<string, Restaurants>();
    restaurants.forEach(r => m.set(r.record_id, r));
    return m;
  }, [restaurants]);

  const gerichteMap = useMemo(() => {
    const m = new Map<string, Gerichte>();
    gerichte.forEach(r => m.set(r.record_id, r));
    return m;
  }, [gerichte]);

  const bestellrundenMap = useMemo(() => {
    const m = new Map<string, Bestellrunden>();
    bestellrunden.forEach(r => m.set(r.record_id, r));
    return m;
  }, [bestellrunden]);

  return { restaurants, setRestaurants, gerichte, setGerichte, bestellrunden, setBestellrunden, einzelbestellungen, setEinzelbestellungen, loading, error, fetchAll, restaurantsMap, gerichteMap, bestellrundenMap };
}