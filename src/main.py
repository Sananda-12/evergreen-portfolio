
import math
from pathlib import Path
from exchange_rate import get_latest_usd_inr
import matplotlib.pyplot as plt
import pandas as pd
import yfinance as yf
from matplotlib.ticker import FuncFormatter


# --------------------------------------------------
# PROJECT PATHS
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_FOLDER = BASE_DIR / "data"
OUTPUT_FOLDER = BASE_DIR / "output"

STOCKS_FILE = DATA_FOLDER / "stocks.csv"


# --------------------------------------------------
# 1. GET PORTFOLIO BUDGET
# --------------------------------------------------

def get_budget():

    while True:
        try:
            budget = float(
                input("Enter your portfolio budget in INR: â‚¹")
            )

            if not math.isfinite(budget):
                print("Please enter a finite number.")
                continue

            if budget <= 0:
                print("Budget must be greater than zero.")
                continue

            return budget

        except ValueError:
            print("Please enter a valid numeric budget.")


# --------------------------------------------------
# 2. LOAD STOCK TICKERS
# --------------------------------------------------

def load_stocks():

    try:
        stocks = pd.read_csv(STOCKS_FILE)

        if stocks.empty or "Ticker" not in stocks.columns:
            raise ValueError(
                "CSV must contain a non-empty Ticker column."
            )

        stocks["Ticker"] = (
            stocks["Ticker"]
            .astype(str)
            .str.strip()
            .str.upper()
        )

        stocks = stocks[
            stocks["Ticker"] != ""
        ].drop_duplicates(subset="Ticker")

        if stocks.empty:
            raise ValueError("No valid stock tickers found.")

        return stocks.reset_index(drop=True)

    except FileNotFoundError:
        raise FileNotFoundError(
            f"Stock file not found: {STOCKS_FILE}"
        )


# --------------------------------------------------
# 3. GET USD/INR EXCHANGE RATE
# --------------------------------------------------

def get_exchange_rate():
    """
    Retrieve the latest published USD/INR reference rate
    from Frankfurter.

    This function is shared by the portfolio calculator
    and the API to maintain a consistent exchange rate.
    """

    try:
        rate_data = get_latest_usd_inr()
        rate = float(rate_data["exchange_rate"])

        if not math.isfinite(rate) or rate <= 0:
            raise ValueError("Invalid USD/INR exchange rate.")

        return rate

    except Exception as error:
        raise RuntimeError(
            f"Unable to retrieve USD/INR exchange rate: {error}"
        ) from error

# --------------------------------------------------
# 4. FETCH STOCK DATA
# --------------------------------------------------

def fetch_stock_data(stocks, show_progress=True):

    if stocks.empty or "Ticker" not in stocks.columns:
        raise ValueError("A valid stock DataFrame is required.")

    portfolio = []

    if show_progress:
        print("\nFETCHING STOCK DATA...")

    for ticker in stocks["Ticker"]:

        try:
            stock = yf.Ticker(ticker)
            history = stock.history(period="5d")

            if history.empty:
                if show_progress:
                    print(
                        f"Skipping {ticker}: Price data unavailable."
                    )
                continue

            prices = history["Close"].dropna()

            if prices.empty:
                if show_progress:
                    print(
                        f"Skipping {ticker}: No valid closing price."
                    )
                continue

            price = float(prices.iloc[-1])

            if not math.isfinite(price) or price <= 0:
                if show_progress:
                    print(
                        f"Skipping {ticker}: Invalid stock price."
                    )
                continue

            try:
                market_cap = stock.info.get("marketCap")
            except Exception:
                market_cap = None

                if show_progress:
                    print(
                        f"Notice: Market cap unavailable for {ticker}."
                    )

            portfolio.append({
                "Ticker": ticker,
                "Price_USD": price,
                "Market_Cap_USD": market_cap
            })

            if show_progress:
                print(f"Successfully retrieved: {ticker}")

        except Exception as error:
            if show_progress:
                print(
                    f"Skipping {ticker}: "
                    f"Data retrieval failed ({error})."
                )

    if not portfolio:
        raise RuntimeError(
            "No valid stock data retrieved. "
            "Check your internet connection and ticker symbols."
        )

    return pd.DataFrame(portfolio)


# --------------------------------------------------
# 5. CALCULATE PORTFOLIO
# --------------------------------------------------

