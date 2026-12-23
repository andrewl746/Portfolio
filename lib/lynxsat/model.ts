// The shapes of LynxSat's model: the cube on its stand as its CAD draws them,
// in the colours they print in (grey and black PLA, black PETG), with the
// reaction wheel in its guard and the solar wings in their printed mounts, and
// the model of a spent rocket stage it looks at. Lengths are in centimetres.
import * as THREE from "three";

/** Something that keeps graphics memory until it is disposed of. */
export type Held = { dispose(): void };

/** How far the rocket stage hangs from the cube's axis: near enough that the
 *  circle it hangs on fits the picture from every side. */
const RANGE = 34;
/** The height the stage hangs at, a little under the cube's camera, whose
 *  lens is 26.1 cm up. */
const EYE = 24.4;

/** Hangs the stage at an angle round the cube's axis, radians. */
export function hang(target: THREE.Object3D, angle: number) {
  target.position.set(Math.cos(angle) * RANGE, EYE, -Math.sin(angle) * RANGE);
}

function canvasTexture(size: number, draw: (g: CanvasRenderingContext2D, size: number) => void, srgb = true, height = size) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = height;
  // Drawn without the graphics chip, which would hold the whole screen up for
  // the first go at each kind of shading.
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) throw new Error("No 2D canvas to draw the model's textures on.");
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** One of the CAD's parts, as /lynxsat/model.bin keeps it. */
type Part = { mat: string; group: "fixed" | "platform" | "wheel"; position: Float32Array; normal: Float32Array; index: Uint16Array };

/**
 * Fetches the CAD's parts. The file is gzipped before it is served, so it
 * arrives as it was written whatever the server does: "LXS1", the header's
 * length, the header (JSON), then each part's positions (int16 steps from the
 * vertex before, in hundredths of a millimetre), normals (int8, times 127) and
 * triangle corners (int16 steps from the corner before), each padded to 4 bytes.
 */
export async function loadParts(): Promise<Part[]> {
  if (typeof DecompressionStream === "undefined") throw new Error("This browser can't unpack LynxSat's model.");
  const res = await fetch("/lynxsat/model.bin");
  if (!res.ok || !res.body) throw new Error(`LynxSat's model file answered ${res.status}.`);
  const buf = await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const bytes = new Uint8Array(buf);
  if (new TextDecoder().decode(bytes.subarray(0, 4)) !== "LXS1") throw new Error("LynxSat's model file is not one this page reads.");
  const length = new DataView(buf).getUint32(4, true);
  const head: { parts: { mat: string; group: Part["group"]; v: number; i: number }[] } = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + length)));
  let at = 8 + length;
  const take = <T>(make: (offset: number) => T, size: number) => {
    const out = make(at);
    at += Math.ceil(size / 4) * 4;
    return out;
  };
  return head.parts.map(({ mat, group, v, i }) => {
    const steps = take((o) => new Int16Array(buf, o, 3 * v), 6 * v);
    const packed = take((o) => new Int8Array(buf, o, 3 * v), 3 * v);
    const turns = take((o) => new Int16Array(buf, o, i), 2 * i);
    const position = new Float32Array(3 * v);
    const sum = [0, 0, 0];
    for (let k = 0; k < 3 * v; k++) {
      sum[k % 3] = ((sum[k % 3] + steps[k]) << 16) >> 16;
      position[k] = sum[k % 3] / 100;
    }
    const normal = Float32Array.from(packed, (n) => n / 127);
    const index = new Uint16Array(i);
    let corner = 0;
    for (let k = 0; k < i; k++) index[k] = corner = (corner + turns[k]) & 0xffff;
    return { mat, group, position, normal, index };
  });
}

