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

int tileTier(int k) {
  if (k <= 1) return 0;
  if (k == 2 || k == 5 || k == 6 || k == 7 || k == 10 || k == 11 || k == 13 || k == 14 || k == 26) return 1;
  if (k == 3 || k == 4 || k == 8 || k == 9 || k == 12 || k == 16 || k == 20 || k == 29) return 2;
  if (k == 25 || k == 30) return 3;
  return 4;
}

int fringeCodeToKind(int c, int fallback) {
  if (c == 1) return 2;
  if (c == 2) return 6;
  if (c == 3) return 4;
  if (c == 4) return 3;
  if (c == 5) return 9;
  if (c == 6) return 12;
  if (c == 7) return 16;
  if (c == 8) return 30;
  if (c == 9) return 25;
  if (c == 10) return 26;
  if (c == 11) return 32;
  if (c == 12) return 21;
  if (c == 13) return 22;
  if (c == 14) return 23;
  if (c == 15) return 24;
  return fallback;
}

vec3 borderDarkCol(int k) {
  if (k == 24) return vec3(44.0, 29.0, 31.0) / 255.0;
  if (k == 19 || k == 27) return vec3(38.0, 26.0, 17.0) / 255.0;
  int t = tileTier(k);
  if (t == 4) return vec3(39.0, 42.0, 51.0) / 255.0;
  if (t == 3) return vec3(62.0, 52.0, 38.0) / 255.0;
  if (t == 2) return vec3(34.0, 63.0, 28.0) / 255.0;
  return vec3(60.0, 40.0, 26.0) / 255.0;
}

vec3 borderRimCol(int k) {
  if (k == 24) return vec3(207.0, 142.0, 114.0) / 255.0;
  if (k == 19 || k == 27) return vec3(169.0, 129.0, 85.0) / 255.0;
  int t = tileTier(k);
  if (t == 4) return vec3(196.0, 191.0, 178.0) / 255.0;
  if (t == 3) return vec3(223.0, 213.0, 180.0) / 255.0;
  if (t == 2) return vec3(114.0, 179.0, 78.0) / 255.0;
  return vec3(157.0, 115.0, 75.0) / 255.0;
}

int fetchNeighborKind(ivec2 cell, ivec2 d, int cs, int selfKind, int edgeFringe) {
  ivec2 nb = cell + d;
  if (nb.x >= 0 && nb.x < cs && nb.y >= 0 && nb.y < cs) {
    return int(floor(texelFetch(uChunkMap, nb, 0).r * 255.0 + 0.5));
  }
  return edgeFringe > 0 ? fringeCodeToKind(edgeFringe, selfKind) : selfKind;
}

