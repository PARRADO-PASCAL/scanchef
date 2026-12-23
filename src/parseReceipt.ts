import { cookingIngredientOf } from './ingredients.ts';

export type Unit = 'g' | 'ml' | 'piece';
/** Content of one package. */
export type Size = { amount: number; unit: Unit };

export type ReceiptItem = {
  /** Label as printed; identifies the product from one receipt to the next. */
  label: string;
  name: string;
  quantity: number;
  /** null when the receipt does not say. */
  size: Size | null;
  /** Weighed at the till: the size belongs to this purchase, not to the product. */
  weighed: boolean;
  /** Can go into a recipe. The rest is set aside. */
  cooking: boolean;
  /** Total paid for the line. */
  price: number;
};

export type ParsedReceipt = {
  items: ReceiptItem[];
  /** Lines that were not recognised as products, so the user can recover one. */
  ignored: string[];
  discounts: number;
  total: number | null;
};

const MONEY = String.raw`-?\s?\d{1,4}\s?[.,]\s?\d{2}(?!\d)-?`;
const EURO = String.raw`(?:€|EUR|E(?![A-Z]))?`;
// Up to two short VAT codes after a price, such as "B" or "A T".
const CODES = String.raw`(?:\s+[A-Z0-9*]{1,2}){0,2}`;
// A label, a price, then sometimes the VAT codes.
const PRICED = new RegExp(String.raw`^(.*?)\s*(?<![\d.,])(${MONEY})\s*${EURO}${CODES}$`, 'i');
// Quantity, label, unit price, total: the Carrefour City layout.
const COLUMNS = new RegExp(String.raw`^(\d{1,3})\s+(.+?)\s+(${MONEY})\s*${EURO}\s+(${MONEY})\s*${EURO}$`, 'i');
// Label, unit price, quantity, total: the Lidl layout.
const UNIT_FIRST = new RegExp(String.raw`^(.+?)\s+(${MONEY})\s*${EURO}\s+(\d{1,3})\s+(${MONEY})\s*${EURO}${CODES}$`, 'i');
const MULTIPLE = new RegExp(String.raw`^(\d{1,3})\s*[x×*]\s*(${MONEY})\s*${EURO}(?:\s+(.*))?$`, 'i');
const WEIGHED = new RegExp(String.raw`^(\d{1,3}\s?[.,]\s?\d{1,3})\s*kg\s*[x×*a]\s*(${MONEY})\s*${EURO}\s*(?:/\s*kg)?(?:\s+(.*))?$`, 'i');
const SECTION = /^(?:[>»›]\s*)+(.+)$/;
const TOTAL = /^(?:[=*\s]|\d{1,3}\s|EUR\b)*(?:TOTAL|TOT|MONTANT|NET A PAYER|A PAYER|RESTE A PAYER)\b/;
const NOT_A_PRODUCT =
  /\b(SOUS[- ]?TOTAL|TVA|TTC|H\.?T\.?|CB|CARTE (?:BANCAIRE|BLEUE|FID\w*)|ESPECES|RENDU|CHEQUE|TICKETS? RESTO|SIRET|SIREN|TEL|FIDELITE|CAGNOTTE|POINTS|NB ARTICLES|ARTICLES?)\b/;
