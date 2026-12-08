import { describe, it, expect } from 'vitest';
import { importedLoadFields, importedLoadBroker } from '../importCsv';

describe('T6t imported load keeps FSC on and links its broker', () => {
  it('a row with an FSC amount is saved with FSC turned on', () => {
    expect(importedLoadFields({ rate: '1668', fscAmount: '143.00' })).toEqual({ rate: 1668, fscAmount: 143, hasFSC: true, grandTotal: 1811 });
    expect(importedLoadFields({ rate: '1000' })).toEqual({ rate: 1000, grandTotal: 1000 });
  });
  it('a customer name that matches a saved broker links that broker', () => {
    const brokers = [{ id: 'b1', name: 'Broker B1' }];
    expect(importedLoadBroker('broker b1 ', brokers)).toEqual({ brokerId: 'b1', brokerName: 'Broker B1' });
    expect(importedLoadBroker('Someone Else', brokers)).toEqual({});
  });
});
