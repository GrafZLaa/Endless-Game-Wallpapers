# Naval Voyages — Bismarck / Yamato

Реалистичная сцена в море: Бисмарк (24 и 27 мая 1941), Ямато (7 апреля 1945, Ten-Go), а также H-44 (Hannover) и Satsuma для просмотра и сравнения размеров. Three.js + WebGL2, работает как Windows-приложение, в браузере и как обои Wallpaper Engine.

Скачайте репозиторий целиком (Code → Download ZIP или `git clone`), ничего дополнительно ставить для приложения не нужно.

## Запуск

**Windows-приложение (проще всего):** запустите `NavalVoyages.exe`. Нужен Microsoft Edge WebView2 Runtime (есть в Windows 11 и в обычном Windows 10 с Edge). F11 — полный экран.
Сцена по умолчанию: `NavalVoyages.exe --scene=yamato45` (или `may27`, `may24`, `may24after`).

**В браузере:** установите [Node.js](https://nodejs.org), затем запустите `Play_in_browser.bat` (или `Play_Denmark_Strait.bat`, `Play_Yamato_1945.bat`). Либо вручную: `node server.js 8645` и откройте http://127.0.0.1:8645/?mode=game
Нужен Chrome или Edge с включённым аппаратным ускорением (WebGL2).

**Wallpaper Engine:** положите папку проекта в `...\wallpaper_engine\projects\myprojects\` и выберите её в Wallpaper Engine.

## Управление
Esc — пульт настроек; кнопки внизу — руль, орудия, карта. Свободная камера: ЛКМ — вращение, ПКМ — взгляд, колесо — дистанция. X — свободный полёт (WASD, Q/E, Shift, F — к кораблю). Подробности — в `README_RU.md` и `IMMERSION_UPDATE.md`.

По умолчанию 60 кадров/с (Пульт → Изображение → Частота кадров). Модели — пользовательские (рипы War Thunder и World of Warships), источники и допущения — в `HISTORICAL_NOTES.md`.
