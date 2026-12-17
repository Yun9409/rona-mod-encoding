# rona-mod-encoding (`언어 복구` 독립 OTA 모듈)

RONA AI의 `encoding-fix` 슬롯 오버라이드 독립 모듈입니다. 본체 코드 직접 import 없이 오직 `window.rona.fs` · `window.rona.encoding` 브릿지로만 동작합니다.

- **Slot / Mode:** `"mode": "slot-override"`, `"slot": "encoding-fix"`
- **Build `.zip`:** `npm install && npm run build:zip` → `release/rona-mod-encoding-v1.0.0.zip`
- **CI Release:** `v*` 태그 푸시 시 `.github/workflows/release-module.yml`이 단독 `.zip`을 빌드해 GitHub Release에 게시합니다.
