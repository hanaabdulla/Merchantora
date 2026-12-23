// Content for the cinematic homepage scenes.
import { readFileSync } from 'node:fs';
export const sizes = JSON.parse(readFileSync(new URL('../source-images/cinema-sizes.json', import.meta.url), 'utf8'));
export const map = JSON.parse(readFileSync(new URL('../source-images/journey-map.json', import.meta.url), 'utf8'));

// JOURNEY. Copy is general knowledge about where each spice grows. It must not say or
// imply that Merchantora sources, farms or has partners in these places.
export const stops = [
  {
    id: 'kerala', place: 'Kerala', region: 'India · Malabar Coast', spice: 'Black Pepper', slug: 'black-pepper',
    text: 'On the wet western slopes above the Malabar Coast, pepper vines climb living trees towards the light. The berries are picked green, then dried until they wrinkle and turn black.',
    scene: { file: 'kerala', widths: [980], w: 980, h: 653, focus: '40% 50%', alt: 'Pepper vines climbing trees in a misty plantation' },
    product: 'black-pepper', bits: ['pepper-1', 'pepper-2', 'pepper-3'], map: { zoom: 1.85 },
  },
  {
    id: 'idukki', place: 'Idukki', region: 'High ranges of Kerala, India', spice: 'Cardamom', slug: 'cardamom',
    text: 'Higher in the Western Ghats, cardamom grows in the cool shade beneath the forest canopy. Its pods form close to the ground and are picked by hand before they fully ripen.',
    scene: { file: 'idukki', widths: [900, 1600], w: 1600, h: 1067, focus: '55% 60%', alt: 'Cardamom plants growing beneath tall forest trees in low sun' },
    product: 'cardamom', bits: ['cardamom-3', 'cardamom-1'], map: { zoom: 2.9 },
  },
  {
    id: 'vietnam', place: 'Vietnam', region: 'Northern hills', spice: 'Star Anise & Cassia', slug: 'star-anise',
    text: 'In the northern hills, star anise ripens on evergreen trees and dries into a woody, many-pointed star. Cassia grows in the northern uplands too, its bark curling into quills as it dries.',
    scene: { file: 'bed-star-anise', widths: [900, 1920], w: 1920, h: 1200, focus: '60% 60%', alt: '' },
    product: 'star-anise', bits: ['cassia-1', 'star-2', 'cassia-2'], map: { zoom: 1.85 },
  },
  {
    id: 'indonesia', place: 'Indonesia', region: 'Maluku Islands', spice: 'Cloves, Nutmeg & Mace', slug: 'nutmeg-mace',
    text: 'The Maluku Islands are the native home of both the clove and the nutmeg tree. Cloves are gathered as unopened buds; nutmeg comes out of its fruit wrapped in scarlet mace.',
    scene: { file: 'bed-nutmeg', widths: [900, 1920], w: 1920, h: 1200, focus: '62% 60%', alt: '' },
    product: 'nutmeg-mace', bits: ['clove-3', 'nutmeg-3', 'clove-1'], map: { zoom: 1.85 },
  },
];

// Single piece that represents each product on the collection ring.
export const ringPiece = {
  'black-pepper': 'pepper-2', cardamom: 'cardamom-1', cassia: 'cassia-1', 'star-anise': 'star-2', 'nutmeg-mace': 'nutmeg-3',
  cloves: 'clove-3', 'dry-ginger': 'ginger-1', 'red-chilli': 'chilli-1', cumin: 'cumin-1', coriander: 'coriander-2',
};

// HERO. Photographs in public/assets/hero/, made by scripts/hero-images.mjs.
// wide and tall are separate compositions, not one scaled to the other:
//   at     where the spice sits on screen (fractions)      focal  that point in the photograph
//   width  size of the photograph                          rot    degrees     flip  mirror left to right
// The whole collection, packed and loose: pouches, jars and bowls (supplied by Merchantora).
// Words sit on the dark green to the left; push: how far the camera moves in over half a minute.
// Photo heroes (assets/js/hero.js). Home: the spice portfolio, the picture on the right, feathered into the dark.
// Private Label: kraft pouches and jars, wide, the words over the dark backdrop on the left.
export const heroSpices = [
  // one wide plate (scripts/hero-table.mjs): the arrangement on the right running off three edges, a forest-green table on the left.
  // wide: cover fills the frame from the right edge; tall: the arrangement across the top, feathered into the green below.
  { name: 'The collection', latin: 'Ten whole spices', slug: 'products', href: 'products.html', file: 'table', aspect: 1.7, light: 1.32, push: .035, drift: .018, edge: [.004, .004], widths: [1800, 3000],
    wide: { cover: true, at: [1, .5], focal: [.972, .5], width: 1.06, reach: 3.6 }, tall: { at: [.5, .27], focal: [.735, .5], width: 2.05, reach: 1.7, edge: [.02, .14] } },
];
export const labelSpices = [
  { name: 'Unbranded packaging', latin: 'Shown for illustration', slug: 'packaging', href: '#pack', file: 'packaging', light: .86, push: .04, drift: -.03, edge: [.04, .06], widths: [1400, 2800],
    wide: { at: [.6, .52], focal: [.53, .5], width: 1.32, reach: 1.7 }, tall: { at: [.56, .25], focal: [.62, .56], width: 2.3, reach: 1.25 } },
];
// the spices the hero shows that are in the range, linked under the headline
export const heroNames = [['cardamom', 'Cardamom'], ['black-pepper', 'Black pepper'], ['cloves', 'Cloves'], ['star-anise', 'Star anise'], ['nutmeg-mace', 'Nutmeg &amp; mace'], ['red-chilli', 'Red chilli'], ['cumin', 'Cumin'], ['coriander', 'Coriander']];
// nothing drifts past the lens: depth comes from the photograph, the light and the dust
export const heroFloats = { wide: [], tall: [] };
