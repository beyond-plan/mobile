/**
 * Entry hints for a trip: what a person's passport usually needs for the destination, for the length of the trip, plus a
 * passport-expiry caution (docs/product/visa-hints-scope.md). Information to prepare with, never a decision: the wording is
 * cautious, always carries the date it was checked, and the rows come only from src/content/visaRules.ts (verified ones).
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import { SCHENGEN } from '@/content/readiness';
import { VISA_RULES, type VisaRule } from '@/content/visaRules';
import { destinationCountry } from '@/data/destinations';
import { formatDateWithYear } from '@/lib/dateFormat';
import { isValidCalendarDate } from '@/lib/calendar';
import type { Database } from '@/types/database';

type Client = SupabaseClient<Database>;

/** A checked row older than this hides its verdict. */
export const STALE_AFTER_DAYS = 90;
/** Many countries want a passport valid this long after the stay. */
export const PASSPORT_MONTHS_AFTER_TRIP = 6;
export const MAX_PASSPORT_COUNTRY_LENGTH = 60;

// ─── The person's passport details ───────────────────────────────────────────────

export type PassportDetails = { country: string; expiresOn: string };
export type PassportErrors = { country?: string; expiresOn?: string };

/** Both are optional. A date, when given, is written YYYY-MM-DD. */
export function validatePassport(input: PassportDetails): PassportErrors | null {
  const errors: PassportErrors = {};
  const country = input.country.trim();
  if (country && (country.length < 2 || country.length > MAX_PASSPORT_COUNTRY_LENGTH)) errors.country = 'Choose your passport country.';
  const date = input.expiresOn.trim();
  if (date && !isValidCalendarDate(date)) errors.expiresOn = 'Write the date like 2031-04-18 (year, month, day).';
  return Object.keys(errors).length ? errors : null;
}

export async function fetchPassport(supabase: Client, userId: string): Promise<PassportDetails> {
  const { data, error } = await supabase.from('profiles').select('passport_country, passport_expires_on').eq('id', userId).single();
  if (error) throw error;
  return { country: data.passport_country ?? '', expiresOn: data.passport_expires_on ?? '' };
}

/** Empty fields are removed. "No row back" counts as a failure. */
export async function savePassport(supabase: Client, userId: string, input: PassportDetails): Promise<void> {
  const { data, error } = await supabase
    .from('profiles')
    .update({ passport_country: input.country.trim() || null, passport_expires_on: input.expiresOn.trim() || null, updated_at: new Date().toISOString() })
    .eq('id', userId)
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('Passport details were not saved.');
}

// ─── The hint ────────────────────────────────────────────────────────────────────

/** Whole days of a stay, counting both the first and last day; null when the dates aren't both usable. */
export function stayDays(startDate: string | null, endDate: string | null): number | null {
  if (!startDate || !endDate || !isValidCalendarDate(startDate) || !isValidCalendarDate(endDate)) return null;
  const days = Math.round((Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86_400_000) + 1;
  return days >= 1 ? days : null;
}

const daysBetween = (fromIso: string, toIso: string) => Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86_400_000);

