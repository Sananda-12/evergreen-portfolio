
import streamlit as st
import pandas as pd
from html import escape

# --------------------------------------------------
# PAGE CONFIGURATION
# --------------------------------------------------

st.set_page_config(
    page_title="Equal Weights Portfolio",
    page_icon="📈",
    layout="wide",
    initial_sidebar_state="expanded"
)

# --------------------------------------------------
# FOREST & CREAM + ANIMATIONS
# --------------------------------------------------

st.markdown("""
<style>
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');

:root {
    --forest: #183A32;
    --forest-light: #315C4C;
    --sage: #A3B18A;
    --cream: #F4F1E8;
    --muted: #718276;
    --white: #FFFFFF;
}

.stApp {
    background: var(--cream);
    font-family: 'DM Sans', sans-serif;
}

.block-container {
    max-width: 1250px;
    padding-top: 2rem;
    padding-bottom: 3rem;
}

[data-testid="stSidebar"] {
    background: var(--forest);
}

[data-testid="stSidebar"] * {
    color: var(--cream);
}

[data-testid="stSidebar"] input {
    color: var(--forest) !important;
}

h1, h2, h3 {
    color: var(--forest) !important;
    font-family: 'DM Sans', sans-serif;
}

p {
    color: #53665C;
}

/* Animated hero */

.hero {
    position: relative;
    overflow: hidden;
    background: linear-gradient(120deg, #183A32, #315C4C, #183A32);
    background-size: 200% 200%;
    animation: gradientMove 9s ease infinite;
    border-radius: 20px;
    padding: 45px;
    color: white;
    margin-bottom: 35px;
}

.hero h1 {
    color: #F4F1E8 !important;
    font-size: clamp(30px, 4vw, 48px);
    font-weight: 800;
    line-height: 1.15;
    animation: fadeUp 0.9s ease both;
}

.hero p {
    color: #D6E0D4;
    font-size: 16px;
    animation: fadeUp 1.2s ease both;
}

.hero-label {
    color: #A3B18A;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 2px;
    animation: fadeUp 0.6s ease both;
}

.hero-glow {
    position: absolute;
    width: 250px;
    height: 250px;
    right: -60px;
    top: -90px;
    border-radius: 50%;
    background: rgba(163,177,138,0.15);
    filter: blur(5px);
    animation: floatGlow 7s ease-in-out infinite;
}

.hero-chart {
    display: flex;
    height: 95px;
    align-items: end;
    gap: 9px;
    margin-top: 25px;
    position: relative;
    z-index: 1;
}

.hero-bar {
    flex: 1;
    background: #A3B18A;
    border-radius: 5px 5px 0 0;
    transform-origin: bottom;
    animation: barGrow 1.4s ease both;
    opacity: 0.9;
}

/* Metric cards */

.metric-card {
    background: white;
    border: 1px solid #E3E6DA;
    padding: 23px;
    border-radius: 14px;
    min-height: 112px;
    box-shadow: 0 3px 12px rgba(24,58,50,0.04);
    animation: fadeUp 0.8s ease both;
    transition: transform 0.25s ease, box-shadow 0.25s ease;
}

.metric-card:hover {
    transform: translateY(-6px);
    box-shadow: 0 12px 25px rgba(24,58,50,0.12);
}

.metric-label {
    color: #718276;
    font-size: 13px;
    margin-bottom: 10px;
}

.metric-value {
    color: #183A32;
    font-size: 27px;
    font-weight: 800;
}

.metric-card:nth-child(2) {
    animation-delay: 0.15s;
}

/* Section headings */

.section-label {
    color: #718276;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 1.8px;
    margin-bottom: 5px;
}

/* Allocation chart */

.allocation-item {
    display: flex;
    align-items: center;
    gap: 14px;
    margin: 19px 0;
}

.allocation-ticker {
    width: 65px;
    color: #183A32;
    font-weight: 700;
    font-size: 13px;
}

.allocation-track {
    flex: 1;
    height: 11px;
    background: #E5E9DE;
    border-radius: 20px;
    overflow: hidden;
}

.allocation-fill {
    height: 100%;
    width: 100%;
    background: linear-gradient(90deg, #315C4C, #A3B18A);
    border-radius: 20px;
    transform-origin: left;
    animation: fillBar 1.4s cubic-bezier(.2,.8,.2,1) both;
}

.allocation-amount {
    width: 95px;
    text-align: right;
    font-size: 12px;
    color: #53665C;
}

/* White content panels */

.content-panel {
    background: white;
    border: 1px solid #E3E6DA;
    border-radius: 15px;
    padding: 24px;
    animation: fadeUp 1s ease both;
}

/* Buttons */

.stButton > button {
    background: #315C4C;
    color: white;
    border: none;
    border-radius: 9px;
}

.stButton > button:hover {
    background: #183A32;
    color: white;
}

/* Animations */

@keyframes fadeUp {
    from {
        opacity: 0;
        transform: translateY(22px);
    }
    to {
        opacity: 1;
        transform: translateY(0);
    }
}

@keyframes gradientMove {
    0% { background-position: 0% 50%; }
    50% { background-position: 100% 50%; }
    100% { background-position: 0% 50%; }
}

@keyframes floatGlow {
    0%, 100% { transform: translate(0, 0); }
    50% { transform: translate(-25px, 35px); }
}

@keyframes barGrow {
    from { transform: scaleY(0); }
    to { transform: scaleY(1); }
}

@keyframes fillBar {
    from { transform: scaleX(0); }
    to { transform: scaleX(1); }
}

@media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important;
    }
}
</style>
""", unsafe_allow_html=True)

