# CG 텀프로젝트 - 먼작귀 바닷가 (v3)

WebGL 1 + 직접 작성한 셰이더로 만든 프로젝트입니다. (Three.js 미사용)
현재 단계: 치이카와·하치와레·우사기가 바닷가(정사각형 판: 바다 2/5 + 육지 3/5)를 걸어 다니는 인터랙티브 씬.
바다는 고정되어 있고, 카메라 시점에 따라 태양 빛이 반짝이는 위치가 달라집니다 (Phong specular).
다음 단계: 무대(stage.js) + 10초 댄스 애니메이션.

## 실행 방법
1. VS Code에서 이 폴더(`CG_FinalProject`)를 연다.
2. `index.html` 우클릭 → **Open with Live Server**.
   - 텍스처(PNG)를 불러오므로 파일을 더블클릭(file://)으로 열면 얼굴/모래/바다 텍스처가 안 보입니다.
   - Live Server 대신 `python3 -m http.server 8000` 후 `http://localhost:8000` 도 가능.

## 조작
| 키 | 동작 |
|---|---|
| ↑ ↓ ← → (방향키) | 앞 / 뒤 / 왼쪽 / 오른쪽으로 걷기 (카메라 기준) |
| Q / E | 따라가기 카메라 회전 (태양 쪽을 보면 바다가 반짝임) |
| C 또는 화면 버튼 | 카메라 전환 (따라가기 / 얼굴 정면 / 위에서) |
| 1 / 2 / 3 | 조종할 캐릭터 선택 (치이카와 / 하치와레 / 우사기) |
| R | 처음 위치로 |

## 폴더 구조
```
index.html            교수님 HW2 index.html 기반 (버튼/스크립트 목록 수정)
common/matrix.js      교수님 제공 (수정 없음)
common/style.css      교수님 제공 (수정 없음)
src/project.css       신규 - 스타일 덧씌우기
src/matrix_ext.js     신규 - rotationX/Z, 비균등 스케일, 법선 행렬
src/geometry.js       본인 HW2 구 + 본인 HW1 큐브(법선/UV 추가) + 신규 원뿔/격자평면
src/shader.js         교수님 HW2 vertex shader + 본인 HW2 Task2 → Phong 확장
src/character.js      신규 - 캐릭터 계층 구조 (HW1 로봇팔 방식)
src/ocean.js          신규 - 바닷가 판(바다 2/5, 육지 3/5), 야자수, 파라솔, 배
src/main.js           교수님 HW2 app.js 기반 수정 + 본인 HW1 키보드 처리
textures/*.png        신규 - tools/make_textures.py로 직접 생성한 얼굴/모래/물결 텍스처
tools/make_textures.py 텍스처 생성 스크립트
CODE_ORIGIN.md        파일/코드별 출처 정리 (보고서용)
```
자세한 출처는 `CODE_ORIGIN.md` 참고.
