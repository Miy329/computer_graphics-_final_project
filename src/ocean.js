'use strict';

// ============================================================================
// [신규] 바다 맵: 작은 모래섬 + 출렁이는 바다 + 섬 주위를 도는 배
//   - 바다 : 평면(createPlane), 움직이지 않음
//            물 재질은 specular를 강하게 → 시점(카메라 위치)에 따라 태양 빛이 다르게 반짝임
//   - 섬   : 구(본인 HW2)를 납작하게 스케일 + 모래 텍스처 반복(REPEAT, mipmap)
//   - 야자수: 줄기 마디 5개가 부모→자식으로 이어진 계층 구조 (HW1 로봇팔처럼)
//   - 배   : 섬 주위를 공전 (HW2 지구-달 공전과 같은 방식)
//   - 파라솔, 수건, 바위
// ============================================================================

// ============================================================================
// [신규] 바닷가 맵: 정사각형 판(디오라마)을 세로로 5등분 → 왼쪽 2/5 바다, 오른쪽 3/5 육지
//
//      x = -15        -3                       +15
//        +-----------+-------------------------+
//        |   바다    |          육지           |   (위에서 본 모습, 위쪽이 -z)
//        |  (2/5)    |          (3/5)          |
//        +-----------+-------------------------+
//
//   - 판/육지/바다 모두 큐브(본인 HW1)를 비균등 스케일해서 만든다
//   - 바다 : 큐브 윗면이 수면. 물 재질은 specular를 강하게 → 시점에 따라 햇빛 반사가 달라짐
//   - 육지 : 모래 텍스처 반복(REPEAT, mipmap)
//   - 야자수: 줄기 마디 5개가 부모→자식으로 이어진 계층 구조 (HW1 로봇팔처럼)
//   - 배   : 바다 위를 앞뒤로 왕복 (배 → 돛대 → 돛 계층)
//   - 파라솔, 수건, 바위
// ============================================================================