int fetchDiagKind(ivec2 cell, ivec2 d, int cs, int selfKind) {
  ivec2 nb = cell + d;
  if (nb.x >= 0 && nb.x < cs && nb.y >= 0 && nb.y < cs) {
    return int(floor(texelFetch(uChunkMap, nb, 0).r * 255.0 + 0.5));
  }
  return selfKind;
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

vec3 blendEdgeBand(vec3 rgb, float dist, vec3 dark, vec3 rim) {
  if (dist < 2.0) return dark;
  if (dist < 3.0) return mix(rgb, rim, 0.85);
  return rgb;
}

vec3 paintRoundedCornerAndEdge(
  vec3 rgb, int selfK, int nK, int sK, int wK, int eK,
  int nwK, int neK, int swK, int seK,
  int variant, ivec2 cell, ivec2 px, int inner, int stride
) {
  if (selfK <= 1) return rgb;
  int tSelf = tileTier(selfK);
  bool eN = nK > 1 && tSelf > tileTier(nK);
  bool eS = sK > 1 && tSelf > tileTier(sK);
  bool eW = wK > 1 && tSelf > tileTier(wK);
  bool eE = eK > 1 && tSelf > tileTier(eK);
  bool dNW = tileTier(nwK) == tSelf;
  bool dNE = tileTier(neK) == tSelf;
  bool dSW = tileTier(swK) == tSelf;
  bool dSE = tileTier(seK) == tSelf;
  float R = 9.0;
  float sz = float(inner);
  vec2 p = vec2(px) + 0.5;
  vec3 dark = borderDarkCol(selfK);
  vec3 rim = borderRimCol(selfK);

  bool oNW = eN && eW; bool oNE = eN && eE; bool oSW = eS && eW; bool oSE = eS && eE;
  if (eN) {
    if ((!oNW && !dNW || p.x >= R) && (!oNE && !dNE || p.x <= sz - R)) rgb = blendEdgeBand(rgb, p.y, dark, rim);
    if (!oNW && dNW && p.x < R && p.y < 4.0) rgb = blendEdgeBand(rgb, length(p - vec2(R, -R)) - R, dark, rim);
    if (!oNE && dNE && p.x > sz - R && p.y < 4.0) rgb = blendEdgeBand(rgb, length(p - vec2(sz - R, -R)) - R, dark, rim);
  }
  if (eS) {
    if ((!oSW && !dSW || p.x >= R) && (!oSE && !dSE || p.x <= sz - R)) rgb = blendEdgeBand(rgb, sz - p.y, dark, rim);
    if (!oSW && dSW && p.x < R && p.y > sz - 4.0) rgb = blendEdgeBand(rgb, length(p - vec2(R, sz + R)) - R, dark, rim);
    if (!oSE && dSE && p.x > sz - R && p.y > sz - 4.0) rgb = blendEdgeBand(rgb, length(p - vec2(sz - R, sz + R)) - R, dark, rim);
  }
  if (eW) {
    if ((!oNW && !dNW || p.y >= R) && (!oSW && !dSW || p.y <= sz - R)) rgb = blendEdgeBand(rgb, p.x, dark, rim);
    if (!oNW && dNW && p.y < R && p.x < 4.0) rgb = blendEdgeBand(rgb, length(p - vec2(-R, R)) - R, dark, rim);
    if (!oSW && dSW && p.y > sz - R && p.x < 4.0) rgb = blendEdgeBand(rgb, length(p - vec2(-R, sz - R)) - R, dark, rim);
  }
  if (eE) {
    if ((!oNE && !dNE || p.y >= R) && (!oSE && !dSE || p.y <= sz - R)) rgb = blendEdgeBand(rgb, sz - p.x, dark, rim);
    if (!oNE && dNE && p.y < R && p.x > sz - 4.0) rgb = blendEdgeBand(rgb, length(p - vec2(sz + R, R)) - R, dark, rim);
    if (!oSE && dSE && p.y > sz - R && p.x > sz - 4.0) rgb = blendEdgeBand(rgb, length(p - vec2(sz + R, sz - R)) - R, dark, rim);
  }

  vec2 cPts[4] = vec2[4](vec2(R, R), vec2(sz - R, R), vec2(R, sz - R), vec2(sz - R, sz - R));
  bool oMask[4] = bool[4](oNW, oNE, oSW, oSE);
  int uKinds[4] = int[4](nK, nK, sK, sK);
  bool qCond[4] = bool[4](p.x < R && p.y < R, p.x > sz - R && p.y < R, p.x < R && p.y > sz - R, p.x > sz - R && p.y > sz - R);
  for (int i = 0; i < 4; i++) {
    if (!oMask[i] || !qCond[i]) continue;
    float d = length(p - cPts[i]);
    if (d > R) rgb = sampleTile(uKinds[i], variant, cell, px, inner, stride);
    else if (d > R - 2.0) rgb = dark;
    else if (d > R - 3.0) rgb = mix(rgb, rim, 0.85);
  }

  bool iNW = tileTier(nK) > tSelf && tileTier(wK) > tSelf && tileTier(nK) == tileTier(wK);
  bool iNE = tileTier(nK) > tSelf && tileTier(eK) > tSelf && tileTier(nK) == tileTier(eK);
  bool iSW = tileTier(sK) > tSelf && tileTier(wK) > tSelf && tileTier(sK) == tileTier(wK);
  bool iSE = tileTier(sK) > tSelf && tileTier(eK) > tSelf && tileTier(sK) == tileTier(eK);
  bool iMask[4] = bool[4](iNW, iNE, iSW, iSE);
  int oKinds[4] = int[4](nK, nK, sK, sK);
  for (int i = 0; i < 4; i++) {
    if (!iMask[i] || !qCond[i]) continue;
    float d = length(p - cPts[i]);
    int ok = oKinds[i];
    if (d > R) {
      rgb = sampleTile(ok, variant, cell, px, inner, stride);
      rgb = blendEdgeBand(rgb, d - R, borderDarkCol(ok), borderRimCol(ok));
    }
  }
  return rgb;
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
  int cs = int(uChunkSize);
  int nK = fetchNeighborKind(cell, ivec2(0, -1), cs, packed.r, packed.b & 15);
  int wK = fetchNeighborKind(cell, ivec2(-1, 0), cs, packed.r, (packed.b >> 4) & 15);
  int sK = fetchNeighborKind(cell, ivec2(0, 1), cs, packed.r, packed.a & 15);
  int eK = fetchNeighborKind(cell, ivec2(1, 0), cs, packed.r, (packed.a >> 4) & 15);
  int nwK = fetchDiagKind(cell, ivec2(-1, -1), cs, packed.r);
  int neK = fetchDiagKind(cell, ivec2(1, -1), cs, packed.r);
  int swK = fetchDiagKind(cell, ivec2(-1, 1), cs, packed.r);
  int seK = fetchDiagKind(cell, ivec2(1, 1), cs, packed.r);
  rgb = paintRoundedCornerAndEdge(rgb, packed.r, nK, sK, wK, eK, nwK, neK, swK, seK, variant, cell, px, inner, stride);
  int aoMask = (packed.g >> 2) & 15;
  finalColor = vec4(applyGroundAo(rgb, px, aoMask, inner), 1.0);
}
`;
