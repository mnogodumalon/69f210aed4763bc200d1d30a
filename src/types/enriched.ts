import type { Bestellrunden, Einzelbestellungen, Gerichte } from './app';

export type EnrichedGerichte = Gerichte & {
  restaurantName: string;
};

export type EnrichedBestellrunden = Bestellrunden & {
  restaurantName: string;
};

export type EnrichedEinzelbestellungen = Einzelbestellungen & {
  order_roundName: string;
  dishName: string;
};
