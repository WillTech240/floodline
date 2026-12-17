import * as T from "three";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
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
  // Batch by material and move each panel toward its own perimeter anchors.
  const batches = [steel, glass, light, ice].map(mat=>{
    const parts:T.BufferGeometry[]=[];
    const folded:number[]=[];
    blades.forEach((blade,i)=>{
      blade.children.forEach(child=>{
        if(!(child instanceof T.Mesh)||child.material!==mat)return;
        child.updateMatrix();
        const g=child.geometry.clone().applyMatrix4(child.matrix);
        g.deleteAttribute("uv");
        const p=g.getAttribute("position");
        const a=i*Math.PI/6;
        for(let j=0;j<p.count;j++){
          const x=p.getX(j),z=p.getZ(j);
          const angle=Math.atan2(z/50,x/44)-a;
          const f=Math.hypot(x,z)<1 ? .5 :
            T.MathUtils.clamp(Math.atan2(Math.sin(angle),Math.cos(angle))*6/Math.PI,0,1);
          const end=ring(2*i+2*f,31,22.2);
          if(Math.hypot(x,z)>60)end.set(x,22.2,z);
          folded.push(end.x,22.2+(p.getY(j)-22)*.012,end.z);
        }
        parts.push(g);
      });
    });
    const joined=mergeGeometries(parts);
    joined.morphAttributes.position=[new T.Float32BufferAttribute(folded,3)];
    parts.forEach(g=>g.dispose());
    const mesh=new T.Mesh(joined,mat);
    mesh.frustumCulled=false;
    roof.add(mesh);
    return mesh;
  });
  for(const blade of blades){
    roof.remove(blade);
    blade.children.forEach(o=>{if(o instanceof T.Mesh && o.geometry!==box)o.geometry.dispose()});
  }
  box.dispose();
  return (open:number)=>{
    roof.visible=open<1;
    for(const mesh of batches)mesh.morphTargetInfluences![0]=open;
  };
}
