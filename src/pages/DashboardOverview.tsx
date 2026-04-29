import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichGerichte, enrichBestellrunden, enrichEinzelbestellungen } from '@/lib/enrich';
import type { EnrichedGerichte, EnrichedBestellrunden, EnrichedEinzelbestellungen } from '@/types/enriched';
import type { Restaurants } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, createRecordUrl, extractRecordId } from '@/services/livingAppsService';
import { formatDate, formatCurrency } from '@/lib/formatters';
import { useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatCard } from '@/components/StatCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { BestellrundenDialog } from '@/components/dialogs/BestellrundenDialog';
import { EinzelbestellungenDialog } from '@/components/dialogs/EinzelbestellungenDialog';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import {
  IconAlertCircle, IconTool, IconRefresh, IconCheck,
  IconPlus, IconPencil, IconTrash, IconClock, IconMapPin,
  IconUsers, IconChefHat, IconShoppingCart, IconArrowRight,
  IconLeaf, IconSalad, IconChevronRight
} from '@tabler/icons-react';

const APPGROUP_ID = '69f210aed4763bc200d1d30a';
const REPAIR_ENDPOINT = '/claude/build/repair';

export default function DashboardOverview() {
  const {
    restaurants, gerichte, bestellrunden, einzelbestellungen,
    restaurantsMap, gerichteMap, bestellrundenMap,
    loading, error, fetchAll,
  } = useDashboardData();

  const enrichedGerichte = enrichGerichte(gerichte, { restaurantsMap });
  const enrichedBestellrunden = enrichBestellrunden(bestellrunden, { restaurantsMap });
  const enrichedEinzelbestellungen = enrichEinzelbestellungen(einzelbestellungen, { bestellrundenMap, gerichteMap });

  // State — all hooks before early returns
  const [selectedRound, setSelectedRound] = useState<EnrichedBestellrunden | null>(null);
  const [roundDialogOpen, setRoundDialogOpen] = useState(false);
  const [editRound, setEditRound] = useState<EnrichedBestellrunden | null>(null);
  const [deleteRound, setDeleteRound] = useState<EnrichedBestellrunden | null>(null);
  const [orderDialogOpen, setOrderDialogOpen] = useState(false);
  const [editOrder, setEditOrder] = useState<EnrichedEinzelbestellungen | null>(null);
  const [deleteOrder, setDeleteOrder] = useState<EnrichedEinzelbestellungen | null>(null);
  const [prefillDish, setPrefillDish] = useState<string | null>(null);

  // Derived data
  const activeRound = selectedRound ?? enrichedBestellrunden[0] ?? null;

  const roundRestaurantId = activeRound ? extractRecordId(activeRound.fields.restaurant) : null;
  const roundRestaurant: Restaurants | undefined = roundRestaurantId ? restaurantsMap.get(roundRestaurantId) : undefined;

  const roundGerichte = useMemo(() => {
    if (!roundRestaurantId) return enrichedGerichte;
    return enrichedGerichte.filter(g => extractRecordId(g.fields.restaurant) === roundRestaurantId);
  }, [enrichedGerichte, roundRestaurantId]);

  const roundOrders = useMemo(() => {
    if (!activeRound) return [];
    return enrichedEinzelbestellungen.filter(
      e => extractRecordId(e.fields.order_round) === activeRound.record_id
    );
  }, [enrichedEinzelbestellungen, activeRound]);

  const totalParticipants = roundOrders.length;
  const totalValue = useMemo(() => {
    return roundOrders.reduce((sum, o) => {
      const dishId = extractRecordId(o.fields.dish);
      if (!dishId) return sum;
      const dish = gerichteMap.get(dishId);
      return sum + (dish?.fields?.price ?? 0);
    }, 0);
  }, [roundOrders, gerichteMap]);

  const isDeadlinePast = activeRound?.fields.deadline
    ? new Date(activeRound.fields.deadline) < new Date()
    : false;

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  const handleDeleteRound = async () => {
    if (!deleteRound) return;
    await LivingAppsService.deleteBestellrundenEntry(deleteRound.record_id);
    if (activeRound?.record_id === deleteRound.record_id) setSelectedRound(null);
    setDeleteRound(null);
    fetchAll();
  };

  const handleDeleteOrder = async () => {
    if (!deleteOrder) return;
    await LivingAppsService.deleteEinzelbestellungenEntry(deleteOrder.record_id);
    setDeleteOrder(null);
    fetchAll();
  };

  const openOrderWithDish = (dish: EnrichedGerichte) => {
    setPrefillDish(createRecordUrl(APP_IDS.GERICHTE, dish.record_id));
    setEditOrder(null);
    setOrderDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Workflow Navigation */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <a href="#/intents/bestellrunde-starten" className="bg-card border border-border border-l-4 border-l-primary rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-3 min-w-0">
          <div className="flex-shrink-0 text-primary"><IconShoppingCart size={22} stroke={1.5} /></div>
          <div className="min-w-0 flex-1">
            <div className="font-semibold text-sm truncate">Bestellrunde starten</div>
            <div className="text-xs text-muted-foreground truncate">Restaurant auswählen, Runde erstellen und Bestellungen aufnehmen</div>
          </div>
          <IconChevronRight size={18} className="text-muted-foreground flex-shrink-0" stroke={1.5} />
        </a>
        <a href="#/intents/bestellung-abschliessen" className="bg-card border border-border border-l-4 border-l-primary rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-3 min-w-0">
          <div className="flex-shrink-0 text-primary"><IconCheck size={22} stroke={1.5} /></div>
          <div className="min-w-0 flex-1">
            <div className="font-semibold text-sm truncate">Bestellung abschließen</div>
            <div className="text-xs text-muted-foreground truncate">Laufende Runde prüfen, Bestellungen bestätigen und abschließen</div>
          </div>
          <IconChevronRight size={18} className="text-muted-foreground flex-shrink-0" stroke={1.5} />
        </a>
      </div>
      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Bestellrunden"
          value={String(bestellrunden.length)}
          description="Gesamt"
          icon={<IconShoppingCart size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Restaurants"
          value={String(restaurants.length)}
          description="Verfügbar"
          icon={<IconChefHat size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Bestellungen"
          value={String(roundOrders.length)}
          description="Aktuelle Runde"
          icon={<IconUsers size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Gesamtwert"
          value={totalValue > 0 ? formatCurrency(totalValue) : '—'}
          description="Aktuelle Runde"
          icon={<IconSalad size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Main Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">

        {/* Left: Bestellrunden */}
        <div className="lg:col-span-3 space-y-2">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">Bestellrunden</h2>
            <Button size="sm" variant="outline" onClick={() => { setEditRound(null); setRoundDialogOpen(true); }}>
              <IconPlus size={14} className="mr-1 shrink-0" />
              <span className="hidden sm:inline">Neu</span>
            </Button>
          </div>

          {enrichedBestellrunden.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center rounded-2xl border border-dashed border-border">
              <IconShoppingCart size={32} className="text-muted-foreground mb-2" stroke={1.5} />
              <p className="text-sm text-muted-foreground">Noch keine Bestellrunden</p>
              <Button size="sm" variant="ghost" className="mt-2" onClick={() => { setEditRound(null); setRoundDialogOpen(true); }}>
                <IconPlus size={14} className="mr-1" />Erstellen
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {enrichedBestellrunden.map(round => {
                const isActive = activeRound?.record_id === round.record_id;
                const isPast = round.fields.deadline ? new Date(round.fields.deadline) < new Date() : false;
                const orderCount = enrichedEinzelbestellungen.filter(
                  e => extractRecordId(e.fields.order_round) === round.record_id
                ).length;
                return (
                  <div
                    key={round.record_id}
                    onClick={() => setSelectedRound(round)}
                    className={`rounded-2xl border p-3 cursor-pointer transition-all ${
                      isActive
                        ? 'border-primary bg-primary/5 shadow-sm'
                        : 'border-border bg-card hover:border-primary/40 hover:bg-accent/30'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-sm truncate">{round.fields.round_name || '—'}</p>
                        <p className="text-xs text-muted-foreground truncate mt-0.5">{round.restaurantName || 'Kein Restaurant'}</p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={e => { e.stopPropagation(); setEditRound(round); setRoundDialogOpen(true); }}
                          className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground"
                        >
                          <IconPencil size={13} />
                        </button>
                        <button
                          onClick={e => { e.stopPropagation(); setDeleteRound(round); }}
                          className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
                        >
                          <IconTrash size={13} />
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 mt-2 flex-wrap">
                      {isPast ? (
                        <Badge variant="secondary" className="text-xs px-1.5 py-0">Abgeschlossen</Badge>
                      ) : (
                        <Badge className="text-xs px-1.5 py-0 bg-green-500/10 text-green-700 border-green-200">Aktiv</Badge>
                      )}
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <IconUsers size={11} className="shrink-0" />{orderCount}
                      </span>
                      {round.fields.deadline && (
                        <span className="text-xs text-muted-foreground flex items-center gap-1 truncate">
                          <IconClock size={11} className="shrink-0" />
                          {formatDate(round.fields.deadline)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Middle: Speisekarte */}
        <div className="lg:col-span-5 space-y-2">
          <div className="flex items-center justify-between mb-3">
            <div className="min-w-0">
              <h2 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">Speisekarte</h2>
              {roundRestaurant && (
                <p className="text-xs text-muted-foreground truncate">{roundRestaurant.fields.restaurant_name}</p>
              )}
            </div>
            {activeRound && roundRestaurant && (
              <div className="text-xs text-muted-foreground shrink-0 flex items-center gap-1">
                <IconMapPin size={12} />
                {roundRestaurant.fields.cuisine_type?.label ?? '—'}
              </div>
            )}
          </div>

          {!activeRound ? (
            <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl border border-dashed border-border">
              <IconChefHat size={40} className="text-muted-foreground mb-3" stroke={1.5} />
              <p className="text-sm font-medium text-foreground">Bestellrunde auswählen</p>
              <p className="text-xs text-muted-foreground mt-1">Wähle links eine Bestellrunde aus, um die Speisekarte zu sehen.</p>
            </div>
          ) : roundGerichte.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl border border-dashed border-border">
              <IconChefHat size={40} className="text-muted-foreground mb-3" stroke={1.5} />
              <p className="text-sm font-medium text-foreground">Keine Gerichte</p>
              <p className="text-xs text-muted-foreground mt-1">Für dieses Restaurant gibt es noch keine Gerichte.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {roundGerichte.map(dish => {
                const alreadyOrdered = roundOrders.some(o => extractRecordId(o.fields.dish) === dish.record_id);
                return (
                  <div
                    key={dish.record_id}
                    className="rounded-2xl border border-border bg-card p-3 hover:border-primary/40 hover:bg-accent/20 transition-all"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-medium text-sm truncate">{dish.fields.dish_name || '—'}</p>
                          {dish.fields.vegetarian && (
                            <span title="Vegetarisch">
                              <IconLeaf size={13} className="text-green-600 shrink-0" />
                            </span>
                          )}
                          {dish.fields.vegan && (
                            <Badge className="text-xs px-1.5 py-0 bg-green-500/10 text-green-700 border-green-200">Vegan</Badge>
                          )}
                          {alreadyOrdered && (
                            <Badge variant="secondary" className="text-xs px-1.5 py-0">Bestellt</Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          {dish.fields.category && (
                            <span className="text-xs text-muted-foreground">{dish.fields.category.label}</span>
                          )}
                          {dish.fields.description && (
                            <span className="text-xs text-muted-foreground line-clamp-1 hidden sm:block">{dish.fields.description}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {dish.fields.price != null && (
                          <span className="font-semibold text-sm">{formatCurrency(dish.fields.price)}</span>
                        )}
                        {!isDeadlinePast && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2"
                            onClick={() => openOrderWithDish(dish)}
                          >
                            <IconPlus size={13} className="shrink-0" />
                            <span className="hidden sm:inline ml-1">Bestellen</span>
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Bestellungen */}
        <div className="lg:col-span-4 space-y-2">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">Bestellungen</h2>
            {activeRound && !isDeadlinePast && (
              <Button size="sm" variant="outline" onClick={() => { setEditOrder(null); setPrefillDish(null); setOrderDialogOpen(true); }}>
                <IconPlus size={14} className="mr-1 shrink-0" />
                <span className="hidden sm:inline">Hinzufügen</span>
              </Button>
            )}
          </div>

          {!activeRound ? (
            <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl border border-dashed border-border">
              <IconUsers size={40} className="text-muted-foreground mb-3" stroke={1.5} />
              <p className="text-sm text-muted-foreground">Keine Runde gewählt</p>
            </div>
          ) : roundOrders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center rounded-2xl border border-dashed border-border">
              <IconUsers size={32} className="text-muted-foreground mb-2" stroke={1.5} />
              <p className="text-sm text-muted-foreground">Noch keine Bestellungen</p>
              {!isDeadlinePast && (
                <Button size="sm" variant="ghost" className="mt-2" onClick={() => { setEditOrder(null); setPrefillDish(null); setOrderDialogOpen(true); }}>
                  <IconPlus size={14} className="mr-1" />Erste Bestellung
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {/* Summary strip */}
              <div className="rounded-xl bg-primary/5 border border-primary/20 px-3 py-2 flex items-center justify-between">
                <span className="text-xs text-muted-foreground">{totalParticipants} Teilnehmer</span>
                <span className="font-semibold text-sm">{formatCurrency(totalValue)}</span>
              </div>

              {roundOrders.map(order => {
                const dishId = extractRecordId(order.fields.dish);
                const dish = dishId ? gerichteMap.get(dishId) : undefined;
                const name = [order.fields.participant_firstname, order.fields.participant_lastname].filter(Boolean).join(' ') || '—';
                return (
                  <div
                    key={order.record_id}
                    className="rounded-2xl border border-border bg-card p-3"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{name}</p>
                        <div className="flex items-center gap-1 mt-0.5">
                          <IconArrowRight size={11} className="text-muted-foreground shrink-0" />
                          <p className="text-xs text-muted-foreground truncate">{order.dishName || dish?.fields?.dish_name || '—'}</p>
                        </div>
                        {dish?.fields?.price != null && (
                          <p className="text-xs font-medium text-foreground mt-0.5">{formatCurrency(dish.fields.price)}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {!isDeadlinePast && (
                          <button
                            onClick={() => { setEditOrder(order); setPrefillDish(null); setOrderDialogOpen(true); }}
                            className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground"
                          >
                            <IconPencil size={13} />
                          </button>
                        )}
                        <button
                          onClick={() => setDeleteOrder(order)}
                          className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
                        >
                          <IconTrash size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Deadline info */}
              {activeRound.fields.deadline && (
                <div className={`rounded-xl px-3 py-2 flex items-center gap-2 ${
                  isDeadlinePast
                    ? 'bg-destructive/5 border border-destructive/20'
                    : 'bg-amber-500/5 border border-amber-200'
                }`}>
                  <IconClock size={13} className={isDeadlinePast ? 'text-destructive' : 'text-amber-600'} />
                  <span className={`text-xs ${isDeadlinePast ? 'text-destructive' : 'text-amber-700'}`}>
                    {isDeadlinePast ? 'Bestellschluss war ' : 'Bestellschluss: '}{formatDate(activeRound.fields.deadline)}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Dialogs */}
      <BestellrundenDialog
        open={roundDialogOpen}
        onClose={() => { setRoundDialogOpen(false); setEditRound(null); }}
        onSubmit={async (fields) => {
          if (editRound) {
            await LivingAppsService.updateBestellrundenEntry(editRound.record_id, fields);
          } else {
            await LivingAppsService.createBestellrundenEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editRound?.fields}
        restaurantsList={restaurants}
        enablePhotoScan={AI_PHOTO_SCAN['Bestellrunden']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Bestellrunden']}
      />

      <EinzelbestellungenDialog
        open={orderDialogOpen}
        onClose={() => { setOrderDialogOpen(false); setEditOrder(null); setPrefillDish(null); }}
        onSubmit={async (fields) => {
          if (editOrder) {
            await LivingAppsService.updateEinzelbestellungenEntry(editOrder.record_id, fields);
          } else {
            const roundUrl = activeRound ? createRecordUrl(APP_IDS.BESTELLRUNDEN, activeRound.record_id) : undefined;
            await LivingAppsService.createEinzelbestellungenEntry({
              ...fields,
              order_round: roundUrl,
            });
          }
          fetchAll();
        }}
        defaultValues={
          editOrder
            ? editOrder.fields
            : activeRound && !editOrder
            ? {
                order_round: createRecordUrl(APP_IDS.BESTELLRUNDEN, activeRound.record_id),
                ...(prefillDish ? { dish: prefillDish } : {}),
              }
            : undefined
        }
        bestellrundenList={bestellrunden}
        gerichteList={gerichte}
        enablePhotoScan={AI_PHOTO_SCAN['Einzelbestellungen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Einzelbestellungen']}
      />

      <ConfirmDialog
        open={!!deleteRound}
        title="Bestellrunde löschen"
        description={`Bestellrunde "${deleteRound?.fields.round_name}" wirklich löschen?`}
        onConfirm={handleDeleteRound}
        onClose={() => setDeleteRound(null)}
      />

      <ConfirmDialog
        open={!!deleteOrder}
        title="Bestellung löschen"
        description="Diese Bestellung wirklich löschen?"
        onConfirm={handleDeleteOrder}
        onClose={() => setDeleteOrder(null)}
      />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-3 space-y-2">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}
        </div>
        <div className="lg:col-span-5 space-y-2">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}
        </div>
        <div className="lg:col-span-4 space-y-2">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-14 rounded-2xl" />)}
        </div>
      </div>
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) {
            setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          }
          if (content.startsWith('[DONE]')) {
            setRepairDone(true);
            setRepairing(false);
          }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) {
            setRepairFailed(true);
          }
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte laden Sie die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte kontaktieren Sie den Support.</p>}
    </div>
  );
}
