# ДомПлан — Assignment 7

FastAPI, PostgreSQL, SQLAlchemy, Alembic, JWT, HTML/CSS/JS.

## Windows (PowerShell)
Create an empty PostgreSQL database `domplan_db` in pgAdmin. From this directory:

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
```
Edit `.env`: set your PostgreSQL password and replace JWT_SECRET with the output of:
```powershell
.\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_hex(32))"
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m uvicorn main:app --reload
```
On macOS/Linux use `python3 -m venv .venv`, `.venv/bin/python` instead of the Windows executable, and `cp .env.example .env`.

Open http://127.0.0.1:8000 for the site; http://127.0.0.1:8000/docs for Swagger. Register and log in. In Swagger use the token from `/auth/login` in Authorize (without the Bearer prefix).

## Architecture
- database.py: engine, session and dependency.
- models.py: User and Resource SQLAlchemy models. Resource contains validated JSON data and owner_id foreign key. Resource types: expenses, budget, requests, offers.
- main.py: Pydantic schemas, password hashing (PBKDF2-HMAC-SHA256 with 600,000 iterations and random salt), JWT issuance and validation (1-hour expiry), resource CRUD and authorization.
- alembic: initial schema migration; use on a new empty database. Existing migration history was not supplied; do not overwrite an existing backend or database without reviewing it.
- frontend: existing layout plus account and budget features. Session storage holds access token; user data is fetched from API. Demo housing/company/base offers remain static. Repair requests are saved but not sent to companies. Old localStorage data is not imported automatically.

## Test
`python -m pytest -q` (use the virtual environment Python). The automated suite uses a temporary SQLite database and applies Alembic migrations; it does not modify your PostgreSQL data. Test PostgreSQL separately by following the setup and using Swagger. Tests cover registration, duplicate email, invalid input/credentials, password hashes, missing/invalid token, CRUD and cross-user access denial. 404 is intentional for resources owned by another user.

## Git submission
Copy files into your team's existing clone after reviewing conflicts with any previous backend. Never commit `.env`. Run `git status`, `git add .`, `git commit -m "Complete expense tracker and JWT authentication"`, and `git push` on the intended branch. Submit your actual team repository URL. No repository URL was supplied, so no push has been performed.
