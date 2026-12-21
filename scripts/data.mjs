// Single source of truth for site content shared across generated pages.
//
// CONTENT RULES (keep these when editing):
// - `tagline` and `origin` come verbatim from the original Merchantora site.
// - Origins were marked "indicative; to be confirmed by Merchantora" on the original
//   site, and every page that shows them repeats that note.
// - `botanical`, `about` and `uses` are general, widely known facts about the spice
//   itself (what it is, how it is typically used). They are NOT claims about
//   Merchantora's grades, volumes, certifications or capabilities.
// - Grades, packing and testing use the original site's wording:
//   "To buyer specification", "On request", "Moisture, purity, lab reports".

export const company = {
  name: 'Merchantora',
  email: 'info@merchantora.in',
  whatsapp: '919656275128',
  whatsappDisplay: '+91 96562 75128',
  city: 'Kochi, Kerala, India',
  tagline: 'Premium spices. Intelligent sourcing.',
  // Product origins stay off every page until Merchantora confirms them. Set to true to
  // bring back the origin labels, the origin filter and the origin rows on product pages.
  originsConfirmed: false,
};

export const categories = [
  { id: 'berries-fruits', label: 'Berries & fruits' },
  { id: 'seeds-pods', label: 'Seeds & pods' },
  { id: 'bark-rhizome', label: 'Bark & rhizome' },
  { id: 'buds', label: 'Flower buds' },
];

export const regions = ['Kerala', 'India', 'Vietnam', 'Indonesia', 'Sri Lanka'];

