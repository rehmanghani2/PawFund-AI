"""Illustrative campaign records for local development and API demos.

These records are synthetic examples, not real shelters, animals, or donations.
Replace this module with a persistent repository before production use.
"""

from app.schemas.campaign import Campaign, CampaignStatus


DEMO_CAMPAIGNS: list[Campaign] = [
    Campaign(
        id="demo-campaign-001",
        title="A safe recovery for Milo",
        animal_name="Milo",
        species="Dog",
        shelter_name="PawFund Demo Rescue",
        location="Selangor, Malaysia",
        story=(
            "An illustrative campaign showing how a rescue can explain a "
            "care goal and share its progress with supporters."
        ),
        goal_amount=2500.00,
        raised_amount=875.00,
        currency="MYR",
        status=CampaignStatus.ACTIVE,
    ),
    Campaign(
        id="demo-campaign-002",
        title="A fresh start for Luna",
        animal_name="Luna",
        species="Cat",
        shelter_name="PawFund Demo Rescue",
        location="Kuala Lumpur, Malaysia",
        story=(
            "A synthetic example campaign for demonstrating fundraising "
            "discovery and transparent progress information."
        ),
        goal_amount=1800.00,
        raised_amount=420.00,
        currency="MYR",
        status=CampaignStatus.ACTIVE,
    ),
    Campaign(
        id="demo-campaign-003",
        title="Community care for rescued puppies",
        animal_name="Rescue puppies",
        species="Dog",
        shelter_name="PawFund Demo Rescue",
        location="Penang, Malaysia",
        story=(
            "A completed demo campaign used to exercise campaign status "
            "filtering in the API."
        ),
        goal_amount=3000.00,
        raised_amount=3000.00,
        currency="MYR",
        status=CampaignStatus.COMPLETED,
    ),
]
