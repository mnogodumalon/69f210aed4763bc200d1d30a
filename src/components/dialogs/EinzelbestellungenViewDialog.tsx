import type { Einzelbestellungen, Bestellrunden, Gerichte } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { IconPencil } from '@tabler/icons-react';

interface EinzelbestellungenViewDialogProps {
  open: boolean;
  onClose: () => void;
  record: Einzelbestellungen | null;
  onEdit: (record: Einzelbestellungen) => void;
  bestellrundenList: Bestellrunden[];
  gerichteList: Gerichte[];
}

export function EinzelbestellungenViewDialog({ open, onClose, record, onEdit, bestellrundenList, gerichteList }: EinzelbestellungenViewDialogProps) {
  function getBestellrundenDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return bestellrundenList.find(r => r.record_id === id)?.fields.round_name ?? '—';
  }

  function getGerichteDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return gerichteList.find(r => r.record_id === id)?.fields.dish_name ?? '—';
  }

  if (!record) return null;

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Einzelbestellungen anzeigen</DialogTitle>
        </DialogHeader>
        <div className="flex justify-end">
          <Button size="sm" onClick={() => { onClose(); onEdit(record); }}>
            <IconPencil className="h-3.5 w-3.5 mr-1.5" />
            Bearbeiten
          </Button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Bestellrunde</Label>
            <p className="text-sm">{getBestellrundenDisplayName(record.fields.order_round)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Vorname</Label>
            <p className="text-sm">{record.fields.participant_firstname ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Nachname</Label>
            <p className="text-sm">{record.fields.participant_lastname ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">E-Mail</Label>
            <p className="text-sm">{record.fields.participant_email ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Gericht</Label>
            <p className="text-sm">{getGerichteDisplayName(record.fields.dish)}</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}