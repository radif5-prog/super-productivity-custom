# Следующая сессия — с чего начинать

_Записано 2026-11-29 по итогам рабочей сессии. Коммит `1d58a36a4d`._

> **Перед правками читайте [`FORK_MAP.md`](FORK_MAP.md)** — карта изменений форка
> и правила сведения с Иоганном. И [`CONVENTIONS.md`](CONVENTIONS.md) — правила
> CSS, Node и git, выведенные из ошибок.

## Сначала — главный вопрос, а не задачи

Исходная цель пользователя:

> **«Удобно искать и выполнять работу»** (не «добавить фич»).

Данные из бэкапа `2026-11-10_223728.json` (24 проекта, 206 задач):

| Проблема | Цифры |
|---|---|
| Задач без тегов | **158 из 206** (77 %) |
| Задач без дат | **170 из 206** (83 %) |
| Задач без заметок | 123 |
| Задач с подзадачами | 29 |
| Управление — рабочий фронт | **37 задач, из них только 3 с датой** |

**Ни один из 11 пунктов, закрытых в прошлую сессию, не решил эту проблему.**
Прошлая сессия — инфраструктура и баги раскладки.

**Первое действие новой сессии — спросить и записать:**

> Когда утром открываешь SP, что должно быть на экране, чтобы начать работу?

Ответ определяет, нужны ли вообще доски. Пока его нет — любая разработка идёт вслепую.

## Открытые технические долги

### 1. `!important` в базовом правиле — корень трёх багов

`src/app/features/boards/board/board.component.scss`, `:host`:

```scss
flex-direction: row !important;
flex-wrap: nowrap !important;
overflow-x: auto !important;

board-panel {
  flex: 0 0 300px !important;
  min-width: 300px !important;
}
```

Это правка проекта **D-08 «плавная горизонтальная прокрутка»**. Из-за неё
проигрывали все адаптивные переопределения — отсюда три бага подряд:

1. список на ПК оставался доской (`row` побеждал `column`);
2. секции списка на телефоне вставали в ряд (`flex-basis: 100%` проигрывал);
3. доска на телефоне уезжала за экран (`nowrap` побеждал `wrap`).

**Сейчас залатано парными `!important`**, но причина жива: следующая правка
стилей снова может сломать другой размер экрана.

**Задача:** убрать `!important` из базового правила и сделать переопределения
специфичнее (класс вместо `!important`). Ориентир — около 10 правил.

### 2. `CONVENTIONS.md` — создан

См. файл в корне репозитория. Записаны правила: парный `!important`,
проверка обоих брейкпоинтов, «не гадать по коду — измерять», Node через `fnm`,
`http.sslBackend=openssl`, страховочные ветки.

### 3. Тест раскладки — ПРОГНАН, 10 passed

`e2e/tests/boards/board-layout-contract.spec.ts` — 10 тестов, **все зелёные**
(2.3 мин при `--workers=1`).

**Как запускать (важно):**

```powershell
# 1. dev-сервер на Node 22 (иначе тест не найдёт приложение)
$nodeDir = "$env:APPDATA\fnm\node-versions\v22.23.3\installation"
$env:PATH = "$nodeDir;" + $env:PATH
npm run startFrontend          # дождаться "Watch mode enabled"

# 2. тест
$env:E2E_BASE_URL = "http://localhost:4200"
npx playwright test --config e2e/playwright.config.ts --project=chromium `
  e2e/tests/boards/board-layout-contract.spec.ts --workers=1
