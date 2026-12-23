import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findSizes, formatSize, parseReceipt, sizesOnPackage } from './parseReceipt.ts';

// Transcribed from the first real receipt photo.
const receipt = [
  '99003126924165009M701100',
  'TTC   TVA',
  '>> Epicerie sucree',
  'E  CAFE DECAFEINE MOULU 250 G   1.90   6',
  '- R AMANDE EN POUDRE   125G',
  '2 X 1.49€   2.98   6',
  'SUCHARD ROCHER NOIR 7X35G   3.35   8',
  '>> Alcools',
  'MUSCAT FRONTIGNAN 3X75CL P.CHO   14.79   8',
  '>> Hygiene Papier',
  'R  (M2)  MIMOSA PH X 24 RL RO   4.21   8',
  '>> Parfumerie Cosmetique',
  "'I  USHUAIA DEO BILLE VANILLE,",
  '2 X 2.46€   4.92   8',
  '-CR ADHESIVE ADHERENCE MAXPOLI',
  '2 X 4.80€   9.60   8',
  '>> Menagers',
  'R  TAMPONS EPONGES X3,3P',
  '2 X 0.93€   1.86   8',
  'R - MAMISON EPONGES SALLE D/B   0.99   8',
  '>> Emballages / Filtres',
  'R - FILTRES A THE X30 BRITLEY   1.64   8',
  '>> Volaille LS',
  'ECO+ FILETS DE POULET JAUNE 1K   9.49   6',
  '>> Charcuterie LS',
  '6T JB LESUPERIEUR -25%SEL 210G   4.60   6',
  '>> Cremerie LS',
];

test('keeps only products from the real receipt', () => {
  const { items, ignored } = parseReceipt(receipt);
  assert.deepEqual(
    items.map((i) => [i.name, i.quantity, i.size && formatSize(i.size), i.price, i.cooking]),
    [
      ['Cafe decafeine moulu', 1, '250 g', 1.9, true],
      ['Amande en poudre', 2, '125 g', 2.98, true],
      ['Suchard rocher noir', 1, '245 g', 3.35, false],
      ['Muscat frontignan p cho', 1, '2,25 L', 14.79, false],
      ['Mimosa ph ro', 1, '24 pièces', 4.21, false],
      ['Ushuaia deo bille vanille', 2, null, 4.92, false],
      ['Adhesive adherence maxpoli', 2, null, 9.6, false],
      ['Tampons eponges', 2, '3 pièces', 1.86, false],
      ['Mamison eponges salle d/b', 1, null, 0.99, false],
      ['Filtres a the britley', 1, '30 pièces', 1.64, false],
      ['Eco+ filets de poulet jaune', 1, '1 kg', 9.49, true],
      ['Jambon le supérieur -25%sel', 1, '210 g', 4.6, true],
    ]
  );
  assert.deepEqual(ignored, ['99003126924165009M701100', 'TTC   TVA']);
});

test('stops at the total and keeps payment and VAT lines out', () => {
  const parsed = parseReceipt([
    'SUPER MARCHE DU CENTRE',
    'TEL 01 02 03 04 05',
    'LAIT DEMI ECR 1L   1,15 A',
    'REMISE FIDELITE   -0,20',
    'SOUS-TOTAL   0,95',
    'TOTAL   0,95 €',
    'CARTE BANCAIRE   0,95',
    'TVA 5,5%   0,06',
  ]);
  assert.deepEqual(parsed.items.map((i) => i.name), ['Lait demi écrémé']);
  assert.equal(parsed.total, 0.95);
  assert.equal(parsed.discounts, 0.2);
});

test('reads weighed produce', () => {
  const { items } = parseReceipt([
    'TOM GRAP',
    '0,652 kg x 2,99 €/kg   1,95   6',
    'BANANES   1,20',
    '0,600 kg x 2,00 €/kg   1,20',
  ]);
  assert.deepEqual(
    items.map((i) => [i.name, i.size, i.weighed, i.price]),
    [
      ['Tomate grappe', { amount: 652, unit: 'g' }, true, 1.95],
      ['Bananes', { amount: 600, unit: 'g' }, true, 1.2],
    ]
  );
});

test('finds sizes', () => {
  assert.deepEqual(findSizes('HUILE 1,5L'), [{ amount: 1500, unit: 'ml' }]);
  assert.deepEqual(findSizes('RIZ 1K'), [{ amount: 1000, unit: 'g' }]);
  assert.deepEqual(findSizes('MIMOSA PH X 24 RL'), []);
  assert.deepEqual(findSizes('CHOCO 70% NOIR'), []);
});

test('reads a net weight followed by the estimated mark', () => {
  for (const row of ['675g℮', '675ge', '675 g e']) {
    assert.deepEqual(sizesOnPackage(['POIDS NET:', row]), [{ amount: 675, unit: 'g' }]);
  }
  assert.deepEqual(sizesOnPackage(['1,5Le']), [{ amount: 1500, unit: 'ml' }]);
});

test('finds the net weight on a package, not the nutrition table', () => {
  const rows = ['Valeurs pour 100 g', 'Glucides 12 g', 'Poids net : 500 g'];
  assert.deepEqual(sizesOnPackage(rows), [{ amount: 500, unit: 'g' }]);
});
