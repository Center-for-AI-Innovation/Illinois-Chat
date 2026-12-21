"""count_models_by_project_v2 through SQLDatabase.getModelUsageCounts on a real Postgres.

Skipped unless ``TEST_POSTGRES_URI`` points at a database loaded with infra/db/init-schema.sql
(the CI backend-tests job does this). The session TimeZone is deliberately not UTC: the
function takes timestamp-without-time-zone bounds and compares them to a timestamptz column,
so the result must not depend on the connection's TimeZone.
"""

from __future__ import annotations

import os
from datetime import datetime, timezone
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, delete
from sqlalchemy.orm import sessionmaker

PG_URI = os.environ.get("TEST_POSTGRES_URI")
pytestmark = pytest.mark.skipif(not PG_URI, reason="TEST_POSTGRES_URI not set; skipping live Postgres test")

PROJECT = f"model-usage-test-{uuid4().hex[:8]}"


@pytest.fixture()
def db():
    from ai_ta_backend.database.sql import SQLDatabase
    from ai_ta_backend.rabbitmq import models

    engine = create_engine(PG_URI, connect_args={"options": "-c timezone=America/Chicago"})
    sql = SQLDatabase(engine=engine)
    sql.is_external = False
    sql.Session = sessionmaker(bind=engine)

    def utc(*args):
        return datetime(*args, tzinfo=timezone.utc)

    rows = [
        (utc(2026, 3, 1, 0, 0, 0), "gpt-4o"),
        (utc(2026, 3, 1, 23, 59, 59), "gpt-4o"),
        (utc(2026, 3, 2, 12, 0, 0), "claude"),
        (utc(2026, 3, 3, 0, 0, 1), "claude"),
    ]
    with sql.get_session() as session:
        for created_at, model in rows:
            session.add(models.Conversations(id=uuid4(), project_name=PROJECT, user_email="a@x.edu", name="t", prompt="p", temperature=0.5, model=model,
                                             created_at=created_at))
    yield sql
    with sql.get_session() as session:
        session.execute(delete(models.Conversations).where(models.Conversations.project_name == PROJECT))
    engine.dispose()


def _by_model(result):
    return {r["model_name"]: r["count"] for r in result}


def test_no_range_counts_everything(db):
    result = db.getModelUsageCounts(PROJECT)
    assert _by_model(result) == {"gpt-4o": 2, "claude": 2}
    assert [r["percentage"] for r in result] == [50.0, 50.0]


def test_one_day_range_is_the_utc_day_regardless_of_session_timezone(db):
    assert _by_model(db.getModelUsageCounts(PROJECT, "2026-03-01", "2026-03-01")) == {"gpt-4o": 2}


def test_range_with_offset_bounds(db):
    # 2026-03-01T18:00-06:00 is 2026-03-02T00:00Z: starts exactly at the claude row's day.
    result = db.getModelUsageCounts(PROJECT, "2026-03-01T18:00:00-06:00", "2026-03-02")
    assert _by_model(result) == {"claude": 1}


def test_range_with_no_data_is_empty(db):
    assert db.getModelUsageCounts(PROJECT, "2027-01-01", "2027-01-31") == []
