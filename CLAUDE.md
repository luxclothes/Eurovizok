# Eurovizok: інструкція для Claude

Магазин дитячих колясок, ліжечок, комодів, автокрісел. Бекенд: Django (Python). Фронтенд: React (JSX), зібраний esbuild в один файл `shop/static/shop/app.js`.
Власник: Станіслав, початківець. Спілкуйся українською, коротко й просто, без зайвих слів. Роби роботу сам, не перекладай команди на нього.

## Перший запуск (Windows, PowerShell або cmd у корені проєкту)
1. `python -m venv venv`
2. `venv\Scripts\activate`
3. `pip install -r requirements.txt`
4. `python manage.py makemigrations shop`
5. `python manage.py migrate`
6. `python manage.py import_catalog`
7. `python manage.py runserver` -> http://127.0.0.1:8000 (адмінка: /admin)

Суперкористувача (`createsuperuser`) створює власник сам: пароль вводить він.

## Фронтенд
Код у `frontend/src`. Для змін потрібен Node.js: `cd frontend`, `npm install`, потім `npm run build` (або `npm run watch`). Збірка оновлює `shop/static/shop/app.js`, після змін фронтенду його треба закомітити.

## Перевірка
`python manage.py test shop` запускає тести. Чисті тести без Django: `python shop/tests/test_pure.py`.

## Правила
- Ніколи не коміть `.env`, `db.sqlite3`, `venv/`. Токен Telegram лише в `.env` на сервері, у коді його немає.
- Не проси в користувача паролі й токени в чаті, нехай вставить їх у `.env` сам (шаблон у `.env.example`).
- Ціну замовлення беремо з бази, не з браузера. Це не змінювати.
- Не робити git push і не публікувати нічого без прямого прохання.
