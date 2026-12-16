'use strict';

// ============================================================================
// [신규] 행렬 보조 함수
// common/matrix.js(교수님 제공, 수정 없음)에 없는 함수만 같은 형식으로 추가한다.
//  - 모든 행렬은 matrix.js와 동일하게 column-major Float32Array(16)
//  - rotationX / rotationZ : matrix.js의 rotationY와 같은 방식
//  - scaling3              : 축별 크기가 다른 비균등 스케일 (HW1의 mat4.scale 역할)
//  - normalMatrix          : 비균등 스케일에서도 법선이 맞도록 (M^-1)^T 의 3x3
// ============================================================================

function rotationX(angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);

  return new Float32Array([
    1, 0, 0, 0,
    0, c, s, 0,
    0, -s, c, 0,
    0, 0, 0, 1,
  ]);
}

function rotationZ(angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);

  return new Float32Array([
    c, s, 0, 0,
    -s, c, 0, 0,
    0, 0, 1, 0,
    0, 0, 0, 1,
  ]);
}

function scaling3(sx, sy, sz) {
  return new Float32Array([
    sx, 0, 0, 0,
    0, sy, 0, 0,
    0, 0, sz, 0,
    0, 0, 0, 1,
  ]);
}

// 여러 행렬을 왼쪽부터 차례로 곱한다. mul(A, B, C) = A * B * C
function mul(...matrices) {
  return matrices.reduce((acc, m) => multiply(acc, m));
}

// 법선 변환 행렬: Model 행렬 왼쪽 위 3x3의 역행렬의 전치
// 교수님 HW2 셰이더는 mat3(uModelMatrix)를 그대로 썼는데,
// 캐릭터 부품은 (0.4, 0.35, 0.4)처럼 비균등 스케일을 쓰므로 법선이 틀어진다.
function normalMatrix(m) {
  const a00 = m[0], a01 = m[1], a02 = m[2];
  const a10 = m[4], a11 = m[5], a12 = m[6];
  const a20 = m[8], a21 = m[9], a22 = m[10];

  const b01 = a22 * a11 - a12 * a21;
  const b11 = -a22 * a10 + a12 * a20;
  const b21 = a21 * a10 - a11 * a20;

  let det = a00 * b01 + a01 * b11 + a02 * b21;
  if (Math.abs(det) < 1e-8) det = 1e-8;
  const inv = 1 / det;

  // 역행렬(column-major)을 구한 뒤 전치해서 저장
  const i00 = b01 * inv;
  const i01 = (-a22 * a01 + a02 * a21) * inv;
  const i02 = (a12 * a01 - a02 * a11) * inv;
  const i10 = b11 * inv;
  const i11 = (a22 * a00 - a02 * a20) * inv;
  const i12 = (-a12 * a00 + a02 * a10) * inv;
  const i20 = b21 * inv;
  const i21 = (-a21 * a00 + a01 * a20) * inv;
  const i22 = (a11 * a00 - a01 * a10) * inv;

  return new Float32Array([
    i00, i10, i20,
    i01, i11, i21,
    i02, i12, i22,
  ]);
}

window.rotationX = rotationX;
window.rotationZ = rotationZ;
window.scaling3 = scaling3;
window.mul = mul;
window.normalMatrix = normalMatrix;
