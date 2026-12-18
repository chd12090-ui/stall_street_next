# 변기투자 색상 토큰

공통 UI 색은 [theme.css](src/styles/theme.css), 거래 화면과 캔버스가 함께 쓰는 시세 색은 [trading-colors.mjs](src/styles/trading-colors.mjs)에서 정의한다. 화면별 속성이 `var(...)`로 연결되면 연결된 토큰이 실제 값을 정한다.

같은 용도로 쓰는 근접색은 기존 값 중 하나에 연결했다. 페이지와 시트, 기본과 선택 상태, 차트의 상승과 하락에는 각각 필요한 대비를 둔다. 픽셀 그림의 채색은 각 그림 원본에서 관리한다.

## 공통 팔레트

| 토큰 | 값 | 용도 |
| --- | --- | --- |
| `--color-primary` | `#191820` | 고양이 몸 색, 주요 버튼, 선택 상태 |
| `--color-primary-subtle` | `#EBE9EF` | 밝은 선택 상태와 보조 면 |
| `--color-hover` | `var(--color-primary-subtle)` | 포인터를 올렸을 때 |
| `--color-on-primary` | `#FAF5EF` | 어두운 면 위 글자 |
| `--color-bg` | `#FCFBF5` | 기본 페이지 바탕 |
| `--color-surface` | `#FFFBED` | 시트, 팝업, 밝은 종이 카드 |
| `--color-ivory` | `#F3EFDF` | 신문과 연습 화면의 톤 다운된 종이, 어두운 작업 화면의 밝은 글자 |
| `--color-white` | `#FFFFFF` | 거래 버튼 글자, 밝은 표면 |
| `--color-night` | `#101016` | 고양이 그림자 색, 바깥 배경, 로딩 |
| `--color-dark-surface` | `#24222A` | 암시장과 급여 협상의 차콜 면 |
| `--color-dark-raised` | `#302B36` | 고양이 하이라이트 색, 어두운 패널과 선택 면 |
| `--color-border-on-dark` | `#817989` | 어두운 패널 테두리와 구분선 |
| `--color-text` | `var(--color-primary)` | 기본 본문과 제목 |
| `--color-text-muted` | `#5D5666` | 설명과 보조 라벨 |
| `--color-text-muted-on-dark` | `#C8C2CE` | 어두운 면 위 설명과 보조 라벨 |
| `--color-border` | `#A6A0AE` | 카드와 입력 요소의 테두리 |
| `--color-divider` | `#CBC5D1` | 행 구분선과 밝은 픽셀 그림자 |
| `--color-focus` | `#1E74AD` | 키보드 포커스 표시 |
| `--color-attention` | `#F2A7B8` | 정신력과 회복 조작의 분홍 강조 |
| `--color-reward` | `#F0CB86` | 설비 투자, 2차 하청, 튜토리얼의 금색 강조 |
| `--color-rise` | `#B83C4C` | 상승률, 매수 버튼과 거래 글자 |
| `--color-fall` | `#2D68B6` | 하락률, 매도 버튼과 평균 매수가 |
| `--color-rise-mark` | `#D74B59` | 상승 봉과 선, 투자자 동향 그래프 |
| `--color-fall-mark` | `#367BD0` | 하락 봉과 선, 투자자 동향 그래프 |
| `--color-rise-soft` | `#F6E4E7` | 매수와 호재 배지의 옅은 바탕 |
| `--color-fall-soft` | `#DFEBF7` | 매도와 악재 배지의 옅은 바탕 |
| `--color-rise-on-dark` | `#FFBBC4` | 어두운 배경에서 상승과 이익 |
| `--color-fall-on-dark` | `#BDD9FF` | 어두운 배경에서 하락과 손실 |

## 통합한 색의 예

| 용도 | 정리 전 | 공통값 |
| --- | --- | --- |
| 기본 글자와 주요 버튼 | `#233D2E` · `#283E33` | `#191820` |
| 문서와 정산 종이 | `#FFFCF0` · `#FAF7E9` · `#FFFBED` | `#FFFBED` |
| 신문 종이와 튜토리얼 본문 | `#F3EFDF` · `#F5F3E7` · `#F7F3DF` | `#F3EFDF` |
| 구분선과 밝은 픽셀 그림자 | `#C7CBB7` · `#C3CFB5` · `#C3CCB5` | `#CBC5D1` |
| 로딩과 바깥 배경 | `#142820` · `#17271F` · `#182A22` · `#172B23` | `#101016` |
| 급여 협상과 암시장 차콜 면 | `#1C2424` · `#1C2325` | `#24222A` |
| 어두운 화면의 보조 글자 | `#BBC0B8` · `#BCC3B7` | `#C8C2CE` |
| 설비·하청·튜토리얼 금색 | `#F0CB86` · `#EBCB8A` · `#F0CF82` | `#F0CB86` |
| MACD와 스토캐스틱의 첫 번째 선 | `#286997` · `#2A6897` | `#286997` |