const OCEAN = {
  HALF: 15,                 // 판 반 크기 (-15 ~ 15, 한 변 30)
  SHORE_X: -3,              // 바다/육지 경계: -15 + 30 * 2/5
  LAND_Y: 0,                // 육지 윗면 높이
  WATER_LEVEL: -0.3,        // 수면 높이 (육지보다 살짝 낮게)
  BOTTOM_Y: -1.6,           // 판 바닥
  BOAT_X: -9,               // 배가 다니는 선 (바다 띠 가운데)
  BOAT_SPEED: 0.15,
  palms: [
    { x: 1.0, z: -6.0, lean: 0.10 },
    { x: 6.0, z: 4.0, lean: -0.12 },
    { x: 9.0, z: -9.0, lean: 0.14 },
    { x: 2.0, z: 10.0, lean: -0.08 },
  ],
  umbrella: { x: 3.0, z: 3.0 },
  rocks: [[-2.6, -3.0, 0.5], [-2.7, 6.5, 0.6], [-2.5, -11.0, 0.45], [12.0, 12.0, 0.5]],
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

  // ---- 판 바닥 (흙) ------------------------------------------------------
  const board = boxPart(-H, H, OCEAN.BOTTOM_Y, OCEAN.BOTTOM_Y + 0.3, -H, H);
  drawPart('cube', board.center, [0, 0, 0], board.half, { color: [0.55, 0.42, 0.32], material: 'wood' });

  // ---- 육지 (3/5) ----------------------------------------------------------
  const land = boxPart(OCEAN.SHORE_X, H, OCEAN.BOTTOM_Y + 0.3, OCEAN.LAND_Y, -H, H);
  drawPart('cube', land.center, [0, 0, 0], land.half, {
    color: [1, 1, 1],
    texture: textures.sand,
    uvScale: [6, 6],
    material: 'sand',
  });

  // ---- 바다 (2/5): 큐브 윗면이 수면 -----------------------------------------
  const sea = boxPart(-H, OCEAN.SHORE_X, OCEAN.BOTTOM_Y + 0.3, OCEAN.WATER_LEVEL, -H, H);
  drawPart('cube', sea.center, [0, 0, 0], sea.half, {
    color: [0.75, 0.92, 1.0],
    texture: textures.water,
    uvScale: [8, 16],
    material: 'water',
    water: true,
  });

  // ---- 바위 ---------------------------------------------------------------
  for (const [x, z, s] of OCEAN.rocks) {
    drawPart('sphere', translation(x, islandHeight(x, z), z), [0, 0, 0], [s, s * 0.6, s * 0.8],
      { color: [0.62, 0.60, 0.58], material: 'rock' });
  }

  // ---- 야자수 (계층 구조) ------------------------------------------------
  for (const palm of OCEAN.palms) {
    const sway = Math.sin(time * 1.1 + palm.x) * 0.025;
    // 마디 하나를 그리고, 그 끝을 다음 마디의 기준점(frame)으로 넘긴다
    let frame = translation(palm.x, islandHeight(palm.x, palm.z), palm.z);
    for (let i = 0; i < 5; i++) {
      frame = mul(frame, rotationZ(palm.lean + sway));      // 마디마다 조금씩 휘어짐
      drawPart('cube', frame, [0, 0.22, 0], [0.13 - i * 0.012, 0.23, 0.13 - i * 0.012],
        { color: i % 2 ? [0.62, 0.45, 0.28] : [0.55, 0.39, 0.24], material: 'wood' });
      frame = mul(frame, translation(0, 0.44, 0));            // 자식 마디는 끝에서 시작
    }
    // 잎 6장: 꼭대기 frame의 자식, Y축으로 60도씩 돌리고 아래로 처지게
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

  // ---- 파라솔 + 수건 -----------------------------------------------------
  const u = OCEAN.umbrella;
  const base = mul(translation(u.x, islandHeight(u.x, u.z), u.z), rotationZ(0.12));
  drawPart('cube', base, [0, 0.8, 0], [0.035, 0.8, 0.035], { color: [0.95, 0.95, 0.95], material: 'wall' });
  const canopy = mul(base, translation(0, 1.45, 0));
  drawPart('cone', canopy, [0, 0, 0], [1.1, 0.35, 1.1], { color: [1.0, 0.45, 0.45], material: 'cloth' });
  drawPart('cube', translation(u.x + 0.2, islandHeight(u.x + 0.2, u.z + 1.2) + 0.01, u.z + 1.2), [0, 0, 0],
    [0.45, 0.01, 0.8], { color: [0.45, 0.7, 1.0], material: 'cloth' });

  // ---- 배: 바다 띠를 따라 앞뒤로 왕복 ---------------------------------------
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

// 캐릭터가 육지 밖(바다, 판 가장자리)이나 야자수·파라솔 안으로 들어가지 않게 한다
function constrainToIsland(position) {
  const margin = 0.4;
  position[0] = Math.max(OCEAN.SHORE_X + margin, Math.min(OCEAN.HALF - margin, position[0]));
  position[2] = Math.max(-OCEAN.HALF + margin, Math.min(OCEAN.HALF - margin, position[2]));

  const obstacles = OCEAN.palms.map((p) => [p.x, p.z, 0.45])
    .concat([[OCEAN.umbrella.x, OCEAN.umbrella.z, 0.35]]);
  for (const [ox, oz, radius] of obstacles) {
    const dx = position[0] - ox;
    const dz = position[2] - oz;
    const d = Math.hypot(dx, dz);
    if (d < radius && d > 1e-4) {
      position[0] = ox + dx / d * radius;
      position[2] = oz + dz / d * radius;
    }
  }

  position[1] = islandHeight(position[0], position[2]);
}

window.OCEAN = OCEAN;
window.islandHeight = islandHeight;
window.drawOcean = drawOcean;
window.constrainToIsland = constrainToIsland;
