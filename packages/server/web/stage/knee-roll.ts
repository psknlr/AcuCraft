import { BufferAttribute, CylinderGeometry, Mesh, MeshStandardMaterial, Vector3 } from "three";
import type { PersonRig } from "@clinicalcraft/web/world/npc.js";
import { trunkAt } from "@clinicalcraft/web/world/figure/body.js";
import { TREATMENT_TOWEL } from "@clinicalcraft/web/world/figure/dress.js";
import { smoothUnit } from "./kinematics.js";

/**
 * Someone on their back with their knees bent over a roll (`supine-knee-flexed`: the knee region's `knee-flexed`
 * configuration, "supine with a bolster under the knee"). The figure kit lays everyone on their back with straight
 * legs; this bends the legs of the figure it built, as a body rests on a roll:
 *
 * - the pelvis stays on the couch, so the thigh turns about the hip joint until the back of the knee rests on the
 *   top of the roll (pressing a few millimetres into its foam);
 * - the shin turns about the knee until the heel rests on the couch again;
 * - the towel over the hips lies on the thighs, so it turns with them.
 *
 * Both angles are solved against the drawn skin, not set: a bigger roll or a longer shin gives another bend. The
 * skeleton the figure was built from is bent the same way, so a place on the knee's chart (`sites.ts`) is found on
 * the bent leg, and the roll itself is drawn under the knees, wrapped in a towel.
 */

/** The roll (world metres): a foam roll 15 cm across under a towel, the width of the couch. */
export const KNEE_ROLL = { radiusM: 0.075, lengthM: 0.56, sinkM: 0.006, heelSinkM: 0.003 } as const;

export interface KneeBend {
  /** How far each thigh is raised from the couch about the hip (radians). */
  hipRad: number;
  /** How far each knee is bent: the angle between the thigh and the shin (radians). */
  kneeRad: number;
  /** The roll, in the frame of the figure's body (it lies on the couch the body lies on). */
  roll: Mesh;
  /** The roll's axis and radius, in the figure's own units and frame. */
  axis: { y: number; z: number; radius: number };
}

/** Over this span (figure units) below the hip joint the thigh's soft tissue goes from the pelvis's place to the bone's. */
const HIP_BLEND = { from: 0.02, span: 0.16 } as const;

interface LegVertex { index: number; t: number }

/**
 * Bend the legs of a figure lying on its back over a knee roll (see the module doc). Returns null for a figure
 * that is not lying on its back, or that has no legs to bend.
 */
