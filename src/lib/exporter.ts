import type { ScrapedLead, ScraperSettings } from '../types/lead';
import { ALL_COLUMNS } from './columns';
import { apiRequest } from './apiClient';

export function filterLeadsForExport(
  leads: ScrapedLead[],
  settings: Pick<ScraperSettings, 'exportOnlyNoWebsite' | 'exportOnlyNotClaimed'>
): ScrapedLead[] {
  return leads.filter((lead) => {
    if (settings.exportOnlyNoWebsite && lead.website && lead.website.trim() !== '') {
      return false;
    }
    if (settings.exportOnlyNotClaimed && lead.claimedGoogleMyBusiness === 'Yes') {
      return false;
    }
    return true;
  });
}

function getSelectedColumns(customFields: string[] | null) {
  if (!customFields || customFields.length === 0) {
    return ALL_COLUMNS;
  }
  const allowed = new Set(customFields);
  const matched = ALL_COLUMNS.filter((c) => allowed.has(String(c.key)));
  return matched.length > 0 ? matched : ALL_COLUMNS;
}

function escapeCsvCell(val: unknown): string {
  const str = val == null ? '' : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvString(leads: ScrapedLead[], settings: ScraperSettings): string {
  const filtered = filterLeadsForExport(leads, settings);
  const cols = getSelectedColumns(settings.customExportFields);
  const header = cols.map((c) => escapeCsvCell(c.label)).join(',');
  const rows = filtered.map((lead) =>
    cols.map((c) => escapeCsvCell(lead[c.key])).join(',')
  );
  return [header, ...rows].join('\r\n');
}

export function downloadCsv(
  leads: ScrapedLead[],
  settings: ScraperSettings,
  filename = `zeusscrape-leads-${new Date().toISOString().slice(0, 10)}.csv`
): number {
  const filtered = filterLeadsForExport(leads, settings);
  if (filtered.length === 0) return 0;
  const csv = buildCsvString(leads, settings);
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return filtered.length;
}

export async function downloadExcel(
  leads: ScrapedLead[],
  settings: ScraperSettings,
  filename = `zeusscrape-leads-${new Date().toISOString().slice(0, 10)}.xlsx`
): Promise<number> {
  const filtered = filterLeadsForExport(leads, settings);
  if (filtered.length === 0) return 0;
  const cols = getSelectedColumns(settings.customExportFields);

  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Google Maps Leads');
  worksheet.addRow(cols.map((column) => column.label));
  for (const lead of filtered) {
    worksheet.addRow(cols.map((column) => {
      const value = lead[column.key];
      return value == null ? '' : typeof value === 'number' ? value : String(value);
    }));
  }
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return filtered.length;
}

export async function copyTsvForSheets(
  leads: ScrapedLead[],
  settings: ScraperSettings
): Promise<number> {
  const filtered = filterLeadsForExport(leads, settings);
  if (filtered.length === 0) return 0;
  const cols = getSelectedColumns(settings.customExportFields);

  const cleanTsv = (val: unknown) =>
    String(val ?? '')
      .replace(/[\t\r\n]+/g, ' ')
      .trim();

  const header = cols.map((c) => cleanTsv(c.label)).join('\t');
  const rows = filtered.map((lead) =>
    cols.map((c) => cleanTsv(lead[c.key])).join('\t')
  );
  const tsv = [header, ...rows].join('\n');
  await navigator.clipboard.writeText(tsv);
  return filtered.length;
}

export interface SendToPulseFlowResult {
  listId: string;
  listName: string;
  sent: number;
  imported: number;
  excludedClosed: number;
  excludedDuplicates: number;
  excludedPreviouslyContacted: number;
}

/**
 * Send leads to Pulse Flow (the sender platform) as a new lead list.
 * Goes through the ZeusScrape backend, which forwards the signed-in user's
 * Firebase ID token — so leads land in that user's Pulse Flow workspace.
 * Respects the same Export Filters as CSV/Excel export.
 */
export async function sendLeadsToPulseFlow(
  leads: ScrapedLead[],
  settings: ScraperSettings,
  listName?: string
): Promise<SendToPulseFlowResult> {
  const filtered = filterLeadsForExport(leads, settings);
  if (filtered.length === 0) {
    throw new Error('All leads were excluded by your current Export Filters in Settings.');
  }
  return apiRequest<SendToPulseFlowResult>('/api/data/leads/send-to-pulseflow', {
    method: 'POST',
    body: JSON.stringify({
      leads: filtered,
      listName: listName || `ZeusScrape ${new Date().toISOString().slice(0, 10)}`,
      excludeClosed: true,
      deduplicate: true,
      excludePreviouslyContacted: false,
    }),
  });
}
