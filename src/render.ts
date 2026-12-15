import * as T from "three";
import { apply, pose, interpolate } from "./camera";
import { at, seating } from "./seating";
import { createStadium } from "./stadium";
import { available, type Choice } from "./shots";
export function mount(
  host: HTMLElement,
  first: Choice,
  change: (c: Choice, enter: boolean) => void,
  loss: () => void,
) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  const canvas = renderer.domElement;
  const { scene, sky, canopy } = createStadium();
  const model = seating(scene);
  const camera = new T.PerspectiveCamera(50, 1, 0.05, 1100);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const label = document.querySelector<HTMLElement>("#pin")!;
  let current = first,
    view = pose(current, 1),
    busy = false,
    frame = 0;
  let yaw = 0,
    tilt = 0,
    targetYaw = 0,
    targetTilt = 0;
  const events = new AbortController();
  canvas.addEventListener("webglcontextlost", loss, { signal: events.signal });
  host.replaceChildren(canvas);
  function draw() {
    apply(camera, view);
    sky.position.copy(view.position);
    canopy.visible = view.position.y < 23.1;
    const point = at(current.section, 6, 9);
    point.y += 0.7;
    point.project(camera);
    label.style.left = (point.x + 1) * 50 + "%";
    label.style.top =
      ((1 - point.y) * 50 * host.clientHeight) /
        host.parentElement!.clientHeight +
      (100 * host.offsetTop) / host.parentElement!.clientHeight +
      "%";
    label.hidden = busy || current.mode !== "overview";
    renderer.render(scene, camera);
  }
  function settle() {
    cancelAnimationFrame(frame);
    busy = false;
    host.dataset.busy = "false";
    model.update(current);
    view = pose(current, camera.aspect);
    view.yaw += yaw;
    view.pitch += tilt;
    draw();
  }
  function resize() {
    camera.aspect = host.clientWidth / host.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    settle();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  model.update(first);
  resize();
  function set(c: Choice) {
    const before = current;
    current = c;
    model.update(c);
    if (before.mode === c.mode) {
      if (!busy && c.mode !== "seat") draw();
      return;
    }
    cancelAnimationFrame(frame);
    yaw = tilt = targetYaw = targetTilt = 0;
    if (motion.matches) return settle();
    const start = view,
      end = pose(c, camera.aspect),
      high = [before.mode, c.mode].includes("overview");
    const duration = c.mode === "overview" ? 1000 : 850;
    busy = true;
    host.dataset.busy = "true";
    const outbound = c.mode === "overview" || before.mode === "seat";
    const early = outbound ? c : before;
    model.update(early);
    let changed = false;
    let origin = 0;
    function animate(now: number) {
      origin ||= now;
      const t = Math.min(1, (now - origin) / duration);
      if (!changed && t >= (high ? 0.57 : 0.62)) {
        model.update(c);
        changed = true;
      }
      if (t >= 1) return settle();
      view = interpolate(start, end, t, high, c.section, outbound);
      draw();
      frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
  }
  function pan(dx: number, dy: number, reset = false) {
    if (current.mode !== "seat" || busy) return;
    targetYaw = reset ? 0 : T.MathUtils.clamp(targetYaw + dx, -1.745, 1.745);
    const base = pose(current, camera.aspect);
    targetTilt = reset
      ? 0
      : T.MathUtils.clamp(
          targetTilt + dy,
          -0.96 - base.pitch,
          0.61 - base.pitch,
        );
    cancelAnimationFrame(frame);
    function move() {
      const k = motion.matches ? 1 : 0.42;
      yaw += (targetYaw - yaw) * k;
      tilt += (targetTilt - tilt) * k;
      view = { ...base, yaw: base.yaw + yaw, pitch: base.pitch + tilt };
      draw();
      if (Math.abs(targetYaw - yaw) + Math.abs(targetTilt - tilt) > 0.001)
        frame = requestAnimationFrame(move);
    }
    frame = requestAnimationFrame(move);
  }
  let drag: PointerEvent | undefined;
  function pick(e: PointerEvent, enter: boolean) {
    if (busy || current.mode === "seat") return;
    const rect = canvas.getBoundingClientRect();
    const hit = model.pick(
      camera,
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((e.clientY - rect.top) / rect.height) * 2,
      current,
    );
    if (!hit || !available(hit.section, hit.row, hit.seat)) return;
    if (
      !enter &&
      hit.section === current.section &&
      hit.row === current.row &&
      hit.seat === current.seat
    )
      return;
    change(hit, enter);
  }
  canvas.onpointerdown = (e) => {
    drag = e;
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointercancel = () => (drag = undefined);
  canvas.onpointermove = (e) => {
    if (current.mode === "seat") {
      if (drag) {
        pan(
          (e.clientX - drag.clientX) * 0.005,
          (e.clientY - drag.clientY) * 0.004,
        );
        drag = e;
      }
    } else if (e.pointerType === "mouse" && !drag) pick(e, false);
  };
  canvas.onpointerup = (e) => {
    if (
      drag &&
      Math.hypot(drag.clientX - e.clientX, drag.clientY - e.clientY) < 9
    )
      pick(e, e.pointerType === "mouse");
    drag = undefined;
  };
  return {
    set,
    pan,
    dispose() {
      observer.disconnect();
      events.abort();
      cancelAnimationFrame(frame);
      scene.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Sprite) {
          o.geometry.dispose();
          o.material.map?.dispose();
          o.material.dispose();
        }
      });
      renderer.dispose();
      canvas.remove();
    },
  };
}
