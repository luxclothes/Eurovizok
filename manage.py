#!/usr/bin/env python
"""Головна команда Django: python manage.py <команда>."""
import os
import sys


def main():
    os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
    try:
        from django.core.management import execute_from_command_line
    except ImportError as exc:
        raise ImportError('Не вдалося імпортувати Django. Встановіть його: pip install django '
                          '(і не забудьте активувати віртуальне середовище).') from exc
    execute_from_command_line(sys.argv)


if __name__ == '__main__':
    main()
