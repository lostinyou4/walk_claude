# NOMAD.

나를 닮은 클레이 캐릭터가 대신 걷고, 올리고, 인사하는 SNS를 가정한 **컨셉 랜딩 페이지**예요. 실제 서비스는 아니에요.

**사이트 보기 → https://lostinyou4.github.io/walk_claude/**

![NOMAD. 미리보기: 커다란 NOMAD. 글자 앞에 나란히 선 클레이 캐릭터 네 명](assets/og.jpg)

## 페이지 구성

| 구간 | 내용 | 파일 |
|---|---|---|
| 히어로 | 클레이 캐릭터 다섯 명이 옆으로 자리를 바꾸는 행렬. 스와이프·화살표로 넘기고 PAUSE로 멈춤 | `js/hero-cast.js` |
| 소개 | 두 캐릭터가 걸어와 인사하고 맞팔로우하는 장면 | `js/follow.js` |
| 셀카 → 캐릭터 | 흐릿한 셀카가 캐릭터로 바뀌는 카드 3장. 모바일에서는 가로 슬라이더 | `js/reveal.js` |
| 피드 데모 | POST · LIFE · HELLO 세 장면. PC·태블릿에서는 스크롤하는 동안 화면에 고정 | `js/feed-demo.js` |
| 스케이트 길 | 섹션 아래 경사로를 타다가 다음 경사로로 점프하는 스케이터 | `js/skate-route.js` |
| 꽃가루 | 빈 곳을 클릭하면 터지는 꽃가루 (링크·버튼·입력칸은 제외) | `js/confetti.js` |
| 사전 신청 | 입력 → 확인 → 완료 흐름만 있는 데모. 입력 내용은 어디에도 전송되지 않아요 | `js/main.js` |

캐릭터 그림은 모두 `<canvas>`에 그려요. 공통 도구(이미지 캐시, 화면 배율, 애니메이션 루프, 멈춤 처리 등)는 `js/core.js`의 `window.NM`에 모여 있어요.
화면 밖에 있는 캔버스와 숨겨진 탭은 그리지 않고, 시스템의 "동작 줄이기" 설정을 따르며, PAUSE 버튼으로 모든 움직임을 멈출 수 있어요.

## 파일 구조

```
index.html          페이지 마크업, 링크 미리보기(og) 태그
css/style.css       스타일 전부 (라이트·다크 모드, 900px / 700px / 480px 구간)
js/                 장면별 스크립트 (위 표 참고), stats.js 방문 통계
assets/*.webp       누끼 딴 캐릭터 이미지
assets/manifest.js  이미지 크기와 눈 위치 (깜빡임용) — tools/cutout.py가 만들어요
assets/og.jpg       링크 공유 미리보기 이미지 (1200×630)
fonts/              페이지에 쓰는 글자만 남긴 폰트 (NOMAD Sans = Pretendard 서브셋, Outfit) + 라이선스
tools/cutout.py     원본 PNG → 누끼 webp + manifest.js
tools/subset-fonts.py  페이지 글자를 모아 fonts/ 를 다시 만들어요
```

## 로컬에서 보기

```
python -m http.server 8765
```

이 폴더에서 실행한 뒤 http://127.0.0.1:8765/ 을 열면 돼요.

## 자주 바꾸는 설정

코드 맨 위의 상수만 바꾸면 되도록 해 두었어요.

| 파일 | 설정 | 내용 |
|---|---|---|
| `js/reveal.js` | `ARROW` | 모바일 슬라이더의 → 화살표 (`false`면 흐림만) |
| `js/reveal.js` | `FADE` | 슬라이더 양 끝 흐림이 사라지는 거리 (px) |
| `css/style.css` | `--shade` | 슬라이더 흐림 색. `var(--bg)`는 투명처럼, `light-dark(#00000033,#00000099)`는 어둡게 |
| `js/skate-route.js` | `ROAD` | 경사로 길 모양: `'dash'` 점선 / `'brick'` 벽돌 |
| `js/skate-route.js` | `PERSP` | 점선 원근감. `{ far: 1, near: 1 }`은 평행, `{ far: .4, near: 1.3 }`은 원근 |
| `js/stats.js` | `CODE` | GoatCounter 사이트 코드. 비어 있으면 통계 꺼짐 |

## 방문 통계

[GoatCounter](https://www.goatcounter.com)를 써요. 쿠키나 개인정보를 쓰지 않아서 동의 배너가 필요 없어요.
무료로 가입한 뒤, 받은 사이트 코드를 `js/stats.js`의 `CODE`에 넣으면 켜져요. 공개된 https 사이트만 세고, 로컬 서버 방문은 세지 않아요.
방문 수와 함께 `data-goatcounter-click`이 붙은 버튼(사전 신청 링크, 확인·신청 버튼)이 몇 번 눌렸는지도 세요.

## 글꼴

폰트는 외부 CDN에서 받지 않고 `fonts/`에 직접 넣었어요. 페이지에 실제로 쓰인 글자(한글 298자 등)만 남겨서 두 파일을 합쳐 약 80KB예요 (전에는 약 370KB).

- **문구를 고치거나 새로 쓴 뒤에는** 폰트를 다시 만들어야 해요. 안 하면 새 글자만 시스템 글꼴로 보여요.
  ```
  pip install fonttools brotli
  python tools/subset-fonts.py
  ```
- 사전 신청 폼에 사람들이 입력하는 글자는 미리 알 수 없어서, 입력칸을 처음 누르는 순간 전체 Pretendard를 CDN에서 불러와요 (필요한 조각만 받아요).
- Pretendard 라이선스(OFL)는 'Pretendard' 등의 이름을 예약해 두어서, 줄인 버전은 **NOMAD Sans**라는 이름을 써요.

## 캐릭터 이미지 바꾸기

`assets/raw/`에 흰 배경 원본 PNG를 넣고 `python tools/cutout.py`를 실행하면 `assets/*.webp`와 `assets/manifest.js`가 다시 만들어져요 (Pillow 필요).
원본 PNG는 용량이 커서 저장소에 올리지 않았어요.

## 사용한 것

- [GSAP 3.12.5](https://gsap.com) + ScrollTrigger — 피드 데모 화면 고정
- 글꼴: [Outfit](https://fonts.google.com/specimen/Outfit), [Pretendard](https://github.com/orioncactus/pretendard) (둘 다 SIL Open Font License, `fonts/LICENSE-*.txt`)

계정 이름, 팔로워 수, 요금은 모두 예시예요.
