"""
python manage.py telegram_test            перевіряє токен і надсилає пробне повідомлення
python manage.py telegram_test --chat-id  показує chat_id (спершу напишіть боту /start у Telegram)
"""
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from shop import telegram


class Command(BaseCommand):
    help = 'Перевірка Telegram-бота для замовлень'

    def add_arguments(self, parser):
        parser.add_argument('--chat-id', action='store_true', help='знайти chat_id у повідомленнях боту')

    def handle(self, *args, **opts):
        token, api = settings.TELEGRAM_BOT_TOKEN, settings.TELEGRAM_API_BASE
        if not token:
            raise CommandError('TELEGRAM_BOT_TOKEN не задано. Скопіюйте .env.example у .env й заповніть (див. README.md).')
        try:
            me = telegram.get_me(token, api)
            self.stdout.write(f"Бот знайдено: @{me.get('username')}")
            if opts['chat_id']:
                chats = {}
                for u in telegram.get_updates(token, api):
                    chat = (u.get('message') or u.get('my_chat_member') or {}).get('chat')
                    if chat:
                        chats[chat['id']] = chat.get('title') or chat.get('first_name') or chat.get('username') or ''
                if not chats:
                    raise CommandError('Повідомлень боту ще немає. Відкрийте бота в Telegram, натисніть Start і запустіть команду знову.')
                for cid, name in chats.items():
                    self.stdout.write(f'TELEGRAM_CHAT_ID={cid}   ({name})')
                return
            if not settings.TELEGRAM_CHAT_ID:
                raise CommandError('TELEGRAM_CHAT_ID не задано. Запустіть: python manage.py telegram_test --chat-id')
            telegram.send_message('✅ Eurovizok: пробне повідомлення. Замовлення надходитимуть сюди.',
                                  token, settings.TELEGRAM_CHAT_ID, api, timeout=settings.TELEGRAM_TIMEOUT)
            self.stdout.write(self.style.SUCCESS('Пробне повідомлення надіслано. Перевірте Telegram.'))
        except telegram.TelegramError as e:
            raise CommandError(f'Telegram відповів помилкою ({e.kind} {e.status or ""}): {e}')
