import test from 'node:test';
import assert from 'node:assert/strict';
import { facturesParMois } from './depenses.ts';

test('Factures par mois, sans les paniers ni les totaux inconnus', () => {
  const facture = (jour, total) => ({jour, total, source:'facture'});
  assert.deepEqual(facturesParMois([
    facture('2025-12-01', 0.1), facture('2026-01-03', 12),
    facture('2025-12-21', 0.2), facture('2026-02-01', null),
    {...facture('2026-01-03', 12), source:'panier'}
  ]), [{mois:'2026-01', euros:12}, {mois:'2025-12', euros:0.3}]);
});
