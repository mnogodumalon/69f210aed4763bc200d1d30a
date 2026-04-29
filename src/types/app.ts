// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface Restaurants {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    restaurant_name?: string;
    cuisine_type?: LookupValue;
    phone?: string;
    website?: string;
    delivery_time?: string;
    minimum_order?: number;
    delivery_cost?: number;
    notes?: string;
  };
}

export interface Gerichte {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    restaurant?: string; // applookup -> URL zu 'Restaurants' Record
    dish_name?: string;
    description?: string;
    category?: LookupValue;
    price?: number;
    vegetarian?: boolean;
    vegan?: boolean;
    allergens?: string;
  };
}

export interface Bestellrunden {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    round_name?: string;
    restaurant?: string; // applookup -> URL zu 'Restaurants' Record
    organizer_firstname?: string;
    organizer_lastname?: string;
    organizer_email?: string;
    deadline?: string; // Format: YYYY-MM-DD oder ISO String
    delivery_datetime?: string; // Format: YYYY-MM-DD oder ISO String
    delivery_address_street?: string;
    delivery_address_housenumber?: string;
    delivery_address_postalcode?: string;
    delivery_address_city?: string;
    notes?: string;
  };
}

export interface Einzelbestellungen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    order_round?: string; // applookup -> URL zu 'Bestellrunden' Record
    participant_firstname?: string;
    participant_lastname?: string;
    participant_email?: string;
    dish?: string; // applookup -> URL zu 'Gerichte' Record
  };
}

export const APP_IDS = {
  RESTAURANTS: '69f2101abf324885c42e987f',
  GERICHTE: '69f21049513926025f2ef8be',
  BESTELLRUNDEN: '69f2104ab9ec29b4fddc389d',
  EINZELBESTELLUNGEN: '69f2104b4afe884ba393f844',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'restaurants': {
    cuisine_type: [{ key: "italienisch", label: "Italienisch" }, { key: "chinesisch", label: "Chinesisch" }, { key: "indisch", label: "Indisch" }, { key: "griechisch", label: "Griechisch" }, { key: "tuerkisch", label: "Türkisch" }, { key: "amerikanisch", label: "Amerikanisch" }, { key: "japanisch", label: "Japanisch" }, { key: "thai", label: "Thai" }, { key: "vietnamesisch", label: "Vietnamesisch" }, { key: "deutsch", label: "Deutsch" }, { key: "mexikanisch", label: "Mexikanisch" }, { key: "vegetarisch_vegan", label: "Vegetarisch/Vegan" }, { key: "sonstige", label: "Sonstige" }],
  },
  'gerichte': {
    category: [{ key: "vorspeise", label: "Vorspeise" }, { key: "hauptgericht", label: "Hauptgericht" }, { key: "beilage", label: "Beilage" }, { key: "dessert", label: "Dessert" }, { key: "getraenk", label: "Getränk" }, { key: "salat", label: "Salat" }, { key: "suppe", label: "Suppe" }, { key: "pizza", label: "Pizza" }, { key: "pasta", label: "Pasta" }, { key: "burger", label: "Burger" }, { key: "sushi", label: "Sushi" }, { key: "sonstige", label: "Sonstige" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'restaurants': {
    'restaurant_name': 'string/text',
    'cuisine_type': 'lookup/select',
    'phone': 'string/tel',
    'website': 'string/url',
    'delivery_time': 'string/text',
    'minimum_order': 'number',
    'delivery_cost': 'number',
    'notes': 'string/textarea',
  },
  'gerichte': {
    'restaurant': 'applookup/select',
    'dish_name': 'string/text',
    'description': 'string/textarea',
    'category': 'lookup/select',
    'price': 'number',
    'vegetarian': 'bool',
    'vegan': 'bool',
    'allergens': 'string/text',
  },
  'bestellrunden': {
    'round_name': 'string/text',
    'restaurant': 'applookup/select',
    'organizer_firstname': 'string/text',
    'organizer_lastname': 'string/text',
    'organizer_email': 'string/email',
    'deadline': 'date/datetimeminute',
    'delivery_datetime': 'date/datetimeminute',
    'delivery_address_street': 'string/text',
    'delivery_address_housenumber': 'string/text',
    'delivery_address_postalcode': 'string/text',
    'delivery_address_city': 'string/text',
    'notes': 'string/textarea',
  },
  'einzelbestellungen': {
    'order_round': 'applookup/select',
    'participant_firstname': 'string/text',
    'participant_lastname': 'string/text',
    'participant_email': 'string/email',
    'dish': 'applookup/select',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateRestaurants = StripLookup<Restaurants['fields']>;
export type CreateGerichte = StripLookup<Gerichte['fields']>;
export type CreateBestellrunden = StripLookup<Bestellrunden['fields']>;
export type CreateEinzelbestellungen = StripLookup<Einzelbestellungen['fields']>;