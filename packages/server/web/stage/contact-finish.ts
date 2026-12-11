import { Float32BufferAttribute, MeshStandardMaterial, type SkinnedMesh, Vector3, Vector4 } from "three";

/** The two phalanx blends locate the folds on each digit, even for the shorter thumb.
 * This scalar lives in the shared bind geometry. No per-frame vertex rewrites. */
export function markFingerJoints(mesh: SkinnedMesh): void {
  const geometry = mesh.geometry;
  if (geometry.hasAttribute("acuPhalanx")) return;
  const indices = geometry.getAttribute("skinIndex"), weights = geometry.getAttribute("skinWeight");
  if (!indices || !weights) return;
  const digit = mesh.name.replace(/_skin$/, "");
  const stages = mesh.skeleton.bones.map(bone => bone.name === digit + "_distal" ? 2 : bone.name === digit + "_middle" ? 1 : 0);
  const levels = new Float32Array(indices.count);
  for (let i = 0; i < levels.length; i++) {
    let level = 0;
    for (let j = 0; j < 4; j++) level += weights.getComponent(i, j) * (stages[indices.getComponent(i, j)] ?? 0);
    levels[i] = level;
  }
  geometry.setAttribute("acuPhalanx", new Float32BufferAttribute(levels, 1));
}

/** World-space contact samples for the current frame. xyz in metres; w is signed optical relief. */
export class ContactFinish {
  readonly shaft = new Vector4();
  readonly axis = new Vector3(0, 1, 0);
  readonly entry = new Vector4();
  readonly pads = [new Vector4(), new Vector4(), new Vector4()];
  readonly radii = [0.006, 0.006, 0.006];

  constructor() { this.reset(); }

  reset(): void {
    this.entry.w = this.shaft.w = 0;
    for (const pad of this.pads) pad.w = 0;
  }

  grip(point: Vector3, axis: Vector3, weight: number): void {
    this.shaft.set(point.x, point.y, point.z, weight);
    this.axis.copy(axis);
  }

  press(index: number, point: Vector3, radius: number, weight: number): void {
    this.pads[index]!.set(point.x, point.y, point.z, weight);
    this.radii[index] = radius;
  }

  /** Bind once to the stage's GLB before the second hand shares its materials.
   * Work in bind space for grain, post-skinning world space for the moving handle.
   * The contact term affects light only. It cannot move a bone or invalidate an IK attachment. */
  prepare(material: MeshStandardMaterial): void {
    const nail = material.name === "hand_nails";
    if (!nail && material.name !== "hand_skin") return;
    const before = material.onBeforeCompile.bind(material);
    material.onBeforeCompile = (shader, renderer) => {
      before(shader, renderer);
      shader.uniforms.acuGrip = { value: this.shaft };
      shader.uniforms.acuAxis = { value: this.axis };
      const varying = "varying vec3 acuRest; varying vec3 acuWorld; varying vec2 acuDigit;\n";
      shader.vertexShader = varying + (nail ? "" : "attribute float acuPhalanx;\n") + shader.vertexShader.replace("#include <project_vertex>", `
        #include <project_vertex>
        acuRest = position;
        acuDigit = ${nail ? "vec2(0.0)" : "vec2(acuPhalanx, uv.x)"};
        acuWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
      shader.fragmentShader = varying + `
        uniform vec4 acuGrip;
        uniform vec3 acuAxis;
        ${MICRO_RELIEF}
      ` + shader.fragmentShader.replace("#include <color_fragment>", `
        #include <color_fragment>
        vec3 toPad = acuWorld - acuGrip.xyz;
        float alongHandle = dot(toPad, acuAxis);
        float gap = length(toPad - acuAxis * alongHandle) - 0.0007;
        float bearing = acuGrip.w * (1.0 - smoothstep(0.0125, 0.015, abs(alongHandle)));
        float pocket = bearing * (1.0 - smoothstep(0.0, 0.0045, gap));
        float scalePx = length(fwidth(acuRest));
        float detail = 1.0 - smoothstep(0.00018, 0.001, scalePx);
        float mottle = skinNoise(acuRest * 225.0) - 0.5;
        float grain = skinNoise(acuRest * 1520.0) - 0.5;
        // Nonuniform transverse creases over each joint, softer at the flanks.
        // Circular coordinates keep both sides of the finger UV seam identical.
        float side = cos(6.2831853 * acuDigit.y);
        float joint = acuDigit.x - (acuDigit.x < 1.0 ? 0.5 : 1.5);
        float line = joint + mottle * 0.032 + 0.045 * side;
        float folds = exp(-550.0 * line * line) + 0.45 * exp(-770.0 * pow(abs(line + 0.16), 2.0))
          + 0.32 * exp(-950.0 * pow(abs(line - 0.14), 2.0));
        folds *= detail * (0.18 + 0.82 * side * side) * (0.8 + 0.25 * mottle);
        diffuseColor.rgb *= 1.0 - folds * vec3(0.12, 0.18, 0.21);
        // Warmth at the edge of the pad, lighter at the loaded centre.
        diffuseColor.rgb *= 1.0 + vec3(0.045, 0.078, 0.087) * mottle + grain * detail * 0.065;
        diffuseColor.rgb *= mix(vec3(1.0), vec3(1.04, 0.88, 0.82), pocket);
        diffuseColor.rgb += vec3(0.028, 0.038, 0.036) * pocket * pocket;
      `).replace("#include <roughnessmap_fragment>", `
        #include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + 0.065 * mottle + 0.07 * grain * detail - 0.065 * pocket,
          ${nail ? "0.26, 0.49" : "0.41, 0.76"});
      `).replace("#include <normal_fragment_maps>", `
        #include <normal_fragment_maps>
        normal = skinBump(-vViewPosition, normal, detail * grain * ${nail ? "0.000008" : "0.000041 - folds * 0.000066"}, faceDirection);
      `).replace("#include <opaque_fragment>", `
        // Narrow, soft occlusion from the wound handle and a restrained warm grazing return.
        float falloff = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
        outgoingLight += diffuseColor.rgb * vec3(0.19, 0.08, 0.045) * falloff;
        outgoingLight *= 1.0 - 0.33 * pocket * pocket;
        #include <opaque_fragment>
      `);
    };
    material.customProgramCacheKey = () => nail ? "acu-nail-v1" : "acu-pulp-v1";
    material.needsUpdate = true;
  }
}

export const MICRO_RELIEF = `float skinHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float skinNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(skinHash(i), skinHash(i + vec3(1,0,0)), f.x), mix(skinHash(i + vec3(0,1,0)), skinHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(skinHash(i + vec3(0,0,1)), skinHash(i + vec3(1,0,1)), f.x), mix(skinHash(i + vec3(0,1,1)), skinHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
vec3 skinBump(vec3 surfPos, vec3 n, float h, float faceDirection) {
  vec3 dx = dFdx(surfPos), dy = dFdy(surfPos);
  vec3 r1 = cross(dy, n), r2 = cross(n, dx);
  float det = dot(dx, r1) * faceDirection;
  vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  vec3 perturbed = abs(det) * n - grad;
  return dot(perturbed, perturbed) > 1e-30 ? normalize(perturbed) : n;
}`;
