// "Gurun luas": an open desert of 6.4 by 6.4 km for fighting at long range. No building, road or river: gravel plains, long swells of ground
// to lie hull down behind, fields of dunes, dry valleys, table mountains as landmarks, boulders and dry scrub. The ground: terrain.js
// (desertHeight); the boulders and the scrub: openLayout in wild.js. Metres, x to the east, z to the south
export const WILD = true, DESERT = true, NAME = 'Gurun luas', SIZE = 6400, DECK_Y = 0;
export const P = p => p;
export const LOTS = [], ROADS = [], PATHS = [], AREAS = [], DECKS = [], FORDS = [], FIELDS = [];
// rocky table mountains: middle, radius, height. The middle of the map stays free, so that one can see and shoot from end to end
export const MASSIFS = [[-1750, -1500, 330, 120], [1900, -1250, 300, 105], [-2050, 1050, 280, 95], [1650, 1750, 340, 125], [120, -2250, 260, 100], [-350, 2300, 280, 110], [620, 760, 120, 46], [-760, -640, 130, 52]];
export const START = { free: [-900, 340], survival: [40, 60], menu: [-1180, 520], teams: [[-1150, 420], [1150, -420]],
  combat: [[[-900, 340], [900, -340]], [[-300, -1250], [260, 1300]], [[-1500, -250], [420, 260]], [[1500, 300], [-420, -120]], [[-1250, 1450], [150, -150]], [[1250, -1500], [-300, 420]]] };
