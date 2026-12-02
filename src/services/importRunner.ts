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
