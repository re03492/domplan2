import os
from dotenv import load_dotenv
from sqlalchemy import create_engine, URL
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from pathlib import Path

load_dotenv(
    Path(__file__).resolve().parent / ".env",
    override=True,
    encoding="utf-8-sig"
)
url = os.getenv('DATABASE_URL') or URL.create('postgresql+psycopg', username=os.getenv('DB_USER','postgres'), password=os.getenv('DB_PASSWORD'), host=os.getenv('DB_HOST','localhost'), port=int(os.getenv('DB_PORT','5432')), database=os.getenv('DB_NAME','domplan_db'))
engine = create_engine(url, **({'connect_args': {'check_same_thread': False}} if str(url).startswith('sqlite') else {}))
Session = sessionmaker(bind=engine)
class Base(DeclarativeBase): pass
def get_db():
    with Session() as db:
        yield db
