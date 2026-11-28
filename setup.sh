#!/usr/bin/env bash
# Перший запуск на Mac/Linux: bash setup.sh
set -e
echo "=== Eurovizok: перший запуск ==="
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
[ -f .env ] || cp .env.example .env
python manage.py makemigrations shop
python manage.py migrate
python manage.py import_catalog
echo
echo "Тепер створіть логін і пароль для адмінки:"
python manage.py createsuperuser
echo
echo "Готово. Запуск сайту: bash run.sh"