export function restKneesOnRoll(rig: PersonRig, roll = KNEE_ROLL): KneeBend | null {
  if (rig.posture !== "lying") return null;
  const limbs = rig.body.children.find((o): o is Mesh => o instanceof Mesh && o.userData.figure && o !== rig.torso);
  if (!limbs) return null;
  const positions = limbs.geometry.getAttribute("position") as BufferAttribute;
  const normals = limbs.geometry.getAttribute("normal") as BufferAttribute | undefined;
  const original = Float32Array.from(positions.array as ArrayLike<number>);
  const originalNormals = normals ? Float32Array.from(normals.array as ArrayLike<number>) : null;
  const skin = rig.skin.find((s) => s.mesh === limbs)?.ranges ?? [];
  const isSkin = (i: number) => skin.some(([start, count]) => i >= start && i < start + count);

  // the figure's own units: the body is scaled to the patient's height
  const scale = rig.body.scale.x || 1;
  const radius = roll.radiusM / scale, sink = roll.sinkM / scale, heelSink = roll.heelSinkM / scale;
  // the couch under them, as the kit lays a figure on its back (npc.ts): the back of the chest sinks 12 mm into it
  const couch = -(trunkAt(1.3, rig.frame, { ease: 0.012, straight: 0 })[2] - 0.012);

  const leg = rig.skeleton.legs[0];
  const hip = new Vector3(...leg.root), knee = new Vector3(...leg.mid), ankle = new Vector3(...leg.end);
  // which vertices are the legs' (the skin nearest a leg's bones, each side), and which the towel's (not skin)
  const segments = (l: typeof leg, mirror: 1 | -1, reach: number) => {
    const p = (q: readonly number[]) => new Vector3(q[0]! * mirror, q[1]!, q[2]!);
    const r = p(l.root), m = p(l.mid), e = p(l.end);
    return [[r, m], [m, e], [e, e.clone().addScaledVector(p(l.along).normalize(), reach)]] as const;
  };
  const bones = [
    ...[1, -1].map((s) => ({ leg: true, segments: segments(leg, s as 1 | -1, 0.22) })),
    ...rig.skeleton.arms.map((a, i) => ({ leg: false, segments: segments(a, i === 0 ? 1 : -1, 0.2) })),
  ];
  const legVertices: LegVertex[] = [];
  const towel: number[] = [];
  const v = new Vector3();
  for (let i = 0; i < positions.count; i++) {
    v.fromArray(original, i * 3);
    if (!isSkin(i)) {
      towel.push(i);
      continue;
    }
    let best = { d: Infinity, leg: false, t: 0 };
    for (const bone of bones) {
      bone.segments.forEach(([a, b], k) => {
        const d = b.clone().sub(a);
        const t = Math.max(0, Math.min(1, v.clone().sub(a).dot(d) / d.lengthSq()));
        const dist = v.distanceToSquared(a.clone().addScaledVector(d, t));
        if (dist < best.d) best = { d: dist, leg: bone.leg, t: k + t };
      });
    }
    if (best.leg) legVertices.push({ index: i, t: best.t });
  }
  if (!legVertices.length) return null;

  // turns about lines across the body (the hips' axis, the knees' axis): +X, the same for either side
  const turn = (p: Vector3, centre: Vector3, angle: number) => {
    const y = p.y - centre.y, z = p.z - centre.z, c = Math.cos(angle), s = Math.sin(angle);
    return p.set(p.x, centre.y + y * c - z * s, centre.z + y * s + z * c);
  };
  const turnDir = (n: Vector3, angle: number) => {
    const c = Math.cos(angle), s = Math.sin(angle);
    return n.set(n.x, n.y * c - n.z * s, n.y * s + n.z * c);
  };
  const hipWeight = (y: number) => smoothUnit((hip.y + HIP_BLEND.from - y) / HIP_BLEND.span);
  const kneeWeight = (t: number) => smoothUnit((t - 0.83) / 0.34);
  // a vertex of a leg with the thigh raised by `a` and the knee bent by `b` (the thigh turns forward: −a about +X)
  const placed = (out: Vector3, i: number, t: number, a: number, b: number) => {
    const p = new Vector3().fromArray(original, i * 3);
    const thigh = turn(p.clone(), hip, -a * hipWeight(p.y));
    const shin = turn(turn(p.clone(), knee, b), hip, -a);
    return out.copy(thigh).lerp(shin, kneeWeight(t));
  };
  const lowest = (from: number, to: number, a: number, b: number) => {
    let z = Infinity;
    for (const lv of legVertices) {
      if (lv.t < from || lv.t > to) continue;
      placed(v, lv.index, lv.t, a, b);
      z = Math.min(z, v.z);
    }
    return z;
  };
  // the roll lies on the couch under the knee joints; how close the legs come to its axis (the foam's give)
  const rollAt = (a: number) => ({ y: turn(knee.clone(), hip, -a).y, z: couch + radius });
  const clearance = (a: number, b: number) => {
    const axis = rollAt(a);
    let d = Infinity;
    for (const lv of legVertices) {
      if (lv.t < 0.4 || lv.t > 1.8) continue;
      placed(v, lv.index, lv.t, a, b);
      d = Math.min(d, Math.hypot(v.y - axis.y, v.z - axis.z));
    }
    return d;
  };
  /** The angle in [lo, hi] at which `f` (increasing or decreasing) meets `goal`. */
  const solve = (f: (x: number) => number, goal: number, lo: number, hi: number) => {
    const rising = f(hi) > f(lo);
    for (let k = 0; k < 40; k++) {
      const mid = (lo + hi) / 2;
      if (f(mid) > goal === rising) hi = mid;
      else lo = mid;
    }
    return (lo + hi) / 2;
  };
  // the legs on the roll, pressed into its foam; the heels on the couch, pressed into its padding
  const heelRests = couch - heelSink;
  let a = 0, b = 0;
  for (let k = 0; k < 6; k++) {
    a = solve((x) => clearance(x, b), radius - sink, 0, 0.6);
    b = solve((x) => lowest(1.6, 3, a, x), heelRests, 0, 1.4);
  }

  for (const lv of legVertices) {
    placed(v, lv.index, lv.t, a, b);
    positions.setXYZ(lv.index, v.x, v.y, v.z);
    if (normals && originalNormals) {
      const n = new Vector3().fromArray(originalNormals, lv.index * 3);
      const thigh = turnDir(n.clone(), -a * hipWeight(new Vector3().fromArray(original, lv.index * 3).y));
      const shin = turnDir(turnDir(n.clone(), b), -a);
      n.copy(thigh).lerp(shin, kneeWeight(lv.t)).normalize();
      normals.setXYZ(lv.index, n.x, n.y, n.z);
    }
  }
  for (const i of towel) {
    const p = new Vector3().fromArray(original, i * 3);
    const w = hipWeight(p.y);
    turn(p, hip, -a * w);
    positions.setXYZ(i, p.x, p.y, p.z);
    if (normals && originalNormals) {
      const n = turnDir(new Vector3().fromArray(originalNormals, i * 3), -a * w);
      normals.setXYZ(i, n.x, n.y, n.z);
    }
  }
  positions.needsUpdate = true;
  if (normals) normals.needsUpdate = true;
  limbs.geometry.computeBoundingBox();
  limbs.geometry.computeBoundingSphere();

  // the skeleton bent the same way: places on the knee's and the thigh's charts are found on the bent leg
  const bentKnee = turn(knee.clone(), hip, -a);
  const bentAnkle = turn(turn(ankle.clone(), knee, b), hip, -a);
  const foot = (d: readonly number[]) => turnDir(turnDir(new Vector3(...d), b), -a);
  const bent = {
    root: [hip.x, hip.y, hip.z] as const,
    mid: [bentKnee.x, bentKnee.y, bentKnee.z] as const,
    end: [bentAnkle.x, bentAnkle.y, bentAnkle.z] as const,
    along: foot(leg.along).toArray() as [number, number, number],
    face: foot(leg.face).toArray() as [number, number, number],
  };
  rig.skeleton.legs = [bent, bent];

  // the roll, under the knees
  const axis = { ...rollAt(a), radius };
  const geometry = new CylinderGeometry(radius, radius, roll.lengthM / scale, 40, 1);
  geometry.rotateZ(Math.PI / 2);
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ color: TREATMENT_TOWEL, roughness: 0.95 }));
  mesh.name = "knee-roll";
  mesh.position.set(0, axis.y, axis.z);
  mesh.castShadow = mesh.receiveShadow = true;
  rig.body.add(mesh);
  const shinDir = bentAnkle.clone().sub(bentKnee).normalize(), thighDir = bentKnee.clone().sub(hip).normalize();
  return { hipRad: a, kneeRad: Math.acos(Math.max(-1, Math.min(1, shinDir.dot(thighDir)))), roll: mesh, axis };
}

/** Free what `restKneesOnRoll` added (the rig's own meshes are freed with it). */
export function disposeKneeRoll(bend: KneeBend | null): void {
  if (!bend) return;
  bend.roll.geometry.dispose();
  (bend.roll.material as MeshStandardMaterial).dispose();
  bend.roll.removeFromParent();
}
