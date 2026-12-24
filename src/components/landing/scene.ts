import * as THREE from 'three';
import { COLUMN, LEVEL_Y, PITCH, SHEET, placements, type Format, type Placement } from './wall';

const VERT = /* glsl */ `
uniform float uK, uShift, uLift;
varying vec2 vUv; varying float vTh;
void main() {
  vUv = uv;
  float s = position.x - uShift;
  float curl = pow(1.0 - uv.y, 3.0) * uLift;
  float off = position.z + curl * 0.16;
  float th = s * uK;
  vec3 p = uK < 0.0005 ? vec3(s, position.y, off) : vec3(sin(th) * (1.0 / uK + off), position.y, cos(th) * (1.0 / uK + off) - 1.0 / uK);
  vTh = th;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const LIGHT = /* glsl */ `
float light(float th, float amount) {
  float l = max(dot(vec2(sin(th), cos(th)), normalize(vec2(-0.45, 1.0))), 0.0);
  return mix(1.0, 0.36 + 0.68 * pow(l, 0.85), amount);
}`;
const FRAG = /* glsl */ `
uniform sampler2D uMap; uniform float uShade; varying vec2 vUv; varying float vTh;
${LIGHT}
void main() { vec4 c = texture2D(uMap, vUv); if (c.a < 0.04) discard; gl_FragColor = vec4(c.rgb * light(vTh, uShade), c.a); }`;
const FRAG_BODY = /* glsl */ `
uniform float uShade; varying vec2 vUv; varying float vTh;
${LIGHT}
void main() { gl_FragColor = vec4(vec3(0.80, 0.80, 0.78) * light(vTh, uShade), 1.0); }`;
const FRAG_SHADOW = /* glsl */ `
varying vec2 vUv;
void main() { vec2 d = min(vUv, 1.0 - vUv) / vec2(0.10, 0.075); float a = smoothstep(0.0, 1.0, clamp(d.x, 0.0, 1.0)) * smoothstep(0.0, 1.0, clamp(d.y, 0.0, 1.0)); gl_FragColor = vec4(0.0, 0.0, 0.0, a * 0.34); }`;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => { const x = clamp01((v - a) / (b - a)); return x * x * (3 - 2 * x); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export type View = {
  /** 0: плоская стена, 1: тумба целиком */ bend: number;
  /** 0..6: какая афиша уровня смотрит на зрителя */ level: number;
  /** 0: общий план, 1: крупно уровни */ focus: number;
};
type Poster = Placement & { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; lift: number; target: number };

export class WallScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
  private k = { value: 0 };
  private shift = { value: 0 };
  private shade = { value: 0 };
  private posters: Poster[] = [];
  private caps = new THREE.Group();
  private view: View = { bend: 0, level: 0, focus: 0 };
  private size = { w: 1, h: 1 };
  private sheetPx = { width: 1000, cx: 0, cy: 0 };
  private drag = 0;
  private dragV = 0;
  private dragging = false;
  private frame = 0;
  private dead = false;

  constructor(private canvas: HTMLCanvasElement, private format: Format, private loader: (id: string) => string) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.setClearColor(0, 0);
    this.scene.add(this.caps);
  }

  async load() {
    const list: Placement[] = [...placements(this.format), { id: 'sheet', s: 0, y: SHEET[this.format].y, w: SHEET[this.format].w, h: SHEET[this.format].h, r: 0 }];
    const tl = new THREE.TextureLoader();
    const textures = new Map<string, THREE.Texture>();
    await Promise.all([...new Set(list.map((p) => p.id))].map(async (id) => {
      const tex = await tl.loadAsync(this.loader(id));
      tex.colorSpace = THREE.NoColorSpace;
      tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      textures.set(id, tex);
    }));
    if (this.dead) return;
    const uniforms = { uK: this.k, uShift: this.shift, uShade: this.shade };
    const bend = (p: Placement, z: number, grow = 0) => {
      const g = new THREE.PlaneGeometry(p.w + grow, p.h + grow, Math.max(8, Math.ceil(p.w / 0.05)), 12);
      g.rotateZ(p.r); g.translate(p.s, p.y - grow * 0.12, z);
      return g;
    };
    const body = new THREE.PlaneGeometry(Math.PI * 2, COLUMN.top - COLUMN.bottom, 160, 1);
    body.translate(0, (COLUMN.top + COLUMN.bottom) / 2, 0);
    this.scene.add(this.free(new THREE.Mesh(body, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG_BODY, uniforms: { ...uniforms, uLift: { value: 0 } } }))));
    list.forEach((p, i) => {
      const z = 0.004 + i * 0.0016;
      if (p.id !== 'sheet') {
        const sh = this.free(new THREE.Mesh(bend(p, z - 0.0007, 0.09), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG_SHADOW, uniforms: { ...uniforms, uLift: { value: 0 } }, transparent: true, depthWrite: false })));
        sh.renderOrder = i * 2 + 1; this.scene.add(sh);
      }
      const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...uniforms, uMap: { value: textures.get(p.id) }, uLift: { value: 0 } }, transparent: p.id === 'sheet' });
      const mesh = this.free(new THREE.Mesh(bend(p, z), mat));
      mesh.renderOrder = i * 2 + 2;
      this.scene.add(mesh);
      this.posters.push({ ...p, mesh, lift: 0, target: 0 });
    });
    this.buildCaps();
    this.renderer.compile(this.scene, this.camera);
  }

  private free<T extends THREE.Mesh>(m: T) { m.frustumCulled = false; return m; }

  private buildCaps() {
    const mat = (rgb: [number, number, number]) => new THREE.ShaderMaterial({
      uniforms: { uC: { value: new THREE.Vector3(...rgb) } },
      vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: 'uniform vec3 uC; varying vec3 vN; void main(){ float l = max(dot(normalize(vN), normalize(vec3(-.42,.5,.9))),0.); gl_FragColor = vec4(uC*(.42+.72*l),1.); }',
    });
    const lathe = (pts: [number, number][], y: number, rgb: [number, number, number]) => {
      const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, yy]) => new THREE.Vector2(x, yy)), 96), mat(rgb));
      m.position.y = y; this.caps.add(m);
    };
    const green: [number, number, number] = [0.05, 0.3, 0.22];
    lathe([[0.99, 0], [1.05, 0], [1.05, 0.07], [1.1, 0.1], [1.1, 0.2], [1.17, 0.24], [1.17, 0.31], [1.02, 0.36], [0.86, 0.5], [0.6, 0.64], [0.3, 0.73], [0.1, 0.77], [0.1, 0.84], [0.045, 0.88], [0.045, 0.98], [0, 1.0]], COLUMN.top, green);
    lathe([[1.14, -0.34], [1.14, -0.2], [1.06, -0.14], [1.06, 0], [0.99, 0]], COLUMN.bottom, [0.2, 0.2, 0.2]);
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d')!; const g = x.createRadialGradient(64, 64, 20, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(0.5, 'rgba(0,0,0,.22)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = COLUMN.bottom - 0.34; this.caps.add(sh);
  }

  resize(w: number, h: number, sheet: { width: number; cx: number; cy: number }) {
    this.size = { w, h }; this.sheetPx = sheet;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, w < 700 ? 1.75 : 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.invalidate();
  }

  set(view: View) { this.view = view; this.invalidate(); }

  spin(px: number) { this.dragging = true; this.dragV = -px / (this.size.w * 0.28); this.drag += this.dragV; this.invalidate(); }
  release() { this.dragging = false; this.invalidate(); }
  settle() { if (!this.dragging && Math.abs(this.drag) > 0.001) { this.drag *= 0.86; this.dragV = 0; this.invalidate(); } }

  /** Что под курсором: луч пересекаем с цилиндром. */
  pick(x: number, y: number): string | null {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / this.size.w) * 2 - 1, -(y / this.size.h) * 2 + 1), this.camera);
    const { origin: o, direction: d } = ray.ray; const R = 1 / Math.max(this.k.value, 0.0005);
    const oz = o.z + R, a = d.x * d.x + d.z * d.z, b = 2 * (o.x * d.x + oz * d.z), c = o.x * o.x + oz * oz - R * R, D = b * b - 4 * a * c;
    if (D < 0) return this.hover(null);
    const t = (-b - Math.sqrt(D)) / (2 * a), hx = o.x + d.x * t, hz = oz + d.z * t, hy = o.y + d.y * t;
    const s = Math.atan2(hx, hz) * R + this.shift.value, turn = Math.PI * 2;
    for (let i = this.posters.length - 1; i >= 0; i--) {
      const p = this.posters[i]; let ds = (s - p.s) % turn; if (ds > Math.PI) ds -= turn; if (ds < -Math.PI) ds += turn;
      if (Math.abs(ds) < p.w / 2 && Math.abs(hy - p.y) < p.h / 2) { this.hover(p); return p.id; }
    }
    return this.hover(null);
  }
  private hover(hit: Poster | null) { let dirty = false; for (const p of this.posters) { const tgt = p === hit && p.id !== 'sheet' ? 1 : 0; if (tgt !== p.target) { p.target = tgt; dirty = true; } } if (dirty) this.invalidate(); return null; }
  leave() { this.hover(null); }

  private invalidate() { if (!this.frame && !this.dead) this.frame = requestAnimationFrame(this.render); }

  private render = () => {
    this.frame = 0; if (this.dead) return;
    const { bend, level, focus } = this.view, { w, h } = this.size;
    let again = false;
    if (!this.dragging && Math.abs(this.dragV) > 0.0008) { this.drag += this.dragV; this.dragV *= 0.94; again = true; }
    for (const p of this.posters) { if (Math.abs(p.target - p.lift) > 0.004) { p.lift += (p.target - p.lift) * 0.18; again = true; } else p.lift = p.target; p.mesh.material.uniforms.uLift.value = p.lift; }

    const e = smooth(0, 1, bend);
    this.k.value = e < 0.0005 ? 0 : e; this.shade.value = smooth(0.05, 1, bend);
    this.shift.value = level * PITCH + this.drag;
    this.caps.visible = e > 0.35; const R = 1 / Math.max(e, 0.35); this.caps.position.z = -R; this.caps.scale.set(R, 1, R);

    const tan = Math.tan((this.camera.fov * Math.PI) / 360), aspect = w / h, wide = aspect > 1.05;
    const sheet = SHEET[this.format];
    const d0 = (h * sheet.w) / (2 * tan * this.sheetPx.width);
    const perPx = (d: number) => (2 * d * tan) / h;
    // общий план: тумба целиком; крупный план: одна афиша
    const full = wide ? 4.95 : 5.6, d1 = Math.max(full / (2 * tan), 2.75 / (2 * tan * aspect));
    const close = wide ? 1.75 : 2.1, d2 = Math.max(close / (2 * tan), (wide ? 2.9 : 1.25) / (2 * tan * aspect));
    const a = smooth(0, 1, bend);
    const d = mix(mix(d0, d1, a), d2, focus);
    const y0 = sheet.y + (this.sheetPx.cy - h / 2) * perPx(d0);
    const y1 = 0.18, y2 = LEVEL_Y + (wide ? 0.06 : -0.42);
    const xFull = wide ? 0.2 * 2 * d1 * tan * aspect * 0.86 : 0, xClose = wide ? 0.235 * 2 * d2 * tan * aspect : 0;
    const x0 = -(this.sheetPx.cx - w / 2) * perPx(d0);
    this.camera.position.set(mix(mix(x0, -xFull, a), -xClose, focus), mix(mix(y0, y1, a), y2, focus), d);
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
    if (again) this.invalidate();
  };

  dispose() {
    this.dead = true; cancelAnimationFrame(this.frame);
    this.scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); const m = o.material as THREE.ShaderMaterial; m.uniforms?.uMap?.value?.dispose?.(); m.dispose(); } });
    this.renderer.dispose();
  }
}
