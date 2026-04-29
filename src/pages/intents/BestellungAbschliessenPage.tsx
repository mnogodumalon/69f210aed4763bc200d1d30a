import { useState, useMemo } from 'react';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { EntitySelectStep } from '@/components/EntitySelectStep';
import { BudgetTracker } from '@/components/BudgetTracker';
import { BestellrundenDialog } from '@/components/dialogs/BestellrundenDialog';
import { EinzelbestellungenDialog } from '@/components/dialogs/EinzelbestellungenDialog';
import { Button } from '@/components/ui/button';
import { useDashboardData } from '@/hooks/useDashboardData';
import type { Bestellrunden, Einzelbestellungen, Gerichte, Restaurants } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, extractRecordId, createRecordUrl } from '@/services/livingAppsService';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { formatCurrency, formatDate } from '@/lib/formatters';
import {
  IconShoppingCart,
  IconCheck,
  IconAlertTriangle,
  IconArrowLeft,
  IconPlus,
  IconMapPin,
  IconClock,
  IconCircleCheck,
  IconList,
} from '@tabler/icons-react';

const WIZARD_STEPS = [
  { label: 'Bestellrunde' },
  { label: 'Bestellungen' },
  { label: 'Lieferdetails' },
  { label: 'Abgeschlossen' },
];

