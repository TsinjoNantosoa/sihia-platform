"""URL SQLAlchemy et scripts de démonstration, quelle que soit la base."""

from __future__ import annotations

import pytest
from sqlalchemy import create_engine

from app.core.config import settings
from app.infrastructure.database import connect, is_postgresql, reset_engine, sqlalchemy_url


@pytest.fixture()
def database_url():
    original = settings.database_url

    def _set(url: str) -> None:
        settings.database_url = url
        reset_engine()

    yield _set
    _set(original)


@pytest.mark.parametrize("scheme", ["postgresql", "postgres", "postgresql+psycopg2"])
def test_postgres_url_uses_installed_driver(database_url, scheme: str) -> None:
    database_url(f"{scheme}://sihia:sihia@postgres:5432/sihia")
    assert sqlalchemy_url() == "postgresql+psycopg2://sihia:sihia@postgres:5432/sihia"
    assert is_postgresql()
    # Échoue si le pilote n'est pas installé ; aucune connexion n'est ouverte.
    assert create_engine(sqlalchemy_url()).dialect.driver == "psycopg2"


def test_explicit_driver_and_sqlite_are_kept(database_url, tmp_path) -> None:
    database_url("postgresql+pg8000://sihia:sihia@localhost:5434/sihia")
    assert sqlalchemy_url() == "postgresql+pg8000://sihia:sihia@localhost:5434/sihia"
    database_url(str(tmp_path / "app.db"))
    assert sqlalchemy_url().startswith("sqlite:///")
    assert not is_postgresql()


def test_portfolio_seed_can_run_twice(database_url, tmp_path) -> None:
    from scripts import seed_portfolio

    database_url(str(tmp_path / "portfolio.db"))
    seed_portfolio.main()
    first = _counts()
    seed_portfolio.main()
    assert _counts() == first
    assert first["patients"] >= 80


def _counts() -> dict[str, int]:
    conn = connect()
    tables = ("patients", "appointments", "medical_visits", "ml_features_daily")
    counts = {t: conn.execute(f"SELECT COUNT(*) AS c FROM {t}").fetchone()["c"] for t in tables}
    conn.close()
    return counts
