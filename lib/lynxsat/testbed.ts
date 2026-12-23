// LynxSat's model, live, as the picture in its own project row, and the demo
// beside it.
//
// What it shows: the cube turns on its rod by spinning the brass wheel inside
// it the other way, and keeps its camera on a model of a spent rocket stage.
// Every few seconds the stage is somewhere else and the cube turns to find
// it. The motion is a simulation with the testbed's design values (sim.ts),
// not a recording.
//
// The demo: "Push it" shoves the cube and the controller cancels the push by
// spinning the wheel up, so the wheel is left holding the push. With
// "Tracking" (the controller) switched off the wheel is left alone, and only
// the bearing's small friction slows the cube: it keeps turning, as it would
// with no brakes.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { LINES } from "./lines";
import { buildModel, hang, loadParts, type Held } from "./model";
import { clamp, createSim, junk, wrap, type Line } from "./sim";
import { reword } from "@/lib/reword";
import { thousands } from "@/lib/thousands";

// --- The view -------------------------------------------------------------------------
// Three-quarters from the front, the satellite in the middle of the picture,
// and the camera turning about it. The camera stands far enough back that the
// whole circle the stage hangs on stays in the picture from every side and at
// every tilt allowed, on a phone as on a laptop.
/** Where the camera starts: round from the front and up from level, in
 *  radians, and how far back. */
const HOME = { az: 0.42, el: 0.31, r: 130 };
/** How far the view tilts, as the angle down from straight overhead, in
 *  radians: from about 30 degrees above level to just below it. From higher
 *  up the stage's circle opens out to its full depth and would need the
 *  camera much further back. */
const TILT = { least: 1.04, most: 1.62 };
/** Let go mid-swing and the model coasts a little: seconds for the coasting
 *  speed to fall to about a third. By the clock, so it is the same on a 60 Hz
 *  screen as on a 144 Hz one. */
const COAST = 0.16;

// --- Getting ready ahead of time ------------------------------------------------------
// The first time three.js draws a material it has the browser build that
// material's shader, and waits for it. For this model that is most of a
// second with the page frozen, the first time Projects is scrolled to. So
// everything a first drawing needs is done before it can be seen, in pieces
// with a pause between them, and the shaders are built in the background
// (compileAsync) with nothing waiting on them. The page's opening waits for
// all of it (components/LynxSat.tsx), so on an ordinary connection it is over
// behind the loading line.

/** How long the page's opening plays, ms. */
const OPENING = 3200;
/** The page is still when nothing has scrolled it for this long, ms: longer than between two flicks. A finger on it gets longer. */
const CALM = { hand: 600, finger: 1500 };

/** Thrown through a start that has been stopped, to unwind it from wherever
 *  it had got to. */
class Stopped extends Error {}

// One model on a canvas at a time. A start that is stopped part-way lets go
// of the canvas only at its next pause, once nothing it asked the graphics
// chip for is still being built, and another start on the same canvas waits
// for that.
const ending = new WeakMap<HTMLCanvasElement, Promise<void>>();

const isMesh = (o: THREE.Object3D): o is THREE.Mesh => (o as THREE.Mesh).isMesh === true;

/** A shape to build the shader for, and the scene whose lights it is under
 *  (or nothing, drawn on its own). */
type Shape = [shape: THREE.Object3D, within?: THREE.Scene];

/** The parts of three.js r160's PMREMGenerator that the room's blur is given
 *  its head start through (see "room blur" below). */
type BlurParts = {
  _setSize?: (size: number) => void;
  _allocateTargets?: () => THREE.WebGLRenderTarget;
  _blurMaterial?: THREE.Material | null;
  _lodPlanes?: THREE.BufferGeometry[];
};

/**
 * Starts the model in `stage` and the demo in `demo`. Returns a function that
 * stops it and puts everything back.
 */
