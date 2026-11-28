@echo off
cd /d "%~dp0"
if not exist venv\Scripts\activate (
  echo First run setup.bat, it prepares everything.
  pause
  goto end
)
call venv\Scripts\activate
echo.
echo Site:  http://127.0.0.1:8000
echo Admin: http://127.0.0.1:8000/admin
echo Keep this window open while you use the site. Close it to stop.
echo.
python manage.py runserver
pause

:end
