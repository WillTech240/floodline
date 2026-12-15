import { Vector3, MathUtils, PerspectiveCamera } from "three";
import { at, normal, seatPoint } from "./seating";
import type { Choice } from "./shots";
export type Pose = {
  position: Vector3;
  yaw: number;
  pitch: number;
  fov: number;
};
export function pose(c: Choice, aspect: number): Pose {
  const s = c.section,
    center = at(s, 6, 9);
  let position: Vector3,
    target = new Vector3(0, 6, 0),
    fov = 40;
  if (c.mode === "overview") {
    position = new Vector3(136, 268, 86);
    fov = MathUtils.radToDeg(2 * Math.atan(Math.max(0.417, 0.366 / aspect)));
  } else if (c.mode === "section") {
    const span = at(s, 6, 0).distanceTo(at(s, 6, 18));
    const distance = Math.max(25, (span * 0.94) / aspect, span * 0.73);
    position = center
      .clone()
      .addScaledVector(normal(s), -Math.min(distance, 50));
    position.y = center.y + Math.min(distance, 50) * 0.34;
    target = center;
    fov = MathUtils.radToDeg(
      2 *
        Math.atan(
          Math.max(0.38, (span * 0.72) / (aspect * Math.min(distance, 50))),
        ),
    );
  } else {
    position = seatPoint(c);
    position.y += 1.15;
    target.y = 1;
    fov = aspect < 1 ? 79 : 68;
  }
  const d = target.sub(position);
  return {
    position,
    yaw: Math.atan2(-d.x, -d.z),
    pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)),
    fov,
  };
}
export function interpolate(
  a: Pose,
  b: Pose,
  t: number,
  high: boolean,
  section: Choice["section"],
  reverse: boolean,
) {
  const k = t * t * (3 - 2 * t);
  const position = a.position.clone().lerp(b.position, k);
  const fov = MathUtils.lerp(a.fov, b.fov, k);
  if (high) {
    // Keep the camera pointed inside the bowl while crossing the roof.
    const into = reverse ? 1 - k : k;
    const arc = Math.sin(Math.PI * into);
    const target = new Vector3(0, 6, 0).lerp(at(section, 6, 9), into);
    const middle = normal(section).multiplyScalar(-18);
    position.x = MathUtils.lerp(position.x, middle.x, arc * arc);
    position.z = MathUtils.lerp(position.z, middle.z, arc * arc);
    const d = target.sub(position);
    const pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
    const yaw = Math.atan2(-d.x, -d.z);
    return { position, yaw, pitch, fov };
  }
  position.y += Math.sin(Math.PI * k) * 1.8;
  const delta = b.yaw - a.yaw;
  const turn = reverse ? Math.min(1, t / 0.47) : Math.max(0, (t - 0.53) / 0.47);
  const u = turn * turn * (3 - 2 * turn);
  return {
    position,
    yaw: a.yaw + Math.atan2(Math.sin(delta), Math.cos(delta)) * u,
    pitch: MathUtils.lerp(a.pitch, b.pitch, k),
    fov,
  };
}
export function apply(camera: PerspectiveCamera, p: Pose) {
  camera.position.copy(p.position);
  camera.rotation.set(p.pitch, p.yaw, 0, "YXZ");
  camera.fov = p.fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