function addMonths(iso: string, months: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

/** Rows are written per country; every Schengen country shares one row. */
export const ruleKeyFor = (country: string | null): string | null => (country === null ? null : SCHENGEN.has(country) ? 'Schengen area' : country);

export type RuleLookup = { rule: VisaRule; stale: boolean };

/** Only a verified row with a check date counts; a stale one is flagged. */
export function findRule(passport: string, destination: string | null, today: string, rules: readonly VisaRule[] = VISA_RULES): RuleLookup | null {
  const key = ruleKeyFor(destination);
  if (!key) return null;
  const rule = rules.find((r) => r.passport === passport && r.destination === key && r.verified && r.checkedOn && isValidCalendarDate(r.checkedOn));
  if (!rule) return null;
  return { rule, stale: daysBetween(rule.checkedOn!, today) > STALE_AFTER_DAYS };
}

export type EntryCardView = {
  /** True when no passport country is saved: the card only invites them to add it. */
  askPassport: boolean;
  /** The main sentence(s); empty when we have nothing verified to say. */
  lines: string[];
  /** Things to watch, e.g. a passport that may expire too soon. */
  cautions: string[];
  /** Always shown last. */
  footnote: string;
  /** The official page behind the verdict, when there is one. */
  sourceUrl: string | null;
};

export type EntryInput = {
  enabled: boolean;
  passportCountry: string | null;
  passportExpiresOn: string | null;
  destination: string;
  startDate: string | null;
  endDate: string | null;
  /** YYYY-MM-DD. */
  today: string;
  locale: string;
  rules?: readonly VisaRule[];
};

const FOOTNOTE = 'This is information to help you prepare, not advice. Rules change, so check the official site before you book.';

function verdict(rule: VisaRule, days: number | null): string {
  const max = rule.maxDays;
  switch (rule.kind) {
    case 'visa-free':
      if (max === undefined) return 'Usually no visa is needed for a short visit.';
      if (days === null) return `Usually no visa for stays up to ${max} days.`;
      return days <= max
        ? `Usually no visa for stays up to ${max} days. Your trip is ${days} ${days === 1 ? 'day' : 'days'}.`
        : `Your trip (${days} days) is longer than the usual ${max} days without a visa. A visa is likely needed for a stay this long.`;
    case 'visa-on-arrival':
      if (max === undefined) return 'A visa on arrival is usually available.';
      return days !== null && days > max
        ? `A visa on arrival is usually available, for up to ${max} days. Your trip (${days} days) is longer, so you would need more than that.`
        : `A visa on arrival is usually available, for up to ${max} days.`;
    case 'e-visa':
      return 'An e-visa is usually needed. Apply online before you fly.';
    case 'eta':
      return 'An electronic travel authorisation is usually needed. Apply online before you fly.';
    case 'visa-required':
      return 'A visa is usually needed. Apply in advance.';
  }
}

/** The passport-expiry caution, or null when the date is fine or unknown. Independent of the destination's rules. */
export function expiryCaution(expiresOn: string | null, startDate: string | null, endDate: string | null, today: string, locale: string): string | null {
  if (!expiresOn || !isValidCalendarDate(expiresOn)) return null;
  const tripEnd = endDate && isValidCalendarDate(endDate) ? endDate : startDate && isValidCalendarDate(startDate) ? startDate : today;
  const when = formatDateWithYear(expiresOn, locale);
  if (expiresOn < tripEnd) return `Your passport expires on ${when}, before this trip ends. You will need a new one.`;
  if (expiresOn < addMonths(tripEnd, PASSPORT_MONTHS_AFTER_TRIP)) {
    return `Your passport expires on ${when}, less than ${PASSPORT_MONTHS_AFTER_TRIP} months after this trip ends. Many countries refuse entry in that case. Check your destination's rule.`;
  }
  return null;
}

/** What to show on the trip's Documents screen; null when hints are switched off. */
export function buildEntryCard(input: EntryInput): EntryCardView | null {
  if (!input.enabled) return null;
  const passport = input.passportCountry?.trim() || null;
  const cautions = [expiryCaution(input.passportExpiresOn, input.startDate, input.endDate, input.today, input.locale)].filter((c): c is string => c !== null);
  if (!passport) {
    return { askPassport: true, lines: [], cautions, footnote: FOOTNOTE, sourceUrl: null };
  }
  const country = destinationCountry(input.destination);
  const found = findRule(passport, country, input.today, input.rules);
  if (!found) {
    return { askPassport: false, lines: [`We don't have entry hints for ${passport} passports to ${country ?? input.destination} yet. Check the official site below.`], cautions, footnote: FOOTNOTE, sourceUrl: null };
  }
  if (found.stale) {
    return { askPassport: false, lines: [`Our information for ${country} may be out of date. Check the official site before you book.`], cautions, footnote: FOOTNOTE, sourceUrl: found.rule.source };
  }
  const { rule } = found;
  const lines = [verdict(rule, stayDays(input.startDate, input.endDate))];
  if (rule.note) lines.push(rule.note);
  lines.push(`Checked on ${formatDateWithYear(rule.checkedOn!, input.locale)}.`);
  return { askPassport: false, lines, cautions, footnote: FOOTNOTE, sourceUrl: rule.source };
}
