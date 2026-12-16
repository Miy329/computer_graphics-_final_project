# 코드 출처 정리 (보고서 "AI 활용 / 외부 자료" 항목용)

표기: **[교수]** 교수님 제공 코드, **[본인 HW1/HW2]** 내가 제출한 과제 코드,
**[수정]** 위 코드를 고친 부분, **[신규]** 이번 프로젝트에서 새로 작성 (Claude AI 도움으로 작성 후 확인).
소스 안의 주석에도 같은 표기를 달아 두었습니다.

## 그대로 재사용 (수정 없음)
| 파일 | 출처 | 내용 |
|---|---|---|
| common/matrix.js | [교수] HW2 | multiply, translation, scaling, rotationY, perspective, lookAt, normalize, cross, dot |
| common/style.css | [교수] HW2 | 페이지 스타일 |
| src/geometry.js `createSphere` | [본인 HW2 Task1] | 구 정점/법선/UV/Index 생성 (주석까지 원본 유지) |

## 가져와서 수정
| 파일 | 출처 | 무엇을 바꿨나 |
|---|---|---|
| index.html | [교수] HW2 index.html | 제목, 카메라 버튼 3개, 조작 설명, 스크립트 목록 |
| src/main.js | [교수] HW2 common/app.js | createShader/createProgram/createTexture/animate/cameraMode 구조 유지. 구 하나 → 메시 여러 개, Phong uniform, 지구/달 → 캐릭터·바닷가 판, 태양은 HW2처럼 조명 없는 단색 구, 카메라 3종을 캐릭터 기준으로, 텍스처 REPEAT + mipmap(LINEAR_MIPMAP_LINEAR), back-face culling |
| src/main.js 키보드 | [본인 HW1] keydown 이벤트 | 누를 때마다 5도씩 → 누르고 있는 동안 계속 이동(keydown/keyup + 눌린 키 Set). 방향키 4방향만, R 리셋 유지 |
| src/shader.js vertex | [교수] HW2 app.js | `mat3(uModelMatrix)` → `uNormalMatrix` (비균등 스케일 대응), UV 반복 |
| src/shader.js fragment | [본인 HW2 Task2] | ambient + diffuse에 **specular 추가 → Phong 완성** (강의자료 CH9 Lighting p.6~7, p.15~19: v = EYE − 정점, r = 2n(n·l) − l, (r·v)^sh), 재질별 계수(물 spec 1.4/sh 90, 모래 0), 바다 잔물결 법선(고정 무늬)으로 시점에 따라 반짝이는 위치가 달라짐, 보조광, 안개 |
| src/geometry.js `createCube` | [본인 HW1] 정점/Index | 면별 법선·UV 추가. HW1 원본의 오른쪽 면 Index가 CW라서 culling 시 사라지는 문제 → CCW로 수정 |

## 새로 작성
| 파일 | 내용 | 관련 HW 개념 |
|---|---|---|
| src/matrix_ext.js | rotationX/Z, scaling3(비균등), mul, normalMatrix(역전치) | matrix.js와 같은 column-major 형식 |
| src/geometry.js `createCone` | 원뿔(하치와레 귀, 파라솔) | HW2 구 생성과 같은 경도 루프 |
| src/geometry.js `createPlane` | 바다용 평면 | Ch.03 메시 |
| src/character.js | 몸통 → 머리 → 귀 / 팔 / 다리 / 꼬리 계층 구조, 걷기 애니메이션 (서 있을 때는 정지) | **HW1 drawRobotArm**: Frame 행렬엔 이동·회전만, 부품 그릴 때만 스케일 |
| src/ocean.js | 정사각형 판을 세로 5등분: 왼쪽 2/5 바다(큐브, 강한 specular), 오른쪽 3/5 육지(큐브+모래 텍스처). 야자수(마디 5개 부모→자식 체인→잎), 파라솔, 배(바다 위 왕복, 배→돛대→돛), 육지 밖·장애물 처리 | 계층 변환(HW1), 텍스처 |
| textures/*.png, tools/make_textures.py | 얼굴 3종(1024×512, 구 UV에 맞춘 등장방형 배치: 원작 이미지에서 눈·볼·입을 잘라 바탕색 제거 후 배치), 모래·물결(256×256, 이음새 없이 반복) | Ch.08 이미지 텍스처링 |

## 외부 자료
- `tools/ref/*_ref.png`: 치이카와 / 하치와레 / 우사기 원작 캐릭터 이미지 (원작: 나가노 「치이카와」). 얼굴 텍스처의 눈·볼·입 부분만 잘라서 사용.
  보고서 "외부 자료"에 출처(이미지를 받은 사이트 주소)를 꼭 적을 것.
- 외부 3D 모델: 사용 안 함

## 참고: 본인 HW2 구의 정점 순서
`createSphere`의 삼각형은 바깥에서 볼 때 **시계방향(CW)** 입니다. HW2에서는 culling을 안 켜서 문제가 없었지만,
프로젝트에서는 back-face culling을 켜므로 원본 코드는 그대로 두고 `main.js`에서 구를 그릴 때만 `gl.frontFace(gl.CW)`로 맞췄습니다.

## 요구사항 체크 (현재 단계)
1. 객체 2개 이상: 캐릭터 3, 야자수 3, 파라솔, 배, 바위 ✔
2. 계층적 변환: 캐릭터(몸통→머리→귀 등), 야자수 마디 체인, 배→돛대→돛 ✔
3. 키보드: 방향키 걷기 / 캐릭터 선택 / 카메라 ✔
4. 이미지 텍스처: 얼굴 PNG, 모래·물결 PNG(REPEAT + mipmap, 얼굴은 mipmap) ✔
5. Phong: ambient + diffuse + specular, 재질별 계수 (물은 강한 specular) ✔
6. 시점 전환: 따라가기 / 얼굴 정면 / 위에서 + Q/E 회전 ✔
7. 자유 기능: **아직 미정 (필수 1개 이상)** — 후보: 무대 댄스 애니메이션, 태양(광원) 위치 조절
