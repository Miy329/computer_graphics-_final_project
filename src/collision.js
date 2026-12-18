'use strict';

// 객체 모양별 Bounding Volume(BV) 충돌 검사
// 캐릭터 = 구, 바위 = 반구, 야자수 줄기 마디 = OBB, 파라솔 기둥,모닥불 = 캡슐, 아이스박스,통나무 집 = AABB
// 판단은 두 구의 공식 l ≤ r1 + r2 하나로 한다 (l = 캐릭터 중심과 상대 BV 위 가장 가까운 점 사이 거리)
// 감싸는 구로 먼저 걸러낸 뒤(1차) 모양별 BV로 검사(2차)하고, 충돌하면 직전 위치로 되돌린다

const COLLISION = {
  CHARACTER_RADIUS: 0.5,      // 몸통(y 0.05)~머리 꼭대기(y 1.04), 머리 반폭 0.4를 감싸는 구
  CHARACTER_CENTER_Y: 0.55,
};

// 벡터 계산
function sub3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function length3(a) { return Math.sqrt(dot3(a, a)); }

// 4x4(column-major) 행렬 * 점(w = 1)
function transformPoint(m, p) {
  return [
    m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
    m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
    m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
  ];
}

// BV 만들기
function makeSphere(name, center, radius) {
  return { type: 'sphere', name, center, radius };
}

// 반구: 중심(바닥 원의 중심)과 반지름, 위쪽(+y) 절반만
function makeHemisphere(name, center, radius) {
  return { type: 'hemisphere', name, center, radius };
}

// 캡슐: 선분 a-b 와 반지름. 1차 검사용 구는 선분 중점 + (반길이 + 반지름)
function makeCapsule(name, a, b, radius) {
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  return {
    type: 'capsule', name, a, b, radius,
    bound: { center: mid, radius: length3(sub3(b, a)) / 2 + radius },
  };
}

// AABB: x_min~x_max, y_min~y_max, z_min~z_max 범위
function makeAABB(name, center, half) {
  return {
    type: 'aabb', name, center, half,
    min: [center[0] - half[0], center[1] - half[1], center[2] - half[2]],
    max: [center[0] + half[0], center[1] + half[1], center[2] + half[2]],
    bound: { center, radius: length3(half) },
  };
}

// 강체 변환(회전 R + 이동 t)의 역행렬 = [R^T | -R^T t]
function rigidInverse(m) {
  const t = [m[12], m[13], m[14]];
  const inv = new Float32Array([
    m[0], m[4], m[8], 0,
    m[1], m[5], m[9], 0,
    m[2], m[6], m[10], 0,
    0, 0, 0, 1,
  ]);
  inv[12] = -(inv[0] * t[0] + inv[4] * t[1] + inv[8] * t[2]);
  inv[13] = -(inv[1] * t[0] + inv[5] * t[1] + inv[9] * t[2]);
  inv[14] = -(inv[2] * t[0] + inv[6] * t[1] + inv[10] * t[2]);
  return inv;
}

// OBB: 역행렬로 점을 상자 좌표계로 옮기면 AABB(-half ~ +half)와 같은 검사가 된다
function makeOBB(name, world, half) {
  const center = transformPoint(world, [0, 0, 0]);
  return {
    type: 'obb', name, center, half, world, inverse: rigidInverse(world),
    bound: { center, radius: length3(half) },
  };
}

// 가장 가까운 점
// 선분 a-b 위에서 점 p와 가장 가까운 점
function closestOnSegment(p, a, b) {
  const ab = sub3(b, a);
  const t = Math.max(0, Math.min(1, dot3(sub3(p, a), ab) / dot3(ab, ab)));
  return [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t];
}

// 상자 [min, max] 안에서 점 p와 가장 가까운 점 = 축마다 clamp
function closestInBox(p, min, max) {
  return [0, 1, 2].map((i) => Math.max(min[i], Math.min(max[i], p[i])));
}

