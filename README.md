# Gulyai Mini App
React / Vite, предыдущее развёртывание Vercel сохраняется.
npm ci
npm run build
npm run lint
Вход через Telegram требует подписанного initData и обновлённого backend.
Полная инструкция обновления: UPGRADE_RU.md.

Мобильный браузерный smoke-тест: npm run build, затем python tests/test_ui.py при установленном Playwright и Chromium (CHROME_BIN при необходимости). Тест подменяет все внешние запросы.
