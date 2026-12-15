import * as XLSX from 'xlsx';
import type { ScrapedLead, ScraperSettings } from '../types/lead';
import { ALL_COLUMNS } from './columns';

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

export function downloadExcel(
  leads: ScrapedLead[],
  settings: ScraperSettings,
  filename = `zeusscrape-leads-${new Date().toISOString().slice(0, 10)}.xlsx`
): number {
  const filtered = filterLeadsForExport(leads, settings);
  if (filtered.length === 0) return 0;
  const cols = getSelectedColumns(settings.customExportFields);

  const sheetData = filtered.map((lead) => {
    const row: Record<string, string | number> = {};
    for (const col of cols) {
      const val = lead[col.key];
      row[col.label] = val == null ? '' : typeof val === 'number' ? val : String(val);
    }
    return row;
  });

  const worksheet = XLSX.utils.json_to_sheet(sheetData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Google Maps Leads');
  XLSX.writeFile(workbook, filename);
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
