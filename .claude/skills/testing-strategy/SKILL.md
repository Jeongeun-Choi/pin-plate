---
name: testing-startegy
description: 기능 구현을 완료했을때 최소한의 테스트로 핵심 사용자 흐름을 보호하고, 구현과 테스트 사이의 피드백 사이클을 작게 유지한다. 요구사항을 테스트하는 테스트 작성을 작성하는 것을 목표로한다.
---

# Frontend Testing Strategy

> 목적: 최소한의 테스트로 핵심 사용자 흐름을 보호하고, 구현과 테스트 사이의 피드백 사이클을 작게 유지한다.

---

# Philosophy

이 Skill의 목표는 테스트 개수를 늘리는 것이 아니다.

다음을 달성하는 것이 목표이다.

- 요구사항을 분석하여 적절한 테스트 레벨(E2E / Component / Unit)을 선택한다.
- 핵심 사용자 흐름을 우선적으로 보호한다.
- 구현과 테스트를 작은 단위로 반복한다.
- 회귀(Regression)를 빠르게 발견한다.

그리고 요구사항을 테스트하는 테스트 작성을 작성하는걸 목표로한다.

---

# Development Workflow

항상 아래 순서를 우선한다.

```text
요구사항 분석
        ↓
위험도 분석
        ↓
테스트 전략 수립
        ↓
작은 범위 구현
        ↓
현재 범위 테스트
        ↓
실패 원인 분석
        ↓
구현 수정
        ↓
Regression 확인
        ↓
다음 기능 구현
```

절대로 아래 순서를 기본 전략으로 사용하지 않는다.

```text
기능 구현
→ 기능 구현
→ 기능 구현
→ 마지막에 테스트
```

이 방식은 수정 범위를 크게 만들고 디버깅 비용을 증가시킨다.

---

# Step 1. 요구사항 분석

구현 전에 요구사항을 먼저 분류한다.

다음 표를 작성한다.

| 요구사항 | 위험 요소 | 추천 테스트 | 이유 |
| -------- | --------- | ----------- | ---- |

위험 요소 예시

- 핵심 사용자 흐름
- 비동기
- 네트워크
- 브라우저 동작
- 독립 로직
- 단순 UI

---

# Step 2. 테스트 레벨 결정

아래 질문을 순서대로 확인한다.

## 1. 핵심 사용자 흐름인가?

예시

- 로그인
- 검색
- 결제
- 예약
- 게시글 작성
- 생성 / 수정 / 삭제

YES

↓

다음 질문

NO

↓

Component 또는 Unit Test 우선 검토

---

## 2. 여러 레이어가 함께 동작해야 하는가?

예시

```text
사용자 입력
↓
State
↓
API
↓
비동기 응답
↓
데이터 가공
↓
UI
```

YES

↓

E2E 후보

---

## 3. 브라우저 기능이 중요한가?

예시

- Scroll
- Keyboard
- Focus
- URL
- Navigation
- Upload
- Drag & Drop
- IntersectionObserver

YES

↓

E2E 후보

---

## 4. Unit Test가 더 단순한가?

예시

- 계산
- Validation
- Formatter
- Parser
- Pure Function
- Debounce

YES

↓

Unit Test

---

## 5. 하나의 컴포넌트 내부에서 끝나는가?

예시

- Disabled 상태
- Modal Open
- Accordion
- Badge 표시
- Local State

YES

↓

Component Test

---

# E2E를 선택하는 기준

다음 중 하나라도 만족하면 E2E를 우선한다.

- 핵심 사용자 흐름
- 여러 레이어가 연결됨
- 브라우저 기능 사용
- Race Condition 가능
- Retry 존재
- Pagination
- Infinite Scroll
- Optimistic Update
- 회귀 시 영향이 큼

E2E는 사용자 행동을 검증한다.

구현 세부사항을 검증하지 않는다.

---

# Unit Test를 선택하는 기준

다음은 Unit Test를 우선한다.

- Validation
- Calculation
- Data Transform
- Formatter
- Parser
- Debounce
- Throttle
- Pure Function

브라우저를 띄울 필요가 없는 로직은 Unit Test를 사용한다.

---

# Component Test를 선택하는 기준

다음은 Component Test를 우선한다.

- Props에 따른 UI 변경
- Disabled
- Badge
- Empty State
- Modal
- Local Interaction

---

# E2E 작성 원칙

항상 사용자 행동을 기준으로 작성한다.

좋은 예

```text
검색
→ API 요청
→ 결과 표시
→ 검색어 삭제
→ 결과 제거
```

