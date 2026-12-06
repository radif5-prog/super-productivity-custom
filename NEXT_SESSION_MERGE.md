# Слияние с v20.2.0 — что известно и с чего начинать заново

Записано 2026-12-06. **Первый заход провалился и откачен** — это не отчёт об
успехе, а карта минного поля, снятая на своих же ошибках.

## Состояние на конец дня

| | |
|---|---|
| `master` | `1f78849111` — **не тронут** |
| `try-v20.2-picks` | `48ccdfa7dd` — откачен к точке «до мержа», чисто |
| `pre-v20.2.0-sync` | `48ccdfa7dd` — страховка |
| `archive-merge-v20.2.0-abandoned` | `042752e609` — **отброшенный мерж сохранён** |
| `wip-merge-v20.2.0-checkpoint` | `06bfbaa866` — сведение до отката |

**Почему откатили:** 58 упавших тестов из 21 172, все из-за
`NG0301: Export of name 'matMenu' not found` в `MainHeaderComponent`.
Причина не в конфликте: шаблон и `.ts` шапки расходятся с `v20.2.0` на
84/5 и 180/313 строк — компонент переписан. Мерж свёл `.ts` по конфликту,
шаблон применился «сам» и остался нашим, а в нём `<mat-menu>`.

## Что выяснено — это главное

1. **Иоганн в шапке сделал 9 строк**: только иконку синка
   (`'sync_ring'` → `'sync_in_progress'`, `isSyncIconSpinning`). Шаблон
   `main-header.component.html` **он не менял вообще**. Значит 58 падений —
   не его код, а наше до-мержевое состояние: в `master` то же самое, просто
   тесты не запускались.
2. **`npm run fork:status`** (новый скрипт) показывает правду:

   ```
   Пересечение      72 (из них уже его версии: 12)
   РЕАЛЬНЫЙ КОНФЛИКТ 60 файлов
   ```

   Крупнейшие расхождения с `v20.2.0`: `features/tasks/task.service.ts`
   **+340 −5**, `core-ui/main-header/main-header.component.ts` **+189 −325**,
   `features/tasks/task-detail-panel/*` (+111 −78 и +222 −137),
   `core-ui/mobile-bottom-nav/*` (+37 −91).
3. **`test:affected` был сломан всё это время** — сравнивал с
   `origin/master`, который в форке равен `HEAD`: 0 файлов, зелёный код.
   Починено в `master` коммитом `e8459e0cac`. Поэтому часть спек не
   запускалась давно.
4. **Он вернул свою реализацию свайпа** `edge-swipe-open.ts` — при мерже она
   подключилась в `magic-side-nav.component.ts`, и работали оба свайпа.
   Владелец решил оставить **только наш** (правый от левого края).
5. **Конфликт файлов ≠ конфликт смысла.** Коммит может не трогать наши файлы
   и всё равно упереться в несуществующий сервис из прошлого релиза
   (`dccbce6589` → `TaskArchiveOrchestratorService` из `6d5bf47be5`, который
   был уже в `v20.1.0`, но к нам не попал). Обновление до `v20.1.0` было
   **частичным**.

## С чего начинать заново

1. `npm run fork:status` — увидеть 60 файлов и их размер в строках.
2. **Начать с шапки, а не с конфликтов.** Взять `.html` и `.ts` из `v20.2.0`
   как эталон и отдельно решить, какие 189 строк шапки нужны форку
   (`FORK_MAP.md`: «скрытие переключателя вида на телефоне, выравнивание»).
   Файл переписан — «свести конфликт» тут не работает, надо переписать заново.
3. То же для `task.service.ts` (+340 строк) — самый тяжёлый файл.
4. Мелкие (i18n, подписи старых коммитов) — в конце.
5. После каждого шага: `npm run quiet -- checkFile <файлы>`.
6. Мерж закрывать только когда `npm run quiet -- test:affected` зелёный.
   **`typecheck` не ловит разъезд шаблона и `.ts`** — доказано сегодня.

## Ловушки (проверено на себе)

- **`Set-Content -Encoding utf8` в PowerShell пишет BOM и обрезает файл**,
  если передать `-Value $list` неверно. Так были испорчены 10 файлов i18n;
  лечится `git checkout HEAD -- src/assets/i18n/<lang>.json`. Для JSON —
  только Node (`fs.readFileSync` → `JSON.parse` → `JSON.stringify` →
  `fs.writeFileSync`).
- **`git reset --hard` стирает незакоммиченные файлы.** Так пропал
  `NEXT_SESSION_MERGE.md` (был закоммичен только в отбрасываемой ветке).
  Восстанавливается: `git show <ветка>:<путь> > <путь>`.
- **`grep` по `_task-base` не находит `@use './task-base'`** — Sass
  отбрасывает подчёркивание в имени. Отсюда ложное «его никто не
  импортирует».
- **Песочница:** git, `npm install`, `typecheck`, `ng`, `test:affected`
  требуют `danger-full-access` (иначе `spawnSync git EPERM`).
- **Node** — только v22.23.3 через `fnm`; системный v26 падает с
  `ERR_WORKER_OUT_OF_MEMORY`.

```powershell
$nodeDir = "$env:APPDATA\fnm\node-versions\v22.23.3\installation"
$env:PATH = "$nodeDir;" + $env:PATH
$env:NODE_OPTIONS = "--max-old-space-size=6144"
$env:CHROME_BIN = "C:\Program Files\Google\Chrome\Application\chrome.exe"
```

## Открытые долги (не связаны с мержем)

- 58 падающих тестов **живут в `master`** — четыре спеки:
  `add-subtask-input.api.spec.ts` (36), `task-title.component.spec.ts` (12),
  `task-detail-panel.component.spec.ts` (12), `history.component.spec.ts` (8).
  Они были красными и до мержа, просто не запускались.
- `src/app/features/tasks/task/_task-base.scss` → в `test:affected` даёт
  «global effect» → полный прогон (1027 с). Причина: `findGlobalEntry`
  не видит `@use` из `task.component.scss:3`, потому что файл называется
  `_task-base.scss`, а в `@use` пишется `'./task-base'`.
- Два фикса Иоганна в `magic-side-nav.component.ts` — `initialFocusTrigger`/
  `initialModeTrigger` и `currentNavigation` — **не возвращены**.
