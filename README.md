# Eurovizok: сайт на Django + React

Дитячий магазин: коляски, ліжечка, комоди, автокрісла, стільчики, ванночки.
Замовлення надходять власнику в Telegram і зберігаються в базі. Доставка по Україні й за кордон.

- **Бекенд:** Python + Django (база SQLite, адмінка, API, Telegram).
- **Фронтенд:** React. Готова збірка лежить у `shop/static/shop/app.js`, тож для запуску потрібен лише Python.
- **Нічого платного:** база SQLite це один файл `db.sqlite3`, окремого сервера бази не треба.

## Запуск за 3 кроки

Потрібен Python 3.10 або новіший (python.org/downloads, на Windows при встановленні поставте галочку **Add Python to PATH**).

**Windows:** двічі клікніть `setup` (значок із шестерінкою, тип «Пакетний файл Windows»), потім `run`.
**Mac/Linux:** `bash setup.sh`, потім `bash run.sh`.

Під час `setup` він просить придумати логін і пароль для адмінки. Пароль не показується, поки ви його вводите. Це нормально.

Після `run`: сайт на http://127.0.0.1:8000, адмінка на http://127.0.0.1:8000/admin.

Те саме вручну, якщо скрипти не підійшли:

```
python -m venv venv
venv\Scripts\activate          # Mac/Linux: source venv/bin/activate
pip install -r requirements.txt
python manage.py makemigrations shop
python manage.py migrate
python manage.py import_catalog
python manage.py createsuperuser
python manage.py runserver
```

## Telegram: щоб замовлення приходили власнику

1. У Telegram відкрийте **@BotFather**, команда `/newbot`, дайте боту назву. Він надішле токен.
2. Скопіюйте `.env.example` у `.env` (setup робить це сам) і вставте токен у `TELEGRAM_BOT_TOKEN=`.
3. Власник відкриває свого бота в Telegram і натискає **Start**.
4. Виконайте `python manage.py telegram_test --chat-id`. Команда покаже рядок `TELEGRAM_CHAT_ID=...`, вставте його в `.env`.
5. `python manage.py telegram_test` надішле пробне повідомлення. Якщо воно прийшло, усе готово. Перезапустіть сайт.

Без токена сайт працює, але кнопка «Оформити» вимкнена, а покупець бачить номер телефону магазину.
Файл `.env` нікому не показуйте.

## Як змінити товари, ціни, наявність

Відкрийте `/admin`. Там:
- **Товари**: ціна, стара ціна (для знижки), «Хіт», «Новинка», кольори й наявність кожного кольору. Зміни видно на сайті одразу.
- **Замовлення**: усі замовлення з пошуком за ім'ям, телефоном, містом.
- **Налаштування магазину**: телефон, години роботи, тексти про доставку й оплату, країни.
- **Відгуки**: тут з'являться справжні, коли будуть. Зараз це приклади, і на сайті вони підписані «Приклад відгуку».

Справжні фото: у кольорі товару в полі «Адреси фото» вкажіть посилання на картинки. Поки поле порожнє, сайт малює товар сам.

Каталог можна й завантажити з файлу: змініть `catalog.json` і виконайте `python manage.py import_catalog`.

## Як влаштовано

```
config/            налаштування Django
shop/models.py     таблиці: товари, кольори, замовлення, відгуки, налаштування
shop/validators.py перевірка ПІБ, телефону, міста, відділення
shop/catalog.py    пошук, фільтри, сортування
shop/orders.py     перевірка замовлення й текст для Telegram
shop/telegram.py   відправка в Telegram
shop/views.py      адреси API: /api/meta, /api/products, /api/orders
shop/admin.py      адмінка
frontend/src/      React: сторінки, форма, анімації, кнопка «Назад»
```

Ціну замовлення сервер бере з бази, а не з браузера, тому покупець не може її підмінити.
Повторне натискання кнопки не створює дубль. З однієї адреси не більше 10 замовлень за 10 хвилин.

## Змінити інтерфейс (React)

Потрібен Node.js 20+ (nodejs.org). У папці `frontend`:

```
npm install
npm run build      # збирає shop/static/shop/app.js
npm run watch      # збирає заново після кожної зміни
```

Стилі лежать у `shop/static/shop/site.css`.

## Тести

```
python manage.py test shop
```

Є тести без бази (перевірки полів, каталог, замовлення, Telegram) і тести з базою (адреси API, оформлення, дублі, ліміт).
Каталог і перевірки порівнюються з відповідями попереднього Node-сервера з файлу `shop/tests/fixtures/parity.json`.

## Запуск на хостингу

1. `pip install whitenoise gunicorn` (роздача статики й сервер).
2. У `.env`: `DEBUG=0`, довгий випадковий `DJANGO_SECRET_KEY`, свій домен у `ALLOWED_HOSTS` і `CSRF_TRUSTED_ORIGINS` (з `https://`). За nginx чи хмарним проксі додайте `TRUST_PROXY=1`.
3. `python manage.py collectstatic --noinput`
4. `gunicorn config.wsgi` (поставте один процес, або `--workers 1`: ліміт запитів зберігається в пам'яті процесу).
5. Файл `db.sqlite3` це всі замовлення. Робіть його копію.

Для сотень товарів і кількох менеджерів SQLite замініть на PostgreSQL у `config/settings.py`.

## Типові помилки

- `No module named django`: не активовано середовище. Windows: `venv\Scripts\activate`.
- `no such table: shop_...`: не виконано `makemigrations shop` і `migrate`.
- Сайт відкривається, але порожній каталог: не виконано `import_catalog`.
- `DisallowedHost`: адресу сайту не додано в `ALLOWED_HOSTS` у `.env`.