const DISCOUNT = /^(REMISE|REDUCTION|AVANTAGE|BON D'?ACHAT|RABAIS)\b/;
const NON_FOOD_SECTION =
  /HYGIENE|PAPIER|PARFUM|COSMET|BEAUTE|MENAGER|ENTRETIEN|DROGUERIE|EMBALLAGE|FILTRE|BAZAR|TEXTILE|ANIMA|BEBE|PUERICULTURE|JARDIN|BRICOLAGE|PAPETERIE|LIBRAIRIE|PRESSE|MULTIMEDIA|LINGE|VAISSELLE|MAISON/;
const NON_FOOD_LABEL =
  /\b(EPONGES?|SHAMP\w*|DEO|DENTIFRICE|LESSIVE|SAVON|GEL DOUCHE|PH|ESSUIE|MOUCHOIRS?|SACS?|PILES?|COUCHES?|LITIERE|JAVEL|LIQ(UIDE)? VAISS\w*)\b/;

/** Common French receipt abbreviations, matched on whole words. */
const WORDS: Record<string, string> = {
  TOM: 'tomate', TOMAT: 'tomate', GRAP: 'grappe', PDT: 'pomme de terre', POM: 'pomme',
  CAROT: 'carotte', OIGN: 'oignon', CHAMP: 'champignon', COURG: 'courgette', CONC: 'concombre',
  SAL: 'salade', BAN: 'banane', CITR: 'citron', YT: 'yaourt', YRT: 'yaourt', YAO: 'yaourt',
  FROM: 'fromage', FRGE: 'fromage', EMM: 'emmental', CAMEMB: 'camembert', MOZZA: 'mozzarella',
  CR: 'crème', CRM: 'crème', EPAIS: 'épaisse', BEUR: 'beurre', BRE: 'beurre', LT: 'lait',
  ECR: 'écrémé', JB: 'jambon', JAMB: 'jambon', SAUC: 'saucisse', LARD: 'lardons', PLT: 'poulet',
  POUL: 'poulet', FIL: 'filet', ESC: 'escalope', BF: 'boeuf', HACH: 'haché', STK: 'steak',
  SAUM: 'saumon', FAR: 'farine', SUC: 'sucre', CHOC: 'chocolat', CONF: 'confiture',
  SPAG: 'spaghetti', TAGL: 'tagliatelles', HUIL: 'huile', OLIV: 'olive', LESUPERIEUR: 'le supérieur',
  REBL: 'reblochon', JBON: 'jambon', CRUDI: 'crudités', SAND: 'sandwich', LEG: 'légumes',
  FRAM: 'framboise', ALLEG: 'allégé', NAT: 'nature', BLC: 'blanc', PATIS: 'pâtissier',
  CHOCO: 'chocolat', OEUFS: 'œufs',
};

const plain = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase().trim();
const number = (text: string) => {
  const value = Number(text.replace(/[\s-]/g, '').replace(',', '.'));
  // Some shops print the minus sign after the amount.
  return text.includes('-') ? -value : value;
};
const cents = (value: number) => Math.round(value * 100) / 100;

export function parseReceipt(rows: string[]): ParsedReceipt {
  const items: ReceiptItem[] = [];
  const ignored: string[] = [];
  let discounts = 0;
  let total: number | null = null;
  let section = '';
  /** A label whose price is printed on the following line. */
  let pending: string | null = null;

  const dropPending = () => {
    if (pending) ignored.push(pending);
    pending = null;
  };

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i].trim();
    const text = plain(row);
    if (!text) continue;

    const heading = SECTION.exec(text);
    if (heading) {
      dropPending();
      section = heading[1];
      continue;
    }

    if (TOTAL.test(text) && items.length > 0) {
      dropPending();
      const amount = PRICED.exec(row);
      total = amount ? number(amount[2]) : null;
      // Payment, VAT table and shop details: nothing left to buy.
      ignored.push(...rows.slice(i));
      break;
    }

    const multiple = MULTIPLE.exec(row);
    const weighed = multiple ? null : WEIGHED.exec(row);
    const detail = multiple ?? weighed;
    if (detail) {
      const factor = number(detail[1]);
      const printed = PRICED.exec(detail[3] ?? '');
      const price = printed ? number(printed[2]) : cents(factor * number(detail[2]));
      const last = items[items.length - 1];
      let item: ReceiptItem | undefined;
      if (pending) {
        item = createItem(pending, price, section);
        items.push(item);
        pending = null;
      } else if (last && last.quantity === 1 && Math.abs(last.price - price) < 0.015) {
        // Some shops print the total first and the detail underneath.
        item = last;
      }
      if (!item) ignored.push(row);
      else if (multiple) item.quantity = factor;
      else {
        item.size = { amount: Math.round(factor * 1000), unit: 'g' };
        item.weighed = true;
      }
      continue;
    }

    const priced = PRICED.exec(row);
    const amount = priced ? number(priced[2]) : 0;
    if (amount < 0 || (priced && DISCOUNT.test(text))) {
      discounts += Math.abs(amount);
      dropPending();
      ignored.push(row);
      continue;
    }

    if (NOT_A_PRODUCT.test(text)) {
      dropPending();
      ignored.push(row);
      continue;
    }

    const columns = COLUMNS.exec(row);
    if (columns && Math.abs(number(columns[1]) * number(columns[3]) - number(columns[4])) < 0.015) {
      dropPending();
      items.push({ ...createItem(columns[2], number(columns[4]), section), quantity: number(columns[1]) });
      continue;
    }

    const unitFirst = UNIT_FIRST.exec(row);
    if (unitFirst && Math.abs(number(unitFirst[2]) * number(unitFirst[3]) - number(unitFirst[4])) < 0.015) {
      dropPending();
      items.push({ ...createItem(unitFirst[1], number(unitFirst[4]), section), quantity: number(unitFirst[3]) });
      continue;
    }

    if (priced) {
      if (/[A-Z]{2}/.test(plain(priced[1]))) {
        dropPending();
        items.push(createItem(priced[1], amount, section));
      } else if (pending) {
        items.push(createItem(pending, amount, section));
        pending = null;
      } else {
        ignored.push(row);
      }
      continue;
    }

    dropPending();
    if (/[A-Z]{2}/.test(text)) pending = row;
    else ignored.push(row);
  }
  dropPending();

  return { items, ignored, discounts: cents(discounts), total };
}

