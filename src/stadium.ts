import * as T from "three";

const TAU = Math.PI * 2;
import { ring } from "./seating";

function rng(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function basic(color: number) {
  return new T.MeshBasicMaterial({ color, side: T.DoubleSide });
}
function metal(color: number, roughness = 0.62) {
  return new T.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.2,
    side: T.DoubleSide,
  });
}

function batches(
  parent: T.Object3D,
  geometry: T.BufferGeometry,
  mat: T.Material,
  entries: { pos: T.Vector3; size: T.Vector3; rot?: number; color?: T.Color }[],
) {
  const mesh = new T.InstancedMesh(geometry, mat, entries.length);
  const proxy = new T.Object3D();
  entries.forEach(({ pos, size, rot, color }, i) => {
    proxy.position.copy(pos);
    proxy.scale.copy(size);
    proxy.rotation.y = rot ?? 0;
    proxy.updateMatrix();
    mesh.setMatrixAt(i, proxy.matrix);
    if (color) mesh.setColorAt(i, color);
  });
  parent.add(mesh);
}

function beams(
  parent: T.Object3D,
  lines: [T.Vector3, T.Vector3][],
  material: T.Material,
  width: number,
) {
  const mesh = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    material,
    lines.length,
  );
  const proxy = new T.Object3D(),
    up = new T.Vector3(0, 1, 0),
    direction = new T.Vector3();
  lines.forEach(([a, b], i) => {
    proxy.position.copy(a).lerp(b, 0.5);
    direction.subVectors(b, a);
    proxy.scale.set(width, direction.length(), width);
    proxy.quaternion.setFromUnitVectors(up, direction.normalize());
    proxy.updateMatrix();
    mesh.setMatrixAt(i, proxy.matrix);
  });
  parent.add(mesh);
}

function texture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function pitchMap() {
  return texture(1024, 1536, (ctx) => {
    const random = rng(47);
    ctx.fillStyle = "#234526";
    ctx.fillRect(0, 0, 1024, 1536);
    const sx = 1024 / 78,
      sy = 1536 / 117;
    ctx.setTransform(sx, 0, 0, sy, 512, 768);
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 ? "#16643f" : "#248350";
      ctx.fillRect(-39, -58.5 + i * 9.75, 78, 9.77);
    }
    for (let i = 0; i < 102000; i++) {
      const x = random() * 78 - 39,
        y = random() * 117 - 58.5;
      ctx.fillStyle =
        random() > 0.5 ? "rgba(164,197,105,.21)" : "rgba(9,28,12,.27)";
      ctx.fillRect(x, y, 0.06 + random() * 0.13, 0.03 + random() * 0.2);
    }
    ctx.strokeStyle = "#d6e7d1";
    ctx.fillStyle = "#e9efe4";
    ctx.lineWidth = 0.16;
    ctx.strokeRect(-34, -52.5, 68, 105);
    ctx.beginPath();
    ctx.moveTo(-34, 0);
    ctx.lineTo(34, 0);
    ctx.stroke();
    const circle = (x: number, z: number, r: number, fill = false) => {
      ctx.beginPath();
      ctx.arc(x, z, r, 0, TAU);
      if (fill) ctx.fill();
      else ctx.stroke();
    };
    circle(0, 0, 9.15);
    circle(0, 0, 0.23, true);
    for (const side of [-1, 1]) {
      const end = side * 52.5;
      ctx.strokeRect(-20.16, Math.min(end, end - side * 16.5), 40.32, 16.5);
      ctx.strokeRect(-9.16, Math.min(end, end - side * 5.5), 18.32, 5.5);
      const spot = end - side * 11;
      circle(0, spot, 0.2, true);
      const angle = Math.asin(5.5 / 9.15);
      ctx.beginPath();
      ctx.arc(
        0,
        spot,
        9.15,
        side === 1 ? Math.PI + angle : angle,
        side === 1 ? TAU - angle : Math.PI - angle,
      );
      ctx.stroke();
      for (const x of [-34, 34]) {
        const quadrant = x < 0 ? (side < 0 ? 0 : 3) : side < 0 ? 1 : 2;
        ctx.beginPath();
        ctx.arc(
          x,
          end,
          1,
          (quadrant * Math.PI) / 2,
          ((quadrant + 1) * Math.PI) / 2,
        );
        ctx.stroke();
      }
    }
  });
}