export function startTestbed({
  stage,
  demo: panel,
  openedAt,
  after,
  onSettled,
}: {
  /** The picture's frame, which holds the canvas the model is drawn on. */
  stage: HTMLElement;
  /** The demo's controls, readouts and line. */
  demo: HTMLElement;
  /** When the page's opening began, as performance.now() had it, or undefined
   *  while it has not. */
  openedAt: () => number | undefined;
  /** What it leaves the graphics chip to first, if anything: only its file is
   *  fetched before that is over. */
  after?: Promise<void>;
  /** Called once: the model has finished starting (true), or cannot start
   *  (false). Not called if it is stopped first. */
  onSettled: (started: boolean) => void;
}): () => void {
  const canvas = stage.querySelector("canvas");
  const pushBtn = panel.querySelector<HTMLElement>(".m-demo-push");
  const toggle = panel.querySelector<HTMLElement>(".m-demo-switch");
  const offEl = panel.querySelector<HTMLElement>('[data-read="off"]');
  const wheelEl = panel.querySelector<HTMLElement>('[data-read="wheel"]');
  const note = panel.querySelector<HTMLElement>(".m-demo-note");
  // Only the changing sentence is read out; the hint after it stays put.
  const say = panel.querySelector<HTMLElement>(".m-demo-say");
  if (!canvas || !pushBtn || !toggle || !offEl || !wheelEl || !note || !say) {
    onSettled(false);
    return () => {};
  }
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let stopped = false;
  let live = false; // it has finished starting, and nothing is still being built
  // What to take back at the end, in the order it was done.
  const undo: (() => void)[] = [];
  // Everything made that keeps graphics memory.
  const kept = new Set<Held>();
  const keep = <T extends Held>(thing: T) => {
    kept.add(thing);
    return thing;
  };
  const drop = (thing: Held) => {
    kept.delete(thing);
    thing.dispose();
  };
  // What is pressed before there is a model to do it is kept for it.
  const early = { push: false, on: true };
  const onEarly = () => (early.push = true);
  const onEarlySwitch = () => {
    early.on = !early.on;
    toggle.setAttribute("aria-checked", String(early.on));
  };
  pushBtn.addEventListener("click", onEarly);
  toggle.addEventListener("click", onEarlySwitch);
  undo.push(() => {
    pushBtn.removeEventListener("click", onEarly);
    toggle.removeEventListener("click", onEarlySwitch);
  });
  const before = ending.get(canvas);
  let over = () => {};
  ending.set(canvas, new Promise<void>((resolve) => (over = resolve)));
  const letGo = () => {
    for (const back of undo.reverse()) back();
    undo.length = 0;
    over();
  };
  const check = () => {
    if (stopped) throw new Stopped();
  };

  // Once the page has opened, each piece of this could be noticed: whatever
  // holds the graphics chip up holds up everything on the screen. So nothing
  // is done while the opening plays, unless it has been scrolled past, nor
  // while the page is moving or about to.
  let calmFrom = 0;
  const onScroll = () => (calmFrom = performance.now() + CALM.hand);
  const onTouch = (e: TouchEvent) => (calmFrom = performance.now() + (e.touches.length ? CALM.finger : CALM.hand));
  const touches = ["touchstart", "touchend", "touchcancel"] as const;
  window.addEventListener("scroll", onScroll, { passive: true });
  for (const name of touches) window.addEventListener(name, onTouch, { passive: true });
  const unwatch = () => {
    window.removeEventListener("scroll", onScroll);
    for (const name of touches) window.removeEventListener(name, onTouch);
  };
  const busy = () => {
    const at = openedAt();
    if (at === undefined) return false;
    const now = performance.now();
    return now < calmFrom || (now < at + OPENING && window.scrollY < window.innerHeight / 2);
  };

  // A pause between two pieces of work, so a frame can be drawn and a press
  // answered. A message, not a timer: timers are slowed in a tab in the
  // background. If the page has opened without waiting for the model, the next
  // piece also holds off while it could be noticed.
  const rest = async () => {
    await new Promise<void>((resolve) => {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => {
        channel.port1.close();
        resolve();
      };
      channel.port2.postMessage(0);
    });
    while (!stopped && busy()) await new Promise((resolve) => window.setTimeout(resolve, 50));
    check();
  };
  /** One piece of work, after a pause. */
  const piece = async <T>(work: () => T) => {
    await rest();
    return work();
  };

  /** Resolves to whether there is a model: false where WebGL cannot start. */
  const begin = async (): Promise<boolean> => {
    if (before) {
      await before;
      check();
    }
    const parts = after && loadParts();
    if (after) {
      parts?.catch(() => {});
      await after;
      check();
    }
    const renderer = await piece(() => {
      try {
        return new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
      } catch {
        // No WebGL here (three.js says so in the console).
        return null;
      }
    });
    if (!renderer) return false;
    // three.js asks each shader for its error report the first time it is
    // used, and the page stands still until the graphics chip has answered.
    // Only while working on it.
    renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
    // Taken back last of all: the renderer, and before it everything it drew.
    // The canvas and its graphics context are left as they were found, so a
    // model started on the same canvas again begins from the same place: the
    // context's settings back at their defaults (a new renderer takes them
    // for that), and the canvas at the size it came with, so that it and the
    // camera are sized afresh.
    undo.push(() => {
      const gl = renderer.getContext();
      renderer.resetState();
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      renderer.dispose();
      for (const name of ["width", "height", "data-engine"]) canvas.removeAttribute(name);
    });
    undo.push(() => {
      for (const thing of kept) thing.dispose();
      kept.clear();
    });
    // three.js asks the browser for sharper slanted textures the first time it
    // sets up any texture, and the browser answers only once it has done
    // everything asked of it so far. Asked there, behind the first shaders,
    // that is a wait of a few frames; asked here, with nothing ahead of it,
    // next to none.
    await piece(() => renderer.extensions.has("EXT_texture_filter_anisotropic"));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setClearColor(0x000000, 0);
    await rest();
    const { scene, platform, flywheel, target, spinner } = await buildModel(rest, keep, parts);

    // One shape of each material under a thing: a material's shader is built
    // once, whatever wears it.
    const oneOfEach = (root: THREE.Object3D) => {
      const kinds: THREE.Mesh[] = [];
      const had = new Set<THREE.Material | THREE.Material[]>();
      root.traverse((o) => {
        if (!isMesh(o) || had.has(o.material)) return;
        had.add(o.material);
        kinds.push(o);
      });
      return kinds;
    };
    // Many phones can't build a shader beside their other work, and hold
    // everything up for each. There they are built one at a time, in a piece
    // of its own.
    const beside = renderer.extensions.has("KHR_parallel_shader_compile");
    const finish = () => {
      const gl = renderer.getContext();
      for (const { program } of renderer.info.programs ?? []) gl.getProgramParameter(program, gl.LINK_STATUS); // (asking waits for it)
    };
    // Starts the shaders for these building, a few at a time, and waits until
    // every one is built. `into` is a texture, for what will be drawn into
    // one.
    const prepare = async (shapes: Shape[], view: THREE.Camera, into: THREE.WebGLRenderTarget | null = null) => {
      const built: Promise<unknown>[] = [];
      let next = 0;
      try {
        while (next < shapes.length) {
          await piece(() => {
            const began = performance.now();
            renderer.setRenderTarget(into);
            while (next < shapes.length && performance.now() - began < 6) {
              const [shape, within] = shapes[next++];
              built.push(renderer.compileAsync(shape, view, within ?? null));
              if (beside) continue;
              finish();
              break;
            }
            renderer.setRenderTarget(null);
          });
        }
      } finally {
        // Stopped or not, nothing is let go of while a shader is still building.
        await Promise.all(built);
      }
      check();
    };

    // The reflections come from a small room three.js draws once into a
    // texture. That room has shaders of its own, so they are started first, set
    // up the way the room will be drawn (into a texture, where three.js leaves
    // out the screen's tone curve, and with its plain backdrop), and the room
    // is drawn once they are built.
    const pmrem = keep(new THREE.PMREMGenerator(renderer));
    const room = keep(await piece(() => new RoomEnvironment(renderer)));
    const spare = keep(new THREE.WebGLRenderTarget(1, 1));
    const backdrop = new THREE.Mesh(keep(new THREE.BoxGeometry()), keep(new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false })));
    const ofRoom = oneOfEach(room).map((o): Shape => [o, room]);
    ofRoom.push([backdrop]);
    // The room is blurred with a shader three.js makes only as it starts on
    // the room, and then waits for. Its first step is taken here instead, so
    // that shader is started with the others. These are three.js r160's
    // internals (the version package.json pins), so only where they are there:
    // without them the wait is back and nothing else changes.
    await piece(() => {
      const blur = pmrem as unknown as BlurParts;
      if (typeof blur._setSize !== "function" || typeof blur._allocateTargets !== "function") return;
      blur._setSize(256);
      blur._allocateTargets().dispose();
      if (blur._blurMaterial && blur._lodPlanes?.[0]) ofRoom.push([new THREE.Mesh(blur._lodPlanes[0], blur._blurMaterial)]);
    });
    await prepare(ofRoom, new THREE.PerspectiveCamera(), spare);
    scene.environment = await piece(() => keep(pmrem.fromScene(room, 0.04)).texture);
    drop(spare);
    drop(backdrop.geometry);
    drop(backdrop.material);
    // It stands in the dark of the page: one warm lamp from the front right, a
    // cool edge from behind, and next to nothing from everywhere else.
    scene.add(new THREE.HemisphereLight(0x9cb8ff, 0x1c1510, 0.07));
    const key = new THREE.DirectionalLight(0xffe1c2, 4.2);
    key.position.set(36, 66, 30);
    const rimLight = new THREE.DirectionalLight(0x7fb0ff, 3.6);
    rimLight.position.set(-52, 38, -46);
    scene.add(key, rimLight);

    const camera = new THREE.PerspectiveCamera(27, 1.6, 0.5, 600);
    const pivot = new THREE.Vector3(0, 17, 0);
    camera.position.set(pivot.x - Math.sin(HOME.az) * Math.cos(HOME.el) * HOME.r, pivot.y + Math.sin(HOME.el) * HOME.r, pivot.z + Math.cos(HOME.az) * Math.cos(HOME.el) * HOME.r);
    // Dragging is three.js's own orbit control with its own settings, the ones
    // most 3D viewers on the web have: the model turns with the pointer at once
    // (no easing behind it), all the way round, at the rate that keeps the
    // cube's near face about under the hand. No zoom and no pan, so the wheel
    // keeps scrolling the page.
    const controls = new OrbitControls(camera, canvas);
    controls.target.copy(pivot);
    controls.enableDamping = false;
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.minPolarAngle = TILT.least;
    controls.maxPolarAngle = TILT.most;
    controls.update();
    // A finger moving up or down over the model still scrolls the page.
    canvas.style.touchAction = "pan-y";
    // Pressing on the model must not start selecting the page's text.
    const noSelect = (event: Event) => event.preventDefault();
    canvas.addEventListener("mousedown", noSelect);
    undo.push(() => {
      controls.dispose();
      canvas.removeEventListener("mousedown", noSelect);
      canvas.style.touchAction = "";
    });
    // The offset is taken before the camera is moved, or there is none left to scale.
    const setDistance = (r: number) => {
      const offset = camera.position.clone().sub(pivot).setLength(r);
      camera.position.copy(pivot).add(offset);
    };
    // How the hand was turning the view when it let go, for the coasting.
    const turn = { az: 0, pol: 0, vAz: 0, vPol: 0, coasting: false };
    const ball = new THREE.Spherical();
    const arm = new THREE.Vector3();
    const swing = (dAz: number, dPol: number) => {
      arm.copy(camera.position).sub(pivot);
      ball.setFromVector3(arm);
      ball.theta += dAz;
      ball.phi = Math.max(TILT.least, Math.min(TILT.most, ball.phi + dPol));
      arm.setFromSpherical(ball);
      camera.position.copy(pivot).add(arm);
      camera.lookAt(pivot);
    };

    const sim = createSim();
    const { S, demo } = sim;

    let visible = false;
    let held = false; // the pointer is down on the model
    let raf = 0;
    let last = 0;
    let acc = 0;

    // --- The demo's controls, readouts and the line that says what is happening -------
    let shownLine: Line | null = null;
    // The line is as tall as the longest thing it can say, at this width, so
    // nothing under it moves when it changes.
    let fitWidth = 0;
    const fitNote = () => {
      if (!note.clientWidth) return;
      fitWidth = note.clientWidth;
      const said = say.textContent ?? "";
      note.style.minHeight = "";
      let most = 0;
      for (const line of Object.values(LINES)) {
        reword(say, line);
        most = Math.max(most, note.offsetHeight);
      }
      reword(say, said);
      note.style.minHeight = `${most}px`;
    };
    const noteWatch = new ResizeObserver(() => {
      if (note.clientWidth !== fitWidth) fitNote();
    });
    noteWatch.observe(note);
    document.fonts?.ready.then(() => {
      if (!stopped) fitNote();
    });
    let readAt = -1e9;
    const readout = (now: number, psi: number) => {
      if (now - readAt < 120) return;
      readAt = now;
      reword(offEl, `${Math.round(Math.abs(wrap(psi - S.theta)) * (180 / Math.PI))}°`);
      const rpm = Math.round((Math.abs(S.wheel) * 60) / (2 * Math.PI) / 10) * 10;
      reword(wheelEl, `${thousands(rpm)} rpm`);
      const line = sim.line();
      if (line !== shownLine) {
        shownLine = line;
        reword(say, LINES[line]);
      }
    };
    const wake = () => {
      demo.engaged = true;
      last = 0;
      readAt = -1e9;
      kick();
    };
    const onPush = () => {
      sim.push();
      wake();
    };
    const onSwitch = () => {
      sim.setController(!demo.on);
      toggle.setAttribute("aria-checked", String(demo.on));
      wake();
    };
    pushBtn.removeEventListener("click", onEarly);
    toggle.removeEventListener("click", onEarlySwitch);
    pushBtn.addEventListener("click", onPush);
    toggle.addEventListener("click", onSwitch);
    const first = { off: offEl.textContent, wheel: wheelEl.textContent, say: say.textContent };
    undo.push(() => {
      noteWatch.disconnect();
      pushBtn.removeEventListener("click", onPush);
      toggle.removeEventListener("click", onSwitch);
      toggle.setAttribute("aria-checked", "true");
      offEl.textContent = first.off;
      wheelEl.textContent = first.wheel;
      say.textContent = first.say;
      note.style.minHeight = "";
    });

    const size = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return false;
      // Up to two device px per CSS px.
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      // three.js rounds the buffer down, so the test does too: rounded to the
      // nearest, the two disagree at some widths and the buffer would be set
      // again on every frame.
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        renderer.setPixelRatio(dpr);
        renderer.setSize(w, h, false);
        // The same view on every screen: the picture is the same shape on a
        // phone as on a laptop, so one distance frames it the same way.
        camera.setViewOffset(w, h, 0, 0, w, h);
        setDistance(HOME.r);
      }
      return true;
    };
    const draw = (now: number) => {
      raf = 0;
      if (!visible) return;
      const dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      // With reduced motion the model stands still until the demo is used, and
      // is still again once the push has been dealt with.
      if (reduced && demo.engaged && demo.on && !demo.back && S.t - Math.max(demo.pushedAt, demo.switchedAt) > 3) demo.engaged = false;
      const running = !reduced || demo.engaged;
      if (running) {
        acc += dt;
        let n = 0;
        while (acc >= 0.002 && n < 60) {
          sim.step(0.002);
          acc -= 0.002;
          n++;
        }
        flywheel.rotation.y += clamp(S.wheel * 0.15, -22, 22) * dt;
        spinner.rotation.y += 0.25 * dt;
      }
      platform.rotation.y = S.theta;
      const psi = junk(S.t);
      hang(target, psi);
      readout(now, psi);
      if (held && dt > 0) {
        // How fast the hand is turning it, smoothed over about a twentieth of a
        // second: a hand that stops before letting go leaves it standing.
        const az = controls.getAzimuthalAngle();
        const pol = controls.getPolarAngle();
        const blend = 1 - Math.exp(-dt / 0.05);
        turn.vAz += (wrap(az - turn.az) / dt - turn.vAz) * blend;
        turn.vPol += ((pol - turn.pol) / dt - turn.vPol) * blend;
        turn.az = az;
        turn.pol = pol;
      } else if (turn.coasting) {
        const left = Math.exp(-dt / COAST);
        swing(turn.vAz * COAST * (1 - left), turn.vPol * COAST * (1 - left));
        turn.vAz *= left;
        turn.vPol *= left;
        if (Math.hypot(turn.vAz, turn.vPol) < 0.05) turn.coasting = false;
      }
      const moving = controls.update() || turn.coasting;
      if (size()) renderer.render(scene, camera);
      // Through kick, never requestAnimationFrame directly: the control's own
      // "change" event has usually booked the next frame already, and a second
      // booking here would double the number of loops on every frame of a drag.
      if (running || held || moving) kick();
    };
    // At most one frame is ever booked.
    function kick() {
      if (!raf && !stopped) raf = requestAnimationFrame(draw);
    }
    undo.push(() => cancelAnimationFrame(raf));

    // The model's own shaders: one of each material, started a few at a time
    // and built in the background. Then one picture is drawn, out of sight (the
    // canvas shows only once data-ready is set), which sends the shapes and the
    // textures to the graphics chip. After that a frame costs what every later
    // frame does, so nothing is left for the moment it is first seen.
    await prepare(oneOfEach(scene).map((o): Shape => [o, scene]), camera);
    platform.rotation.y = S.theta;
    hang(target, junk(S.t));
    if (size()) {
      // A shape goes to the graphics chip the first time it is drawn, so they
      // are let into the picture a couple of dozen at a time.
      const shapes: THREE.Mesh[] = [];
      scene.traverse((o) => {
        if (isMesh(o)) shapes.push(o);
      });
      try {
        for (const o of shapes) o.visible = false;
        for (let i = 0; i < shapes.length; i += 24) {
          await piece(() => {
            for (const o of shapes.slice(i, i + 24)) o.visible = true;
            renderer.render(scene, camera);
          });
        }
      } finally {
        for (const o of shapes) o.visible = true;
      }
    }

    // It runs only while it can be seen, or is about to be.
    const sight = new IntersectionObserver(
      (entries) => {
        visible = entries[entries.length - 1].isIntersecting;
        last = 0;
        if (visible) kick();
      },
      { rootMargin: "160px" },
    );
    sight.observe(canvas);
    const sized = new ResizeObserver(kick);
    sized.observe(canvas);
    undo.push(() => {
      sight.disconnect();
      sized.disconnect();
    });
    fitNote();

    controls.addEventListener("start", () => {
      held = true;
      Object.assign(turn, { az: controls.getAzimuthalAngle(), pol: controls.getPolarAngle(), vAz: 0, vPol: 0, coasting: false });
      stage.classList.add("m-held");
      kick();
    });
    controls.addEventListener("end", () => {
      held = false;
      // No faster than about a turn and a quarter a second, however hard the flick.
      const speed = Math.hypot(turn.vAz, turn.vPol);
      if (speed > 8) {
        turn.vAz *= 8 / speed;
        turn.vPol *= 8 / speed;
      }
      turn.coasting = !reduced && speed > 0.4;
      stage.classList.remove("m-held");
      kick();
    });
    controls.addEventListener("change", kick);
    // The canvas fades in (styles). Where a still of it has been standing in,
    // it takes over at once: the two are the same picture.
    const still = stage.querySelector("img");
    if (still?.complete && still.naturalWidth) canvas.style.transition = "none";
    stage.dataset.ready = "1";
    undo.push(() => {
      canvas.style.transition = "";
      delete stage.dataset.ready;
      stage.classList.remove("m-held");
    });
    live = true;
    if (!early.on) onSwitch();
    if (early.push) onPush();
    return true;
  };

  begin().finally(unwatch).then(
    (started) => {
      if (!started) letGo();
      if (!stopped) onSettled(started);
    },
    (err) => {
      letGo();
      if (!(err instanceof Stopped)) console.error("LynxSat's model failed to start.", err);
      if (!stopped) onSettled(false);
    },
  );

  return () => {
    if (stopped) return;
    stopped = true;
    // Part-way through starting, it unwinds at its next pause and lets go there.
    if (live) letGo();
  };
}
