// #include <tone> (VeeJay Wizard, 2026). Credit: Khronos PBR Neutral, Copyright 2024 The Khronos Group, Inc., Apache-2.0
// (https://github.com/KhronosGroup/ToneMapping, PBR_Neutral/pbrNeutral.glsl; the same text as gl/finish.ts, the post
// scenes' curve). PBRNeutralToneMapping(col): light above about 0.76 (a glow, a sum of trails, values above 1) rolls off
// toward 1 with its hue kept; darker colour passes nearly as it is (a 0.04 toe). Feed it non-negative colour:
// col = PBRNeutralToneMapping(max(col, 0.0)).
// Khronos PBR Neutral: PBR_Neutral/pbrNeutral.glsl of https://github.com/KhronosGroup/ToneMapping, Copyright 2024 The
// Khronos Group, Inc., SPDX-License-Identifier: Apache-2.0 (the repo's .reuse/dep5). Copied verbatim with its header:
// Input color is non-negative and resides in the Linear Rec. 709 color space.
// Output color is also Linear Rec. 709, but in the [0, 1] range.

vec3 PBRNeutralToneMapping( vec3 color ) {
  const float startCompression = 0.8 - 0.04;
  const float desaturation = 0.15;

  float x = min(color.r, min(color.g, color.b));
  float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  color -= offset;

  float peak = max(color.r, max(color.g, color.b));
  if (peak < startCompression) return color;

  const float d = 1. - startCompression;
  float newPeak = 1. - d * d / (peak + d - startCompression);
  color *= newPeak / peak;

  float g = 1. - 1. / (desaturation * (peak - newPeak) + 1.);
  return mix(color, newPeak * vec3(1, 1, 1), g);
}
// End of the Khronos text.
