"use client";

/**
 * TideReveal, from https://motion-brew.com/components/tide-reveal
 *
 * One self contained file: the component and the cn() helper.
 * Needs React 18 or 19, motion/react, and Tailwind CSS v4.
 *
 * MIT License, Copyright (c) 2026 Md Eftakher. Free for personal and
 * commercial use: copy it, change it, ship it.
 */

import * as React from "react";
import { useInView, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";

function cn(...inputs: (string | false | null | undefined)[]): string {
  return inputs.filter(Boolean).join(" ");
}

export interface TideRevealProps {
  /** Paper, glow, middle and deep, from the page above the tide to the colour that fills it. Default a lagoon. */
  colors?: [string, string, string, string];
  /** Where the tide comes from. Default `"bottom"`. */
  from?: "bottom" | "top";
  /** Scroll length in screens (or container heights), 0.5 to 6. Default `2`. */
  length?: number;
  /** How much of the front shows before you scroll, 0 to 0.4 of the height. Default `0.08`. */
  peek?: number;
  /** How long the front takes to catch up with the scroll, 0 (instant) to 1. Default `0.5`. */
  smoothing?: number;
  /** Swells along the edge, 1 (one wide dome) to 6. Default `2`. */
  swells?: number;
  /** Height of the swells, 0 to 0.6 of the height. Default `0.26`. */
  amplitude?: number;
  /** How much the swells grow mid scroll and flatten at both ends, 0 (always the same) to 1. Default `0.85`. */
  swell?: number;
  /** Ripples breaking up the edge, 0 to 1. Default `0.15`. */
  turbulence?: number;
  /** Sideways drift of the swells, 0 (still) to 2. Default `0.5`. */
  drift?: number;
  /** Height of the band of light behind the edge, 0.05 to 0.8 of the height. Default `0.34`. */
  band?: number;
  /** Softness of the edge, 0 (sharp) to 0.3. Default `0.08`. */
  softness?: number;
  /** Glow spilling onto the paper above the edge, 0 to 1. Default `0.45`. */
  bloom?: number;
  /** Colour split along the edge, 0 to 1. Default `0.3`. */
  fringe?: number;
  /** Cuts the band into flat steps, 0 (smooth) or 2 to 16. Default `0`. */
  steps?: number;
  /** Film grain, 0 to 1. Default `0.35`. */
  grain?: number;
  /** Size of one grain in px, 1 to 6. Default `1.5`. */
  grainSize?: number;
  /** The grain flickers like film. Default `true`. */
  grainMotion?: boolean;
  /** Grain on the paper too, not only in the tide. Default `false`. */
  grainOnPaper?: boolean;
  /** The edge leans toward the pointer. Default `true`. */
  interactive?: boolean;
  /** Scroll inside this element instead of the page. */
  container?: React.RefObject<HTMLElement | null>;
  /** On top of the tide, in a full screen stage. */
  children?: React.ReactNode;
  className?: string;
}

const DEFAULT_COLORS: [string, string, string, string] = ["#f4f1ea", "#d4f56a", "#1aa596", "#07131f"];

const VERTEX = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;

const FRAGMENT = `precision highp float;
uniform vec2 r;uniform float t;uniform float now;uniform float px;
uniform vec3 c0;uniform vec3 c1;uniform vec3 c2;uniform vec3 c3;
uniform float uh;uniform float ua;uniform float ul;uniform float utu;uniform float ub;uniform float us;
uniform float ubl;uniform float ufr;uniform float ust;uniform float ug;uniform float ugs;uniform float ugp;uniform float ugo;uniform float udir;
uniform vec3 m;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(float x){float i=floor(x),f=fract(x);float u=f*f*f*(f*(f*6.-15.)+10.);return mix(hash(vec2(i,7.)),hash(vec2(i+1.,7.)),u);}
float edge(float x){
  float k=3.14159*ul;
  float s=cos(x*k+sin(t*.23)*.9);
  s+=.38*cos(x*k*2.31+t*.41+1.7);
  s+=.16*cos(x*k*4.13-t*.67+.4);
  s/=1.54;
  float n=(vn(x*1.9+t*.3)-.5)+.45*(vn(x*4.3-t*.45)-.5);
  return uh+ua*(s+utu*n*1.6)+m.z*.16*exp(-pow((x-m.x)/.22,2.));
}
vec3 ramp(float d){
  float k=clamp(d,0.,1.);
  if(ust>1.5)k=min(floor(k*ust)/(ust-1.),1.);
  vec3 a=mix(c1,c2,smoothstep(0.,.5,k));
  return mix(a,c3,smoothstep(.35,1.,k));
}
vec3 tide(float y,float e){
  float d=e-y;
  float soft=max(us,.002);
  float a=smoothstep(-soft,soft,d);
  vec3 col=mix(c0,ramp(d/ub),a);
  float above=max(0.,-d);
  col=mix(col,c1,ubl*.75*exp(-above/(.04+ub*.35))*(1.-a));
  return col;
}
void main(){
  vec2 fc=gl_FragCoord.xy;
  vec2 uv=fc/r;
  float y=udir>.5?1.-uv.y:uv.y;
  float x=(uv.x-.5)*r.x/r.y;
  float e=edge(x);
  float f=ufr*.018;
  vec3 col=tide(y,e);
  if(f>0.){col.r=tide(y,e+f).r;col.b=tide(y,e-f).b;}
  float cover=smoothstep(-max(us,.002)-.08,0.,e-y);
  float gs=max(floor(ugs*px+.5),1.);
  float seed=ugp>.5?floor(now*24.):0.;
  float g=hash(floor(fc/gs)+seed*vec2(17.,31.))-.5;
  col+=g*ug*.22*mix(cover,1.,ugo);
  col+=(hash(fc+fract(now)*vec2(9.,5.))-.5)/255.;
  gl_FragColor=vec4(col,1.);
}`;

const rgb = (hex: string): [number, number, number] => {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.replace(/./g, "$&$&") : h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export const TideReveal = React.forwardRef<HTMLDivElement, TideRevealProps>(function TideReveal(
  {
    colors = DEFAULT_COLORS,
    from = "bottom",
    length = 2,
    peek = 0.08,
    smoothing = 0.5,
    swells = 2,
    amplitude = 0.26,
    swell = 0.85,
    turbulence = 0.15,
    drift = 0.5,
    band = 0.34,
    softness = 0.08,
    bloom = 0.45,
    fringe = 0.3,
    steps = 0,
    grain = 0.35,
    grainSize = 1.5,
    grainMotion = true,
    grainOnPaper = false,
    interactive = true,
    container,
    children,
    className,
  },
  ref,
) {
  const reduce = !!useReducedMotion();
  const track = React.useRef<HTMLDivElement>(null);
  const stage = React.useRef<HTMLDivElement>(null);
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const visible = useInView(stage, { amount: 0 });
  const screens = clamp(length, 0.5, 6);
  const inContainer = !!container;

  const params = React.useRef({
    colors,
    from,
    peek,
    smoothing,
    swells,
    amplitude,
    swell,
    turbulence,
    drift,
    band,
    softness,
    bloom,
    fringe,
    steps,
    grain,
    grainSize,
    grainMotion,
    grainOnPaper,
    interactive,
    reduce,
  });

  const state = React.useRef({ target: 0, at: 0, t: 3, now: 0, mx: 0, tmx: 0, on: 0, ton: 0 });
  const redraw = React.useRef<() => void>(() => {});
  const { scrollYProgress } = useScroll({ target: track, container, offset: ["start start", "end end"] });
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    state.current.target = v;
    redraw.current();
  });

  React.useEffect(() => {
    const el = canvas.current;
    const st = stage.current;
    if (!el || !st) return;
    state.current.target = state.current.at = scrollYProgress.get();
    const gl = el.getContext("webgl", { antialias: false, premultipliedAlpha: false });

    const shape = (p: number) => {
      const o = params.current;
      const e = p + (p * p * (3 - 2 * p) - p) * 0.5;
      const amp = clamp(o.amplitude, 0, 0.6) * (1 - clamp(o.swell, 0, 1) + clamp(o.swell, 0, 1) * Math.pow(Math.sin(Math.PI * e), 0.9));
      const b = clamp(o.band, 0.05, 0.8);
      const start = clamp(o.peek, 0, 0.4) - amp * 0.2;
      const end = 1 + b + amp + clamp(o.softness, 0, 0.3) + 0.04;
      return { h: start + (end - start) * e, amp };
    };

    if (!gl) {
      const paint = () => {
        const o = params.current;
        const [c0, c1, c2, c3] = o.colors;
        const { h } = shape(state.current.target);
        const pct = clamp(h, 0, 1.5) * 100;
        const b = clamp(o.band, 0.05, 0.8) * 100;
        const dir = o.from === "top" ? "to bottom" : "to top";
        el.style.background = `linear-gradient(${dir}, ${c3} ${pct - b}%, ${c2} ${pct - b / 2}%, ${c1} ${pct}%, ${c0} ${pct + 4}%)`;
        st.style.setProperty("--tide", String(state.current.target));
        st.style.setProperty("--tide-mid", String(clamp(((h - 0.5) / clamp(o.band, 0.05, 0.8) - 0.15) / 0.5, 0, 1)));
      };
      redraw.current = paint;
      paint();
      return () => {
        redraw.current = () => {};
      };
    }

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = Object.fromEntries(
      ["r", "t", "now", "px", "c0", "c1", "c2", "c3", "uh", "ua", "ul", "utu", "ub", "us", "ubl", "ufr", "ust", "ug", "ugs", "ugp", "ugo", "udir", "m"].map((n) => [
        n,
        gl.getUniformLocation(prog, n),
      ]),
    ) as Record<string, WebGLUniformLocation | null>;

    const draw = () => {
      const dpr = Math.min(1.25, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(el.clientWidth * dpr));
      const h = Math.max(1, Math.round(el.clientHeight * dpr));
      if (el.width !== w || el.height !== h) {
        el.width = w;
        el.height = h;
      }
      const o = params.current;
      const s = state.current;
      const { h: front, amp } = shape(s.at);
      gl.viewport(0, 0, w, h);
      gl.uniform2f(U.r!, w, h);
      gl.uniform1f(U.t!, s.t);
      gl.uniform1f(U.now!, s.now);
      gl.uniform1f(U.px!, dpr);
      gl.uniform3fv(U.c0!, rgb(o.colors[0]));
      gl.uniform3fv(U.c1!, rgb(o.colors[1]));
      gl.uniform3fv(U.c2!, rgb(o.colors[2]));
      gl.uniform3fv(U.c3!, rgb(o.colors[3]));
      gl.uniform1f(U.uh!, front);
      gl.uniform1f(U.ua!, amp);
      gl.uniform1f(U.ul!, clamp(o.swells, 1, 6) / 2);
      gl.uniform1f(U.utu!, clamp(o.turbulence, 0, 1));
      gl.uniform1f(U.ub!, clamp(o.band, 0.05, 0.8));
      gl.uniform1f(U.us!, clamp(o.softness, 0, 0.3));
      gl.uniform1f(U.ubl!, clamp(o.bloom, 0, 1));
      gl.uniform1f(U.ufr!, clamp(o.fringe, 0, 1));
      gl.uniform1f(U.ust!, o.steps >= 2 ? clamp(Math.round(o.steps), 2, 16) : 0);
      gl.uniform1f(U.ug!, clamp(o.grain, 0, 1));
      gl.uniform1f(U.ugs!, clamp(o.grainSize, 1, 6));
      gl.uniform1f(U.ugp!, o.grainMotion && !o.reduce ? 1 : 0);
      gl.uniform1f(U.ugo!, o.grainOnPaper ? 1 : 0);
      gl.uniform1f(U.udir!, o.from === "top" ? 1 : 0);
      gl.uniform3f(U.m!, s.mx, 0, s.on);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      st.style.setProperty("--tide", s.at.toFixed(4));
      const sw = (Math.cos(Math.sin(s.t * 0.23) * 0.9) + 0.38 * Math.cos(s.t * 0.41 + 1.7) + 0.16 * Math.cos(-s.t * 0.67 + 0.4)) / 1.54;
      const into = (front + amp * sw - 0.5) / clamp(o.band, 0.05, 0.8);
      const mid = clamp((into - 0.15) / 0.5, 0, 1);
      st.style.setProperty("--tide-mid", (mid * mid * (3 - 2 * mid)).toFixed(4));
    };

    if (!visible) {
      redraw.current = () => {
        state.current.at = state.current.target;
        draw();
      };
      draw();
      return () => {
        redraw.current = () => {};
      };
    }

    redraw.current = () => {};
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    let raf = 0;
    let last = performance.now();
    const frame = (ms: number) => {
      raf = requestAnimationFrame(frame);
      if (document.hidden) return;
      const dt = Math.min(0.05, (ms - last) / 1000);
      last = ms;
      const o = params.current;
      const s = state.current;
      s.now += dt;
      if (!o.reduce) s.t += dt * clamp(o.drift, 0, 2);
      const tau = o.reduce ? 0 : 0.02 + clamp(o.smoothing, 0, 1) * 0.55;
      s.at = tau ? s.at + (s.target - s.at) * (1 - Math.exp(-dt / tau)) : s.target;
      if (Math.abs(s.target - s.at) < 1e-5) s.at = s.target;
      const k = 1 - Math.exp(-dt * 4);
      s.mx += (s.tmx - s.mx) * k;
      s.on += ((o.interactive && !o.reduce ? s.ton : 0) - s.on) * (1 - Math.exp(-dt * 2.5));
      draw();
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      redraw.current = () => {};
    };
  }, [visible, scrollYProgress]);

  React.useEffect(() => {
    params.current = {
      colors,
      from,
      peek,
      smoothing,
      swells,
      amplitude,
      swell,
      turbulence,
      drift,
      band,
      softness,
      bloom,
      fringe,
      steps,
      grain,
      grainSize,
      grainMotion,
      grainOnPaper,
      interactive,
      reduce,
    };
    redraw.current();
  });

  return (
    <div
      ref={(el) => {
        track.current = el;
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      }}
      className={cn("relative w-full", className)}
      style={{ height: inContainer ? `${(screens + 1) * 100}%` : `${(screens + 1) * 100}svh` }}
    >
      <div
        ref={stage}
        onPointerMove={(e) => {
          const b = e.currentTarget.getBoundingClientRect();
          state.current.tmx = ((e.clientX - b.left) / b.width - 0.5) * (b.width / b.height);
          state.current.ton = 1;
        }}
        onPointerLeave={() => {
          state.current.ton = 0;
        }}
        className="sticky top-0 isolate w-full overflow-hidden"
        style={{ height: inContainer ? `${100 / (screens + 1)}%` : "100svh", backgroundColor: colors[0] }}
      >
        <canvas ref={canvas} aria-hidden className="absolute inset-0 -z-10 size-full" />
        {children}
      </div>
    </div>
  );
});
