# Слияние с v20.2.0 — карта минного поля и как мерж прошёл со второго раза

> **Актуальный список долгов — в [`NEXT_SESSION.md`](NEXT_SESSION.md), раздел
> «Н».** Здесь история и уроки мержа; раздел «Открытые долги» внизу повторяет
> часть `NEXT_SESSION.md` и новым источником истины не является — правку
> сначала вносить туда.

Записано 2026-12-06. **Первый заход провалился и откачен; второй — влит в
`master`.** Это и отчёт о том, как вышло, и карта минного поля, снятая на
своих же ошибках.

## Состояние (актуально)

|                                   |                                                                                                   |
| --------------------------------- | ------------------------------------------------------------------------------------------------- |
| `master`                          | `5e5c2f4d1b`, мерж `508ab954e3` — **v20.2.0 влит**, `merge-base --is-ancestor v20.2.0 master` → 0 |
| `try-v20.2-small-first`           | `5e5c2f4d1b` — рабочая ветка второго захода (= master)                                            |
| `try-v20.2-picks`                 | `48ccdfa7dd` — старый первый заход, откачен                                                       |
| `pre-v20.2.0-sync`                | `48ccdfa7dd` — страховка                                                                          |
| `archive-merge-v20.2.0-abandoned` | `042752e609` — **первый проваленный мерж сохранён**                                               |
| `wip-merge-v20.2.0-checkpoint`    | `06bfbaa866` — сведение до отката                                                                 |

## Как прошёл второй заход

1. Повторный мерж на `try-v20.2-small-first` дал **те же 15 конфликтов**:
   11 механических (`package-lock.json` + 10 файлов `src/assets/i18n/*.json`),
   4 содержательных (`main-header.component.ts`, `mobile-bottom-nav.component.ts`,
   `task-detail-panel.component.ts`, `task-detail-panel.component.spec.ts`).
2. i18n слиты через Node (`JSON.parse` → `JSON.stringify`), наши ключи + его
   ключи, **коллизий 0**. `package-lock` — `--theirs`. main-header — его модель
   иконки синка. `mobile-bottom-nav` — его `_activateSlot(slot)`.
   `task-detail-panel` — объединение импортов.
3. Его `edge-swipe-open.ts` **снова подключился** при мерже (вызов
   `_initEdgeSwipeOpen()` в `magic-side-nav.component.ts`) — вырезан
   повторно. После каждого мержа это делать обязательно, см. `FORK_MAP.md`.
4. Чинились 4 спеки, разъехавшиеся с кодом (не из-за мержа):
   `add-subtask-input` (искал `input`, а элемент стал
   `<textarea class="add-subtask-input e2e-add-subtask-input">`),
   `task-title.component.spec.ts` (inline-редактирование ограничено панелью
   через `closest('task-detail-panel')`, коммит `13427f04c4`),
   `task-detail-panel.component.spec.ts` (2 из #9641: TestBed-хост без
   селектора → обёрнут в `document.createElement('task-detail-panel')`) и
   `mobile-bottom-nav.component.spec.ts` (8 падений — тесты меню панелей,
   которое владелец убрал; блоки 167-271 вырезаны).
5. `main-header.component.spec.ts`, 25 падений `NG0301`: `overrideComponent`
   с `set: { imports: [...] }` **заменяет** imports, а не дополняет.
   Добавлены `MatMenu`, `MatMenuItem`, `MatMenuTrigger`.
6. Влито: `git merge master` **в ветку** (1 конфликт `FORK_MAP.md`), затем
   `git checkout master && git merge --ff-only try-v20.2-small-first`.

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

> **Актуально после второго захода:** это раздел о том, как подходить к
> следующему релизу Иоганна. Для v20.2.0 он уже пройден целиком.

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
7. **Сливать каждый релиз, не копить.** Пересечение росло 41 (−>72) файлов
   от `v20.1.0` к `v20.2.0` — именно потому, что `v20.1.0` к нам попал
   частично.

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

## Открытые долги

- ~~58 падающих тестов в `master`~~ — **закрыто**: четыре спеки починены
  (см. «Как прошёл второй заход», пп. 4-5), плюс `history.component.spec.ts` и
  `task.service.spec.ts` закреплены на локаль `en-GB` и `isSkipToggle: false`
  коммитом `837ce1de9f`.
- ~~`board.component.spec.ts` — 3 падения `NG0201 No provider for _Store`~~ —
  **закрыто**: тест «shows rows on phones» проверял `isListLayout()` на узком
  экране, а с `v20.2.0` layout берётся из **числа колонок** доски
  (`board.component.ts:127`: `computed(() => this.boardCfg().cols <= 1)`), не
  из ширины окна. Тест переписан: `isListLayout()` на широком экране (ложь) +
  отдельный тест «keeps the stored columns»; поведение на телефоне
  проверяется E2E `e2e/tests/boards/board-layout-contract.spec.ts`. Урок:
  **юнит-тест не может подменить `LayoutService` — компонент инжектит его сам**,
  подмена проверяет заглушку.
- `src/app/features/tasks/task/_task-base.scss` → в `test:affected` даёт
  «global effect» → полный прогон (1027 с). Причина: `findGlobalEntry`
  не видит `@use` из `task.component.scss:3`, потому что файл называется
  `_task-base.scss`, а в `@use` пишется `'./task-base'`.
- Два фикса Иоганна в `magic-side-nav.component.ts` — `initialFocusTrigger`/
  `initialModeTrigger` и `currentNavigation` — **не возвращены**.
- Два спека `title editor sizing (#9641)` в
  `task-detail-panel.component.spec.ts` — падают и на чистом `master`.
- `CHROME_BIN` не прописан постоянно (нужен для karma):
  `C:\Program Files\Google\Chrome\Application\chrome.exe`.
- PR в upstream не оформлен. Коммиты запушены на форк 2026-12-06
  (`origin/master` = `3b61ad7958`).
