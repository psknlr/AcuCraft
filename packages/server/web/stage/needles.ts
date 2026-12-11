import {
  AdditiveBlending,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  RepeatWrapping,
  RingGeometry,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  type Raycaster,
} from "three";
import type { SkinSite } from "./sites.js";
import {
  sampleNeedleMotion, sampleTechnique, techniqueMotion,
  type ManipulationMotionSettings, type ManipulationTechniqueId, type NeedleMotion, type NeedleMotionSettings, type NeedlePlayback,
  type NeedleTechnique, type TechniqueMotionSample,
} from "@acucraft/core";
import { exteriorGeometry, exteriorShape, updateExteriorGeometry } from "./needle-shape.js";

/**
 * The needles in the patient and the practitioner's ink marks, drawn where the record has them: a needle of the
 * pack's length and gauge, its tip at the executed depth along the executed angle and direction (`insert_needle`'s
 * angleDeg from the perpendicular, azimuthDeg round the chart from +v), a steel shaft and a coiled handle.
 *
 * A needle is a passive object: it moves only while the practitioner's pinch holds it. Insertion, withdrawal and a
 * change of depth are driven by the hand (`progress`, `progressDepth`); a manipulation is the engine's own physical
 * motion (`manipulate`, then `playManipulation` on the hand's clock: the recorded stroke, rotation, frequency and
 * duration, sampled by `sampleNeedleMotion`), and a one-way turn leaves the needle turned. Shaft, point and handle
 * are drawn at their real size. A response on record (deqi) glows once round it.
 */

export interface NeedleSpec {
  id: string;
  target: string;
  site: SkinSite;
  angleDeg: number;
  azimuthDeg: number;
  depthCm: number;
  /** Length of the needle's shaft (m). */
  length: number;
  /** The shaft's gauge (mm); 0.25 mm when the record does not say. */
  diameterMm?: number;
}

/** The handle: a coil of wire round the shaft's end, as on most single-use needles. */
export const HANDLE = { lengthM: 0.025, radiusM: 0.0007 } as const;
const DEFAULT_GAUGE_MM = 0.25;

const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

