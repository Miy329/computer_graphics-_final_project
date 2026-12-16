'use strict';

// ============================================================================
// 메인 렌더링 / 입력 처리
// 뼈대는 [교수님 HW2 common/app.js]를 그대로 따른다.
//   그대로 사용 : createShader, createProgram, createAttributeBuffer,
//                 createTexture(1x1 기본색 → 이미지 로드 후 교체), animate 루프,
//                 버튼으로 cameraMode 전환, lookAt/perspective로 View/Projection
//   수정       : 구 하나 → 여러 메시(sphere/cube/cone/plane), Phong uniform 추가,
//                 지구/달 대신 캐릭터·바닷가 판, 카메라 3종을 캐릭터 기준으로 변경,
//                 텍스처 REPEAT + mipmap 옵션, 태양은 HW2처럼 조명 없이 단색 구
// 키보드 처리는 [본인 HW1 window.addEventListener("keydown")] 방식을 가져왔고,
// 누르고 있는 동안 계속 움직이도록 keyup과 함께 "눌린 키 목록"으로 바꿨다.
// 이동은 방향키 4방향(앞/뒤/왼쪽/오른쪽)만 사용한다.
// ============================================================================
(function startProject() {
  const canvas = document.getElementById('glCanvas');
  const status = document.getElementById('status');
  const gl = canvas.getContext('webgl');

  if (!gl) {
    status.textContent = '오류: 이 브라우저는 WebGL을 지원하지 않습니다.';
    return;
  }

  const CONFIG = {
    // 태양: 처음 카메라 정면 먼 곳, 낮은 위치 → 바다 위에 반짝이는 빛 길이 보인다
    LIGHT_POSITION: [-70, 9, 0],   // 바다 쪽(-x) 먼 하늘
    LIGHT_COLOR: [1.0, 0.98, 0.94],
    SUN_COLOR: [1.0, 0.95, 0.7],
    SUN_RADIUS: 3,
    SKY_COLOR: [0.70, 0.86, 0.97],
    WALK_SPEED: 3.0,          // 초당 이동 거리
    CAMERA_TURN_SPEED: 1.8,   // Q/E 카메라 회전 속도 (rad/s)
  };

  // 재질별 Phong 계수 (요구사항: 재질 특성에 따라 Phong을 다르게)
  const MATERIALS = {
    skin:   { ambient: 0.65, diffuse: 0.60, specular: 0.08, shininess: 16 }, // 말랑한 피부: 약한 하이라이트
    water:  { ambient: 0.55, diffuse: 0.50, specular: 1.40, shininess: 90 }, // 물: 아주 강하고 좁은 하이라이트
    sand:   { ambient: 0.62, diffuse: 0.55, specular: 0.00, shininess: 1 },  // 모래: 반사 없음
    rock:   { ambient: 0.45, diffuse: 0.60, specular: 0.20, shininess: 20 }, // 젖은 바위: 약간
    wood:   { ambient: 0.40, diffuse: 0.60, specular: 0.05, shininess: 8 },
    leaf:   { ambient: 0.40, diffuse: 0.65, specular: 0.15, shininess: 16 },
    wall:   { ambient: 0.45, diffuse: 0.60, specular: 0.10, shininess: 16 },
    cloth:  { ambient: 0.55, diffuse: 0.55, specular: 0.05, shininess: 8 },
  };

  // ---- [교수님 app.js] 셰이더 / 프로그램 -----------------------------------
  function createShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(`Shader 컴파일 오류:\n${message}`);
    }

    return shader;
  }

  function createProgram(vertexSource, fragmentSource) {
    const program = gl.createProgram();
    gl.attachShader(program, createShader(gl.VERTEX_SHADER, vertexSource));
    gl.attachShader(program, createShader(gl.FRAGMENT_SHADER, fragmentSource));
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`Program 연결 오류:\n${gl.getProgramInfoLog(program)}`);
    }

    return program;
  }

  // ---- [교수님 app.js] 버퍼 생성 → [수정] 메시마다 버퍼 묶음을 만든다 -----
  function createArrayBuffer(data) {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return buffer;
  }

  // frontFaceCW: 정점 순서가 바깥에서 볼 때 시계방향인 메시 (본인 HW2 구)
  function createMesh(data, frontFaceCW) {
    const indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.indices, gl.STATIC_DRAW);

    return {
      position: createArrayBuffer(data.positions),
      normal: createArrayBuffer(data.normals),
      texCoord: createArrayBuffer(data.texCoords),
      indexBuffer,
      count: data.indices.length,
      frontFaceCW,
    };
  }

  // ---- [교수님 app.js] createTexture → [수정] REPEAT, mipmap 옵션 추가 ------
  function createTexture(defaultColor, imagePath, options = {}) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
      new Uint8Array([...defaultColor, 255]));

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    if (imagePath) {
      const image = new Image();
      image.onload = () => {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);

        // [신규] 이미지 크기가 2의 거듭제곱일 때만 WebGL1에서 REPEAT/mipmap 가능
        if (options.repeat) {
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        }
        if (options.mipmap) {
          // 멀리 있는 바닥이 지글거리지 않도록 trilinear filtering
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        }
      };
      image.onerror = () => {
        status.textContent += ` | 텍스처 로딩 실패: ${imagePath} (Live Server로 열었는지 확인)`;
      };
      image.src = imagePath;
    }
    return texture;
  }

  try {
    const program = createProgram(getVertexShaderSource(), getFragmentShaderSource());
    gl.useProgram(program);

    const loc = {
      position: gl.getAttribLocation(program, 'aPosition'),
      normal: gl.getAttribLocation(program, 'aNormal'),
      texCoord: gl.getAttribLocation(program, 'aTexCoord'),
      modelMatrix: gl.getUniformLocation(program, 'uModelMatrix'),
      viewProjectionMatrix: gl.getUniformLocation(program, 'uViewProjectionMatrix'),
      normalMatrix: gl.getUniformLocation(program, 'uNormalMatrix'),
      uvScale: gl.getUniformLocation(program, 'uUvScale'),
      isWater: gl.getUniformLocation(program, 'uIsWater'),
      fogColor: gl.getUniformLocation(program, 'uFogColor'),
      fillDirection: gl.getUniformLocation(program, 'uFillDirection'),
      texture: gl.getUniformLocation(program, 'uTexture'),
      color: gl.getUniformLocation(program, 'uColor'),
      lightPosition: gl.getUniformLocation(program, 'uLightPosition'),
      lightColor: gl.getUniformLocation(program, 'uLightColor'),
      cameraPosition: gl.getUniformLocation(program, 'uCameraPosition'),
      ambient: gl.getUniformLocation(program, 'uAmbient'),
      diffuse: gl.getUniformLocation(program, 'uDiffuse'),
      specular: gl.getUniformLocation(program, 'uSpecular'),
      shininess: gl.getUniformLocation(program, 'uShininess'),
      unlit: gl.getUniformLocation(program, 'uUnlit'),
    };

    // ---- 메시 -------------------------------------------------------------
    const meshes = {
      sphere: createMesh(createSphere(32, 32), true),   // 본인 HW2 구: CW 순서
      cube: createMesh(createCube(), false),
      cone: createMesh(createCone(24), false),
      plane: createMesh(createPlane(1), false),         // 바다 (사각형 1장)
    };

    // ---- 텍스처 ------------------------------------------------------------
    const textures = {
      white: createTexture([255, 255, 255], null),
      sand: createTexture([238, 216, 172], 'textures/sand.png', { repeat: true, mipmap: true }),
      water: createTexture([110, 175, 220], 'textures/water.png', { repeat: true, mipmap: true }),
      chiikawa: createTexture([255, 255, 255], 'textures/chiikawa_face.png', { mipmap: true }),
      hachiware: createTexture([255, 255, 255], 'textures/hachiware_face.png', { mipmap: true }),
      usagi: createTexture([255, 255, 255], 'textures/usagi_face.png', { mipmap: true }),
    };

    // ---- 캐릭터 ------------------------------------------------------------
    const characters = [
      createCharacterState('chiikawa', 0.5, 0),
      createCharacterState('hachiware', 0, 1.6),
      createCharacterState('usagi', 0, -1.6),
    ];
    let controlled = 0;   // 지금 조종 중인 캐릭터 index

    // ---- 카메라 (교수님 HW2의 cameraMode 0/1/2 구조) -------------------------
    // 주소 뒤에 ?camera=1 처럼 붙이면 해당 카메라로 시작 (스크린샷 찍을 때 편의용)
    let cameraMode = Number(new URLSearchParams(location.search).get('camera')) || 0;  // 0 따라가기, 1 얼굴 정면, 2 위에서
    // 처음에는 육지 쪽(+x)에서 바다(-x)를 바라보도록 90도
    let cameraYaw = Math.PI / 2;  // 따라가기 카메라가 캐릭터 주위를 도는 각도
    characters.forEach((c) => { c.yaw = Math.PI / 2; });   // 캐릭터는 카메라(+x) 쪽을 봄

    document.getElementById('followViewButton').addEventListener('click', () => { cameraMode = 0; });
    document.getElementById('faceViewButton').addEventListener('click', () => { cameraMode = 1; });
    document.getElementById('topViewButton').addEventListener('click', () => { cameraMode = 2; });

    // ---- 키보드 ([본인 HW1] keydown 이벤트 방식) -----------------------------
    const keysDown = new Set();
    window.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      keysDown.add(key);

      // 한 번 누를 때만 동작하는 키
      if (key === '1') controlled = 0;
      if (key === '2') controlled = 1;
      if (key === '3') controlled = 2;
      if (key === 'c') cameraMode = (cameraMode + 1) % 3;
      if (key === 'r') {   // HW1의 R(Reset)처럼 처음 위치로
        characters.forEach((c, i) => {
          c.position = [[0.5, 0, 0], [0, 0, 1.6], [0, 0, -1.6]][i];
          c.yaw = Math.PI / 2;
        });
        cameraYaw = Math.PI / 2;
      }

      // 방향키로 페이지가 스크롤되지 않게
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        event.preventDefault();
      }
    });
    window.addEventListener('keyup', (event) => {
      keysDown.delete(event.key.toLowerCase());
    });
    window.addEventListener('blur', () => keysDown.clear());

    // ---- 부품 하나 그리기 ----------------------------------------------------
    // character.js / ocean.js에서 호출. frame * T(offset) * S(scale)
    let viewProjectionMatrix = null;

    function bindMesh(mesh) {
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.position);
      gl.enableVertexAttribArray(loc.position);
      gl.vertexAttribPointer(loc.position, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.normal);
      gl.enableVertexAttribArray(loc.normal);
      gl.vertexAttribPointer(loc.normal, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.texCoord);
      gl.enableVertexAttribArray(loc.texCoord);
      gl.vertexAttribPointer(loc.texCoord, 2, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.indexBuffer);
    }

    function setMatrices(modelMatrix) {
      gl.uniformMatrix4fv(loc.modelMatrix, false, modelMatrix);
      gl.uniformMatrix3fv(loc.normalMatrix, false, normalMatrix(modelMatrix));
    }

    function drawPart(meshName, frame, offset, scale, options = {}) {
      const mesh = meshes[meshName];
      bindMesh(mesh);

      // 정점 순서에 맞춰 "앞면" 정의 (본인 HW2 구는 CW)
      gl.frontFace(mesh.frontFaceCW ? gl.CW : gl.CCW);
      const placed = mul(frame, translation(...offset));

      const material = MATERIALS[options.material || 'skin'];
      setMatrices(mul(placed, scaling3(...scale)));
      gl.uniform3fv(loc.color, options.color || [1, 1, 1]);
      gl.uniform2fv(loc.uvScale, options.uvScale || [1, 1]);
      gl.uniform1i(loc.unlit, options.unlit ? 1 : 0);
      gl.uniform1i(loc.isWater, options.water ? 1 : 0);
      gl.uniform1f(loc.ambient, material.ambient);
      gl.uniform1f(loc.diffuse, material.diffuse);
      gl.uniform1f(loc.specular, material.specular);
      gl.uniform1f(loc.shininess, material.shininess);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, options.texture || textures.white);
      gl.uniform1i(loc.texture, 0);

      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    }

    // ---- 입력 → 이동 ---------------------------------------------------------
    function update(dt) {
      if (keysDown.has('q')) cameraYaw += CONFIG.CAMERA_TURN_SPEED * dt;
      if (keysDown.has('e')) cameraYaw -= CONFIG.CAMERA_TURN_SPEED * dt;

      // 카메라가 보는 방향 기준으로 앞/옆을 정한다. (화면 위쪽 = 앞)
      const forward = [-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw)];
      const right = [-forward[2], 0, forward[0]];
      // 방향키 4방향만 (동시에 눌러도 대각선 없이 하나만)
      let move = [0, 0, 0];
      if (keysDown.has('arrowup')) move = forward;
      else if (keysDown.has('arrowdown')) move = [-forward[0], 0, -forward[2]];
      else if (keysDown.has('arrowright')) move = right;
      else if (keysDown.has('arrowleft')) move = [-right[0], 0, -right[2]];
      const moveX = move[0];
      const moveZ = move[2];

      characters.forEach((c, i) => {
        if (i === controlled) updateCharacter(c, moveX, moveZ, dt, CONFIG.WALK_SPEED);
        else updateCharacter(c, 0, 0, dt, 0);
        constrainToIsland(c.position);
      });
    }

    // ---- [교수님 app.js] drawScene → [수정] 카메라 3종을 캐릭터 기준으로 ------
    function drawScene(time) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.clearColor(...CONFIG.SKY_COLOR, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const me = characters[controlled];
      const target = [me.position[0], me.position[1] + 0.6, me.position[2]];
      let eye;
      let up = [0, 1, 0];

      if (cameraMode === 0) {
        // 따라가기: 캐릭터 뒤쪽 위에서 (Q/E로 회전)
        eye = [target[0] + Math.sin(cameraYaw) * 4.8, target[1] + 1.7, target[2] + Math.cos(cameraYaw) * 4.8];
      } else if (cameraMode === 1) {
        // 얼굴 정면: 캐릭터가 바라보는 방향 앞에서
        eye = [target[0] + Math.sin(me.yaw) * 2.2, target[1] + 0.3, target[2] + Math.cos(me.yaw) * 2.2];
      } else {
        // 위에서 보기 (교수님 HW2 solar view와 같은 방식)
        eye = [target[0], 14, target[2] + 0.01];
        up = [0, 0, -1];
      }

      const projectionMatrix = perspective(Math.PI / 4, canvas.width / canvas.height, 0.1, 200);
      const viewMatrix = lookAt(eye, target, up);
      viewProjectionMatrix = multiply(projectionMatrix, viewMatrix);
      gl.uniformMatrix4fv(loc.viewProjectionMatrix, false, viewProjectionMatrix);
      gl.uniform3fv(loc.fogColor, CONFIG.SKY_COLOR);
      // 보조광은 카메라 쪽에서 비춘다 (태양 반대편 얼굴도 보이도록)
      gl.uniform3fv(loc.fillDirection, [eye[0] - target[0], eye[1] - target[1] + 1.0, eye[2] - target[2]]);

      gl.uniform3fv(loc.lightPosition, CONFIG.LIGHT_POSITION);
      gl.uniform3fv(loc.lightColor, CONFIG.LIGHT_COLOR);
      gl.uniform3fv(loc.cameraPosition, eye);

      // 태양: HW2처럼 조명 계산 없이 단색 구
      drawPart('sphere', translation(...CONFIG.LIGHT_POSITION), [0, 0, 0],
        [CONFIG.SUN_RADIUS, CONFIG.SUN_RADIUS, CONFIG.SUN_RADIUS], { color: CONFIG.SUN_COLOR, unlit: true });
      drawOcean(drawPart, textures, time);
      characters.forEach((c) => drawCharacter(drawPart, c, time, textures));

      status.textContent =
        `조종: ${CHARACTER_TYPES[me.type].name} | 위치 (${me.position[0].toFixed(1)}, ${me.position[2].toFixed(1)}) | ` +
        `카메라: ${['따라가기', '얼굴 정면', '위에서'][cameraMode]}`;
    }

    // ---- [교수님 app.js] animate 루프 → [수정] 프레임 간격 dt 계산 -----------
    let lastMs = null;
    function animate(nowMs) {
      const dt = lastMs === null ? 0 : Math.min((nowMs - lastMs) * 0.001, 0.05);
      lastMs = nowMs;
      update(dt);
      drawScene(nowMs * 0.001);
      requestAnimationFrame(animate);
    }

    requestAnimationFrame(animate);
  } catch (error) {
    console.error(error);
    status.textContent = error.message;
  }
})();