function makeGoals(scene: T.Scene) {
  const posts: [T.Vector3, T.Vector3][] = [],
    net: number[] = [];
  const line = (a: number[], b: number[]) => net.push(...a, ...b);
  for (const side of [-1, 1]) {
    const front = side * 52.55,
      back = side * 54.5;
    const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
    const w = 3.66,
      h = 2.44;
    posts.push(
      [v(-w, 0.06, front), v(-w, h, front)],
      [v(w, 0.06, front), v(w, h, front)],
      [v(-w, h, front), v(w, h, front)],
    );
    for (const x of [-w, w])
      posts.push(
        [v(x, 0.05, back), v(x, 1.94, back)],
        [v(x, 1.94, back), v(x, h, front)],
      );
    for (let i = 0; i <= 32; i++) {
      const x = -w + (i * 2 * w) / 32;
      line([x, 0.09, back], [x, 1.94, back]);
      line([x, 1.94, back], [x, h, front]);
    }
    for (let i = 0; i <= 10; i++) {
      const y = 0.09 + i * 0.185;
      line([-w, y, back], [w, y, back]);
      for (const x of [-w, w]) line([x, y, back], [x, y, front]);
    }
    for (let i = 1; i <= 8; i++) {
      const t = i / 8,
        z = T.MathUtils.lerp(back, front, t),
        y = T.MathUtils.lerp(1.94, h, t);
      line([-w, y, z], [w, y, z]);
      for (const x of [-w, w]) line([x, 0.09, z], [x, y, z]);
    }
  }
  beams(scene, posts, basic(0xeaf4f3), 0.12);
  const g = new T.BufferGeometry().setAttribute(
    "position",
    new T.Float32BufferAttribute(net, 3),
  );
  scene.add(
    new T.LineSegments(
      g,
      new T.LineBasicMaterial({
        color: 0x9fb5ae,
        transparent: true,
        opacity: 0.43,
      }),
    ),
  );
}

