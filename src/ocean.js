'use strict';

// 바닷가 맵: 정사각형 판을 세로로 5등분해서  왼쪽 2/5 바다, 오른쪽 3/5 육지
//
//      x = -15        -3                       +15
//        +-----------+-------------------------+
//        |   바다    |          육지           |   -> 위에서 본 모습, 위쪽이 -z이 되도록)
//        |  (2/5)    |          (3/5)          |
//        +-----------+-------------------------+
//
//   - 판/육지/바다 모두 큐브를 비균등 스케일해서 만든다
//   - 바다 : 큐브 윗면이 수면. 물 재질은 specular를 강하게 -> 시점에 따라 햇빛 반사가 달라짐
//   - 육지 : 모래 텍스처 반복(REPEAT, mipmap)
//   - 야자수: 줄기 마디 5개가 부모->자식으로 이어진 계층 구조
//   - 배   : 바다 위를 앞뒤로 왕복 (배 -> 돛대 -> 돛 계층)
//   - 파라솔, 수건, 바위, 아이스박스, 통나무 집, 모닥불

const OCEAN = {
  HALF: 15,     // 판 반 크기 (-15 ~ 15, 한 변 30)
  SHORE_X: -3,       // 바다/육지 경계: -15 + 30 * 2/5
  LAND_Y: 0,       // 육지 윗면 높이
  WATER_LEVEL: -0.3,   // 수면 높이 (육지보다 살짝 낮게)
  BOTTOM_Y: -1.6,     // 판 바닥
  BOAT_X: -9,     // 배가 다니는 선 (바다 띠 가운데)
  BOAT_SPEED: 0.15,
  palms: [
    { x: 1.0, z: -6.0, lean: 0.10 },
    { x: 6.0, z: 4.0, lean: -0.12 },
    { x: 9.0, z: -9.0, lean: 0.14 },
    { x: 2.0, z: 10.0, lean: -0.08 },
  ],
  umbrella: { x: 3.0, z: 3.0 },
  cooler: { x: 4.4, z: 1.6, half: [0.3, 0.22, 0.22] },       // 아이스박스 (축에 나란한 상자 -> AABB)
  rocks: [[-2.6, -3.0, 0.5], [-2.7, 6.5, 0.6], [-2.5, -11.0, 0.45]],
  // 통나무 집: 높이 = 캐릭터 키(귀 제외, 약 1.04)의 2.5배 = 2.6 -> 반높이 1.3 (축에 나란한 상자 -> AABB)
  house: { x: 12.6, z: 11.4, half: [1.2, 1.3, 1.2] },
  campfire: { x: 3.1, z: -9.4 },  // 모닥불 (통나무 4개 + 불꽃 원뿔 3개 -> 세로로 선 캡슐 BV)
};

// 육지는 평평하므로 높이는 항상 LAND_Y
function islandHeight(x, z) {
  return OCEAN.LAND_Y;
}

// 큐브(-1~1)를 [x0,x1] x [y0,y1] x [z0,z1] 상자로 그리기 위한 중심과 반크기
function boxPart(x0, x1, y0, y1, z0, z1) {
  return {
    center: translation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2),
    half: [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2],
  };
}