# --------------------------------------------------
# SIDEBAR
# --------------------------------------------------

with st.sidebar:

    st.markdown("""
    <h2 style="color:#F4F1E8;">EW. PORTFOLIO</h2>
    <p style="color:#A3B18A;">Investment Analytics</p>
    """, unsafe_allow_html=True)

    st.divider()

    st.markdown("### Portfolio Settings")

    budget = st.number_input(
        "Investment Budget (INR)",
        min_value=1000,
        value=100000,
        step=5000
    )

    default_stocks = [
        "AAPL", "MSFT", "GOOGL", "AMZN", "NVDA"
    ]

    selected_stocks = st.multiselect(
        "Select Stocks",
        options=default_stocks,
        default=default_stocks
    )

    additional_stocks = st.text_input(
        "Add Other Tickers",
        placeholder="TSLA, META"
    )

    extra_tickers = [
        ticker.strip().upper()
        for ticker in additional_stocks.split(",")
        if ticker.strip()
    ]

    selected_stocks = list(
        dict.fromkeys(selected_stocks + extra_tickers)
    )

    st.divider()

    st.caption("Equal-weight portfolio analysis")

# --------------------------------------------------
# ANIMATED HERO
# --------------------------------------------------

heights = [35, 50, 42, 65, 55, 78, 63, 90, 72, 100]

bars_html = "".join(
    f'<div class="hero-bar" style="height:{height}%; animation-delay:{i * 0.08}s"></div>'
    for i, height in enumerate(heights)
)

st.markdown(f"""
<div class="hero">
    <div class="hero-glow"></div>
    <div class="hero-label">INVESTMENT ANALYTICS PLATFORM</div>
    <h1>Make every investment count.</h1>
    <p>Analyse your portfolio. Distribute your capital.<br>
    Understand your investment allocation.</p>
    <div class="hero-chart">{bars_html}</div>
</div>
""", unsafe_allow_html=True)

# --------------------------------------------------
# PORTFOLIO METRICS
# --------------------------------------------------

number_of_stocks = len(selected_stocks)

allocation = (
    budget / number_of_stocks
    if number_of_stocks > 0
    else 0
)

