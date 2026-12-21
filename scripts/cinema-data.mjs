// Content for the cinematic homepage scenes.
import { readFileSync } from 'node:fs';
export const sizes = JSON.parse(readFileSync(new URL('../source-images/cinema-sizes.json', import.meta.url), 'utf8'));
export const map = JSON.parse(readFileSync(new URL('../source-images/journey-map.json', import.meta.url), 'utf8'));

// Temporary assets. Each one shows a visible tag on the page and is listed by the build.
// Delete the entry once the final asset is in place.
export const placeholders = {
  hero: 'star anise close-up and warehouse scene',
  kerala: 'final Kerala landscape',
  vietnam: 'Vietnam landscape photograph',
  indonesia: 'Indonesia landscape photograph',
};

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
    scene: { file: 'idukki', widths: [900, 1920], w: 1920, h: 1280, focus: '55% 60%', alt: 'Cardamom plants growing beneath tall forest trees in low sun' },
    product: 'cardamom', bits: ['cardamom-3', 'cardamom-1'], map: { zoom: 2.9 },
  },
  {
    id: 'vietnam', place: 'Vietnam', region: 'Northern hills', spice: 'Star Anise & Cassia', slug: 'star-anise',
    text: 'In the northern hills, star anise ripens on evergreen trees and dries into a woody, many-pointed star. Cassia grows in the northern uplands too, its bark curling into quills as it dries.',
    scene: { file: 'placeholder-vietnam', widths: [900, 1920], w: 1920, h: 1200, focus: '60% 60%', alt: '' },
    product: 'star-anise', bits: ['cassia-1', 'star-2', 'cassia-2'], map: { zoom: 1.85 },
  },
  {
    id: 'indonesia', place: 'Indonesia', region: 'Maluku Islands', spice: 'Cloves, Nutmeg & Mace', slug: 'nutmeg-mace',
    text: 'The Maluku Islands are the native home of both the clove and the nutmeg tree. Cloves are gathered as unopened buds; nutmeg comes out of its fruit wrapped in scarlet mace.',
    scene: { file: 'placeholder-indonesia', widths: [900, 1920], w: 1920, h: 1200, focus: '62% 60%', alt: '' },
    product: 'nutmeg-mace', bits: ['clove-3', 'nutmeg-3', 'clove-1'], map: { zoom: 1.85 },
  },
];

// Single piece that represents each product on the collection ring.
export const ringPiece = {
  'black-pepper': 'pepper-2', cardamom: 'cardamom-1', cassia: 'cassia-1', 'star-anise': 'star-2', 'nutmeg-mace': 'nutmeg-3',
  cloves: 'clove-3', 'dry-ginger': 'ginger-1', 'red-chilli': 'chilli-1', cumin: 'cumin-1', coriander: 'coriander-2',
};

// Hero orbit, in the order mobile keeps them (first 7). [piece, size relative to star, radius, speed]
export const orbit = [
  ['cardamom-3', .4, 1, 1], ['nutmeg-3', .38, 1.04, .94], ['clove-3', .34, .92, 1.08], ['cassia-1', .4, 1.08, .96], ['chilli-1', .46, 1.02, 1.03],
  ['star-2', .38, .96, .98], ['pepper-1', .15, 1.12, 1.1], ['ginger-1', .4, 1.1, .92], ['coriander-2', .15, .88, 1.12], ['cardamom-1', .32, .94, 1.04],
  ['nutmeg-2', .36, 1.12, .9], ['cassia-2', .46, .98, 1], ['clove-1', .3, 1.14, 1.06], ['pepper-2', .15, .84, 1.14],
];
