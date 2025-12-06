@echo off
echo ========================================
echo Email Scraper - Database Setup
echo ========================================
echo.

echo Creating database...
C:\xampp\mysql\bin\mysql.exe -u root -e "CREATE DATABASE IF NOT EXISTS email_scraper_db;"

echo Importing schema...
C:\xampp\mysql\bin\mysql.exe -u root email_scraper_db &lt; database\schema.sql

echo.
echo ========================================
echo Database setup complete!
echo ========================================
pause
