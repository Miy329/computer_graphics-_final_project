'use strict';

// ============================================================================
// 기본 도형(메시) 생성
//  - createSphere : [본인 HW2 Task1] 그대로 사용 (주석 포함 원본 유지)
//  - createCube   : [본인 HW1] 정육면체 정점/Index 데이터를 가져오고,
//                   조명·텍스처를 위해 면별 normal, UV를 [신규] 추가
//  - createCone   : [신규] 하치와레 삼각 귀, 지붕 등에 쓰는 원뿔
// 모든 함수는 HW2와 같은 형식 { positions, normals, texCoords, indices } 를 반환한다.
// ============================================================================


// ----------------------------------------------------------------------------
// [본인 HW2 Task1 - tasks/task1_geometry.js 원본]
// ----------------------------------------------------------------------------
function createSphere(latitudeBands, longitudeBands) {
  //latitudeBands: 위도를 몇개로 나눌지, longitudeBands: 경도방향으로 몇개로 나눌지,
  //구간수와 정점수의 필요 수는 다름 구간이 24라면 정점은 경계까지 25 필요
  const positions = [];  // 구 데이터, task 3번 모델링에 사용됨, 정점 좌표
  const normals = [];  //노멀
  const texCoords = []; //텍스쳐 좌표 (s,t )
  const indices = []; // 3개당 삼각형 하나씩

  for (let latitude = 0; latitude <= latitudeBands; latitude++) { //latitude 위도, latitudeBands :전체위도를 몇칸으로 나눌지
    //  북부터 남까지 한 줄 씩
    const theta = latitude * Math.PI / latitudeBands; //세타: 위도 계산(180도)
    const sinTheta = Math.sin(theta);
    const cosTheta = Math.cos(theta);

    for (let longitude = 0; longitude <= longitudeBands; longitude++) { //longitude경도, longitudeBands 몇 칸으로 나눌지
      const phi = longitude * 2 * Math.PI / longitudeBands; // 파이계산 (360도), latitude이 0 이면 북극, max값이면 남극

      // TODO 1-1. 구 표면의 x, y, z를 계산하세요.
      const x=sinTheta*Math.cos(phi);
      const y=cosTheta;
      const z=sinTheta*Math.sin(phi);

      // TODO 1-2. positions와 normals에 값을 저장하세요.
      positions.push(x,y,z);
      normals.push(x,y,z);

      // TODO 1-3. 경도와 위도를 0~1 범위의 UV 좌표로 변환해 저장하세요.
      const u= longitude/longitudeBands; // 가로 위치: 경도를 0~1로
      const v= 1-latitude/latitudeBands; //세로 위치: 위도를 0~1로, 텍스쳐가 뒤집혀잇으니 1- 해야함
      texCoords.push(u,v);
      //배열 끝에 저장하므로 이것도 push
      //
      // [프로젝트 메모] phi = 90도(u = 0.25)가 +Z 방향이다.
      // 캐릭터는 +Z를 바라보도록 만들었으므로 얼굴 텍스처의 얼굴 중심을 u = 0.25에 그린다.
    }
  }
  for (let latitude = 0; latitude < latitudeBands; latitude++) {
    for (let longitude = 0; longitude < longitudeBands; longitude++) {
      const first = latitude * (longitudeBands + 1) + longitude;
      const second = first + longitudeBands + 1;

      // TODO 1-4. 인접한 정점 네 개를 삼각형 두 개로 연결하세요.
      indices.push(first+1,first,second);
      indices.push(second, second+1, first+1);
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    texCoords: new Float32Array(texCoords),
    indices: new Uint16Array(indices),
  };
}


// ----------------------------------------------------------------------------
// [본인 HW1 정점/Index 데이터] + [신규 normal, UV]
// 중심 0, 한 변 길이 2인 정육면체. HW1처럼 Model 행렬로 비균등 스케일해서
// 바닥, 집 벽, 나무 기둥 등 직육면체로 사용한다.
// ----------------------------------------------------------------------------
function createCube() {
  // [HW1 원본] vertices
  const positions = [
    // front face
    -1, -1,  1,   1, -1,  1,   1,  1,  1,  -1,  1,  1,
    // right face
     1, -1,  1,   1,  1,  1,   1,  1, -1,   1, -1, -1,
    // back face
    -1, -1, -1,  -1,  1, -1,   1,  1, -1,   1, -1, -1,
    // left face
    -1, -1, -1,  -1, -1,  1,  -1,  1,  1,  -1,  1, -1,
    // top face
    -1,  1,  1,   1,  1,  1,   1,  1, -1,  -1,  1, -1,
    // bottom face
    -1, -1, -1,   1, -1, -1,   1, -1,  1,  -1, -1,  1
  ];

  // [HW1 원본] index (바깥에서 볼 때 CCW)
  const indices = [
     0,  1,  2,   0,  2,  3,   // 앞
     4,  6,  5,   4,  7,  6,   // 오른쪽 [수정] HW1 원본(4,5,6 / 4,6,7)은 이 면만 CW라서
                                //   back-face culling을 켜면 사라졌다. 순서를 바꿔 CCW로 맞춤
     8,  9, 10,   8, 10, 11,   // 뒤
    12, 13, 14,  12, 14, 15,   // 왼쪽
    16, 17, 18,  16, 18, 19,   // 위
    20, 21, 22,  20, 22, 23    // 아래
  ];

  // [신규] HW1은 면별 명도(colors)로 입체감을 흉내냈지만,
  // 프로젝트에서는 Phong 조명을 쓰므로 면별 법선을 넣는다. (한 면의 4정점이 같은 법선)
  const faceNormals = [
    [0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0], [0, 1, 0], [0, -1, 0],
  ];
  const normals = [];
  for (const n of faceNormals) {
    for (let i = 0; i < 4; i++) normals.push(...n);
  }

  // [신규] UV: 각 면의 정점을 텍스처 평면에 펼친다.
  // 정점 좌표(-1~1)를 해당 면의 두 축으로 골라 0~1로 바꾼다.
  const texCoords = [];
  const faceAxes = [
    [0, 1], [2, 1], [0, 1], [2, 1], [0, 2], [0, 2],  // 면마다 (u축, v축)
  ];
  for (let f = 0; f < 6; f++) {
    for (let i = 0; i < 4; i++) {
      const p = positions.slice((f * 4 + i) * 3, (f * 4 + i) * 3 + 3);
      texCoords.push((p[faceAxes[f][0]] + 1) / 2, (p[faceAxes[f][1]] + 1) / 2);
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    texCoords: new Float32Array(texCoords),
    indices: new Uint16Array(indices),
  };
}


// ----------------------------------------------------------------------------
// [신규] 원뿔: 밑면 반지름 1, 높이 1 (y = 0 밑면, y = 1 꼭짓점)
// 구 생성(HW2 Task1)과 같은 방식으로 경도(phi)를 돌며 옆면 정점을 만든다.
// ----------------------------------------------------------------------------
function createCone(segments) {
  const positions = [];
  const normals = [];
  const texCoords = [];
  const indices = [];

  // 옆면 법선: 기울기를 반영한 (cos, 1/sqrt2 비율, sin) 방향
  const slope = 1 / Math.sqrt(2);
  for (let i = 0; i <= segments; i++) {
    const phi = i * 2 * Math.PI / segments;
    const x = Math.cos(phi);
    const z = Math.sin(phi);

    positions.push(x, 0, z);          // 밑면 둘레
    normals.push(x * slope, slope, z * slope);
    texCoords.push(i / segments, 0);

    positions.push(0, 1, 0);          // 꼭짓점 (경도마다 따로 둬서 법선이 부드럽게)
    normals.push(x * slope, slope, z * slope);
    texCoords.push(i / segments, 1);
  }
  for (let i = 0; i < segments; i++) {
    const a = i * 2;       // 밑면 i
    const b = a + 2;       // 밑면 i+1
    indices.push(b, a, a + 1);
  }

  // 밑면 뚜껑
  const center = positions.length / 3;
  positions.push(0, 0, 0);
  normals.push(0, -1, 0);
  texCoords.push(0.5, 0.5);
  for (let i = 0; i <= segments; i++) {
    const phi = i * 2 * Math.PI / segments;
    positions.push(Math.cos(phi), 0, Math.sin(phi));
    normals.push(0, -1, 0);
    texCoords.push(0.5 + 0.5 * Math.cos(phi), 0.5 + 0.5 * Math.sin(phi));
  }
  for (let i = 0; i < segments; i++) {
    indices.push(center, center + 1 + i, center + 2 + i);
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    texCoords: new Float32Array(texCoords),
    indices: new Uint16Array(indices),
  };
}

window.createSphere = createSphere;
window.createCube = createCube;
window.createCone = createCone;


// ----------------------------------------------------------------------------
// [신규] 바다용 평면: XZ 평면 -1~1, segments x segments 칸 (바다는 1칸이면 충분)
// ----------------------------------------------------------------------------
function createPlane(segments) {
  const positions = [];
  const normals = [];
  const texCoords = [];
  const indices = [];

  for (let row = 0; row <= segments; row++) {
    for (let col = 0; col <= segments; col++) {
      const u = col / segments;
      const v = row / segments;
      positions.push(u * 2 - 1, 0, v * 2 - 1);
      normals.push(0, 1, 0);
      texCoords.push(u, v);
    }
  }
  for (let row = 0; row < segments; row++) {
    for (let col = 0; col < segments; col++) {
      const a = row * (segments + 1) + col;
      const b = a + segments + 1;
      // 위(+Y)에서 볼 때 CCW
      indices.push(a, b, a + 1);
      indices.push(a + 1, b, b + 1);
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    texCoords: new Float32Array(texCoords),
    indices: new Uint16Array(indices),
  };
}

window.createPlane = createPlane;
