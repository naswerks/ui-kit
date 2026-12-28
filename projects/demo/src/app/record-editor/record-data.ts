import type { NasDateRangeValue } from '@naswerks/ui-kit/forms/date-range';
import type { NasOption } from '@naswerks/ui-kit/forms/common';
import type { NasTreeNode } from '@naswerks/ui-kit/lists/tree';

/** One line of the record's table. */
export interface RecordLine {
  readonly id: string;
  readonly item: string;
  readonly quantity: number;
}

/** The record the editor shows: twenty fields, as the stand-in server keeps them. */
export interface DemoRecord {
  readonly name: string;
  readonly company: string;
  readonly summary: string;
  readonly tier: string;
  readonly tags: readonly string[];
  readonly amount: number | null;
  readonly discount: string;
  readonly starts: string;
  readonly period: NasDateRangeValue;
  readonly currency: string;
  readonly seats: string;
  readonly renews: boolean;
  readonly deliverables: readonly string[];
  readonly regions: readonly string[];
  readonly owner: string;
  readonly reviewers: readonly string[];
  readonly priority: string;
  readonly lines: readonly RecordLine[];
  readonly note: string;
  readonly reference: string;
}

export const COMPANIES = ['Northwind Trading', 'Blue Harbor Foods', 'Cedar Lane Books', 'Granite Works', 'Juniper Health', 'Orbit Freight'];

/** The tiers on offer; the record holds `gold`, no longer one of them. */
export const TIERS: NasOption<string>[] = [
  { value: 'standard', label: 'Standard' },
  { value: 'plus', label: 'Plus' },
  { value: 'enterprise', label: 'Enterprise' },
];

export const TAGS: NasOption<string>[] = ['Renewal', 'Upsell', 'At risk', 'New logo', 'Partner'].map((tag) => ({
  value: tag.toLowerCase().replace(/\s+/g, '-'),
  label: tag,
}));

export const CURRENCIES: NasOption<string>[] = ['EUR', 'GBP', 'USD'].map((code) => ({ value: code, label: code }));

export const PEOPLE: NasOption<string>[] = ['Ada Brook', 'Ben Okafor', 'Chloe Varga', 'Dev Malhotra', 'Elena Sato'].map((name) => ({
  value: name.toLowerCase().replace(/\s+/g, '-'),
  label: name,
}));

export const PRIORITIES: NasOption<string>[] = ['Low', 'Normal', 'High'].map((p) => ({ value: p.toLowerCase(), label: p }));

export const REGIONS: NasTreeNode[] = [
  {
    key: 'emea',
    label: 'Europe and Africa',
    children: [
      { key: 'emea.north', label: 'North' },
      { key: 'emea.south', label: 'South' },
    ],
  },
  {
    key: 'americas',
    label: 'Americas',
    children: [
      { key: 'americas.north', label: 'North' },
      { key: 'americas.south', label: 'South' },
    ],
  },
];

/** The record as the stand-in server first holds it. */
export const FIRST: DemoRecord = {
  name: 'Annual support plan',
  company: 'Northwind Trading',
  summary: 'Support for the warehouse system, on weekdays.',
  tier: 'gold',
  tags: ['renewal'],
  amount: 18240.5,
  discount: '5',
  starts: '2026-03-01',
  period: { from: '2026-03-01', to: '2027-02-28' },
  currency: 'EUR',
  seats: '40',
  renews: true,
  deliverables: ['A named support engineer', 'Replies within a working day'],
  regions: ['emea'],
  owner: 'ada-brook',
  reviewers: ['ben-okafor'],
  priority: 'normal',
  lines: [
    { id: 'l1', item: 'Support hours', quantity: 120 },
    { id: 'l2', item: 'Training day', quantity: 2 },
    { id: 'l3', item: 'Health check', quantity: 1 },
  ],
  note: '',
  reference: 'Ref 1001',
};
