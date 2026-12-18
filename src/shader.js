'use strict';

// 셰이더 소스
//  - Vertex Shader   : 위치,법선,UV 변환 (비균등 스케일을 위해 uNormalMatrix 사용, UV 반복)
//  - Fragment Shader : Phong 조명 (ambient + diffuse + specular), 바다 잔물결, 보조광, 안개

function getVertexShaderSource() {
  return `
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    attribute vec2 aTexCoord;

    uniform mat4 uModelMatrix;
    uniform mat4 uViewProjectionMatrix;
    uniform mat3 uNormalMatrix;   // 비균등 스케일 대응 법선 행렬
    uniform vec2 uUvScale;        // 텍스처 반복 횟수

    varying vec3 vWorldPosition;
    varying vec3 vNormal;
    varying vec2 vTexCoord;

    void main() {
      vec4 worldPosition = uModelMatrix * vec4(aPosition, 1.0);
      vWorldPosition = worldPosition.xyz;
      vNormal = uNormalMatrix * aNormal;
      vTexCoord = aTexCoord * uUvScale;
      gl_Position = uViewProjectionMatrix * worldPosition;
    }
  `;
}

function getFragmentShaderSource() {
  return `
    precision mediump float;

    uniform sampler2D uTexture;
    uniform vec3 uColor;            // 물체 기본색 (텍스처 색에 곱한다)
    uniform vec3 uLightPosition;    // 태양 위치
    uniform vec3 uLightColor;
    uniform vec3 uFillDirection;    // 보조광 방향 (태양 반대쪽이 너무 어둡지 않게)
    uniform vec3 uCameraPosition;   // specular 계산용 시선 위치 (EYE)

    // 재질 계수 (물체마다 다르게)
    uniform float uAmbient;
    uniform float uDiffuse;
    uniform float uSpecular;
    uniform float uShininess;

    uniform bool uUnlit;            // true면 조명 없이 uColor 단색 (태양)
    uniform bool uIsWater;
    uniform vec3 uFogColor;

    varying vec3 vWorldPosition;
    varying vec3 vNormal;
    varying vec2 vTexCoord;

    void main() {
      if (uUnlit) {
        gl_FragColor = vec4(uColor, 1.0);
        return;
      }

      vec4 textureColor = texture2D(uTexture, vTexCoord); //사진에서 색깔 가져오기 (r,g,b,a)
      vec3 baseColor = textureColor.rgb * uColor;

      // 법선을 단위 벡터로
      vec3 n = normalize(vNormal);

      if (uIsWater) {
        // 잔물결: 법선을 고정된 sin 무늬로 조금씩 기울인다.
        // 바다는 움직이지 않지만, 카메라 위치(v)가 바뀌면 dot(r, v)가 커지는 곳이 달라져서
        // 시점을 바꿀 때마다 반짝이는 위치와 모양이 달라진다.
        vec2 p = vWorldPosition.xz;
        float rx = sin(p.x * 3.1) + sin(p.y * 4.3 + p.x * 1.7);
        float rz = sin(p.y * 3.7) + sin(p.x * 5.1 - p.y * 1.3);
        n = normalize(n + vec3(rx, 0.0, rz) * 0.09);
      }

      // 현재 fragment에서  광원으로 향하는 단위 벡터
      vec3 l = normalize(uLightPosition - vWorldPosition);

      // diffuse = max(dot(N, L), 0)
      float diffuse = max(dot(n, l), 0.0);
      float fill = max(dot(n, normalize(uFillDirection)), 0.0) * 0.6;

      // specular
      //   v = 카메라 - 정점 (시선 벡터), r = reflect(-l, n) = 2 * n * dot(n, l) - l
      //   specular = dot(r, v)^shininess  -> v가 r과 가까울 때(보는 각도가 맞을 때)만 밝다
      vec3 v = normalize(uCameraPosition - vWorldPosition);
      vec3 r = reflect(-l, n);
      float specular = 0.0;
      if (diffuse > 0.0) {
        specular = pow(max(dot(r, v), 0.0), uShininess);
      }

      // Phong 공식 = ambient + diffuse + specular
      vec3 color = baseColor * (uAmbient + uDiffuse * (diffuse + fill)) * uLightColor
                 + uSpecular * specular * uLightColor;


      // 안개: 멀수록 하늘색에 섞어서 바다 끝(수평선)이 자연스럽게
      // 맵의 크기가 작아서 효과가 가시적으로 나타나지 않음 .. 
      float dist = length(uCameraPosition - vWorldPosition);
      float fog = clamp((dist - 25.0) / 55.0, 0.0, 1.0);
      color = mix(color, uFogColor, fog);

      gl_FragColor = vec4(color, textureColor.a);
    }
  `;
}

window.getVertexShaderSource = getVertexShaderSource;
window.getFragmentShaderSource = getFragmentShaderSource;
