// Sales content: residence types (from "Italian Courtyard Residences" plan package),
// how they are distributed over the floors, the sample payment plan and the amenities.
// Everything a sales team may want to change lives in this one file.
import studioA from './plans/studioA.webp';
import studioB from './plans/studioB.webp';
import studioC from './plans/studioC.webp';
import oneA from './plans/oneA.webp';
import oneB from './plans/oneB.webp';
import oneC from './plans/oneC.webp';
import twoA from './plans/twoA.webp';
import twoB from './plans/twoB.webp';
import twoC from './plans/twoC.webp';

export const CATS = {
  studio: { label: 'Studio', plural: 'Studios', color: '#5fd4c4' },
  one: { label: '1 Bedroom', plural: '1 Bedroom', short: '1 Bed', color: '#f3c66b' },
  two: { label: '2 Bedrooms', plural: '2 Bedroom', short: '2 Bed', color: '#f2897a' },
};

// areas in m²; sq ft as printed on the plans
export const TYPES = {
  SA: { cat: 'studio', name: 'Studio', option: 'A', title: 'Open plan', plan: studioA, interior: 40.04, outdoor: 8.06, outKind: 'Balcony', total: 48.10, sqft: 518,
    desc: 'A low timber screen separates the bed from the living area. Sliding doors open to a full-width balcony.',
    rooms: [['Sleeping area', '2.38 × 2.82 m'], ['Living area', '5.20 × 2.33 m'], ['Bathroom', '2.13 × 2.55 m'], ['Balcony', '5.20 × 1.55 m']] },
  SB: { cat: 'studio', name: 'Studio', option: 'B', title: 'Sleeping alcove', plan: studioB, interior: 46.02, outdoor: 5.37, outKind: 'Balcony', total: 51.39, sqft: 553,
    desc: 'A partial wall screens the bed from the sofa. The alcove has its own window, and a built-in desk sits beside the wardrobe.',
    rooms: [['Sleeping alcove', '2.78 × 3.90 m'], ['Living area', '3.12 × 3.02 m'], ['Bathroom', '2.35 × 2.43 m'], ['Balcony', '3.12 × 1.72 m']] },
  SC: { cat: 'studio', name: 'Studio', option: 'C', title: 'Corner studio', plan: studioC, interior: 51.06, outdoor: 10.73, outKind: 'Terrace', total: 61.79, sqft: 665,
    desc: 'Windows on two sides bring light into the living area. A three-seat island leaves the route to the terrace open.',
    rooms: [['Sleeping area', '2.89 × 3.66 m'], ['Living area', '4.51 × 3.44 m'], ['Bathroom', '2.35 × 2.58 m'], ['Terrace', '5.80 × 1.85 m']] },
  OA: { cat: 'one', name: 'One bedroom', option: 'A', title: 'Private balcony', plan: oneA, interior: 67.08, outdoor: 7.18, outKind: 'Balcony', total: 74.26, sqft: 799,
    desc: 'The bedroom has a wide window and a fitted wardrobe. The bathroom opens off the entry hall so guests can use it without crossing the bedroom.',
    rooms: [['Bedroom', '3.70 × 5.37 m'], ['Living and dining', '4.10 × 6.11 m'], ['Bathroom', '2.65 × 3.23 m'], ['Balcony', '4.10 × 1.75 m']] },
  OB: { cat: 'one', name: 'One bedroom', option: 'B', title: 'Dressing suite', plan: oneB, interior: 75.60, outdoor: 13.86, outKind: 'Balcony', total: 89.46, sqft: 963,
    desc: 'Both main rooms open onto the balcony. A dressing room connects the bedroom to an en suite with a separate bath and shower.',
    rooms: [['Bedroom', '3.85 × 4.88 m'], ['Dressing room', '3.85 × 1.65 m'], ['En suite', '3.85 × 2.47 m'], ['Balcony', '8.40 × 1.65 m']] },
  OC: { cat: 'one', name: 'One bedroom', option: 'C', title: 'Private study', plan: oneC, interior: 85.56, outdoor: 11.64, outKind: 'Terrace', total: 97.20, sqft: 1046,
    desc: 'A separate study beside the entrance has a window and a sofa. The terrace accommodates an outdoor table for four.',
    rooms: [['Bedroom', '4.01 × 5.50 m'], ['Study', '3.08 × 3.07 m'], ['En suite', '2.79 × 3.70 m'], ['Terrace', '5.29 × 2.20 m']] },
  TA: { cat: 'two', name: 'Two bedrooms', option: 'A', title: 'Split bedrooms', plan: twoA, interior: 100.92, outdoor: 7.86, outKind: 'Balcony', total: 108.78, sqft: 1171,
    desc: 'The living room and central balcony separate the two bedrooms. The primary bedroom has a private bathroom, and the second has a desk.',
    rooms: [['Primary bedroom', '3.59 × 5.69 m'], ['Bedroom 2', '3.65 × 5.85 m'], ['Living area', '4.37 × 4.31 m'], ['Balcony', '4.37 × 1.80 m']] },
  TB: { cat: 'two', name: 'Two bedrooms', option: 'B', title: 'Shared balcony', plan: twoB, interior: 117.12, outdoor: 20.74, outKind: 'Balcony', total: 137.86, sqft: 1484,
    desc: 'The living room and both bedrooms open to one long balcony. The twin room has its own study desk, and the kitchen island seats three.',
    rooms: [['Primary bedroom', '3.77 × 4.93 m'], ['Bedroom 2', '3.75 × 5.20 m'], ['Dressing room', '3.77 × 1.87 m'], ['Balcony', '12.20 × 1.70 m']] },
  TC: { cat: 'two', name: 'Two bedrooms', option: 'C', title: 'Corner terrace', plan: twoC, interior: 142.04, outdoor: 24.04, outKind: 'Terrace', total: 166.08, sqft: 1788,
    desc: 'The terrace wraps around the corner living room. Both bedrooms have desks, and a guest powder room sits beside the entrance.',
    rooms: [['Primary bedroom', '4.12 × 5.51 m'], ['Bedroom 2', '3.86 × 5.34 m'], ['Front terrace', '7.11 × 2.20 m'], ['Side terrace', '1.50 × 5.60 m']] },
};