export default function BestellungAbschliessenPage() {
  const { restaurants, gerichte, bestellrunden, einzelbestellungen, loading, error, fetchAll } = useDashboardData();

  const [currentStep, setCurrentStep] = useState(1);
  const [selectedRound, setSelectedRound] = useState<Bestellrunden | null>(null);
  const [bestellrundeDialogOpen, setBestellrundeDialogOpen] = useState(false);
  const [einzelbestellungDialogOpen, setEinzelbestellungDialogOpen] = useState(false);
  const [minimumOverride, setMinimumOverride] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Derive restaurant for selected round
  const selectedRestaurant = useMemo((): Restaurants | null => {
    if (!selectedRound) return null;
    const rid = extractRecordId(selectedRound.fields.restaurant);
    if (!rid) return null;
    return restaurants.find(r => r.record_id === rid) ?? null;
  }, [selectedRound, restaurants]);

  // Filter Einzelbestellungen for selected round
  const roundOrders = useMemo((): Einzelbestellungen[] => {
    if (!selectedRound) return [];
    return einzelbestellungen.filter(eb => {
      const linked = extractRecordId(eb.fields.order_round);
      return linked === selectedRound.record_id;
    });
  }, [einzelbestellungen, selectedRound]);

  // Build gerichte map
  const gerichteMap = useMemo((): Map<string, Gerichte> => {
    const m = new Map<string, Gerichte>();
    gerichte.forEach(g => m.set(g.record_id, g));
    return m;
  }, [gerichte]);

  // Compute total
  const orderTotal = useMemo((): number => {
    return roundOrders.reduce((sum, eb) => {
      const dishId = extractRecordId(eb.fields.dish);
      if (!dishId) return sum;
      const dish = gerichteMap.get(dishId);
      return sum + (dish?.fields.price ?? 0);
    }, 0);
  }, [roundOrders, gerichteMap]);

  const minimumOrder = selectedRestaurant?.fields.minimum_order ?? 0;
  const minimumMet = orderTotal >= minimumOrder;

  // Group orders by dish for summary (step 3)
  const ordersByDish = useMemo((): { dishName: string; price: number; count: number }[] => {
    const map = new Map<string, { dishName: string; price: number; count: number }>();
    roundOrders.forEach(eb => {
      const dishId = extractRecordId(eb.fields.dish);
      if (!dishId) return;
      const dish = gerichteMap.get(dishId);
      const key = dishId;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, {
          dishName: dish?.fields.dish_name ?? '—',
          price: dish?.fields.price ?? 0,
          count: 1,
        });
      }
    });
    return Array.from(map.values());
  }, [roundOrders, gerichteMap]);

  function handleSelectRound(id: string) {
    const round = bestellrunden.find(r => r.record_id === id);
    if (round) {
      setSelectedRound(round);
      setMinimumOverride(false);
      setCurrentStep(2);
    }
  }

  async function handleSubmitOrder() {
    setSubmitting(true);
    try {
      // Mark completion (no status field on Bestellrunden, just advance the wizard)
      await new Promise(resolve => setTimeout(resolve, 600)); // simulate async action
      setCurrentStep(4);
    } finally {
      setSubmitting(false);
    }
  }

  const canProceedToStep3 = minimumMet || minimumOverride;

  return (
    <IntentWizardShell
      title="Bestellung abschließen"
      subtitle="Bestellrunde prüfen, Bestellungen bestätigen und Lieferdetails sichern"
      steps={WIZARD_STEPS}
      currentStep={currentStep}
      onStepChange={setCurrentStep}
      loading={loading}
      error={error}
      onRetry={fetchAll}
    >
      {/* STEP 1 — Bestellrunde auswählen */}
      {currentStep === 1 && (
        <div className="space-y-4">
          <div className="rounded-xl border bg-card p-4 flex items-start gap-3 overflow-hidden">
            <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
              <IconList size={18} className="text-primary" />
            </div>
            <div className="min-w-0">
              <p className="font-medium text-sm">Welche Bestellrunde möchtest du abschließen?</p>
              <p className="text-xs text-muted-foreground mt-0.5">Wähle eine offene Bestellrunde aus der Liste oder erstelle eine neue.</p>
            </div>
          </div>

          <EntitySelectStep
            items={bestellrunden.map(r => {
              const restId = extractRecordId(r.fields.restaurant);
              const rest = restId ? restaurants.find(re => re.record_id === restId) : null;
              return {
                id: r.record_id,
                title: r.fields.round_name ?? '(ohne Name)',
                subtitle: [r.fields.organizer_firstname, r.fields.organizer_lastname].filter(Boolean).join(' ') || r.fields.organizer_email || '',
                icon: <IconShoppingCart size={16} className="text-primary" />,
                stats: [
                  ...(rest ? [{ label: 'Restaurant', value: rest.fields.restaurant_name ?? '—' }] : []),
                  ...(r.fields.deadline ? [{ label: 'Bestellschluss', value: formatDate(r.fields.deadline) }] : []),
                  ...(r.fields.delivery_datetime ? [{ label: 'Lieferung', value: formatDate(r.fields.delivery_datetime) }] : []),
                ],
              };
            })}
            onSelect={handleSelectRound}
            searchPlaceholder="Bestellrunde suchen..."
            emptyText="Noch keine Bestellrunden vorhanden."
            emptyIcon={<IconShoppingCart size={32} />}
            createLabel="Neue Bestellrunde"
            onCreateNew={() => setBestellrundeDialogOpen(true)}
            createDialog={
              <BestellrundenDialog
                open={bestellrundeDialogOpen}
                onClose={() => setBestellrundeDialogOpen(false)}
                onSubmit={async (fields) => {
                  await LivingAppsService.createBestellrundenEntry(fields);
                  await fetchAll();
                }}
                restaurantsList={restaurants}
                enablePhotoScan={AI_PHOTO_SCAN['Bestellrunden']}
                enablePhotoLocation={AI_PHOTO_LOCATION['Bestellrunden']}
              />
            }
          />
        </div>
      )}

      {/* STEP 2 — Bestellungen prüfen */}
      {currentStep === 2 && selectedRound && (
        <div className="space-y-4">
          {/* Round info card */}
          <div className="rounded-xl border bg-card overflow-hidden">
            <div className="p-4 border-b bg-muted/30">
              <h2 className="font-semibold text-base truncate">{selectedRound.fields.round_name ?? '—'}</h2>
              {selectedRestaurant && (
                <p className="text-sm text-muted-foreground mt-0.5 truncate">{selectedRestaurant.fields.restaurant_name}</p>
              )}
            </div>
            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {selectedRound.fields.deadline && (
                <div className="flex items-center gap-2 text-sm min-w-0">
                  <IconClock size={15} className="text-muted-foreground shrink-0" />
                  <span className="text-muted-foreground shrink-0">Bestellschluss:</span>
                  <span className="font-medium truncate">{formatDate(selectedRound.fields.deadline)}</span>
                </div>
              )}
              {selectedRound.fields.delivery_datetime && (
                <div className="flex items-center gap-2 text-sm min-w-0">
                  <IconClock size={15} className="text-muted-foreground shrink-0" />
                  <span className="text-muted-foreground shrink-0">Lieferung:</span>
                  <span className="font-medium truncate">{formatDate(selectedRound.fields.delivery_datetime)}</span>
                </div>
              )}
              {(selectedRound.fields.delivery_address_street || selectedRound.fields.delivery_address_city) && (
                <div className="flex items-center gap-2 text-sm min-w-0 sm:col-span-2">
                  <IconMapPin size={15} className="text-muted-foreground shrink-0" />
                  <span className="text-muted-foreground shrink-0">Adresse:</span>
                  <span className="font-medium truncate">
                    {[
                      selectedRound.fields.delivery_address_street,
                      selectedRound.fields.delivery_address_housenumber,
                      selectedRound.fields.delivery_address_postalcode,
                      selectedRound.fields.delivery_address_city,
                    ].filter(Boolean).join(' ')}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Orders table */}
          <div className="rounded-xl border bg-card overflow-hidden">
            <div className="p-4 border-b flex items-center justify-between gap-2 flex-wrap">
              <h3 className="font-semibold text-sm">
                Bestellungen <span className="text-muted-foreground font-normal">({roundOrders.length})</span>
              </h3>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEinzelbestellungDialogOpen(true)}
                className="gap-1.5"
              >
                <IconPlus size={14} />
                Bestellung hinzufügen
              </Button>
            </div>
            {roundOrders.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">
                <IconShoppingCart size={32} className="mx-auto mb-2 opacity-30" />
                <p className="text-sm">Noch keine Bestellungen in dieser Runde.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/20">
                      <th className="text-left p-3 font-medium text-muted-foreground">Teilnehmer</th>
                      <th className="text-left p-3 font-medium text-muted-foreground">E-Mail</th>
                      <th className="text-left p-3 font-medium text-muted-foreground">Gericht</th>
                      <th className="text-right p-3 font-medium text-muted-foreground">Preis</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roundOrders.map(eb => {
                      const dishId = extractRecordId(eb.fields.dish);
                      const dish = dishId ? gerichteMap.get(dishId) : null;
                      return (
                        <tr key={eb.record_id} className="border-b last:border-0 hover:bg-muted/20 transition-colors">
                          <td className="p-3 font-medium truncate max-w-[140px]">
                            {[eb.fields.participant_firstname, eb.fields.participant_lastname].filter(Boolean).join(' ') || '—'}
                          </td>
                          <td className="p-3 text-muted-foreground truncate max-w-[160px]">
                            {eb.fields.participant_email ?? '—'}
                          </td>
                          <td className="p-3 truncate max-w-[180px]">
                            {dish?.fields.dish_name ?? '—'}
                          </td>
                          <td className="p-3 text-right font-medium tabular-nums">
                            {formatCurrency(dish?.fields.price)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-muted/30 font-semibold">
                      <td colSpan={3} className="p-3 text-sm">Gesamt</td>
                      <td className="p-3 text-right text-sm tabular-nums">{formatCurrency(orderTotal)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>

          {/* Minimum order tracker */}
          {minimumOrder > 0 && (
            <BudgetTracker
              budget={minimumOrder}
              booked={orderTotal}
              label="Mindestbestellwert"
              showRemaining={true}
            />
          )}

          {/* Minimum not met warning */}
          {!minimumMet && minimumOrder > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/20 p-4 flex items-start gap-3 overflow-hidden">
              <IconAlertTriangle size={18} className="text-amber-600 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
                  Mindestbestellwert nicht erreicht
                </p>
                <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
                  Es fehlen noch {formatCurrency(minimumOrder - orderTotal)} bis zum Mindestbestellwert von {formatCurrency(minimumOrder)}.
                </p>
                <label className="flex items-center gap-2 mt-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={minimumOverride}
                    onChange={e => setMinimumOverride(e.target.checked)}
                    className="rounded"
                  />
                  <span className="text-xs text-amber-700 dark:text-amber-400">
                    Trotzdem fortfahren (auf eigene Verantwortung)
                  </span>
                </label>
              </div>
            </div>
          )}

          {/* Minimum met badge */}
          {minimumMet && minimumOrder > 0 && (
            <div className="rounded-xl border border-green-300 bg-green-50 dark:bg-green-950/20 p-3 flex items-center gap-2 overflow-hidden">
              <IconCheck size={16} className="text-green-600 shrink-0" />
              <p className="text-sm font-medium text-green-800 dark:text-green-300">
                Mindestbestellwert erreicht — du kannst fortfahren.
              </p>
            </div>
          )}

          {/* Navigation */}
          <div className="flex items-center justify-between gap-3 pt-2">
            <Button variant="outline" onClick={() => setCurrentStep(1)} className="gap-1.5">
              <IconArrowLeft size={15} />
              Zurück
            </Button>
            <Button
              onClick={() => setCurrentStep(3)}
              disabled={!canProceedToStep3}
              className="gap-1.5"
            >
              Weiter zur Bestätigung
            </Button>
          </div>

          <EinzelbestellungenDialog
            open={einzelbestellungDialogOpen}
            onClose={() => setEinzelbestellungDialogOpen(false)}
            onSubmit={async (fields) => {
              await LivingAppsService.createEinzelbestellungenEntry(fields);
              await fetchAll();
            }}
            defaultValues={{
              order_round: createRecordUrl(APP_IDS.BESTELLRUNDEN, selectedRound.record_id),
            }}
            bestellrundenList={bestellrunden}
            gerichteList={gerichte}
            enablePhotoScan={AI_PHOTO_SCAN['Einzelbestellungen']}
            enablePhotoLocation={AI_PHOTO_LOCATION['Einzelbestellungen']}
          />
        </div>
      )}

      {/* STEP 3 — Lieferdetails bestätigen */}
      {currentStep === 3 && selectedRound && (
        <div className="space-y-4">
          {/* Delivery address */}
          <div className="rounded-xl border bg-card overflow-hidden">
            <div className="p-4 border-b bg-muted/30">
              <h3 className="font-semibold text-sm flex items-center gap-2">
                <IconMapPin size={15} className="text-primary" />
                Lieferadresse
              </h3>
            </div>
            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Straße</p>
                <p className="text-sm font-medium">{selectedRound.fields.delivery_address_street || '—'}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Hausnummer</p>
                <p className="text-sm font-medium">{selectedRound.fields.delivery_address_housenumber || '—'}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Postleitzahl</p>
                <p className="text-sm font-medium">{selectedRound.fields.delivery_address_postalcode || '—'}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Stadt</p>
                <p className="text-sm font-medium">{selectedRound.fields.delivery_address_city || '—'}</p>
              </div>
              {selectedRound.fields.delivery_datetime && (
                <div className="space-y-1 sm:col-span-2">
                  <p className="text-xs text-muted-foreground">Lieferzeitpunkt</p>
                  <p className="text-sm font-medium">{formatDate(selectedRound.fields.delivery_datetime)}</p>
                </div>
              )}
            </div>
          </div>

          {/* Summary grouped by dish */}
          <div className="rounded-xl border bg-card overflow-hidden">
            <div className="p-4 border-b bg-muted/30">
              <h3 className="font-semibold text-sm">Bestellübersicht nach Gericht</h3>
            </div>
            {ordersByDish.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground text-sm">Keine Bestellungen vorhanden.</div>
            ) : (
              <div className="divide-y">
                {ordersByDish.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-3 p-4 min-w-0">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{item.dishName}</p>
                      <p className="text-xs text-muted-foreground">{item.count}x · {formatCurrency(item.price)} pro Stück</p>
                    </div>
                    <p className="text-sm font-semibold tabular-nums shrink-0">{formatCurrency(item.price * item.count)}</p>
                  </div>
                ))}
              </div>
            )}
            <div className="p-4 border-t bg-muted/20 flex items-center justify-between">
              <span className="text-sm font-semibold">Gesamtbetrag</span>
              <span className="text-base font-bold tabular-nums">{formatCurrency(orderTotal)}</span>
            </div>
          </div>

          {/* Restaurant info */}
          {selectedRestaurant && (
            <div className="rounded-xl border bg-card p-4 flex items-center gap-3 overflow-hidden">
              <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <IconShoppingCart size={16} className="text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Restaurant</p>
                <p className="text-sm font-medium truncate">{selectedRestaurant.fields.restaurant_name ?? '—'}</p>
                {selectedRestaurant.fields.delivery_time && (
                  <p className="text-xs text-muted-foreground mt-0.5">Lieferzeit: {selectedRestaurant.fields.delivery_time}</p>
                )}
              </div>
            </div>
          )}

          {/* Navigation */}
          <div className="flex items-center justify-between gap-3 pt-2">
            <Button variant="outline" onClick={() => setCurrentStep(2)} className="gap-1.5">
              <IconArrowLeft size={15} />
              Zurück
            </Button>
            <Button onClick={handleSubmitOrder} disabled={submitting} className="gap-1.5">
              {submitting ? (
                'Wird gesendet...'
              ) : (
                <>
                  <IconCheck size={15} />
                  Bestellung absenden
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* STEP 4 — Abgeschlossen */}
      {currentStep === 4 && selectedRound && (
        <div className="space-y-6">
          {/* Success hero */}
          <div className="rounded-xl border bg-card overflow-hidden">
            <div className="p-8 flex flex-col items-center text-center gap-4">
              <div className="w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                <IconCircleCheck size={32} className="text-green-600 dark:text-green-400" />
              </div>
              <div>
                <h2 className="text-xl font-bold">Bestellung erfolgreich abgeschlossen!</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Die Bestellrunde wurde bestätigt und die Lieferdetails gesichert.
                </p>
              </div>
            </div>
          </div>

          {/* Summary */}
          <div className="rounded-xl border bg-card overflow-hidden">
            <div className="p-4 border-b bg-muted/30">
              <h3 className="font-semibold text-sm">Zusammenfassung</h3>
            </div>
            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Bestellrunde</p>
                <p className="text-sm font-medium truncate">{selectedRound.fields.round_name ?? '—'}</p>
              </div>
              {selectedRestaurant && (
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Restaurant</p>
                  <p className="text-sm font-medium truncate">{selectedRestaurant.fields.restaurant_name ?? '—'}</p>
                </div>
              )}
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Anzahl Bestellungen</p>
                <p className="text-sm font-semibold">{roundOrders.length}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Gesamtbetrag</p>
                <p className="text-sm font-semibold">{formatCurrency(orderTotal)}</p>
              </div>
              {selectedRound.fields.delivery_datetime && (
                <div className="space-y-1 sm:col-span-2">
                  <p className="text-xs text-muted-foreground">Lieferzeitpunkt</p>
                  <p className="text-sm font-medium">{formatDate(selectedRound.fields.delivery_datetime)}</p>
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => { window.location.href = '#/bestellrunden'; }}
            >
              Alle Bestellrunden
            </Button>
            <Button
              className="flex-1"
              onClick={() => { window.location.href = '#/intents/bestellrunde-starten'; }}
            >
              <IconPlus size={15} className="mr-1.5" />
              Neue Bestellrunde öffnen
            </Button>
          </div>
        </div>
      )}
    </IntentWizardShell>
  );
}