## 화면별 CSS 토큰

각 표는 해당 스타일 파일에 정의된 색상 변수와 변형을 나열한다. 값이 여럿인 행은 화면이나 상태에 따라 바뀐다. `currentColor`는 요소의 글자색을 사용하며 `Highlight`와 `HighlightText`는 시스템 고대비 설정을 따른다.

### 공통 화면과 장면

[style.css](src/styles/style.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--ink` | `var(--color-text)` |
| `--page` | `var(--color-bg)` |
| `--cream` | `var(--color-surface)` |
| `--muted` | `var(--color-text-muted)` |
| `--orange` | `#F5AD68` |
| `--scene-pine` | `var(--color-primary)` |
| `--scene-panel` | `color-mix(in srgb,var(--scene-pine) var(--scene-panel-opacity),transparent)` |
| `--scene-text` | `var(--color-on-primary)` |
| `--scene-rule` | `var(--color-border-on-dark)` |
| `--focus-ring` | `var(--color-focus)` |
| `--scene-shadow` | `var(--panel-shadow-offset) #10101655` |
| `--scene-muted` | `var(--color-text-muted-on-dark)` |
| `--scene-accent` | `var(--color-primary-subtle)` |
| `--scene-accent-edge` | `var(--color-border)` |
| `--scene-task-gold` | `#EFC875` |
| `--scene-task-ink` | `#4D3919` |
| `--browser-background` | `var(--color-night)` |
| `--control-fill` | `var(--px-paper)` |
| `--control-text` | `var(--px-ink)` <br> `var(--px-up)` |
| `--scene-panel-opacity` | `93.333%` |

### 공통 픽셀 스킨, 거래소, 국제, 기사

[pixel-shell.css](src/styles/pixel-shell.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--px-paper` | `var(--page)` |
| `--px-sheet` | `var(--cream)` |
| `--px-input` | `var(--px-paper)` |
| `--px-document` | `var(--color-surface)` |
| `--px-soft` | `var(--color-primary-subtle)` |
| `--px-hover` | `var(--color-hover)` |
| `--px-line` | `var(--color-border)` |
| `--px-rule` | `var(--color-divider)` |
| `--px-shadow` | `var(--color-divider)` |
| `--px-ink` | `var(--ink)` |
| `--px-muted` | `var(--muted)` |
| `--px-quiet` | `var(--color-text-muted)` |
| `--px-pine` | `var(--color-primary)` |
| `--px-night` | `var(--color-night)` |
| `--px-lit` | `var(--scene-accent)` |
| `--px-action-text` | `var(--scene-text)` |
| `--px-up` | `var(--color-rise)` |
| `--px-down` | `var(--color-fall)` |
| `--bk-bg` | `var(--px-paper)` |
| `--bk-layer` | `var(--px-paper)` |
| `--bk-layer2` | `var(--control-subtle)` |
| `--bk-line` | `var(--px-rule)` |
| `--bk-text` | `var(--px-ink)` |
| `--bk-sub` | `var(--px-muted)` |
| `--bk-dim` | `var(--px-quiet)` |
| `--bk-pos` | `var(--px-up)` |
| `--bk-neg` | `var(--px-down)` |
| `--at-text` | `var(--px-ink)` |
| `--at-muted` | `var(--px-muted)` |
| `--at-line` | `var(--px-rule)` |
| `--at-accent` | `var(--px-pine)` |
| `--nr-sub` | `var(--px-muted)` |
| `--nr-rule` | `var(--px-rule)` |
| `--nr-paper` | `var(--px-sheet)` |
| `--nr-print` | `var(--px-ink)` |

### 공용 버튼과 드롭다운

[ui-controls.css](src/styles/ui-controls.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--control-paper` | `var(--px-paper)` |
| `--control-subtle` | `var(--px-soft)` |
| `--control-ink` | `var(--px-ink)` |
| `--control-muted` | `var(--px-muted)` |
| `--control-border` | `var(--px-line)` |
| `--control-active` | `var(--px-pine)` |
| `--control-on-active` | `var(--scene-text)` |
| `--switch-track` | `#DEDEDE` |
| `--dropdown-hover` | `var(--px-soft)` |
| `--dropdown-selected` | `var(--px-pine)` |
| `--dropdown-on-selected` | `var(--scene-text)` |
| `--control-fill` | `var(--control-active)` <br> `var(--orange)` |
| `--control-text` | `var(--control-on-active)` <br> `var(--control-ink)` |
| `--control-edge` | `var(--control-active)` <br> `var(--control-ink)` |

### 주문 화면

[order.css](src/styles/order.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--trade-accent` | `var(--color-rise)` <br> `var(--color-fall)` |
| `--switch-track` | `var(--color-primary-subtle)` |
| `--control-fill` | `var(--trade-accent)` <br> `var(--color-primary-subtle)` |
| `--control-edge` | `var(--trade-accent)` |
| `--control-text` | `var(--color-white)` |

### 거래소

[broker.css](src/styles/broker.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--bk-green` | `#4D7553` |
| `--calendar-tone` | `var(--bk-green)` <br> `var(--px-up)` |
| `--fill` | `#2E424C` |
| `--letter` | `#C5E7EE` |
| `--sentiment-track` | `#EBEBEB` |
| `--sentiment-muted` | `#626262` |
| `--sentiment-accent` | `var(--color-rise)` <br> `var(--orange)` <br> `var(--color-reward)` <br> `#A7BE8B` <br> `var(--bk-green)` |
| `--sentiment-fill` | `var(--sentiment-accent)` <br> `color-mix(in srgb,var(--sentiment-accent) 48%,var(--color-white))` <br> `color-mix(in srgb,var(--sentiment-accent) 60%,var(--color-white))` |
| `--sentiment-ink` | `var(--scene-task-ink)` <br> `#762334` <br> `#633813` <br> `#33451F` <br> `var(--px-pine)` |
| `--impact-paper` | `var(--control-subtle)` <br> `var(--color-rise-soft)` <br> `var(--color-fall-soft)` |
| `--impact-edge` | `var(--bk-line)` <br> `color-mix(in srgb,var(--color-rise-mark) 50%,var(--color-rise-soft))` <br> `color-mix(in srgb,var(--color-fall-mark) 50%,var(--color-fall-soft))` |
| `--control-fill` | `var(--color-fall)` <br> `var(--color-rise)` |
| `--control-text` | `var(--color-white)` |
| `--finance-primary` | `var(--px-pine)` |
| `--finance-secondary` | `#577E8A` |
| `--finance-third` | `#AA7147` |
| `--filing-ink` | `var(--finance-secondary)` <br> `var(--finance-third)` <br> `var(--finance-primary)` |

### 차트 조작 도구

[terminal.css](src/styles/terminal.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--control-fill` | `transparent` <br> `var(--control-subtle)` |
| `--control-text` | `var(--px-muted)` <br> `var(--control-ink)` |
| `--control-edge` | `var(--control-active)` |

### 자산과 내역

[status.css](src/styles/status.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--st-paper` | `var(--px-paper,var(--color-bg))` |
| `--st-ink` | `var(--px-ink,var(--color-text))` |
| `--st-muted` | `var(--px-muted)` |
| `--st-line` | `var(--px-rule)` |
| `--st-soft` | `var(--px-soft)` |
| `--section-selected-bg` | `color-mix(in srgb,var(--px-pine) 88%,var(--color-white))` |

### 하루 정산

[day-report.css](src/styles/day-report.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--control-fill` | `var(--px-pine)` <br> `var(--control-paper)` |
| `--control-text` | `var(--scene-text)` <br> `var(--control-ink)` |
| `--control-edge` | `var(--px-line)` <br> `var(--control-border)` |
| `--day-stock` | `var(--color-surface)` |
| `--day-tint` | `var(--color-primary-subtle)` |
| `--day-rule` | `var(--color-border)` |
| `--day-row-rule` | `var(--color-divider)` |
| `--day-edge` | `linear-gradient(#000,#000) bottom / 100% calc(100% - 3px) no-repeat, repeating-linear-gradient(90deg,transparent 0 3px,#000 3px 8px) top / 100% 3px no-repeat` |

### 홈 HUD와 정신력

[home-desk.css](src/styles/home-desk.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--home-switch-bg` | `color-mix(in srgb,var(--scene-accent) 36%,transparent)` <br> `color-mix(in srgb,var(--color-dark-raised) 88%,transparent)` |
| `--home-switch-hover` | `color-mix(in srgb,var(--scene-accent) 56%,transparent)` <br> `var(--color-primary)` |
| `--home-switch-label-bg` | `color-mix(in srgb,var(--scene-accent) 88%,transparent)` <br> `var(--color-dark-raised)` |
| `--home-switch-text` | `var(--color-text)` <br> `var(--scene-text)` |
| `--browser-background` | `var(--home-wall)` <br> `#A7B8A4` |
| `--pov-shadow` | `var(--scene-shadow)` |
| `--pov-hud` | `var(--scene-panel)` |
| `--pov-ivory` | `var(--scene-text)` |
| `--pov-line` | `var(--scene-rule)` |
| `--pov-task-gold` | `var(--scene-task-gold)` <br> `#805820` <br> `Highlight` |
| `--pov-task-ink` | `var(--scene-task-ink)` <br> `#FFF1C9` <br> `HighlightText` |
| `--control-fill` | `var(--scene-accent)` <br> `var(--scene-muted)` <br> `var(--lab-pink)` |
| `--control-text` | `var(--ink)` <br> `var(--lab-edge)` <br> `var(--lab-key-ink)` |
| `--control-edge` | `var(--scene-accent-edge)` <br> `var(--lab-rim)` <br> `#634B50` |
| `--lab-shell` | `#777080` |
| `--lab-trim` | `var(--color-border)` |
| `--lab-rim` | `var(--color-dark-raised)` |
| `--lab-edge` | `var(--color-primary)` |
| `--lab-well` | `var(--color-dark-surface)` |
| `--lab-glow` | `#E4DEEA` |
| `--lab-pink` | `var(--color-attention)` |
| `--lab-paper` | `var(--color-ivory)` |
| `--lab-key-ink` | `#432C37` |
| `--control-focus` | `var(--lab-key-ink)` |
| `--control-shadow` | `inset 1px 1px var(--color-primary-subtle),inset -1px -1px var(--color-border-on-dark),1px 2px var(--lab-rim)` <br> `inset 1px 1px #FBD3D5,inset -1px -2px #BE8096,1px 1px var(--lab-edge)` |
| `--signal` | `#D8D1E1` <br> `var(--lab-pink)` |
| `--track` | `#4C4556` |

### 캐릭터 표정과 회복 화면

[scene-motion.css](src/styles/scene-motion.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--scope-glass` | `#29483E` |
| `--scope-grid` | `#345248` |
| `--control-active` | `var(--lab-pink)` |
| `--control-on-active` | `var(--lab-key-ink)` |
| `--ad-main` | `#D5E5AB` <br> `#ECD6A4` <br> `#CFDEE8` |
| `--ad-ink` | `var(--color-text)` <br> `#563E31` <br> `#2D4558` |
| `--ad-outline` | `#78946C` <br> `#9D6A46` <br> `#618295` |

### 작업장과 음악 목록

[workshop.css](public/rhythm/workshop.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--pine` | `var(--scene-pine)` |
| `--muted` | `var(--color-text-muted)` |
| `--sage` | `var(--scene-accent)` |
| `--scene-accent-ink` | `var(--color-text)` |
| `--control-edge` | `var(--control-border)` |
| `--control-divider` | `var(--color-divider)` |
| `--control-focus` | `var(--color-focus)` |
| `--beat-ink` | `var(--dropdown-text,var(--control-ink))` <br> `var(--dropdown-on-selected,var(--control-on-active))` |
| `--beat-paper` | `var(--dropdown-surface,var(--control-paper))` <br> `var(--dropdown-selected,var(--control-active))` |

### 설비 투자와 2차 하청의 공용 컨트롤

[workshop-press.css](src/ui/rhythm/workshop-press.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--upgrade-panel` | `var(--color-dark-surface)` |
| `--upgrade-rule` | `var(--scene-rule)` |
| `--upgrade-text` | `#FBEFCF` |
| `--upgrade-muted` | `var(--scene-muted)` |
| `--upgrade-accent` | `var(--color-reward)` |
| `--upgrade-bevel` | `#A88A55` |
| `--focus-ring` | `#FAE2A5` |
| `--control-focus` | `var(--focus-ring)` |
| `--control-active` | `var(--upgrade-accent)` |
| `--control-on-active` | `#2C3329` |
| `--control-shadow` | `inset 0 -3px var(--upgrade-bevel)` |

### 2차 하청

[subcontract.css](src/ui/rhythm/subcontract.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--upgrade-accent` | `#B5D7B6` |
| `--upgrade-bevel` | `#78977A` |

### 급여 협상

[salary-negotiation.css](src/styles/salary-negotiation.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--salary-night` | `var(--color-dark-surface)` |
| `--salary-edge` | `#58645C` |
| `--salary-muted` | `var(--color-text-muted-on-dark)` |
| `--salary-ink` | `var(--color-ivory)` |
| `--salary-brass` | `#E2BF80` |
| `--salary-focus` | `#FFD584` |
| `--salary-field` | `#2C3635` |
| `--control-paper` | `var(--salary-field)` |
| `--control-border` | `var(--salary-edge)` |
| `--control-ink` | `var(--salary-ink)` |
| `--control-active` | `var(--salary-brass)` |
| `--control-on-active` | `#342F26` |
| `--focus-ring` | `var(--salary-focus)` |
| `--control-focus` | `var(--focus-ring)` |
| `--control-fill` | `#202929` |
| `--control-edge` | `#637069` |
| `--control-text` | `var(--salary-ink)` |

### 튜토리얼

[field-guide.css](src/styles/field-guide.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--guide-paper` | `var(--color-ivory)` |
| `--guide-ink` | `var(--color-text)` |
| `--guide-muted` | `var(--color-text-muted)` |
| `--guide-green` | `#2E5143` |
| `--guide-rule` | `#B9C1A9` |
| `--guide-night` | `var(--color-night)` |
| `--guide-cream` | `var(--color-on-primary)` |
| `--guide-gold` | `var(--color-reward)` |
| `--guide-border` | `#9AAA91` |
| `--control-fill` | `#EDD294` |
| `--control-text` | `#483921` |
| `--control-edge` | `#A88C50` <br> `var(--guide-border)` |
| `--control-paper` | `var(--color-primary-subtle)` <br> `var(--color-surface)` <br> `var(--color-primary)` |
| `--control-active` | `var(--guide-green)` <br> `var(--guide-gold)` |
| `--control-on-active` | `var(--color-on-primary)` <br> `#263023` |
| `--control-border` | `var(--guide-border)` <br> `#718876` |
| `--control-ink` | `var(--guide-cream)` |
| `--control-focus` | `#FFF6CB` |

### 신문가판대와 기사

[newsroom.css](src/styles/newsroom.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--control-fill` | `var(--control-active)` <br> `var(--scene-panel)` |
| `--control-text` | `var(--control-on-active)` <br> `var(--scene-text)` |
| `--control-edge` | `var(--control-active)` <br> `var(--scene-rule)` |
| `--topic-ink` | `#77433E` <br> `#34536E` <br> `#32574A` <br> `#72502B` |
| `--topic-paper` | `#F2E1D8` <br> `#E2EAF1` <br> `var(--color-primary-subtle)` <br> `#F4E8CC` |
| `--topic-rule` | `#BA968C` <br> `#94A9BC` <br> `#9AAFA0` <br> `#BBA480` |
| `--desk-accent` | `#385347` <br> `#80512C` <br> `#734737` <br> `#365C71` |
| `--stand-filter-paper` | `var(--px-soft)` |
| `--section-selected-text` | `var(--color-on-primary)` |
| `--section-selected-shadow` | `var(--scene-pine)` |
| `--scene-panel` | `var(--color-dark-raised)` |
| `--scene-rule` | `var(--color-border-on-dark)` |
| `--scene-text` | `var(--color-ivory)` |
| `--control-paper` | `var(--stand-filter-paper)` |
| `--control-border` | `var(--scene-rule)` |
| `--control-active` | `var(--control-paper)` |
| `--control-on-active` | `var(--control-ink)` |
| `--mast` | `#385649` <br> `#304B60` <br> `#795740` <br> `#803943` |
| `--paper` | `var(--color-ivory)` <br> `#E7EAE0` <br> `#F0E7D9` |

### 국제 지도

[atlas.css](src/styles/atlas.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--party-color` | `#245887` <br> `#9C3D3B` <br> `#506459` |
| `--control-fill` | `var(--control-active)` <br> `var(--atlas-hover)` <br> `var(--atlas-panel)` |
| `--control-text` | `var(--control-on-active)` <br> `var(--atlas-foam)` |
| `--control-edge` | `var(--control-active)` <br> `var(--atlas-edge)` |
| `--atlas-sea` | `var(--color-primary)` |
| `--atlas-panel` | `var(--color-dark-surface)` |
| `--atlas-hover` | `var(--color-dark-raised)` |
| `--atlas-edge` | `var(--color-border-on-dark)` |
| `--atlas-foam` | `var(--color-primary-subtle)` |
| `--atlas-selected` | `var(--color-primary-subtle)` |
| `--atlas-focus` | `#FFDA92` |
| `--section-selected-bg` | `var(--atlas-selected)` |
| `--section-selected-text` | `var(--atlas-sea)` |
| `--section-selected-shadow` | `var(--atlas-edge)` |
| `--scene-pine` | `var(--atlas-sea)` |
| `--scene-rule` | `var(--atlas-edge)` |
| `--scene-muted` | `var(--atlas-foam)` |
| `--scene-accent` | `var(--atlas-selected)` |
| `--scene-accent-edge` | `var(--atlas-edge)` |
| `--ink` | `var(--atlas-sea)` |
| `--px-pine` | `var(--atlas-hover)` |
| `--focus-ring` | `var(--atlas-focus)` |
| `--control-focus` | `var(--atlas-focus)` <br> `var(--atlas-panel)` |
| `--dropdown-hover` | `var(--atlas-hover)` |
| `--dropdown-selected` | `var(--atlas-selected)` |
| `--dropdown-on-selected` | `var(--atlas-sea)` |
| `--control-active` | `var(--atlas-panel)` |
| `--control-on-active` | `var(--atlas-foam)` |
| `--control-border` | `var(--atlas-edge)` |
| `--px-soft` | `var(--color-primary-subtle)` |

### 선거

[election.css](src/styles/election.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--ballot-paper` | `var(--px-document)` |
| `--ballot-box` | `var(--color-bg)` |
| `--ballot-ink` | `#B33D34` |
| `--control-fill` | `var(--color-primary)` |
| `--control-text` | `var(--scene-text)` |
| `--control-edge` | `var(--scene-rule)` |

### 살굿

[ritual.css](src/styles/ritual.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--ritual-wood` | `#413C39` |
| `--ritual-sky` | `#303C40` |
| `--ritual-shadow` | `#302D2C` |
| `--ritual-rule` | `#796958` |
| `--ritual-ink` | `var(--color-on-primary)` |
| `--ritual-muted` | `#DFD0BB` |
| `--ritual-brass` | `#D7B783` |
| `--ritual-field` | `#594F45` |
| `--section-selected-bg` | `var(--ritual-brass)` |
| `--section-selected-text` | `#282B27` |
| `--section-selected-shadow` | `#937A55` |
| `--control-fill` | `var(--ritual-field)` |
| `--control-text` | `var(--ritual-ink)` |
| `--control-edge` | `var(--ritual-rule)` |
| `--dropdown-hover` | `#423C33` |
| `--dropdown-selected` | `var(--ritual-brass)` |
| `--dropdown-on-selected` | `var(--ritual-shadow)` |
| `--control-active` | `var(--ritual-brass)` |
| `--control-on-active` | `var(--ritual-shadow)` |

### 운세

[fortune.css](src/styles/fortune.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--slot-black` | `var(--color-night)` |
| `--slot-display` | `#EED8A6` |
| `--slot-label` | `#E5D9BD` |
| `--slot-panel` | `var(--color-primary)` |
| `--slot-trim` | `#8B8255` |
| `--slot-shadow` | `var(--color-night)` |
| `--slot-rule` | `var(--color-text-muted)` |
| `--match-paper` | `#F2DCAA` <br> `#F8DFA4` <br> `#F9E1A8` |
| `--match-edge` | `#C39555` <br> `#C18B47` <br> `#C17B50` |
| `--match-light` | `#F4C36B` <br> `#F7CF78` <br> `#FFCE7A` |
| `--control-fill` | `var(--slot-panel)` |
| `--control-text` | `var(--slot-label)` |
| `--control-edge` | `var(--slot-trim)` |
| `--control-active` | `#CAA06C` |
| `--control-on-active` | `#30271D` |
| `--control-ink` | `var(--slot-label)` |
| `--control-muted` | `var(--slot-label)` |
| `--control-paper` | `var(--slot-panel)` |
| `--control-subtle` | `var(--slot-panel)` |
| `--control-border` | `var(--slot-rule)` |

### 친구, 순위와 설정

[friends.css](src/styles/friends.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--office-paper` | `var(--color-bg)` |
| `--office-surface` | `var(--color-white)` |
| `--office-field` | `var(--color-primary-subtle)` |
| `--office-border` | `var(--color-border)` |
| `--office-rule` | `var(--color-divider)` |
| `--office-ink` | `var(--color-text)` |
| `--office-muted` | `var(--color-text-muted)` |
| `--office-steel` | `var(--color-dark-raised)` |
| `--px-ink` | `var(--office-ink)` |
| `--px-muted` | `var(--office-muted)` |
| `--px-quiet` | `var(--office-muted)` |
| `--px-pine` | `var(--office-steel)` |
| `--px-paper` | `var(--office-paper)` |
| `--px-sheet` | `var(--office-surface)` |
| `--px-soft` | `var(--office-field)` |
| `--px-hover` | `var(--office-field)` |
| `--px-line` | `var(--office-border)` |
| `--px-rule` | `var(--office-rule)` |
| `--page` | `var(--office-paper)` |
| `--focus-ring` | `#3B6268` <br> `#FFE1A0` |
| `--control-focus` | `var(--focus-ring)` |
| `--control-ink` | `var(--office-ink)` <br> `#F4E8CC` |
| `--control-muted` | `var(--office-muted)` |
| `--control-paper` | `var(--office-surface)` <br> `#332D24` |
| `--control-subtle` | `var(--office-field)` <br> `#4C4132` |
| `--control-border` | `var(--office-border)` <br> `#857353` |
| `--control-active` | `#485C55` |
| `--control-on-active` | `#F6F5E8` |
| `--portrait-wall` | `#A1B29A` <br> `#B5AFC2` <br> `#B2A48C` <br> `#A7B7AF` |
| `--portrait-floor` | `#637063` <br> `#65574E` <br> `#70654E` <br> `#4F655C` |

### 암시장

[shop.css](src/styles/shop.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--shop-ground` | `var(--color-night)` |
| `--shop-list` | `var(--color-dark-surface)` |
| `--shop-edge` | `var(--color-border-on-dark)` |
| `--shop-rule` | `#494151` |
| `--shop-action` | `var(--color-dark-raised)` |
| `--shop-ink` | `var(--color-on-primary)` |
| `--shop-muted` | `var(--color-text-muted-on-dark)` |
| `--shop-accent` | `#D7C49C` |
| `--control-focus` | `var(--shop-accent)` |
| `--control-fill` | `var(--shop-list)` <br> `var(--shop-action)` |
| `--control-text` | `var(--shop-ink)` |
| `--control-edge` | `var(--shop-edge)` |

### 은행과 환전

[credit.css](src/styles/credit.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--bank-ink` | `var(--color-text)` |
| `--bank-muted` | `var(--px-muted)` |
| `--bank-line` | `#B5BD9D` <br> `var(--loan-line)` |
| `--bank-paper` | `var(--color-ivory)` |
| `--bank-dark` | `var(--color-primary)` <br> `var(--loan-edge)` |
| `--loan-accent` | `#20596A` |
| `--loan-edge` | `#153F4E` |
| `--loan-tint` | `#DEEDF0` |
| `--loan-surface` | `#EEF3EF` |
| `--loan-line` | `#98AFB1` |
| `--loan-shadow` | `#A9BFC2` |
| `--control-border` | `var(--loan-line)` |
| `--control-active` | `var(--loan-accent)` <br> `var(--loan-tint)` |
| `--control-ink` | `var(--loan-edge)` |
| `--control-on-active` | `var(--scene-text)` <br> `var(--loan-edge)` |
| `--control-fill` | `var(--loan-edge)` <br> `var(--loan-tint)` |
| `--control-text` | `var(--scene-text)` |
| `--control-edge` | `var(--loan-line)` |

### 대부 창구

[loan-desk.css](src/styles/loan-desk.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--loan-accent` | `#7E3F40` |
| `--loan-edge` | `#572F33` |
| `--loan-tint` | `#EEDBD2` |
| `--loan-surface` | `#F5E8DA` |
| `--loan-line` | `#C09D8A` |
| `--loan-shadow` | `#C8AB9D` |
| `--desk-ink` | `#402B32` |
| `--control-fill` | `var(--loan-accent)` |
| `--control-text` | `var(--scene-text)` |
| `--control-edge` | `var(--loan-line)` |
| `--control-active` | `#EFD5A9` |
| `--control-on-active` | `#3A2B28` |

### 대출 주사위

[loan-dice.css](src/styles/loan-dice.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--control-fill` | `var(--loan-surface)` |
| `--control-edge` | `var(--loan-line)` |
| `--control-text` | `var(--loan-edge)` |

### 회생 절차

[rehabilitation.css](src/styles/rehabilitation.css)

| 토큰 | 정의된 값 |
| --- | --- |
| `--shop-ground` | `#192E38` |
| `--shop-list` | `var(--loan-edge)` |
| `--shop-edge` | `#7397A3` |
| `--shop-accent` | `var(--loan-tint)` |
| `--rehab-ink` | `#F0F6F8` |
| `--rehab-muted` | `#B7CDD5` |
| `--rehab-edge` | `#4E6C79` |
| `--rehab-highlight` | `#A6D5E5` |
| `--control-active` | `var(--loan-tint)` |
| `--control-on-active` | `var(--loan-edge)` |
| `--control-paper` | `#263F4B` |
| `--control-ink` | `var(--loan-tint)` |
| `--control-border` | `var(--shop-edge)` |
| `--control-focus` | `var(--rehab-highlight)` <br> `var(--loan-edge)` |
| `--focus-ring` | `var(--rehab-highlight)` |
| `--control-edge` | `var(--rehab-highlight)` <br> `var(--rehab-edge)` |
| `--control-fill` | `#293F48` |
| `--control-text` | `var(--rehab-muted)` |

## 캔버스 차트

차트 지표와 차트의 범례는 [plot.mjs](src/game/plot.mjs)의 `colors`를 사용한다. 상승·하락·평균 매수가의 공통 토큰은 화면 UI와 연결되어 있다.

| 토큰 | 값 |
| --- | --- |
| `up` | `#D74B59` · `--color-rise-mark` |
| `down` | `#367BD0` · `--color-fall-mark` |
| `even` | `#879591` |
| `band` | `#3D75A8` |
| `mid` | `#7855A8` |
| `sma` | `#587549` |
| `ema` | `#B04D63` |
| `vwap` | `#24704E` |
| `rsi` | `#794D98` |
| `macd` | `#286997` |
| `signal` | `#985360` |
| `stochK` | `#286997` |
| `stochD` | `#975670` |
| `atr` | `#9A5745` |
| `pctb` | `#4769A4` |
| `bbw` | `#577837` |
| `grid` | `#DCE3E0` |
| `axis` | `#51635F` |
| `mark` | `#685182` |
| `wma` | `#15797C` |
| `dcHi` | `#32704B` |
| `dcMid` | `#687B62` |
| `dcLo` | `#32704B` |
| `kcHi` | `#A04D8E` |
| `kcMid` | `#A27A81` |
| `kcLo` | `#A04D8E` |
| `adx` | `#675480` |
| `plusDI` | `#227A49` |
| `minusDI` | `#A33D63` |
| `mfi` | `#6247A8` |
| `cmf` | `#297A64` |
| `cci` | `#745685` |
| `willr` | `#356D9A` |
| `roc` | `#915473` |
| `livePrice` | `#28322F` |
| `averagePrice` | `#2D68B6` · `--color-fall` |
| `bandFill` | `rgba(90,146,199,.095)` |
| `referenceFill` | `rgba(168,142,196,.062)` |
| `histUp` | `#E58591` |
| `histDown` | `#86B2EB` |
| `timeBand` | `rgba(159,176,205,.105)` |
| `volume` | `rgba(117,130,147,.36)` |

직접 그리는 보조선은 `#4C6F55`, 범위 채우기는 같은 색의 12%를 사용한다. [chart-drawings.mjs](src/game/chart-drawings.mjs)

## 지도 범례와 실행 중 지정되는 색

지도 관계색은 [atlas-data.mjs](src/game/atlas-data.mjs), 지형색은 [atlas-map.mjs](src/game/atlas-map.mjs)에 있다. 지도와 차트에서는 React가 해당 값을 CSS 속성으로 전달한다.

| 토큰 | 값 |
| --- | --- |
| `--edge` · 전체 관계 | `#B4D590` |
| `--edge` · 안보·외교 `alliance` | `#8EA8FF` |
| `--edge` · 교역 `trade` | `#49D3AC` |
| `--edge` · 통상 마찰 `tension` | `#FF927D` |
| `--edge` · 정책 협상 `talk` | `#E6BB70` |
| `--edge` · 정당 협력 `party` | `#D8A0F3` |
| `--edge` · 문화·종교 `culture` | `#77C4E7` |
| `--edge` · 동맹 `allied` | `#84B7FF` |
| `--edge` · 중립 `neutral` | `#F1D16F` |
| `--edge` · 적대 `hostile` | `#FF806D` |
| `--terrain` · 온대 | `#A4B475` |
| `--terrain` · 열대림 | `#60936E` |
| `--terrain` · 초원 | `#B6AA70` |
| `--terrain` · 사막 | `#D8B780` |
| `--terrain` · 침엽수림 | `#799E86` |
| `--terrain` · 툰드라 | `#ADC5B1` |
| `--terrain` · 설원 | `#D9DFC6` |
| `--terrain` · 고산 | `#9C9382` |
| `--swatch` · 차트 범례 | 위 차트 팔레트의 지표색 |

브라우저의 기본 테마 색은 `#101016`이며 작업장의 모바일 배경은 `--browser-background`에서 장면 색을 사용한다. [layout.jsx](src/app/layout.jsx)