def calculate_portfolio(
    portfolio_df,
    budget_inr,
    exchange_rate
):

    if not math.isfinite(float(budget_inr)) or budget_inr <= 0:
        raise ValueError("Budget must be a positive finite number.")

    if not math.isfinite(float(exchange_rate)) or exchange_rate <= 0:
        raise ValueError("Exchange rate must be positive and finite.")

    if portfolio_df.empty:
        raise ValueError("Cannot calculate an empty portfolio.")

    required_columns = ["Ticker", "Price_USD"]

    for column in required_columns:
        if column not in portfolio_df.columns:
            raise ValueError(
                f"Missing required column: {column}"
            )

    portfolio_df = portfolio_df.copy()

    portfolio_df["Price_USD"] = pd.to_numeric(
        portfolio_df["Price_USD"],
        errors="coerce"
    )

    if (
        portfolio_df["Price_USD"].isna().any()
        or not portfolio_df["Price_USD"].map(math.isfinite).all()
        or (portfolio_df["Price_USD"] <= 0).any()
    ):
        raise ValueError("Stock prices must be positive finite numbers.")

    budget_inr = float(budget_inr)
    exchange_rate = float(exchange_rate)

    # Convert INR budget into USD.

    budget_usd = budget_inr / exchange_rate

    # Equal allocation for every valid stock.

    number_of_stocks = len(portfolio_df)

    allocation_per_stock = (
        budget_usd / number_of_stocks
    )

    portfolio_df["Allocation_USD"] = allocation_per_stock

    portfolio_df["Allocation_INR"] = (
        allocation_per_stock * exchange_rate
    )

    # Fractional share calculation.

    portfolio_df["Fractional_Shares"] = (
        allocation_per_stock / portfolio_df["Price_USD"]
    )

    portfolio_df["Fractional_Investment_USD"] = (
        portfolio_df["Fractional_Shares"]
        * portfolio_df["Price_USD"]
    )

    portfolio_df["Fractional_Investment_INR"] = (
        portfolio_df["Fractional_Investment_USD"]
        * exchange_rate
    )

    # Whole share calculation.

    portfolio_df["Whole_Shares"] = (
        allocation_per_stock // portfolio_df["Price_USD"]
    ).astype(int)

    portfolio_df["Whole_Investment_USD"] = (
        portfolio_df["Whole_Shares"]
        * portfolio_df["Price_USD"]
    )

    portfolio_df["Whole_Investment_INR"] = (
        portfolio_df["Whole_Investment_USD"]
        * exchange_rate
    )

    # Remaining cash for each stock allocation.

    portfolio_df["Fractional_Remaining_INR"] = (
        portfolio_df["Allocation_INR"]
        - portfolio_df["Fractional_Investment_INR"]
    )

    portfolio_df["Whole_Remaining_INR"] = (
        portfolio_df["Allocation_INR"]
        - portfolio_df["Whole_Investment_INR"]
    )

    return portfolio_df


# --------------------------------------------------
# 6. CALCULATE PORTFOLIO SUMMARY
# --------------------------------------------------

def calculate_portfolio_summary(
    portfolio_df,
    budget_inr,
    exchange_rate
):

    fractional_invested = float(
        portfolio_df["Fractional_Investment_INR"].sum()
    )

    whole_invested = float(
        portfolio_df["Whole_Investment_INR"].sum()
    )

    fractional_cash = budget_inr - fractional_invested
    whole_cash = budget_inr - whole_invested

    # Remove tiny floating-point differences.

    if abs(fractional_cash) < 0.01:
        fractional_cash = 0.0

    if abs(whole_cash) < 0.01:
        whole_cash = 0.0

    return {
        "budget_inr": float(budget_inr),
        "budget_usd": float(budget_inr / exchange_rate),
        "exchange_rate": float(exchange_rate),
        "number_of_stocks": len(portfolio_df),
        "allocation_per_stock_inr": float(
            portfolio_df["Allocation_INR"].iloc[0]
        ),
        "allocation_per_stock_usd": float(
            portfolio_df["Allocation_USD"].iloc[0]
        ),
        "fractional_invested": fractional_invested,
        "whole_invested": whole_invested,
        "fractional_remaining": fractional_cash,
        "whole_remaining": whole_cash,
        "total_whole_shares": int(
            portfolio_df["Whole_Shares"].sum()
        )
    }


