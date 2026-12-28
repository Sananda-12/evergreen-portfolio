
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CircleDollarSign,
  Layers3,
  Menu,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react';

import ScrollReveal from './components/ScrollReveal.jsx';
import PortfolioBuilder from './components/PortfolioBuilder.jsx';

const faqItems = [
  {
    question: 'What is an equal-weight portfolio?',
    answer:
      'An equal-weight portfolio distributes the investment budget equally across all selected stocks, regardless of their individual market prices or company sizes.',
  },
  {
    question: 'How does Evergreen calculate stock allocation?',
    answer:
      'Evergreen divides your total budget by the number of selected stocks. Each stock receives an equal allocation, which is then used to calculate the number of shares.',
  },
  {
    question: 'What is the difference between fractional and whole shares?',
    answer:
      'Fractional shares allow you to invest in portions of a stock. Whole shares require purchasing complete shares. Evergreen compares both approaches so you can understand the difference in investment and remaining cash.',
  },
  {
    question: 'Where does Evergreen get its stock prices?',
    answer:
      'Evergreen retrieves stock market data through Yahoo Finance using the yfinance Python library. Prices may be delayed or unavailable depending on the data provider.',
  },
  {
    question: 'Where does the USD/INR exchange rate come from?',
    answer:
      'Evergreen uses the Frankfurter API to retrieve the latest published USD/INR reference rate.',
  },
  {
    question: 'How often is the exchange rate checked?',
    answer:
      'Evergreen automatically checks for a newer published exchange rate every five minutes. This does not mean the reference rate itself changes every five minutes.',
  },
  {
    question: 'Why might some money remain uninvested?',
    answer:
      'When purchasing whole shares, the allocated amount may not be enough to purchase another complete share. The unused amount is shown as remaining cash.',
  },
  {
    question: 'Is Evergreen a real investment platform?',
    answer:
      'No. Evergreen is an educational portfolio allocation tool designed to demonstrate investment calculations and compare allocation strategies. It does not execute trades or provide investment advice.',
  },
];

