"""
Клієнт Telegram Bot API без сторонніх бібліотек (лише urllib).
Токен живе лише на сервері: він не потрапляє ні у відповіді браузеру, ні в логи.
"""
import json
import time
import urllib.error
import urllib.request


class TelegramError(Exception):
    def __init__(self, kind, detail, status=0):
        super().__init__(detail)
        self.kind = kind  # 'network' | 'api'
        self.status = status


def _attempt(token, api_base, method, payload, timeout):
    req = urllib.request.Request(
        f'{api_base}/bot{token}/{method}',
        data=json.dumps(payload).encode('utf-8'),
        headers={'Content-Type': 'application/json'},
        method='POST',
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as res:
            status, raw = res.status, res.read()
    except urllib.error.HTTPError as e:  # Telegram відповів помилкою, у тілі є опис
        status, raw = e.code, e.read()
    except Exception as e:  # немає зв'язку, таймаут, помилка DNS; текст помилки може містити URL з токеном
        return None, TelegramError('network', type(e).__name__)
    try:
        data = json.loads(raw.decode('utf-8'))
    except ValueError:
        data = None
    if 200 <= status < 300 and isinstance(data, dict) and data.get('ok'):
        return data.get('result'), None
    desc = (data or {}).get('description') if isinstance(data, dict) else None
    desc = str(desc or f'HTTP {status}').replace(token, '***')
    return None, TelegramError('api', desc, status)


def send_message(html, token, chat_id, api_base='https://api.telegram.org', timeout=7, retry_delay=0.4):
    """Надсилає повідомлення. Один повтор, якщо збій мережі або відповідь 5xx."""
    payload = {'chat_id': chat_id, 'text': html, 'parse_mode': 'HTML', 'disable_web_page_preview': True}
    result, err = _attempt(token, api_base, 'sendMessage', payload, timeout)
    if err and (err.kind == 'network' or err.status >= 500):
        time.sleep(retry_delay)
        result, err = _attempt(token, api_base, 'sendMessage', payload, timeout)
    if err:
        raise err
    return result


def get_me(token, api_base='https://api.telegram.org', timeout=7):
    result, err = _attempt(token, api_base, 'getMe', {}, timeout)
    if err:
        raise err
    return result


def get_updates(token, api_base='https://api.telegram.org', timeout=7):
    """Останні повідомлення боту: з них дізнаємось chat_id, коли власник написав боту /start."""
    result, err = _attempt(token, api_base, 'getUpdates', {'timeout': 0, 'allowed_updates': ['message', 'my_chat_member']}, timeout)
    if err:
        raise err
    return result
