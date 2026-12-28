
import math
from typing import List

import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator

from src.main import (
    load_stocks,
    get_exchange_rate,
    fetch_stock_data,
    calculate_portfolio,
    calculate_portfolio_summary,
)


# --------------------------------------------------
# FASTAPI APPLICATION
# --------------------------------------------------

app = FastAPI(
    title="Equal Weights Portfolio API",
    description="Backend API for the Equal Weights Portfolio application.",
    version="1.3.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "https://evergreen-portfolio-lemon.vercel.app",,
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------------------------
# REQUEST VALIDATION
# --------------------------------------------------

class PortfolioRequest(BaseModel):
    budget: float = Field(gt=0, allow_inf_nan=False)
    tickers: List[str] = Field(min_length=1)

    @field_validator("tickers")
    @classmethod
    def validate_tickers(cls, tickers):
        cleaned = [
            ticker.strip().upper()
            for ticker in tickers
            if isinstance(ticker, str) and ticker.strip()
        ]

        if not cleaned:
            raise ValueError("Select at least one valid stock.")

        return cleaned


# --------------------------------------------------
# HELPER FUNCTIONS
# --------------------------------------------------

def get_valid_exchange_rate():
    """Retrieve and validate the latest USD/INR exchange rate."""

    try:
        rate = float(get_exchange_rate())

        if not math.isfinite(rate) or rate <= 0:
            raise ValueError("The exchange rate is invalid.")

        return rate

    except Exception:
        raise HTTPException(
            status_code=503,
            detail=(
                "Unable to retrieve a valid USD/INR exchange rate. "
                "Please try again."
            )
        )


def validate_stock_data(stock_data, expected_tickers):
    """Validate retrieved stock prices and identify missing tickers."""

    if stock_data is None or stock_data.empty:
        raise HTTPException(
            status_code=503,
            detail="No stock data could be retrieved. Please try again."
        )

    if (
        "Ticker" not in stock_data.columns
        or "Price_USD" not in stock_data.columns
    ):
        raise HTTPException(
            status_code=503,
            detail=(
                "The stock data provider returned an unexpected data format."
            )
        )

    retrieved_tickers = set(
        stock_data["Ticker"].astype(str).str.upper()
    )

    missing_tickers = sorted(
        set(expected_tickers) - retrieved_tickers
    )

    if missing_tickers:
        raise HTTPException(
            status_code=503,
            detail=(
                "Unable to retrieve prices for: "
                + ", ".join(missing_tickers)
                + ". Please try again."
            )
        )

    prices = pd.to_numeric(
        stock_data["Price_USD"],
        errors="coerce"
    )

    invalid_mask = (
        prices.isna()
        | ~prices.map(math.isfinite)
        | (prices <= 0)
    )

    if invalid_mask.any():
        invalid_tickers = stock_data.loc[
            invalid_mask, "Ticker"
        ].astype(str).tolist()

        raise HTTPException(
            status_code=503,
            detail=(
                "Invalid stock prices received for: "
                + ", ".join(invalid_tickers)
            )
        )


# --------------------------------------------------
# HOME
# --------------------------------------------------

@app.get("/")
def home():
    return {
        "message": "Equal Weights Portfolio API is running."
    }


# --------------------------------------------------
# EXCHANGE RATE
# --------------------------------------------------

@app.get("/api/exchange-rate")
def refresh_exchange_rate():
    """Fetch the exchange rate without fetching stock prices."""

    exchange_rate = get_valid_exchange_rate()

    return {
        "exchange_rate": exchange_rate
    }


# --------------------------------------------------
# AVAILABLE STOCKS
# --------------------------------------------------

@app.get("/api/stocks")
def get_stocks():

    try:
        stocks_df = load_stocks()

        exchange_rate = get_valid_exchange_rate()

        stock_data = fetch_stock_data(
            stocks_df,
            show_progress=False
        )

        expected_tickers = stocks_df["Ticker"].tolist()

        validate_stock_data(
            stock_data,
            expected_tickers
        )

        return {
            "exchange_rate": exchange_rate,
            "stocks": stock_data.to_dict(orient="records"),
        }

    except HTTPException:
        raise

    except FileNotFoundError:
        raise HTTPException(
            status_code=500,
            detail="The stock configuration file could not be found."
        )

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Unable to load stock market data. Please try again."
        )


# --------------------------------------------------
# PORTFOLIO CALCULATION
# --------------------------------------------------

@app.post("/api/calculate")
def calculate(request: PortfolioRequest):

    try:
        stocks_df = load_stocks()

        selected_tickers = request.tickers

        # Check for duplicate tickers.

        if len(selected_tickers) != len(set(selected_tickers)):
            raise HTTPException(
                status_code=400,
                detail="Duplicate stock tickers are not allowed."
            )

        # Validate selected tickers.

        available_tickers = stocks_df["Ticker"].tolist()

        invalid_tickers = [
            ticker
            for ticker in selected_tickers
            if ticker not in available_tickers
        ]

        if invalid_tickers:
            raise HTTPException(
                status_code=400,
                detail=(
                    "Invalid stock tickers: "
                    + ", ".join(invalid_tickers)
                )
            )

        selected_stocks_df = stocks_df[
            stocks_df["Ticker"].isin(selected_tickers)
        ].copy()

        # Retrieve exchange rate.

        exchange_rate = get_valid_exchange_rate()

        # Retrieve selected stock prices.

        stock_data = fetch_stock_data(
            selected_stocks_df,
            show_progress=False
        )

        # Validate all selected stock prices.

        validate_stock_data(
            stock_data,
            selected_tickers
        )

        # Preserve the user's selected stock order.

        stock_data["Ticker"] = pd.Categorical(
            stock_data["Ticker"],
            categories=selected_tickers,
            ordered=True
        )

        stock_data = stock_data.sort_values("Ticker").copy()

        stock_data["Ticker"] = stock_data["Ticker"].astype(str)

        # Calculate portfolio.

        portfolio = calculate_portfolio(
            stock_data,
            request.budget,
            exchange_rate
        )

        # Generate portfolio summary.

        summary = calculate_portfolio_summary(
            portfolio,
            request.budget,
            exchange_rate
        )

        return {
            "summary": summary,
            "stocks": portfolio.to_dict(orient="records"),
        }

    except HTTPException:
        raise

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except FileNotFoundError:
        raise HTTPException(
            status_code=500,
            detail="The stock configuration file could not be found."
        )

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Portfolio calculation failed. Please try again."
        )
