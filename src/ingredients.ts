/**
 * Cooking ingredients, shared by receipts and recipes so the two can be compared.
 * Each entry: the ingredient, then the other spellings that mean the same thing.
 * Written without accents; plurals are matched automatically.
 */
const INGREDIENTS: Record<string, string[]> = {
  // Vegetables
  tomate: ['tom grap', 'tom', 'tom cerise', 'pulpe de tomate', 'concentre de tomate', 'coulis de tomate', 'puree de tomate', 'sauce tomate', 'passata', 'pelati'],
  'pomme de terre': ['pdt', 'patate', 'grenaille', 'ratte', 'pom terre', 'p de terre'],
  'patate douce': [], carotte: ['carot'], oignon: ['oign', 'cebette', 'cive', 'oignon nouveau'], echalote: ['echalotte'],
  ail: ["gousse d'ail"], poireau: ['poireaux'], courgette: ['courg'], aubergine: ['auberg'], poivron: [],
  concombre: ['conc'], salade: ['laitue', 'batavia', 'mesclun', 'sucrine', 'romaine', 'mache', 'roquette', 'iceberg'],
  epinard: [], champignon: ['champ', 'cepe', 'girolle', 'pleurote', 'shiitake', 'morille', 'champignon de paris'],
  chou: ['choux de bruxelles', 'chou blanc', 'chou rouge', 'chou pointu', 'pak choi', 'chou chinois'], 'chou-fleur': ['chou fleur', 'choufleur'], brocoli: ['chou brocoli'],
  'haricot vert': ['h vert', 'har vert', 'haricots verts'], 'haricot sec': ['haricot blanc', 'haricot rouge', 'haricot', 'flageolet'], 'petit pois': ['pois', 'pois gourmand'],
  navet: [], radis: [], betterave: [], celeri: ['celeri rave', 'celeri branche'], fenouil: [], endive: [], artichaut: [], asperge: [],
  potiron: ['courge', 'butternut', 'potimarron', 'citrouille'], panais: [], topinambour: [], avocat: [], mais: ['mais doux'],
  // Fruit
  pomme: ['pom golden', 'pom gala', 'golden', 'gala'], poire: [], banane: ['ban'], citron: ['citr', 'citron vert', 'lime'], orange: ['clementine', 'mandarine'], fraise: [], framboise: ['fram'],
  mangue: [], ananas: [], peche: ['nectarine'], abricot: [], cerise: ['griotte'], raisin: [], figue: [], kiwi: [], melon: [], pasteque: [],
  myrtille: [], 'fruits rouges': ['fruit rouge', 'mure', 'groseille', 'cassis'], passion: ['fruit de la passion', 'puree de passion'], pamplemousse: [], prune: ['pruneau', 'mirabelle'], datte: [], 'noix de coco': ['coco', 'lait de coco', 'creme de coco'],
  // Meat
  poulet: ['plt', 'poul', 'volaille', 'chapon', 'coquelet'], dinde: ['dde'], canard: ['magret'], boeuf: ['bf', 'steak', 'stk', 'steak hache', 'bavette', 'entrecote', 'rumsteck', 'paleron', 'viande hachee', 'faux filet', 'onglet'],
  porc: ['cochon', 'cochon de lait', 'echine', 'travers', 'filet mignon', 'rouelle'], veau: ['paleron de veau', 'noix de veau'], agneau: ['gigot', 'souris'], jambon: ['jb', 'jamb', 'jbon', 'jambon cru', 'serrano', 'bresaola', 'coppa'],
  lardon: ['lard', 'poitrine fumee', 'bacon', 'pancetta', 'guanciale'], saucisse: ['sauc', 'chipolata', 'merguez', 'toulouse', 'morteau', 'montbeliard'], chorizo: [], 'foie gras': [], lapin: [],
  // Fish
  saumon: ['saum', 'truite'], cabillaud: ['cab', 'morue', 'lieu', 'colin', 'merlu', 'eglefin', 'poisson blanc', 'dorade', 'daurade', 'sole', 'turbot', 'lotte'], thon: [], sardine: [], maquereau: [], anchois: [],
  crevette: ['crev', 'gambas', 'langoustine'], moule: [], 'saint-jacques': ['saint jacques', 'st jacques', 'noix de saint jacques'], calamar: ['encornet', 'poulpe', 'seiche'], crabe: ['tourteau', 'homard', 'araignee'],
  // Dairy and eggs
  oeuf: ["jaune d'oeuf", "blanc d'oeuf", "d'oeuf"], lait: ['lt'], beurre: ['beur', 'bre'], creme: ['crm', 'crme', 'creme fraiche', 'creme liquide', 'creme fleurette'], yaourt: ['yt', 'yrt', 'yao', 'skyr'],
  'fromage blanc': ['petit suisse', 'faisselle', 'fromage blc'], emmental: ['emm', 'gruyere', 'comte', 'fromage rape', 'from rape', 'beaufort', 'cantal', 'cheddar', 'gouda', 'mimolette', 'abondance', 'morbier'],
  mozzarella: ['mozza', 'mozarella', 'burrata', 'burratina'], parmesan: ['parmigiano', 'grana', 'pecorino'], chevre: ['buche de chevre'], feta: [], mascarpone: [], ricotta: [],
  roquefort: ['bleu', 'gorgonzola', "fourme d'ambert"], reblochon: ['rebl'], raclette: [], camembert: ['camemb', 'brie', 'coulommiers'], 'fromage frais': ['cream cheese', 'philadelphia', 'st moret', 'boursin'],
  // Cupboard
  pates: ['pate alimentaire', 'spaghetti', 'spag', 'penne', 'fusilli', 'tagliatelle', 'tagl', 'coquillette', 'macaroni', 'linguine', 'rigatoni', 'farfalle', 'lasagne', 'torsade', 'orecchiette', 'paccheri', 'ravioli', 'gnocchi'],
  riz: ['risotto', 'arborio', 'carnaroli'], semoule: ['couscous'], quinoa: [], lentille: ['lent'], 'pois chiche': [], boulgour: [], polenta: [], nouille: ['vermicelle', 'udon', 'ramen', 'soba'],
  farine: ['far'], sucre: ['suc', 'cassonade', 'vergeoise', 'sucre glace', 'sucre vanille'], levure: [], maizena: ['fecule', 'amidon', 'amidon de mais'], chapelure: ['panko'], miel: [], confiture: ['conf'],
  chocolat: ['choco', 'choc', 'choco patis', 'chocolat noir', 'chocolat patissier', 'couverture', 'couverture lait', 'cacao', 'pepite de chocolat'], vanille: [], gelatine: [],
  amande: ["poudre d'amande"], noisette: ['praline'], noix: ['cerneau de noix'], pistache: [], cacahuete: ['cacahouete', 'beurre de cacahuete', 'arachide'], pignon: [], sesame: [], 'noix de cajou': ['cajou'], 'noix de pecan': ['pecan'], 'noix de macadamia': ['macadamia'], marron: ['chataigne', 'creme de marron'],
  cafe: ['cafe moulu', 'cafe soluble', 'cafe decafeine', 'expresso', 'espresso'],
  olive: ['tapenade'], capre: [], cornichon: [], pesto: [], moutarde: [], mayonnaise: ['mayo'], ketchup: [], vinaigre: ['balsamique'], 'sauce soja': ['soja'], bouillon: ['fond blanc', 'fond brun', 'fond de veau', 'fumet', 'bouillon de volaille', 'bouillon cube', 'bouillon de boeuf', 'fond de volaille'],
  'vin blanc': [], 'vin rouge': [], 'pate feuilletee': ['pate feuillet', 'feuilletage'], 'pate brisee': ['pate sablee'], 'pate a pizza': ['pizza dough'],
  pain: ['baguette', 'pain de mie', 'brioche', 'bun', 'ciabatta', 'toast'], tortilla: ['wrap'], tofu: [],
  // Herbs and spices
  basilic: [], persil: [], coriandre: [], ciboulette: [], menthe: [], thym: [], laurier: [], romarin: [], aneth: [], estragon: [], origan: ['herbes de provence'], gingembre: [],
  curry: [], cumin: [], paprika: [], cannelle: [], piment: ['espelette', 'harissa', 'tabasco'], curcuma: [], safran: [], muscade: ['noix de muscade'],
  // Assumed to be at home
  eau: ['glacon'], sel: ['fleur de sel', 'gros sel'], poivre: [], huile: ["huile d'olive", 'huil', 'huile de tournesol', 'huile de colza', 'huile de sesame'],
};

