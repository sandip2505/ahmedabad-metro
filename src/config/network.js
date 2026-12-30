export const CORRIDORS = {
  blue: {
    id: 'blue',
    name: 'Phase-I East–West (Blue Line)',
    short: 'Blue Line',
    color: '#1d74e8',
    stations: [
      'vastral-gam', 'nirant-cross-road', 'vastral', 'rabari-colony', 'amraiwadi',
      'apparel-park', 'kankaria-east', 'kalupur', 'gheekanta', 'shahpur',
      'old-high-court', 'sp-stadium', 'commerce-six-road', 'gujarat-university',
      'gurukul-road', 'doordarshan-kendra', 'thaltej', 'thaltej-gam'
    ]
  },
  red: {
    id: 'red',
    name: 'Phase-I North–South (Red Line)',
    short: 'Red Line',
    color: '#e03c31',
    stations: [
      'apmc', 'jivraj-park', 'rajivnagar', 'shreyas', 'paldi',
      'gandhigram', 'old-high-court', 'usmanpura', 'vijaynagar', 'vadaj',
      'ranip', 'sabarmati-rly', 'aec', 'sabarmati', 'motera-stadium'
    ]
  },
  yellow: {
    id: 'yellow',
    name: 'Phase-II Gandhinagar Ext. (Yellow Line)',
    short: 'Yellow Line',
    color: '#eab308',
    stations: [
      'motera-stadium', 'koteshwar-road', 'vishwakarma-college', 'tapovan-circle',
      'narmada-canal', 'koba-circle', 'juna-koba', 'koba-gaam', 'gnlu',
      'raysan', 'randesan', 'dholakuva-circle', 'infocity', 'sector-1',
      'sector-10a', 'sachivalaya', 'akshardham', 'juna-sachivalaya',
      'sector-16', 'sector-24', 'mahatma-mandir'
    ]
  },
  gift: {
    id: 'gift',
    name: 'Phase-II GNLU–GIFT City Spur',
    short: 'GIFT City Line',
    color: '#14b8a6',
    stations: ['gnlu', 'pdeu', 'gift-city']
  }
};

