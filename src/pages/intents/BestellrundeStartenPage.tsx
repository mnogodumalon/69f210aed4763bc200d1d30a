import { useState, useMemo } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { LivingAppsService, extractRecordId, createRecordUrl } from '@/services/livingAppsService';
import { APP_IDS } from '@/types/app';
import type { Restaurants, Bestellrunden, Einzelbestellungen, Gerichte } from '@/types/app';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { EntitySelectStep } from '@/components/EntitySelectStep';
import { RestaurantsDialog } from '@/components/dialogs/RestaurantsDialog';
import { BestellrundenDialog } from '@/components/dialogs/BestellrundenDialog';
import { EinzelbestellungenDialog } from '@/components/dialogs/EinzelbestellungenDialog';
import { Button } from '@/components/ui/button';
import {
  IconPlus,
  IconBuildingStore,
  IconShoppingCart,
  IconUsers,
  IconCheck,
  IconArrowRight,
  IconLeaf,
  IconSalad,
  IconCurrencyEuro,
  IconClock,
  IconMapPin,
  IconRefresh,
} from '@tabler/icons-react';

const WIZARD_STEPS = [
  { label: 'Restaurant' },
  { label: 'Bestellrunde' },
  { label: 'Bestellungen' },
  { label: 'Zusammenfassung' },
];

