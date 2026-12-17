import * as T from "three";
import {ring} from "./seating";

const V = T.Vector3;
export function architecture(scene:T.Scene) {
  const roof = new T.Group();
  scene.add(roof);
  const steel = new T.MeshStandardMaterial({color:0x253049,side:T.DoubleSide,flatShading:true});
  const glass = new T.MeshBasicMaterial({color:0xb62342,side:T.DoubleSide});
  const light = new T.MeshBasicMaterial({color:0xff987a});
  const ice = new T.MeshBasicMaterial({color:0x9eeaff});
  const box = new T.BoxGeometry();
  function strut(parent:T.Object3D,a:T.Vector3,b:T.Vector3,w:number,mat:T.Material) {
    const part = new T.Mesh(box,mat);
    part.position.lerpVectors(a,b,.5);
    part.scale.set(w,w,a.distanceTo(b));
    part.lookAt(b);
    parent.add(part);
  }
  function face(parent:T.Object3D,mat:T.Material,...points:T.Vector3[]) {
    const g=new T.BufferGeometry().setFromPoints(points);
    g.setIndex(points.length===3?[0,1,2]:[0,1,2,0,2,3]);
    g.computeVertexNormals();
    parent.add(new T.Mesh(g,mat));
  }
  const polar=(i:number,y=32)=>new V(44*Math.cos(i*Math.PI/6),y,50*Math.sin(i*Math.PI/6));
  const blades = Array.from({length:12},(_,i)=>{
    const blade=new T.Group();
    roof.add(blade);
    const a=polar(i),b=polar(i+1), center=new V(0,35,0);
    const t=2*i;
    const outer=ring(t,32,22.2), next=ring(t+2,32,22.2);
    // Follow the circular corner bays all the way to the facade.
    for(let j=0;j<8;j++){
      const l=ring(t+j/4,32,22.2),r=ring(t+(j+1)/4,32,22.2);
      face(blade,steel,l,r,a.clone().lerp(b,(j+1)/8),a.clone().lerp(b,j/8));
    }
    face(blade,glass,center,a,b);
    strut(blade,a,b,.65,light);
    strut(blade,outer,a,.38,ice);
    strut(blade,outer,b,.55,steel);
    strut(blade,center,a,1,steel);
    for(let j=1;j<6;j++)strut(blade,center,a.clone().lerp(b,j/6),.22,steel);
    return blade;
  });
  for(const mat of [steel,glass,light,ice])mat.transparent=true;
  return (open:number)=>{
    roof.visible=open<1;
    if(!roof.visible)return;
    blades.forEach((p,i)=>{
      const a=(i+.5)*Math.PI/6;
      p.position.set(Math.cos(a)*90*open,0,Math.sin(a)*104*open);
      p.rotation.y=open*.38;
    });
    for(const mat of [steel,glass,light,ice]){

      mat.opacity=1-T.MathUtils.smoothstep(open,.35,1);
    }
  };
}
