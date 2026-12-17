import * as T from "three";
import {
  sections,
  columns,
  rows,
  available,
  type Section,
  type Choice,
} from "./shots";

// Each quadrant comprises three sideline blocks, a curved corner and two end blocks.
export function ring(t: number, offset: number, y: number) {
  t = (t + 24) % 24;
  const q = Math.floor(t / 6);
  const u = q % 2 ? 6 - (t % 6) : t % 6;
  const a = ((u - 3) * Math.PI) / 2;
  const radius = 14 + offset;
  const x =
    u < 3 ? 26 + radius : u < 4 ? 26 + radius * Math.cos(a) : 13 * (6 - u);
  const z = u < 3 ? 15 * u : u < 4 ? 45 + radius * Math.sin(a) : 45 + radius;
  return new T.Vector3(q === 1 || q === 2 ? -x : x, y, q >= 2 ? -z : z);
}
export function at(s: Section, row: number, col: number) {
  const t = s.side + 0.048 + (0.904 * col) / columns;
  return ring(
    t,
    (s.upper ? 14 : 0) + row * 0.94,
    (s.upper ? 10.3 : 0.6) + row * (s.upper ? 0.71 : 0.56),
  );
}
export function seatPoint(c: Choice) {
  return at(c.section, c.row - 0.5, c.seat - 0.5);
}
export function normal(s: Section) {
  const end = at(s, 6, 18)
    .sub(at(s, 6, 0))
    .normalize();
  return new T.Vector3(end.z, 0, -end.x);
}
function surface(s: Section) {
  const points: number[] = [],
    indices: number[] = [];
  for (let j = 0; j <= columns; j++) {
    for (const r of [0, rows]) points.push(...at(s, r, j).toArray());
    const a = j * 2;
    if (j < columns) indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geo.setIndex(indices);
  return geo;
}
export function seating(scene: T.Scene) {
  const cyan = 0x00defe;
  const pads = sections.map((s) => {
    const pad = new T.Mesh(
      surface(s),
      new T.MeshBasicMaterial({
        color: s.upper ? 0x145080 : 0x196598,
        side: T.DoubleSide,
        toneMapped: false,
      }),
    );
    scene.add(pad);
    return pad;
  });
  const seats = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshStandardMaterial({ roughness: 0.6 }),
    sections.length * rows * columns,
  );
  const backs = new T.InstancedMesh(
    seats.geometry,
    seats.material,
    seats.count,
  );
  const dummy = new T.Object3D();
  const per = rows * columns;
  sections.forEach((s, i) => {
    for (let j = 0; j < per; j++) {
      const r = Math.floor(j / columns),
        c = j % columns;
      const a = at(s, r + 0.5, c),
        b = at(s, r + 0.5, c + 1);
      const width = a.distanceTo(b);
      dummy.position.copy(a).lerp(b, 0.5);
      dummy.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x);
      dummy.position.y += 0.34;
      dummy.scale.set(width * 0.89, 0.16, 0.64);
      dummy.updateMatrix();
      seats.setMatrixAt(i * per + j, dummy.matrix);
      dummy.translateZ(-0.27);
      dummy.position.y += 0.24;
      dummy.scale.set(width * 0.91, 0.51, 0.12);
      dummy.updateMatrix();
      backs.setMatrixAt(i * per + j, dummy.matrix);
    }
  });
  scene.add(seats, backs);
  let last = -1,
    detail = false, previousMode:Choice["mode"]|undefined;
  function update(c: Choice) {
    const selected = sections.indexOf(c.section);
    const close = c.mode === "section" || c.mode === "seat";
    function paint(i: number) {
      const s = sections[i];
      const active = c.mode === "overview" ? c.section.stand === s.stand : selected === i;
      const mapColor = s.upper ? 0x831936 : 0xae2038;
      pads[i].material.color.set(
        active && !close && c.mode !== "arrival"
          ? cyan
          : close
            ? 0x08192c
            : s.upper
              ? 0x75182f
              : 0x971b31,
      );
      for (let j = 0; j < per; j++) {
        const r = Math.floor(j / columns) + 1,
          n = (j % columns) + 1;
        let color = mapColor;
        if (active && !close && c.mode !== "arrival") color = cyan;
        if (close)
          color =
            active && c.mode === "section"
              ? available(s, r, n)
                ? cyan
                : 0x102139
              : mapColor;
        if (active && c.mode === "section" && r === c.row && n === c.seat)
          color = 0xffbf36;
        const tint = new T.Color(color).multiplyScalar(
          0.83 + ((j * 17) % 9) * 0.034,
        );
        seats.setColorAt(i * per + j, tint);
        backs.setColorAt(i * per + j, tint);
      }
    }
    if (last < 0 || close !== detail || c.mode!==previousMode) sections.forEach((_, i) => paint(i));
    else if(c.mode==="overview"){
      if(sections[last].stand===c.section.stand)return;
      sections.forEach((s,i)=>{
        if(s.stand===sections[last].stand||s.stand===c.section.stand)paint(i);
      });
    }
    else {
      paint(last);
      paint(selected);
    }
    previousMode=c.mode;
    detail = close;
    last = selected;
    seats.instanceColor!.needsUpdate = backs.instanceColor!.needsUpdate = true;
  }
  // Blend old and new section colors on the GPU.
  const source=new T.InstancedBufferAttribute(new Float32Array(seats.count*3),3);
  seats.geometry.setAttribute("previousTint",source);
  const mixAmount={value:1};
  seats.material.onBeforeCompile=shader=>{
    shader.uniforms.tintProgress=mixAmount;
    shader.vertexShader="attribute vec3 previousTint; uniform float tintProgress;\n"+
      shader.vertexShader.replace("#include <color_vertex>",
        "#include <color_vertex>\nvColor.rgb = mix(previousTint, vColor.rgb, tintProgress);");
  };
  const oldPads=pads.map(p=>p.material.color.clone());
  const newPads=pads.map(p=>p.material.color.clone());
  function transition(c:Choice){
    source.array.set(seats.instanceColor!.array);
    source.needsUpdate=true;
    pads.forEach((p,i)=>oldPads[i].copy(p.material.color));
    update(c);
    pads.forEach((p,i)=>newPads[i].copy(p.material.color));
    blend(0);
  }
  function blend(k:number){
    mixAmount.value=k;
    pads.forEach((p,i)=>p.material.color.lerpColors(oldPads[i],newPads[i],k));
  }
  function finish(){mixAmount.value=1;}
  function showSeats(enabled:boolean){
    seats.visible=backs.visible=enabled;
  }
  // Limit exact ray tests to the active block's cushions and backs.
  const ray = new T.Raycaster();
  const targets = new T.InstancedMesh(seats.geometry, seats.material, per * 2);
  const matrix = new T.Matrix4();
  let targetSection = -1;
  function pick(camera: T.Camera, x: number, y: number, c: Choice) {
    ray.setFromCamera(new T.Vector2(x, y), camera);
    if (c.mode === "overview" || c.mode === "block") {
      const hit = ray.intersectObjects(pads, false)[0];
      if (hit && (c.mode !== "block" || sections[pads.indexOf(hit.object as typeof pads[number])].stand === c.section.stand))
        return {
          ...c,
          section: sections[pads.indexOf(hit.object as (typeof pads)[number])],
          row: 6,
          seat: 11,
        };
      return;
    }
    const index = sections.indexOf(c.section);
    if (index !== targetSection) {
      for (let j = 0; j < per; j++) {
        seats.getMatrixAt(index * per + j, matrix);
        targets.setMatrixAt(j, matrix);
        backs.getMatrixAt(index * per + j, matrix);
        targets.setMatrixAt(j + per, matrix);
      }
      targets.computeBoundingSphere();
      targetSection = index;
    }
    const hit = ray.intersectObject(targets, false)[0];
    if (hit?.instanceId === undefined) return;
    const j = hit.instanceId % per;
    return { ...c, row: Math.floor(j / columns) + 1, seat: (j % columns) + 1 };
  }
  return { pick, update, transition, blend, finish, showSeats };
}
