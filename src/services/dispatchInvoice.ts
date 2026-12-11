import { Invoice, Load } from '../types';
import { getLoadRevenue } from './businessLogic';
import { canInvoiceLoad } from './documentService';
import { formatLocalDate } from '../utils/dateOnly';
export async function createDispatchBoardInvoice(input: {
  load: Load;
  addInvoice: (invoice: Omit<Invoice, 'id'>) => Promise<unknown>;
  generateInvoiceNumber: () => Promise<string> | string;
  today?: Date;
}): Promise<{ created: boolean; message: string; invoiceNumber?: string }> {
  const { load } = input;
  const check = canInvoiceLoad(load);
  if (!check.canInvoice) {
    const missing = check.missingDocuments || [];
    if (missing.length > 0) {
      return { created: false, message: `Missing paperwork: ${missing.join(', ')}. Create the invoice from the Invoices page to put it on paperwork hold or continue as admin.` };
    }
    return { created: false, message: check.reason || 'This load cannot be invoiced.' };
  }
  const invoiceNumber = await input.generateInvoiceNumber();
  const today = input.today || new Date();
  const due = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 30);
  await input.addInvoice({
    invoiceNumber,
    loadIds: [load.id],
    customerId: load.brokerId || '',
    customerName: load.brokerName || load.customerName || 'Unknown',
    amount: getLoadRevenue(load),
    status: 'pending',
    date: formatLocalDate(today),
    dueDate: formatLocalDate(due),
  } as Omit<Invoice, 'id'>);
  return { created: true, message: `Invoice ${invoiceNumber} created successfully`, invoiceNumber };
}
