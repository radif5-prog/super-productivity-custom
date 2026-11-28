# Соглашения проекта

Правила, выведенные из реальных ошибок этого форка. Каждое — чтобы не
повторить уже случившееся.

## CSS и адаптивная вёрстка

### `!important` требует парного `!important`

Если базовое правило ставит `!important`, то **каждое переопределение для
другого размера экрана обязано ставить свой `!important`** — иначе оно молча
проигрывает каскаду.

Пример из `board.component.scss`:

```scss
:host {
  flex-direction: row !important;   // ради горизонтального скролла колонок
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
npx playwright test --config e2e/playwright.config.ts e2e/tests/boards/board-layout-contract.spec.ts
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

## Запоминать откаты

Перед крупным откатом создавать страховочную ветку
(`git branch -f <name> HEAD`) и упоминать её в `NEXT_SESSION.md`. Откаченная
работа иначе находится только через `git reflog`.