// Geographically informed simplified coordinates (mx, my) on a 1000x820 SVG canvas
// Sabarmati River runs roughly N-S around x=470..520
const RAW_STATIONS = [
  // Blue Line (East to West)
  { id: 'vastral-gam', en: 'Vastral Gam', gu: 'વસ્ત્રાલ ગામ', mx: 930, my: 640, terminal: true },
  { id: 'nirant-cross-road', en: 'Nirant Cross Road', gu: 'નિરાંત ક્રોસ રોડ', mx: 880, my: 625 },
  { id: 'vastral', en: 'Vastral', gu: 'વસ્ત્રાલ', mx: 830, my: 610 },
  { id: 'rabari-colony', en: 'Rabari Colony', gu: 'રબારી કોલોની', mx: 780, my: 595 },
  { id: 'amraiwadi', en: 'Amraiwadi', gu: 'અમરાઈવાડી', mx: 730, my: 580 },
  { id: 'apparel-park', en: 'Apparel Park', gu: 'એપેરલ પાર્ક', mx: 680, my: 565 },
  { id: 'kankaria-east', en: 'Kankaria East', gu: 'કાંકરિયા પૂર્વ', mx: 635, my: 545, ug: true },
  { id: 'kalupur', en: 'Kalupur Railway Station', gu: 'કાલુપુર રેલ્વે સ્ટેશન', mx: 600, my: 510, ug: true, facilities: ['Indian Railways Interchange', 'Escalators', 'Elevators', 'AFC Gates'] },
  { id: 'gheekanta', en: 'Gheekanta', gu: 'ઘીકાંટા', mx: 555, my: 500, ug: true },
  { id: 'shahpur', en: 'Shahpur', gu: 'શાહપુર', mx: 510, my: 495, ug: true },
  { id: 'old-high-court', en: 'Old High Court', gu: 'જૂની હાઇ કોર્ટ', mx: 455, my: 500, interchange: true, facilities: ['Blue ↔ Red Interchange', 'Escalators', 'Elevators', 'AFC Gates'] },
  { id: 'sp-stadium', en: 'SP Stadium', gu: 'એસ પી સ્ટેડિયમ', mx: 405, my: 500 },
  { id: 'commerce-six-road', en: 'Commerce Six Road', gu: 'કોમર્સ છ રસ્તા', mx: 355, my: 492 },
  { id: 'gujarat-university', en: 'Gujarat University', gu: 'ગુજરાત યુનિવર્સિટી', mx: 305, my: 486 },
  { id: 'gurukul-road', en: 'Gurukul Road', gu: 'ગુરુકુળ રોડ', mx: 255, my: 480 },
  { id: 'doordarshan-kendra', en: 'Doordarshan Kendra', gu: 'દૂરદર્શન કેન્દ્ર', mx: 205, my: 472 },
  { id: 'thaltej', en: 'Thaltej', gu: 'થલતેજ', mx: 155, my: 465 },
  { id: 'thaltej-gam', en: 'Thaltej Gam', gu: 'થલતેજ ગામ', mx: 105, my: 458, terminal: true },

  // Red Line (South to North, sharing old-high-court)
  { id: 'apmc', en: 'APMC', gu: 'એ.પી.એમ.સી.', mx: 420, my: 745, terminal: true },
  { id: 'jivraj-park', en: 'Jivraj Park', gu: 'જીવરાજ પાર્ક', mx: 426, my: 705 },
  { id: 'rajivnagar', en: 'Rajivnagar', gu: 'રાજીવનગર', mx: 432, my: 665 },
  { id: 'shreyas', en: 'Shreyas', gu: 'શ્રેયસ', mx: 438, my: 625 },
  { id: 'paldi', en: 'Paldi', gu: 'પાલડી', mx: 444, my: 585 },
  { id: 'gandhigram', en: 'Gandhigram', gu: 'ગાંધીગ્રામ', mx: 450, my: 542 },
  { id: 'usmanpura', en: 'Usmanpura', gu: 'ઉસ્માનપુરા', mx: 458, my: 460 },
  { id: 'vijaynagar', en: 'Vijaynagar', gu: 'વિજયનગર', mx: 462, my: 425 },
  { id: 'vadaj', en: 'Vadaj', gu: 'વાડજ', mx: 468, my: 392 },
  { id: 'ranip', en: 'Ranip', gu: 'રાણીપ', mx: 475, my: 360 },
  { id: 'sabarmati-rly', en: 'Sabarmati Railway Station', gu: 'સાબરમતી રેલ્વે સ્ટેશન', mx: 482, my: 330, facilities: ['Near Indian Railways', 'Elevators', 'AFC Gates'] },
  { id: 'aec', en: 'AEC', gu: 'એ.ઈ.સી.', mx: 490, my: 302 },
  { id: 'sabarmati', en: 'Sabarmati', gu: 'સાબરમતી', mx: 498, my: 274 },
  { id: 'motera-stadium', en: 'Motera Stadium', gu: 'મોટેરા સ્ટેડિયમ', mx: 512, my: 245, interchange: true, facilities: ['Phase-I ↔ Phase-II Transition', 'Stadium Access', 'Elevators'] },

  // Phase-II North-South Extension (Motera Stadium -> Mahatma Mandir)
  { id: 'koteshwar-road', en: 'Koteshwar Road', gu: 'કોટેશ્વર રોડ', mx: 538, my: 222 },
  { id: 'vishwakarma-college', en: 'Vishwakarma College', gu: 'વિશ્વકર્મા કોલેજ', mx: 562, my: 202 },
  { id: 'tapovan-circle', en: 'Tapovan Circle', gu: 'તપોવન સર્કલ', mx: 586, my: 184 },
  { id: 'narmada-canal', en: 'Narmada Canal', gu: 'નર્મદા કેનાલ', mx: 610, my: 168 },
  { id: 'koba-circle', en: 'Koba Circle', gu: 'કોબા સર્કલ', mx: 635, my: 152 },
  { id: 'juna-koba', en: 'Juna Koba', gu: 'જૂના કોબા', mx: 658, my: 138 },
  { id: 'koba-gaam', en: 'Koba Gaam', gu: 'કોબા ગામ', mx: 682, my: 124 },
  { id: 'gnlu', en: 'GNLU', gu: 'જી.એન.એલ.યુ.', mx: 708, my: 112, interchange: true, facilities: ['Yellow ↔ GIFT City Spur Interchange', 'Elevators', 'AFC Gates'] },
  { id: 'raysan', en: 'Raysan', gu: 'રાયસણ', mx: 688, my: 94 },
  { id: 'randesan', en: 'Randesan', gu: 'રાંદેસણ', mx: 668, my: 78 },
  { id: 'dholakuva-circle', en: 'Dholakuva Circle', gu: 'ધોળાકુવા સર્કલ', mx: 646, my: 64 },
  { id: 'infocity', en: 'Infocity', gu: 'ઇન્ફોસિટી', mx: 622, my: 52 },
  { id: 'sector-1', en: 'Sector-1', gu: 'સેક્ટર-૧', mx: 598, my: 44 },
  { id: 'sector-10a', en: 'Sector-10A', gu: 'સેક્ટર-૧૦એ', mx: 572, my: 38 },
  { id: 'sachivalaya', en: 'Sachivalaya', gu: 'સચિવાલય', mx: 545, my: 34 },
  { id: 'akshardham', en: 'Akshardham', gu: 'અક્ષરધામ', mx: 518, my: 30 },
  { id: 'juna-sachivalaya', en: 'Juna Sachivalaya', gu: 'જૂના સચિવાલય', mx: 490, my: 28 },
  { id: 'sector-16', en: 'Sector-16', gu: 'સેક્ટર-૧૬', mx: 462, my: 26 },
  { id: 'sector-24', en: 'Sector-24', gu: 'સેક્ટર-૨૪', mx: 432, my: 24 },
  { id: 'mahatma-mandir', en: 'Mahatma Mandir', gu: 'મહાત્મા મંદિર', mx: 400, my: 24, terminal: true },

  // Phase-II GNLU - GIFT City Spur
  { id: 'pdeu', en: 'PDEU', gu: 'પી.ડી.ઈ.યુ.', mx: 765, my: 112 },
  { id: 'gift-city', en: 'GIFT City', gu: 'ગિફ્ટ સિટી', mx: 825, my: 112, terminal: true }
];