function App() {
  return (
    <div className="app">
      {/* Navigation */}
      <nav className="navbar navbar-expand-lg site-navbar">
        <div className="container">
          <a className="navbar-brand brand" href="#home">
            <span className="brand-icon">
              <Layers3 size={21} />
            </span>
            <span>
              evergreen<span className="brand-dot">.</span>
            </span>
          </a>

          <button
            className="navbar-toggler"
            type="button"
            data-bs-toggle="collapse"
            data-bs-target="#mainNavbar"
            aria-controls="mainNavbar"
            aria-expanded="false"
            aria-label="Toggle navigation"
          >
            <Menu size={23} />
          </button>

          <div className="collapse navbar-collapse" id="mainNavbar">
            <ul className="navbar-nav mx-auto">
              <li className="nav-item">
                <a className="nav-link active" href="#home">Home</a>
              </li>

              <li className="nav-item">
                <a className="nav-link" href="#features">Features</a>
              </li>

              <li className="nav-item">
                <a className="nav-link" href="#portfolio">Portfolio</a>
              </li>

              <li className="nav-item">
                <a className="nav-link" href="#faq">FAQs</a>
              </li>

              <li className="nav-item">
                <a className="nav-link" href="#about">About</a>
              </li>
            </ul>

            <a className="nav-cta" href="#portfolio">
              Explore portfolio <ArrowUpRight size={16} />
            </a>
          </div>
        </div>
      </nav>

      <main>
        {/* Hero Section */}
        <section className="hero-section" id="home">
          <div className="container">
            <div className="row align-items-center">
              <div className="col-lg-6 hero-content">
                <ScrollReveal>
                  <div className="eyebrow">
                    <span className="status-dot"></span>
                    SMARTER PORTFOLIO ALLOCATION
                  </div>

                  <h1>
                    Invest with
                    <br />
                    <span>balance.</span>
                    Grow with
                    <br />
                    intention.
                  </h1>

                  <p className="hero-description">
                    Build an equally weighted stock portfolio with clarity.
                    Compare fractional and whole-share investments and make
                    every allocation count.
                  </p>

                  <div className="hero-actions">
                    <a href="#portfolio" className="primary-button">
                      Build your portfolio <ArrowRight size={18} />
                    </a>

                    <a href="#features" className="secondary-link">
                      Discover how it works <ArrowUpRight size={16} />
                    </a>
                  </div>

                  <div className="hero-note">
                    <ShieldCheck size={17} />
                    <span>
                      Data-driven allocation. Transparent calculations.
                    </span>
                  </div>
                </ScrollReveal>
              </div>

              {/* Hero Chart */}
              <div className="col-lg-6 hero-visual">
                <ScrollReveal delay={0.2} y={45}>
                  <div className="visual-glow"></div>

                  <div className="chart-card">
                    <div className="chart-card-header">
                      <div>
                        <span className="chart-label">
                          PORTFOLIO OVERVIEW
                        </span>
                        <h3>Balanced growth</h3>
                      </div>

                      <span className="chart-icon">
                        <TrendingUp size={20} />
                      </span>
                    </div>

                    <div className="chart-value">
                      <span>₹1,00,000</span>
                      <span className="chart-change">
                        <ArrowUpRight size={15} />
                        Equal allocation
                      </span>
                    </div>

                    <div className="chart-area">
                      <div className="chart-y-labels">
                        <span>100k</span>
                        <span>75k</span>
                        <span>50k</span>
                        <span>25k</span>
                      </div>

                      <svg
                        className="growth-chart"
                        viewBox="0 0 480 190"
                        preserveAspectRatio="none"
                        role="img"
                        aria-label="Illustrative rising portfolio chart"
                      >
                        <defs>
                          <linearGradient
                            id="chartFill"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="0%"
                              stopColor="#A3B18A"
                              stopOpacity="0.4"
                            />
                            <stop
                              offset="100%"
                              stopColor="#A3B18A"
                              stopOpacity="0"
                            />
                          </linearGradient>
                        </defs>

                        {[35, 80, 125, 170].map((y) => (
                          <line
                            key={y}
                            x1="0"
                            y1={y}
                            x2="480"
                            y2={y}
                            className="chart-grid-line"
                          />
                        ))}

                        <path
                          className="chart-fill"
                          d="M0 155 C35 145 45 120 85 130 S130 95 165 112 S215 65 250 90 S300 55 330 72 S380 25 410 48 S455 15 480 22 L480 190 L0 190 Z"
                        />

                        <path
                          className="chart-line"
                          d="M0 155 C35 145 45 120 85 130 S130 95 165 112 S215 65 250 90 S300 55 330 72 S380 25 410 48 S455 15 480 22"
                        />

                        <circle
                          cx="480"
                          cy="22"
                          r="5"
                          className="chart-endpoint"
                        />
                      </svg>
                    </div>

                    <div className="chart-months">
                      <span>JAN</span>
                      <span>MAR</span>
                      <span>MAY</span>
                      <span>JUL</span>
                      <span>SEP</span>
                      <span>DEC</span>
                    </div>

                    <div className="chart-card-footer">
                      <span>
                        <span className="legend-dot"></span>
                        Illustrative chart
                      </span>
                      <span>Equal-weight strategy</span>
                    </div>
                  </div>

                  <div className="floating-card floating-card-top">
                    <div className="floating-icon">
                      <Wallet size={18} />
                    </div>
                    <div>
                      <span>Investment approach</span>
                      <strong>Equal weights</strong>
                    </div>
                  </div>

                  <div className="floating-card floating-card-bottom">
                    <div className="floating-icon">
                      <BarChart3 size={18} />
                    </div>
                    <div>
                      <span>Allocation method</span>
                      <strong>Across all stocks</strong>
                    </div>
                  </div>
                </ScrollReveal>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section className="features-section" id="features">
          <div className="container">
            <ScrollReveal>
              <div className="section-heading">
                <span className="section-eyebrow">THE APPROACH</span>

                <h2>Simple allocation. Clear decisions.</h2>

                <p>
                  Understand how your budget is distributed before you build
                  your portfolio.
                </p>
              </div>
            </ScrollReveal>

            <div className="row g-4">
              <div className="col-md-4">
                <ScrollReveal delay={0.1}>
                  <div className="feature-card">
                    <div className="feature-icon">
                      <CircleDollarSign />
                    </div>

                    <h3>Equal allocation</h3>

                    <p>
                      Divide your investment budget equally among your selected
                      stocks.
                    </p>
                  </div>
                </ScrollReveal>
              </div>

              <div className="col-md-4">
                <ScrollReveal delay={0.25}>
                  <div className="feature-card">
                    <div className="feature-icon">
                      <BarChart3 />
                    </div>

                    <h3>Two investment views</h3>

                    <p>
                      Compare fractional shares with whole-share purchases and
                      remaining cash.
                    </p>
                  </div>
                </ScrollReveal>
              </div>

              <div className="col-md-4">
                <ScrollReveal delay={0.4}>
                  <div className="feature-card">
                    <div className="feature-icon">
                      <ShieldCheck />
                    </div>

                    <h3>Transparent results</h3>

                    <p>
                      Review stock prices, allocation values and downloadable
                      portfolio reports.
                    </p>
                  </div>
                </ScrollReveal>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Portfolio Builder */}
        <section className="portfolio-section" id="portfolio">
          <div className="container">
            <ScrollReveal y={45}>
              <PortfolioBuilder />
            </ScrollReveal>
          </div>
        </section>

        {/* Frequently Asked Questions */}
        <section className="faq-section" id="faq">
          <div className="container">
            <ScrollReveal>
              <div className="section-heading">
                <span className="section-eyebrow">NEED TO KNOW?</span>

                <h2>Frequently asked questions.</h2>

                <p>
                  Find answers about portfolio allocation, calculations
                  and the data used by Evergreen.
                </p>
              </div>
            </ScrollReveal>

            <div className="faq-list">
              {faqItems.map((item, index) => (
                <ScrollReveal key={item.question} delay={index * 0.05}>
                  <details className="faq-item">
                    <summary className="faq-question">
                      <span>{item.question}</span>
                      <span className="faq-toggle" aria-hidden="true"></span>
                    </summary>

                    <div className="faq-answer">
                      <p>{item.answer}</p>
                    </div>
                  </details>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Statement About Banner */}
      <footer className="site-footer statement-footer" id="about">
        <div className="container statement-footer-container">

          <div className="statement-footer-main">
            <div className="statement-footer-content">
              <span className="statement-eyebrow">
                ABOUT EVERGREEN
              </span>

              <h2>
                Balance begins with
                <br />
                <span>better decisions.</span>
              </h2>

              <p>
                Evergreen is an educational portfolio allocation tool
                that makes equal-weight investing easier to explore.
                Compare investment approaches, understand your allocations,
                and see how portfolio decisions come together.
              </p>
            </div>

            <div className="statement-footer-decoration" aria-hidden="true">
              <span>e.</span>
            </div>
          </div>

          <div className="statement-footer-divider"></div>

          <div className="statement-footer-bottom">
            <a className="navbar-brand brand" href="#home">
              <span className="brand-icon">
                <Layers3 size={19} />
              </span>

              <span>
                evergreen<span className="brand-dot">.</span>
              </span>
            </a>

            <p className="statement-footer-disclaimer">
              An educational portfolio allocation tool.
              Not investment advice.
            </p>

            <span className="copyright">
              © 2026 Evergreen Portfolio
            </span>
          </div>

        </div>
      </footer>
    </div>
  );
}

export default App;
