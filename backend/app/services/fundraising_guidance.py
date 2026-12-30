from app.db.models import CampaignRecord


def build_campaign_guidance(
    campaign: CampaignRecord,
    successful_count: int,
    failed_count: int,
    has_linked_animal: bool,
) -> dict:
    """Create transparent, evidence-based fundraising actions from recorded facts."""
    goal = float(campaign.goal_amount)
    raised = float(campaign.raised_amount)
    remaining = max(0.0, goal - raised)
    progress = min(100.0, max(0.0, (raised / goal) * 100.0)) if goal > 0 else 0.0

    recommendations: list[dict] = []

    if campaign.status == "paused":
        recommendations.append({
            "priority": "high",
            "title": "Review campaign readiness before publishing",
            "evidence": "This campaign is currently paused.",
            "action": "Check the fundraising goal, story, animal details, and intended use of funds, then activate the campaign when the information is ready.",
        })
    elif campaign.status == "active" and successful_count == 0:
        recommendations.append({
            "priority": "high",
            "title": "Make the first supporter action easy",
            "evidence": "No successful donations are recorded for this campaign.",
            "action": "Add a concise opening update explaining the verified need, the amount requested, and what the first contribution will support. Share the campaign with your existing supporter community.",
        })

    if failed_count > successful_count and failed_count > 0:
        recommendations.append({
            "priority": "medium",
            "title": "Review the donation experience",
            "evidence": f"{failed_count} failed and {successful_count} successful simulated payment attempts are recorded.",
            "action": "Review the payment instructions and make the retry path clear. Failed attempts are not included in the amount raised.",
        })

    if campaign.status == "active" and 0 < progress < 25:
        recommendations.append({
            "priority": "medium",
            "title": "Publish a specific progress update",
            "evidence": f"The campaign has reached {progress:.1f}% of its stated goal.",
            "action": "Share a short update with verified progress, the remaining funding need, and a clear explanation of how contributions will be used.",
        })
    elif campaign.status == "active" and 25 <= progress < 100:
        recommendations.append({
            "priority": "medium",
            "title": "Show supporters what remains",
            "evidence": f"{progress:.1f}% of the stated goal has been raised; {remaining:.2f} {campaign.currency} remains.",
            "action": "Post a transparent milestone update and explain the next concrete expense or care milestone that the remaining funds are intended to support.",
        })
    elif progress >= 100:
        recommendations.append({
            "priority": "low",
            "title": "Close the loop with supporters",
            "evidence": "Recorded funds have reached or exceeded the campaign goal.",
            "action": "Publish a final update explaining how the funds were used. If the campaign is still active, review whether it should be marked completed.",
        })

    if not has_linked_animal:
        recommendations.append({
            "priority": "medium",
            "title": "Add a verified animal profile",
            "evidence": "No shelter-owned animal profile is linked to this campaign.",
            "action": "Link the relevant animal profile and add a current, shelter-provided photo and description where appropriate.",
        })

    if len((campaign.story or "").strip()) < 160:
        recommendations.append({
            "priority": "medium",
            "title": "Expand the campaign story",
            "evidence": "The current campaign story is shorter than 160 characters.",
            "action": "Add verified context about the animal, the specific care or rescue need, an itemized explanation of the target, and how supporters will receive updates.",
        })

    if not recommendations:
        recommendations.append({
            "priority": "low",
            "title": "Maintain transparent updates",
            "evidence": "No immediate rule-based fundraising gaps were identified from the recorded campaign fields.",
            "action": "Continue sharing factual progress updates and keep the campaign's funding use and animal information current.",
        })

    return {
        "campaign_id": campaign.id,
        "title": campaign.title,
        "currency": campaign.currency,
        "status": campaign.status,
        "goal_amount": goal,
        "raised_amount": raised,
        "remaining_amount": remaining,
        "progress_percent": round(progress, 1),
        "successful_donation_count": successful_count,
        "failed_payment_count": failed_count,
        "recommendations": recommendations,
    }
