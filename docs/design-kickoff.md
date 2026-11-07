# Kickoff: продолжение дизайна Olo

Работай в новой ветке от `main`, например `design/lesson-screen`. Vercel деплоит прод из `main`, поэтому не пушь в неё напрямую: только через PR.

## Что уже есть

- **Дизайн-система Olo** (артефакт, приватный): https://claude.ai/artifact/Q7HaFHgTUCQzTJeNRejtXy
  Там `project/README.md` (брендбук: голос, свет, цвет, шрифты, состояния диалога, запреты), `project/tokens.json` (источник правды для токенов), превью 13 компонентов и трёх экранов: StartScreen, SessionScreen, DoneScreen. Прочитай README первым.
- **Код в `apps/web/src/olo/`** (коммит `70a1649`):
  - `tokens.css` — токены, сгенерированы из `tokens.json`. Тема Day по умолчанию, Evening через `data-theme="dark"` на `<html>`.
  - `olo.css` — стили компонентов, все значения через токены.
  - `components/` — Aura, Mascot, TurnStatus, Button, ArticleChoice, WordCard, Progress, HomeworkPhoto, OloLine, ReplyChip, Composer, TopBar, Icon. Экспорт через `index.ts`.
  - `avatar/` — копия Olo из `../avatar-mascot/react-avatar/src`. В `outfits.ts` стоит `@ts-nocheck` (около 75 ошибок строгой индексации в массивах точек).
  - `screens/StartScreen.tsx` — подключён в `App.tsx`, живёт на проде.
- **Референсы** (Mobbin): [Bevel, чат с AI](https://mobbin.com/flows/5f74184d-a9a5-47e6-8692-35116e19bf7c), [Lovi, чат](https://mobbin.com/screens/0b005810-b6a0-43e9-91db-7bf275f2b9d6), [Lovi, главная с размытым пятном](https://mobbin.com/screens/62acd665-8d2c-49d7-9602-de9a51496d5a). От Bevel — фон, размытия, светящийся шар, стеклянный композер. От Lovi — фиолетовый, сиреневые чипы, белые карточки.
- **Доки**: `docs/child_ui_guidelines.md` (правила детского UI), `docs/design_doc_ai_tutor.md` (продукт, стек, CUJ).

## Что делать дальше

1. **Экран урока в приложении.** Заменить `Session` в `App.tsx` на SessionScreen из дизайн-системы. Связать `useVoiceAssistant().state` с `Mascot` `mood` и `TurnStatus`: `listening`, `thinking`, `speaking`; `connecting` и переподключение → `reconnecting`. «Leave» превращается в «Bye» в `TopBar`, логику `leave()` и `continueSession()` сохранить.
2. **Экран «готово»** (DoneScreen): прогресс 3 из 3, Olo в `praise` с `outfit="crown"`, «One more like this» и «Finish for today».
3. **Фото задания.** Передача фото агенту ещё не сделана (`TODO(photo)` в `apps/agent/src/agent.ts`, раздел 6.3 дизайн-дока). Когда появится, передать `onShowHomework` в StartScreen: камера станет главной кнопкой, «Just talk» — второй. В уроке показывать `HomeworkPhoto` со статусами `sending` → `looking` → `ready`, или `blurry`.
4. **Карточки артиклей в уроке.** `ArticleChoice` и `WordCard` сейчас не получают данных от агента. Нужно решить, откуда брать текущее слово и результат попытки (RPC или data-сообщение от агента).

## Решения, которые не пересматриваем без причины

- Одно главное действие на экран, кнопки 56–64 px, «Bye» маленькая в углу.
- Ошибка ребёнка — подсказка (`sun`, лампочка, Olo в `hint`), не красный и не `error`.
- Цвета рода (`der`, `die`, `das`) только на карточках артиклей и в слоте слова.
- Шрифты: Bricolage Grotesque (заголовки), Lexend (текст), Andika (немецкие слова).
- На экране урока нет истории чата, только последняя реплика Olo (`OloLine`).

## Известные хвосты

- Синий `der` и фиолетовая главная кнопка близки по оттенку. Пока разведены правилом: фиолетового на карточках артиклей нет.
- В `index.html` `theme-color` остался тёмным (`#0f172a`), а стартовый экран светлый.
- Полный `pnpm typecheck` падает до любых правок: в `apps/web/node_modules` нет `@types/node`, нужен `pnpm install` на Node 26. Проверка `src` без типов Node: `node_modules/.bin/tsc -p tsconfig.json --types vite/client` из `apps/web`.
- Публикация в артефакт иногда падает с `SSLV3_ALERT_BAD_RECORD_MAC`: отправляй файлы партиями по 3–10 и проверяй список файлов после «outcome unknown».
- Если меняются токены: правь `tokens.json` в артефакте и перегенерируй `apps/web/src/olo/tokens.css` (скрипт генерации не сохранён, формат виден в самом файле).

## Правила работы

- Отвечать по-русски, коротко; для трёх и больше пунктов — коды (F1, A1, Q1).
- Код, комментарии и сообщения коммитов — только на английском. Без строки co-author.
- Делать только то, что попросили.
