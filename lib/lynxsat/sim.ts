// LynxSat's simulation: the cube turning on its bearing, the reaction wheel
// inside it, the controller that keeps the cube's camera on the space junk
// (a model of a spent rocket stage), and where that hangs from one moment to
// the next. The numbers are the testbed's design values, in SI units: angles
// in radians, times in seconds.
//
// Every time here is the simulation's own, so a model that was out of sight
// picks up where it was.

/** The cube's and the wheel's moments of inertia, the most torque the motor
 *  gives, the bearing's friction (the part that grows with speed, and the
 *  part that doesn't), the wheel's top speed, and the controller: its two
 *  gains, the most error it acts on, the turn rate it holds the cube under
 *  and the band over which it eases off toward that rate. */
const P = { Jp: 0.004, Jw: 0.0001, tauMax: 0.03, b: 2.5e-4, coul: 4e-5, wMax: 157, Kp: 0.036, Kd: 0.0216, eLim: 0.6, rateMax: 1.0, rateBand: 0.3 };

const RAD = Math.PI / 180;
/** An angle brought into -pi to pi. */
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// --- Where the space junk hangs -------------------------------------------------------
// It rests 2 s, then swings to its next place: 26 to 70 degrees in 0.9 to
// 1.4 s, at up to about 90 degrees a second, starting and stopping gently (a
// minimum-jerk curve), over 96 degrees on the cube's right as first seen (70
// one side of straight out to 26 the other).
/** Its places in turn, in degrees round the cube's axis. */
const PLACES = [6, -52, 18, -24, -70, 0, 26, -40];
const REST = 2;
/** One rest and the swing after it: when it starts, how long the swing takes,
 *  and the angles it goes from and to. */
type Leg = { start: number; move: number; a: number; b: number };
const LEGS: Leg[] = [];
/** How long it takes to go round all its places, s. */
const LAP = PLACES.reduce((start, deg, i) => {
  const next = PLACES[(i + 1) % PLACES.length];
  const move = 0.55 + Math.abs(next - deg) / 80;
  LEGS.push({ start, move, a: deg * RAD, b: next * RAD });
  return start + (REST + move);
}, 0);

/** Where the junk is, and how fast it is moving, at time t: so the drawing
 *  and the controller always agree. */
function junkAt(t: number): [angle: number, rate: number] {
  const u = ((t % LAP) + LAP) % LAP;
  for (const L of LEGS) {
    if (u >= L.start + REST + L.move) continue;
    const m = u - L.start - REST;
    if (m <= 0) return [L.a, 0];
    const s = m / L.move;
    return [L.a + (L.b - L.a) * (10 * s ** 3 - 15 * s ** 4 + 6 * s ** 5), ((L.b - L.a) * (30 * s ** 2 - 60 * s ** 3 + 30 * s ** 4)) / L.move];
  }
  return [LEGS[0].a, 0];
}
export const junk = (t: number) => junkAt(t)[0];
const junkRate = (t: number) => junkAt(t)[1];

// --- The demo -------------------------------------------------------------------------
/** A push is the cube's own: the wheel is driven flat out for a quarter of a
 *  second, so the cube turns one way, always the same way, and the wheel the
 *  other. Nothing is added from outside, so however many pushes come, the
 *  controller can always stop the cube and turn it back to the junk. Pushes
 *  close together run into one, until the wheel reaches its limit. */
const PULSE = 0.25;
/** While the cube follows the junk the bearing takes the wheel's spin back, a
 *  little at a time (8 rad/s each second; a simplification: the reaction is
 *  not shown on the cube). Without it, spin lost to friction while the cube
 *  coasts with the controller off would leave the wheel near its limit. */
const UNLOAD = 8;

/** What the demo is doing, for the line that says so: holding the junk in
 *  view, turning back to it, standing with the controller off, or coasting. */
export type Line = "hold" | "back" | "still" | "coast";

export function createSim() {
  /** The clock, the cube's angle and turn rate, the wheel's speed, the
   *  motor's torque, and when the push in hand ends. */
  const S = { t: 0, theta: junk(0), omega: junkRate(0), wheel: 0, tau: 0, pulseUntil: -1 };
  /** `on` is the controller. `back` is set from a push, or from the
   *  controller coming on, until the cube is settled on the junk again.
   *  `engaged` is set once the demo has been used: with reduced motion the
   *  model stands still until then. */
  const demo = { on: true, back: false, settledAt: -1, pushedAt: -9, switchedAt: -9, engaged: false };

  const settled = () => Math.abs(wrap(junk(S.t) - S.theta)) < 2 * RAD && Math.abs(S.omega - junkRate(S.t)) < 0.05;

  /** Moves everything on by h seconds. */
  function step(h: number) {
    S.t += h;
    const ref = junk(S.t);
    const refw = junkRate(S.t);
    let tau = 0;
    let unload = 0;
    if (S.t < S.pulseUntil) {
      tau = -P.tauMax;
    } else if (demo.on) {
      // The textbook controller with the junk's own speed fed forward, so it
      // does not lag the moving junk: a clamped error and a rate limit.
      const law = (e: number) => {
        let want = clamp(P.Kp * clamp(e, -P.eLim, P.eLim) + P.Kd * (refw - S.omega), -P.tauMax, P.tauMax);
        want *= clamp((P.rateMax - Math.sign(want) * (S.omega - refw)) / P.rateBand, 0, 1);
        return -want;
      };
      const e = wrap(ref - S.theta);
      tau = law(e);
      // If the short way round needs the wheel past its limit, the long way.
      const blocked = (t: number) => (S.wheel >= P.wMax && t > 0) || (S.wheel <= -P.wMax && t < 0);
      if (blocked(tau) && Math.abs(S.omega - refw) < 0.3) tau = law(e - 2 * Math.PI * Math.sign(e));
      if (Math.abs(e) < 3 * RAD && Math.abs(S.omega - refw) < 0.08) unload = -Math.sign(S.wheel) * Math.min(Math.abs(S.wheel), UNLOAD * h);
      if (demo.back) {
        if (!settled()) demo.settledAt = -1;
        else if (demo.settledAt < 0) demo.settledAt = S.t;
        else if (S.t - demo.settledAt > 0.4) demo.back = false;
      }
    }
    if ((S.wheel >= P.wMax && tau > 0) || (S.wheel <= -P.wMax && tau < 0)) tau = 0;
    S.tau = tau;
    let fr = P.b * S.omega;
    if (Math.abs(S.omega) > 1e-4) fr += P.coul * Math.sign(S.omega);
    const accP = (-S.tau - fr) / P.Jp;
    S.omega += accP * h;
    S.theta += S.omega * h;
    S.wheel += (S.tau / P.Jw - accP) * h + unload;
  }

  /** Always the same way. A push while one is still going makes it longer. */
  function push() {
    S.pulseUntil = Math.max(S.pulseUntil, S.t) + PULSE;
    demo.pushedAt = S.t;
    if (demo.on) {
      demo.back = true;
      demo.settledAt = -1;
    }
  }

  function setController(on: boolean) {
    if (on === demo.on) return;
    demo.on = on;
    demo.switchedAt = S.t;
    demo.back = on && !settled();
    demo.settledAt = -1;
  }

  const line = (): Line => {
    if (demo.on) return demo.back ? "back" : "hold";
    return Math.abs(S.omega) > 0.05 ? "coast" : "still";
  };

  return { S, demo, step, push, setController, line };
}