export const products = [
  {
    slug: 'black-pepper', name: 'Black Pepper', tagline: 'Bold flavour. Global demand.',
    origin: 'Kerala, India', category: 'berries-fruits', img: 'p-black-pepper',
    botanical: 'Piper nigrum', part: 'Dried berries of a flowering vine',
    // From the original products page:
    summary: 'Whole and processed pepper with grade and specification aligned to buyer requirements.',
    about: 'Black pepper is the dried berry of the Piper nigrum vine, harvested and dried until the outer skin darkens and wrinkles. Kerala, on India’s Malabar Coast, is one of the spice’s historic home regions.',
    forms: 'Whole and processed',
    uses: ['Seasoning blends and table pepper', 'Processed meats, sauces and snacks', 'Ready meals and food service', 'Private-label retail packs'],
    accent: '#3b2a20',
  },
  {
    slug: 'cardamom', name: 'Cardamom', tagline: 'Aromatic and versatile.',
    origin: 'Kerala, India', category: 'seeds-pods', img: 'p-cardamom',
    botanical: 'Elettaria cardamomum', part: 'Dried green seed pods',
    summary: 'Green cardamom selected around pod quality, colour, aroma, size and seasonality.',
    about: 'Green cardamom is the dried seed pod of Elettaria cardamomum, a perennial of the ginger family native to the forests of the Western Ghats in southern India. Pod colour, size and aroma are central to how it is graded and traded.',
    forms: null,
    uses: ['Bakery and confectionery', 'Tea, coffee and beverages', 'Spice blends', 'Dairy desserts'],
    accent: '#4d6b2e',
  },
  {
    slug: 'cassia', name: 'Cassia', tagline: 'Rich aroma and value.',
    origin: 'Indonesia, Vietnam', category: 'bark-rhizome', img: 'p-cassia',
    botanical: 'Cinnamomum cassia', part: 'Dried inner bark',
    about: 'Cassia is the dried bark of evergreen Cinnamomum trees. As it dries, the bark curls into firm quills with a warm, robust aroma. It is widely traded as a cinnamon-type spice.',
    uses: ['Bakery and confectionery', 'Spice blends', 'Beverages', 'Savoury sauces and marinades'],
    accent: '#8a4a2b',
  },
  {
    slug: 'star-anise', name: 'Star Anise', tagline: 'Distinctive flavour profile.',
    origin: 'Vietnam', category: 'berries-fruits', img: 'p-star-anise',
    botanical: 'Illicium verum', part: 'Dried star-shaped fruit',
    about: 'Star anise is the dried, star-shaped fruit of Illicium verum, an evergreen tree. Each point of the star holds a single seed, and the whole fruit carries a sweet, liquorice-like aroma.',
    uses: ['Spice blends', 'Broths and stocks', 'Teas and beverages', 'Confectionery'],
    accent: '#6b3220',
  },
  {
    slug: 'nutmeg-mace', name: 'Nutmeg & Mace', tagline: 'Premium quality.',
    origin: 'Indonesia, Kerala', category: 'seeds-pods', img: 'p-nutmeg-mace',
    botanical: 'Myristica fragrans', part: 'Seed (nutmeg) and its aril (mace)',
    about: 'Nutmeg and mace come from the same fruit of the Myristica fragrans tree: nutmeg is the seed, and mace is the lacy red aril that wraps around it. They are dried separately and traded as two distinct spices.',
    uses: ['Bakery and desserts', 'Processed meats', 'Sauces and dairy', 'Spice blends'],
    accent: '#a3542c',
  },
  {
    slug: 'cloves', name: 'Cloves', tagline: 'Intense, sweet and warming.',
    origin: 'Indonesia, Sri Lanka', category: 'buds', img: 'p-cloves',
    botanical: 'Syzygium aromaticum', part: 'Dried unopened flower buds',
    about: 'Cloves are the unopened flower buds of Syzygium aromaticum, picked before they bloom and dried until they turn a deep reddish brown. Their aroma is intense, sweet and warming.',
    uses: ['Spice blends', 'Bakery', 'Meat marinades', 'Beverages'],
    accent: '#3a241b',
  },
  {
    slug: 'dry-ginger', name: 'Dry Ginger', tagline: 'Sharp, earthy and clean.',
    origin: 'Kerala, India', category: 'bark-rhizome', img: 'p-dry-ginger',
    botanical: 'Zingiber officinale', part: 'Dried rhizome',
    about: 'Dry ginger is the rhizome of Zingiber officinale, cleaned and dried. It keeps the root’s sharp, earthy warmth and is milled into ginger powder or used whole.',
    uses: ['Ginger powder', 'Teas and beverages', 'Bakery', 'Spice blends'],
    accent: '#9c7a45',
  },
  {
    slug: 'red-chilli', name: 'Red Chilli', tagline: 'Colour and heat by grade.',
    origin: 'India', category: 'berries-fruits', img: 'p-red-chilli',
    botanical: 'Capsicum annuum', part: 'Dried whole pods',
    about: 'Dried red chillies are the ripe fruit pods of Capsicum plants, sun- or air-dried whole. Colour and pungency vary by variety, which is why chilli is usually specified by both.',
    uses: ['Chilli powder and flakes', 'Sauces', 'Snack seasonings', 'Spice blends'],
    accent: '#9e2a1e',
  },
  {
    slug: 'cumin', name: 'Cumin', tagline: 'Earthy, nutty seed.',
    origin: 'India', category: 'seeds-pods', img: 'p-cumin',
    botanical: 'Cuminum cyminum', part: 'Dried seeds',
    about: 'Cumin is the dried seed of Cuminum cyminum, a small flowering herb of the parsley family. Its earthy, nutty aroma is fundamental to curry powders and spice blends worldwide.',
    uses: ['Curry powders and spice blends', 'Savoury seasonings', 'Ready meals', 'Food service'],
    accent: '#7a5a34',
  },
  {
    slug: 'coriander', name: 'Coriander', tagline: 'Citrusy, mild and versatile.',
    origin: 'India', category: 'seeds-pods', img: 'p-coriander',
    botanical: 'Coriandrum sativum', part: 'Dried seeds',
    about: 'Coriander seed is the dried fruit of Coriandrum sativum. Unlike the fresh leaf, the seed has a mild, citrusy warmth that rounds out spice blends.',
    uses: ['Curry powders', 'Pickling', 'Sausage and meat seasonings', 'Spice blends'],
    accent: '#8b6a3a',
  },
];

// Commercial details from the original product modal, identical for every product.
export const commercial = [
  ['Grade', 'To buyer specification'],
  ['Packing', 'On request'],
  ['Testing', 'Moisture, purity, lab reports'],
];

// Image metadata (intrinsic size + generated widths) so every <img> gets
// width/height (no layout shift) and an accurate srcset. Photos built by
// scripts/images.mjs record their sizes in source-images/photo-sizes.json.
import { readFileSync } from 'node:fs';
const built = JSON.parse(readFileSync(new URL('../source-images/photo-sizes.json', import.meta.url), 'utf8'));
export const images = {
  ...built,
  // earlier photography that still meets the brief (sources not in source-images/)
  'cardamom-hills': { w: 1536, h: 1024, widths: [640, 1024, 1536] },
  'pepper-plantation': { w: 1536, h: 1024, widths: [640, 1024, 1536] },
  port: { w: 1400, h: 1960, widths: [480, 900, 1400] },
};

// Real-photo spice cutouts (assets/img/spices/<name>-<n>.webp), long axis horizontal.
export const spices = JSON.parse(readFileSync(new URL('../source-images/sprite-sizes.json', import.meta.url), 'utf8'));