# --------------------------------------------------
# 7. DISPLAY PORTFOLIO SUMMARY
# --------------------------------------------------

def display_summary(
    portfolio_df,
    budget_inr,
    exchange_rate
):

    summary = calculate_portfolio_summary(
        portfolio_df,
        budget_inr,
        exchange_rate
    )

    print("\nPORTFOLIO DETAILS")

    print(f"Portfolio Value: â‚¹{summary['budget_inr']:,.2f}")
    print(f"USD/INR Rate: {summary['exchange_rate']:.2f}")
    print(f"Portfolio Value in USD: ${summary['budget_usd']:,.2f}")
    print(f"Valid Stocks: {summary['number_of_stocks']}")

    print(
        f"Allocation Per Stock: "
        f"${summary['allocation_per_stock_usd']:,.2f}"
    )

    print("\nWHOLE SHARE CHECK")

    for _, row in portfolio_df.iterrows():

        if row["Whole_Shares"] == 0:
            print(
                f"Warning: Insufficient allocation to buy "
                f"one whole share of {row['Ticker']}."
            )

    if summary["total_whole_shares"] == 0:
        print(
            "No whole shares could be purchased with this budget."
        )
    else:
        print(
            f"Total whole shares purchased: "
            f"{summary['total_whole_shares']}"
        )


# --------------------------------------------------
# 8. EXPORT CSV FILES
# --------------------------------------------------

def export_results(portfolio_df, budget_inr):

    OUTPUT_FOLDER.mkdir(parents=True, exist_ok=True)

    fractional_invested = float(
        portfolio_df["Fractional_Investment_INR"].sum()
    )

    whole_invested = float(
        portfolio_df["Whole_Investment_INR"].sum()
    )

    fractional_cash = budget_inr - fractional_invested
    whole_cash = budget_inr - whole_invested

    if abs(fractional_cash) < 0.01:
        fractional_cash = 0.0

    if abs(whole_cash) < 0.01:
        whole_cash = 0.0

    fractional_df = portfolio_df[
        [
            "Ticker",
            "Price_USD",
            "Market_Cap_USD",
            "Fractional_Shares",
            "Fractional_Investment_INR"
        ]
    ]

    whole_df = portfolio_df[
        [
            "Ticker",
            "Price_USD",
            "Market_Cap_USD",
            "Whole_Shares",
            "Whole_Investment_INR"
        ]
    ]

    comparison_df = pd.DataFrame({
        "Metric": [
            "Portfolio Budget",
            "Total Invested",
            "Remaining Cash"
        ],
        "Fractional Shares": [
            budget_inr,
            fractional_invested,
            fractional_cash
        ],
        "Whole Shares": [
            budget_inr,
            whole_invested,
            whole_cash
        ]
    })

    fractional_df.to_csv(
        OUTPUT_FOLDER / "fractional_portfolio.csv",
        index=False
    )

    whole_df.to_csv(
        OUTPUT_FOLDER / "whole_share_portfolio.csv",
        index=False
    )

    comparison_df.to_csv(
        OUTPUT_FOLDER / "portfolio_comparison.csv",
        index=False
    )

    print("\nPORTFOLIO COMPARISON")

    formatted_comparison = comparison_df.copy()

    for column in [
        "Fractional Shares",
        "Whole Shares"
    ]:
        formatted_comparison[column] = (
            formatted_comparison[column].apply(
                lambda value: f"â‚¹{value:,.2f}"
            )
        )

    print(formatted_comparison.to_string(index=False))

    return (
        OUTPUT_FOLDER,
        fractional_invested,
        whole_invested,
        fractional_cash,
        whole_cash
    )


# --------------------------------------------------
# 9. CREATE PROFESSIONAL CHARTS
# --------------------------------------------------

