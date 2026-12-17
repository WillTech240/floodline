import { Vector3, MathUtils, PerspectiveCamera } from "three";
import { at, normal, seatPoint, ring } from "./seating";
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
  if (c.mode === "arrival") {
    position = new Vector3(179,195,118);
    fov = MathUtils.radToDeg(2*Math.atan(Math.max(.46,.41/aspect)));
  } else if (c.mode === "overview") {
    position = new Vector3(39, 270, 0);
    fov = MathUtils.radToDeg(2 * Math.atan(Math.max(0.375, 0.36 / aspect)));
  } else if(c.mode==="block"){
    const side = Math.floor((s.side+3)/6)*6;
    target=ring(side,12,9);
    position=ring(side,-26,81);
    fov=MathUtils.radToDeg(2*Math.atan(Math.max(.39,(side%12===0?.72:.54)/aspect)));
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
    position = c.vip ? ring(s.side+.5,12.33,7.61) : seatPoint(c);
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
  reverse: boolean,
  vip:boolean,
) {
  const k = t * t * (3 - 2 * t);
  const position = a.position.clone().lerp(b.position, k);
  const fov = MathUtils.lerp(a.fov, b.fov, k);
  if (high) {
    // Orbit above the pitch before descending toward the chosen bay.
    position.y += Math.sin(Math.PI*k)*12;
    const delta=b.yaw-a.yaw;
    return { position, yaw:a.yaw+Math.atan2(Math.sin(delta),Math.cos(delta))*k,
      pitch:MathUtils.lerp(a.pitch,b.pitch,k), fov };
  }
  if(vip){
    // Approach from the pitch side and pass under the lounge lintel.
    const eye=reverse?a.position:b.position, start=reverse?b.position:a.position;
    const into=reverse?1-k:k;
    const approach=eye.clone().multiplyScalar(.78);
    approach.y=eye.y;
    position.lerpVectors(start,approach,MathUtils.smoothstep(into,0,.7));
    position.lerp(eye,MathUtils.smoothstep(into,.58,1));
  }else position.y += Math.sin(Math.PI * k) * 1.8;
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
