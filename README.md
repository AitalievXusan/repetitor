# Repetitor

SaaS-репетитор по немецкому: уровни A0–C2, тарифы Free и Pro, AI на Gemini 3.5 Flash-Lite, подписка через Dodo Payments в демо-режиме, админка. Полное описание продукта лежит в [SPEC.md](SPEC.md).

## Запуск

Нужны Node 22+ и Postgres (подойдёт бесплатный Neon).

```bash
npm install
cp .env.example .env.local   # впишите DATABASE_URL
npm run db:setup             # таблицы и уроки
npm run dev
```

`npm run db:setup` печатает **код владельца**. Зарегистрируйтесь на сайте, откройте `/admin/claim` и введите код: ваш аккаунт станет администратором. Код одноразовый, новый появляется при каждой сборке, пока администратора нет. На Vercel он виден в Build Logs.

## Деплой на Vercel

Сборка сама применяет миграции и загружает уроки (`npm run build`). Обязательна только `DATABASE_URL`. Остальные переменные включают AI, оплату и почту, их список в `.env.example`. После добавления переменной нужен Redeploy.

**Dodo Payments.** В тестовом режиме создайте продукт-подписку «Repetitor Pro» за $20 в месяц, возьмите API-ключ и добавьте webhook `https://<домен>/api/webhooks/dodo` с событиями `subscription.*` и `refund.succeeded`. Настоящие платежи не включатся, пока не заданы сразу `DODO_PAYMENTS_ENVIRONMENT=live_mode` и `ALLOW_LIVE_PAYMENTS=true`.

## Где что лежит

| Папка | Что внутри |
|---|---|
| `content/` | Уроки простым текстом. `npm run content:check` проверяет ключи и формат |
| `src/app/(app)` | Кабинет ученика |
| `src/app/admin` | Админка |
| `src/app/api` | API |
| `src/server` | Тарифы, время, проверка ответов, AI, оплата |
| `src/i18n/ru` | Все тексты сайта и кабинета |
| `design/posters` | Исходники афиш. `npm run posters` снимает их в `public/posters` |
| `tests/` | Критерии приёмки из SPEC. Нужна отдельная база: `TEST_DATABASE_URL=... npm test` |

Урок, исправленный в админке, больше не перезаписывается из файлов.

## Чем отличается от SPEC

- В проекте 30 уроков, по пять на уровень от A0 до C1. Уроков C2 нет по решению владельца: на этом уровне работают чат, квизы и задачи. Тексты B2 и C1 короче, чем в SPEC.
- Квиз дня и тест на уровень собираются из вопросов уроков. Отдельного банка заданий нет.
- Урок считается пройденным, когда квиз сдан на 60%.
- Аудио записано заранее открытыми голосами Piper (thorsten, kerstin), а не Gemini TTS. Ответ в голосовом разговоре читает голос браузера.
- Email подтверждается, только если подключена почта (`RESEND_API_KEY`).
- Без `GEMINI_API_KEY` сайт на Vercel пробует AI Gateway вашего аккаунта.

## Лицензии

Шрифты Roboto Flex, Commissioner и Oi: SIL Open Font License, тексты в `public/fonts`. Голоса Piper `de_DE-thorsten-high` и `de_DE-kerstin-low`: CC0.
