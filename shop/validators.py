"""
Перевірка полів замовлення. Правила ті самі, що у frontend/src/lib/shared.js,
тому форма в браузері й сервер завжди відповідають однаково.

Модуль не імпортує Django, тому його можна перевіряти окремо.
Кожна функція повертає словник: {'ok': True, 'value': ...} або {'ok': False, 'error': '...'}.
"""
import re

# Українські (А-Щ, Ь, Ю, Я, Є, І, Ї, Ґ) та англійські літери. Російські ы, э, ъ, ё не входять.
L = 'A-Za-zА-ЩЬЮЯЄІЇҐа-щьюяєіїґ'
APOS = "'’ʼ"  # ' ’ ʼ

# fullmatch замість ^...$, бо в Python $ пропускає ще й символ нового рядка в кінці.
WORD_RE = re.compile(rf"[{L}]+(?:[{APOS}\-][{L}]+)*")
NAME_CHARS_RE = re.compile(rf"[{L}{APOS}\- ]+")
LETTER_RE = re.compile(rf"[{L}]")
CITY_RE = re.compile(rf"[{L}{APOS}\-.,() ]+")

FIO_EXAMPLE = 'Коваленко Олена Ігорівна'

# Коди мобільних операторів України (дві цифри після 0).
OPERATOR_CODES = ['39', '50', '63', '66', '67', '68', '73', '75', '77', '89',
                  '91', '92', '93', '94', '95', '96', '97', '98', '99']

POINT = {
    'branch': {'label': 'Номер відділення', 'placeholder': 'Наприклад: 12', 'short': 'відділення №'},
    'locker': {'label': 'Номер поштомату', 'placeholder': 'Наприклад: 5321', 'short': 'поштомат №'},
    'index': {'label': 'Поштовий індекс', 'placeholder': 'Наприклад: 01001', 'short': 'індекс '},
    'abroad': {'label': 'Країна, адреса й індекс', 'placeholder': 'Наприклад: Польща, ul. Prosta 12/4, 00-850', 'short': 'адреса: '},
}


def _str(v):
    return '' if v is None else str(v)


def squash(v):
    return re.sub(r'\s+', ' ', _str(v)).strip()


def _bad(msg):
    return {'ok': False, 'error': msg}


def _ok(value, **extra):
    out = {'ok': True, 'value': value}
    out.update(extra)
    return out


def _letters(s):
    return len(LETTER_RE.findall(s))


def fix_case(w):
    """«шевченко» або «ШЕВЧЕНКО» -> «Шевченко». Змішаний регістр (McDonald) не чіпаємо."""
    if w != w.lower() and w != w.upper():
        return w
    return re.sub(r'(^|-)(.)', lambda m: m.group(1) + m.group(2).upper(), w.lower())


def validate_full_name(raw):
    """ПІБ: прізвище та ім’я обов’язково, по батькові за бажанням (2-4 слова)."""
    v = squash(raw)
    if not v:
        return _bad('Вкажіть прізвище, ім’я та по батькові')
    if re.fullmatch(r'[0-9\s]+', v):
        return _bad('ПІБ не може складатися з цифр')
    if len(v) > 60:
        return _bad('Задовго: максимум 60 символів')
    if not NAME_CHARS_RE.fullmatch(v):
        if re.search(r'[0-9]', v):
            return _bad('ПІБ не може містити цифри')
        if '.' in v:
            return _bad('Без ініціалів і крапок: напишіть ім’я та по батькові повністю')
        return _bad('Лише українські або англійські літери. Наприклад: ' + FIO_EXAMPLE)
    words = v.split(' ')
    if len(words) < 2:
        return _bad('Вкажіть і прізвище, і ім’я. Наприклад: ' + FIO_EXAMPLE)
    if len(words) > 4:
        return _bad('Забагато слів: потрібні прізвище, ім’я та по батькові')
    for w in words:
        if not WORD_RE.fullmatch(w):
            return _bad('Дефіс чи апостроф має стояти всередині слова')
        if _letters(w) < 2:
            return _bad('Без ініціалів: напишіть ім’я та по батькові повністю')
    return _ok(' '.join(fix_case(w) for w in words))


