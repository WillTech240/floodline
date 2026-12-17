import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/archivo-narrow/latin-700.css";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
import "./style.css";
import {
  initial, stands, suite, price,
  sections,
  available,
  columns,
  rows,
  type Choice,
} from "./shots";
import type { mount } from "./render";
const icons = {
  list: "M4 6h2m4 0h10M4 12h2m4 0h10M4 18h2m4 0h10",
  full: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  close: "M5 5l14 14M19 5 5 19",
  seat: "M5 13V6q0-3 3-3h8q3 0 3 3v7M3 11v7h18v-7M6 18v3m12-3v3M6 14h12",
  center: "M3 12h4m10 0h4M12 3v4m0 10v4M12 5a7 7 0 1 1-.01 0",
  hand: "M5 11V6a1.5 1.5 0 0 1 3 0v5-8a1.5 1.5 0 0 1 3 0v8-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v7l1-2a2 2 0 0 1 3 1l-3 7q-1 3-6 3-4 0-6-3l-4-6q-1-3 3-2Z",
};
function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icons[name]} />
    </svg>
  );
}
function App() {
  const [c, set] = useState<Choice>(initial);
  const [ready, loaded] = useState(false);
  const [fallback, fail] = useState(false);
  const [panel, show] = useState("");
  const [full, expand] = useState(false);
  const [saved, save] = useState<Choice>();
  const dialog = useRef<HTMLDialogElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<ReturnType<typeof mount> | null>(null);
  const { mode, section: s, row, seat } = c;
  const arrival=mode==="arrival", map=mode==="overview", block=mode==="block", inside=mode==="seat";
  const [ticket,choose]=useState<Choice>(initial);
  const [photo,preview]=useState("");
  function review(choice:Choice){
    choose(choice);
    preview(api.current?.preview(choice) || "/stills/match-night.webp");
    show("Ticket preview");
  }
  function change(choice:Choice,enter=false){
    if(!enter){ set(choice);return; }
    if(choice.mode==="section"){
      set(choice);
      review(choice);
      return;
    }
    const next:Choice={...choice,mode:choice.mode==="arrival"?"overview":choice.mode==="overview"?"block":"section"};
    history.replaceState(choice,"");
    history.pushState(next,"","#"+next.mode);
    set(next);
  }
  function flyIn(){
    // Keep Change seat and browser Back consistent with manual exploration.
    for(const mode of ["overview","block","section","seat"] as const)
      history.pushState({...initial,mode},"","#"+mode);
    set({...initial,mode:"seat"});
  }
  function enterTicket(){
    close();
    const next:Choice={...ticket,mode:"seat"};
    history.pushState(next,"","#seat");
    set(next);
  }
  useEffect(() => {
    history.replaceState(initial, "", location.pathname + location.search);
    let alive = true;
    function lost() {
      loaded(true);
      fail(true);
      api.current?.dispose();
      api.current = null;
    }
    import("./render")
      .then(({ mount }) => {
        if (alive)
          api.current = mount(
            host.current!,
            {
              ...history.state,
              section: sections.find((s) => s.id === history.state.section.id)!,
            },
            change,
            lost,
            flyIn,
          );
        loaded(true);
      })
      .catch(lost);
    function pop(e: PopStateEvent) {
      dialog.current?.close();
      set(
        e.state?.section
          ? {
              ...e.state,
              section: sections.find((s) => s.id === e.state.section.id),
            }
          : initial,
      );
    }
    window.addEventListener("popstate", pop);
    return () => {
      alive = false;
      api.current?.dispose();
      window.removeEventListener("popstate", pop);
    };
  }, []);
  useEffect(() => {
    api.current?.set(c);
    history.replaceState(c, "");
  }, [c]);
  useEffect(() => {
    if (panel) dialog.current?.showModal();
  }, [panel]);
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if (dialog.current?.open) return;
      if (e.key === "Escape") {
        if (full) expand(false);
        else if (history.state?.mode !== "arrival") history.back();
      }
      if (inside && e.key.startsWith("Arrow")) {
        e.preventDefault();
        api.current?.pan(
          e.key === "ArrowLeft" ? 0.14 : e.key === "ArrowRight" ? -0.14 : 0,
          e.key === "ArrowUp" ? 0.1 : e.key === "ArrowDown" ? -0.1 : 0,
        );
      }
    }
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  }, [panel, inside, map, full]);
  function close() {
    dialog.current?.close();
    show("");
  }
  function action() {
    if (inside) {
      save(c);
      show("Demo confirmed");
    } else change(c, true);
  }
  const same =
    saved?.section.id === s.id && saved.row === row && saved.seat === seat && saved.vip === c.vip;
  return (
    <main className={mode + (full ? " focus" : "")}>
      <div className="world" ref={host} aria-hidden="true" />
      {fallback && (
        <img
          className="still"
          src={"/stills/" + (inside ? "match-night" : "overhead") + ".webp"}
          alt="Approximate stadium view"
        />
      )}
      <div className="shade" />
      <header>
        <div className="logo">
          <img src="/mark.svg" alt="" />
          FLOODLINE <span>ARENA</span>
        </div>
        <nav>
          <button onClick={() => show("The venue")}>Venue</button>
          <button onClick={() => show("Plan your visit")}>Visit</button>
          <button
            className="square"
            aria-label={full ? "Exit focus mode" : "Focus mode"}
            onClick={() => expand(!full)}
          >
            <Icon name={full ? "close" : "full"} />
          </button>
        </nav>
      </header>
      <button className="skip" onClick={()=>api.current?.skip()}>Skip flight ›</button>
      <section className={"intro"+(arrival?"":" departed")} inert={!arrival}>
        <div className="eyebrow"><i/> 3D STADIUM TOUR</div>
        <h1>Find your<br/><em>view.</em></h1>
        <button className="primary" disabled={!ready} onClick={fallback?action:flyIn}>
          {ready?fallback?"Enter stadium":"Fly into stadium":"Loading arena…"} <span>↗</span>
        </button>
        {!fallback && <button className="maplink" disabled={!ready} onClick={action}>Choose seats on map →</button>}
      </section>
      {!arrival && <div className="guide" key={mode}>
        <div className="eyebrow">{map?"01  /  04":block?"02  /  04":inside?"04  /  04":"03  /  04"}　{map?"ARENA":s.stand.toUpperCase()}</div>
        <h1>{map?"Choose a stand":block?"Choose a block":inside?c.vip?"Skybox view":"View from your seat":"Choose a seat"}</h1>
        {fallback?<p>Approximate view · Use the list below</p>:inside?
          <div><button onClick={()=>api.current?.pan(0,0,true)}><Icon name="center"/>Recenter</button>
          <button className="scan" onClick={()=>api.current?.sweep()}>▶ Panorama</button></div>:
          mode==="section"?<p className="legend"><i/>Available<i/>Unavailable</p>:null}
      </div>}
      <div id="pin" hidden={fallback || inside || arrival || !ready}>
        {map?s.stand:block?"Block "+s.id:"Row "+row+" · Seat "+seat}
        <span>{map?"From $"+(s.price-(s.upper?0:30)):"$"+price(c)}</span>
      </div>
      {inside && !fallback && <div className="hint"><Icon name="hand"/>Drag to look around</div>}
      {!arrival && <footer>
        <div className="controls">
          <button className="ghost" onClick={()=>history.back()}>{inside?"Change seat":map?"Exterior":block?"Stands":"Blocks"}</button>
          {!inside && <button className="ghost" disabled={!ready} onClick={()=>show(map?"Stands":block?"Section list":"Seat list")}>
            <Icon name="list"/>{map?"Stands":block?"Blocks":"Seats"}
          </button>}
        </div>
        <div className="details" aria-live="polite">
          {!map && <strong>{c.vip?"VIP":s.id}</strong>}
          <div><b>{map||block?s.stand:c.vip?"Skybox "+(s.side+1):"Row "+row+" · Seat "+seat}</b>
          <small>{map?"12 blocks":c.vip?"Executive level":s.tier}</small></div>
        </div>
        <div className="price"><b>{map?"From $"+(s.price-(s.upper?0:30)):"$"+price(c)}</b><small>Sample price</small></div>
        <button className="primary" onClick={action} disabled={!ready}>
          <Icon name="seat"/>{map?"View stand":block?"View block":inside?same?"View ticket":"Confirm ticket":"Preview ticket"}
        </button>
      </footer>}
      <dialog ref={dialog} onClose={() => show("")} aria-label={panel}>
        <div className="top">
          <h2>{panel}</h2>
          <button className="square" onClick={close} aria-label="Close">
            <Icon name="close" />
          </button>
        </div>
        {panel==="Stands" && <div className="list">{stands.map((stand,i)=>
          <button key={stand} aria-pressed={stand===s.stand} onClick={()=>{change({...initial,mode:"overview",section:sections[i*6+24]},true);close()}}>
            {stand}<span>From ${sections[i*6+24].price}</span>
          </button>)}</div>}
        {panel==="Ticket preview" && <>
          <div className="toggle">
            <button aria-pressed={!ticket.vip} onClick={()=>review(c)}>Standard</button>
            <button aria-pressed={!!ticket.vip} onClick={()=>review({...c,section:suite(s),vip:true})}>VIP skybox</button>
          </div>
          <article className={ticket.vip?"pass vip":"pass"} key={String(ticket.vip)}>
            <img src={photo} alt={fallback?"Illustrative stadium view":"Pitch view from this position"}/>
            <div><small>{ticket.section.stand}</small>
            <h2>{ticket.vip?"Skybox "+(ticket.section.side+1):"Block "+s.id}</h2>
            {ticket.vip?"Executive lounge":"Row "+ticket.row+" · Seat "+ticket.seat}
            <b>${price(ticket)}</b></div>
          </article>
          <p>{fallback?"Illustrative preview. ":""}{ticket.vip?"Private suite between tiers · One guest":"Standard admission · "+s.tier} · Demo only</p>
          <button className="primary" onClick={enterTicket}>{ticket.vip?"Enter skybox":"View from seat"} →</button>
        </>}
        {panel === "Section list" && (
          <div className="list">
            {sections.filter(item=>item.stand===s.stand)
              .sort((a, b) => a.id - b.id)
              .map((item) => (
                <button
                  key={item.id}
                  aria-pressed={s.id === item.id}
                  onClick={() => {
                    change({ ...initial, mode:"block",section: item }, true);
                    close();
                  }}
                >
                  <b>{item.id}</b>
                  {item.stand} · {item.tier}
                  <span>${item.price}</span>
                </button>
              ))}
          </div>
        )}
        {panel === "Seat list" && (
          <>
            <p>Section {s.id} · Pick a row and seat to preview the view.</p>
            <div className="list">
              {Array.from({ length: rows }, (_, r) => (
                <div key={r}>
                  <h3>Row {r + 1}</h3>
                  <div className="grid">
                    {Array.from({ length: columns }, (_, j) => (
                      <button
                        key={j}
                        aria-label={"Row " + (r + 1) + " Seat " + (j + 1)}
                        disabled={!available(s, r + 1, j + 1)}
                        aria-pressed={row === r + 1 && seat === j + 1}
                        onClick={() => {
                          change({ ...c, row: r + 1, seat: j + 1 }, true);
                        }}
                      >
                        {j + 1}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
        {panel === "Demo confirmed" && (
          <>
            <h3>
              {s.stand} · {c.vip?"Executive level":s.tier}
            </h3>
            <p>
              {c.vip?"VIP skybox "+(s.side+1):"Block "+s.id+" · Row "+row+" · Seat "+seat}
            </p>
            <p>
              ${price(c)} sample price. This selection is saved for this session
              only. No booking or payment is made.
            </p>
            <button
              className="primary"
              onClick={() => {
                save(undefined);
                close();
                history.back();
              }}
            >
              Change seat
            </button>
            <button onClick={()=>{close();history.go(-3)}}>Return to arena</button>
          </>
        )}
        {panel === "The venue" && (
          <p>
            Floodline Arena is a fictional football stadium with two seating
            tiers and 48 sections. Explore the stands to compare sightlines from
            the touchline, corners and behind each goal.
          </p>
        )}
        {panel === "Plan your visit" && (
          <>
            <p>Illustrative directions for this fictional venue</p>
            <h3>Arrival</h3>
            <p>
              Cross the east plaza to the illuminated entrance. The concourse
              connects all four stands.
            </p>
            <h3>Step-free access</h3>
            <p>
              Follow the level plaza route to the lifts and lower-tier viewing
              platforms.
            </p>
          </>
        )}
      </dialog>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