// 1차 검사: 구 vs 구
// l > r1 + r2 이면 충돌하지 않음 -> 2차 검사 생략
function sphereSphere(c1, r1, c2, r2) {
  const l = length3(sub3(c1, c2));
  return l <= r1 + r2;
}

// 2차 검사: 캐릭터 구(c, r)와 각 bv를 갖고 잇는 객체와 비교
// 충돌하면 { point: BV 위에서 가장 가까운 점, radius: 그 BV 쪽 반지름 } 을 돌려준다.
function sphereVsBV(c, r, bv) {
  let point;
  let radius = 0;
  if (bv.type === 'sphere') {
    point = bv.center;
    radius = bv.radius;
  } else if (bv.type === 'hemisphere') {
    if (c[1] >= bv.center[1]) {      // 땅 위: 구와 같은 검사
      point = bv.center;
      radius = bv.radius;
    } else {         // 땅 아래: 바닥 원판(반지름은  r)에서 가장 가까운 점
      const dx = c[0] - bv.center[0];
      const dz = c[2] - bv.center[2];
      const d = Math.hypot(dx, dz);
      const k = d > bv.radius ? bv.radius / d : 1;
      point = [bv.center[0] + dx * k, bv.center[1], bv.center[2] + dz * k];
    }
  } else if (bv.type === 'capsule') {
    point = closestOnSegment(c, bv.a, bv.b);
    radius = bv.radius;
  } else if (bv.type === 'aabb') {
    point = closestInBox(c, bv.min, bv.max);
  } else if (bv.type === 'obb') {
    // 역행렬로 캐릭터 중심을 상자 좌표계로 옮겨서 AABB처럼 검사
    const local = transformPoint(bv.inverse, c);
    const negHalf = bv.half.map((h) => -h);
    point = transformPoint(bv.world, closestInBox(local, negHalf, bv.half));
  }
  // l ≤ r1 + r2 이면 충돌 (1e-4는 딱 맞닿은 상태도 충돌로 보기 위한 오차인)
  const l = length3(sub3(c, point));
  return l <= r + radius + 1e-4 ? { point, radius } : null;
}

// 예외용: 겹친 만큼 수평(xz)으로 밀어내기
// 캐릭터는 땅 위를 걷기 때문에 높이(y)는 바꾸지 않는다.
// 3D 거리 l = r1 + r2 가 되도록 필요한 수평 거리 = sqrt((r1+r2)^2 - dy^2)
function pushOut(position, center, hit, r, previous) {
  const R = r + hit.radius;
  const dy = center[1] - hit.point[1];
  if (Math.abs(dy) >= R) return;
  const need = Math.sqrt(R * R - dy * dy);
  let hx = center[0] - hit.point[0];
  let hz = center[2] - hit.point[2];
  let hd = Math.hypot(hx, hz);
  if (hd < 1e-5) {          // 정확히 겹치면 직전 위치 쪽으로
    hx = previous[0] - hit.point[0];
    hz = previous[2] - hit.point[2];
    hd = Math.hypot(hx, hz) || 1;
  }
  if (hd < need) {
    position[0] += hx / hd * (need - hd);
    position[2] += hz / hd * (need - hd);
  }
}