/** Several parts as one. */
function joined(parts: Part[]) {
  if (parts.length === 1) return parts[0];
  const count = (of: "position" | "normal" | "index") => parts.reduce((sum, part) => sum + part[of].length, 0);
  const position = new Float32Array(count("position"));
  const normal = new Float32Array(count("normal"));
  const index = position.length / 3 > 65535 ? new Uint32Array(count("index")) : new Uint16Array(count("index"));
  let v = 0;
  let i = 0;
  for (const part of parts) {
    position.set(part.position, v);
    normal.set(part.normal, v);
    for (const corner of part.index) index[i++] = corner + v / 3;
    v += part.position.length;
  }
  return { position, normal, index };
}

/**
 * Makes the model, a part at a time: `rest` pauses between two parts, so the
 * page stays free while it is made. `keep` is told of everything that will
 * need disposing of.
 */
export async function buildModel(rest: () => Promise<void>, keep: <T extends Held>(thing: T) => T, loading = loadParts()) {
  // The CAD's parts download while the textures are drawn. A failure is
  // thrown where they are waited for.
  loading.catch(() => {});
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
      // It levels off at both ends, so no edge shows where it stops.
      for (let i = 0; i <= 16; i++) {
        const lit = Math.round(255 * (1 - (i / 16) ** 2) ** 2);
        grd.addColorStop(i / 16, `rgb(${lit}, ${lit}, ${lit})`);
      }
      g.fillStyle = grd;
      g.fillRect(0, 0, s, s);
    }, false),
  );

  // The wings' print, 5 px to the millimetre: two 70 mm panels of cells with a
  // 5 mm dark gap. On a box's x faces u runs along z and v along y.
  const W = { yin: 93, len: 145, panel: 70, gap: 5, h: 84, t: 4.8, z: 206.1, pinY: 99, pinZ: 223.1, arm: 5.5 };
  const cellTex = keep(
    canvasTexture(
      W.h * 5,
      (g) => {
        const s = 5;
        const m = 2;
        const cu = (W.h - 2 * m) / 5;
        const cv = (W.panel - 2 * m) / 4;
        g.fillStyle = "#1d1f23";
        g.fillRect(0, 0, W.h * s, W.len * s);
        for (const v0 of [0, W.panel + W.gap]) {
          g.fillStyle = "#c9ccd1";
          g.fillRect(0, v0 * s, W.h * s, W.panel * s);
          for (let i = 0; i < 5; i++) {
            for (let j = 0; j < 4; j++) {
              const x = (m + i * cu + 0.6) * s;
              const y = (v0 + m + j * cv + 0.6) * s;
              const w = (cu - 1.2) * s;
              const h = (cv - 1.2) * s;
              const grd = g.createLinearGradient(x, y, x + w, y + h);
              grd.addColorStop(0, "#24427f");
              grd.addColorStop(1, "#0f2350");
              g.fillStyle = grd;
              g.fillRect(x, y, w, h);
              g.strokeStyle = "rgba(190, 205, 235, 0.3)";
              g.lineWidth = 1;
              for (let k = 1; k < 8; k++) {
                g.beginPath();
                g.moveTo(x, y + (h * k) / 8);
                g.lineTo(x + w, y + (h * k) / 8);
                g.stroke();
              }
              g.strokeStyle = "rgba(220, 228, 240, 0.75)";
              g.lineWidth = 2.5;
              for (const f of [1 / 3, 2 / 3]) {
                g.beginPath();
                g.moveTo(x + w * f, y);
                g.lineTo(x + w * f, y + h);
                g.stroke();
              }
            }
          }
        }
      },
      true,
      W.len * 5,
    ),
  );

  // How much of the room's reflections (testbed.ts) the model takes: little,
  // since it stands in the dark of the page with a lamp of its own.
  const ROOM = 0.42;
  const M = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ envMapIntensity: ROOM, ...o });
  const MAT = {
    darkMetal: M({ color: 0x2c2e33, metalness: 0.8, roughness: 0.36 }),
    silver: M({ color: 0xc9ced6, metalness: 0.95, roughness: 0.28 }),
    ledOn: M({ color: 0xffe2c4, emissive: 0xffa25a, emissiveIntensity: 2.2, roughness: 0.3 }),
    foam: M({ color: 0xb4622f, metalness: 0, roughness: 0.92, bumpMap: foilTex, bumpScale: 0.22 }),
    paf: M({ color: 0x3b3f47, metalness: 0.7, roughness: 0.42, side: THREE.DoubleSide }),
    nozzle: M({ color: 0x57463c, metalness: 0.9, roughness: 0.36, side: THREE.DoubleSide }),
    thread: new THREE.MeshBasicMaterial({ color: 0xcfd6e2, transparent: true, opacity: 0.5 }),
    solar: M({ map: cellTex, roughness: 0.3, metalness: 0.15, envMapIntensity: ROOM * 0.4 }),
    board: M({ color: 0x1d1f23, roughness: 0.9, envMapIntensity: ROOM * 0.4 }),
  };
  // The colours LynxSat prints in (grey and black PLA, black PETG), its bought
  // parts, and its clear windows, whose edges are drawn. The room's
  // reflections wash flat plastic out, so the solid parts take less of them
  // and keep the shades they print in. The base board is the palest thing in
  // the picture, so its wood is set well down.
  const P = (o: THREE.MeshStandardMaterialParameters) => M({ ...o, envMapIntensity: ROOM * 0.4 });
  // Seen from both sides, so drawn twice, the far faces first. As two
  // materials: three.js does the same with one, but by changing it over
  // between the two on every frame, and working out its shader again each time.
  const clear = (opacity: number) =>
    [THREE.BackSide, THREE.FrontSide].map((side) => M({ color: 0x0b1117, transparent: true, opacity, roughness: 0.05, depthWrite: false, side }));
  const PRINT: Record<string, THREE.Material> = {
    grey: P({ color: 0x8e9296, roughness: 0.72 }),
    black: P({ color: 0x25262a, roughness: 0.58 }),
    petg: P({ color: 0x1b1c1f, roughness: 0.32 }),
    wood: P({ color: 0x4d3d2b, roughness: 0.85 }),
    rubber: P({ color: 0x2b2b2b, roughness: 0.9 }),
    steel: P({ color: 0xc3c8ce, roughness: 0.36, metalness: 0.35 }),
    pcb: P({ color: 0x1f6f3a, roughness: 0.6 }),
    pcbblue: P({ color: 0x24408f, roughness: 0.6 }),
    bank: P({ color: 0x2d2f34, roughness: 0.5 }),
    motor: P({ color: 0x3b3d42, roughness: 0.45, metalness: 0.3 }),
  };
  const CLEAR: Record<string, THREE.Material[]> = { pane: clear(0.14) };
  const edges = new THREE.LineBasicMaterial({ color: 0xc4d6e4, transparent: true, opacity: 0.5 });
  const mesh = (geom: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[]) => {
    for (const m of Array.isArray(mat) ? mat : [mat]) keep(m);
    return new THREE.Mesh(keep(geom), mat);
  };
  const cyl = (rt: number, rb: number, h: number, seg = 48, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
  const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => {
    o.position.set(x, y, z);
    return o;
  };

  await rest();

  const scene = new THREE.Scene();
  // Barely there, and small enough to have faded out before the picture's
  // edge, however far the view is tilted.
  const floor = mesh(new THREE.CircleGeometry(30, 96), M({ color: 0x15161c, roughness: 0.95, metalness: 0, transparent: true, alphaMap: floorAlpha, depthWrite: false, opacity: 0.5 }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // --- The CAD's parts: the stand stays put, the cube turns on the rod, and the wheel spins in the cube.
  // The CAD draws in millimetres with z up and the camera looking along x. A
  // frame turns its parts to stand up here, with the table 28 mm under the top
  // of the base board, where the feet stand.
  const cadFrame = (parent: THREE.Object3D) => {
    const frame = new THREE.Group();
    frame.rotation.x = -Math.PI / 2;
    frame.scale.setScalar(0.1);
    frame.position.y = 2.8;
    parent.add(frame);
    return frame;
  };
  const stand = new THREE.Group();
  const platform = new THREE.Group();
  const flywheel = new THREE.Group();
  scene.add(stand, platform);
  platform.add(flywheel);
  const into = { fixed: cadFrame(stand), platform: cadFrame(platform), wheel: cadFrame(flywheel) };
  const parts = await loading;
  // The parts that wear the same colour and move together are one shape, so a
  // frame has a couple of dozen things to draw and not eighty. The clear ones
  // stay apart: each is seen through the ones before it.
  const alike = new Map<string, Part[]>();
  for (const part of parts) {
    if (!PRINT[part.mat] && !CLEAR[part.mat]) throw new Error(`LynxSat's model has a part in ${part.mat}, a colour this page doesn't know.`);
    const key = CLEAR[part.mat] ? `clear ${alike.size}` : `${part.group} ${part.mat}`;
    alike.set(key, [...(alike.get(key) ?? []), part]);
  }
  for (const [n, set] of [...alike.values()].entries()) {
    const [{ mat, group }] = set;
    const geom = new THREE.BufferGeometry();
    const { position, normal, index } = joined(set);
    geom.setAttribute("position", new THREE.BufferAttribute(position, 3));
    geom.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
    geom.setIndex(new THREE.BufferAttribute(index, 1));
    if (CLEAR[mat]) {
      // Clear, so drawn after the rest, and its edges after that.
      for (const side of CLEAR[mat]) {
        const shape = mesh(geom, side);
        shape.renderOrder = 2;
        into[group].add(shape);
      }
      const outline = new THREE.LineSegments(keep(new THREE.EdgesGeometry(geom, 25)), keep(edges));
      outline.renderOrder = 3;
      into[group].add(outline);
    } else into[group].add(mesh(geom, PRINT[mat]));
    if (n % 4 === 3) await rest();
  }
  // The solar wings: a black foam board each side, 145 by 84 mm, with the
  // print on both faces. Its inner edge sits in the fork of a printed mount,
  // locked by one M3 screw and a nut. The -y wing is the +y one turned round.
  const alongX = (geom: THREE.BufferGeometry) => geom.rotateZ(Math.PI / 2);
  for (const s of [1, -1]) {
    const put = (o: THREE.Mesh, x: number, y: number, z: number) => into.platform.add(at(o, s * x, s * y, z));
    // Its two faces in the print, its four edges in the board's black.
    const wing = new THREE.BoxGeometry(W.t, W.len, W.h);
    wing.clearGroups();
    wing.addGroup(0, 12, 0);
    wing.addGroup(12, 24, 1);
    put(mesh(wing, [MAT.solar, MAT.board]), 0, W.yin + W.len / 2, W.z);
    put(mesh(alongX(cyl(2.75, 2.75, 3, 20)), PRINT.steel), -(W.arm + 1.5), W.pinY, W.pinZ);
    put(mesh(alongX(cyl(1.5, 1.5, 16, 12)), PRINT.steel), 8 - W.arm, W.pinY, W.pinZ);
    put(mesh(alongX(cyl(3.18, 3.18, 2.4, 6)), PRINT.steel), W.arm + 1.2, W.pinY, W.pinZ);
  }
  // The pointer LED and its beam, which shows where the cube is looking. The
  // LED sits in a printed tube on the camera bracket, 19 mm beside the lens
  // and level with it.
  const LED = { x: 7.0, y: 26.11, z: 1.9 };
  platform.add(at(mesh(new THREE.SphereGeometry(0.25, 24, 16), MAT.ledOn), LED.x, LED.y, LED.z));
  // As long as the stage is far (RANGE, less the LED's place and the stage's
  // own half-width), so the beam ends at the stage.
  const beamH = RANGE - LED.x - 3.65;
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
      forceSinglePass: true, // light adds up the same in any order
    }),
  );
  beam.rotation.z = Math.PI / 2;
  beam.position.set(LED.x + beamH / 2, LED.y, LED.z);
  platform.add(beam);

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
