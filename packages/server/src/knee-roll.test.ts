import { describe, expect, it } from "vitest";
import { BufferAttribute, Mesh, Vector3 } from "three";
import { EncounterSession } from "@acucraft/agent";
import { loadContentPack, requireScenario } from "@acucraft/bench";
import { Person, patientPlacement } from "../web/stage/cast.js";
import { KNEE_ROLL } from "../web/stage/knee-roll.js";
import { COUCH_TOP } from "../web/stage/set.js";
import { SiteFinder } from "../web/stage/sites.js";

/** Every vertex of the figure's limbs mesh, in the world, with whether it is skin. */
function limbVertices(person: Person) {
  const rig = person.rig;
  rig.root.updateMatrixWorld(true);
  const mesh = rig.body.children.find((o): o is Mesh => o instanceof Mesh && o.userData.figure && o !== rig.torso)!;
  const ranges = rig.skin.find((s) => s.mesh === mesh)!.ranges;
  const positions = mesh.geometry.getAttribute("position") as BufferAttribute;
  return Array.from({ length: positions.count }, (_, i) => ({
    p: new Vector3().fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld),
    skin: ranges.some(([start, count]) => i >= start && i < start + count),
  }));
}

describe("knees bent over a roll (supine-knee-flexed)", () => {
  it("rests the back of the knees on the roll and the heels on the couch, the hips where they were", () => {
    const straight = new Person({}, patientPlacement("supine", "treatment-room", 165, "roll"));
    const bent = new Person({}, patientPlacement("supine-knee-flexed", "treatment-room", 165, "roll"));
    expect(straight.kneeRoll).toBeNull();
    const roll = bent.kneeRoll!;
    expect(roll).not.toBeNull();
    // a 15 cm roll under someone 165 cm tall: the thigh raised about 10°, the knee bent about 30° (solved, not set)
    expect(roll.hipRad * 180 / Math.PI).toBeGreaterThan(6);
    expect(roll.hipRad * 180 / Math.PI).toBeLessThan(20);
    expect(roll.kneeRad * 180 / Math.PI).toBeGreaterThan(18);
    expect(roll.kneeRad * 180 / Math.PI).toBeLessThan(45);
    bent.rig.root.updateMatrixWorld(true);
    const axisWorld = new Vector3(0, roll.axis.y, roll.axis.z).applyMatrix4(bent.rig.body.matrixWorld);
    // the roll lies on the couch
    expect(axisWorld.y - KNEE_ROLL.radiusM).toBeCloseTo(COUCH_TOP, 4);
    const skin = limbVertices(bent).filter((v) => v.skin);
    // the heels: the lowest skin of the legs sinks 3 mm into the couch's padding, no more
    const heel = Math.min(...skin.map((v) => v.p.y));
    expect(heel).toBeCloseTo(COUCH_TOP - KNEE_ROLL.heelSinkM, 4);
    // nothing of the legs goes into the roll deeper than its foam gives (6 mm), and the knees do press on it
    const across = (p: Vector3) => Math.hypot(p.y - axisWorld.y, p.z - axisWorld.z);
    const onRoll = skin.filter((v) => Math.abs(v.p.x - axisWorld.x) < KNEE_ROLL.lengthM / 2);
    const deepest = Math.min(...onRoll.map((v) => across(v.p)));
    expect(deepest).toBeGreaterThan(KNEE_ROLL.radiusM - KNEE_ROLL.sinkM - 0.002);
    expect(deepest).toBeLessThan(KNEE_ROLL.radiusM);
    // the hips and the trunk stay on the couch: everything above the hip joints is where the straight figure has it
    const before = limbVertices(straight), after = limbVertices(bent);
    // (the head is towards −Z: what lies headward of a line 3 cm above the hip joints)
    const headward = straight.rig.body.localToWorld(new Vector3(0, straight.rig.skeleton.hip + 0.03, 0)).z;
    const moved = after.filter((v, i) => v.p.z < headward && v.p.distanceTo(before[i]!.p) > 1e-6);
    expect(moved).toHaveLength(0);
    straight.dispose();
    bent.dispose();
  });

  it("lifts the towel over the hips with the thighs under it", () => {
    const straight = new Person({}, patientPlacement("supine", "treatment-room", 165, "roll"));
    const bent = new Person({}, patientPlacement("supine-knee-flexed", "treatment-room", 165, "roll"));
    const before = limbVertices(straight), after = limbVertices(bent);
    const towel = after.map((v, i) => ({ after: v.p, before: before[i]!.p, skin: v.skin })).filter((v) => !v.skin);
    expect(towel.length).toBeGreaterThan(100);
    // its lower edge, over the thighs, rises from the couch; its upper edge, over the belly, stays
    const lowEdge = Math.max(...towel.map((v) => v.before.z));
    const highEdge = Math.min(...towel.map((v) => v.before.z));
    const rise = (edge: number) => Math.max(...towel.filter((v) => Math.abs(v.before.z - edge) < 0.01).map((v) => v.after.y - v.before.y));
    expect(rise(lowEdge)).toBeGreaterThan(0.02);
    expect(rise(highEdge)).toBeLessThan(1e-6);
    straight.dispose();
    bent.dispose();
  });

  it("finds the knee's points on the bent leg, on its skin, facing up off the couch", () => {
    const scenario = requireScenario(loadContentPack(), "sg-knee-oa/base");
    const session = new EncounterSession(scenario, { seed: 1, mode: "teaching" });
    for (const request of scenario.field.solution) {
      if (request.action.type === "insert_needle") break;
      session.act(request.action);
    }
    const view = session.view();
    expect(view.patient.position).toBe("supine-knee-flexed");
    const info = scenario.case.patient as { heightCm: number };
    const patient = new Person({}, patientPlacement(view.patient.position, view.patient.location, info.heightCm, "patient"));
    const finder = new SiteFinder(patient.rig);
    const knee = view.localisation.marks.filter((m) => m.region === "knee-leg");
    expect(knee.length).toBeGreaterThan(0);
    const roll = patient.kneeRoll!;
    patient.rig.root.updateMatrixWorld(true);
    const rollTop = new Vector3(0, roll.axis.y, roll.axis.z + roll.axis.radius).applyMatrix4(patient.rig.body.matrixWorld);
    for (const mark of knee) {
      const site = finder.find(mark)!;
      expect(site, mark.id).not.toBeNull();
      expect(site.bare, mark.id).toBe(true);
      // the front of a bent knee and shin faces up and towards the feet, never down into the couch
      expect(site.n.y, mark.id).toBeGreaterThan(0.5);
      // and lies well above the top of the roll the leg rests on
      expect(site.p.y - rollTop.y, mark.id).toBeGreaterThan(0.05);
    }
    patient.dispose();
  });
});
