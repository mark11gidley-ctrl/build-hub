// RAZEWIRE jobs. Each job places its buildings around the yard; the truck starts at the origin facing +z.
import { makeBuilding } from './build.js';

export const JOBS = [
  {
    id: 'kiosk', name: 'KIOSK ROW', brief: 'Three dead food stalls. Swing the ball through them.', time: 90, target: .7, charges: 0,
    setup(add) {
      add(makeBuilding({ x: -8, z: 18, nx: 2, nz: 1, nf: 1, style: 'kiosk', seed: 11, sign: true }), { name: 'Stall A', target: true });
      add(makeBuilding({ x: 0, z: 20, nx: 2, nz: 1, nf: 1, style: 'kiosk', seed: 12, sign: true }), { name: 'Stall B', target: true });
      add(makeBuilding({ x: 8, z: 18, nx: 2, nz: 1, nf: 1, style: 'kiosk', seed: 13, sign: true }), { name: 'Stall C', target: true });
    },
  },
  {
    id: 'stack', name: 'STACK SIX', brief: 'Drop the six-floor block. Leave the noodle bar standing.', time: 150, target: .75, charges: 4,
    setup(add) {
      add(makeBuilding({ x: 0, z: 22, nx: 2, nz: 2, nf: 6, style: 'office', seed: 21 }), { name: 'Stack Six', target: true });
      add(makeBuilding({ x: 13, z: 20, nx: 1, nz: 1, nf: 1, style: 'noodle', seed: 22 }), { name: 'Noodle bar', protected: true });
    },
  },
  {
    id: 'rust', name: 'RUST YARD', brief: 'Flatten the old warehouse and the water tower.', time: 150, target: .75, charges: 2,
    setup(add) {
      add(makeBuilding({ x: -2, z: 22, nx: 3, nz: 2, nf: 2, style: 'steel', seed: 31, floorH: 4.2, bay: 3.6 }), { name: 'Warehouse', target: true });
      add(makeBuilding({ x: 13, z: 14, style: 'tower', seed: 32, neon: 0x7cff5a }), { name: 'Water tower', target: true });
    },
  },
  {
    id: 'needle', name: 'GLASS NEEDLE', brief: 'Nine floors of glass and steel. Find the floor that holds it up.', time: 180, target: .7, charges: 3,
    setup(add) {
      add(makeBuilding({ x: 0, z: 22, nx: 2, nz: 2, nf: 9, style: 'spire', seed: 41 }), { name: 'Glass Needle', target: true, sf: 1.7 });
    },
  },
  {
    id: 'domino', name: 'DOMINO ROW', brief: 'Four skinny towers in a line. Two charges. Make them fall into each other.', time: 120, target: .7, charges: 2,
    setup(add) {
      for (let i = 0; i < 4; i++) add(makeBuilding({ x: -9 + i * 6, z: 20, nx: 1, nz: 1, nf: 5, style: 'brick', seed: 51 + i, bay: 3.4, sign: i === 3 }), { name: 'Tower ' + (i + 1), target: true, sf: 1.6 });
    },
  },
  {
    id: 'block', name: 'THE BLOCK', brief: 'Clear the whole lot. Spare the noodle bar.', time: 240, target: .7, charges: 6,
    setup(add) {
      add(makeBuilding({ x: -12, z: 22, nx: 2, nz: 2, nf: 4, style: 'brick', seed: 61 }), { name: 'Walk-up', target: true });
      add(makeBuilding({ x: 2, z: 26, nx: 2, nz: 2, nf: 7, style: 'office', seed: 62 }), { name: 'Office', target: true });
      add(makeBuilding({ x: 15, z: 22, nx: 2, nz: 1, nf: 2, style: 'steel', seed: 63, floorH: 4 }), { name: 'Garage', target: true });
      add(makeBuilding({ x: -4, z: 12, nx: 2, nz: 1, nf: 1, style: 'kiosk', seed: 64 }), { name: 'Stall', target: true });
      add(makeBuilding({ x: 13, z: 9, nx: 1, nz: 1, nf: 1, style: 'noodle', seed: 65 }), { name: 'Noodle bar', protected: true });
    },
  },
];

export const FREE = {
  id: 'free', name: 'FREE PLAY', brief: 'No clock, no client. Break whatever you want.', time: 0, target: 0, charges: 99,
  setup(add) {
    add(makeBuilding({ x: -13, z: 24, nx: 2, nz: 2, nf: 5, style: 'brick', seed: 71 }), { name: 'Walk-up', target: true });
    add(makeBuilding({ x: 3, z: 28, nx: 2, nz: 2, nf: 8, style: 'spire', seed: 72 }), { name: 'Spire', target: true });
    add(makeBuilding({ x: 17, z: 20, nx: 2, nz: 2, nf: 2, style: 'steel', seed: 73, floorH: 4 }), { name: 'Garage', target: true });
    add(makeBuilding({ x: -6, z: 12, nx: 2, nz: 1, nf: 1, style: 'kiosk', seed: 74 }), { name: 'Stall', target: true });
    add(makeBuilding({ x: 17, z: 6, style: 'tower', seed: 75 }), { name: 'Water tower', target: true });
  },
};

// stars: 1 for the target, 2 for target + 15 points, 3 for 98%
export function starsFor(job, pct) {
  if (pct < job.target) return 0;
  return pct >= .98 ? 3 : pct >= Math.min(.97, job.target + .15) ? 2 : 1;
}