/** Not bought for one recipe: never counted as missing. */
export const STAPLES = new Set(['eau', 'sel', 'poivre', 'huile', 'sucre', 'farine', 'vinaigre', 'moutarde']);

/** Things sold in a food shop that are eaten, drunk or used as they are. */
const NOT_FOR_COOKING =
  /\b(pizzas?|sandwich\w*|sand|burgers?|chips|biscuits?|gateaux?|cake|madeleines?|cookies?|gaufres?|glaces?|esquimaux?|sorbet|bonbons?|chewing|compotes?|nectar|jus|pur jus|soda|cola|sirop|limonade|eau minerale|biere|the|infusion|tisane|cidre|champagne|muscat|whisky|rhum|vodka|pastis|soupe|veloute|cereales|muesli|barres?|desserts?|liegeois|flan|riz au lait|semoule au lait|mousse|tartinade|quiche|nuggets|cordon bleu|cordons bleus|plat cuisine|surimi|taboule|chat|chien|croquettes|bebe|corps|douche|deo|deodorant|shampo\w*|savon|dentifrice|gel|vaiss\w*|lessive|adoucissant|javel|wc|nettoyant|eponges?|bougie|parfum\w*|creme (mains|visage|solaire|dessert)|lait (corps|demaquillant|infantile|croissance))\b/;

