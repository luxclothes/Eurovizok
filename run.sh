#!/usr/bin/env bash
source venv/bin/activate
echo "Сайт: http://127.0.0.1:8000   Адмінка: http://127.0.0.1:8000/admin"
python manage.py runserver
