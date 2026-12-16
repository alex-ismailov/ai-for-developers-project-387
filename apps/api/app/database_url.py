import os
import sys

from sqlalchemy.engine import make_url


def database_url_for(database: str) -> str:
    url = make_url(os.environ["DATABASE_URL"])
    return url.set(database=database).render_as_string(hide_password=False)


if __name__ == "__main__":
    print(database_url_for(sys.argv[1]))
