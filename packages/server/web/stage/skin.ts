import { ContactFinish, MICRO_RELIEF } from "./contact-finish.js";
import type { MeshStandardMaterial, Scene } from "three";
import { figureMaterial } from "@clinicalcraft/web/world/figure/material.js";

/**
 * Skin seen close, for the 3D view: the figure kit's one material (`figure/material.ts`: vertex colour, and a
 * per-vertex finish whose glow marks skin) given, on skin only, a fine grain — pores and the faint unevenness of
 * living skin, as a bump from noise in the body's own space (the figures have no texture coordinates) — and the
 * soft warm edge light that comes back out of skin where it turns away from the eye. Cloth, hair and shoes are as
 * the kit draws them. This is the stage's own copy of the kit: the 3D world is not changed.
 */
const stages = new WeakMap<Scene, ContactFinish>();
const inactive = new ContactFinish();
const entry = { value: inactive.entry }, pads = { value: inactive.pads }, radii = { value: inactive.radii };
let done = false;

export function refineSkin(scene: Scene, contacts: ContactFinish): void {
  stages.set(scene, contacts);
  if (done) return;
  done = true;
  const m: MeshStandardMaterial = figureMaterial();
  // ClinicalCraft shares the figure material across stages. Select uniforms at draw time
  // so opening a second encounter never paints its contacts on the first one.
  m.onBeforeRender = (_renderer, scene) => {
    const field = stages.get(scene) ?? inactive;
    entry.value = field.entry;
    pads.value = field.pads;
    radii.value = field.radii;
  };
  const before = m.onBeforeCompile.bind(m);
  m.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    Object.assign(shader.uniforms, { acuEntry: entry, acuPads: pads, acuRadius: radii });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSkinPos; varying vec3 acuSurface;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSkinPos = position; acuSurface = (modelMatrix * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vSkinPos;
varying vec3 acuSurface;
uniform vec4 acuEntry;
uniform vec4 acuPads[3];
uniform float acuRadius[3];
${MICRO_RELIEF}
// Smooth compact support with zero slope at centre and edge. The rim reverses on withdrawal.
float patchWeight(vec4 contact, float radius) {
  vec3 d = (acuSurface - contact.xyz) / radius;
  float k = max(0.0, 1.0 - dot(d, d));
  return contact.w * k * k * k;
}`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
// (no branch: derivatives are only defined outside per-pixel control flow)
float skinMask = smoothstep(0.02, 0.12, vFinish.y);
// pores (a millimetre or two) over a gentle unevenness of a few centimetres — each only where a pixel is small
// enough to show it (far off it fades out instead of sparkling)
float skinPx = length(fwidth(vSkinPos));
float pores = 1.0 - smoothstep(0.25, 0.7, skinPx * 620.0);
float fine = 1.0 - smoothstep(0.25, 0.7, skinPx * 1500.0);
float broad = 1.0 - smoothstep(0.3, 0.9, skinPx * 42.0);
float skinH = skinNoise(vSkinPos * 620.0) * 0.5 * pores + skinNoise(vSkinPos * 1500.0) * 0.22 * fine + skinNoise(vSkinPos * 42.0) * 0.45 * broad;
float puncture = patchWeight(acuEntry, 0.0032);
float pad = patchWeight(acuPads[0], acuRadius[0])
  + patchWeight(acuPads[1], acuRadius[1]) + patchWeight(acuPads[2], acuRadius[2]);
float relief = -0.00040 * puncture - 0.00075 * pad;
float closeUp = 1.0 - smoothstep(0.00045, 0.002, skinPx);
vec3 skinBumped = skinBump(-vViewPosition, normal, skinH * 0.00032 + relief * closeUp, faceDirection);
normal = normalize(mix(normal, skinBumped, skinMask * max(closeUp, max(pores, broad))));
float pressure = skinMask * closeUp * clamp(0.58 * abs(puncture) + pad, 0.0, 1.0);
diffuseColor.rgb *= 1.0 + skinMask * closeUp * (skinNoise(vSkinPos * 290.0) - 0.5) * 0.065;
diffuseColor.rgb *= mix(vec3(1.0), vec3(0.76, 0.66, 0.61), pressure);`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
{
  float edge = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.55, 0.42) * edge * 0.16 * smoothstep(0.02, 0.12, vFinish.y);
}`,
      );
  };
  m.customProgramCacheKey = () => "cc-figure-contact-v1";
  m.needsUpdate = true;
}
