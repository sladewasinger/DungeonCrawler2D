/** WebGL2 GLSL vertex and fragment shaders for 32x32 GPU tilemap atlas rendering. */

export const TILEMAP_VERTEX_GLSL = /* glsl */ `#version 300 es
in vec2 aPosition;
in vec2 aUV;

out vec2 vUV;

uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;

void main(void) {
  vUV = aUV;
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
}
`;

export const TILEMAP_FRAGMENT_GLSL = /* glsl */ `#version 300 es
in vec2 vUV;
out vec4 finalColor;

uniform sampler2D uAtlas;
uniform sampler2D uChunkMap;
uniform float uChunkSize;
uniform float uTileInner;
uniform float uTileStride;
uniform float uLayerMode;

vec4 fringeColor(int code) {
  if (code == 1) return vec4(227.0, 201.0, 146.0, 148.0) / 255.0;
  if (code == 2) return vec4(176.0, 134.0, 92.0, 142.0) / 255.0;
  if (code == 3) return vec4(109.0, 170.0, 75.0, 148.0) / 255.0;
  if (code == 4) return vec4(92.0, 153.0, 72.0, 148.0) / 255.0;
  if (code == 5) return vec4(140.0, 148.0, 62.0, 140.0) / 255.0;
  if (code == 6) return vec4(55.0, 104.0, 80.0, 140.0) / 255.0;
  if (code == 7) return vec4(58.0, 46.0, 84.0, 140.0) / 255.0;
  if (code == 8) return vec4(106.0, 74.0, 50.0, 152.0) / 255.0;
  if (code == 9) return vec4(207.0, 198.0, 166.0, 146.0) / 255.0;
  if (code == 10) return vec4(143.0, 110.0, 77.0, 142.0) / 255.0;
  if (code == 11) return vec4(166.0, 164.0, 155.0, 140.0) / 255.0;
  if (code == 12) return vec4(122.0, 128.0, 138.0, 128.0) / 255.0;
  if (code == 13) return vec4(104.0, 110.0, 120.0, 128.0) / 255.0;
  if (code == 14) return vec4(194.0, 184.0, 162.0, 136.0) / 255.0;
  if (code == 15) return vec4(156.0, 88.0, 68.0, 128.0) / 255.0;
  return vec4(0.0);
}

int fringeReach(int coord) {
  int wave = ((coord / 3) + (coord / 5)) & 1;
  int broad = (coord / 7) & 1;
  return 3 + wave + broad;
}

int cornerBandWidth(int row) {
  if (row == 0) return 8;
  if (row == 1) return 6;
  if (row == 2) return 4;
  if (row == 3) return 3;
  if (row == 4) return 2;
  return 1;
}

bool inCutCorner(ivec2 px, int mask, int inner) {
  int rx = inner - 1 - px.x;
  int by = inner - 1 - px.y;
  if ((mask & 1) != 0 && px.y < 6 && px.x < cornerBandWidth(px.y)) return true;
  if ((mask & 2) != 0 && px.y < 6 && rx < cornerBandWidth(px.y)) return true;
  if ((mask & 4) != 0 && by < 6 && px.x < cornerBandWidth(by)) return true;
  if ((mask & 8) != 0 && by < 6 && rx < cornerBandWidth(by)) return true;
  return false;
}

vec3 applyGroundAo(vec3 rgb, ivec2 px, int aoMask, int inner) {
  vec3 aoColor = vec3(10.0, 14.0, 22.0) / 255.0;
  if ((aoMask & 1) != 0) {
    if (px.y < 6) rgb = mix(rgb, aoColor, 0.36);
    else if (px.y < 12) rgb = mix(rgb, aoColor, 0.16);
  }
  if ((aoMask & 2) != 0) {
    if (px.x < 4) rgb = mix(rgb, aoColor, 0.36);
    else if (px.x < 8) rgb = mix(rgb, aoColor, 0.16);
  }
  if ((aoMask & 4) != 0 && px.x >= inner - 6) rgb = mix(rgb, aoColor, 0.16);
  if ((aoMask & 8) != 0 && px.y >= inner - 6) rgb = mix(rgb, aoColor, 0.16);
  return rgb;
}

ivec2 tilePhaseOffset(ivec2 cell) {
  uint h = uint(cell.x) * 374761393u + uint(cell.y) * 668265263u;
  h = (h ^ (h >> 13)) * 1274126177u;
  h = h ^ (h >> 16);
  return ivec2(int(h & 3u) * 8, int((h >> 2) & 3u) * 8);
}

vec3 sampleTile(int kind, int variant, ivec2 cell, ivec2 px, int inner, int stride) {
  ivec2 off = tilePhaseOffset(cell);
  ivec2 spx = ivec2((px.x + off.x) % inner, (px.y + off.y) % inner);
  ivec2 atlasPx = ivec2(variant * stride + 1 + spx.x, kind * stride + 1 + spx.y);
  return texelFetch(uAtlas, atlasPx, 0).rgb;
}

void main(void) {
  int inner = int(uTileInner);
  int stride = int(uTileStride);
  vec2 clampedGrid = clamp(vUV * uChunkSize, vec2(0.0), vec2(uChunkSize - 0.0001));
  ivec2 cell = ivec2(floor(clampedGrid));
  ivec2 px = clamp(ivec2(floor((clampedGrid - vec2(cell)) * uTileInner)), ivec2(0), ivec2(inner - 1));
  ivec4 packed = ivec4(floor(texelFetch(uChunkMap, cell, 0) * 255.0 + 0.5));
  int variant = packed.g & 3;

  if (uLayerMode >= 0.5) {
    if (packed.r == 0) discard;
    int cornerMask = (packed.g >> 2) & 15;
    if (inCutCorner(px, cornerMask, inner)) discard;
    int wKind = packed.r == 1 ? 1 : 0;
    float alpha = packed.r == 1 ? 0.86 : 1.0;
    vec3 wRgb = sampleTile(wKind, variant, cell, px, inner, stride);
    int landMask = packed.b & 15;
    if ((landMask & 1) != 0 && px.y < 5) {
      vec3 quayCap = ((px.x + cell.x * 3) % 8 == 0) ? vec3(0.24, 0.25, 0.28) : vec3(0.46, 0.45, 0.41);
      if (px.y < 2) wRgb = quayCap;
      else if (px.y < 4) wRgb = mix(vec3(0.14, 0.24, 0.20), wRgb, 0.35);
      else wRgb = mix(wRgb, vec3(0.76, 0.92, 0.98), 0.48);
    }
    if ((landMask & 2) != 0 && px.x < 3) wRgb = mix(vec3(0.22, 0.25, 0.24), wRgb, px.x == 0 ? 0.20 : 0.62);
    if ((landMask & 8) != 0 && px.x >= inner - 3) wRgb = mix(vec3(0.22, 0.25, 0.24), wRgb, px.x == inner - 1 ? 0.20 : 0.62);
    if ((landMask & 4) != 0 && px.y >= inner - 3) wRgb = mix(vec3(0.32, 0.33, 0.31), wRgb, px.y == inner - 1 ? 0.22 : 0.68);
    finalColor = vec4(wRgb * alpha, alpha);
    return;
  }

  vec3 rgb = sampleTile(packed.r, variant, cell, px, inner, stride);
  int northFringe = packed.b & 15;
  int westFringe = (packed.b >> 4) & 15;
  int southFringe = packed.a & 15;
  int eastFringe = (packed.a >> 4) & 15;
  int nReach = fringeReach(px.x + (cell.x & 3));
  int wReach = fringeReach(px.y + (cell.y & 3));
  int sReach = fringeReach(px.x + ((cell.x + 2) & 3));
  int eReach = fringeReach(px.y + ((cell.y + 2) & 3));
  if (northFringe > 0 && px.y <= nReach) {
    vec4 fc = fringeColor(northFringe);
    float fade = px.y == nReach ? ((px.x & 1) == 0 ? 0.55 : 0.0) : 1.0;
    rgb = mix(rgb, fc.rgb, fc.a * fade);
  }
  if (westFringe > 0 && px.x <= wReach) {
    vec4 fc = fringeColor(westFringe);
    float fade = px.x == wReach ? ((px.y & 1) == 0 ? 0.55 : 0.0) : 1.0;
    rgb = mix(rgb, fc.rgb, fc.a * fade);
  }
  if (southFringe > 0 && (inner - 1 - px.y) <= sReach) {
    vec4 fc = fringeColor(southFringe);
    int d = inner - 1 - px.y;
    float fade = d == sReach ? ((px.x & 1) == 0 ? 0.55 : 0.0) : 1.0;
    rgb = mix(rgb, fc.rgb, fc.a * fade);
  }
  if (eastFringe > 0 && (inner - 1 - px.x) <= eReach) {
    vec4 fc = fringeColor(eastFringe);
    int d = inner - 1 - px.x;
    float fade = d == eReach ? ((px.y & 1) == 0 ? 0.55 : 0.0) : 1.0;
    rgb = mix(rgb, fc.rgb, fc.a * fade);
  }
  int aoMask = (packed.g >> 2) & 15;
  finalColor = vec4(applyGroundAo(rgb, px, aoMask, inner), 1.0);
}
`;