function makeSky(scene: T.Scene) {
  const uniforms = { twilight: { value: 0 } };
  const material = new T.ShaderMaterial({
    uniforms,
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 direction; void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
      varying vec3 direction; uniform float twilight;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
      void main(){
        vec3 d=normalize(direction);
        float horizon=exp(-max(d.y,0.)*5.);
        vec3 sky=mix(vec3(.024,.108,.203),vec3(.004,.023,.06),smoothstep(0.,.72,max(d.y,0.)));
        float west=pow(max(0.,dot(normalize(d.xz),vec2(.28,-.96))),4.);
        sky+=vec3(.32,.115,.047)*horizon*west*(.29+twilight*.71);
        vec2 uv=vec2(atan(d.x,d.z)*4.,d.y*15.);
        float n=noise(uv)+.5*noise(uv*2.04)+.25*noise(uv*4.2)+.1*noise(uv*9.);
        float cloud=smoothstep(.77,1.26,n)*(1.-smoothstep(.42,.79,d.y));
        sky=mix(sky,sky*.40+vec3(.009,.013,.021)+vec3(.05,.014,.012)*horizon*west,cloud*.74);
        float star=step(.9993,hash(floor(uv*230.)))*smoothstep(.14,.51,d.y);
        sky+=star*.14;
        gl_FragColor=vec4(sky,1.);
      }`,
  });
  const sky = new T.Mesh(new T.SphereGeometry(780, 40, 24), material);
  sky.frustumCulled = false;
  sky.renderOrder=50;
  scene.add(sky);
  return { sky, twilight: uniforms.twilight };
}

export function createStadium() {
  const scene = new T.Scene();
  scene.fog = new T.FogExp2(0x102340, 0.00075);
  scene.add(new T.HemisphereLight(0xd2e8ff, 0x354236, 2.25));
  const light = new T.DirectionalLight(0xd5e8ff, 1.58);
  light.position.set(35, 90, -35);
  scene.add(light);
  const rim = new T.DirectionalLight(0xf9b37a, 1.1);
  rim.position.set(-45, 20, 60);
  scene.add(rim);
  const { sky, twilight } = makeSky(scene);
  const canopy = arena(scene);
  hospitality(scene);
  const field = new T.Mesh(
    new T.PlaneGeometry(78, 117),
    new T.MeshStandardMaterial({ map: pitchMap(), roughness: 1 }),
  );
  field.rotation.x = -Math.PI / 2;
  field.position.y = 0.08;
  scene.add(field);
  makeGoals(scene);
  return { scene, light, rim, sky, twilight, canopy };
}

function arena(scene: T.Scene) {
  const roof = new T.Group();
  scene.add(roof);
  const dark = metal(0x14283c),
    silver = metal(0x6689a8),
    ice = basic(0xbbeaff);
  function band(
    d: number,
    h: number,
    e: number,
    k: number,
    mat: T.Material,
    parent: T.Object3D = scene,
  ) {
    const vertices: number[] = [],
      indices: number[] = [];
    for (let i = 0; i <= 288; i++) {
      vertices.push(
        ...ring(i / 12, d, h).toArray(),
        ...ring(i / 12, e, k).toArray(),
      );
      const n = i * 2;
      if (i < 288) indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    parent.add(new T.Mesh(geo, mat));
  }
  band(-2, 0.02, 0, 0.02, dark);
  band(0, 0.03, 0, 0.63, dark);
  band(0, 0.5, 0, 0.62, ice);
  band(0, 0.58, 11.3, 7.3, dark);
  band(11.3, 7.3, 14, 7.3, silver);
  band(14, 7.3, 14, 10.3, dark);
  band(13.99, 8.3, 13.99, 8.5, ice);
  band(13.99, 9.3, 13.99, 9.48, basic(0xffcb84));
  band(14, 10.28, 25.3, 18.8, dark);
  band(25.3, 18.8, 29, 18.8, dark);
  band(29, 18.8, 29, 22, dark);
  band(28.97, 20.5, 28.97, 20.76, ice);
  band(29, 22, 32, 22, silver);
  band(32, 22, 28, 0, dark);
  band(29, 22.04, 29.4, 22.04, ice);
  band(31.5, 22.04, 31.7, 22.04, basic(0x58a7d2));
  band(11.42, 7.34, 11.64, 7.34, ice);
  band(25.5, 18.85, 25.74, 18.85, basic(0x7cbdff));
  const lettering = texture(1024, 96, (ctx) => {
    ctx.font = "bold 78px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#caedff";
    ctx.fillText("F L O O D L I N E    A R E N A", 512, 77, 980);
  });
  for (const side of [-1, 1]) {
    const board = new T.Mesh(
      new T.PlaneGeometry(27, 2.3),
      new T.MeshBasicMaterial({
        map: lettering,
        transparent: true,
        depthWrite: false,
      }),
    );
    board.position.set(side * 68.7, 19.7, 0);
    board.rotation.y = (-side * Math.PI) / 2;
    roof.add(board);
  }
  for (const h of [4, 10, 16, 21])
    band(28.08 + (h * 4) / 22, h, 28.12 + (h * 4) / 22, h + 0.14, ice);
  band(32, 22, 7, 24, dark, roof);
  band(7, 24, 7, 23.45, ice, roof);
  const ribs: [T.Vector3, T.Vector3][] = [],
    columns: [T.Vector3, T.Vector3][] = [];
  const lamps = [];
  for (let i = 0; i < 120; i++) {
    const t = i / 5;
    columns.push([ring(t, 28, 0), ring(t, 32, 22)]);
    ribs.push(
      [ring(t, 31, 21.5), ring(t, 7, 23.35)],
      [ring(t, 31, 21.5), ring(t + 0.2, 7, 23.35)],
    );
    lamps.push({ pos: ring(t, 7, 23.2), size: new T.Vector3(1.4, 0.42, 1.4) });
  }
  beams(roof, ribs, silver, 0.18);
  beams(scene, columns, silver, 0.28);
  batches(roof, new T.BoxGeometry(), ice, lamps);
  const glow = texture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 1, 64, 64, 64);
    g.addColorStop(0, "#e2faff");
    g.addColorStop(0.12, "#80ccffaa");
    g.addColorStop(0.48, "#419eff30");
    g.addColorStop(1, "#1465ff00");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  const halo = new T.SpriteMaterial({
    map: glow,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  for (let i = 0; i < 60; i++) {
    const l = new T.Sprite(halo);
    l.position.copy(ring(i * 0.4, 6.8, 23));
    l.scale.set(10, 10, 1);
    roof.add(l);
  }
  const city = texture(3072, 3072, (ctx) => {
    const random = rng(456);
    ctx.fillStyle = "#071323";
    ctx.fillRect(0, 0, 3072, 3072);
    ctx.translate(1536, 1536);
    ctx.scale(5, 5);
    for (let x = -320; x < 320; x += 32)
      for (let y = -320; y < 320; y += 32) {
        ctx.fillStyle = "#101f32";
        ctx.fillRect(x, y, 30, 30);
        for (let i = 0; i < 8; i++) {
          const u = x + Math.floor(i / 4) * 14 + 2,
            v = y + (i % 4) * 7 + 1;
          ctx.fillStyle = random() > 0.5 ? "#050d17" : "#091423";
          ctx.fillRect(u, v, 12, 6);
          for (let j = 0; j < 10; j++) {
            ctx.fillStyle = random() > 0.84 ? "#ffc778" : "#5687aa";
            ctx.fillRect(u + random() * 12, v + random() * 6, 0.38, 0.19);
          }
        }
        for (let i = 0; i < 12; i++) {
          ctx.fillStyle = random() > 0.5 ? "#ffe9b9" : "#7aa9c0";
          ctx.fillRect(x + 30.5, y + i * 2.6, 0.26, 0.56);
        }
      }
    ctx.beginPath();
    ctx.roundRect(-90, -109, 180, 218, 62);
    ctx.fillStyle = "#122035";
    ctx.fill();
    for (let j = 0; j < 4; j++) {
      ctx.beginPath();
      ctx.roundRect(
        -89 + j * 2,
        -108 + j * 2,
        178 - j * 4,
        216 - j * 4,
        61 - j * 2,
      );
      ctx.lineWidth = 0.34;
      ctx.strokeStyle = j === 1 ? "#526579" : "#071022";
      ctx.stroke();
    }
    for (let i = 0; i < 48; i++) {
      const p = ring(i / 2, 38, 0);
      const gradient = ctx.createRadialGradient(p.x, p.z, 0, p.x, p.z, 4);
      gradient.addColorStop(0, "#fff4e5");
      gradient.addColorStop(0.1, "#ffe9bb99");
      gradient.addColorStop(1, "#ffe8ae00");
      ctx.fillStyle = gradient;
      ctx.fillRect(p.x - 6, p.z - 6, 12, 12);
    }
  });
  const buildings:Parameters<typeof batches>[3]=[],windows:typeof buildings=[];
  const rand=rng(615);
  for(let x=-280;x<=280;x+=16)for(let z=-280;z<=280;z+=16){
    if((Math.abs(x)<104 && Math.abs(z)<124)||rand()<.18)continue;
    const h=3+Math.pow(rand(),3)*24;
    buildings.push({pos:new T.Vector3(x,h/2,z),size:new T.Vector3(11,h,11)});
    for(let i=0;i<8;i++){
      const pos=new T.Vector3(x+rand()*9-4.5,1+rand()*(h-1),z+5.52);
      if(i%2)pos.set(x+5.52,pos.y,z+rand()*9-4.5);
      windows.push({pos,size:new T.Vector3(i%2?.1:1.2,.5,i%2?1.2:.1),color:new T.Color(rand()<.6?0xffbd6b:0x89d3ff)});
    }
  }
  const skyline = new T.Group();
  scene.add(skyline);
  batches(skyline,new T.BoxGeometry(),metal(0x101c32),buildings);
  batches(skyline,new T.BoxGeometry(),basic(0xffffff),windows);
  skyline.name="skyline";
  const land = new T.Mesh(
    new T.PlaneGeometry(614.4, 614.4),
    new T.MeshBasicMaterial({ map: city, toneMapped: false }),
  );
  land.rotation.x = -Math.PI / 2;
  land.position.y = -0.15;
  scene.add(land);
  return roof;
}

// Recessed lounges and illuminated stair nosings in the aisles.
function hospitality(scene:T.Scene) {
  const lines:[T.Vector3,T.Vector3][]=[];
  const steps:[T.Vector3,T.Vector3][]=[];
  const boxes:Parameters<typeof batches>[3]=[];
  const lights:typeof boxes=[];
  for(let i=0;i<24;i++){
    for(const upper of [false,true]){
      const rise=upper?.71:.56;
      const point=(j:number,h:number)=>ring(i,(upper?14:0)+j*.94,(upper?10.3:.6)+j*rise+h);
      lines.push([point(.3,.92),point(11.7,.92)]);
      for(let j=1;j<=11;j+=2)lines.push([point(j,0),point(j,.92)]);
      for(let j=0;j<24;j++){
        const a=point(j/2,.06);
        const axis=ring(i+.01,0,0).sub(ring(i-.01,0,0)).normalize();
        steps.push([a.clone().addScaledVector(axis,-.54),a.clone().addScaledVector(axis,.54)]);
      }
    }
    if(![0,5,6,11,12,17,18,23].includes(i))continue;
    const rot= -Math.round(i/6)*Math.PI/2;
    const half=(i===5||i===6||i===17||i===18)?6.5:7.5;
    function add(x:number,d:number,h:number,w:number,y:number,z:number,color:number,lit=false){
      const pos=ring(i+.5,d,h).add(new T.Vector3(0,0,x).applyAxisAngle(new T.Vector3(0,1,0),rot));
      (lit?lights:boxes).push({pos,size:new T.Vector3(z,y,w),rot,color:new T.Color(color)});
    }
    add(0,13.9,8.83,half*2,2.94,.12,0x582e22);
    add(0,12.6,10.13,half*2,.18,2.65,0x996043);
    add(0,11.51,10,half*2,.06,.1,0xffca7a,true);
    for(const x of [-half,half]) add(x,12.65,8.8,.14,3,2.65,0x253142);
    for(let j=-5;j<=5;j++){
      add(j,13.65,9.4,.052,1.15,.12,0xffb477,true);
      add(j,13.1,7.62,.86,.48,.78,0x192133);
      add(j,13.4,8.1,.86,.68,.16,0x252430);
    }
  }
  batches(scene,new T.BoxGeometry(),metal(0xffffff),boxes);
  batches(scene,new T.BoxGeometry(),basic(0xffffff),lights);
  beams(scene,lines,metal(0xb6c4d0),.055);
  beams(scene,steps,basic(0x96aac2),.045);
}