export const STATION_MAP = new Map();
export const NETWORK_STATIONS = RAW_STATIONS.map(st => {
  const corridors = Object.values(CORRIDORS)
    .filter(c => c.stations.includes(st.id))
    .map(c => c.id);
  const full = {
    ug: false,
    interchange: corridors.length > 1,
    terminal: false,
    facilities: st.ug
      ? ['Underground Concourse', 'Escalators', 'Elevators', 'AFC Gates']
      : ['Elevated Platform', 'Escalators', 'Elevators', 'AFC Gates'],
    ...st,
    corridors
  };
  STATION_MAP.set(full.id, full);
  return full;
});

// Build adjacency graph from verified corridors
export const ADJACENCY = new Map();
for (const st of NETWORK_STATIONS) ADJACENCY.set(st.id, []);

for (const c of Object.values(CORRIDORS)) {
  for (let i = 0; i < c.stations.length - 1; i++) {
    const a = c.stations[i];
    const b = c.stations[i + 1];
    ADJACENCY.get(a).push({ to: b, corridor: c.id });
    ADJACENCY.get(b).push({ to: a, corridor: c.id });
  }
}

export function findShortestRoute(fromId, toId) {
  if (!fromId || !toId || fromId === toId) return null;
  if (!STATION_MAP.has(fromId) || !STATION_MAP.has(toId)) return null;

  const queue = [[fromId, null, [fromId], []]];
  const visited = new Set([fromId]);

  while (queue.length) {
    const [cur, prevCorr, path, corrs] = queue.shift();
    if (cur === toId) {
      const stations = path.map(id => STATION_MAP.get(id));
      const interchanges = [];
      for (let i = 1; i < corrs.length; i++) {
        if (corrs[i] !== corrs[i - 1]) {
          interchanges.push({
            station: stations[i],
            from: corrs[i - 1],
            to: corrs[i]
          });
        }
      }
      // Approximate simulated distance (~1.1 km average inter-station) & duration
      const totalDistanceKm = +((stations.length - 1) * 1.12).toFixed(1);
      const estMinutes = Math.max(2, Math.round((stations.length - 1) * 1.85 + interchanges.length * 2));
      return { stations, corrs, interchanges, totalDistanceKm, estMinutes };
    }

    // Prefer staying on the same corridor if equal hop count
    const neighbors = [...ADJACENCY.get(cur)].sort((a, b) =>
      (a.corridor === prevCorr ? 0 : 1) - (b.corridor === prevCorr ? 0 : 1)
    );
    for (const edge of neighbors) {
      if (!visited.has(edge.to)) {
        visited.add(edge.to);
        queue.push([edge.to, edge.corridor, [...path, edge.to], [...corrs, edge.corridor]]);
      }
    }
  }
  return null;
}

export function getStationNeighbors(id) {
  const edges = ADJACENCY.get(id) || [];
  return edges.map(e => ({
    station: STATION_MAP.get(e.to),
    corridor: CORRIDORS[e.corridor]
  }));
}
