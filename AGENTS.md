# By Appointment Only

- Не изменяйте, не переименовывайте и не удаляйте `.github/workflows/hexlet-check.yml`. Имя репозитория тоже сохраните: интеграция Hexlet зависит от обоих имён. Правки CI проекта вносите в `.github/workflows/check.yml`.
- Источник продуктовых требований — [README.md](./README.md).

## Команды из корня репозитория

- После клонирования выполните `mise trust`, `mise install --locked`, затем `mise run deps` (`npm ci` в `frontend/`). Разовые команды запускайте через `mise exec -- …`, чтобы использовать закреплённые версии инструментов.
- `mise run check` запускает те же проверки, что и CI. По отдельности: `mise run lint:go` (включает gofmt), `mise run lint:web`, `mise run typecheck` (Vue, конфигурация Vite и тесты).
- Все коммиты проекта должны соответствовать Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `test:` и т. д.). Установите Git-хуки для текущего клона: `mise exec -- hk install --mise`. `commit-msg` проверяет формат сообщения, а `pre-commit` запускает только lint и typecheck.
- `mise daemons start` запускает Vite на порту `5173` и Go-сервер с собранным frontend на `8080`. Если изменения видны только на `5173`, выполните `mise daemons restart server`: команда пересоберёт Go-бинарник и `frontend/dist/`. Остановка обоих процессов — `mise daemons stop`.

## Smoke test

- `mise run test` собирает frontend и Go-бинарник перед запуском Go-тестов и Vitest. Для запуска только HTTP smoke test: `mise run build && mise exec -- npm --prefix frontend test -- tests/smoke.test.ts`. Запускать dev daemons не требуется.
- Тест запускает `./build/server` из корня репозитория, чтобы сервер нашёл `frontend/dist` по относительному пути. Порт, назначенный ОС, тест читает из **первой строки stdout** (`Listening on http://127.0.0.1:<port>`), затем проверяет HTML title `By Appointment Only`. При изменении этой строки или заголовка страницы обновите тест.

## Agent skills

### Issue tracker

Задачи и спецификации ведём в GitHub Issues. См. [правила работы с трекером](docs/agents/issue-tracker.md).

### Triage labels

При разборе задач используйте [таблицу меток](docs/agents/triage-labels.md).

### Domain docs

У сервиса бронирования один предметный контекст. См. [правила работы с глоссарием и архитектурными решениями](docs/agents/domain.md).