// 맵 장애물 BV 목록 (ocean.js의 배치 값으로 한 번 만든다)
function buildObstacleBVs() {
  const list = [];

  // 바위: 타원체 반지름 (s, 0.6s, 0.8s)이고 중심이 땅 높이라 위쪽 절반만 보임
  //       -> 가장 긴 s 를 반지름으로 하는 반구
  for (const [x, z, s] of OCEAN.rocks) {
    list.push(makeHemisphere('바위', [x, islandHeight(x, z), z], s));
  }

  // 야자수 줄기: drawOcean과 같은 계층 변환(마디마다 Rz(lean) 후 위로 0.44)을 따라가며
  // 마디 하나당 OBB 하나. 그리는 상자와 같은 frame * T(0, 0.22, 0), 같은 반크기 (w, 0.23, w)
  // (바람에 흔들리는 각도 ±0.025는 아주 작아서 BV는 고정)
  for (const palm of OCEAN.palms) {
    let frame = translation(palm.x, islandHeight(palm.x, palm.z), palm.z);
    for (let i = 0; i < 5; i++) {
      frame = mul(frame, rotationZ(palm.lean));
      const w = 0.13 - i * 0.012;
      list.push(makeOBB('야자수 줄기', mul(frame, translation(0, 0.22, 0)), [w, 0.23, w]));
      frame = mul(frame, translation(0, 0.44, 0));
    }
  }

  // 파라솔 기둥: 기울어진 막대(Rz 0.12) -> 캡슐
  const u = OCEAN.umbrella;
  const pole = mul(translation(u.x, islandHeight(u.x, u.z), u.z), rotationZ(0.12));
  list.push(makeCapsule('파라솔 기둥', transformPoint(pole, [0, 0, 0]), transformPoint(pole, [0, 1.6, 0]), 0.05));

  // 모닥불: 통나무가 반지름 약 0.4로 둥글게 깔리고 불꽃이 높이 약 0.7까지 솟음
  //         -> 세로 선분 y 0~0.3, 반지름 0.45 캡슐 (위쪽 끝 0.75까지 감쌈)
  const cf = OCEAN.campfire;
  const fy = islandHeight(cf.x, cf.z);
  list.push(makeCapsule('모닥불', [cf.x, fy, cf.z], [cf.x, fy + 0.3, cf.z], 0.45));

  // 아이스박스: 축에 나란한 상자 -> AABB
  const cb = OCEAN.cooler;
  list.push(makeAABB('아이스박스', [cb.x, cb.half[1], cb.z], cb.half));

  // 통나무 집: 축에 나란한 상자 -> AABB
  const hs = OCEAN.house;
  list.push(makeAABB('통나무 집', [hs.x, hs.half[1], hs.z], hs.half));

  return list;
}

let obstacleBVs = null;
const collisionStats = { broadTests: 0, narrowTests: 0 };

// 위치 position의 캐릭터 구가 장애물,다른 캐릭터 BV와 충돌하는지 검사하는 함수
// 충돌한 것들의 목록 [{ name, bv, hit }] 을 돌려줌
function detectCollisions(position, others) {
  if (!obstacleBVs) obstacleBVs = buildObstacleBVs();
  const r = COLLISION.CHARACTER_RADIUS;
  const c = [position[0], position[1] + COLLISION.CHARACTER_CENTER_Y, position[2]];
  const found = [];

  // 캐릭터끼리: 구 랑 구끼리 비교
  for (const other of others) {
    const oc = [other[0], other[1] + COLLISION.CHARACTER_CENTER_Y, other[2]];
    collisionStats.narrowTests++;
    const hit = sphereVsBV(c, r, makeSphere('캐릭터', oc, r));
    if (hit) found.push({ name: '캐릭터(구)', bv: null, hit });
  }

  for (const bv of obstacleBVs) {
    // 1차: 감싸는 구끼리 먼저 (구,반구 BV는 그 자체가 1차 검사)
    if (bv.bound) {
      collisionStats.broadTests++;
      if (!sphereSphere(c, r, bv.bound.center, bv.bound.radius)) continue;   // 1차에서 걸러짐
    }
    // 2차: 모양에 맞는 BV
    collisionStats.narrowTests++;
    const hit = sphereVsBV(c, r, bv);
    if (hit) {
      const kind = { sphere: '구', hemisphere: '반구', capsule: '캡슐', aabb: 'AABB', obb: 'OBB' }[bv.type];
      found.push({ name: `${bv.name}(${kind})`, bv, hit });
    }
  }
  return found;
}

