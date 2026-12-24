from sqlalchemy import inspect, select, text

from app.data.campaigns import DEMO_CAMPAIGNS
from app.db.database import Base, SessionLocal, engine
from app.db.models import CampaignRecord
from app.db.shelter_models import ShelterRecord  # noqa: F401 - register table metadata


def initialize_database() -> None:
    """Create development tables, apply the small auth-column upgrade, and seed.

    Use versioned Alembic migrations for future production schema changes.
    """
    Base.metadata.create_all(bind=engine)

    # create_all() does not add columns to an existing table. Keep databases
    # created by the registration-only release compatible with shelter login.
    shelter_columns = {
        column["name"] for column in inspect(engine).get_columns("shelters")
    }
    if "password_hash" not in shelter_columns:
        with engine.begin() as connection:
            connection.execute(
                text("ALTER TABLE shelters ADD COLUMN password_hash VARCHAR(255)")
            )

    with SessionLocal() as db:
        first_campaign = db.scalar(select(CampaignRecord.id).limit(1))
        if first_campaign is not None:
            return

        db.add_all(
            CampaignRecord(**campaign.model_dump())
            for campaign in DEMO_CAMPAIGNS
        )
        db.commit()