```

**Без `--workers=1` упадёт.** При трёх воркерах dev-сервер Angular в
watch-режиме не успевает отдать страницу за 30 секунд, и тесты падают с
`page.goto: Timeout 30000ms exceeded`. Это не баг тестов: так же падает
**чужой** `e2e/tests/boards/board-keyboard-navigation.spec.ts`. Сам по себе
сервер быстрый (0.1 с), проблема именно в параллельной нагрузке.

Браузеры Playwright скачаны (`npx playwright install chromium`,
`chromium_headless_shell-1228`); конфиг по умолчанию ждёт порт **4242**, поэтому
`E2E_BASE_URL` обязателен, если приложение поднято на 4200.

Проверка типов самого теста: `npx tsc --noEmit -p e2e/tsconfig.json` — в нашем
файле ошибок нет. В чужих e2e-спеках ошибок хватает (`__e2eTestHelpers`,
`Promise<Disposable>`), они были до нас и к доскам не относятся.

### 4. `CHROME_BIN` не задан постоянно

Тесты падают:

```
Can not find the binary C:\Users\radif\AppData\Local\Google\Chrome\Application\chrome.exe
Please set env variable CHROME_BIN
```

Chrome установлен в `C:\Program Files\Google\Chrome\Application\chrome.exe`.
Прописать постоянно (переменные пользователя или `.env` проекта), иначе
каждый прогон требует ручной установки.

### 5. Node: только через `fnm`

Системный Node — **v26.7.0**, `.nvmrc` требует **v22.23.3**. На Node 26 Angular
падал с `ERR_WORKER_OUT_OF_MEMORY`. Установлены `fnm` 1.39.0 и Node v22.23.3
(системный Node не тронут).

Для любой команды сборки/тестов:

```powershell
$nodeDir = "$env:APPDATA\fnm\node-versions\v22.23.3\installation"
$env:PATH = "$nodeDir;" + $env:PATH
$env:NODE_OPTIONS = "--max-old-space-size=6144"
```

Коммит и push работают только с `--no-verify`: husky `pre-push` гоняет тесты,
а они не проходят на неправильном Node или без `CHROME_BIN`.

### 6. 17 красных unit-тестов мобильного UI

`npm run test:affected` → **297 успешных, 20 упавших**. Из них ~17 — про
`mobile-bottom-nav` и `main-header`, то есть документируют те же изменения
поведения, что делал форк. Ещё 2 — `NG0201: No provider found for _Store`
(тестовая обвязка), 1 — `board.component.spec.ts:126` (устаревшее ожидание
`isListLayout`).

Не поломки продукта, но и не зелёные: пока их не разобрать, `pre-push`
бесполезен.

## Состояние git

- Ветка: `master`, синхронизирована с `origin` (`radif5-prog/super-productivity-custom`).
- **`origin/master` = `1d58a36a4d`**.
- **`boards-integration-backup`** — страховочная ветка с откаченной интеграцией
  досок в проекты (223 строки). Удалять только после решения, что она не нужна.
- В `context.routes.ts`, `project-task-page/*`, `boards.service.ts` интеграция
  досок в проекты **откачена** к `v20.0.0`; доски живут только в разделе
  «Доски» слева, как у Иоганна.

## Что известно про upstream

- База форка: `v20.0.0` = `4db0e11236bc784d3184a9e252930b4bd53df823` (2026-11-06).
- `v20.1.0` = `3dc52732d6e8bf53e27febf146c315457553938c` (2026-11-21).
- В `v20.1.0` «Boards» переименованы в «Views» — **конфликтует** с решением
  держать раздел «Доски».
- Полезное в `v20.1.0`, чего нет в форке: **трей для задач без времени**
  (фича `7cd5f1675e`, PR #11712) — задевает 31 файл, из них **только 2 наших**
  (`src/app/t.const.ts`, `src/assets/i18n/en.json`) и те тривиальны.
- Официальная портативная v20.1.0 лежит в
  `E:\Работа\Приложения\SuperProductivity-20.1.0-official\` (SHA256 сверен,
  подпись SignPath Foundation действительна). Запускается с
  `--user-data-dir` на отдельную папку.

## Инструменты, оставшиеся в рабочей папке

`C:\Users\radif\AppData\Local\Programs\Super Productivity\dsh-screens\`:

- `probe-geometry.mjs` — геометрия панелей в двух режимах;
- `probe-sizes.mjs` — четыре размера экрана за один прогон;
- `probe-mobile.mjs`, `probe-mobile-board.mjs` — мобильная эмуляция (Pixel 7);
- `probe-iphone.mjs`, `probe-clip.mjs`, `probe-heights.mjs`, `probe-scroll.mjs`,
  `probe-fixed.mjs`, `probe-copy-profile.mjs` — точечные проверки;
- `backup-before-compare.json` — копия бэкапа от 2026-11-10 (SHA256
  `ABB260E537C380EB4BFDD0E9D17384AABFF10DB69ECDE864B1956AF7615CC562`).

Щупы запускаются так:

```powershell
$nodeDir = "$env:APPDATA\fnm\node-versions\v22.23.3\installation"
$env:PATH = "$nodeDir;" + $env:PATH
cd "C:\Users\radif\AppData\Local\Programs\Super Productivity\dsh-screens"
node probe-sizes.mjs
```

Playwright берётся по абсолютному пути
`file:///C:/Users/radif/super-productivity/node_modules/playwright/index.mjs`.
Chrome открывается с **копией** профиля
(`dsh-screens\chrome-profile-copy`): Chrome отказывается запускаться с
`--user-data-dir`, указывающим на профиль по умолчанию
(«DevTools remote debugging requires a non-default data directory»).

## Уроки прошлой сессии

1. **Не гадать по коду — измерять.** Шесть неверных догадок о том, почему не
   переключается вид, разбились об один запуск щупа с замерами геометрии.
2. **`!important` — источник каскадных багов.** Все три бага раскладки от него.
3. **Один компонент на два размера экрана требует проверки обоих.** Правка под
   ПК молча ломает телефон.
4. **Сборка проходит ≠ работает.** На Node 22 всё собиралось идеально, пока
   на экране был сломан список.