st.markdown(
    '<div class="section-label">YOUR PORTFOLIO</div>',
    unsafe_allow_html=True
)

st.subheader("Portfolio at a glance")

col1, col2, col3 = st.columns(3)

metrics = [
    ("Investment Budget", f"₹{budget:,.2f}"),
    ("Selected Stocks", str(number_of_stocks)),
    ("Allocation Per Stock", f"₹{allocation:,.2f}")
]

for column, (label, value) in zip(
    [col1, col2, col3], metrics
):
    with column:
        st.markdown(f"""
        <div class="metric-card">
            <div class="metric-label">{label}</div>
            <div class="metric-value">{value}</div>
        </div>
        """, unsafe_allow_html=True)

st.write("")
st.write("")

# --------------------------------------------------
# ALLOCATION ANALYSIS
# --------------------------------------------------

st.markdown(
    '<div class="section-label">ALLOCATION ANALYSIS</div>',
    unsafe_allow_html=True
)

st.subheader("Your equal-weight distribution")

if selected_stocks:

    left, right = st.columns([1, 1.2])

    with left:

        st.markdown("""
        <div class="content-panel">
        <h4 style="color:#183A32;">Allocation Breakdown</h4>
        """, unsafe_allow_html=True)

        allocation_df = pd.DataFrame({
            "Stock": selected_stocks,
            "Allocation (INR)": [allocation] * number_of_stocks
        })

        st.dataframe(
            allocation_df,
            use_container_width=True,
            hide_index=True,
            column_config={
                "Allocation (INR)": st.column_config.NumberColumn(
                    format="₹%.2f"
                )
            }
        )

        st.markdown("</div>", unsafe_allow_html=True)

    with right:

        st.markdown("""
        <div class="content-panel">
        <h4 style="color:#183A32;">Allocation Visualisation</h4>
        """, unsafe_allow_html=True)

        allocation_html = ""

        for i, ticker in enumerate(selected_stocks):

            safe_ticker = escape(ticker)

            allocation_html += f"""
            <div class="allocation-item">
                <div class="allocation-ticker">{safe_ticker}</div>
                <div class="allocation-track">
                    <div class="allocation-fill"
                    style="animation-delay:{i * 0.12}s"></div>
                </div>
                <div class="allocation-amount">
                    ₹{allocation:,.0f}
                </div>
            </div>
            """

        st.markdown(
            allocation_html + "</div>",
            unsafe_allow_html=True
        )

    st.caption(
        "This is an equal split preview. Actual share quantities "
        "will depend on stock prices."
    )

else:

    st.warning("Select at least one stock to continue.")

# --------------------------------------------------
# STRATEGIES
# --------------------------------------------------

st.write("")
st.markdown(
    '<div class="section-label">PORTFOLIO METHODS</div>',
    unsafe_allow_html=True
)

st.subheader("Explore allocation strategies")

strategy1, strategy2 = st.columns(2)

with strategy1:
    st.markdown("""
    <div class="content-panel">
        <h3>Fractional Shares</h3>
        <p>Distribute your budget across all selected stocks
        using fractional share quantities.</p>
    </div>
    """, unsafe_allow_html=True)

with strategy2:
    st.markdown("""
    <div class="content-panel">
        <h3>Whole Shares</h3>
        <p>Calculate the whole shares that fit within each
        stock's equal allocation and identify remaining cash.</p>
    </div>
    """, unsafe_allow_html=True)

# --------------------------------------------------
# FOOTER
# --------------------------------------------------

st.write("")
st.divider()

st.markdown("""
<div style="text-align:center;padding:15px;">
    <p style="color:#718276;font-size:12px;">
    EW. PORTFOLIO · INVESTMENT ANALYTICS
    </p>
    <p style="color:#718276;font-size:11px;">
    Educational project. Not financial advice.
    </p>
</div>
""", unsafe_allow_html=True)
