// The live Earth. A WebGL2 fragment shader traces one ray per pixel from a
// camera above the Earth, the same way scripts/render-earth.py renders the
// Contact finale image: the ray hits an Earth-sized sphere and is coloured
// from NASA's Black Marble city lights at that latitude and longitude, the
// lights dim and redden toward the limb (Kasten-Young air mass), and the
// twilight band, the faint blue limb and the green airglow layer use the
// script's own formulas. So from the finale's camera it draws the finale, and
// the page can end on that image.
//
// Lights come from a high-resolution map of eastern North America, where the
// camera spends its time, and from the global map elsewhere. The maps are
// made by scripts/make-earth-maps.py.
import type { Vec3 } from "./math";
import { skyline, type Camera } from "./view";

const MAPS = "/earth/";

/** The air's light has thinned to nothing by here, km up: less than a tenth of
 *  the faintest step a screen can show. */
const SKY_TOP = 300;

const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform vec3 uC, uFwd, uRight, uUp, uSun;
uniform float uF;
uniform vec2 uCenter;
uniform vec4 uRegion;            // west edge, north edge, width, height, in degrees
uniform sampler2D uNightG, uNightR, uBase, uDay;
uniform float uHasRegion, uHasGlobal, uFade;
// The opening (first-light.ts). uInk: how far the light has come up on an
// Earth that is already there. uWake: how far down from the limb the cities
// have come on, 1.1 none to -1 all of them. uSet: how strongly the setting Sun
// blooms on the limb, and how high it stands there, in radians.
uniform float uInk, uWake;
uniform vec2 uSet;
// How far this Earth stands in for the finale image, 0 to 1: with the air's
// glow over the sky a second time, and with the image's wider bloom of light
// round the cities.
uniform float uDeep;
out vec4 o;
const float PI = 3.141592653589793, RE = 6371.0, GAIN = 2.2;
const vec3 BLUE = vec3(0.1144, 0.3763, 1.0);
const vec3 WARM = vec3(1.0, 0.3050, 0.1144);
const vec3 AIRGLOW = vec3(0.3050, 1.0, 0.4020);
const vec3 PAGE = vec3(7.0, 8.0, 13.0) / 255.0;
vec3 lin(vec3 c){ return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 srgb(vec3 c){ c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float sq(float x){ return x * x; } // (pow() says nothing about what is under 0)
float max3(vec3 c){ return max(c.r, max(c.g, c.b)); }
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
// The same, run together smoothly from one square to the next.
float soft(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec3 d = normalize(uFwd + ((px.x - uCenter.x) / uF) * uRight - ((px.y - uCenter.y) / uF) * uUp);
  float b = dot(d, uC);
  float tc = -b;                          // along the ray to its closest point to the Earth's centre
  vec3 Pc = uC + tc * d;
  float rc = length(Pc);
  float ht = rc - RE;                     // that point's altitude: how much air the ray crosses

  // Air: lit from below where the Sun is under the horizon but the air is above Earth's shadow.
  vec3 glow = vec3(0.0);
  if (tc > 0.0) {
    float cosz = dot(Pc / rc, uSun);
    float beta = asin(clamp(-cosz, -1.0, 1.0));
    float shadow = cosz < 0.0 ? RE * (1.0 / cos(clamp(beta, 0.0, 1.4)) - 1.0) : 0.0;
    float above = ht - shadow;
    float lit = smoothstep(-3.0, 8.0, above);
    float h = max(ht, 0.0);
    float band = lit * (exp(-h / 11.0) * 3.2 + exp(-h / 32.0) * 0.45);
    float tint = smoothstep(3.0, 24.0, above);
    glow = band * (WARM * (1.0 - tint) * 0.6 + BLUE * tint)
         + (exp(-abs(ht) / 7.0) * 0.10 + exp(-abs(ht) / 40.0) * 0.035) * BLUE
         + exp(-sq((ht - 95.0) / 5.5)) * 0.018 * AIRGLOW;
    if (ht < 0.0) glow *= exp(ht / 45.0);
    if (uSet.x > 0.0) {
      // 0 where the Sun goes down, less to either side. Under the limb it is
      // taken at the limb above, or the glow has an edge inside the Earth.
      float low = min(0.0, asin(clamp(cosz, -1.0, 1.0)) + min(ht, 0.0) / tc - uSet.y);
      float near = exp(low / 0.0045), wide = exp(low / 0.022);
      float up = ht > 0.0 ? 1.0 : 0.0;
      float thin = up > 0.5 ? exp(-h / 34.0) : exp(ht / 30.0);
      float tall = up > 0.5 ? exp(-h / 150.0) : exp(ht / 90.0);
      glow += uSet.x * (thin * near * vec3(1.0, 0.74, 0.46) * 1.9
                      + thin * wide * vec3(1.0, 0.36, 0.12) * 0.85
                      + tall * near * vec3(1.0, 0.40, 0.16) * 0.20
                      + tall * wide * vec3(1.0, 0.24, 0.10) * 0.055);
    }
  }
  vec3 As = srgb(glow);
  float aA = clamp(max3(As), 0.0, 1.0);

  float kmPerPx = max(tc, 1.0) / uF;
  float cover = tc > 0.0 ? clamp(0.5 - ht / kmPerPx, 0.0, 1.0) : 0.0;
  vec3 sky = As * (1.0 + uDeep * (1.0 - aA));
  float aS = 1.0 - (1.0 - aA) * (1.0 - aA * uDeep);
  vec3 col = sky;
  float alpha = aS;
  if (cover > 0.0) {
    float disc = b * b - (dot(uC, uC) - RE * RE);
    vec3 n = normalize(uC + (-b - sqrt(max(disc, 0.0))) * d);
    float cosI = clamp(-dot(d, n), 0.0, 1.0);
    float zen = degrees(acos(cosI));
    float airmass = 1.0 / (cosI + 0.50572 * pow(max(96.07995 - zen, 0.001), -1.6364));
    vec3 ext = exp(-airmass * vec3(0.09, 0.14, 0.26));
    float lat = asin(clamp(n.z, -1.0, 1.0)), lon = atan(n.y, n.x);
    float u1 = lon / (2.0 * PI) + 0.5;
    float ua = fract(u1), ub = fract(u1 + 0.5) - 0.5;
    vec2 uvG = vec2(fwidth(ua) < fwidth(ub) ? ua : ub, 0.5 - lat / PI);
    vec2 uvR = vec2((degrees(lon) - uRegion.x) / uRegion.z, (uRegion.y - degrees(lat)) / uRegion.w);
    vec2 edge = smoothstep(vec2(0.0), vec2(0.025), uvR) * smoothstep(vec2(0.0), vec2(0.025), 1.0 - uvR);
    float inR = edge.x * edge.y * uHasRegion;

    // City lights, with the glow real night photos show around bright cities.
    // (From whichever of the two maps is here.)
    vec3 L0 = mix(texture(uNightG, uvG).rgb * uHasGlobal, texture(uNightR, uvR).rgb, inR);
    vec3 L1 = mix(texture(uNightG, uvG, 1.5).rgb * uHasGlobal, texture(uNightR, uvR, 1.5).rgb, inR);
    vec3 L2 = mix(texture(uNightG, uvG, 3.5).rgb * uHasGlobal, texture(uNightR, uvR, 3.5).rgb, inR);
    float mu = dot(n, uSun);
    if (uWake > -0.9) {
      // From the limb toward the camera, a city at a time.
      float far = acos(clamp(dot(n, normalize(uC)), -1.0, 1.0)) / acos(RE / length(uC));
      float own = soft(vec2(lon, lat) * 57.29578 * 3.0) * 0.17;
      float past = far - uWake - own;
      float lit = smoothstep(0.0, 0.09, past);
      float flare = 1.0 + 1.5 * exp(-sq((past - 0.10) / 0.10));
      L0 *= lit * flare; L1 *= lit * flare; L2 *= lit * flare;
    }
    vec2 gx = dFdx(uvR), gy = dFdy(uvR);
    if (uDeep > 0.0) {
      // From two rings of places round about: one coarse look at the map would
      // show its squares. The slopes are given, not left to the chip to find,
      // so that it skips all of this on the other screens.
      vec2 across = gx * uRes.x * 0.0035, down = gy * uRes.x * 0.0035;
      vec3 bloom = vec3(0.0);
      for (int i = 0; i < 4; i++) {
        float a = float(i) * PI / 2.0, b = a + PI / 4.0;
        bloom += textureGrad(uNightR, uvR + across * cos(a) + down * sin(a), gx * 11.3, gy * 11.3).rgb * 0.16
               + textureGrad(uNightR, uvR + 2.0 * (across * cos(b) + down * sin(b)), gx * 11.3, gy * 11.3).rgb * 0.09;
      }
      L2 += bloom * 0.83 * inR * uDeep;
    }
    vec3 lights = (L0 * 1.3 + L1 * 0.5 + L2 * 0.3) * vec3(1.08, 1.02, 0.94) / GAIN * ext * (1.0 - smoothstep(-0.12, 0.02, mu));

    vec3 s = texture(uBase, uvG).rgb * (0.35 + 0.65 * ext);
    // Daylight past the terminator, where the camera can see that far.
    vec4 dayTex = texture(uDay, uvG);
    if (mu > -0.02) {
      vec3 ground = mix(vec3(0.010, 0.040, 0.105), dayTex.rgb * 0.9 + 0.012, dayTex.a);
      vec3 sunCol = mix(vec3(1.0, 0.56, 0.32), vec3(1.0, 0.96, 0.90), smoothstep(0.0, 0.30, mu));
      s = srgb(lin(s) + ground * sunCol * max(mu, 0.0) * 2.0 * ext + BLUE * 0.25 * smoothstep(-0.02, 0.2, mu) * (1.0 - cosI));
    }
    vec3 Ls = srgb(lights);
    s = Ls + s * (1.0 - clamp(max3(Ls), 0.0, 1.0));
    s = As + s * (1.0 - aA);
    col = mix(sky, s, cover);
    alpha = mix(aS, 1.0, cover);
  }
  o = vec4(col * uInk, alpha * mix(uInk, 1.0, cover)) * uFade;
  // While it comes in it hides what is behind it already, as dark as the page.
  if (uFade < 1.0) o += vec4(PAGE, 1.0) * (1.0 - o.a) * cover;
}`;

const UNIFORMS = [
  "uRes", "uC", "uFwd", "uRight", "uUp", "uSun", "uF", "uCenter", "uRegion",
  "uNightG", "uNightR", "uBase", "uDay", "uHasRegion", "uHasGlobal", "uFade",
  "uInk", "uWake", "uSet", "uDeep",
] as const;
type UniformName = (typeof UNIFORMS)[number];
type MapName = "uBase" | "uNightG" | "uNightR" | "uDay";

/** The opening's three dials (uInk, uWake and uSet above), and the last
 *  screen's one (uDeep). */
export type Dawn = { ink: number; wake: number; bloom: number; high: number; deep?: number };

export type EarthRenderer = {
  /** False when the browser has no WebGL2 (or, started gently, turns out not to manage the Earth), and for as long as it has taken its graphics context away and not handed one back: the page falls back to the finale image. */
  ok: boolean;
  /** How many of its maps have arrived and gone up to the graphics chip, or been given up on, 0 to 1. */
  loaded: () => number;
  /** What the first map still to come shows, in a few words, or null when all are here. */
  waitingFor: () => string | null;
  /** Resolves when all its maps have come in over the connection. */
  fetched: () => Promise<void>;
  /** Match the drawing buffer to the canvas's CSS size at `scale` device px per CSS px. */
  resize(scale: number): void;
  /** sun: unit vector to the Sun. fade: 0 to 1. */
  render(cam: Camera, sun: Vec3, fade?: number, dawn?: Dawn): void;
  /** Called when a map has arrived (or the context came back), so a redraw is due. */
  onchange: (() => void) | null;
  dispose(): void;
};

/** What each map is, for the line that says what is loading. */
const WAITS: [MapName, string][] = [
  ["uBase", "the Earth's surface"],
  ["uNightG", "city lights"],
  ["uNightR", "the east coast"],
  ["uDay", "daylight"],
];

const NONE: EarthRenderer = { ok: false, loaded: () => 1, waitingFor: () => null, fetched: async () => {}, resize() {}, render() {}, onchange: null, dispose() {} };

/** A map that didn't come is asked for again after so long, ms, so many times. */
const AGAIN = { after: 2000, times: 2 };
/** With the page in sight and the graphics context gone for this long, ms, there won't be another. */
const LOST = 3000;

/** How much of a map goes up to the graphics chip at a time when it is done gently, bytes: a couple of thousandths of a second's work. */
const STRIP = 3 << 20;
/** Between two of those whatever else is waiting goes first. (A timer would take 4 ms each time, and there are three dozen of them.) */
const breath = () =>
  new Promise<void>((done) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      done();
    };
    port2.postMessage(null);
  });
/** Whether the graphics chip has taken a strip is looked at so many times in a
 *  row, then every few ms, and for so long, ms, at most. (One that never says
 *  so is not asked again.) */
const TAKEN = { looks: 40, most: 250 };

/** `gently` is for a page with something moving on it already (lib/intro): it
 *  gets ready in small steps, since whatever holds the graphics chip up holds
 *  up everything on the screen. It then only learns afterwards that a browser
 *  can't draw the Earth, and calls this if so. Where something else goes
 *  first, `after` says when it is done: with the connection, and then the maps
 *  are fetched one at a time until it is all over, and with the graphics chip,
 *  for the maps to go up to it and then for all the rest. (They are kept
 *  unpacked until then: a hundred megabytes going up now and then stops every
 *  picture on the screen for a tenth of a second, however small the strips.) */
export function createEarthRenderer(canvas: HTMLCanvasElement, gently: (() => void) | null = null, after: { fetch: Promise<void>; over: Promise<void>; send: Promise<void>; draw: Promise<void> } | null = null): EarthRenderer {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl) return NONE;

  let U = {} as Record<UniformName, WebGLUniformLocation | null>;
  let has: Record<MapName, number> = { uBase: 0, uNightG: 0, uNightR: 0, uDay: 0 };
  let given = new Set<MapName>(); // the maps it does without
  let program: WebGLProgram | null = null;
  let buffer: WebGLBuffer | null = null;
  let textures: WebGLTexture[] = [];
  let alive = false; // the context is there and set up
  let disposed = false;
  let generation = 0; // goes up when the context is rebuilt, so late map loads from before it are dropped
  let set: Promise<boolean> = Promise.resolve(true); // whether it could be set up, once that is known
  let sharp: [number, number] | null = null; // how finely it reads a map seen at a slant. Asked for at the start: asking waits for the graphics chip, which is busy later on
  let wide = 1; // the canvas's width on the page, px

  const settled = ([name]: [MapName, string]) => has[name] > 0 || given.has(name);
  const loaded = () => WAITS.filter(settled).length / WAITS.length;
  const waitingFor = () => WAITS.find((map) => !settled(map))?.[1] ?? null;
  const self: EarthRenderer = { ok: true, loaded, waitingFor, fetched: async () => void (await Promise.all(coming)), resize, render, onchange: null, dispose };

  function compile(type: number, src: string) {
    const s = gl!.createShader(type);
    if (!s) return null;
    gl!.shaderSource(s, src);
    gl!.compileShader(s);
    // (asking waits for the answer)
    if (!gently && !gl!.getShaderParameter(s, gl!.COMPILE_STATUS)) {
      console.error(gl!.getShaderInfoLog(s));
      return null;
    }
    return s;
  }

  /** Until the graphics chip has got as far as this. (Sent the next strip before
   *  that, it would have the whole page wait, and on a first visit, with
   *  everything on the screen still to work out, that was a tenth of a second.) */
  let says = true;
  async function reached(mark: WebGLSync | null) {
    const since = performance.now();
    let looks = 0;
    do await (looks++ < TAKEN.looks ? breath() : new Promise((done) => window.setTimeout(done, 1)));
    while (mark && says && gl!.getSyncParameter(mark, gl!.SYNC_STATUS) === gl!.UNSIGNALED && (says = performance.now() - since < TAKEN.most));
    gl!.deleteSync(mark);
  }

  /** Puts a picture in a texture of its own, a strip at a time. Null when the context has gone meanwhile. */
  async function sendUp(map: ImageBitmap, light: boolean, repeat: boolean) {
    const g = gl!;
    const mine = generation;
    const tex = g.createTexture();
    if (!tex) return null;
    const { width, height } = map;
    // on a unit nothing is drawn from
    const hold = () => {
      g.activeTexture(g.TEXTURE7);
      g.bindTexture(g.TEXTURE_2D, tex);
    };
    hold();
    g.texStorage2D(g.TEXTURE_2D, Math.floor(Math.log2(Math.max(width, height))) + 1, light ? g.SRGB8_ALPHA8 : g.RGBA8, width, height);
    const rows = Math.max(1, Math.floor(STRIP / (width * 4)));
    let sent: WebGLSync | null = null;
    for (let y = 0; y < height; y += rows) {
      await reached(sent);
      if (disposed || mine !== generation || g.isContextLost()) return null;
      hold();
      g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      g.pixelStorei(g.UNPACK_SKIP_ROWS, y);
      g.texSubImage2D(g.TEXTURE_2D, 0, 0, y, width, Math.min(rows, height - y), g.RGBA, g.UNSIGNED_BYTE, map);
      g.pixelStorei(g.UNPACK_SKIP_ROWS, 0);
      sent = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0);
      g.flush();
    }
    g.deleteSync(sent);
    g.generateMipmap(g.TEXTURE_2D);
    filter(repeat);
    return tex;
  }

  /** How the texture that is bound is read. */
  function filter(repeat: boolean) {
    const g = gl!;
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, repeat ? g.REPEAT : g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    if (sharp) g.texParameterf(g.TEXTURE_2D, ...sharp);
  }

  // One map after another.
  let turn: Promise<unknown> = Promise.resolve();
  let line = after?.fetch;
  const coming: Promise<void>[] = [];
  /** The same map as `loadMap` loads, without ever holding the page or the graphics chip up. */
  async function easeIn(unit: number, name: MapName, file: string, repeat: boolean, light: boolean) {
    const g = gl!;
    const mine = generation;
    const get = async () => {
      const answer = await fetch(MAPS + file, { priority: "high" });
      if (!answer.ok) throw new Error(`${file} ${answer.status}`);
      return answer.blob();
    };
    const got = line ? Promise.race([line, after!.over]).then(get) : get();
    const came = got.then(() => {}, () => {});
    coming.push(came);
    if (line) line = came;
    const map = await createImageBitmap(await got, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
    const before = turn;
    const up = (async () => {
      await before;
      await after?.send;
      return disposed || mine !== generation ? null : sendUp(map, light, repeat);
    })();
    turn = up.catch(() => {});
    const tex = await up;
    map.close();
    if (!tex) return;
    if (!(await set) || disposed || mine !== generation) return g.deleteTexture(tex);
    textures.push(tex);
    g.activeTexture(g.TEXTURE0 + unit);
    g.bindTexture(g.TEXTURE_2D, tex);
    g.uniform1i(U[name], unit);
    has[name] = 1;
    self.onchange?.();
  }

  function loadMap(unit: number, name: MapName, file: string, repeat: boolean, light: boolean) {
    const g = gl!;
    const mine = generation;
    const tex = g.createTexture();
    if (!tex) return;
    textures.push(tex);
    g.activeTexture(g.TEXTURE0 + unit);
    g.bindTexture(g.TEXTURE_2D, tex);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
    g.uniform1i(U[name], unit);
    const img = new Image();
    const upload = () => {
      if (disposed || mine !== generation || !alive) return;
      g.activeTexture(g.TEXTURE0 + unit);
      g.bindTexture(g.TEXTURE_2D, tex);
      g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      g.texImage2D(g.TEXTURE_2D, 0, light ? g.SRGB8_ALPHA8 : g.RGBA, g.RGBA, g.UNSIGNED_BYTE, img);
      g.generateMipmap(g.TEXTURE_2D);
      filter(repeat);
      has[name] = 1;
      self.onchange?.();
    };
    // Decoded off the main thread where the browser can, so a 13 megapixel map
    // arriving doesn't stall a frame of the opening animation. If the browser
    // hasn't said it's decoded shortly after it has loaded (some hold decode()
    // back in a background tab), it goes up anyway.
    let sent = false;
    const send = () => {
      if (sent) return;
      sent = true;
      upload();
    };
    img.decoding = "async";
    // The first screen is made of these, so they go ahead of the page's other
    // pictures, which the opening also waits for but nobody sees yet.
    img.fetchPriority = "high";
    img.addEventListener("load", () => window.setTimeout(send, 400), { once: true });
    let tries = 0;
    img.addEventListener("error", () => {
      if (disposed || mine !== generation) return;
      if (++tries <= AGAIN.times) return void window.setTimeout(() => (img.src = MAPS + file), AGAIN.after);
      given.add(name);
      self.onchange?.();
    });
    img.src = MAPS + file;
    img.decode().then(send, () => {});
  }

  /** Asks for the program. */
  function write() {
    const g = gl!;
    const vs = compile(g.VERTEX_SHADER, VERT);
    const fs = compile(g.FRAGMENT_SHADER, FRAG);
    program = g.createProgram();
    if (!vs || !fs || !program) return false;
    g.attachShader(program, vs);
    g.attachShader(program, fs);
    g.linkProgram(program);
    g.deleteShader(vs);
    g.deleteShader(fs);
    return true;
  }

  function setup() {
    const g = gl!;
    const mine = ++generation;
    alive = false;
    has = { uBase: 0, uNightG: 0, uNightR: 0, uDay: 0 };
    given = new Set();
    textures = [];
    const slant = g.getExtension("EXT_texture_filter_anisotropic");
    sharp = slant && [slant.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, g.getParameter(slant.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number)];
    // Bigger maps only where the screen can show them. A phone or a tablet
    // gets the small ones whatever its pixel density: a quarter of the
    // graphics memory (which is what makes a mobile browser drop a page) and
    // about half a megabyte less to load.
    const handheld =
      Math.min(window.innerWidth, window.innerHeight) < 500 || window.matchMedia("(pointer: coarse)").matches;
    const big = !handheld && Math.max(window.innerWidth, window.innerHeight) * Math.min(2, window.devicePixelRatio || 1) > 1500;
    const maps: [number, MapName, string, boolean, boolean][] = [
      [0, "uBase", "map-base-2048.webp", true, false],
      [1, "uNightG", big ? "map-night-4096.webp" : "map-night-2048.webp", true, true],
      [2, "uNightR", big ? "map-region-3840.webp" : "map-region-1920.webp", false, true],
      [3, "uDay", "map-day-2048.webp", true, true],
    ];
    if (!gently) {
      if (!write() || !link()) return false;
      for (const map of maps) loadMap(...map);
      return true;
    }
    // The browser works the program out off to one side, where it can, and
    // says when it is done. Where it can't, that is work for the graphics
    // chip as well.
    const beside = g.getExtension("KHR_parallel_shader_compile");
    const here = () => !disposed && mine === generation && !g.isContextLost();
    set = (async () => {
      if (!beside) await after?.draw;
      if (here()) write();
      while (beside && here() && !g.getProgramParameter(program!, beside.COMPLETION_STATUS_KHR)) await new Promise((done) => window.setTimeout(done, 8));
      await after?.draw;
      if (!here()) return false;
      if (link()) return true;
      self.ok = false;
      gently();
      self.onchange?.();
      return false;
    })();
    // (one that can't be had this way may still come the ordinary way)
    for (const map of maps) easeIn(...map).catch(async () => (await set) && mine === generation && loadMap(...map));
    return true;
  }

  /** Takes the program up, if there is one. */
  function link() {
    const g = gl!;
    if (!program || !g.getProgramParameter(program, g.LINK_STATUS)) {
      console.error(program && g.getProgramInfoLog(program));
      return false;
    }
    g.useProgram(program);
    buffer = g.createBuffer();
    g.bindBuffer(g.ARRAY_BUFFER, buffer);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    const loc = g.getAttribLocation(program, "p");
    g.enableVertexAttribArray(loc);
    g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0);
    U = {} as typeof U;
    for (const n of UNIFORMS) U[n] = g.getUniformLocation(program, n);
    g.uniform4f(U.uRegion, -112, 62, 60, 54);
    g.disable(g.BLEND);
    g.viewport(0, 0, canvas.width, canvas.height);
    alive = true;
    return true;
  }

  // A phone can take the graphics context away while the page is in the
  // background. Saying we'll handle it lets the browser hand one back. Where
  // it doesn't, the page goes on without the live Earth.
  let missing = 0;
  const onLost = (e: Event) => {
    e.preventDefault();
    alive = false;
    let left = LOST;
    window.clearInterval(missing);
    missing = window.setInterval(() => {
      if (document.hidden || (left -= 250) > 0) return;
      window.clearInterval(missing);
      self.ok = false;
      self.onchange?.();
    }, 250);
  };
  const onRestored = () => {
    window.clearInterval(missing);
    if (disposed) return;
    self.ok = setup();
    self.onchange?.();
  };

  function resize(scale: number) {
    wide = Math.max(1, canvas.clientWidth);
    const w = Math.max(1, Math.round(canvas.clientWidth * scale));
    const h = Math.max(1, Math.round(canvas.clientHeight * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    if (alive) gl!.viewport(0, 0, w, h);
  }

  function render(cam: Camera, sun: Vec3, fade = 1, dawn?: Dawn) {
    if (!alive) return;
    const g = gl!;
    // Device px per CSS px, from the buffer itself, so the picture is right
    // whatever rounding sized it.
    const k = canvas.width / wide;
    g.uniform2f(U.uRes, canvas.width, canvas.height);
    g.uniform3fv(U.uC, cam.C);
    g.uniform3fv(U.uFwd, cam.fwd);
    g.uniform3fv(U.uRight, cam.right);
    g.uniform3fv(U.uUp, cam.up);
    g.uniform3fv(U.uSun, sun);
    g.uniform1f(U.uF, cam.f * k);
    g.uniform2f(U.uCenter, cam.cx * k, cam.cy * k);
    g.uniform1f(U.uHasRegion, has.uNightR);
    g.uniform1f(U.uHasGlobal, has.uNightG);
    g.uniform1f(U.uFade, fade);
    g.uniform1f(U.uInk, dawn?.ink ?? 1);
    g.uniform1f(U.uWake, dawn?.wake ?? -1);
    g.uniform2f(U.uSet, dawn?.bloom ?? 0, dawn?.high ?? 0);
    g.uniform1f(U.uDeep, dawn?.deep ?? 0);
    g.clearColor(0, 0, 0, 0);
    g.clear(g.COLOR_BUFFER_BIT);
    // Over the air there is nothing to draw, and while the page is read that
    // is most of the window: only the strip from there down is worked out. The
    // setting Sun's bloom reaches higher, so the opening has it all.
    const top = dawn?.bloom || cam.roll ? 0 : Math.max(0, Math.floor(skyline(cam, SKY_TOP) * k) - 2);
    if (top >= canvas.height) return;
    g.enable(g.SCISSOR_TEST);
    g.scissor(0, 0, canvas.width, canvas.height - top);
    g.drawArrays(g.TRIANGLES, 0, 3);
    g.disable(g.SCISSOR_TEST);
  }

  function dispose() {
    disposed = true;
    window.clearInterval(missing);
    canvas.removeEventListener("webglcontextlost", onLost);
    canvas.removeEventListener("webglcontextrestored", onRestored);
    if (alive) {
      for (const t of textures) gl!.deleteTexture(t);
      gl!.deleteBuffer(buffer);
      gl!.deleteProgram(program);
    }
    alive = false;
  }

  if (gl.isContextLost() || !setup()) {
    alive = false;
    return NONE;
  }
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  return self;
}
