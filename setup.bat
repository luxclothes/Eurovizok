@echo off
cd /d "%~dp0"
echo === Eurovizok: first start ===

set PY=python
where python >nul 2>nul
if errorlevel 1 (
  where py >nul 2>nul
  if errorlevel 1 goto nopython
  set PY=py
)

%PY% -m venv venv
if errorlevel 1 goto err
call venv\Scripts\activate
if errorlevel 1 goto err
python -m pip install -r requirements.txt
if errorlevel 1 goto err
if not exist .env copy .env.example .env >nul
python manage.py makemigrations shop
if errorlevel 1 goto err
python manage.py migrate
if errorlevel 1 goto err
python manage.py import_catalog
if errorlevel 1 goto err

echo.
echo Now create a login and password for the admin panel.
echo The password is not shown while you type. This is normal.
python manage.py createsuperuser
echo.
echo DONE. Now double-click run.bat
pause
goto end

:nopython
echo.
echo Python was not found. Install it from https://www.python.org/downloads/
echo and tick "Add Python to PATH" during installation. Then run setup.bat again.
pause
goto end

:err
echo.
echo Something went wrong. Copy the text above and send it to Claude.
pause

:end
