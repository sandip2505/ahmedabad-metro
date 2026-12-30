import assert from 'node:assert/strict';
import {
  PHYSICS_CONFIG,
  computeStoppingDistance,
  computeTrainMassKg,
  stepPhysics
} from '../src/systems/physics.js';

function runSim(steps, init, perStep = () => ({})) {
  let state = {
    v: 0,
    trac: 0,
    brk: 0,
    notch: 0,
    emg: false,
    parkBrk: false,
    locked: false,
    reverser: 1,
    gradeRad: 0,
    inTunnel: false,
    onCurve: false,
    atpBrake: 0,
    massKg: computeTrainMassKg(40, 1),
    ...init
  };
  let s = 0;
  const dt = 1 / 60;
  for (let i = 0; i < steps; i++) {
    const patch = perStep(i, state);
    Object.assign(state, patch);
    const res = stepPhysics({ dt, ...state });
    state.v = res.v;
    state.trac = res.trac;
    state.brk = res.brk;
    state.accel = res.accel;
    state.motorDemand = res.motorDemand;
    s += state.v * dt;
  }
  return { ...state, s };
}

// 1. Acceleration from standstill
{
  const res = runSim(300, { notch: 5 });
  assert(res.v > 5.5, `Expected v > 5.5 m/s after 5s MAX traction, got ${res.v}`);
  assert(res.accel > 0, 'Expected positive acceleration');
  console.log('PASS 1: Acceleration from standstill');
}

// 2. Cruising / max operating speed cap
{
  const res = runSim(3600, { notch: 5 });
  assert(Math.abs(res.v - PHYSICS_CONFIG.maxOperatingSpeedMs) < 0.05, 'Expected train to cap at maxOperatingSpeedMs');
  console.log('PASS 2: Cruising at max operating speed');
}

// 3. Coasting (gradual deceleration on level track)
{
  const res = runSim(600, { v: 18, notch: 0 });
  assert(res.v < 18 && res.v > 12, `Expected gradual coasting decay, got ${res.v}`);
  console.log('PASS 3: Coasting');
}

// 4. Gradual braking (B1 vs B4)
{
  const b1 = runSim(240, { v: 18, notch: -1, brk: 0.2 });
  const b4 = runSim(240, { v: 18, notch: -4, brk: 0.8 });
  assert(b4.v < b1.v, 'Expected B4 to decelerate faster than B1');
  console.log('PASS 4: Gradual braking');
}

// 5. Emergency braking (faster than service brake, stops cleanly at >= 0)
{
  const svc = runSim(480, { v: 20, notch: -3 });
  const emg = runSim(480, { v: 20, notch: -5, emg: true });
  assert(emg.s < svc.s, 'Expected emergency brake to stop in shorter distance');
  assert(emg.v === 0, 'Expected emergency brake to stop completely within 8s from 20 m/s');
  console.log('PASS 5: Emergency braking');
}

// 6. Overspeed / ATP braking
{
  const res = runSim(420, { v: 21, notch: 0, atpBrake: 0.9 });
  assert(res.v < 15, `Expected ATP brake to reduce overspeed, got ${res.v}`);
  console.log('PASS 6: Overspeed ATP braking');
}

// 7. Uphill gradient slows coasting train more than level
{
  const level = runSim(300, { v: 15, notch: 0, gradeRad: 0 });
  const uphill = runSim(300, { v: 15, notch: 0, gradeRad: 0.03 });
  assert(uphill.v < level.v, 'Expected uphill gradient to slow train more than level');
  console.log('PASS 7: Uphill gradient');
}

// 8. Downhill gradient accelerates coasting train
{
  const downhill = runSim(300, { v: 10, notch: 0, gradeRad: -0.03 });
  assert(downhill.v > 10, 'Expected downhill gradient to accelerate coasting train');
  console.log('PASS 8: Downhill gradient');
}

// 9. Heavy passenger load reduces acceleration & increases stopping distance
{
  const lightMass = computeTrainMassKg(20, 0.45);
  const heavyMass = computeTrainMassKg(180, 1.8);
  const light = runSim(300, { notch: 4, massKg: lightMass });
  const heavy = runSim(300, { notch: 4, massKg: heavyMass });
  assert(heavy.v < light.v, 'Expected heavier passenger load to accelerate slower');
  const dLight = computeStoppingDistance(18, lightMass, 0, 0.75);
  const dHeavy = computeStoppingDistance(18, heavyMass, 0, 0.75);
  assert(dHeavy > dLight, 'Expected heavier passenger load to require longer stopping distance');
  console.log('PASS 9: Heavy passenger load');
}

// 10. Accurate station stopping distance estimate
{
  const massKg = computeTrainMassKg(60, 1);
  const est = computeStoppingDistance(16, massKg, 0, 0.75);
  const sim = runSim(1200, { v: 16, notch: -4, brk: 0.8, massKg });
  assert(Math.abs(est - sim.s) < 35 && sim.v === 0, `Stopping estimate ${est.toFixed(1)}m vs actual ${sim.s.toFixed(1)}m`);
  console.log('PASS 10: Station stopping distance');
}

// 11. Prevent negative train speed when braking at standstill
{
  const res = runSim(120, { v: 1, notch: -5, emg: true });
  assert(res.v === 0, 'Speed must never go negative');
  console.log('PASS 11: Non-negative speed guard');
}

// 12. Parking brake holds train on gradient
{
  const res = runSim(180, { v: 0, parkBrk: true, gradeRad: -0.04, notch: 5 });
  assert(res.v === 0 && res.s === 0, 'Parking brake must hold train at standstill');
  console.log('PASS 12: Parking brake hold / reset state');
}

console.log('All 12 physics scenarios passed!');
