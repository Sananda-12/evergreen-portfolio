from datetime import datetime, timezone

import requests


EXCHANGE_RATE_URL = "https://api.frankfurter.dev/v2/rate/usd/inr"


def get_latest_usd_inr():
    """
    Retrieve the latest published USD/INR reference rate
    from the Frankfurter API.
    """

    response = requests.get(
        EXCHANGE_RATE_URL,
        timeout=15
    )

    response.raise_for_status()

    data = response.json()

    rate = float(data["rate"])

    if rate <= 0:
        raise ValueError("Invalid USD/INR exchange rate.")

    return {
        "base": data["base"],
        "quote": data["quote"],
        "exchange_rate": rate,
        "rate_date": data["date"],
        "source": "Frankfurter API",
        "retrieved_at": datetime.now(timezone.utc).isoformat()
    }
