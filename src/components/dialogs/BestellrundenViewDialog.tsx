import type { Bestellrunden, Restaurants } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { IconPencil } from '@tabler/icons-react';
import { format, parseISO } from 'date-fns';
import { de } from 'date-fns/locale';

function formatDate(d?: string) {
  if (!d) return '—';
  try { return format(parseISO(d), 'dd.MM.yyyy', { locale: de }); } catch { return d; }
}

interface BestellrundenViewDialogProps {
  open: boolean;
  onClose: () => void;
  record: Bestellrunden | null;
  onEdit: (record: Bestellrunden) => void;
  restaurantsList: Restaurants[];
}

export function BestellrundenViewDialog({ open, onClose, record, onEdit, restaurantsList }: BestellrundenViewDialogProps) {
  function getRestaurantsDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return restaurantsList.find(r => r.record_id === id)?.fields.restaurant_name ?? '—';
  }

  if (!record) return null;

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Bestellrunden anzeigen</DialogTitle>
        </DialogHeader>
        <div className="flex justify-end">
          <Button size="sm" onClick={() => { onClose(); onEdit(record); }}>
            <IconPencil className="h-3.5 w-3.5 mr-1.5" />
            Bearbeiten
          </Button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Name der Bestellrunde</Label>
            <p className="text-sm">{record.fields.round_name ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Restaurant</Label>
            <p className="text-sm">{getRestaurantsDisplayName(record.fields.restaurant)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Vorname Organisator</Label>
            <p className="text-sm">{record.fields.organizer_firstname ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Nachname Organisator</Label>
            <p className="text-sm">{record.fields.organizer_lastname ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">E-Mail Organisator</Label>
            <p className="text-sm">{record.fields.organizer_email ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Bestellschluss</Label>
            <p className="text-sm">{formatDate(record.fields.deadline)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Lieferung am</Label>
            <p className="text-sm">{formatDate(record.fields.delivery_datetime)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Lieferadresse Straße</Label>
            <p className="text-sm">{record.fields.delivery_address_street ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Hausnummer</Label>
            <p className="text-sm">{record.fields.delivery_address_housenumber ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Postleitzahl</Label>
            <p className="text-sm">{record.fields.delivery_address_postalcode ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Stadt</Label>
            <p className="text-sm">{record.fields.delivery_address_city ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Hinweise</Label>
            <p className="text-sm whitespace-pre-wrap">{record.fields.notes ?? '—'}</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}