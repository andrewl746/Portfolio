// The shapes of LynxSat's model: the cube on its stand, with the brass
// reaction wheel in its guard, its boards and its camera, and the model of a
// spent rocket stage it looks at. Lengths are in centimetres.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

/** Something that keeps graphics memory until it is disposed of. */
export type Held = { dispose(): void };

/** How far the rocket stage hangs from the cube's axis: near enough that the
 *  circle it hangs on fits the picture from every side. */
const RANGE = 34;
/** The height of the cube's camera. The stage hangs level with it. */
const EYE = 24.4;

/** Hangs the stage at an angle round the cube's axis, radians. */
export function hang(target: THREE.Object3D, angle: number) {
  target.position.set(Math.cos(angle) * RANGE, EYE, -Math.sin(angle) * RANGE);
}

function canvasTexture(size: number, draw: (g: CanvasRenderingContext2D, size: number) => void, srgb = true) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (!g) throw new Error("No 2D canvas to draw the model's textures on.");
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/**
 * Makes the model, a part at a time: `rest` pauses between two parts, so the
 * page stays free while it is made. `keep` is told of everything that will
 * need disposing of.
 */
export async function buildModel(rest: () => Promise<void>, keep: <T extends Held>(thing: T) => T) {
  const solarTex = keep(
    canvasTexture(512, (g, s) => {
      g.fillStyle = "#0a1834";
      g.fillRect(0, 0, s, s);
      const n = 4;
      const cw = s / n;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const x = i * cw + 4;
          const y = j * cw + 4;
          const w = cw - 8;
          const grd = g.createLinearGradient(x, y, x + w, y + w);
          grd.addColorStop(0, "#1a3a7a");
          grd.addColorStop(1, "#0b1f4a");
          g.fillStyle = grd;
          g.fillRect(x, y, w, w);
          g.strokeStyle = "rgba(170, 192, 235, 0.28)";
          g.lineWidth = 1;
          for (let k = 1; k < 6; k++) {
            g.beginPath();
            g.moveTo(x, y + (w * k) / 6);
            g.lineTo(x + w, y + (w * k) / 6);
            g.stroke();
          }
          g.strokeStyle = "rgba(214, 222, 238, 0.6)";
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(x + w / 3, y);
          g.lineTo(x + w / 3, y + w);
          g.moveTo(x + (2 * w) / 3, y);
          g.lineTo(x + (2 * w) / 3, y + w);
          g.stroke();
        }
      }
    }),
  );
  const foilTex = keep(
    canvasTexture(256, (g, s) => {
      // A fixed pattern, so the model looks the same on every visit.
      let seed = 7;
      const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
      g.fillStyle = "#808080";
      g.fillRect(0, 0, s, s);
      for (let i = 0; i < 900; i++) {
        const v = 90 + Math.floor(rand() * 90);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.beginPath();
        g.ellipse(rand() * s, rand() * s, 2 + rand() * 10, 1 + rand() * 4, rand() * Math.PI, 0, Math.PI * 2);
        g.fill();
      }
    }, false),
  );
  const floorAlpha = keep(
    canvasTexture(512, (g, s) => {
      const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      grd.addColorStop(0, "#ffffff");
      grd.addColorStop(0.55, "#5a5a5a");
      grd.addColorStop(1, "#000000");
      g.fillStyle = grd;
      g.fillRect(0, 0, s, s);
    }, false),
  );

  const M = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
  const MAT = {
    alu: M({ color: 0xb6bec9, metalness: 0.92, roughness: 0.3 }),
    deck: M({ color: 0x1c2129, metalness: 0.12, roughness: 0.62 }),
    graphite: M({ color: 0x2b3038, metalness: 0.35, roughness: 0.48 }),
    steel: M({ color: 0xd8dde4, metalness: 1, roughness: 0.16 }),
    darkMetal: M({ color: 0x2c2e33, metalness: 0.8, roughness: 0.36 }),
    brass: M({ color: 0xd4a853, metalness: 1, roughness: 0.26 }),
    copper: M({ color: 0xb9693b, metalness: 1, roughness: 0.34 }),
    pcbGreen: M({ color: 0x1e6b46, metalness: 0.1, roughness: 0.55 }),
    pcbBlue: M({ color: 0x1c2d66, metalness: 0.1, roughness: 0.5 }),
    pcbTeal: M({ color: 0x15617c, metalness: 0.1, roughness: 0.5 }),
    silver: M({ color: 0xc9ced6, metalness: 0.95, roughness: 0.28 }),
    terminal: M({ color: 0x2f8b4b, metalness: 0, roughness: 0.55 }),
    bank: M({ color: 0x17191d, metalness: 0.3, roughness: 0.38 }),
    base: M({ color: 0x252a31, metalness: 0.18, roughness: 0.78 }),
    black: M({ color: 0x0d0e11, metalness: 0.4, roughness: 0.34 }),
    ribbon: M({ color: 0xa8853f, metalness: 0.1, roughness: 0.65 }),
    lensGlass: M({ color: 0x1d2c55, metalness: 1, roughness: 0.05 }),
    ledOn: M({ color: 0xffe2c4, emissive: 0xffa25a, emissiveIntensity: 2.2, roughness: 0.3 }),
    guard: new THREE.MeshPhysicalMaterial({ color: 0xff8a3d, metalness: 0, roughness: 0.32, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }),
    clear: new THREE.MeshPhysicalMaterial({ color: 0xdfe8f5, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xa4b8d0, metalness: 0, roughness: 0.08, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.08 }),
    solar: new THREE.MeshPhysicalMaterial({ map: solarTex, metalness: 0.45, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.12 }),
    foam: M({ color: 0xb4622f, metalness: 0, roughness: 0.92, bumpMap: foilTex, bumpScale: 0.22 }),
    paf: M({ color: 0x3b3f47, metalness: 0.7, roughness: 0.42, side: THREE.DoubleSide }),
    nozzle: M({ color: 0x57463c, metalness: 0.9, roughness: 0.36, side: THREE.DoubleSide }),
    thread: new THREE.MeshBasicMaterial({ color: 0xcfd6e2, transparent: true, opacity: 0.5 }),
  };
  const mesh = (geom: THREE.BufferGeometry, mat: THREE.Material) => new THREE.Mesh(keep(geom), keep(mat));
  const rbox = (w: number, h: number, d: number, r = 0.15, s = 3) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, Math.min(w, h, d) / 2 - 0.001));
  const cyl = (rt: number, rb: number, h: number, seg = 48, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
  const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => {
    o.position.set(x, y, z);
    return o;
  };

  await rest();

  const scene = new THREE.Scene();
  const floor = mesh(new THREE.CircleGeometry(150, 96), M({ color: 0x1a2537, roughness: 0.95, metalness: 0, transparent: true, alphaMap: floorAlpha, depthWrite: false, opacity: 0.55 }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // --- The stand: a heavy base on three feet, and the fixed rod -----------------------
  const stand = new THREE.Group();
  scene.add(stand);
  [[0, -9.5], [8.2, 4.75], [-8.2, 4.75]].forEach(([x, z]) => stand.add(at(mesh(cyl(1.0, 1.15, 1.4, 32), MAT.brass), x, 0.7, z)));
  stand.add(at(mesh(rbox(26, 2.2, 26, 0.9, 4), MAT.base), 0, 2.5, 0));
  stand.add(at(mesh(cyl(1.5, 1.7, 1.4, 40), MAT.graphite), 0, 4.3, 0));
  stand.add(at(mesh(cyl(0.4, 0.4, 6.8, 32), MAT.steel), 0, 7.0, 0));
  stand.add(at(mesh(cyl(0.36, 0.36, 0.22, 32), MAT.darkMetal), 0, 10.51, 0));

  // --- The cube, which turns on the rod -----------------------------------------------
  const platform = new THREE.Group();
  scene.add(platform);
  const add = (o: THREE.Object3D) => platform.add(o);
  // Hub with two skate bearings, and the angle sensor over the rod's magnet.
  add(at(mesh(cyl(2.6, 2.6, 0.35, 48), MAT.graphite), 0, 7.45, 0));
  add(at(mesh(cyl(2.6, 2.6, 0.35, 48), MAT.graphite), 0, 11.0, 0));
  [90, 210, 330].forEach((a) => {
    const r = THREE.MathUtils.degToRad(a);
    add(at(mesh(rbox(0.55, 3.4, 0.55, 0.12), MAT.graphite), 2.15 * Math.cos(r), 9.2, 2.15 * Math.sin(r)));
  });
  [8.2, 10.0].forEach((y) => {
    add(at(mesh(cyl(1.12, 1.12, 0.7, 40), MAT.steel), 0, y, 0));
    add(at(mesh(cyl(0.64, 0.64, 0.74, 32), MAT.darkMetal), 0, y, 0));
  });
  add(at(mesh(new THREE.BoxGeometry(1.8, 0.12, 1.8), MAT.pcbBlue), 0, 10.73, 0));
  // Lower deck: the power bank on the axis.
  add(at(mesh(rbox(16.6, 0.4, 16.6, 0.15), MAT.deck), 0, 11.4, 0));
  add(at(mesh(rbox(9.8, 2.6, 6.6, 0.7, 4), MAT.bank), 0, 12.9, 0));
  for (let i = 0; i < 4; i++) add(at(mesh(new THREE.BoxGeometry(0.06, 0.16, 0.34), MAT.ledOn), 4.92, 13.5, -0.9 + i * 0.6));
  await rest();
  // Middle deck: the motor and the brass reaction wheel, inside its guard.
  add(at(mesh(rbox(16.6, 0.35, 16.6, 0.15), MAT.deck), 0, 14.9, 0));
  add(at(mesh(cyl(1.75, 1.75, 1.1, 40), MAT.darkMetal), 0, 15.62, 0));
  add(at(mesh(cyl(1.79, 1.79, 0.26, 40), MAT.copper), 0, 15.36, 0));
  const flywheel = new THREE.Group();
  flywheel.position.y = 16.75;
  add(flywheel);
  flywheel.add(mesh(cyl(3.75, 3.75, 0.5, 72), MAT.brass));
  const rim = mesh(new THREE.TorusGeometry(3.58, 0.42, 20, 96), MAT.brass); // 80 mm across
  rim.rotation.x = Math.PI / 2;
  flywheel.add(rim);
  flywheel.add(mesh(cyl(0.95, 0.95, 0.95, 32), MAT.darkMetal));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spoke = mesh(new THREE.BoxGeometry(2.3, 0.06, 0.2), MAT.darkMetal);
    spoke.position.set(Math.cos(a) * 2.25, 0.27, Math.sin(a) * 2.25);
    spoke.rotation.y = -a;
    flywheel.add(spoke);
  }
  flywheel.add(at(mesh(cyl(0.34, 0.34, 0.08, 20), MAT.ledOn), 2.8, 0.3, 0));
  // The guard: a square PETG frame 99.6 mm across with corner pillars and base
  // rails, four clear polycarbonate panes that slide into slots in the pillars,
  // and a PETG lid. Widths are true. Heights are squeezed by K to fit this
  // model's wheel bay, which is 41 mm tall where the real one is 52 mm.
  const GH = 4.98; // half the frame's width
  const GB = 15.075; // the middle deck's top
  const K = (19.2 - GB) / 5.2;
  const GT = GB + 4.6 * K; // the frame's top
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => add(at(mesh(new THREE.BoxGeometry(1.18, GT - GB, 1.18), MAT.guard), sx * (GH - 0.59), (GB + GT) / 2, sz * (GH - 0.59))));
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const bar = mesh(new THREE.BoxGeometry(0.68, K, 2 * GH - 2.36), MAT.guard);
    bar.position.set(Math.cos(a) * (GH - 0.34), GB + K / 2, Math.sin(a) * (GH - 0.34));
    bar.rotation.y = -a;
    add(bar);
    const pane = mesh(new THREE.BoxGeometry(0.16, 3.8 * K, 8.5), MAT.clear);
    pane.position.set(Math.cos(a) * 4.58, GB + 2.6 * K, Math.sin(a) * 4.58);
    pane.rotation.y = -a;
    add(pane);
  }
  add(at(mesh(new THREE.BoxGeometry(10, 0.2 * K, 10), MAT.guard), 0, GT + 0.1 * K, 0));
  await rest();
  // Upper deck: the Pi with its cooler, the Pico, the gyro, the motor driver, the power trigger, the Pi's 5 V supply, the camera.
  add(at(mesh(rbox(16.6, 0.4, 16.6, 0.15), MAT.deck), 0, 19.4, 0));
  add(at(mesh(new THREE.BoxGeometry(8.5, 0.16, 5.6), MAT.pcbGreen), 2.1, 20.18, -1.8));
  add(at(mesh(rbox(5.3, 0.9, 4.6, 0.12), MAT.black), 1.7, 20.72, -1.8));
  add(at(mesh(cyl(1.8, 1.8, 0.14, 40), MAT.darkMetal), 1.7, 21.24, -1.8));
  [[5.2, -4.2], [3.4, -4.2], [1.4, -4.2]].forEach(([x, z], i) => add(at(mesh(rbox(1.5, 1.45, 1.3, 0.08), MAT.silver), x + 0.4, 20.98, z - 0.15 - (i === 2 ? 0.2 : 0))));
  add(at(mesh(new THREE.BoxGeometry(5.1, 0.1, 2.1), MAT.pcbGreen), -4.4, 19.66, 4.0));
  add(at(mesh(rbox(1.1, 0.22, 1.1, 0.05), MAT.silver), -3.1, 19.8, 4.0));
  add(at(mesh(new THREE.BoxGeometry(2.5, 0.1, 1.8), MAT.pcbBlue), -1.4, 19.66, 0.8));
  add(at(mesh(new THREE.BoxGeometry(2.4, 0.1, 2.0), MAT.pcbTeal), -4.7, 19.66, -3.4));
  add(at(mesh(rbox(0.8, 0.7, 1.6, 0.06), MAT.terminal), -5.5, 20.05, -3.4));
  add(at(mesh(new THREE.BoxGeometry(2.0, 0.1, 1.6), MAT.pcbBlue), -4.0, 19.66, -5.9));
  add(at(mesh(new THREE.BoxGeometry(2.03, 0.1, 1.78), MAT.pcbBlue), 5.5, 19.66, 6.8));
  add(at(mesh(new THREE.BoxGeometry(0.7, 0.4, 0.7), MAT.black), 5.5, 19.91, 6.8));
  add(at(mesh(new THREE.BoxGeometry(2.03, 0.1, 2.54), MAT.pcbGreen), 5.5, 19.66, 4.4));
  add(at(mesh(new THREE.BoxGeometry(1.4, 0.7, 1.31), MAT.silver), 4.92, 20.06, 4.4));
  add(at(mesh(new THREE.BoxGeometry(0.12, 2.4, 2.5), MAT.pcbGreen), 7.74, EYE, 0));
  add(at(mesh(new THREE.BoxGeometry(0.5, 0.85, 0.85), MAT.black), 8.02, EYE, 0));
  const lens = mesh(cyl(0.42, 0.42, 0.9, 32), MAT.black);
  lens.rotation.z = Math.PI / 2;
  lens.position.set(8.6, EYE, 0);
  add(lens);
  const lensGlass = mesh(cyl(0.3, 0.3, 0.03, 32), MAT.lensGlass);
  lensGlass.rotation.z = Math.PI / 2;
  lensGlass.position.set(9.06, EYE, 0);
  add(lensGlass);
  add(at(mesh(new THREE.BoxGeometry(0.06, 4.4, 1.5), MAT.ribbon), 7.62, 21.95, 0));
  add(at(mesh(new THREE.BoxGeometry(4.6, 0.05, 1.5), MAT.ribbon), 5.35, 19.63, 0.4));
  // The LED pointer and its beam, which shows where the cube is looking.
  const led = mesh(cyl(0.34, 0.34, 0.4, 20), MAT.black);
  led.rotation.z = Math.PI / 2;
  led.position.set(8.3, 22.6, 0);
  add(led);
  add(at(mesh(new THREE.SphereGeometry(0.3, 24, 16), MAT.ledOn), 8.55, 22.6, 0));
  // As long as the stage is far (RANGE, less the pointer's place and the
  // stage's own half-width), so the beam ends at the stage.
  const beamH = 22;
  const beam = mesh(
    new THREE.ConeGeometry(2.6, beamH, 48, 1, true),
    new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(0xffa060) }, uH: { value: beamH }, uI: { value: 0.22 } },
      vertexShader: "varying float vY; void main() { vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform vec3 uColor; uniform float uH; uniform float uI; varying float vY; void main() { float k = clamp((vY + uH * 0.5) / uH, 0.0, 1.0); gl_FragColor = vec4(uColor, pow(k, 2.4) * uI); }",
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );
  beam.rotation.z = Math.PI / 2;
  beam.position.set(8.55 + beamH / 2, 22.6, 0);
  add(beam);
  await rest();
  // Frame rails.
  [[8, 8], [8, -8], [-8, 8], [-8, -8]].forEach(([x, z]) => add(at(mesh(rbox(1.0, 17, 1.0, 0.18), MAT.alu), x, 19.7, z)));
  [11.7, 27.7].forEach((y) => {
    add(at(mesh(rbox(15.0, 0.8, 0.8, 0.12), MAT.alu), 0, y, 8));
    add(at(mesh(rbox(15.0, 0.8, 0.8, 0.12), MAT.alu), 0, y, -8));
    add(at(mesh(rbox(0.8, 0.8, 15.0, 0.12), MAT.alu), 8, y, 0));
    add(at(mesh(rbox(0.8, 0.8, 15.0, 0.12), MAT.alu), -8, y, 0));
  });
  // Shell: clear side panels so the wheel stays in view, a silver plate round the camera, a solar top.
  [[15, 0.08, 0, 8.05], [15, 0.08, 0, -8.05], [0.08, 15, 8.05, 0], [0.08, 15, -8.05, 0]].forEach(([w, d, x, z]) => add(at(mesh(new THREE.BoxGeometry(w, 15.4, d), MAT.glass), x, 19.7, z)));
  add(at(mesh(rbox(15.8, 0.28, 15.8, 0.1), MAT.solar), 0, 28.3, 0));
  add(at(mesh(rbox(0.14, 5.8, 5.2, 0.06), MAT.silver), 8.2, 23.5, 0));
  await rest();
  // Solar wings on the two sides away from the camera.
  [1, -1].forEach((sgn) => {
    const g = new THREE.Group();
    g.position.set(0, 20.2, sgn * 8.5);
    if (sgn < 0) g.rotation.y = Math.PI;
    const arm = mesh(cyl(0.16, 0.16, 1.6, 12), MAT.silver);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0, 0, 0.8);
    g.add(arm);
    [5.1, 12.6].forEach((zc) => {
      g.add(at(mesh(new THREE.BoxGeometry(0.22, 8.4, 7.0), MAT.solar), 0, 0, zc));
      g.add(at(mesh(new THREE.BoxGeometry(0.3, 0.25, 7.2), MAT.silver), 0, 4.3, zc));
      g.add(at(mesh(new THREE.BoxGeometry(0.3, 0.25, 7.2), MAT.silver), 0, -4.3, zc));
    });
    g.add(at(mesh(new THREE.BoxGeometry(0.34, 7.6, 0.4), MAT.silver), 0, 0, 8.85));
    platform.add(g);
  });

  await rest();

  // --- The target: a 1:55 model of a spent rocket stage, hanging on a thread ------------
  const target = new THREE.Group();
  const stage = new THREE.Group();
  stage.add(at(mesh(cyl(3.65, 3.65, 9.4, 56), MAT.foam), 0, 1.2, 0));
  const dome = mesh(new THREE.SphereGeometry(3.65, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), MAT.foam);
  dome.scale.y = 0.42;
  dome.position.y = 5.9;
  stage.add(dome);
  stage.add(at(mesh(cyl(1.9, 3.2, 2.1, 48, true), MAT.paf), 0, 7.0, 0));
  const lip2 = mesh(new THREE.TorusGeometry(1.9, 0.12, 10, 48), MAT.silver);
  lip2.rotation.x = Math.PI / 2;
  lip2.position.y = 8.05;
  stage.add(lip2);
  stage.add(at(mesh(cyl(3.72, 3.72, 0.9, 56), MAT.paf), 0, -3.95, 0));
  stage.add(at(mesh(cyl(3.5, 1.4, 2.7, 48), MAT.darkMetal), 0, -5.75, 0));
  const bell = mesh(new THREE.LatheGeometry([[0.5, 0], [0.92, -0.9], [1.5, -2.2], [1.95, -3.4], [2.25, -4.6]].map(([r, y]) => new THREE.Vector2(r, y)), 48), MAT.nozzle);
  bell.position.y = -7.05;
  stage.add(bell);
  stage.rotation.z = 1.12; // it hangs nearly on its side
  const spinner = new THREE.Group();
  spinner.add(stage);
  target.add(spinner);
  target.add(at(mesh(cyl(0.05, 0.05, 60, 6), MAT.thread), 0, 34, 0));
  scene.add(target);

  return { scene, platform, flywheel, target, spinner };
}