def national_digits(raw):
    """Приводить запис номера до 9 цифр після +380 (може бути неповним).
    0671234567, 671234567, +380671234567, 380671234567, 80671234567, (067) 123-45-67."""
    d = re.sub(r'[^0-9]', '', _str(raw))
    if d.startswith('380'):
        return d[3:]
    if len(d) >= 11 and d.startswith('80'):
        return d[2:]
    if d[:1] == '0':
        return d[1:]
    return d


def format_national(n):
    parts = [n[0:2], n[2:5], n[5:7], n[7:9]]
    return ' '.join(p for p in parts if p)


def validate_phone(raw):
    s = _str(raw).strip()
    if not s:
        return _bad('Вкажіть номер телефону')
    if re.search(r'[^0-9\s()+\-.]', s):
        return _bad('Номер може містити лише цифри')
    n = national_digits(s)
    if not n:
        return _bad('Вкажіть номер телефону')
    if len(n) < 9:
        return _bad('Номер неповний: потрібно 9 цифр після +380')
    if len(n) > 9:
        return _bad('Забагато цифр: потрібно 9 цифр після +380')
    if n[:2] not in OPERATOR_CODES:
        return _bad('Невідомий код оператора. Приклад: 50\u00a0211\u00a002\u00a021')
    return _ok('+380' + n, national=n, pretty='+380 ' + format_national(n))


def validate_city(raw):
    """Населений пункт: Київ, Кам’янець-Подільський, смт. Гостомель, с. Петрівка (Київська обл.)"""
    v = squash(raw)
    if not v:
        return _bad('Вкажіть місто або село')
    if len(v) > 80:
        return _bad('Задовго: максимум 80 символів')
    if not CITY_RE.fullmatch(v) or _letters(v) < 2:
        return _bad('Назва населеного пункту літерами. Наприклад: Київ')
    # «біла церква» -> «Біла Церква»; написане з великої чи зі скороченням (с., смт.) лишаємо як є
    if v == v.lower() and '.' not in v:
        v = ' '.join(fix_case(w) for w in v.split(' '))
    return _ok(v)


def validate_point(kind, raw):
    """Куди саме: номер відділення / поштомату, поштовий індекс або адреса за кордоном."""
    if kind == 'abroad':
        a = squash(raw)
        if not a:
            return _bad('Вкажіть країну, вулицю, будинок та індекс')
        if len(a) < 8 or not re.search(r'[0-9]', a) or _letters(a) < 4:
            return _bad('Потрібні країна, вулиця, номер будинку та індекс. ' + POINT['abroad']['placeholder'])
        if len(a) > 120:
            return _bad('Задовго: максимум 120 символів')
        return _ok(a)
    v = re.sub(r'[\s№#]', '', _str(raw))
    if kind == 'index':
        if not v:
            return _bad('Вкажіть поштовий індекс')
        if not re.fullmatch(r'[0-9]{5}', v):
            return _bad('Індекс має 5 цифр. Наприклад: 01001')
        return _ok(v)
    if kind not in ('branch', 'locker'):
        return _bad('Оберіть спосіб доставки')
    what = 'поштомату' if kind == 'locker' else 'відділення'
    if not v:
        return _bad('Вкажіть номер ' + what)
    if not re.fullmatch(r'[0-9]{1,5}', v) or int(v) == 0:
        return _bad('Номер ' + what + ' цифрами. ' + POINT[kind]['placeholder'])
    return _ok(str(int(v)))


def validate_comment(raw):
    v = re.sub(r'[\x00-\x09\x0b-\x1f\x7f]', '', _str(raw))
    v = re.sub(r'\n{3,}', '\n\n', v).strip()
    if len(v) > 300:
        return _bad('Коментар задовгий: максимум 300 символів')
    return _ok(v)


def price(n):
    """2899 -> «2 899» (нерозривний пробіл, щоб ціна не переносилась)."""
    return f'{int(n):,}'.replace(',', ' ')


def point_text(kind, value):
    return (POINT.get(kind) or {}).get('short', '') + str(value)
