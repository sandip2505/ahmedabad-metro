import assert from 'node:assert/strict';
import {
  CORRIDORS,
  STATION_MAP,
  findShortestRoute,
  getStationNeighbors
} from '../src/config/network.js';

// 1. Corridor station counts
assert.equal(CORRIDORS.blue.stations.length, 18, 'Blue Line must have 18 stations');
assert.equal(CORRIDORS.red.stations.length, 15, 'Red Line must have 15 stations');
assert.equal(CORRIDORS.yellow.stations.length, 21, 'Yellow Line must have 21 stations');
assert.equal(CORRIDORS.gift.stations.length, 3, 'GIFT City spur must have 3 stations');
console.log('PASS: All 4 corridor station counts verified');

// 2. Single-corridor routing
const ew = findShortestRoute('vastral-gam', 'thaltej-gam');
assert.equal(ew.stations.length, 18);
assert.equal(ew.interchanges.length, 0);

const ns = findShortestRoute('apmc', 'motera-stadium');
assert.equal(ns.stations.length, 15);
assert.equal(ns.interchanges.length, 0);

const p2 = findShortestRoute('motera-stadium', 'mahatma-mandir');
assert.equal(p2.stations.length, 21);
assert.equal(p2.interchanges.length, 0);

const gift = findShortestRoute('gnlu', 'gift-city');
assert.equal(gift.stations.length, 3);
assert.equal(gift.interchanges.length, 0);
console.log('PASS: Direct corridor routes verified');

// 3. Multi-corridor interchange routing
const crossEWtoNS = findShortestRoute('kalupur', 'paldi');
assert(crossEWtoNS.interchanges.some(i => i.station.id === 'old-high-court'), 'Kalupur -> Paldi must interchange at Old High Court');

const apmcToGift = findShortestRoute('apmc', 'gift-city');
assert(apmcToGift.stations[0].id === 'apmc' && apmcToGift.stations.at(-1).id === 'gift-city');
assert(apmcToGift.interchanges.some(i => i.station.id === 'gnlu'), 'APMC -> GIFT City must interchange at GNLU');
console.log('PASS: Multi-corridor interchange routing verified');

// 4. Same-station & invalid route rejection
assert.equal(findShortestRoute('apmc', 'apmc'), null, 'Same start/dest must return null');
assert.equal(findShortestRoute('unknown', 'apmc'), null, 'Unknown station must return null');
console.log('PASS: Invalid/same-station route rejection verified');

// 5. Interchange neighbor connectivity
const ohc = getStationNeighbors('old-high-court');
assert.equal(ohc.length, 4, 'Old High Court must have 4 neighbors (Blue E/W + Red N/S)');
const gnlu = getStationNeighbors('gnlu');
assert.equal(gnlu.length, 3, 'GNLU must have 3 neighbors (Yellow N/S + PDEU)');
assert.equal(STATION_MAP.get('kalupur').ug, true, 'Kalupur must be underground');
console.log('PASS: Interchange & station metadata verified');

console.log('All Ahmedabad Metro network tests passed!');
