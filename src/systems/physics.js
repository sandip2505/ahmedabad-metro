export const PHYSICS_CONFIG = {
  emptyMassKg: 108000,         // 3-coach metro train empty mass (kg)
  avgPassengerKg: 68,          // average passenger weight (kg)
  rotaryInertiaFactor: 1.06,   // effective mass multiplier for rotating wheels/motors
  maxTractionForceN: 165000,   // max starting tractive effort (N)
  maxPowerW: 1650000,          // traction power cap (W) -> ~10 m/s base speed
  maxServiceBrakeForceN: 148000, // max service braking force (N)
  emergencyBrakeForceN: 225000,  // emergency braking force (N)
  parkingBrakeForceN: 190000,    // parking brake holding force (N)
  davisA_NPerTonne: 1.8,       // rolling resistance (N per tonne)
  davisB_NPerTonneMs: 0.035,   // mechanical/flange resistance (N per tonne per m/s)
  aeroDragCdA: 6.8,            // aerodynamic drag area (m^2)
  airDensity: 1.225,           // kg/m^3
  tunnelDragFactor: 1.45,      // increased aero drag in tunnels
  curveDragNPerTonne: 2.2,     // extra flange drag on curves
  gravity: 9.81,               // m/s^2
  maxOperatingSpeedMs: 80 / 3.6
};

export const MAX_NOTCH = 5;    // +1..+4, +5 = MAX
export const MIN_NOTCH = -5;   // -1..-4, -5 = B-MAX

export function computeTrainMassKg(paxCount, loadScale = 1) {
  const effectivePax = Math.max(0, paxCount) * loadScale;
  return PHYSICS_CONFIG.emptyMassKg + effectivePax * PHYSICS_CONFIG.avgPassengerKg;
}

export function computeStoppingDistance(v, massKg, gradeRad = 0, brakeRatio = 0.75) {
  if (v <= 0.05) return 0;
  const cfg = PHYSICS_CONFIG;
  const effMass = massKg * cfg.rotaryInertiaFactor;
  const brakeForce = cfg.maxServiceBrakeForceN * Math.max(0.2, brakeRatio);
  const gradeForce = -massKg * cfg.gravity * Math.sin(gradeRad);
  const avgAero = 0.25 * cfg.airDensity * cfg.aeroDragCdA * v * v;
  const roll = (massKg / 1000) * cfg.davisA_NPerTonne;
  const netDecel = Math.max(0.25, (brakeForce + avgAero + roll - gradeForce) / effMass);
  return (v * v) / (2 * netDecel);
}

export function stepPhysics({
  dt,
  v,
  trac,
  brk,
  notch,
  emg,
  parkBrk,
  locked,
  reverser,
  gradeRad,
  inTunnel,
  onCurve,
  atpBrake,
  massKg
}) {
  const cfg = PHYSICS_CONFIG;
  const effMass = massKg * cfg.rotaryInertiaFactor;
  const tonnes = massKg / 1000;

  // Target actuator levels from notch (-5..+5)
  const tTarget = notch > 0 && !emg && !locked ? notch / MAX_NOTCH : 0;
  const bTarget = notch < 0 ? Math.abs(notch) / Math.abs(MIN_NOTCH) : 0;

  // Gradual motor & brake response (time-based, frame-independent)
  const nextTrac = Math.max(0, Math.min(1, trac + Math.max(-2.6 * dt, Math.min(0.85 * dt, tTarget - trac))));
  const nextBrk = Math.max(0, Math.min(1, brk + Math.max(-2.4 * dt, Math.min(1.15 * dt, bTarget - brk))));

  // Tractive effort: constant force at low speed, constant power at higher speed
  const powerCapN = v > 0.5 ? cfg.maxPowerW / v : cfg.maxTractionForceN;
  const tractionForce = nextTrac * Math.min(cfg.maxTractionForceN, powerCapN);

  // Resistance forces (Davis equation + tunnel aero + curve flange)
  const rollingN = tonnes * (cfg.davisA_NPerTonne + cfg.davisB_NPerTonneMs * v);
  const aeroN = 0.5 * cfg.airDensity * cfg.aeroDragCdA * (inTunnel ? cfg.tunnelDragFactor : 1) * v * v;
  const curveN = onCurve && v > 0.1 ? tonnes * cfg.curveDragNPerTonne : 0;
  const resistForce = v > 0.01 ? rollingN + aeroN + curveN : 0;

  // Braking force (speed-dependent fade at high speed + ATP + emergency + parking)
  const speedFade = 1 - 0.12 * Math.min(1, v / cfg.maxOperatingSpeedMs);
  const serviceBrakeN = Math.max(nextBrk, atpBrake) * cfg.maxServiceBrakeForceN * speedFade;
  const emgBrakeN = emg ? cfg.emergencyBrakeForceN : 0;
  const parkBrakeN = parkBrk ? cfg.parkingBrakeForceN : 0;
  const totalBrakeN = serviceBrakeN + emgBrakeN + parkBrakeN;

  // Gradient force (positive gradeRad = uphill; opposes forward travel, assists reverse)
  const dirSign = reverser === -1 ? -1 : 1;
  const gradeForce = -massKg * cfg.gravity * Math.sin(gradeRad) * dirSign;

  let netForce = tractionForce + gradeForce - resistForce - (v > 0.01 ? totalBrakeN : 0);

  // Static friction / holding when stopped
  if (v <= 0.01 && (parkBrk || emg || totalBrakeN > Math.abs(tractionForce + gradeForce))) {
    if (tractionForce + gradeForce <= totalBrakeN + tonnes * cfg.davisA_NPerTonne) {
      netForce = 0;
    }
  }

  const accel = netForce / effMass;
  let nextV = v + accel * dt;

  // Prevent negative train speed (direction is handled by reverser)
  if (nextV < 0) nextV = 0;
  if (nextV > cfg.maxOperatingSpeedMs) nextV = cfg.maxOperatingSpeedMs;
  if (nextV < 0.03 && nextTrac < 0.05 && gradeForce <= resistForce) nextV = 0;
  if (parkBrk) nextV = 0;

  const actualAccel = dt > 0 ? (nextV - v) / dt : 0;
  const motorDemand = Math.min(100, Math.round((tractionForce / cfg.maxTractionForceN) * 100));

  return {
    v: nextV,
    trac: nextTrac,
    brk: nextBrk,
    accel: actualAccel,
    motorDemand,
    gradePct: Math.tan(gradeRad) * 100
  };
}
