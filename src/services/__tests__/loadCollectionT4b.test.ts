import { describe, it, expect } from 'vitest';
import { sortByCreatedAtDesc } from '../firestoreService';

describe('T4b loadCollection ordering', () => {
  it('keeps records without createdAt instead of hiding them', () => {
    const rows = sortByCreatedAtDesc([
      { id: 'legacy-no-date' },
      { id: 'new', createdAt: '2026-02-01' },
      { id: 'old', createdAt: '2026-01-01' },
    ]);
    expect(rows.map(r => r.id)).toContain('legacy-no-date');
    expect(rows[0].id).toBe('new');
  });
});
