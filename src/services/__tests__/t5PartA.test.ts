import { describe, it, expect } from 'vitest';
import { computeStoredDriverPayFields, resolveDriverPayment } from '../businessLogic';
import { buildNormalizedPaymentSave } from '../driverPaymentNormalize';
import { buildSettlementTotals, loadsSpanMultipleWeeks } from '../settlementRulesT2';
import { LoadStatus } from '../../types';
import type { Driver, Load } from '../../types';

const pct = { id:'d1', type:'Company', payment:{ type:'percentage', percentage:50 } } as unknown as Driver;
const load = (patch: Partial<Load> = {}) => ({ id:'l1', loadNumber:'L1', status:LoadStatus.Delivered, rate:1000, miles:100, deliveryDate:'2026-01-06', pickupDate:'2026-01-06', detentionAmount:300, lumperFee:200, lumperAmount:200, ...patch } as unknown as Load);

describe('T5 Part A driver pay', () => {
  it('percentage gets linehaul% plus 100% detention and never lumper', () => {
    const f = computeStoredDriverPayFields(load(), pct);
    expect(f.driverBasePay).toBe(500);
    expect(f.driverDetentionPay).toBe(300);
    expect(f.driverTotalGross).toBe(800);
  });
  it('typed 1 means 1%, not 100%; over 100 refused', () => {
    const one = buildNormalizedPaymentSave('percentage', { percentage: 1 }, 1);
    expect(one.payment?.percentage).toBe(0.01);
    expect(resolveDriverPayment({ ...pct, payment: one.payment } as Driver).percentageFraction).toBe(0.01);
    expect(() => buildNormalizedPaymentSave('percentage', { percentage: 1 }, 101)).toThrow(/100/);
    expect(() => buildNormalizedPaymentSave('percentage', { percentage: 1 }, 0)).toThrow();
  });
  it('keeps legacy fraction 0.88 as 88%', () => {
    const d = { id:'d2', type:'OwnerOperator', payPercentage:0.88, payment:{ type:'percentage' } } as unknown as Driver;
    expect(resolveDriverPayment(d).percentageDisplay).toBe(88);
  });
  it('stored total plus TONU is paid', () => {
    const r = buildSettlementTotals({ type:'driver', driver:pct, loads:[load({ driverTotalGross:200, tonuFee:150 })], manualEntries:{insurance:0,fuel:0,dispatch:0,cashAdvance:0,other:0,tonu:0,layover:0,detention:0} });
    expect(r.grossPay).toBe(350);
  });
  it('refuses loads from two weeks', () => {
    expect(loadsSpanMultipleWeeks([load({ deliveryDate:'2026-01-06' }), load({ id:'l2', deliveryDate:'2026-01-13' })])).toBe(true);
  });
});

describe('T5 Part A follow-up', () => {
  it('does not pay a TONU-status rate twice', () => {
    const r = buildSettlementTotals({
      type: 'driver', driver: pct,
      loads: [load({ status: LoadStatus.TONU, rate: 150, tonuFee: 150, driverTotalGross: 150 })],
      manualEntries: { insurance:0, fuel:0, dispatch:0, cashAdvance:0, other:0, tonu:0, layover:0, detention:0 },
    });
    expect(r.grossPay).toBe(150);
  });
});
