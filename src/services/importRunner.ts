export type ImportRowResult = 'success' | 'warning' | string;
export async function runImportRows<T>(input: {
  rows: T[];
  startRow: number;
  importRow: (row: T) => Promise<ImportRowResult>;
  onProgress?: (done: number, success: number, warnings: number, errors: number, errorList: string[]) => void;
  batchSize?: number;
  timeoutMs?: number;
}): Promise<{ success:number; warnings:number; errors:number; errorList:string[] }> {
  let success=0, warnings=0, errors=0; const errorList:string[]=[];
  const batchSize = input.batchSize || 50;
  const timeoutMs = input.timeoutMs ?? 20000;
  for (let i=0;i<input.rows.length;i++) {
    let result: ImportRowResult;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      result = await Promise.race([
        input.importRow(input.rows[i]),
        new Promise<ImportRowResult>((_, reject) => {
          timer = setTimeout(() => reject(new Error('Save timed out')), timeoutMs);
        }),
      ]);
    } catch (e) { result = e instanceof Error ? e.message : 'Unknown error'; }
    finally { if (timer) clearTimeout(timer); }
    if (result === 'success') success++;
    else if (result === 'warning') warnings++;
    else if (result.startsWith('warning:')) { warnings++; errorList.push(`Row ${input.startRow + i}: ${result.slice(8)}`); }
    else { errors++; errorList.push(`Row ${input.startRow + i}: ${result}`); }
    input.onProgress?.(i+1, success, warnings, errors, errorList);
    if ((i+1) % batchSize === 0) await new Promise(r => setTimeout(r, 0));
  }
  return { success, warnings, errors, errorList };
}

export function buildImportHistory(input: {
  type: string; source: string; total: number; success: number; warnings: number; errors: number;
}): { id:string; dateTime:string; type:string; source:string; total:number; success:number; warnings:number; errors:number; status:'success'|'partial'|'failed' } {
  const status = input.errors === 0 ? 'success' : input.success > 0 ? 'partial' : 'failed';
  return { id: Date.now().toString(), dateTime: new Date().toISOString(), ...input, status };
}

export async function runImportWithHistory<T>(input: {
  rows: T[];
  startRow: number;
  saveRow: (row: T) => Promise<ImportRowResult>;
  onHistory: (entry: ReturnType<typeof buildImportHistory>) => void;
  onProgress?: (done: number, success: number, warnings: number, errors: number) => void;
  type: string;
  source: string;
}): Promise<{ success:number; warnings:number; errors:number }> {
  let success=0, warnings=0, errors=0;
  let failure: string | undefined;
  try {
    for (let i=0;i<input.rows.length;i++) {
      const result = await input.saveRow(input.rows[i]);
      if (result === 'success') success++;
      else if (result === 'warning') warnings++;
      else { errors++; failure = result; }
      input.onProgress?.(i+1, success, warnings, errors);
    }
  } catch (error) {
    errors++;
    failure = error instanceof Error ? error.message : 'Import failed';
    throw error;
  } finally {
    input.onHistory(buildImportHistory({ type: input.type, source: input.source, total: input.rows.length, success, warnings, errors }));
  }
  return { success, warnings, errors };
}

export async function runImportFilesWithHistory<F>(input: {
  files: F[];
  importFile: (file: F) => Promise<{ success:number; warnings:number; errors:number; errorList:string[]; total:number }>;
  onHistory: (entry: ReturnType<typeof buildImportHistory>) => void;
  getName?: (file: F) => string;
  type: string;
  source: string;
}): Promise<{ total:number; success:number; warnings:number; errors:number; errorList:string[] }> {
  let total=0, success=0, warnings=0, errors=0; const errorList:string[]=[];
  try {
    for (const file of input.files) {
      try {
        const r = await input.importFile(file);
        total += r.total; success += r.success; warnings += r.warnings; errors += r.errors;
        errorList.push(...r.errorList);
      } catch (error) {
        errors++;
        const name = input.getName ? input.getName(file) : String((file as { name?: string })?.name || 'file');
        errorList.push(`File ${name}: ${error instanceof Error ? error.message : 'Import failed'}`);
      }
    }
  } finally {
    input.onHistory(buildImportHistory({ type: input.type, source: input.source, total, success, warnings, errors }));
  }
  return { total, success, warnings, errors, errorList };
}


export function importHistoryStatus(entry: { status?: string; errors?: number }): 'Success'|'Partial'|'Failed' {
  if (entry.status === 'success') return 'Success';
  if (entry.status === 'partial') return 'Partial';
  if (entry.status === 'failed') return 'Failed';
  return (entry.errors || 0) > 0 ? 'Failed' : 'Success';
}
