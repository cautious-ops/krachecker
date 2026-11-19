import { BulkItemResult, ActivityCheckLog } from '../types';

export function exportBulkToCsv(results: BulkItemResult[], filename?: string): void {
  const headers = ['ID / Number', 'Taxpayer Type', 'Status', 'KRA PIN', 'Taxpayer Name', 'Station / Office', 'Error Message', 'Timestamp'];
  
  const rows = results.map(r => [
    r.id,
    r.taxpayerType,
    r.success ? 'SUCCESS' : 'FAILED',
    r.pin || '',
    r.name || '',
    r.station || '',
    r.error || '',
    r.timestamp
  ]);

  const csvContent = [
    headers.map(h => `"${h.replace(/"/g, '""')}"`).join(','),
    ...rows.map(row => row.map(cell => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
  ].join('\r\n');

  // Add UTF-8 BOM (\uFEFF) so Microsoft Excel opens special characters and formatting cleanly
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStr = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  link.href = url;
  link.setAttribute('download', filename || `KRA_Bulk_PIN_Export_${dateStr}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportActivityLogsToCsv(logs: ActivityCheckLog[]): void {
  const headers = ['Log ID', 'Mode', 'Input Value', 'Status', 'Result Summary', 'Details', 'Timestamp'];
  const rows = logs.map(l => [
    l.id,
    l.mode.toUpperCase(),
    l.input,
    l.success ? 'SUCCESS' : 'FAILED',
    l.resultTitle || '',
    l.resultDetail || '',
    l.timestamp
  ]);

  const csvContent = [
    headers.map(h => `"${h.replace(/"/g, '""')}"`).join(','),
    ...rows.map(row => row.map(cell => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
  ].join('\r\n');

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `KRA_Activity_Logs_${Date.now()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