// One floor = 20 homes: 10 in the east half (listed here), mirrored in the west half.
// Each home is a run of facade bays: [facade, [bay indices]]. Facades: R rear, EO east outer,
// EF east wing front (boulevard), EC east courtyard side, RC rear courtyard side.
// Corner plans sit on the corners; two-bedroom homes take the widest frontages.
// Rear block bays beside the atrium (R 4-5, RC 3-4) are lift lobbies and stair cores.
// Every floor stacks the same way: 6 studios, 8 one-bedroom and 6 two-bedroom homes.
export const LAYOUT_EAST = [
  ['TC', [['R', [0, 1]], ['EO', [7, 8]]]], // rear corner, wrap-around terrace
  ['SA', [['EO', [6]]]],
  ['OA', [['EO', [5]]]],
  ['TA', [['EO', [3, 4]]]],
  ['SB', [['EO', [2]]]],
  ['OC', [['EO', [0, 1]], ['EF', [2]]]], // boulevard corner with terrace
  ['TB', [['EF', [0, 1]], ['EC', [4, 5, 6]]]], // boulevard + courtyard corner, long balcony
  ['OB', [['EC', [2, 3]]]],
  ['SC', [['EC', [0, 1]], ['RC', [5]]]], // inner courtyard corner
  ['OA', [['R', [2, 3]]]],
];

export const VIEWS_BY_FACE = { R: 'Arrival garden', EO: 'Avenue', WO: 'Avenue', EF: 'Boulevard', WF: 'Boulevard', EC: 'Pool courtyard', WC: 'Pool courtyard', RC: 'Pool courtyard' };

