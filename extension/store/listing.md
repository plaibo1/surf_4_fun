# Surf 4 Fun — горячая клавиша микрофона

Материалы для [кабинета издателя Chrome Web Store](https://chrome.google.com/webstore/devconsole) · версия 1.1.0.

## Карточка расширения

Название и краткое описание берутся из `manifest.json`. Язык — русский. Категория — Communication (Общение). Домашняя страница — [Surf 4 Fun](https://jamalvoice.mooo.com/).

### Подробное описание

```text
Включайте и выключайте микрофон в Surf 4 Fun, оставаясь в игре или в другом приложении. Глобальная горячая клавиша работает, пока Chrome запущен и вы подключены к одной голосовой комнате.

1. Откройте jamalvoice.mooo.com и войдите в комнату. Если комната была открыта во время установки, обновите вкладку.
2. Откройте расширение. Нажмите на микрофон или на любую клавишу в окне, чтобы переключить микрофон. Кнопка «Изменить» открывает настройки сочетаний.
3. Перейдите в игру и нажмите сочетание. Сигнал вниз означает, что микрофон выключен, вверх — включён.

По умолчанию используется Ctrl+Shift+1, на Mac — Command+Shift+1. Чтобы сменить сочетание, в настройках Chrome найдите строку «Микрофон Surf 4 Fun — вкл. / выкл.». Выберите «В Chrome», нажмите карандаш, введите сочетание и выйдите из поля. Затем выберите «Глобально». Строка «Активировать расширение» только открывает окно расширения.

В настройках расширения откройте «Проверка хоткея». Оставьте вкладку открытой, перейдите в другое приложение, нажмите сочетание и вернитесь к проверке. Вы увидите, дошла ли команда от Chrome. ChromeOS не поддерживает глобальные команды.

Во время проверки микрофона и тотального мута сочетание заблокировано. Если вы вошли в несколько комнат, выйдите из лишних, чтобы случайно не включить микрофон в другой вкладке.

Расширение работает только на jamalvoice.mooo.com. В активной комнате и в собственном интерфейсе оно дополнительно сверяет нажатые клавиши с назначенным сочетанием. Вводимый текст не читается, нажатия не записываются. Доступ к микрофону нужен только сайту.
```

### Изображения и распространение

- Загрузите [иконку PNG 128 × 128](../chrome/icons/128.png) и [снимок страницы расширения 1280 × 800](shortcut-1280x800.png). Снимок сделан на macOS. [Требования к изображениям](https://developer.chrome.com/docs/webstore/images).
- Для распространения среди друзей подойдёт [Unlisted](https://developer.chrome.com/docs/webstore/cws-dashboard-distribution). Установить расширение сможет любой человек с прямой ссылкой.
- Политика ссылается на [встроенную поддержку магазина](https://developer.chrome.com/docs/webstore/support-users/). Проверьте **Publisher → Settings → Item support → Visibility**. Эта настройка действует на все расширения издателя. Если используете другую поддержку, замените способ связи в политике перед выпуском.

## Конфиденциальность

Перед отправкой разместите на сайте версию с поддержкой расширения и проверьте, что по [ссылке на политику](https://jamalvoice.mooo.com/extension-privacy.html) без входа открывается именно её текст, включая раздел об обработке данных.

**Privacy policy URL**

```text
https://jamalvoice.mooo.com/extension-privacy.html
```

**Single purpose**

```text
Глобальное сочетание клавиш включает и выключает микрофон пользователя в одной подключённой голосовой комнате Surf 4 Fun, даже когда окно Chrome свёрнуто.
```

**Host permission justification**

```text
Доступ к https://jamalvoice.mooo.com/* нужен для поиска вкладок Surf 4 Fun через chrome.tabs.query и работы скрипта в них. Скрипт читает состояние кнопки микрофона и активирует её по команде пользователя только в одной подключённой комнате. В активной комнате он также распознаёт назначенное сочетание на случай, если Chrome не передаст команду. Расширение не получает доступа к микрофону и другим сайтам.
```

**Remote code** — нет. Весь исполняемый код расширения включён в архив.

**Data usage**. В версии 1.1.0 расширение не отправляет пользовательские данные с устройства. Для поля о сборе данных выберите «I do not collect any user data», если такой вариант доступен. В форме только со списком категорий собираемых данных оставьте категории пустыми. Перед подтверждением проверьте три заявления об ограниченном использовании данных. [Справка по полям формы](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy) и [проверке категорий данных](https://developer.chrome.com/docs/webstore/troubleshooting).

[Google требует описывать и локальную обработку](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq). Она отражена в политике и в описании расширения. Если форма запрашивает пояснение, используйте следующий текст.

```text
Расширение локально обрабатывает адреса и идентификаторы вкладок Surf 4 Fun, идентификатор и состояние кнопки микрофона. В активной комнате и своём интерфейсе оно сверяет код физической клавиши и модификаторы с назначенным сочетанием. Вне Chrome команду передаёт браузер. Результат проверки виден, пока открыта вкладка настроек. Расширение не читает вводимый текст, не записывает нажатия и не отправляет эти сведения с устройства. Звуком и статусом микрофона управляет сайт.
```

## Test instructions

Учетные данные не нужны. В [инструкции для модератора](https://developer.chrome.com/docs/webstore/cws-dashboard-test-instructions) можно вставить этот текст.

```text
Use desktop Chrome on Windows or macOS with a microphone. No login, payment or second participant is required.

1. Open https://jamalvoice.mooo.com/ in a fresh tab. Enter a nickname and a unique room name. Click “Войти в комнату” and allow the site to use the microphone.
2. Click the mic in the popup to toggle it, then click a displayed key to toggle it back. Click “Изменить” to open chrome://extensions/shortcuts. For “Микрофон Surf 4 Fun — вкл. / выкл.”, choose “In Chrome”, click the pencil, press a free combination, leave the field and select “Global”. “Activate the extension” only opens the popup.
3. Reopen the popup and click “Проверка хоткея”. Keep the options tab and the room open. Focus another desktop app and press the shortcut once. Check the command timestamp in the options tab. Confirm the room changed between “Мут” (muted) and “Вас слышно” (live).
4. Click “Проверить микрофон” in the room. The shortcut must leave the check active and the room muted. Stop the check and leave.
```