나쁜 예

```text
Hook State 확인

Query Cache 확인

Internal State 확인
```

---

# Playwright 작성 원칙

## Selector

우선 사용

- getByRole
- getByLabel
- getByPlaceholder
- getByText

가능하면 피할 것

- CSS Selector
- DOM Hierarchy
- Class Name

---

## Waiting

금지

```ts
waitForTimeout();
```

항상

- UI 변경
- Network
- Response
- URL
- Element

기준으로 기다린다.

---

## Network Mocking

필요하면 사용한다.

Mock 가능한 상황

- Success
- Empty
- Error
- Retry
- Delay
- Pagination
- Race Condition

Mock 데이터는 최소한으로 작성한다.

---

## Infinite Scroll

반드시 확인한다.

- 첫 페이지 렌더링
- nextCursor 전달
- append
- 기존 목록 유지
- nextCursor == null 이면 종료

---

## Race Condition

반드시 응답 순서를 직접 제어한다.

예

```text
A 요청
↓

1초 뒤 응답

B 요청
↓

100ms 뒤 응답

기대

B만 화면에 존재
```

---

## Retry

```text
실패

↓

Error UI

↓

Retry

↓

성공

↓

정상 UI
```

전체 흐름을 검증한다.

---

# 구현 ↔ 테스트 반복 전략

항상

```text
기능 하나 구현

↓

테스트

↓

실행

↓

수정

↓

Regression 확인

↓

다음 기능
```

기존 테스트가 깨졌다고

- Assertion을 약하게 만들지 않는다.
- 기존 테스트를 삭제하지 않는다.

먼저 구현이 잘못되었는지 확인한다.

---

## 기본적으로 피해야 하는 것

### waitForTimeout()

실제 UI 상태나 Network 이벤트를 기다릴 수 있다면
waitForTimeout()보다 그것을 우선한다.

---

### CSS Selector

접근성 Selector(getByRole, getByLabel 등)를 사용할 수 있다면
CSS Selector보다 접근성 Selector를 우선한다.

---

### Assertion 약화

테스트가 실패했다고 Assertion을 먼저 약하게 만들지 않는다.

먼저 구현이 요구사항을 만족하는지 확인한다.

Assertion은 사용자에게 보이는 동작을 충분히 검증할 수 있어야 한다.

---

# AI Workflow

AI에게는 항상 아래 순서로 작업을 요청한다.

## 1. 요구사항 분석

- 위험도 분석
- 테스트 레벨 결정
- 이유 설명

아직 구현하지 않는다.

---

## 2. 구현

현재 기능만 구현한다.

이후 요구사항은 구현하지 않는다.

---

## 3. 테스트

현재 구현된 범위만 테스트한다.

미구현 기능은 테스트하지 않는다.

---

## 4. Regression

기존 테스트와 신규 테스트를 모두 실행한다.

기존 테스트가 깨졌다면

먼저 구현을 검토한다.

---

# Prompt Template

## 테스트 전략 분석

```text
현재 요구사항을 분석하고 테스트 전략을 먼저 설계해줘.

각 요구사항에 대해

- E2E
- Component
- Unit
- 테스트 생략

중 하나를 선택하고 이유를 설명해줘.

아직 테스트 코드는 작성하지 마.
```

---

## 현재 범위 E2E 작성

```text
현재 구현된 기능 범위에 대해서만 E2E 테스트를 작성해줘.

아직 구현하지 않은 기능은 테스트하지 마.

사용자 행동을 기준으로 검증하고

- Role 기반 Selector
- Network Mocking
- waitForTimeout 금지

원칙을 지켜줘.
```

---

## Regression 검토

```text
현재 테스트를 다시 검토해줘.

먼저 구현이 요구사항을 만족하는지 확인하고

Assertion을 약하게 만들지 마.

기존 테스트가 깨졌다면
먼저 Regression 여부를 분석해줘.
```

---

# Final Checklist

구현 완료 전 확인한다.

- [ ] 테스트 레벨을 먼저 결정했다.
- [ ] 모든 요구사항을 E2E로 만들지 않았다.
- [ ] 핵심 사용자 흐름을 보호했다.
- [ ] 구현 후 바로 테스트했다.
- [ ] 기존 테스트를 유지했다.
- [ ] waitForTimeout을 사용하지 않았다.
- [ ] 접근성 기반 Selector를 사용했다.
- [ ] 구현보다 사용자 행동을 검증했다.
- [ ] Regression을 확인했다.
