"use client";

import { useEffect, useRef } from "react";
import { theFlight } from "@/lib/intro/gate";
import { LINES } from "@/lib/lynxsat/lines";

/** The longest the page's opening waits for the model, ms from the page's
 *  start. Past it the opening goes ahead and the model finishes behind it. */
const HOLD_MOST = 6000;

/**
 * LynxSat's picture and its demo, the two parts of its project row that
 * follow the text: a live 3D model of the cube (lib/lynxsat) in the frame a
 * screenshot would have, and under or beside it a button that pushes the
 * cube, a switch for its controller, two readouts and a line that says what
 * is happening.
 *
 * three.js and the model are fetched after the page, not with it. Setting the
 * model up takes the page's attention for a moment (its shaders most of all),
 * so the opening waits for it the way it waits for the screenshots
 * (lib/earth/coast.ts). data-shot on the frame says where it has got to:
 * "wait" as the server sent it, then "ready", or "failed" when it can't
 * start. It also says "ready" once HOLD_MOST is up, whatever is left to do.
 */
export default function LynxSat() {
  const stageRef = useRef<HTMLDivElement>(null);
  const demoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const demo = demoRef.current;
    if (!stage || !demo) return;

    // When the opening began. A model still starting by then keeps clear of
    // it (lib/lynxsat/testbed.ts).
    const root = stage.closest<HTMLElement>(".coast");
    let openedAt: number | undefined;
    let opened = () => {};
    const opening = new Promise<void>((resolve) => (opened = resolve));
    const noteOpening = () => {
      if (openedAt !== undefined || root?.dataset.scene !== "on") return;
      openedAt = performance.now();
      opened();
    };
    const sceneWatch = new MutationObserver(noteOpening);
    if (root) sceneWatch.observe(root, { attributes: true, attributeFilter: ["data-scene"] });
    noteOpening();

    let gone = false;
    let stop: (() => void) | undefined;
    const settle = (shot: "ready" | "failed") => {
      if (!gone) stage.dataset.shot = shot;
    };
    const cap = window.setTimeout(
      () => {
        if (stage.dataset.shot === "wait") settle("ready");
      },
      Math.max(0, HOLD_MOST - performance.now()),
    );
    // Where the page opens on its film (lib/intro), building the model would
    // make that stumble. So it is only fetched meanwhile, last of all, and
    // built once the opening is over, which doesn't wait for it then.
    const filmed = theFlight.holds;
    if (filmed) settle("ready");
    let build = () => {};
    (filmed ? theFlight.whenPage().then((page) => page?.fetched) : Promise.resolve())
      .then(() => import("@/lib/lynxsat/testbed"))
      .then(({ startTestbed }) => {
        if (gone) return;
        build = () => {
          stop = startTestbed({
            stage,
            demo,
            openedAt: () => openedAt,
            after: filmed ? opening : undefined,
            onSettled: (started) => settle(started ? "ready" : "failed"),
          });
        };
        build();
      })
      .catch((err) => {
        console.error("LynxSat's model could not be loaded.", err);
        settle("failed");
      });

    // A phone can take the graphics chip away from a page in the background.
    // The still stands in again then, and once the chip is back the model is
    // built anew. (It is only given back to a page that says it can go on.)
    const canvas = stage.querySelector("canvas");
    const onLost = (e: Event) => {
      e.preventDefault();
      stop?.();
    };
    const onRestored = () => build();
    canvas?.addEventListener("webglcontextlost", onLost);
    canvas?.addEventListener("webglcontextrestored", onRestored);

    return () => {
      gone = true;
      window.clearTimeout(cap);
      sceneWatch.disconnect();
      canvas?.removeEventListener("webglcontextlost", onLost);
      canvas?.removeEventListener("webglcontextrestored", onRestored);
      stop?.();
      stage.dataset.shot = "wait";
    };
  }, []);

  // The frame's corner brackets close in and flash the first time the model
  // is scrolled to, as they do round a screenshot (ViewfinderLock.tsx, which
  // can't be used here: this frame carries data-shot and is the model's own
  // element).
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = stage.getBoundingClientRect();
    if (!rect.width || (rect.top < window.innerHeight && rect.bottom > 0)) return;

    stage.dataset.lock = "armed";
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        stage.dataset.lock = "on";
      },
      { threshold: 0.35 },
    );
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <div ref={stageRef} data-shot="wait" className="project-shot viewfinder mt-5 max-w-2xl p-2 m-testbed-stage">
        <div className="m-testbed-view">
          {/* The model's own first picture, for whoever gets here before it is built. Fetched with the page, as every picture on it is. */}
          {/* eslint-disable-next-line @next/next/no-img-element -- one small file, see-through as the canvas is */}
          <img className="m-testbed-still" src="/lynxsat/still.webp" alt="" width={1200} height={749} decoding="async" />
          <canvas
            className="m-testbed-canvas"
            role="img"
            aria-label="A 3D model of LynxSat: a small cube satellite on a rod turns itself with a brass wheel inside it to keep its camera on a model of a spent rocket stage. Drag to look around."
          />
        </div>
      </div>
      <div ref={demoRef} className="m-demo">
        <div className="m-demo-bar">
          <div className="m-demo-controls">
            <button type="button" className="m-demo-push">
              Push it
            </button>
            <button type="button" className="m-demo-switch" role="switch" aria-checked="true">
              <span className="m-demo-track" aria-hidden="true" />
              Tracking
            </button>
          </div>
          <dl className="m-demo-read">
            <div>
              <dt>Off target</dt>
              <dd data-read="off">0°</dd>
            </div>
            <div>
              <dt>Wheel</dt>
              <dd data-read="wheel">0 rpm</dd>
            </div>
          </dl>
        </div>
        <p className="m-demo-note">
          <span className="m-demo-say" aria-live="polite">
            {LINES.hold}
          </span>
          {" Drag to look around."}
        </p>
      </div>
    </>
  );
}
