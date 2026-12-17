import { CatmullRomCurve3, Vector3, MathUtils, PerspectiveCamera } from "three";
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
    position = new Vector3(-228,179,-168);
    fov = MathUtils.radToDeg(2*Math.atan(Math.max(.44,.39/aspect)));
  } else if (c.mode === "overview") {
    position = new Vector3(-22, 177, 0);
    fov = MathUtils.radToDeg(2 * Math.atan(Math.max(0.56, 0.55 / aspect)));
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
const {lerp, smootherstep} = MathUtils;
const turn = (a:number,b:number) => Math.atan2(Math.sin(b-a),Math.cos(b-a));
const ease = (t:number) => (1-Math.cos(Math.PI*t))/2;

function aimed(position:Vector3, target:Vector3, fov:number):Pose {
  const d=target.clone().sub(position);
  return {position, fov, yaw:Math.atan2(-d.x,-d.z), pitch:Math.atan2(d.y,Math.hypot(d.x,d.z))};
}

// Keep the center circle in frame while the camera spirals down.
export function entry(a:Pose,b:Pose,t:number):Pose {
  const k=ease(t);
  const radius=(p:Pose)=>Math.hypot(p.position.x,p.position.z);
  const r=lerp(radius(a),radius(b),k);
  const angle=a.yaw+turn(a.yaw,b.yaw)*k;
  const pos=new Vector3(r*Math.sin(angle),lerp(a.position.y,b.position.y,k)+24*Math.sin(Math.PI*k),r*Math.cos(angle));
  return aimed(pos,new Vector3(0,6,0),lerp(a.fov,b.fov,k));
}

// One uninterrupted flight through the roof to the sample seat.
export function makeTour(a:Pose,b:Pose) {
  const eye=b.position;
  const near=eye.clone().multiplyScalar(.65);
  near.y=eye.y+4;
  const start=a.position;
  const path=new CatmullRomCurve3([
    start,new Vector3(start.x*.64,166,start.z*.47),
    new Vector3(-72,118,-10),new Vector3(-18,63,3),
    new Vector3(3,32,9),near,eye
  ]);
  const target=eye.clone();
  target.y-=1;
  const facing=Math.atan2(-eye.x,-eye.z);
  return (t:number):Pose=>{
    const position=path.getPoint(t*t*(3-2*t));
    const focus=new Vector3(0,6,0).lerp(target,smootherstep(t,.15,.75));
    const look=aimed(position,focus,lerp(a.fov,b.fov,smootherstep(t,.18,.94)));
    const heading=t<.61?look.yaw:lerp(facing+turn(facing,look.yaw),facing,smootherstep(t,.61,.75));
    look.yaw=heading+turn(facing,b.yaw)*smootherstep(t,.61,1);
    look.pitch=lerp(look.pitch,b.pitch,smootherstep(t,.58,.86));
    return look;
  };
}

export function flight(a:Pose,b:Pose,t:number,seat:boolean,vip:boolean):Pose {
  const k=ease(t);
  const fov=lerp(a.fov,b.fov,k);
  const position=a.position.clone().lerp(b.position,k);
  const yaw=a.yaw+turn(a.yaw,b.yaw)*k;
  const arc=Math.sin(Math.PI*k);
  if(!seat){
    position.y+=arc*4;
    position.x+=Math.cos(yaw)*arc*5;
    position.z-=Math.sin(yaw)*arc*5;
    return {position,yaw,pitch:lerp(a.pitch,b.pitch,k),fov};
  }
  const approach=b.position.clone().multiplyScalar(vip ? .72 : .85);
  approach.y=b.position.y+(vip?0:2);
  const start=a.position.clone().lerp(approach,.48);
  start.y+=vip?0:2.3;
  // Level out under the lounge lintel.
  const q=1-k;
  position.copy(a.position).multiplyScalar(q*q*q)
    .addScaledVector(start,3*q*q*k).addScaledVector(approach,3*q*k*k)
    .addScaledVector(b.position,k*k*k);
  return {position,fov,yaw,pitch:lerp(a.pitch,b.pitch,k)-.085*arc};
}
export function apply(camera: PerspectiveCamera, p: Pose) {
  camera.position.copy(p.position);
  camera.rotation.set(p.pitch, p.yaw, 0, "YXZ");
  camera.fov = p.fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
