'use strict';

// 먼작귀 캐릭터 (치이카와 + 하치와레 + 우사기)
// 계층 구조는 HW1  방식과 유사하게 설정하였음!
//   캐릭터 구조 : root -> bodyFrame -> headFrame -> 귀-> 팔(지난 과제에선 어깨 역할을) 프레임 ×2 -> 다리(엉덩이) 프레임 ×2 -> 꼬리

//  - Frame 행렬에는 이동/회전만 넣고, 실제 부품을 그릴 때만 스케일을 붙인다.
//    (!HW1에서 upperArm = clone(shoulder) 후 scale 했던 것과 같다!)
//    그래서 몸통 스케일이 팔과 머리로 전파되지 않는다.
//  - HW1의 mat4.clone + translate 대신 matrix.js의 multiply를 쓴다.
//    multiply는 항상 새 행렬을 돌려주므로 clone이 따로 필요 없다.
// 세 캐릭터는 몸통 구조가 같음

const CHARACTER_TYPES = {
  chiikawa: {
    name: '치이카와',
    bodyColor: [1.0, 1.0, 1.0],
    earColor: [1.0, 1.0, 1.0],
    faceTexture: 'textures/chiikawa_face.png',
    ears: 'round',
    tail: 'round',
    tailColor: [1.0, 1.0, 1.0],
    tailSize: 0.05,                   
  },

  hachiware: {
    name: '하치와레',
    bodyColor: [1.0, 1.0, 1.0],
    earColor: [0.47, 0.66, 0.82],     
    tailColor: [0.47, 0.66, 0.82],
    faceTexture: 'textures/hachiware_face.png',
    ears: 'triangle',
    tail: 'straight',   
  },

  usagi: {
    name: '우사기',
    bodyColor: [1.0, 0.92, 0.70], // 연노랑
    earColor: [1.0, 0.92, 0.70],
    earInnerColor: [1.0, 0.70, 0.75], // 귀 안쪽 색깔은 분홍
    tailColor: [1.0, 1.0, 1.0],        // 흰색 꼬리를 표현
    faceTexture: 'textures/usagi_face.png',
    ears: 'long',
    tail: 'round',
    tailSize: 0.075,
  },
};

// 캐릭터 상태 (키보드 입력으로 바뀔수있도록)
function createCharacterState(type, x, z) {
  return {
    type,
    position: [x, 0, z],
    yaw: 0,     // Y축 회전 (0이면 +Z, 즉 처음 카메라 쪽을 봄)
    walkPhase: 0,    // 걷기 주기 위상
    moveBlend: 0,     // 0 = 서 있음, 1 = 걷는 중 (부드럽게 전환)
  };
}

