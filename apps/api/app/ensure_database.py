import os

from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url

url = make_url(os.environ["DATABASE_URL"])
admin_url = url.set(database="postgres")
engine = create_engine(admin_url, isolation_level="AUTOCOMMIT")

with engine.connect() as connection:
    exists = connection.execute(
        text("SELECT 1 FROM pg_database WHERE datname = :name"),
        {"name": url.database},
    ).scalar()
    if not exists:
        connection.execute(text(f'CREATE DATABASE "{url.database}"'))