export default function BestellrundeStartenPage() {
  const { restaurants, gerichte, bestellrunden, einzelbestellungen, loading, error, fetchAll } =
    useDashboardData();

  const [currentStep, setCurrentStep] = useState(1);
  const [selectedRestaurant, setSelectedRestaurant] = useState<Restaurants | null>(null);
  const [bestellrundeId, setBestellrundeId] = useState<string | null>(null);

  const [restaurantDialogOpen, setRestaurantDialogOpen] = useState(false);
  const [bestellrundeDialogOpen, setBestellrundeDialogOpen] = useState(false);
  const [einzelbestellungDialogOpen, setEinzelbestellungDialogOpen] = useState(false);

  // --- Derived data ---

  const restaurantGerichte = useMemo(() => {
    if (!selectedRestaurant) return [];
    return gerichte.filter(
      (g) => extractRecordId(g.fields.restaurant) === selectedRestaurant.record_id
    );
  }, [gerichte, selectedRestaurant]);

  const aktuelleBestellrunde = useMemo<Bestellrunden | null>(() => {
    if (!bestellrundeId) return null;
    return bestellrunden.find((b) => b.record_id === bestellrundeId) ?? null;
  }, [bestellrunden, bestellrundeId]);

  const rundenBestellungen = useMemo<Einzelbestellungen[]>(() => {
    if (!bestellrundeId) return [];
    return einzelbestellungen.filter(
      (e) => extractRecordId(e.fields.order_round) === bestellrundeId
    );
  }, [einzelbestellungen, bestellrundeId]);

  const gerichteMap = useMemo(() => {
    const m = new Map<string, Gerichte>();
    gerichte.forEach((g) => m.set(g.record_id, g));
    return m;
  }, [gerichte]);

  const totalPreis = useMemo(() => {
    return rundenBestellungen.reduce((sum, eb) => {
      const dishId = extractRecordId(eb.fields.dish);
      if (!dishId) return sum;
      const gericht = gerichteMap.get(dishId);
      return sum + (gericht?.fields.price ?? 0);
    }, 0);
  }, [rundenBestellungen, gerichteMap]);

  // --- Handlers ---

  function handleRestaurantSelect(id: string) {
    const r = restaurants.find((r) => r.record_id === id) ?? null;
    setSelectedRestaurant(r);
    setCurrentStep(2);
  }

  async function handleRestaurantCreated(fields: Restaurants['fields']) {
    await LivingAppsService.createRestaurant(fields);
    await fetchAll();
    // Auto-select the newly created restaurant (it will be the most recent)
    const updated = await LivingAppsService.getRestaurants();
    const newest = updated.sort((a, b) => b.createdat.localeCompare(a.createdat))[0];
    if (newest) {
      setSelectedRestaurant(newest);
      setCurrentStep(2);
    }
  }

  async function handleBestellrundeCreated(fields: Bestellrunden['fields']) {
    const response = await LivingAppsService.createBestellrundenEntry(fields);
    await fetchAll();
    // Extract the new record_id from the API response (object, not array)
    const entries = Object.entries(response as Record<string, unknown>);
    let newId: string | null = null;
    if (entries.length > 0) {
      // The response might be { record_id, fields, ... } or { [id]: { fields, ... } }
      const first = entries[0];
      if (first[0] === 'record_id' && typeof response === 'object' && response !== null && 'record_id' in response) {
        newId = (response as { record_id: string }).record_id;
      } else {
        newId = first[0];
      }
    }
    if (newId) {
      setBestellrundeId(newId);
    }
    setCurrentStep(3);
  }

  async function handleEinzelbestellungCreated(fields: Einzelbestellungen['fields']) {
    await LivingAppsService.createEinzelbestellungenEntry(fields);
    await fetchAll();
  }

  function handleReset() {
    setCurrentStep(1);
    setSelectedRestaurant(null);
    setBestellrundeId(null);
  }

  // --- Render helpers ---

  function formatCurrency(value: number | undefined) {
    if (value === undefined || value === null) return '—';
    return `${value.toFixed(2)} €`;
  }

  function formatDateTime(value: string | undefined) {
    if (!value) return '—';
    try {
      return new Date(value).toLocaleString('de-DE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return value;
    }
  }

  const bestellrundeDefaultValues = selectedRestaurant
    ? { restaurant: createRecordUrl(APP_IDS.RESTAURANTS, selectedRestaurant.record_id) }
    : undefined;

  const einzelbestellungDefaultValues = bestellrundeId
    ? { order_round: createRecordUrl(APP_IDS.BESTELLRUNDEN, bestellrundeId) }
    : undefined;

  return (
    <IntentWizardShell
      title="Bestellrunde starten"
      subtitle="Wähle ein Restaurant, erstelle eine Bestellrunde und nimm Bestellungen auf."
      steps={WIZARD_STEPS}
      currentStep={currentStep}
      onStepChange={setCurrentStep}
      loading={loading}
      error={error}
      onRetry={fetchAll}
    >
      {/* ── STEP 1: Restaurant auswählen ── */}
      {currentStep === 1 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Restaurant auswählen</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Wähle ein bestehendes Restaurant aus oder lege ein neues an.
            </p>
          </div>

          <EntitySelectStep
            items={restaurants.map((r) => ({
              id: r.record_id,
              title: r.fields.restaurant_name ?? '(kein Name)',
              subtitle: r.fields.cuisine_type?.label,
              icon: <IconBuildingStore size={18} className="text-primary" />,
              stats: [
                ...(r.fields.minimum_order !== undefined
                  ? [{ label: 'Mindestbestellung', value: formatCurrency(r.fields.minimum_order) }]
                  : []),
                ...(r.fields.delivery_cost !== undefined
                  ? [{ label: 'Lieferkosten', value: formatCurrency(r.fields.delivery_cost) }]
                  : []),
                ...(r.fields.delivery_time
                  ? [{ label: 'Lieferzeit', value: r.fields.delivery_time }]
                  : []),
              ],
            }))}
            onSelect={handleRestaurantSelect}
            searchPlaceholder="Restaurant suchen..."
            emptyIcon={<IconBuildingStore size={32} />}
            emptyText="Noch kein Restaurant vorhanden. Erstelle jetzt dein erstes Restaurant."
            createLabel="Neues Restaurant"
            onCreateNew={() => setRestaurantDialogOpen(true)}
            createDialog={
              <RestaurantsDialog
                open={restaurantDialogOpen}
                onClose={() => setRestaurantDialogOpen(false)}
                onSubmit={handleRestaurantCreated}
              />
            }
          />
        </div>
      )}

      {/* ── STEP 2: Bestellrunde erstellen ── */}
      {currentStep === 2 && selectedRestaurant && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Bestellrunde erstellen</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Lege die Eckdaten der neuen Bestellrunde fest.
            </p>
          </div>

          {/* Restaurant-Zusammenfassung */}
          <div className="rounded-xl border bg-card overflow-hidden p-4 space-y-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <IconBuildingStore size={18} className="text-primary" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold truncate">
                  {selectedRestaurant.fields.restaurant_name ?? '(kein Name)'}
                </p>
                {selectedRestaurant.fields.cuisine_type && (
                  <p className="text-xs text-muted-foreground truncate">
                    {selectedRestaurant.fields.cuisine_type.label}
                  </p>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              {selectedRestaurant.fields.minimum_order !== undefined && (
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <IconCurrencyEuro size={14} className="shrink-0" />
                  <span>
                    Mindestbestellung:{' '}
                    <span className="font-medium text-foreground">
                      {formatCurrency(selectedRestaurant.fields.minimum_order)}
                    </span>
                  </span>
                </div>
              )}
              {selectedRestaurant.fields.delivery_cost !== undefined && (
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <IconCurrencyEuro size={14} className="shrink-0" />
                  <span>
                    Lieferkosten:{' '}
                    <span className="font-medium text-foreground">
                      {formatCurrency(selectedRestaurant.fields.delivery_cost)}
                    </span>
                  </span>
                </div>
              )}
              {selectedRestaurant.fields.delivery_time && (
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <IconClock size={14} className="shrink-0" />
                  <span>
                    Lieferzeit:{' '}
                    <span className="font-medium text-foreground">
                      {selectedRestaurant.fields.delivery_time}
                    </span>
                  </span>
                </div>
              )}
            </div>
          </div>

          <Button
            className="w-full"
            size="lg"
            onClick={() => setBestellrundeDialogOpen(true)}
          >
            <IconPlus size={16} className="mr-2" />
            Bestellrunde anlegen
          </Button>

          <Button
            variant="outline"
            className="w-full"
            onClick={() => setCurrentStep(1)}
          >
            Anderes Restaurant wählen
          </Button>

          <BestellrundenDialog
            open={bestellrundeDialogOpen}
            onClose={() => setBestellrundeDialogOpen(false)}
            onSubmit={handleBestellrundeCreated}
            defaultValues={bestellrundeDefaultValues as Bestellrunden['fields'] | undefined}
            restaurantsList={restaurants}
          />
        </div>
      )}

      {/* ── STEP 3: Bestellungen aufnehmen ── */}
      {currentStep === 3 && selectedRestaurant && (
        <div className="space-y-4">
          {/* Bestellrunden-Kopf */}
          <div>
            <h2 className="text-lg font-semibold">Bestellungen aufnehmen</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Füge die Bestellungen der einzelnen Teilnehmer hinzu.
            </p>
          </div>

          {aktuelleBestellrunde && (
            <div className="rounded-xl border bg-card overflow-hidden p-4 space-y-2">
              <div className="flex items-center gap-2 min-w-0">
                <IconShoppingCart size={16} className="text-primary shrink-0" />
                <p className="font-semibold truncate">
                  {aktuelleBestellrunde.fields.round_name ?? '(keine Bezeichnung)'}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-muted-foreground">
                {aktuelleBestellrunde.fields.deadline && (
                  <div className="flex items-center gap-1.5">
                    <IconClock size={13} className="shrink-0" />
                    <span>
                      Bestellschluss:{' '}
                      <span className="font-medium text-foreground">
                        {formatDateTime(aktuelleBestellrunde.fields.deadline)}
                      </span>
                    </span>
                  </div>
                )}
                {aktuelleBestellrunde.fields.delivery_datetime && (
                  <div className="flex items-center gap-1.5">
                    <IconClock size={13} className="shrink-0" />
                    <span>
                      Lieferung:{' '}
                      <span className="font-medium text-foreground">
                        {formatDateTime(aktuelleBestellrunde.fields.delivery_datetime)}
                      </span>
                    </span>
                  </div>
                )}
                {(aktuelleBestellrunde.fields.delivery_address_street ||
                  aktuelleBestellrunde.fields.delivery_address_city) && (
                  <div className="flex items-center gap-1.5 sm:col-span-2">
                    <IconMapPin size={13} className="shrink-0" />
                    <span className="truncate">
                      {[
                        aktuelleBestellrunde.fields.delivery_address_street,
                        aktuelleBestellrunde.fields.delivery_address_housenumber,
                        aktuelleBestellrunde.fields.delivery_address_postalcode,
                        aktuelleBestellrunde.fields.delivery_address_city,
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Live-Counter */}
          <div className="rounded-xl border bg-primary/5 border-primary/20 overflow-hidden px-4 py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <IconUsers size={16} className="text-primary shrink-0" />
              <span className="text-sm font-medium">
                {rundenBestellungen.length}{' '}
                {rundenBestellungen.length === 1 ? 'Bestellung' : 'Bestellungen'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <IconCurrencyEuro size={16} className="text-primary shrink-0" />
              <span className="text-sm font-semibold">{formatCurrency(totalPreis)}</span>
            </div>
          </div>

          {/* Verfügbare Gerichte */}
          {restaurantGerichte.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Gerichte von {selectedRestaurant.fields.restaurant_name}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {restaurantGerichte.map((g) => (
                  <div
                    key={g.record_id}
                    className="rounded-xl border bg-card overflow-hidden p-3 flex items-center gap-3 min-w-0"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">
                        {g.fields.dish_name ?? '(kein Name)'}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        {g.fields.category && (
                          <span className="text-xs text-muted-foreground">
                            {g.fields.category.label}
                          </span>
                        )}
                        {g.fields.vegetarian && (
                          <IconLeaf size={12} className="text-green-600 shrink-0" />
                        )}
                        {g.fields.vegan && (
                          <IconSalad size={12} className="text-green-700 shrink-0" />
                        )}
                      </div>
                    </div>
                    {g.fields.price !== undefined && (
                      <span className="text-sm font-semibold text-primary shrink-0">
                        {formatCurrency(g.fields.price)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Bisherige Bestellungen */}
          {rundenBestellungen.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Aufgenommene Bestellungen
              </p>
              <div className="space-y-2">
                {rundenBestellungen.map((eb) => {
                  const dishId = extractRecordId(eb.fields.dish);
                  const gericht = dishId ? gerichteMap.get(dishId) : null;
                  return (
                    <div
                      key={eb.record_id}
                      className="rounded-xl border bg-card overflow-hidden p-3 flex items-center gap-3 min-w-0"
                    >
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                        <IconUsers size={14} className="text-primary" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">
                          {[eb.fields.participant_firstname, eb.fields.participant_lastname]
                            .filter(Boolean)
                            .join(' ') || '(kein Name)'}
                        </p>
                        {gericht && (
                          <p className="text-xs text-muted-foreground truncate">
                            {gericht.fields.dish_name}
                          </p>
                        )}
                      </div>
                      {gericht?.fields.price !== undefined && (
                        <span className="text-sm font-semibold text-primary shrink-0">
                          {formatCurrency(gericht.fields.price)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Aktionen */}
          <div className="flex flex-col gap-2">
            <Button
              className="w-full"
              onClick={() => setEinzelbestellungDialogOpen(true)}
            >
              <IconPlus size={16} className="mr-2" />
              Bestellung hinzufügen
            </Button>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => fetchAll()}
            >
              <IconRefresh size={16} className="mr-2" />
              Bestellungen aktualisieren
            </Button>
            <Button
              variant="default"
              className="w-full"
              onClick={() => setCurrentStep(4)}
            >
              Bestellrunde abschließen
              <IconArrowRight size={16} className="ml-2" />
            </Button>
          </div>

          <EinzelbestellungenDialog
            open={einzelbestellungDialogOpen}
            onClose={() => setEinzelbestellungDialogOpen(false)}
            onSubmit={handleEinzelbestellungCreated}
            defaultValues={einzelbestellungDefaultValues as Einzelbestellungen['fields'] | undefined}
            bestellrundenList={bestellrunden}
            gerichteList={restaurantGerichte.length > 0 ? restaurantGerichte : gerichte}
          />
        </div>
      )}

      {/* ── STEP 4: Zusammenfassung ── */}
      {currentStep === 4 && selectedRestaurant && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center shrink-0">
              <IconCheck size={20} className="text-green-600" stroke={2.5} />
            </div>
            <div>
              <h2 className="text-lg font-semibold">Bestellrunde erfasst!</h2>
              <p className="text-sm text-muted-foreground">
                Hier findest du die Zusammenfassung aller Bestellungen.
              </p>
            </div>
          </div>

          {/* Restaurant */}
          <div className="rounded-xl border bg-card overflow-hidden p-4 space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
              Restaurant
            </p>
            <div className="flex items-center gap-3 min-w-0">
              <IconBuildingStore size={16} className="text-primary shrink-0" />
              <p className="font-semibold truncate">
                {selectedRestaurant.fields.restaurant_name ?? '(kein Name)'}
              </p>
            </div>
            {selectedRestaurant.fields.cuisine_type && (
              <p className="text-xs text-muted-foreground pl-6">
                {selectedRestaurant.fields.cuisine_type.label}
              </p>
            )}
          </div>

          {/* Bestellrunde */}
          {aktuelleBestellrunde && (
            <div className="rounded-xl border bg-card overflow-hidden p-4 space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                Bestellrunde
              </p>
              <p className="font-semibold">
                {aktuelleBestellrunde.fields.round_name ?? '(keine Bezeichnung)'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-muted-foreground">
                {aktuelleBestellrunde.fields.deadline && (
                  <div className="flex items-center gap-1.5">
                    <IconClock size={13} className="shrink-0" />
                    <span>
                      Bestellschluss:{' '}
                      <span className="font-medium text-foreground">
                        {formatDateTime(aktuelleBestellrunde.fields.deadline)}
                      </span>
                    </span>
                  </div>
                )}
                {aktuelleBestellrunde.fields.delivery_datetime && (
                  <div className="flex items-center gap-1.5">
                    <IconClock size={13} className="shrink-0" />
                    <span>
                      Lieferung:{' '}
                      <span className="font-medium text-foreground">
                        {formatDateTime(aktuelleBestellrunde.fields.delivery_datetime)}
                      </span>
                    </span>
                  </div>
                )}
                {(aktuelleBestellrunde.fields.delivery_address_street ||
                  aktuelleBestellrunde.fields.delivery_address_city) && (
                  <div className="flex items-center gap-1.5 sm:col-span-2">
                    <IconMapPin size={13} className="shrink-0" />
                    <span className="truncate">
                      {[
                        aktuelleBestellrunde.fields.delivery_address_street,
                        aktuelleBestellrunde.fields.delivery_address_housenumber,
                        aktuelleBestellrunde.fields.delivery_address_postalcode,
                        aktuelleBestellrunde.fields.delivery_address_city,
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Bestellliste */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Bestellungen ({rundenBestellungen.length})
              </p>
              <span className="text-sm font-semibold text-primary">
                Gesamt: {formatCurrency(totalPreis)}
              </span>
            </div>

            {rundenBestellungen.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm border rounded-xl">
                Keine Bestellungen in dieser Runde.
              </div>
            ) : (
              <div className="space-y-2">
                {rundenBestellungen.map((eb) => {
                  const dishId = extractRecordId(eb.fields.dish);
                  const gericht = dishId ? gerichteMap.get(dishId) : null;
                  return (
                    <div
                      key={eb.record_id}
                      className="rounded-xl border bg-card overflow-hidden p-3 flex items-center gap-3 min-w-0"
                    >
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                        <IconUsers size={14} className="text-primary" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">
                          {[eb.fields.participant_firstname, eb.fields.participant_lastname]
                            .filter(Boolean)
                            .join(' ') || '(kein Name)'}
                        </p>
                        {eb.fields.participant_email && (
                          <p className="text-xs text-muted-foreground truncate">
                            {eb.fields.participant_email}
                          </p>
                        )}
                        {gericht && (
                          <p className="text-xs text-muted-foreground truncate mt-0.5">
                            {gericht.fields.dish_name}
                          </p>
                        )}
                      </div>
                      {gericht?.fields.price !== undefined && (
                        <span className="text-sm font-semibold text-primary shrink-0">
                          {formatCurrency(gericht.fields.price)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Gesamt-Banner */}
          <div className="rounded-xl bg-primary/5 border border-primary/20 overflow-hidden px-4 py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <IconShoppingCart size={16} className="text-primary shrink-0" />
              <span className="text-sm font-medium">
                {rundenBestellungen.length}{' '}
                {rundenBestellungen.length === 1 ? 'Bestellung' : 'Bestellungen'} gesamt
              </span>
            </div>
            <span className="text-base font-bold text-primary">
              {formatCurrency(totalPreis)}
            </span>
          </div>

          {/* Abschluss-Aktionen */}
          <div className="flex flex-col gap-2">
            <Button className="w-full" onClick={handleReset}>
              <IconRefresh size={16} className="mr-2" />
              Neue Bestellrunde starten
            </Button>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                window.location.hash = '/bestellrunden';
              }}
            >
              Alle Bestellrunden ansehen
              <IconArrowRight size={16} className="ml-2" />
            </Button>
          </div>
        </div>
      )}
    </IntentWizardShell>
  );
}
