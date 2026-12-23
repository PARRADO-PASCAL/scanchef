import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatSize, parseReceipt } from './parseReceipt.ts';

/**
 * Short excerpts of real receipts found online, so each chain's layout stays covered.
 * Most were transcribed on http://ticketsdecaisse.blogspot.com in 2009 and 2010: current
 * receipts may differ. The site does not keep line breaks; one product per line is assumed.
 */
type Case = {
  chain: string;
  source: string;
  rows: string[];
  /** Name, quantity, size, price. */
  items: [string, number, string | null, number][];
  total?: number;
  discounts?: number;
};

const blog = 'https://ticketsdecaisse.blogspot.com/';

const cases: Case[] = [
  {
    chain: 'Carrefour Market',
    source: blog + '2010/04/lundi12avril201013h10.html',
    rows: [
      '6 cristaline bid . 5l 0,68',
      '6 1l lait 1/2ecr bio 1,02',
      '6 100g rosette crf 1,62',
      '6 maronsuis 4x11 . 5cl 1,70',
      'eur* tot 10,82',
      'eur espèces 11,00',
      'tva 6 : 5,50% eur 10,26 0,56',
    ],
    items: [
      ['Cristaline bid', 1, '5 L', 0.68],
      ['Lait 1/2ecr bio', 1, '1 L', 1.02],
      ['Rosette crf', 1, '100 g', 1.62],
      ['Maronsuis', 1, '460 ml', 1.7],
    ],
    total: 10.82,
  },
  {
    chain: 'Carrefour City',
    source: blog + '2009/11/jeudi15octobre20099h36.html',
    rows: [
      'nb description pu€ mnt€',
      '1 250g composee c 1.82 1.82',
      '1 baq 250g allege 1.61 1.61',
      '=total( 2) 3.43€',
      'especes 3.43€',
    ],
    items: [
      ['Composee c', 1, '250 g', 1.82],
      ['Baq allege', 1, '250 g', 1.61],
    ],
    total: 3.43,
  },
  {
    chain: 'Picard',
    source: blog + '2010/04/samedi10avril201017h16.html',
    rows: [
      'cake chocolat 4.00e',
      'lég potage 1 kg 1.80e',
      '*pizza poulet 3.60e',
      '=total ( 3) 9.40e',
      'rendu monnaie es -11.00 e',
    ],
    items: [
      ['Cake chocolat', 1, null, 4],
      ['Légumes potage', 1, '1 kg', 1.8],
      ['Pizza poulet', 1, null, 3.6],
    ],
    total: 9.4,
  },
  {
    chain: 'ED',
    source: blog + '2010/03/samedi27mars201019h25.html',
    rows: [
      'nectar poire 1 l 1.09e',
      'beurre bio dx 250g 1.99e',
      'l . ferm . pruneaux 50 1.29e',
      'sac caisse 0.03e',
      'total ( 7) 10.11e',
      'especes 10.11e',
    ],
    items: [
      ['Nectar poire', 1, '1 L', 1.09],
      ['Beurre bio dx', 1, '250 g', 1.99],
      ['L ferm pruneaux 50', 1, null, 1.29],
      ['Sac caisse', 1, null, 0.03],
    ],
    total: 10.11,
  },
  {
    chain: 'Lidl',
    source: blog + '2010/03/jeudi18mars201015h29.html',
    rows: [
      'b cidre brut 75 cl 1.05 eur a',
      'biere pils boite50cl 0.39 eur a',
      'gouda jeune 300g tra 1.55 eur',
      'chevre frais x10 1.35 eur a',
      '= total (9) 10.89 eur',
      'espece eur (eur) 11.00',
      'a 5.50 7.55 0.41 7.96',
    ],
    items: [
      ['Cidre brut', 1, '750 ml', 1.05],
      ['Biere pils boite', 1, '500 ml', 0.39],
      ['Gouda jeune tra', 1, '300 g', 1.55],
      ['Chevre frais', 1, '10 pièces', 1.35],
    ],
    total: 10.89,
  },
  {
    chain: 'Lidl (unit price, quantity, total)',
    source: 'photo of a 2026 receipt',
    rows: [
      'Pain aux noix   1,99   1   1,99 A T',
      'Réduction Lidl Plus   -1,99',
      'Oeufs sol x12   2,78   1   2,78 A T',
      'Noix de Macadamia   3,23   4   12,92 A T',
      'Courgette vrac   1,55 A T',
      '0,778 kg x 1,99   EUR/kg',
      'Pomme de terre 1,5kg   3,99   1   3,99 A T',
      'A payer   21,24',
    ],
    items: [
      ['Pain aux noix', 1, null, 1.99],
      ['Œufs sol', 1, '12 pièces', 2.78],
      ['Noix de macadamia', 4, null, 12.92],
      ['Courgette vrac', 1, '778 g', 1.55],
      ['Pomme de terre', 1, '1,5 kg', 3.99],
    ],
    total: 21.24,
    discounts: 1.99,
  },
  {
    chain: 'Auchan',
    source: blog + '2010/03/mercredi3fevrier201017h52.html',
    rows: [
      'auchan pur orange brique 1 1.26',
      'knorr instant secret 9 leg 1.04',
      '10 total 13.78 eur',
      'paiement especes 15.00 eur',
      'rendu 1.22 eur',
    ],
    items: [
      ['Auchan pur orange brique 1', 1, null, 1.26],
      ['Knorr instant secret 9 légumes', 1, null, 1.04],
    ],
    total: 13.78,
  },
  {
    chain: 'Monoprix',
    source: blog + '2010/03/mercredi10fevrier20108h48.html',
    rows: [
      '370g fraise mpx 1,20',
      '730g compote alleg 1,25',
      'eur* tot 5,79',
      "nombre d'articles : 4",
      'eur espèces 10,00',
    ],
    items: [
      ['Fraise mpx', 1, '370 g', 1.2],
      ['Compote allégé', 1, '730 g', 1.25],
    ],
    total: 5.79,
  },
  {
    chain: 'Intermarché',
    source: blog + '2009/08/mardi4aout200914h45.html',
    rows: [
      'c . l sandwich jbon beurre 1.10',
      'lutti koala 200g 1.75',
      'twix x6 1.67',
      'total 7 art. eur 11.59',
      'especes eur 11.60 rendu eur -0.01',
    ],
    items: [
      ['C l sandwich jambon beurre', 1, null, 1.1],
      ['Lutti koala', 1, '200 g', 1.75],
      ['Twix', 1, '6 pièces', 1.67],
    ],
    total: 11.59,
  },
  {
    chain: 'Match (remise)',
    source: blog + '2009/11/mercredi28octobre200911h35.html',
    // The first line is made up: a receipt never starts with its subtotal.
    rows: [
      'lait 1l 1,00',
      'sous-total hors avantages 12,83',
      'cremerie fromage al danette cr . lieg . ch 2,49-',
      'total à payer en euro 10,34',
    ],
    items: [['Lait', 1, '1 L', 1]],
    total: 10.34,
    discounts: 2.49,
  },
  {
    chain: 'Super U',
    source: 'https://pypi.org/project/superslurp/ (MIT)',
    rows: [
      'REBL.SAV.AOP.FRM.LC BIO BQT.X12 450G 32%MG  8,61 €  11',
      'QUENELLE NATURE U X6 240G',
      '3 x 0,85 € 2,55 € 11',
    ],
    items: [
      ['Reblochon sav aop frm lc bio bqt 32%mg', 1, '450 g', 8.61],
      ['Quenelle nature u', 3, '240 g', 2.55],
    ],
  },
];

for (const { chain, source, rows, items, total, discounts } of cases) {
  test(`${chain} (${source})`, () => {
    const parsed = parseReceipt(rows);
    assert.deepEqual(
      parsed.items.map((i) => [i.name, i.quantity, i.size && formatSize(i.size), i.price]),
      items
    );
    assert.equal(parsed.total, total ?? null);
    assert.equal(parsed.discounts, discounts ?? 0);
  });
}