// Illustrative schedule only. Replace with the approved plan, or send one at run time:
// postMessage({ type: 'aurora:config', paymentPlan: [...], prices: { '503': 1250000 }, currency: 'AED' })
export const CONFIG = {
  currency: '',
  prices: {}, // by residence number ('503') or type key ('TB'); empty = "Price on request"
  enquireUrl: '', // optional link for the Enquire button; when embedded, the host page also receives aurora:enquire
  paymentPlan: [
    { pct: 10, label: 'Booking deposit', when: 'On reservation' },
    { pct: 10, label: 'Sale and purchase agreement', when: 'Within 30 days' },
    { pct: 10, label: 'Foundations complete', when: 'Construction milestone' },
    { pct: 10, label: 'Structure topped out', when: 'Construction milestone' },
    { pct: 10, label: 'Facade and roof complete', when: 'Construction milestone' },
    { pct: 10, label: 'Interior fit-out', when: 'Construction milestone' },
    { pct: 40, label: 'Handover', when: 'On completion and key collection' },
  ],
  planNote: 'Sample payment plan for presentation. Final prices, milestones and terms are confirmed by the sales team.',
};

// Amenities: pin position (world, metres) and the camera view used to show them
export const AMENITIES = [
  { id: 'pool', name: 'Resort pool', text: 'A 33-metre resort pool with a raised cascade pool, a ring fountain and a sun shelf, lit from below at night.', pin: [0, 9.6, 2], view: { pos: [0, 30, 44], tgt: [0, 8, -4] } },
  { id: 'garden', name: 'Palm garden', text: 'Coconut palms in clipped-hedge islands, with white umbrellas and teak loungers along the pool.', pin: [-12.55, 12, 4], view: { pos: [-4, 14, 17], tgt: [-14, 9, -6] } },
  { id: 'colonnade', name: 'Colonnade lounges', text: 'A grand double-height arcade with travertine columns, stone beams, canopy daybeds and lantern-lit lounges.', pin: [21.9, 12.5, 2], view: { pos: [20.6, 10.3, 26.5], tgt: [21.6, 10.4, -12] } },
  { id: 'formal', name: 'Formal garden', text: 'Box parterres and cypress columns frame the steps to the atrium and the residents\u2019 lobby.', pin: [0, 11, -19], view: { pos: [4, 15, -6], tgt: [-12, 9, -20] } },
  { id: 'cabanas', name: 'Cabanas & dining', text: 'Private cabanas at the end of the pool and al fresco dining under umbrellas by the boulevard terrace.', pin: [-12, 11, 24], view: { pos: [1, 14.5, 36], tgt: [-12, 9, 22] } },
  { id: 'restaurant', name: 'Sky Club restaurant', text: 'Glass pavilion on the west roof with open views over the boulevard.', pin: [-37, 46.5, 18.7], view: { pos: [-15, 52, 44], tgt: [-37, 42, 18] } },
  { id: 'gym', name: 'Glass gym', text: 'Fully equipped fitness pavilion on the east roof, opening onto the sky deck.', pin: [37, 46.5, 18.7], view: { pos: [15, 52, 44], tgt: [37, 42, 18] } },
  { id: 'pergola', name: 'Pergola lounges', text: 'Rooftop lounges under walnut pergolas strung with lights, with daybeds and date palms.', pin: [37, 45.5, -16.5], view: { pos: [21, 53, -42], tgt: [37.5, 41, -12] } },
  { id: 'skydeck', name: 'Sky deck', text: 'Teak sun deck with loungers, umbrellas and planted edges above the courtyard.', pin: [-37, 43.5, -2], view: { pos: [-21, 53, -42], tgt: [-37.5, 41, -4] } },
  { id: 'lobby', name: 'Private lobby', text: 'Residents\u2019 arrival under the columned portico on the rear garden, with a triple-height atrium.', pin: [0, 9, -43], view: { pos: [22, 1.75, -87], tgt: [0, 16, -40] } },
  { id: 'retail', name: 'Boulevard caf\u00e9s', text: 'Arcaded ground floor of caf\u00e9s and boutiques along the boulevard.', pin: [-26, 8, 38], view: { pos: [-31, 1.7, 69.5], tgt: [2, 12, 34] } },
  { id: 'parking', name: 'Secure parking', text: 'Two basement levels (B1 and B2) with entry and exit ramps at the rear corners.', pin: [38, 8.5, -42], view: { pos: [60, 8, -88], tgt: [38, 4, -40] } },
];
