# Соглашения проекта

Правила, выведенные из реальных ошибок этого форка. Каждое — чтобы не
повторить уже случившееся.

> **Перед правкой читайте [`FORK_MAP.md`](FORK_MAP.md)** — там карта: какие файлы
> мы изменили, какие из них пересекаются с обновлениями Иоганна, и как брать его
> фичи точечно, а не слиянием.

## CSS и адаптивная вёрстка

### `!important` требует парного `!important`

Если базовое правило ставит `!important`, то **каждое переопределение для
другого размера экрана обязано ставить свой `!important`** — иначе оно молча
проигрывает каскаду.

Пример из `board.component.scss`:

```scss
:host {
  flex-direction: row !important; // ради горизонтального скролла колонок
}

// ЛОМАЕТСЯ: column проигрывает row !important
:host(.isListLayout) {
  flex-direction: column;
}

// РАБОТАЕТ
:host(.isListLayout) {
  flex-direction: column !important;
}
```

Из-за этой ошибки были три бага подряд: список на ПК не переключался, секции
списка на телефоне вставали в ряд, доска на телефоне уезжала за экран.

### Один компонент — два размера экрана: проверять оба

Вёрстка доски одна для ПК и телефона. Правка под ПК **молча ломает телефон**.
Перед коммитом правки стилей:

```powershell
# E2E_BASE_URL обязателен: по умолчанию конфиг ждёт порт 4242, а dev-сервер
# поднимается на 4200. --workers=1 обязателен: с тремя воркерами dev-сервер
# в watch-режиме не успевает отдать страницу за 30 с и тест падает по таймауту.
$env:E2E_BASE_URL = "http://localhost:4200"
npx playwright test --config e2e/playwright.config.ts `
  e2e/tests/boards/board-layout-contract.spec.ts --workers=1
```

Тест проверяет геометрию (ряд или столбец, горизонтальное переполнение,
доступность последней секции) в обоих режимах на 1440 / 1024 / 768 / 390.

### Не гадать по коду — измерять

При жалобе на вёрстку сначала снять геометрию в браузере
(`dsh-screens/probe-sizes.mjs` или аналогичное), потом править. Шесть неверных
догадок о переключателе вида разбились об один замер
`getBoundingClientRect` и `getComputedStyle`.

### Не выключать проверки при push без причины

`git push --no-verify` допустим, когда сборка проверена, а прогон тестов
невозможен (нет `CHROME_BIN`, неправильный Node). Если обходить проверку
**каждый раз** — она перестаёт существовать.

## Node

Проект требует **v22.23.3** (`.nvmrc`). Системный Node — v26, на нём Angular
падает с `ERR_WORKER_OUT_OF_MEMORY`. Запуск через `fnm`:

```powershell
$nodeDir = "$env:APPDATA\fnm\node-versions\v22.23.3\installation"
$env:PATH = "$nodeDir;" + $env:PATH
$env:NODE_OPTIONS = "--max-old-space-size=6144"
```

## Git

Git достучается до GitHub только с SSL-бэкендом `openssl`: при `schannel`
системный прокси `127.0.0.1:12334` даёт
`schannel: AcquireCredentialsHandle failed: SEC_E_NO_CREDENTIALS (0x8009030e)`.

Настройка хранится локально в репозитории:

```
git config --local http.sslBackend openssl
```

### Симлинки в индексе Windows не показывает — проверять перед push

**Что случилось (2026-12-06).** У `CLAUDE.md` в индексе стоял режим `120000`
(символическая ссылка), а в блобе лежал **весь файл правил на 18 312 байт**,
а не имя цели. На Windows это не видно вообще: `core.symlinks=false`, git
выкладывает блоб обычным файлом, всё работает. На Linux-раннере GitHub
Actions checkout читает запись буквально — «создать ссылку, имя которой равно
содержимому файла» — и падает:

```
Не удалось создать символическую ссылку CLAUDE.md: Слишком длинное имя файла
The process '/usr/bin/git' failed with exit code 1
```

Из-за этого не запускалась **ни одна** сборка Android на форке: падал первый
же шаг `Checkout sources`, за 9 секунд, до `npm i`.

**Проверка перед push** — все симлинки в индексе и их цели:

```powershell
git ls-files -s | Select-String '^120000'
```

Здоровый симлинк имеет крошечный блоб (7-10 байт: имя цели, например
`AGENTS.md`). Если размер блоба большой — это испорченная ссылка, содержимое
угодило в неё вместо цели.

**Проверить размер конкретного файла:**

```powershell
git ls-tree -l HEAD CLAUDE.md    # 120000 + большой размер = ловушка
```

**Починить, не меняя содержимого** (режим `120000` -> `100644`, тот же блоб):

```powershell
git update-index --cacheinfo 100644,<blob-sha>,CLAUDE.md
git commit -m "fix: CLAUDE.md is a regular file, not a symlink"
```

`<blob-sha>` берётся из `git rev-parse HEAD:CLAUDE.md` — он не меняется.
Содержимое файла на диске при этом не трогается.

**Вывод для правил:** любой файл, который читают и Windows, и Linux-CI,
должен быть обычным файлом (`100644`). Ссылки годятся только для коротких
целей вроде `e2e/CLAUDE.md -> AGENTS.md`.

## GitHub Actions на форке

Форк — `github.com/radif5-prog/super-productivity-custom`, upstream —
`johannesjo/super-productivity`. Особенности:

- **Workflow Иоганна `build-android.yml` на форке не работает.** Он рассчитан
  на публикацию релиза: ждёт GitHub Release, льёт в Play `internal` и в
  Play Console (нужны `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` и др.). Плюс его
  `Checkout sources` шёл с `fetch-depth: 0` + `filter: blob:none` и падал на
  симлинке `CLAUDE.md` (см. выше).
- **Для APK использовать `android-debug-fork.yml`** — свой, только сборка и
  артефакт: checkout `fetch-depth: 1`, Node из `.nvmrc`, Java 21, Android SDK
  (`platforms;android-36`, `build-tools;35.0.0`), `npm i`,
  `buildFrontend:prodWeb`, `cap sync android`, `assemblePlayDebug`,
  `upload-artifact`. Запуск: Actions -> «Android debug APK (fork)» ->
  Run workflow -> ветка `master`.
- **Release-вариант APK на форке не соберётся:** `android/app/build.gradle`
  читает подпись из `keystore.jks` (в `.gitignore`) и переменных
  `RELEASE_KEYSTORE_PASSWORD` / `RELEASE_KEYSTORE_ALIAS` / `RELEASE_KEY_PASSWORD`.
  Годится только `assemblePlayDebug`; он подписан одноразовым debug-ключом,
  поэтому установка требует сноса предыдущей версии — **сначала экспорт
  данных** (`Settings -> Sync & backup -> Export`).
- Предупреждения `Node.js 20 устарел` и `setup-java@v4 устарел` — шум
  деприкации экшенов, а не ошибка. Angular собирается на Node из `.nvmrc`.
  Обновлять экшены на `@v5` не обязательно, пока прогон зелёный.

### Push на форк

`pre-push` гоняет `test:affected` и `packages:test` и падает без правильного
Node и `CHROME_BIN`, поэтому push идёт `--no-verify` **после** того, как
проверки прогнаны руками. См. «Не выключать проверки при push без причины».

## Запоминать откаты

Перед крупным откатом создавать страховочную ветку
(`git branch -f <name> HEAD`) и упоминать её в `NEXT_SESSION.md`. Откаченная
работа иначе находится только через `git reflog`.
