import * as T from "three";
import { apply, pose, flight, entry, makeTour } from "./camera";
import { architecture } from "./architecture";
import { at, seatPoint, seating } from "./seating";
import { createStadium } from "./stadium";
import { available, type Choice } from "./shots";
export function mount(
  host: HTMLElement,
  first: Choice,
  change: (c: Choice, enter: boolean) => void,
  loss: () => void,
  flyIn: () => void,
) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  const canvas = renderer.domElement;
  const { scene, sky, canopy } = createStadium();
  const model = seating(scene);
  const roof = architecture(scene);
  const canopyMaterials=new Map<T.Material,T.Material>();
  canopy.children.forEach(o=>{
    if(!(o instanceof T.Mesh || o instanceof T.Sprite))return;
    const source=o.material;
    if(!canopyMaterials.has(source)){
      const m=source.clone();
      m.transparent=true;
      m.userData.baseOpacity=m.opacity;
      canopyMaterials.set(source,m);
    }
    o.material=canopyMaterials.get(source)!;
  });
  function canopyLight(amount:number){
    canopy.visible=amount>0;
    for(const m of canopyMaterials.values())m.opacity=m.userData.baseOpacity*amount;
  }
  let fullRatio=1;
  let aperture = first.mode==="arrival"?0:1;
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
    canopyLight(1-T.MathUtils.smoothstep(view.position.y,19.9,23.4));
    roof(aperture);
    model.showSeats(view.position.y<96);
    if(busy){
      label.hidden=true;
      renderer.render(scene,camera);
      return;
    }
    const point = current.mode==="section"?seatPoint(current):at(current.section, 6, 9);
    point.y += 0.7;
    point.project(camera);
    label.style.left = "clamp(91px, "+ (point.x + 1) * 50 + "%, 100% - 91px)";
    label.style.top =
      ((1 - point.y) * 50 * host.clientHeight) /
        host.parentElement!.clientHeight +
      (100 * host.offsetTop) / host.parentElement!.clientHeight +
      "%";
    label.hidden = busy || ["arrival","seat"].includes(current.mode);
    label.classList.toggle("below",point.y>.48);
    renderer.render(scene, camera);
  }
  function settle() {
    cancelAnimationFrame(frame);
    aperture = current.mode==="arrival"?0:1;
    busy = false;
    model.finish();
    if(renderer.getPixelRatio()!==fullRatio) renderer.setPixelRatio(fullRatio);
    host.dataset.busy = "false";
    model.update(current);
    view = pose(current, camera.aspect);
    view.yaw += yaw;
    view.pitch += tilt;
    draw();
  }
  function resize() {
    camera.aspect = host.clientWidth / host.clientHeight;
    fullRatio=Math.min(devicePixelRatio,1.6,Math.sqrt(1600000/(host.clientWidth*host.clientHeight)));
    renderer.setPixelRatio(fullRatio);
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    if(!busy)settle();
  }
  const observer = new ResizeObserver(()=>{
    if(canvas.clientWidth!==host.clientWidth||canvas.clientHeight!==host.clientHeight||
      camera.aspect!==host.clientWidth/host.clientHeight) resize();
  });
  observer.observe(host);
  model.update(first);
  resize();
  function set(c: Choice) {
    const before = current;
    current = c;
    if (before.mode === c.mode && before.vip===c.vip) {
      if (!busy && c.mode !== "seat") {model.update(c);draw();}
      return;
    }
    cancelAnimationFrame(frame);
    yaw = tilt = targetYaw = targetTilt = 0;
    if (motion.matches) return settle();
    const start=view, end=pose(c,camera.aspect);
    const startOpen=aperture, endOpen=c.mode==="arrival"?0:1;
    const modes=[before.mode,c.mode];
    const opening=modes.includes("arrival");
    const direct=opening && modes.includes("seat");
    const seated=modes.includes("seat") && modes.includes("section");
    const reverse=before.mode==="seat" || c.mode==="arrival" ||
      (before.mode==="section" && c.mode==="block") ||
      (before.mode==="block" && c.mode==="overview");
    const duration=direct?13500:opening?6500:seated?(c.vip||before.vip?6300:5300):
      modes.includes("overview")?4800:4100;
    busy=true;
    host.dataset.busy="true";
    model.transition(c);
    const a=reverse?end:start,b=reverse?start:end;
    const tour=direct?makeTour(a,b):null;
    let previous=0,elapsed=0,slowFrames=0;
    function animate(now:number){
      const delta=now-(previous||now);
      previous=now;
      // Reduce pixel cost if the GPU misses successive frame deadlines.
      if(delta>36 && ++slowFrames===4)
        renderer.setPixelRatio(Math.min(fullRatio*.77,1));
      elapsed+=Math.min(delta,150);
      const t=Math.min(1,elapsed/duration);
      if(t>=1 || motion.matches)return settle();
      const u=reverse?1-t:t;
      view=tour?tour(u):opening?entry(start,end,t):
        flight(a,b,u,seated,!!(c.vip||before.vip));
      aperture=T.MathUtils.lerp(startOpen,endOpen,
        T.MathUtils.smootherstep(t,direct?(reverse ? .5 : .025):.07,direct?(reverse ? .975 : .5):.9));
      model.blend(T.MathUtils.smootherstep(t,seated?0:.45,seated ? .5 : .97));
      draw();
      frame=requestAnimationFrame(animate);
    }
    frame=requestAnimationFrame(animate);
  }

  function sweep(){
    if (busy||motion.matches||current.mode!=="seat") return;
    cancelAnimationFrame(frame);
    const start=performance.now(), base=pose(current,camera.aspect), from=yaw;
    function scan(now:number){
      const t=Math.min(1,(now-start)/12500);
      const phase=T.MathUtils.smootherstep(t,0,.22)-2*T.MathUtils.smootherstep(t,.22,.74)+T.MathUtils.smootherstep(t,.74,1);
      yaw=targetYaw=from*(1-T.MathUtils.smoothstep(t,0,.22))+phase*1.14;
      view={...base,yaw:base.yaw+yaw,pitch:base.pitch+tilt};
      draw();
      if(t<1)frame=requestAnimationFrame(scan);
    }
    frame=requestAnimationFrame(scan);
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
    let last=performance.now();
    function move(now:number) {
      const dt=Math.min(64,Math.max(1,now-last));
      last=now;
      const k=motion.matches?1:1-Math.exp(-dt/(reset?245:85));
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
    if(current.mode==="arrival"){if(enter)flyIn();return;}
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
    if(!busy && current.mode==="seat")cancelAnimationFrame(frame);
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
      pick(e, true);
    drag = undefined;
  };
  let lastScroll=0;
  canvas.onwheel=(event)=>{
    if(busy||document.querySelector("dialog[open]")||Math.abs(event.deltaY)<5||event.ctrlKey)return;
    const now=performance.now();
    if(now-lastScroll<600)return;
    lastScroll=now;
    if(event.deltaY<0 && current.mode!=="arrival") history.back();
    else if(event.deltaY>0 && current.mode!=="seat")change(current,true);
  };
  function preview(c:Choice){
    const thumb = document.createElement("canvas");
    thumb.width=640; thumb.height=360;
    const lens=new T.PerspectiveCamera(55,16/9,.05,1100);
    apply(lens,pose({...c,mode:"seat"},16/9));
    const size=renderer.getSize(new T.Vector2());
    const pixel=renderer.getPixelRatio();
    renderer.setPixelRatio(1);
    renderer.setSize(640,360,false);
    sky.position.copy(lens.position);
    canopyLight(1);
    model.showSeats(true);
    roof(1);
    model.update({...c,mode:"seat"});
    renderer.render(scene,lens);
    thumb.getContext("2d")!.drawImage(canvas,0,0);
    renderer.setPixelRatio(pixel);
    renderer.setSize(size.x,size.y,false);
    model.update(current);
    draw();
    return thumb.toDataURL("image/jpeg",.9);
  }
  return {
    preview,
    skip(){ if(busy)settle(); },
    sweep,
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
