# Tasks

## 1. Панель: дата над названием

- [x] 1.1 В `src/app/features/tasks/task-detail-panel/task-detail-panel.component.html` перенести блок `.header-due-date` (строки 29-44) внутрь `<header class="task-title-wrapper">` первым ребёнком перед `<task-title>`; в `task-detail-panel.component.scss` у `.task-title-wrapper` сделать `flex-direction: column` (или `flex-wrap: wrap` с блоком-строкой шириной 100%) и проверить, что компенсирующий `margin-top` из `:host-context(.right-panel)` сохраняет шапку под тайтлбаром. Проверка: `npm run checkFile src/app/features/tasks/task-detail-panel/task-detail-panel.component.html src/app/features/tasks/task-detail-panel/task-detail-panel.component.scss` и ручной прогон, чип визуально выше названия.

- [x] 1.2 Хвост просрочки в чипе считать через `computed` в `task-detail-panel.component.ts` на основе `headerOverdueDays()` + `getDiffInDays`, не добавляя вызовов функций в шаблон; для задачи с `repeatCfgId` без `dueDay` чип показывает `repeatCfgLabel`. Проверка: `task-detail-panel.component.spec.ts` — сценарии «запланировано на сегодня» → `05.12, Сегодня`, «просрочено на 2 дня» → `2д`, «без даты» → чипа нет, «повтор без даты» → метка повтора; `npm run test:file src/app/features/tasks/task-detail-panel/task-detail-panel.component.spec.ts`.

## 2. Панель: одна строка на дату

- [x] 2.1 Удалить блок `.schedule-row`/строку «Запланировано на» (`task-detail-panel.component.html:148-193`) и `scheduleLabelKey()`, предварительно проверив `grep -n "scheduleLabelKey" src/app` что имя не используется вне панели. Проверка: `grep` не находит `scheduleLabelKey`; спека «задача с `dueDay` не содержит строки "Запланировано на"».

- [x] 2.2 Добавить строку дедлайна в панель с полной меткой (`deadlineLabelKey()`) и очисткой `✕` (`removeDeadline`), если её нужно привести к виду `⚑ Дедлайн 13.11`; убедиться, что чип даты и строка дедлайна — разные элементы. Проверка: спека «дедлайн остаётся отдельной строкой» — при `deadlineDay`, отличном от `dueDay`, строка привязана к `deadlineDay`; строка дедлайна читается, кнопка очистки удаляет дедлайн.

## 3. Панель: подзадачи всегда видимы

- [x] 3.1 Убрать `[expanded]="isSubTasksExpanded()"` и обработчики сворачивания у секции подзадач (`task-detail-panel.component.html:46-101`), удалить сигнал `isSubTasksExpanded` и его сброс в `_focusOnTaskIdChange`, сохранив сброс черновика и `onSubTasksAfterExpand()`. Проверка: спеки «у задачи есть подзадачи — строки видны без нажатия», «у задачи нет подзадач — пустой список без ошибок», «переход на другую задачу закрывает черновик»; `npm run test:file ...`.

- [x] 3.2 Проверить навигацию `↑`/`↓`: `itemEls` уменьшился на элемент, порядок остальных сохранён; обновить/добавить тест навигации по видимым элементам. Проверка: тест «ArrowDown/ArrowUp» проходит без пропусков, `npm run typecheck`.

## 4. Строка задачи в списке

- [x] 4.1 Удалить блок подзадач из `src/app/features/tasks/task/task.component.html:331-388` (`toggle-sub-tasks-btn`, `.progress-badge.sub-task-progress-badge`, вложенный `<task-list>`) и метод `toggleSubTaskMode()` из `task.component.ts`, если `grep -n "toggleSubTaskMode" src/app` показывает использование только в этом шаблоне; `subTaskProgress()` сохранить — его будет использовать счётчик в заголовке секции панели. Проверка: `npm run checkFile src/app/features/tasks/task/task.component.html src/app/features/tasks/task/task.component.ts`; тест «строка задачи с подзадачами не содержит кнопки +/-, бейджа 0/1 и строк подзадач».

- [x] 4.2 Убрать бейдж с датой дедлайна из строки (`task.component.html:259-271`), оставив `mat-icon flag` и `[color]`; проверить, что индикатор даты плана (`data-scheduled-date-color`) не затронут. Проверка: спека «просроченный дедлайн — только флажок в состоянии warn, без текстового бейджа»; спека «запланировано на сегодня — индикатор виден без признака просрочки».

- [x] 4.3 Измерить высоту строки на списке 100+ задач до/после: ожидания — задача с подзадачами и без не отличаются больше чем на 4px; зафиксировать в PR. Проверка: тест высоты строки (расхождение ≤ 4px) + ручной скриншот до/после.

## 5. Проверки и долг тестов

- [x] 5.1 Прогнать `npm run quiet -- test:affected` и `npm run checkFile` на всех затронутых файлах; отчёт — в PR. Проверка: зелёные прогоны, перечисление файлов.

- [x] 5.2 Подтвердить, что два спека `title editor sizing (#9641)` красные и на чистом master (`git stash` → прогон → `git stash pop`), зафиксировать как предсуществующий долг в PR/issue, а не регрессию этого изменения. Проверка: вывод прогона на master.

## Workflow follow-up

- `openspec validate ticks-task-panel-parity --strict` без ошибок и предупреждений.
- Архив изменения после ревью PR (`openspec archive ticks-task-panel-parity`), затем конвертация дельт в `openspec/specs/tasks/task-detail-panel/spec.md` и `openspec/specs/tasks/task-list-row/spec.md`.