// drawPart(meshName, frameMatrix, offset[3], scale[3], options)
//   frameMatrix * T(offset) * S(scale) 로 부품을 그리기
function drawCharacter(drawPart, character, time, textures) {
  const type = CHARACTER_TYPES[character.type];
  const skin = { color: type.bodyColor, material: 'skin' };

  // 애니메이션 값- 걸을때 움직이게 - 자연스럽게 움직이기 위해 
  const walk = character.moveBlend;
  const phase = character.walkPhase;
  const swing = Math.sin(phase) * 0.7 * walk;    // 팔다리 흔들기
  const bob = Math.abs(Math.sin(phase)) * 0.04 * walk;   // 걸을 때 통통 튀면서 걸을 슈 있도록
  const sway = Math.sin(phase) * 0.06 * walk;   // 좌우로 뒤뚱거리게

  // root: 월드 위치 + 바라보는 방향
  const root = mul(
    translation(character.position[0], character.position[1], character.position[2]),
    rotationY(character.yaw)
  );

  // 몸통
  const bodyFrame = mul(root, translation(0, 0.32 + bob, 0), rotationZ(sway));
  drawPart('sphere', bodyFrame, [0, 0, 0], [0.30, 0.27, 0.27], skin);

  // 머리 (=몸통의 자식)
  // 가만히 있을 때는 움직이지 않음
  const headFrame = mul(bodyFrame, translation(0, 0.37, 0), rotationZ(-sway * 0.5));
  drawPart('sphere', headFrame, [0, 0, 0], [0.40, 0.35, 0.38], {
    color: [1, 1, 1],              // 피부색은 얼굴 텍스처 바탕에 이미 칠해져 있음
    texture: textures[character.type],   // 얼굴 텍스처 (구 UV의 u = 0.25가 얼굴 중심)
    material: 'skin',
  });

  // 귀 =머리의 자식
  for (const side of [-1, 1]) {
    if (type.ears === 'round') {
   
      drawPart('sphere', headFrame, [side * 0.21, 0.27, -0.02], [0.085, 0.08, 0.065],
        { color: type.earColor, material: 'skin' });
    } else if (type.ears === 'triangle') { // 하치와레 귀 표현 -삼각형으로

      const earFrame = mul(headFrame, translation(side * 0.2, 0.19, -0.02), rotationZ(-side * 0.3));
      drawPart('cone', earFrame, [0, 0, 0], [0.16, 0.24, 0.07],
        { color: type.earColor, material: 'skin' });
    } else if (type.ears === 'long') {
      // 우사기: 긴 귀 + 안쪽이 분홍 . 걸을 때 귀가 흔들리게
      const flop = Math.sin(phase * 2 + side) * 0.12 * walk;
      const earFrame = mul(headFrame, translation(side * 0.11, 0.28, 0), rotationZ(-side * 0.08 + flop), rotationX(-0.1));
      drawPart('sphere', earFrame, [0, 0.22, 0], [0.07, 0.25, 0.055],
        { color: type.earColor, material: 'skin' });
      drawPart('sphere', earFrame, [0, 0.22, 0.03], [0.035, 0.18, 0.03],
        { color: type.earInnerColor, material: 'skin' });
    }
  }

  // 팔 (몸통의 자식)
  // 어깨 기준점으로 이동 -> 회전 -> 그 안에서 부품을 반 길이만큼 밀고 스케일
  for (const side of [-1, 1]) {
    const shoulder = mul(
      bodyFrame,
      translation(side * 0.24, 0.06, 0.04),
      rotationX(-swing * side),          // 앞뒤로 흔들기 (다리와 반대)
      rotationZ(side * 0.65)             // 몸 바깥쪽으로 벌리기
    );
    drawPart('sphere', shoulder, [0, -0.08, 0], [0.065, 0.1, 0.065], skin);
  }

  // 다리 (몸통의 자식)
  for (const side of [-1, 1]) {
    const hip = mul(bodyFrame, translation(side * 0.12, -0.17, 0), rotationX(swing * side));
    drawPart('sphere', hip, [0, -0.07, 0.01], [0.085, 0.08, 0.095], skin);
  }

  // 꼬리 (몸통의 자식)
  // 걸을 때만 좌우로 흔든다
  if (type.tail) {
    const wag = Math.sin(phase * 2) * 0.3 * walk;
    const tailFrame = mul(bodyFrame, translation(0, -0.1, -0.25), rotationY(wag));
    if (type.tail === 'straight') {
      // 하치와레: 몸통 높이가 0.54니까 이 크기의 절반 = 길이 0.27인 가는 막대를 뒤로 일자로
      // 기준점인 엉덩이에서 길이의 반만큼 뒤로 밀어서, 한쪽 끝이 몸에 붙게 
      drawPart('sphere', tailFrame, [0, 0, -0.135], [0.04, 0.04, 0.135],
        { color: type.tailColor, material: 'skin' });
    } else {
      // 치이카와 / 우사기: 같은 흰색 동그란 꼬리를 공유- 사이즈는 다르게 
      const r = type.tailSize;
      drawPart('sphere', tailFrame, [0, 0, -0.02], [r, r, r],
        { color: type.tailColor, material: 'skin' });
    }
  }
}

// 매 프레임 캐릭터 상태 갱신 (위치, 바라보는 방향, 걷기 위상)- 키보드 액션 때
// moveX, moveZ: 이번 프레임 이동 방향(월드 좌표, 길이 0~1)
function updateCharacter(character, moveX, moveZ, dt, speed) {
  const moving = Math.hypot(moveX, moveZ) > 0.001;

  if (moving) {
    character.position[0] += moveX * speed * dt;
    character.position[2] += moveZ * speed * dt;

    // 이동 방향을 바라보도록 yaw를 부드럽게 회전 (가장 가까운 쪽으로)
    const targetYaw = Math.atan2(moveX, moveZ);
    let diff = targetYaw - character.yaw;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    character.yaw += diff * Math.min(1, dt * 10);

    character.walkPhase += dt * 9;
  }

  // 0 <=> 1 사이를 부드럽게
  const target = moving ? 1 : 0;
  character.moveBlend += (target - character.moveBlend) * Math.min(1, dt * 8);
}

window.CHARACTER_TYPES = CHARACTER_TYPES;
window.createCharacterState = createCharacterState;
window.drawCharacter = drawCharacter;
window.updateCharacter = updateCharacter;