function drawOcean(drawPart, textures, time) {
  const H = OCEAN.HALF;

  // 판 바닥 =흙
  const board = boxPart(-H, H, OCEAN.BOTTOM_Y, OCEAN.BOTTOM_Y + 0.3, -H, H);
  drawPart('cube', board.center, [0, 0, 0], board.half, { color: [0.55, 0.42, 0.32], material: 'wood' });

  // 육지 (3/5)
  const land = boxPart(OCEAN.SHORE_X, H, OCEAN.BOTTOM_Y + 0.3, OCEAN.LAND_Y, -H, H);
  drawPart('cube', land.center, [0, 0, 0], land.half, {
    color: [1, 1, 1],
    texture: textures.sand,
    uvScale: [6, 6],
    material: 'sand',
  });

  // 바다인 부분 (2/5): 큐브 윗면이 수면
  const sea = boxPart(-H, OCEAN.SHORE_X, OCEAN.BOTTOM_Y + 0.3, OCEAN.WATER_LEVEL, -H, H);
  drawPart('cube', sea.center, [0, 0, 0], sea.half, {
    color: [0.75, 0.92, 1.0],
    texture: textures.water,
    uvScale: [8, 16],
    material: 'water',
    water: true,
  });

  // 바위
  for (const [x, z, s] of OCEAN.rocks) {
    drawPart('sphere', translation(x, islandHeight(x, z), z), [0, 0, 0], [s, s * 0.6, s * 0.8],
      { color: [0.62, 0.60, 0.58], material: 'rock' });
  }

  // 야자수 계층 구조 사용
  for (const palm of OCEAN.palms) {
    const sway = Math.sin(time * 1.1 + palm.x) * 0.025;
    // 마디 하나를 그리고, 그 끝을 다음 마디의 기준점(frame)으로 넘긴다
    let frame = translation(palm.x, islandHeight(palm.x, palm.z), palm.z);
    for (let i = 0; i < 5; i++) {
      frame = mul(frame, rotationZ(palm.lean + sway));    // 마디마다 조금씩 휘어지도록
      drawPart('cube', frame, [0, 0.22, 0], [0.13 - i * 0.012, 0.23, 0.13 - i * 0.012],
        { color: i % 2 ? [0.62, 0.45, 0.28] : [0.55, 0.39, 0.24], material: 'wood' });
      frame = mul(frame, translation(0, 0.44, 0));    // 자식 마디는 끝에서 시작
    }
    // 잎 6장은으로 꼭대기 frame의 자식, Y축으로 60도씩 돌리고 아래로 처지게-> 더 자연스럽게 
    for (let k = 0; k < 6; k++) {
      const leaf = mul(frame, rotationY(k * Math.PI / 3), rotationZ(-0.45 + sway * 3));
      drawPart('sphere', leaf, [0.75, 0, 0], [0.8, 0.05, 0.22], { color: [0.35, 0.72, 0.35], material: 'leaf' });
    }
    // 코코넛
    for (let k = 0; k < 3; k++) {
      const coco = mul(frame, rotationY(k * 2.1));
      drawPart('sphere', coco, [0.14, -0.1, 0], [0.1, 0.1, 0.1], { color: [0.45, 0.32, 0.2], material: 'wood' });
    }
  }

  // 파라솔 + 수건
  const u = OCEAN.umbrella;
  const base = mul(translation(u.x, islandHeight(u.x, u.z), u.z), rotationZ(0.12));
  drawPart('cube', base, [0, 0.8, 0], [0.035, 0.8, 0.035], { color: [0.95, 0.95, 0.95], material: 'wall' });
  const canopy = mul(base, translation(0, 1.45, 0));
  drawPart('cone', canopy, [0, 0, 0], [1.1, 0.35, 1.1], { color: [1.0, 0.45, 0.45], material: 'cloth' });
  drawPart('cube', translation(u.x + 0.2, islandHeight(u.x + 0.2, u.z + 1.2) + 0.01, u.z + 1.2), [0, 0, 0],
    [0.45, 0.01, 0.8], { color: [0.45, 0.7, 1.0], material: 'cloth' });

  // 통나무 집: 큐브에 통나무 벽 텍스처 반복
  const hs = OCEAN.house;
  drawPart('cube', translation(hs.x, islandHeight(hs.x, hs.z) + hs.half[1], hs.z), [0, 0, 0], hs.half, {
    color: [1, 1, 1],
    texture: textures.logwall,
    uvScale: [2, 2],          // 한 장에 통나무 4줄 -> 벽 높이 2.6에 8줄
    material: 'wood',
  });

  // 모닥불 (계층 구조): 모닥불 -> 통나무 4개 / 큰 불꽃 -> 작은 불꽃 2개
  const cf = OCEAN.campfire;
  const fire = translation(cf.x, islandHeight(cf.x, cf.z), cf.z);
  for (let k = 0; k < 4; k++) {
    // 통나무: 큐브를 길쭉하게, Y축으로 45도씩 돌려 별 모양으로 겹쳐 놓기
    const log = mul(fire, rotationY(k * Math.PI / 4), translation(0, 0.06 + (k % 2) * 0.05, 0));
    drawPart('cube', log, [0, 0, 0], [0.4, 0.06, 0.06], { color: k % 2 ? [0.5, 0.33, 0.2] : [0.42, 0.27, 0.16], material: 'wood' });
  }
  // 불꽃: 원뿔. 스스로 빛나므로 조명 계산 없이 단색, 높이만 sin으로 살짝 일렁임
  const flicker = 1 + 0.08 * Math.sin(time * 9);
  const flame = mul(fire, translation(0, 0.12, 0));
  drawPart('cone', flame, [0, 0, 0], [0.22, 0.55 * flicker, 0.22], { color: [1.0, 0.5, 0.1], unlit: true });
  for (const side of [-1, 1]) {
    const small = mul(flame, rotationY(side * 1.2), translation(0.12, 0, 0));   // 큰 불꽃 frame의 자식
    drawPart('cone', small, [0, 0, 0], [0.12, 0.35 * (2 - flicker), 0.12], { color: [1.0, 0.82, 0.2], unlit: true });
  }

  // 아이스박스 (몸통 + 뚜껑)
  const cb = OCEAN.cooler;
  const cooler = translation(cb.x, islandHeight(cb.x, cb.z), cb.z);
  drawPart('cube', cooler, [0, 0.17, 0], [cb.half[0], 0.17, cb.half[2]], { color: [0.35, 0.6, 0.95], material: 'wall' });
  drawPart('cube', cooler, [0, 0.39, 0], [cb.half[0], 0.05, cb.half[2]], { color: [1.0, 1.0, 1.0], material: 'wall' });

  // 배: 바다 띠를 따라 앞뒤로 왕복
  // z = 11 sin(wt) 로 왕복하고, 속도(cos)의 부호로 진행 방향을 정한다
  const phase = OCEAN.BOAT_SPEED * time;
  const bz = 11 * Math.sin(phase);
  const heading = Math.cos(phase) >= 0 ? 0 : Math.PI;   // +z로 갈 땐 0, -z로 갈 땐 180도
  const boat = mul(
    translation(OCEAN.BOAT_X, OCEAN.WATER_LEVEL, bz),
    rotationY(heading)
  );
  drawPart('cube', boat, [0, 0.12, 0], [0.45, 0.18, 1.0], { color: [0.85, 0.55, 0.35], material: 'wood' });
  drawPart('cube', boat, [0, 0.31, 0], [0.47, 0.03, 1.02], { color: [1.0, 1.0, 1.0], material: 'wall' });
  const mast = mul(boat, translation(0, 0.3, 0.1));             // 돛대는 배의 자식
  drawPart('cube', mast, [0, 0.8, 0], [0.04, 0.8, 0.04], { color: [0.5, 0.35, 0.22], material: 'wood' });
  const sail = mul(mast, translation(0, 0.9, -0.05), rotationY(Math.sin(time) * 0.1)); // 돛은 돛대의 자식
  drawPart('cube', sail, [0, 0, -0.35], [0.015, 0.6, 0.35], { color: [1.0, 0.98, 0.92], material: 'cloth' });
}

// 캐릭터가 육지 밖(바다, 판 가장자리)으로 나가지 않도록

// 야자수,파라솔,바위,아이스박스,통나무 집,모닥불와 다른 캐릭터와의 충돌은 collision.js(BV 충돌)에서 처리
function constrainToIsland(position) {
  const margin = 0.4;
  position[0] = Math.max(OCEAN.SHORE_X + margin, Math.min(OCEAN.HALF - margin, position[0]));
  position[2] = Math.max(-OCEAN.HALF + margin, Math.min(OCEAN.HALF - margin, position[2]));
  position[1] = islandHeight(position[0], position[2]);
}

window.OCEAN = OCEAN;
window.islandHeight = islandHeight;
window.drawOcean = drawOcean;
window.constrainToIsland = constrainToIsland;
