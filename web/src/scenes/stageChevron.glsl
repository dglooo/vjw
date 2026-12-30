// Full-height stage mask. Top-left UV, positive pixels inside the picture.
// The centre fold is an upward chevron. The next fold, two bands away,
// points down. Keep the slope and pitch in screen heights for wide LED walls.
float stageChevron(vec2 uv, vec2 res, bool fine) {
  float pitch = fine ? .21 : .46;
  float x = (uv.x - .5) * res.x / res.y;
  float fold = abs(mod(x + 2. * pitch, 4. * pitch) - 2. * pitch);
  float gap = fine ? .042 : .18;
  float centre = .5 * (pitch - gap);
  float phase = (fold - .34 * uv.y - centre) / pitch;
  return (centre - abs(fract(phase + .5) - .5) * pitch) * res.y;
}

// Centre an aperture on the wall. Pitch in stage heights, gap as a share of pitch.
float stageVertical(vec2 uv, vec2 res, float pitch, float gap) {
  float period = res.y * pitch;
  float phase = (uv.x - .5) * res.x / period;
  return (.5 * (1. - gap) - abs(fract(phase + .5) - .5)) * period;
}