export function createItem(rawLabel: string, price: number, section = ''): ReceiptItem {
  const label = plain(rawLabel).replace(/\s+\.\s+/g, '.').replace(/\s+/g, ' ');
  const name = readableName(label);
  return {
    label,
    name,
    quantity: 1,
    size: findSizes(label)[0] ?? packCount(label),
    weighed: false,
    cooking:
      !NON_FOOD_SECTION.test(section) && !NON_FOOD_LABEL.test(label) && cookingIngredientOf(name) !== null,
    price,
  };
}

const UNIT = String.raw`(KGS?|K|GRS?|G|CL|ML|L)(?![A-Z0-9])`;
const SIZE = new RegExp(
  String.raw`(?<!\d|\d[.,])(?:(?<![A-Z])X\s?)?(?:(\d{1,3})\s?[X×]\s?)?(\d{1,4}(?:[.,]\d{1,3})?)\s?${UNIT}`,
  'g'
);
const PACK = /(?<![A-Z0-9])X\s?(\d{1,3})(?!\d)/;

/** Every weight or volume mentioned in a text. */
export function findSizes(text: string): Size[] {
  return [...plain(text).matchAll(SIZE)].flatMap(([, count, amount, unit]) => {
    const factor = unit.startsWith('K') || unit === 'L' ? 1000 : unit === 'CL' ? 10 : 1;
    const value = Math.round(Number(count ?? 1) * number(amount) * factor);
    return value > 0 ? [{ amount: value, unit: unit.endsWith('L') ? 'ml' : 'g' } as Size] : [];
  });
}

/** Weights printed on a package, leaving out nutrition values such as "pour 100 g". */
export function sizesOnPackage(rows: string[]): Size[] {
  const found = new Map<string, Size>();
  for (const row of rows) {
    const text = plain(row)
      .replace(/(POUR|PAR|\/)\s*100\s?(G|ML)\b/g, ' ')
      // The "estimated quantity" mark (℮) printed after the weight is often read as a glued "e".
      .replace(/(\d\s?(?:KG|G|CL|ML|L))\s?[E℮](?![A-Z0-9])/g, '$1');
    for (const size of findSizes(text)) {
      // Below 20 g it is almost always a nutrient, not the net weight.
      if (size.amount >= 20) found.set(`${size.amount}${size.unit}`, size);
    }
  }
  return [...found.values()].slice(0, 6);
}

function packCount(label: string): Size | null {
  const pack = PACK.exec(label);
  return pack ? { amount: Number(pack[1]), unit: 'piece' } : null;
}

function readableName(label: string): string {
  let text = label;
  // Shop codes in front of the name: "R  (M2)", "- R", "-CR", "6T", "'I".
  const code = /^(?:[^A-Z0-9(]+(?:[A-Z]{1,2}(?=\s))?|\([^)]*\)|[A-Z](?=\s)|\d(?=\s(?!OEUF))|(?:\d[A-Z]|[A-Z]\d)(?=\s))\s*/;
  while (code.test(text) && text.replace(code, '')) text = text.replace(code, '');
  text = text
    .replace(SIZE, ' ')
    .replace(new RegExp(`${PACK.source}(?:[.,]\\d\\w*)?(?:\\s?(?:RL|RLX|P)\\b)?`), ' ')
    .replace(/[\s,;:.'-]+$/g, '')
    .replace(/\.(?=\s)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) text = label;
  const words = text
    .split(/\s|\.(?=[A-Z])/)
    .map((word) => WORDS[word] ?? word.toLowerCase())
    .join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function formatSize({ amount, unit }: Size): string {
  const decimal = (value: number) => String(Math.round(value * 1000) / 1000).replace('.', ',');
  if (unit === 'piece') return `${amount} pièce${amount > 1 ? 's' : ''}`;
  if (unit === 'g') return amount >= 1000 ? `${decimal(amount / 1000)} kg` : `${amount} g`;
  return amount >= 1000 ? `${decimal(amount / 1000)} L` : `${amount} ml`;
}
