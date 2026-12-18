import type { TableLabels, TableLocale } from './index';

/** A locale with every label translated. */
export type CompleteTableLocale = TableLocale & { labels: Required<TableLabels> };
/** Brazilian Portuguese (pt-BR). */
export declare const pt: CompleteTableLocale;
/** French (fr-FR). */
export declare const fr: CompleteTableLocale;