/** A coiled handle's wire, as a texture: one turn of the coil per stripe. */
function coilTexture(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 64;
  const g = c.getContext("2d")!;
  for (let y = 0; y < 64; y++) {
    const k = 0.5 + 0.5 * Math.cos((y / 8) * Math.PI * 2);
    const l = Math.round(150 + 105 * k);
    g.fillStyle = `rgb(${l},${l},${l})`;
    g.fillRect(0, y, 16, 1);
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** A soft round dot (an ink mark's edge, a glow). */
function dotTexture(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.55, "rgba(255,255,255,0.95)");
  r.addColorStop(0.8, "rgba(255,255,255,0.35)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

type PoseMotion = Pick<TechniqueMotionSample, "withdrawalMm" | "rotationRad" | "lateralMm" | "tiltRad">;

/** A physical manipulation's pose at its playback time: its turn, and its excursion along the shaft (m, deeper +). */
function manipulationPose(m: { motion: NeedleMotion; playback: NeedlePlayback; played: number }): [PoseMotion, number] {
  const sample = sampleNeedleMotion(m.motion, m.playback.at(m.played));
  return [{ withdrawalMm: 0, rotationRad: sample.rotationRad, lateralMm: { u: 0, v: 0 }, tiltRad: { u: 0, v: 0 } }, (sample.depthCm - m.motion.depthCm) / 100];
}

interface Live {
  spec: NeedleSpec;
  root: Group;
  body: Group;
  interior: Mesh;
  tip: Mesh;
  exterior: Group;
  exteriorShaft: Mesh;
  handleRoot: Group;
  handle: Mesh;
  hit: Mesh;
  /** 0 … 1 in, as drawn. */
  inserted: number;
  /** The resting depth as drawn (m): it changes only while the hand holds the needle. */
  depth: number;
  /** The depth on record (m). */
  targetDepth: number;
  /** A change of depth on record, not yet made by the hand: from `depth` to `targetDepth`. */
  depthFrom: number | null;
  /** The angle the needle has been turned to about its shaft (rad): one-way turns accumulate. */
  spin: number;
  leaving: boolean;
  /** A physical manipulation in the hand: the engine's motion, `played` seconds into its playback. */
  manipulation: { motion: NeedleMotion; playback: NeedlePlayback; played: number } | null;
  /** An older presentation-only playback (`adjust_needle.motion`, kept for saved logs). */
  wiggle: { kind: NeedleTechnique; start: number; motion?: NeedleMotionSettings } | null;
  performance: { technique: ManipulationTechniqueId; start: number; elapsed?: number; motion?: ManipulationMotionSettings } | null;
  controlled: boolean;
  needsInsertion: boolean;
  needsRemoval: boolean;
  clearance: number;
  glow: { ring: Mesh; start: number } | null;
  highlight: boolean;
}

export class NeedleLayer {
  readonly group = new Group();
  private readonly live = new Map<string, Live>();
  private readonly marks = new Map<string, Mesh>();
  private readonly shaftGeo: CylinderGeometry;
  private readonly tipGeo: CylinderGeometry;
  private readonly tailGeo: SphereGeometry;
  private readonly hitGeo: CylinderGeometry;
  private readonly markGeo = new CircleGeometry(0.0019, 20);
  private readonly ringGeo = new RingGeometry(0.75, 1, 48);
  private readonly shaftMat = new MeshStandardMaterial({ color: 0xdde2e8, metalness: 1, roughness: 0.16, envMapIntensity: 1.4 });
  private readonly handleMat: MeshStandardMaterial;
  private readonly tailMat = new MeshStandardMaterial({ color: 0xe6e9ec, metalness: 1, roughness: 0.22, envMapIntensity: 1.5 });
  private readonly hitMat = new MeshBasicMaterial({ visible: false });
  private readonly markMat: MeshStandardMaterial;
  private readonly staleMarkMat: MeshStandardMaterial;
  private readonly glowMat: MeshBasicMaterial;
  private readonly dot = dotTexture();

  constructor() {
    this.group.name = "needles";
    // unit radius: each needle scales it to its own gauge, so a 0.25 mm needle is drawn 0.25 mm thick
    this.shaftGeo = new CylinderGeometry(0.5, 0.5, 1, 8, 1);
    this.shaftGeo.translate(0, 0.5, 0);
    // a needle's point tapers over about three diameters
    this.tipGeo = new CylinderGeometry(0.5, 0.04, 1, 8, 1);
    // The point ends at local y=0, so its visible geometry never extends past the approved tip.
    this.tipGeo.translate(0, 0.5, 0);
    this.tailGeo = new SphereGeometry(0.00095, 14, 10);
    this.hitGeo = new CylinderGeometry(0.004, 0.004, 1, 6, 1);
    this.hitGeo.translate(0, 0.5, 0);
    const coil = coilTexture();
    coil.repeat.set(1, 26);
    // a stainless spiral handle, as most single-use needles have
    this.handleMat = new MeshStandardMaterial({ color: 0xd4d9de, metalness: 1, roughness: 0.26, map: coil, bumpMap: coil, bumpScale: 0.8, envMapIntensity: 1.5 });
    this.markMat = new MeshStandardMaterial({ color: 0x35104f, roughness: 0.62, metalness: 0, transparent: true, opacity: 0.9, alphaMap: this.dot, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    this.staleMarkMat = this.markMat.clone();
    this.staleMarkMat.color = new Color(0x8b8597);
    this.staleMarkMat.opacity = 0.5;
    this.glowMat = new MeshBasicMaterial({ color: 0xffc26b, transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
  }

  /** The needles drawn now, with where each one's handle ends (for its label). */
  anchors(): { id: string; target: string; at: Vector3; inserted: number; highlight: boolean }[] {
    const out: { id: string; target: string; at: Vector3; inserted: number; highlight: boolean }[] = [];
    for (const l of this.live.values()) {
      if (l.leaving) continue;
      l.root.updateMatrixWorld(true);
      const top = l.handleRoot.localToWorld(new Vector3(0, HANDLE.lengthM, 0));
      out.push({ id: l.spec.id, target: l.spec.target, at: top, inserted: l.inserted, highlight: l.highlight });
    }
    return out;
  }

  /** Where a needle enters the skin, and the skin's normal there. */
  siteOf(id: string): SkinSite | null {
    return this.live.get(id)?.spec.site ?? null;
  }

  has(id: string): boolean {
    const l = this.live.get(id);
    return !!l && !l.leaving;
  }

  /**
   * Visual transitions awaiting the practitioner's hand: an insertion, a withdrawal, a change of depth. The record has
   * already passed the engine's guards; until the hand makes the change, the needle stays as it was.
   */
  transitions(): { id: string; kind: "insert" | "remove" | "adjust" }[] {
    return [...this.live.values()].flatMap((l) => [
      ...(l.needsInsertion ? [{ id: l.spec.id, kind: "insert" as const }] : []),
      ...(l.needsRemoval ? [{ id: l.spec.id, kind: "remove" as const }] : []),
      ...(l.depthFrom !== null && !l.needsInsertion && !l.leaving ? [{ id: l.spec.id, kind: "adjust" as const }] : []),
    ]);
  }

  /** The change of depth still to be made by the hand, in metres along the shaft (0: none). */
  pendingDepth(id: string): number {
    const l = this.live.get(id);
    return l && l.depthFrom !== null ? l.targetDepth - l.depth : 0;
  }

  /** The handle's radius (m): what the pinch closes on, and what a turn of the needle rolls the finger pads by. */
  handleRadius(): number {
    return HANDLE.radiusM;
  }

  /**
   * The precision pinch follows the actual animated handle, including depth adjustments; `rotation` is the needle's
   * turn about its shaft, for the fingers that roll it.
   */
  grip(id: string): { point: Vector3; axis: Vector3; rotation: number } | null {
    const l = this.live.get(id);
    if (!l) return null;
    l.root.updateMatrixWorld(true);
    return { point: l.handleRoot.localToWorld(new Vector3(0, HANDLE.lengthM / 2, 0)), axis: new Vector3(0, 1, 0).applyQuaternion(l.handleRoot.getWorldQuaternion(new Quaternion())), rotation: l.body.rotation.y };
  }

  /** Carry the uninserted needle between the approaching fingers, preserving its full shaft length. */
  carry(id: string, grip: Vector3, axis: Vector3): void {
    const l = this.live.get(id);
    if (!l || !l.needsInsertion) return;
    l.root.visible = true;
    l.root.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), axis);
    l.root.updateMatrixWorld(true);
    const current = l.handleRoot.localToWorld(new Vector3(0, HANDLE.lengthM / 2, 0));
    l.root.position.add(grip.clone().sub(current));
  }

  /**
   * Move a held needle from its drawn depth to the depth on record: `fraction` of the way (0 … 1, already eased by
   * the hand's movement). At 1 the change is made.
   */
  progressDepth(id: string, fraction: number): void {
    const l = this.live.get(id);
    if (!l || l.depthFrom === null) return;
    const t = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 1));
    l.depth = l.depthFrom + (l.targetDepth - l.depthFrom) * t;
    if (t >= 1) {
      l.depth = l.targetDepth;
      l.depthFrom = null;
    }
    this.applyPose(l);
  }

  /** Drive the insertion/withdrawal only while the practitioner's pinch has reached the handle. */
  progress(id: string, kind: "insert" | "remove", fraction: number): void {
    const l = this.live.get(id);
    if (!l) return;
    const t = Math.min(1, Math.max(0, fraction));
    l.controlled = true;
    l.root.visible = true;
    this.place(l);
    l.inserted = kind === "insert" ? t : 1 - t;
    l.clearance = 0.012 * (1 - smooth(l.inserted));
    this.applyPose(l);
    if (t >= 1) {
      if (kind === "remove") return this.drop(l);
      l.needsInsertion = false;
      l.controlled = l.needsRemoval;
      l.clearance = 0;
    }
  }

  /**
   * Make the needles drawn the ones given: new ones wait for the hand that inserts them (or are simply there, without
   * `animate`), ones no longer in wait for the hand that withdraws them, and a changed depth waits for the hand that
   * makes it (`transitions`).
   */
  sync(specs: NeedleSpec[], now: number, animate: boolean): void {
    const keep = new Set(specs.map((s) => s.id));
    for (const [id, l] of this.live) if (!keep.has(id) && !l.leaving) {
      l.leaving = true;
      l.needsRemoval = animate;
      l.controlled = animate;
    }
    for (const spec of specs) {
      const l = this.live.get(spec.id);
      if (!l || l.leaving) {
        if (l) this.drop(l);
        this.add(spec, animate ? 0 : 1);
        continue;
      }
      const moved = !l.spec.site.p.equals(spec.site.p) || l.spec.angleDeg !== spec.angleDeg || l.spec.azimuthDeg !== spec.azimuthDeg;
      l.spec = spec;
      const target = spec.depthCm / 100;
      if (Math.abs(target - l.targetDepth) > 1e-9 || !animate) {
        l.targetDepth = target;
        if (!animate || l.needsInsertion) {
          // nothing to show (a record loaded), or the hand that inserts it takes it to where it now is
          l.depth = target;
          l.depthFrom = null;
        } else if (Math.abs(target - l.depth) > 1e-9) l.depthFrom = l.depth;
        else l.depthFrom = null;
      }
      if (moved) this.place(l);
    }
    void now;
  }

  /**
   * The pinch begins to work the needle (`adjust_needle`) with the engine's own physical motion. Every frame drawn is
   * `sampleNeedleMotion` at the manipulation's own time, so what is drawn is the stroke, the turn and the frequency on
   * record; a long manipulation is played as `playback` says (whole cycles out of its steady middle).
   */
  manipulate(id: string, motion: NeedleMotion, playback: NeedlePlayback): void {
    const l = this.live.get(id);
    if (!l || l.leaving) return;
    this.settleManipulation(l);
    l.performance = null;
    l.wiggle = null;
    l.manipulation = { motion: { ...motion }, playback, played: 0 };
    this.applyPose(l);
  }

  /** The hand's clock: the manipulation is `played` seconds into its playback. At the end, the needle is let go. */
  playManipulation(id: string, played: number): void {
    const l = this.live.get(id);
    const m = l?.manipulation;
    if (!l || !m) return;
    m.played = Math.max(0, Number.isFinite(played) ? played : m.playback.playedSeconds);
    if (m.played >= m.playback.playedSeconds) this.settleManipulation(l);
    else this.applyPose(l, ...manipulationPose(m));
  }

  /** The hand lets go of the needle where it is (the gesture ended or was cut short). */
  endManipulation(id: string): void {
    const l = this.live.get(id);
    if (l) this.settleManipulation(l);
  }

  /** An older log's presentation-only playback (`adjust_needle.motion`): outward only, within the retained depth. */
  work(id: string, kind: NeedleTechnique, now: number, motion?: NeedleMotionSettings): void {
    const l = this.live.get(id);
    if (!l) return;
    this.settleManipulation(l);
    l.performance = null;
    l.wiggle = { kind, start: now, motion };
  }

  /** Begin one accepted catalogue performance. Presentation does not mutate the needle's executed geometry. */
  workTechnique(id: string, technique: ManipulationTechniqueId, start: number, motion?: ManipulationMotionSettings): void {
    const l = this.live.get(id);
    if (!l) return;
    this.settleManipulation(l);
    l.wiggle = null;
    l.performance = { technique, start, motion };
  }

  /** Exact deterministic pose for a local preview or a locally paused record performance. */
  poseTechnique(id: string, technique: ManipulationTechniqueId, elapsed: number, motion?: ManipulationMotionSettings): void {
    const l = this.live.get(id);
    if (!l) return;
    this.settleManipulation(l);
    l.performance = { technique, start: 0, elapsed, motion };
    this.applyPose(l, sampleTechnique(technique, elapsed, motion));
  }

  clearTechnique(id: string): void {
    const l = this.live.get(id);
    if (!l) return;
    l.performance = null;
    this.applyPose(l);
  }

  /** A response on record at a needle: a glow spreads round it once. */
  respond(id: string, now: number): void {
    const l = this.live.get(id);
    if (!l) return;
    if (l.glow) l.root.remove(l.glow.ring);
    const ring = new Mesh(this.ringGeo, this.glowMat.clone());
    ring.renderOrder = 5;
    // on the skin: square to its normal, not to the needle
    const q = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), l.spec.site.n);
    ring.quaternion.copy(l.root.quaternion.clone().invert().multiply(q));
    l.root.add(ring);
    l.glow = { ring, start: now };
  }

  highlight(id: string | null): void {
    for (const l of this.live.values()) {
      const on = l.spec.id === id;
      if (on === l.highlight) continue;
      l.highlight = on;
      const m = l.handle.material as MeshStandardMaterial;
      m.emissive = new Color(on ? 0xffb347 : 0x000000);
      m.emissiveIntensity = on ? 0.9 : 0;
    }
  }

  /** The needle a ray from the camera passes nearest, if any. */
  pick(ray: Raycaster): string | null {
    const hits = ray.intersectObjects([...this.live.values()].filter((l) => !l.leaving).map((l) => l.hit), false);
    const h = hits[0];
    return h ? (h.object.userData.needle as string) : null;
  }

  /** The ink marks, drawn where the record has them. */
  syncMarks(marks: { id: string; site: SkinSite; stale: boolean }[]): void {
    const keep = new Set(marks.map((m) => m.id));
    for (const [id, mesh] of this.marks) {
      if (keep.has(id)) continue;
      this.group.remove(mesh);
      this.marks.delete(id);
    }
    for (const m of marks) {
      let mesh = this.marks.get(m.id);
      if (!mesh) {
        mesh = new Mesh(this.markGeo, this.markMat);
        mesh.renderOrder = 2;
        this.marks.set(m.id, mesh);
        this.group.add(mesh);
      }
      mesh.material = m.stale ? this.staleMarkMat : this.markMat;
      mesh.position.copy(m.site.p).addScaledVector(m.site.n, 0.0004);
      mesh.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), m.site.n);
    }
  }

  clear(): void {
    for (const l of [...this.live.values()]) this.drop(l);
    for (const mesh of this.marks.values()) this.group.remove(mesh);
    this.marks.clear();
  }

  /** Stop every manipulation where it is (consent withdrawn, treatment stopped, a faint): the hand lets go. */
  stopWork(): void {
    for (const needle of this.live.values()) {
      this.settleManipulation(needle);
      needle.wiggle = null;
    }
  }

  /** Advance the needles' movements to time `now` (ms). */
  tick(dt: number, now: number): void {
    for (const l of [...this.live.values()]) {
      const rate = dt / 650;
      if (l.leaving && !l.controlled) {
        l.inserted = Math.max(0, l.inserted - dt / 520);
        if (l.inserted <= 0) {
          this.drop(l);
          continue;
        }
      } else if (!l.controlled && l.inserted < 1) l.inserted = Math.min(1, l.inserted + rate);
      let motion: PoseMotion | undefined;
      let excursion = 0;
      if (l.performance) {
        const sample = sampleTechnique(l.performance.technique, l.performance.elapsed ?? now - l.performance.start, l.performance.motion);
        if (sample.complete && l.performance.elapsed === undefined) l.performance = null;
        else motion = sample;
      } else if (l.manipulation) {
        const m = l.manipulation;
        if (l.leaving) this.settleManipulation(l);
        else [motion, excursion] = manipulationPose(m);
      } else if (l.wiggle) {
        const sample = techniqueMotion(l.wiggle.kind, now - l.wiggle.start, l.wiggle.motion);
        if (sample.complete) l.wiggle = null;
        else motion = { ...sample, lateralMm: { u: 0, v: 0 }, tiltRad: { u: 0, v: 0 } };
      }
      this.applyPose(l, motion, excursion);
      if (l.glow) {
        const age = (now - l.glow.start) / 1600;
        if (age >= 1) {
          l.root.remove(l.glow.ring);
          (l.glow.ring.material as MeshBasicMaterial).dispose();
          l.glow = null;
        } else {
          const r = 0.004 + 0.03 * smooth(age);
          l.glow.ring.scale.setScalar(r);
          (l.glow.ring.material as MeshBasicMaterial).opacity = 0.85 * (1 - age) * (1 - age);
        }
      }
    }
  }

  /**
   * End a manipulation where the hand has got to: a one-way turn leaves the needle at the angle it had reached (at the
   * end, every stroke on record); an alternating one has brought it back. The depth is the working depth again.
   */
  private settleManipulation(l: Live): void {
    const m = l.manipulation;
    if (!m) return;
    const at = m.played >= m.playback.playedSeconds ? m.motion.durationSeconds : m.playback.at(m.played);
    if (m.motion.rotationDirection !== "alternating") l.spin += sampleNeedleMotion(m.motion, at).rotationRad;
    l.manipulation = null;
    this.applyPose(l);
  }

  private add(spec: NeedleSpec, inserted: number): void {
    const root = new Group();
    root.name = `needle:${spec.id}`;
    const body = new Group();
    const shaft = new Mesh(this.shaftGeo, this.shaftMat);
    shaft.name = "internal-shaft";
    const tip = new Mesh(this.tipGeo, this.shaftMat);
    tip.name = "needle-tip";
    const exterior = new Group();
    exterior.name = "external-shaft";
    const exteriorShaft = new Mesh(exteriorGeometry(), this.shaftMat);
    exteriorShaft.frustumCulled = false;
    const handleRoot = new Group();
    handleRoot.name = "needle-handle";
    const handle = new Mesh(new CylinderGeometry(HANDLE.radiusM, HANDLE.radiusM * 0.95, HANDLE.lengthM, 14, 1), this.handleMat.clone());
    handle.position.y = HANDLE.lengthM / 2;
    const tail = new Mesh(this.tailGeo, this.tailMat);
    tail.position.y = HANDLE.lengthM;
    const hit = new Mesh(this.hitGeo, this.hitMat);
    hit.scale.set(1, spec.length + 0.03, 1);
    hit.userData.needle = spec.id;
    for (const m of [shaft, exteriorShaft, tip, handle, tail]) {
      m.castShadow = true;
      m.receiveShadow = false;
    }
    handleRoot.add(handle, tail);
    exterior.add(exteriorShaft, handleRoot);
    body.add(shaft, tip, exterior, hit);
    root.add(body);
    const pending = inserted === 0;
    const depth = spec.depthCm / 100;
    const l: Live = {
      spec, root, body, interior: shaft, tip, exterior, exteriorShaft, handleRoot, handle, hit, inserted, depth, targetDepth: depth, depthFrom: null, spin: 0,
      leaving: false, manipulation: null, wiggle: null, performance: null, controlled: pending, needsInsertion: pending, needsRemoval: false,
      clearance: pending ? 0.012 : 0, glow: null, highlight: false,
    };
    root.visible = !pending;
    this.place(l);
    this.live.set(spec.id, l);
    this.group.add(root);
    this.tick(0, 0);
  }

  /** Stand the needle where its site is, along its way in. */
  private place(l: Live): void {
    const { site, angleDeg, azimuthDeg } = l.spec;
    const a = (angleDeg * Math.PI) / 180, z = (azimuthDeg * Math.PI) / 180;
    // the way the tip travels: in through the skin, leaning towards the chart's direction `azimuth`
    const across = site.vDir.clone().multiplyScalar(Math.cos(z)).addScaledVector(site.uDir, Math.sin(z));
    const inward = site.n.clone().multiplyScalar(-Math.cos(a)).addScaledVector(across, Math.sin(a)).normalize();
    l.root.position.copy(site.p);
    l.root.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), inward.clone().negate());
  }

  /**
   * Draw the needle at its resting depth, moved by `motion` (a presentation's outward stroke, turn and exterior
   * deflection) and by `excursion` (m, deeper positive: a physical manipulation, within the excursion the engine
   * checked). The tip never passes the end of the shaft's length, and the point is drawn as a point.
   */
  private applyPose(l: Live, motion?: PoseMotion, excursion = 0): void {
    const gauge = (l.spec.diameterMm ?? DEFAULT_GAUGE_MM) / 1000;
    const point = Math.min(l.spec.length, Math.max(0.0004, 3 * gauge));
    const retained = l.depth * smooth(l.inserted);
    const outward = Math.min(retained, Math.max(0, motion?.withdrawalMm ?? 0) / 1000);
    const depth = Math.min(l.spec.length, retained - outward + (Number.isFinite(excursion) ? excursion : 0)) - l.clearance;
    const spin = l.spin + (motion?.rotationRad ?? 0);
    l.body.position.set(0, -depth, 0);
    l.body.rotation.y = spin;
    l.tip.scale.set(gauge, point, gauge);
    // the shaft inside the body runs from the point to the skin; outside, from the skin (or the point) to the handle
    const interiorLength = Math.max(point, Math.min(l.spec.length, depth));
    l.interior.position.y = point;
    l.interior.scale.set(gauge, Math.max(1e-7, interiorLength - point), gauge);
    l.interior.visible = interiorLength - point > 1e-7;
    l.exterior.position.set(0, interiorLength, 0);
    const toLocal = (u: number, v: number) => l.spec.site.uDir.clone().multiplyScalar(u).addScaledVector(l.spec.site.vDir, v)
      .applyQuaternion(l.root.quaternion.clone().invert()).applyAxisAngle(new Vector3(0, 1, 0), -spin);
    const lateral = toLocal((motion?.lateralMm.u ?? 0) / 1000, (motion?.lateralMm.v ?? 0) / 1000);
    const tilt = toLocal(motion?.tiltRad.u ?? 0, motion?.tiltRad.v ?? 0);
    const shape = exteriorShape(l.spec.length - interiorLength, lateral, tilt);
    updateExteriorGeometry(l.exteriorShaft.geometry, shape.points, gauge / 2);
    l.handleRoot.position.copy(shape.end);
    l.handleRoot.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), shape.tangent);
  }

  private drop(l: Live): void {
    this.group.remove(l.root);
    (l.handle.material as MeshStandardMaterial).dispose();
    l.handle.geometry.dispose();
    l.exteriorShaft.geometry.dispose();
    if (l.glow) (l.glow.ring.material as MeshBasicMaterial).dispose();
    this.live.delete(l.spec.id);
  }
}

/** The needle inserted last of those still in place, from the record's timeline (null: none in place). */
export function latestNeedleInPlace(timeline: readonly { tool: string; status: string; input: Record<string, unknown> }[], inPlace: (id: string) => boolean): string | null {
  for (let i = timeline.length - 1; i >= 0; i--) {
    const e = timeline[i]!;
    const id = typeof e.input.needleId === "string" ? e.input.needleId : null;
    if (e.tool === "insert_needle" && id && (e.status === "executed" || e.status === "partial") && inPlace(id)) return id;
  }
  return null;
}