def create_charts(
    portfolio_df,
    output_folder,
    fractional_invested,
    whole_invested,
    fractional_cash,
    whole_cash
):

    currency_formatter = FuncFormatter(
        lambda value, position: f"â‚¹{value:,.0f}"
    )

    # Chart 1: Fractional allocation.

    plt.figure(figsize=(10, 6))

    values = portfolio_df["Fractional_Investment_INR"]
    labels = portfolio_df["Ticker"]

    bars = plt.bar(labels, values)

    plt.title(
        "Fractional Share Allocation",
        fontsize=15,
        fontweight="bold"
    )

    plt.xlabel("Stocks")
    plt.ylabel("Investment (INR)")
    plt.gca().yaxis.set_major_formatter(currency_formatter)

    for bar, value in zip(bars, values):

        percentage = (
            value / fractional_invested * 100
            if fractional_invested > 0 else 0
        )

        plt.text(
            bar.get_x() + bar.get_width() / 2,
            bar.get_height(),
            f"â‚¹{value:,.0f}\n{percentage:.1f}%",
            ha="center",
            va="bottom",
            fontsize=9
        )

    plt.ylim(0, max(values) * 1.2 if max(values) > 0 else 1)
    plt.grid(axis="y", alpha=0.25)
    plt.tight_layout()

    plt.savefig(
        output_folder / "fractional_allocation.png",
        dpi=300
    )

    plt.close()

    # Chart 2: Whole share investment.

    plt.figure(figsize=(10, 6))

    values = portfolio_df["Whole_Investment_INR"]
    labels = portfolio_df["Ticker"]

    bars = plt.bar(labels, values)

    plt.title(
        "Whole Share Investment",
        fontsize=15,
        fontweight="bold"
    )

    plt.xlabel("Stocks")
    plt.ylabel("Investment (INR)")
    plt.gca().yaxis.set_major_formatter(currency_formatter)

    for bar, value in zip(bars, values):

        plt.text(
            bar.get_x() + bar.get_width() / 2,
            bar.get_height(),
            f"â‚¹{value:,.0f}",
            ha="center",
            va="bottom",
            fontsize=9
        )

    plt.ylim(0, max(values) * 1.2 if max(values) > 0 else 1)
    plt.grid(axis="y", alpha=0.25)
    plt.tight_layout()

    plt.savefig(
        output_folder / "whole_share_investment.png",
        dpi=300
    )

    plt.close()

    # Chart 3: Portfolio utilisation.

    plt.figure(figsize=(9, 6))

    categories = ["Fractional", "Whole Shares"]

    invested = [
        fractional_invested,
        whole_invested
    ]

    remaining = [
        fractional_cash,
        whole_cash
    ]

    plt.bar(
        categories,
        invested,
        label="Invested"
    )

    plt.bar(
        categories,
        remaining,
        bottom=invested,
        label="Remaining Cash"
    )

    plt.title(
        "Portfolio Utilisation Comparison",
        fontsize=15,
        fontweight="bold"
    )

    plt.ylabel("Amount (INR)")
    plt.gca().yaxis.set_major_formatter(currency_formatter)

    for index in range(len(categories)):

        if invested[index] > 0:
            plt.text(
                index,
                invested[index] / 2,
                f"â‚¹{invested[index]:,.0f}",
                ha="center",
                va="center",
                fontsize=9
            )

        if remaining[index] > 0:
            plt.text(
                index,
                invested[index] + remaining[index] / 2,
                f"â‚¹{remaining[index]:,.0f}",
                ha="center",
                va="center",
                fontsize=9
            )

    plt.legend()
    plt.grid(axis="y", alpha=0.25)
    plt.tight_layout()

    plt.savefig(
        output_folder / "portfolio_comparison.png",
        dpi=300
    )

    plt.close()


# --------------------------------------------------
# 10. MAIN FUNCTION
# --------------------------------------------------

def main():

    budget_inr = get_budget()

    stocks = load_stocks()

    exchange_rate = get_exchange_rate()

    portfolio_df = fetch_stock_data(stocks)

    portfolio_df = calculate_portfolio(
        portfolio_df,
        budget_inr,
        exchange_rate
    )

    display_summary(
        portfolio_df,
        budget_inr,
        exchange_rate
    )

    (
        output_folder,
        fractional_invested,
        whole_invested,
        fractional_cash,
        whole_cash
    ) = export_results(
        portfolio_df,
        budget_inr
    )

    create_charts(
        portfolio_df,
        output_folder,
        fractional_invested,
        whole_invested,
        fractional_cash,
        whole_cash
    )

    print(
        "\nALL CSV FILES AND CHARTS EXPORTED SUCCESSFULLY!"
    )

    print(f"Check the output folder: {output_folder}")


# --------------------------------------------------
# 11. RUN PROGRAM
# --------------------------------------------------

if __name__ == "__main__":
    main()