// 움직인 캐릭터의 충돌을 검사하고 처리한다. 충돌한 BV 이름 목록을 돌려주는 함수/.
// others: 다른 캐릭터들의 위치 (그쪽은 움직이지 않는 것으로 생각)
function resolveCollisions(position, previous, others) {
  if (!obstacleBVs) obstacleBVs = buildObstacleBVs();
  obstacleBVs.forEach((bv) => { bv.hit = false; });

  const found = detectCollisions(position, others);
  found.forEach((f) => { if (f.bv) f.bv.hit = true; });   // B 키 보기에서 빨강
  if (found.length === 0) return [];

  const moved = position[0] !== previous[0] || position[2] !== previous[2];
  const counted = { ...collisionStats };   // 상태줄에는 첫 검사 횟수만 표시
  const previousFree = moved && detectCollisions(previous, others).length === 0;
  Object.assign(collisionStats, counted);
  if (previousFree) {
    // 직전 위치로 되돌림 -> 그 방향으로는 더 못 들어감
    position[0] = previous[0];
    position[2] = previous[2];
  } else {
        // 예외: 직전 위치도 겹쳐 있으면 겹친 만큼 밀어낸다
    const r = COLLISION.CHARACTER_RADIUS;
    const c = [position[0], position[1] + COLLISION.CHARACTER_CENTER_Y, position[2]];
    found.forEach((f) => pushOut(position, c, f.hit, r, previous));
  }
  return found.map((f) => f.name);
}

window.COLLISION = COLLISION;
window.buildObstacleBVs = buildObstacleBVs;
window.resolveCollisions = resolveCollisions;
window.collisionStats = collisionStats;
window.getObstacleBVs = () => obstacleBVs || (obstacleBVs = buildObstacleBVs());

// B 키: BV를 선으로 그려서 확인
// 평소엔 초록, 지금 캐릭터와 충돌한 BV는 빨강
function drawBVs(drawPart, characterPositions, controlled) {
  const green = { wire: true, unlit: true, color: [0.1, 0.9, 0.3] };
  const red = { wire: true, unlit: true, color: [1.0, 0.15, 0.15] };

  characterPositions.forEach((p, i) => {
    const r = COLLISION.CHARACTER_RADIUS;
    drawPart('bvSphere', translation(p[0], p[1] + COLLISION.CHARACTER_CENTER_Y, p[2]), [0, 0, 0], [r, r, r],
      i === controlled ? { ...green, color: [1.0, 0.9, 0.2] } : green);
  });

  for (const bv of getObstacleBVs()) {
    const style = bv.hit ? red : green;
    if (bv.type === 'sphere' || bv.type === 'hemisphere') {   // 반구의 아래 절반은 땅속이라 안 보임
      drawPart('bvSphere', translation(...bv.center), [0, 0, 0], [bv.radius, bv.radius, bv.radius], style);
    } else if (bv.type === 'capsule') {
      // 캡슐 = 양 끝 반구(구로 표시) + 원기둥. 원기둥의 y축을 선분 a->b 방향에 맞춘 frame
      const d = sub3(bv.b, bv.a);
      const len = length3(d);
      const y = d.map((v) => v / len);
      let x = [y[1], -y[0], 0];                       // y와 수직인 아무 축
      const xl = length3(x) || 1;
      x = x.map((v) => v / xl);
      const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
      const mid = bv.bound.center;
      const frame = new Float32Array([...x, 0, ...y, 0, ...z, 0, ...mid, 1]);
      drawPart('cylinder', frame, [0, 0, 0], [bv.radius, len / 2, bv.radius], style);
      for (const end of [bv.a, bv.b]) {
        drawPart('bvSphere', translation(...end), [0, 0, 0], [bv.radius, bv.radius, bv.radius], style);
      }
    } else if (bv.type === 'aabb') {
      drawPart('cube', translation(...bv.center), [0, 0, 0], bv.half, style);
    } else if (bv.type === 'obb') {
      drawPart('cube', bv.world, [0, 0, 0], bv.half, style);
    }
  }
}

window.drawBVs = drawBVs;
