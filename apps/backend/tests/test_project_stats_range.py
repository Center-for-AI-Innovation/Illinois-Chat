"""Date-range support in getProjectStats / getModelUsageCounts (SQLDatabase)."""

from __future__ import annotations

from contextlib import contextmanager
from datetime import datetime
from unittest.mock import MagicMock
from uuid import uuid4

import pytest
from sqlalchemy import BigInteger, Column, Table, create_engine
from sqlalchemy.orm import sessionmaker

from ai_ta_backend.database.sql import SQLDatabase
from ai_ta_backend.rabbitmq import models

PROJECT = "demo"


@pytest.fixture()
def db():
    engine = create_engine("sqlite://")
    # project_stats.project_id points at 'project.id', which no model declares; stub it for SQLite.
    if "project" not in models.Base.metadata.tables:
        Table("project", models.Base.metadata, Column("id", BigInteger, primary_key=True))
    models.Base.metadata.create_all(engine,
                                    tables=[
                                        models.Conversations.__table__, models.Messages.__table__,
                                        models.ProjectStats.__table__
                                    ])
    sql = SQLDatabase(engine=engine)
    sql.is_external = False
    sql.Session = sessionmaker(bind=engine)

    with sql.get_session() as session:
        session.add(models.ProjectStats(id=1, project_name=PROJECT, total_messages=100, total_conversations=50,
                                        unique_users=10))
        # (created_at, user, number of user messages)
        for created_at, user, n_user_msgs in [
            (datetime(2026, 3, 1, 0, 0, 0), "a@x.edu", 2),
            (datetime(2026, 3, 1, 23, 59, 59), "a@x.edu", 1),
            (datetime(2026, 3, 2, 10, 0, 0), "b@x.edu", 3),
            (datetime(2026, 3, 3, 0, 0, 1), "c@x.edu", 1),
        ]:
            convo_id = uuid4()
            session.add(models.Conversations(id=convo_id, project_name=PROJECT, user_email=user,
                                             created_at=created_at, model="gpt-4o"))
            session.flush()
            for _ in range(n_user_msgs):
                session.add(models.Messages(id=uuid4(), conversation_id=convo_id, role="user", created_at=created_at))
            session.add(models.Messages(id=uuid4(), conversation_id=convo_id, role="assistant", created_at=created_at))
        # another project must never leak into the range counts
        other = uuid4()
        session.add(models.Conversations(id=other, project_name="other", user_email="z@x.edu",
                                         created_at=datetime(2026, 3, 1, 12, 0, 0), model="gpt-4o"))
        session.flush()
        session.add(models.Messages(conversation_id=other, role="user", created_at=datetime(2026, 3, 1, 12)))
    return sql


def test_no_range_reads_all_time_totals(db):
    stats = db.getProjectStats(PROJECT)
    assert stats["total_conversations"] == 50
    assert stats["total_messages"] == 100
    assert stats["unique_users"] == 10
    assert stats["avg_conversations_per_user"] == 5.0
    assert stats["avg_messages_per_user"] == 10.0
    assert stats["avg_messages_per_conversation"] == 2.0


def test_range_with_data(db):
    stats = db.getProjectStats(PROJECT, "2026-03-01", "2026-03-02")
    assert stats["total_conversations"] == 3
    assert stats["unique_users"] == 2
    assert stats["total_messages"] == 6
    assert stats["avg_conversations_per_user"] == 1.5
    assert stats["avg_messages_per_user"] == 3.0
    assert stats["avg_messages_per_conversation"] == 2.0


def test_range_with_no_data_returns_zeros(db):
    stats = db.getProjectStats(PROJECT, "2027-01-01", "2027-01-31")
    assert stats == {
        "total_messages": 0,
        "total_conversations": 0,
        "unique_users": 0,
        "avg_conversations_per_user": 0.0,
        "avg_messages_per_user": 0.0,
        "avg_messages_per_conversation": 0.0,
    }


def test_one_day_range_includes_both_edges_of_the_day(db):
    stats = db.getProjectStats(PROJECT, "2026-03-01", "2026-03-01")
    assert stats["total_conversations"] == 2  # 00:00:00 and 23:59:59, not Mar 2
    assert stats["unique_users"] == 1
    assert stats["total_messages"] == 3


def test_open_ended_range(db):
    assert db.getProjectStats(PROJECT, "2026-03-02", "")["total_conversations"] == 2
    assert db.getProjectStats(PROJECT, "", "2026-03-01")["total_conversations"] == 2


def _model_db(rows):
    sql = SQLDatabase(engine=MagicMock())
    sql.is_external = False
    session = MagicMock()
    session.execute.return_value.all.return_value = rows

    @contextmanager
    def get_session():
        yield session

    sql.get_session = get_session
    return sql, session


def test_model_usage_without_range_passes_nulls_to_v2():
    sql, session = _model_db([("gpt-4o", 3), ("claude", 1), (None, 5)])
    result = sql.getModelUsageCounts(PROJECT)
    stmt, params = session.execute.call_args.args
    assert "count_models_by_project_v2" in str(stmt)
    assert params == {"project_name": PROJECT, "start_date": None, "end_date": None}
    assert result == [
        {"model_name": "gpt-4o", "count": 3, "percentage": 75.0},
        {"model_name": "claude", "count": 1, "percentage": 25.0},
    ]


def test_model_usage_range_bounds_are_naive_and_end_is_next_day():
    sql, session = _model_db([("gpt-4o", 2)])
    sql.getModelUsageCounts(PROJECT, "2026-03-01", "2026-03-01")
    params = session.execute.call_args.args[1]
    assert params["start_date"] == datetime(2026, 3, 1)
    assert params["end_date"] == datetime(2026, 3, 2)


def test_model_usage_range_with_no_data_is_empty_list():
    sql, _ = _model_db([])
    assert sql.getModelUsageCounts(PROJECT, "2027-01-01", "2027-01-31") == []


def test_endpoints_forward_dates():
    from ai_ta_backend import main
    service = MagicMock()
    service.getProjectStats.return_value = {"total_messages": 0}
    service.getModelUsageCounts.return_value = []
    # The routes are injected with the service by flask_injector; call the undecorated view.
    with main.app.test_request_context("/getProjectStats?project_name=p&from_date=2026-03-01&to_date=2026-03-02"):
        main.get_project_stats(service)
    service.getProjectStats.assert_called_once_with("p", "2026-03-01", "2026-03-02")
    with main.app.test_request_context("/getModelUsageCounts?project_name=p"):
        main.get_model_usage_counts(service)
    service.getModelUsageCounts.assert_called_once_with("p", "", "")


@pytest.mark.parametrize("path", ["/getProjectStats", "/getModelUsageCounts"])
def test_invalid_dates_return_400(path):
    from werkzeug.exceptions import BadRequest

    from ai_ta_backend import main
    service = MagicMock()
    view = main.get_project_stats if path == "/getProjectStats" else main.get_model_usage_counts
    for query in ("from_date=not-a-date", "to_date=2026-13-45"):
        with main.app.test_request_context(f"{path}?project_name=p&{query}"):
            with pytest.raises(BadRequest):
                view(service)
    service.getProjectStats.assert_not_called()
    service.getModelUsageCounts.assert_not_called()