const simplify = (text: string) =>
  text
    .replace(/œ/gi, 'oe')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/[^a-z0-9%']+/g, ' ')
    .trim();

const byTerm = new Map<string, string>();
for (const [ingredient, others] of Object.entries(INGREDIENTS)) {
  for (const term of [ingredient, ...others]) byTerm.set(simplify(term), ingredient);
}
const plural = (term: string) => term.split(' ').map((word) => (/[a-z]{3}$/.test(word) ? `${word}[sx]?` : word)).join(' ');
// Longest first, so that "pomme de terre" wins over "pomme".
const TERMS = [...byTerm.keys()].sort((a, b) => b.length - a.length);
const FIND = new RegExp(`(?<![a-z])(?:${TERMS.map((term) => `(${plural(term)})`).join('|')})(?![a-z])`);

/** The main ingredient named in a text: the first one mentioned. */
export function ingredientOf(text: string): string | null {
  const match = FIND.exec(simplify(text));
  if (!match) return null;
  const index = match.slice(1).findIndex((group) => group !== undefined);
  return byTerm.get(TERMS[index]) ?? null;
}

/** Same as ingredientOf, leaving out ready-to-eat food, drinks and household products. */
export function cookingIngredientOf(product: string): string | null {
  const text = simplify(product);
  if (NOT_FOR_COOKING.test(text.replace(/sucre glace/g, 'sucre').replace(/jus de citron/g, 'citron'))) return null;
  return ingredientOf(product);
}

const ACCENTS: Record<string, string> = {
  echalote: 'échalote', epinard: 'épinard', mais: 'maïs', celeri: 'céleri', peche: 'pêche',
  boeuf: 'bœuf', oeuf: 'œuf', creme: 'crème', chevre: 'chèvre', pates: 'pâtes', maizena: 'maïzena',
  gelatine: 'gélatine', 'noix de coco': 'noix ou lait de coco', cacahuete: 'cacahuète', sesame: 'sésame', capre: 'câpre',
  'pate feuilletee': 'pâte feuilletée', 'pate brisee': 'pâte brisée', 'pate a pizza': 'pâte à pizza',
};

/** The ingredient as it should be written on screen. */
export const displayName = (ingredient: string) => ACCENTS[ingredient] ?? ingredient;
