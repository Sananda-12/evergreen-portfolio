
import { useEffect, useRef, useState } from 'react';
import {
  Wallet,
  Plus,
  Minus,
  ArrowRight,
  RefreshCw,
  Calculator,
  TrendingUp,
  PieChart,
  AlertCircle,
  LoaderCircle,
  Download,
  FileText,
  X,
} from 'lucide-react';

import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

import AllocationChart from './AllocationChart.jsx';
import './PortfolioBuilder.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

const STOCK_NAMES = {
  AAPL: 'Apple Inc.',
  MSFT: 'Microsoft Corporation',
  GOOGL: 'Alphabet Inc.',
  AMZN: 'Amazon.com Inc.',
  NVDA: 'NVIDIA Corporation',
};

const BUDGET_PRESETS = [25000, 50000, 100000, 200000];

const CHART_COLORS = [
  '#183A32',
  '#315C4C',
  '#82956B',
  '#A3B18A',
  '#C5CEB5',
];

const formatINR = (value = 0) =>
  `₹${Number(value).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatUSD = (value = 0) =>
  `$${Number(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatQuantity = (value = 0) =>
  Number(value).toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 4,
  });

const formatCompactINR = (value = 0) => {
  const amount = Number(value);

  if (!Number.isFinite(amount)) return 'INR 0';

  const absolute = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';

  if (absolute >= 10000000) {
    return `${sign}INR ${(absolute / 10000000).toFixed(2)}Cr`;
  }

  if (absolute >= 100000) {
    return `${sign}INR ${(absolute / 100000).toFixed(2)}L`;
  }

  if (absolute >= 1000) {
    return `${sign}INR ${(absolute / 1000).toFixed(2)}K`;
  }

  return `${sign}INR ${absolute.toFixed(2)}`;
};

const escapeCSV = (value) => {
  const text = String(value ?? '');
  return `"${text.replace(/"/g, '""')}"`;
};


// --------------------------------------------------
// API ERROR HANDLING
// --------------------------------------------------

const getErrorMessage = (detail, fallback) => {
  if (!detail) return fallback;

  if (typeof detail === 'string') {
    return detail;
  }

  if (Array.isArray(detail)) {
    const messages = detail.map((item) => {
      const field = Array.isArray(item.loc)
        ? item.loc.filter((part) => part !== 'body').join(' → ')
        : '';

      const message = item.msg || 'Invalid input';

      return field ? `${field}: ${message}` : message;
    });

    return messages.join('. ');
  }

  return fallback;
};

const fetchAPI = async (url, options = {}) => {
  let response;

  try {
    response = await fetch(url, options);
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('The request was cancelled.');
    }

    throw new Error(
      'Unable to connect to the portfolio server. Check your internet connection and make sure the backend is running.'
    );
  }

  let data;

  try {
    data = await response.json();
  } catch {
    throw new Error(
      'The server returned an invalid response. Please try again.'
    );
  }

  if (!response.ok) {
    const message = getErrorMessage(
      data.detail,
      `Request failed with status ${response.status}.`
    );

    throw new Error(message);
  }

  return data;
};


// --------------------------------------------------
// VALIDATE API RESPONSE
// --------------------------------------------------

const formatPortfolioResults = (data) => {
  if (
    !data ||
    !data.summary ||
    !Array.isArray(data.stocks) ||
    data.stocks.length === 0
  ) {
    throw new Error(
      'The server returned incomplete portfolio data. Please calculate again.'
    );
  }

  const summary = data.summary;
  const rate = Number(summary.exchange_rate);

  if (!Number.isFinite(rate) || rate <= 0) {
    throw new Error(
      'The server returned an invalid exchange rate.'
    );
  }

  const requiredSummaryFields = [
    'budget_inr',
    'budget_usd',
    'allocation_per_stock_inr',
    'allocation_per_stock_usd',
    'fractional_invested',
    'whole_invested',
    'whole_remaining',
    'total_whole_shares',
  ];

  for (const field of requiredSummaryFields) {
    if (!Number.isFinite(Number(summary[field]))) {
      throw new Error(
        `The server returned invalid portfolio information: ${field}.`
      );
    }
  }

  const stockResults = data.stocks.map((stock) => {
    const requiredFields = [
      'Price_USD',
      'Allocation_USD',
      'Allocation_INR',
      'Fractional_Shares',
      'Whole_Shares',
      'Fractional_Investment_USD',
      'Fractional_Investment_INR',
      'Whole_Investment_USD',
      'Whole_Investment_INR',
      'Whole_Remaining_INR',
      'Fractional_Remaining_INR',
    ];

    for (const field of requiredFields) {
      if (!Number.isFinite(Number(stock[field]))) {
        throw new Error(
          `Invalid market data received for ${stock.Ticker || 'a selected stock'} (${field}).`
        );
      }
    }

    if (Number(stock.Price_USD) <= 0) {
      throw new Error(
        `The stock price for ${stock.Ticker} is invalid.`
      );
    }

    return {
      ticker: stock.Ticker,
      name: STOCK_NAMES[stock.Ticker] || stock.Ticker,

      priceUSD: Number(stock.Price_USD),
      priceINR: Number(stock.Price_USD) * rate,

      allocationUSD: Number(stock.Allocation_USD),
      allocationINR: Number(stock.Allocation_INR),

      fractionalQuantity: Number(stock.Fractional_Shares),
      wholeQuantity: Number(stock.Whole_Shares),

      fractionalInvestmentUSD: Number(
        stock.Fractional_Investment_USD
      ),
      fractionalInvestmentINR: Number(
        stock.Fractional_Investment_INR
      ),

      wholeInvestmentUSD: Number(
        stock.Whole_Investment_USD
      ),
      wholeInvestmentINR: Number(
        stock.Whole_Investment_INR
      ),

      leftoverINR: Number(stock.Whole_Remaining_INR),
      fractionalRemainingINR: Number(
        stock.Fractional_Remaining_INR
      ),

      marketCapUSD: Number(stock.Market_Cap_USD || 0),
    };
  });

  return {
    exchangeRate: rate,

    stockResults,

    budgetINR: Number(summary.budget_inr),
    budgetUSD: Number(summary.budget_usd),

    allocationINR: Number(
      summary.allocation_per_stock_inr
    ),
    allocationUSD: Number(
      summary.allocation_per_stock_usd
    ),

    fractionalInvestedINR: Number(
      summary.fractional_invested
    ),
    fractionalInvestedUSD:
      Number(summary.fractional_invested) / rate,

    wholeInvestedINR: Number(summary.whole_invested),
    wholeInvestedUSD:
      Number(summary.whole_invested) / rate,

    remainingCashINR: Number(summary.whole_remaining),
    remainingCashUSD:
      Number(summary.whole_remaining) / rate,

    totalWholeShares: Number(summary.total_whole_shares),
  };
};


// --------------------------------------------------
// PDF WATERMARK
// --------------------------------------------------

const createWatermarkImage = () => {
  const canvas = document.createElement('canvas');

  canvas.width = 1400;
  canvas.height = 450;

  const context = canvas.getContext('2d');

  if (!context) {
    throw new Error('Unable to generate the PDF watermark.');
  }

  context.clearRect(0, 0, canvas.width, canvas.height);

  context.save();
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate(-Math.PI / 10);

  context.globalAlpha = 0.09;
  context.fillStyle = '#82956B';
  context.font = 'bold 170px Arial';
  context.textAlign = 'center';
  context.textBaseline = 'middle';

  context.fillText('evergreen.', 0, 0);
  context.restore();

  return canvas.toDataURL('image/png');
};


// --------------------------------------------------
// PDF DONUT CHART
// --------------------------------------------------

const createDonutChartImage = (stocks) => {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');

  canvas.width = 600;
  canvas.height = 600;

  if (!context) {
    throw new Error('Unable to generate the allocation chart.');
  }

  const centerX = 300;
  const centerY = 300;
  const outerRadius = 240;
  const innerRadius = 145;

  const total = stocks.reduce(
    (sum, stock) => sum + stock.allocationINR,
    0
  );

  let startAngle = -Math.PI / 2;

  stocks.forEach((stock, index) => {
    const proportion =
      total > 0 ? stock.allocationINR / total : 0;

    const endAngle = startAngle + proportion * Math.PI * 2;

    context.beginPath();

    context.arc(
      centerX,
      centerY,
      outerRadius,
      startAngle,
      endAngle
    );

    context.arc(
      centerX,
      centerY,
      innerRadius,
      endAngle,
      startAngle,
      true
    );

    context.closePath();

    context.fillStyle =
      CHART_COLORS[index % CHART_COLORS.length];

    context.fill();

    startAngle = endAngle;
  });

  context.fillStyle = '#183A32';
  context.textAlign = 'center';
  context.textBaseline = 'middle';

  context.font = 'bold 38px Arial';
  context.fillText('EQUAL', centerX, centerY - 15);

  context.font = '26px Arial';
  context.fillText('WEIGHTS', centerX, centerY + 28);

  return canvas.toDataURL('image/png');
};


// ==================================================
// PORTFOLIO BUILDER COMPONENT
// ==================================================

function PortfolioBuilder() {
  const [budget, setBudget] = useState('100000');
  const [availableStocks, setAvailableStocks] = useState([]);
  const [selectedStocks, setSelectedStocks] = useState([]);
  const [exchangeRate, setExchangeRate] = useState(null);
  const [latestExchangeRate, setLatestExchangeRate] = useState(null);
  const [rateStatus, setRateStatus] = useState('checking');
  const [lastRateCheck, setLastRateCheck] = useState(null);

  const [results, setResults] = useState(null);

  const [loadingStocks, setLoadingStocks] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const [refreshingMarketData, setRefreshingMarketData] = useState(false);

  // TOAST NOTIFICATION STATE
  const [toast, setToast] = useState({
    message: '',
    visible: false,
  });

  const toastTimerRef = useRef(null);
  const toastClearTimerRef = useRef(null);

  const numericBudget = Number(budget);

  const allocation =
    selectedStocks.length > 0 &&
    Number.isFinite(numericBudget) &&
    numericBudget > 0
      ? numericBudget / selectedStocks.length
      : 0;


  // --------------------------------------------------
  // SHOW ERROR TOAST
  // --------------------------------------------------

  const showError = (message) => {
    clearTimeout(toastTimerRef.current);
    clearTimeout(toastClearTimerRef.current);

    setToast({
      message,
      visible: true,
    });

    toastTimerRef.current = setTimeout(() => {
      setToast((current) => ({
        ...current,
        visible: false,
      }));

      toastClearTimerRef.current = setTimeout(() => {
        setToast((current) =>
          current.visible
            ? current
            : { message: '', visible: false }
        );
      }, 450);
    }, 4000);
  };


  // --------------------------------------------------
  // DISMISS ERROR TOAST
  // --------------------------------------------------

  const dismissToast = () => {
    clearTimeout(toastTimerRef.current);
    clearTimeout(toastClearTimerRef.current);

    setToast((current) => ({
      ...current,
      visible: false,
    }));

    toastClearTimerRef.current = setTimeout(() => {
      setToast({
        message: '',
        visible: false,
      });
    }, 450);
  };


  // --------------------------------------------------
  // CLEAN UP TOAST TIMERS
  // --------------------------------------------------

  useEffect(() => {
    return () => {
      clearTimeout(toastTimerRef.current);
      clearTimeout(toastClearTimerRef.current);
    };
  }, []);


  // --------------------------------------------------
  // FETCH AVAILABLE STOCKS
  // --------------------------------------------------

  useEffect(() => {
    const fetchStocks = async () => {
      try {
        setLoadingStocks(true);

        const data = await fetchAPI(
          `${API_URL}/api/stocks`
        );

        if (
          !Array.isArray(data.stocks) ||
          data.stocks.length === 0
        ) {
          throw new Error(
            'No stock data is currently available. Please try again later.'
          );
        }

        const rate = Number(data.exchange_rate);

        if (!Number.isFinite(rate) || rate <= 0) {
          throw new Error(
            'The server returned an invalid exchange rate.'
          );
        }

        const invalidStocks = data.stocks.filter((stock) => {
          const price = Number(stock.Price_USD);

          return (
            !stock.Ticker ||
            !Number.isFinite(price) ||
            price <= 0
          );
        });

        if (invalidStocks.length > 0) {
          throw new Error(
            'Invalid stock prices were received. Please refresh the market data.'
          );
        }

        const formattedStocks = data.stocks.map((stock) => ({
          ticker: stock.Ticker,
          name: STOCK_NAMES[stock.Ticker] || stock.Ticker,
          price: Number(stock.Price_USD),
          marketCap: Number(stock.Market_Cap_USD || 0),
        }));

        setAvailableStocks(formattedStocks);

        setSelectedStocks(
          formattedStocks.map((stock) => stock.ticker)
        );

        setExchangeRate(rate);
        setLatestExchangeRate(rate);
        setRateStatus('current');
        setLastRateCheck(new Date());

      } catch (err) {
        showError(
          err.message ||
          'Unable to load stock data. Please try again.'
        );
      } finally {
        setLoadingStocks(false);
      }
    };

    fetchStocks();
  }, []);


  // --------------------------------------------------
  // CHECK FOR A NEW EXCHANGE RATE EVERY FIVE MINUTES
  // --------------------------------------------------

  useEffect(() => {
    if (!Number.isFinite(exchangeRate) || exchangeRate <= 0) {
      return undefined;
    }

    let isActive = true;

    const checkLatestExchangeRate = async () => {
      try {
        const data = await fetchAPI(`${API_URL}/api/exchange-rate`);
        const latestRate = Number(data.exchange_rate);

        if (!Number.isFinite(latestRate) || latestRate <= 0) {
          throw new Error('The exchange rate returned by the server is invalid.');
        }

        if (!isActive) return;

        setLatestExchangeRate(latestRate);
        setLastRateCheck(new Date());
        setRateStatus(
          Math.abs(latestRate - exchangeRate) > 0.000001
            ? 'available'
            : 'current'
        );
      } catch (error) {
        if (!isActive) return;
        setRateStatus('error');
      }
    };

    const intervalId = setInterval(
      checkLatestExchangeRate,
      5 * 60 * 1000
    );

    return () => {
      isActive = false;
      clearInterval(intervalId);
    };
  }, [exchangeRate]);


  // --------------------------------------------------
  // UPDATE MARKET DATA
  // --------------------------------------------------

  const updateMarketData = async () => {
    if (refreshingMarketData || calculating || loadingStocks) {
      return;
    }

    try {
      setRefreshingMarketData(true);

      if (!results) {
        const data = await fetchAPI(
          `${API_URL}/api/exchange-rate`
        );

        const latestRate = Number(data.exchange_rate);

        if (!Number.isFinite(latestRate) || latestRate <= 0) {
          throw new Error(
            'The exchange rate returned by the server is invalid.'
          );
        }

        setExchangeRate(latestRate);
        setLatestExchangeRate(latestRate);
        setRateStatus('current');
        setLastRateCheck(new Date());
        return;
      }

      if (!Number.isFinite(numericBudget) || numericBudget <= 0) {
        throw new Error(
          'Please enter a valid investment budget greater than zero.'
        );
      }

      if (selectedStocks.length === 0) {
        throw new Error(
          'Please select at least one stock.'
        );
      }

      const data = await fetchAPI(
        `${API_URL}/api/calculate`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            budget: numericBudget,
            tickers: selectedStocks,
          }),
        }
      );

      const updatedResults = formatPortfolioResults(data);

      setExchangeRate(updatedResults.exchangeRate);
      setLatestExchangeRate(updatedResults.exchangeRate);
      setRateStatus('current');
      setLastRateCheck(new Date());
      setResults(updatedResults);

      setAvailableStocks((currentStocks) =>
        currentStocks.map((stock) => {
          const updatedStock = data.stocks.find(
            (item) => item.Ticker === stock.ticker
          );

          if (!updatedStock) return stock;

          return {
            ...stock,
            price: Number(updatedStock.Price_USD),
            marketCap: Number(updatedStock.Market_Cap_USD || 0),
          };
        })
      );

    } catch (err) {
      showError(
        err.message ||
        'Unable to update market data. Please try again.'
      );
    } finally {
      setRefreshingMarketData(false);
    }
  };


  // --------------------------------------------------
  // STOCK SELECTION
  // --------------------------------------------------

  const toggleStock = (ticker) => {
    setSelectedStocks((currentStocks) =>
      currentStocks.includes(ticker)
        ? currentStocks.filter((stock) => stock !== ticker)
        : [...currentStocks, ticker]
    );

    setResults(null);
  };


  // --------------------------------------------------
  // RESET PORTFOLIO
  // --------------------------------------------------

  const resetPortfolio = () => {
    setBudget('100000');

    setSelectedStocks(
      availableStocks.map((stock) => stock.ticker)
    );

    setResults(null);
  };


  // --------------------------------------------------
  // CSV EXPORT
  // --------------------------------------------------

  const exportPortfolioCSV = () => {
    if (!results || results.stockResults.length === 0) {
      showError('Calculate your portfolio before exporting.');
      return;
    }

    try {
      const rows = [
        ['EQUAL WEIGHTS PORTFOLIO REPORT'],
        [],
        ['PORTFOLIO SUMMARY'],
        ['Metric', 'Value'],
        ['Total Budget (INR)', results.budgetINR.toFixed(2)],
        ['Total Budget (USD)', results.budgetUSD.toFixed(2)],
        ['Exchange Rate (INR per USD)', exchangeRate?.toFixed(4) ?? ''],
        ['Number of Stocks', results.stockResults.length],
        ['Allocation Per Stock (INR)', results.allocationINR.toFixed(2)],
        ['Allocation Per Stock (USD)', results.allocationUSD.toFixed(2)],
        ['Fractional Investment (INR)', results.fractionalInvestedINR.toFixed(2)],
        ['Whole-Share Investment (INR)', results.wholeInvestedINR.toFixed(2)],
        ['Remaining Cash (INR)', results.remainingCashINR.toFixed(2)],
        ['Total Whole Shares', results.totalWholeShares],
        [],
        ['STOCK-WISE BREAKDOWN'],
        [
          'Ticker',
          'Company',
          'Price (USD)',
          'Price (INR)',
          'Allocation (INR)',
          'Allocation (USD)',
          'Fractional Shares',
          'Fractional Investment (INR)',
          'Whole Shares',
          'Whole Investment (INR)',
          'Remaining Cash (INR)',
        ],
      ];

      results.stockResults.forEach((stock) => {
        rows.push([
          stock.ticker,
          stock.name,
          stock.priceUSD.toFixed(2),
          stock.priceINR.toFixed(2),
          stock.allocationINR.toFixed(2),
          stock.allocationUSD.toFixed(2),
          stock.fractionalQuantity.toFixed(4),
          stock.fractionalInvestmentINR.toFixed(2),
          stock.wholeQuantity,
          stock.wholeInvestmentINR.toFixed(2),
          stock.leftoverINR.toFixed(2),
        ]);
      });

      rows.push(
        [],
        [
          'TOTAL',
          '',
          '',
          '',
          results.budgetINR.toFixed(2),
          '',
          '',
          results.fractionalInvestedINR.toFixed(2),
          results.totalWholeShares,
          results.wholeInvestedINR.toFixed(2),
          results.remainingCashINR.toFixed(2),
        ]
      );

      const csvContent = rows
        .map((row) => row.map(escapeCSV).join(','))
        .join('\r\n');

      const blob = new Blob(
        ['\uFEFF' + csvContent],
        { type: 'text/csv;charset=utf-8;' }
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');

      const date = new Date().toISOString().slice(0, 10);

      link.href = url;
      link.download = `equal-weights-portfolio-${date}.csv`;

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setTimeout(() => URL.revokeObjectURL(url), 1000);

    } catch (err) {
      console.error('CSV export error:', err);
      showError('Unable to export the CSV file. Please try again.');
    }
  };


  // --------------------------------------------------
  // PDF EXPORT
  // --------------------------------------------------

  const exportPortfolioPDF = () => {
    if (!results || results.stockResults.length === 0) {
      showError('Calculate your portfolio before exporting.');
      return;
    }

    try {
      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 12;

      const watermarkImage = createWatermarkImage();
      const watermarkedPages = new Set();

      const addWatermark = () => {
        const currentPage =
          doc.internal.getCurrentPageInfo().pageNumber;

        if (watermarkedPages.has(currentPage)) return;

        doc.addImage(
          watermarkImage,
          'PNG',
          23,
          68,
          250,
          80,
          undefined,
          'FAST'
        );

        watermarkedPages.add(currentPage);
      };

      const date = new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });

      addWatermark();

      doc.setFillColor(24, 58, 50);
      doc.rect(0, 0, pageWidth, 34, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(19);
      doc.text('evergreen.', margin, 15);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text('EQUAL WEIGHTS PORTFOLIO REPORT', margin, 23);

      doc.setFontSize(9);
      doc.text(`Generated: ${date}`, pageWidth - margin, 17, {
        align: 'right',
      });

      const cards = [
        {
          label: 'TOTAL BUDGET',
          value: formatCompactINR(results.budgetINR),
          detail: formatUSD(results.budgetUSD),
        },
        {
          label: 'SELECTED STOCKS',
          value: String(results.stockResults.length),
          detail: 'Companies',
        },
        {
          label: 'ALLOCATION PER STOCK',
          value: formatCompactINR(results.allocationINR),
          detail: formatUSD(results.allocationUSD),
        },
        {
          label: 'EXCHANGE RATE',
          value: exchangeRate
            ? `INR ${exchangeRate.toFixed(2)}`
            : 'N/A',
          detail: 'Per USD',
        },
      ];

      const cardGap = 5;
      const cardWidth =
        (pageWidth - margin * 2 - cardGap * 3) / 4;

      cards.forEach((card, index) => {
        const x = margin + index * (cardWidth + cardGap);
        const y = 41;

        doc.setFillColor(244, 241, 232);
        doc.roundedRect(x, y, cardWidth, 24, 2, 2, 'F');

        doc.setTextColor(113, 130, 118);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.text(card.label, x + 4, y + 6);

        doc.setTextColor(24, 58, 50);
        doc.setFontSize(12);
        doc.text(card.value, x + 4, y + 14);

        doc.setTextColor(113, 130, 118);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.text(card.detail, x + 4, y + 20);
      });

      doc.setTextColor(24, 58, 50);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('PORTFOLIO ALLOCATION', margin, 77);

      const chartImage = createDonutChartImage(results.stockResults);

      doc.addImage(
        chartImage,
        'PNG',
        margin + 2,
        81,
        48,
        48
      );

      results.stockResults.forEach((stock, index) => {
        const y = 87 + index * 8;
        const color = CHART_COLORS[index % CHART_COLORS.length];

        const red = parseInt(color.slice(1, 3), 16);
        const green = parseInt(color.slice(3, 5), 16);
        const blue = parseInt(color.slice(5, 7), 16);

        doc.setFillColor(red, green, blue);
        doc.circle(67, y - 1, 1.8, 'F');

        doc.setTextColor(49, 68, 58);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.text(stock.ticker, 73, y);

        doc.setFont('helvetica', 'normal');
        doc.text(formatCompactINR(stock.allocationINR), 96, y);
      });

      const comparisonX = 145;

      doc.setTextColor(24, 58, 50);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('INVESTMENT STRATEGY COMPARISON', comparisonX, 77);

      doc.setFillColor(244, 241, 232);
      doc.roundedRect(comparisonX, 82, 65, 39, 2, 2, 'F');
      doc.roundedRect(comparisonX + 70, 82, 65, 39, 2, 2, 'F');

      doc.setTextColor(49, 92, 76);
      doc.setFontSize(8);
      doc.text('FRACTIONAL SHARES', comparisonX + 4, 89);
      doc.text('WHOLE SHARES', comparisonX + 74, 89);

      doc.setTextColor(24, 58, 50);
      doc.setFontSize(11);
      doc.text(
        formatCompactINR(results.fractionalInvestedINR),
        comparisonX + 4,
        99
      );
      doc.text(
        formatCompactINR(results.wholeInvestedINR),
        comparisonX + 74,
        99
      );

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(113, 130, 118);

      doc.text('Remaining cash: INR 0', comparisonX + 4, 110);
      doc.text(
        `Remaining cash: ${formatCompactINR(results.remainingCashINR)}`,
        comparisonX + 74,
        110
      );

      doc.addPage();
      addWatermark();

      doc.setTextColor(24, 58, 50);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text('STOCK-WISE BREAKDOWN', margin, 18);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(113, 130, 118);
      doc.text(
        'Complete allocation and share quantities for your selected companies.',
        margin,
        25
      );

      const tableRows = results.stockResults.map((stock) => [
        stock.ticker,
        stock.name,
        formatUSD(stock.priceUSD),
        formatCompactINR(stock.priceINR),
        formatCompactINR(stock.allocationINR),
        formatQuantity(stock.fractionalQuantity),
        formatCompactINR(stock.fractionalInvestmentINR),
        String(stock.wholeQuantity),
        formatCompactINR(stock.wholeInvestmentINR),
        formatCompactINR(stock.leftoverINR),
      ]);

      tableRows.push([
        'TOTAL',
        '',
        '',
        '',
        formatCompactINR(results.budgetINR),
        '—',
        formatCompactINR(results.fractionalInvestedINR),
        String(results.totalWholeShares),
        formatCompactINR(results.wholeInvestedINR),
        formatCompactINR(results.remainingCashINR),
      ]);

      autoTable(doc, {
        startY: 32,

        margin: {
          left: margin,
          right: margin,
          top: 32,
          bottom: 20,
        },

        head: [[
          'Ticker',
          'Company',
          'Price (USD)',
          'Price (INR)',
          'Allocation (INR)',
          'Fractional shares',
          'Fractional investment',
          'Whole shares',
          'Whole investment',
          'Remaining cash',
        ]],

        body: tableRows,

        theme: 'grid',
        tableWidth: 'auto',

        styles: {
          font: 'helvetica',
          fontSize: 7,
          cellPadding: 2,
          textColor: [49, 68, 58],
          lineColor: [220, 225, 217],
          lineWidth: 0.15,
          overflow: 'linebreak',
          valign: 'middle',
          halign: 'right',
          minCellHeight: 9,
        },

        headStyles: {
          fillColor: [24, 58, 50],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 6.5,
          halign: 'center',
          valign: 'middle',
          overflow: 'linebreak',
          minCellHeight: 12,
        },

        alternateRowStyles: {
          fillColor: [248, 248, 244],
        },

        columnStyles: {
          0: {
            cellWidth: 14,
            halign: 'left',
            fontStyle: 'bold',
          },
          1: {
            cellWidth: 37,
            halign: 'left',
          },
          2: {
            cellWidth: 20,
            halign: 'right',
          },
          3: {
            cellWidth: 27,
            halign: 'right',
          },
          4: {
            cellWidth: 28,
            halign: 'right',
          },
          5: {
            cellWidth: 25,
            halign: 'right',
          },
          6: {
            cellWidth: 35,
            halign: 'right',
          },
          7: {
            cellWidth: 18,
            halign: 'right',
          },
          8: {
            cellWidth: 35,
            halign: 'right',
          },
          9: {
            cellWidth: 30,
            halign: 'right',
          },
        },

        didParseCell: (data) => {
          if (
            data.section === 'body' &&
            data.row.index === tableRows.length - 1
          ) {
            data.cell.styles.fillColor = [232, 237, 228];
            data.cell.styles.fontStyle = 'bold';
          }
        },

        willDrawPage: () => {
          addWatermark();
        },

        rowPageBreak: 'avoid',
      });

      let finalY = doc.lastAutoTable.finalY + 12;

      const notes = [
        'The portfolio uses equal-weight allocation: total budget divided by the number of selected stocks.',
        'Fractional quantities use the full allocation. Whole-share quantities are rounded down to complete shares.',
        `Exchange rate used: 1 USD = INR ${(exchangeRate || 0).toFixed(2)}.`,
        'Stock prices and exchange rates can change. This report is for educational purposes and is not an investment recommendation.',
      ];

      const noteWidth = pageWidth - margin * 2 - 4;
      const noteLineHeight = 4;

      const preparedNotes = notes.map((note) =>
        doc.splitTextToSize(note, noteWidth)
      );

      const requiredNotesHeight =
        8 +
        preparedNotes.reduce(
          (total, lines) => total + lines.length * noteLineHeight + 2,
          0
        );

      if (finalY + requiredNotesHeight > pageHeight - 18) {
        doc.addPage();
        addWatermark();
        finalY = 20;
      }

      doc.setTextColor(24, 58, 50);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text('CALCULATION NOTES', margin, finalY);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(90, 105, 95);
      doc.setFontSize(7.5);

      let noteY = finalY + 7;

      preparedNotes.forEach((lines) => {
        doc.text(`• ${lines[0]}`, margin, noteY);

        if (lines.length > 1) {
          doc.text(
            lines.slice(1),
            margin + 3,
            noteY + noteLineHeight
          );
        }

        noteY += lines.length * noteLineHeight + 2;
      });

      const pageCount = doc.internal.getNumberOfPages();

      for (let page = 1; page <= pageCount; page++) {
        doc.setPage(page);

        doc.setDrawColor(220, 225, 217);
        doc.line(
          margin,
          pageHeight - 12,
          pageWidth - margin,
          pageHeight - 12
        );

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(113, 130, 118);

        doc.text(
          'evergreen. | Equal Weights Portfolio',
          margin,
          pageHeight - 7
        );

        doc.text(
          `Page ${page} of ${pageCount}`,
          pageWidth - margin,
          pageHeight - 7,
          { align: 'right' }
        );
      }

      const filenameDate = new Date().toISOString().slice(0, 10);

      doc.save(`equal-weights-portfolio-${filenameDate}.pdf`);

    } catch (err) {
      console.error('PDF export error:', err);

      showError(
        'Unable to generate the PDF report. Please try again.'
      );
    }
  };


  // --------------------------------------------------
  // CALCULATE PORTFOLIO
  // --------------------------------------------------

  const calculatePortfolio = async () => {
    if (!Number.isFinite(numericBudget) || numericBudget <= 0) {
      showError('Please enter a valid budget greater than zero.');
      return;
    }

    if (selectedStocks.length === 0) {
      showError('Please select at least one stock.');
      return;
    }

    if (calculating || refreshingMarketData) return;

    try {
      setCalculating(true);
      setResults(null);

      const data = await fetchAPI(
        `${API_URL}/api/calculate`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            budget: numericBudget,
            tickers: selectedStocks,
          }),
        }
      );

      const updatedResults = formatPortfolioResults(data);

      setExchangeRate(updatedResults.exchangeRate);
      setLatestExchangeRate(updatedResults.exchangeRate);
      setRateStatus('current');
      setLastRateCheck(new Date());
      setResults(updatedResults);

    } catch (err) {
      showError(
        err.message ||
        'Something went wrong while calculating your portfolio.'
      );
    } finally {
      setCalculating(false);
    }
  };


  // ==================================================
  // USER INTERFACE
  // ==================================================

  return (
    <section className="portfolio-builder" id="portfolio-builder">

      {/* ERROR TOAST NOTIFICATION */}

      {toast.message && (
        <div
          className={`portfolio-toast ${
            toast.visible ? 'is-visible' : 'is-leaving'
          }`}
          role="alert"
          aria-live="assertive"
        >
          <div className="portfolio-toast-icon">
            <AlertCircle size={20} />
          </div>

          <div className="portfolio-toast-content">
            <strong>Something needs attention</strong>
            <span>{toast.message}</span>
          </div>

          <button
            type="button"
            className="portfolio-toast-close"
            onClick={dismissToast}
            aria-label="Dismiss notification"
          >
            <X size={17} />
          </button>

          <div className="portfolio-toast-progress" />
        </div>
      )}


      <div className="builder-header">
        <span className="section-eyebrow">
          BUILD YOUR PORTFOLIO
        </span>

        <h2>
          Your money.
          <br />
          <span>Allocated with purpose.</span>
        </h2>

        <p>
          Enter your investment budget, choose your stocks,
          and see how equal-weight allocation works.
        </p>
      </div>


      {loadingStocks ? (
        <div className="portfolio-loading">
          <LoaderCircle size={24} className="loading-spinner" />
          <p>Fetching live stock data...</p>
        </div>
      ) : availableStocks.length === 0 ? (
        <div className="portfolio-error" role="alert">
          <AlertCircle size={18} />
          <span>
            Stock data could not be loaded. Check that the backend is
            running, then refresh the page.
          </span>
        </div>
      ) : (
        <>
          <div className="builder-grid">
            <div className="builder-panel budget-panel">
              <div className="panel-heading">
                <div className="panel-icon">
                  <Wallet size={20} />
                </div>

                <div>
                  <h3>Investment budget</h3>
                  <p>How much do you want to invest?</p>
                </div>
              </div>

              <label htmlFor="portfolio-budget">
                Total budget (INR)
              </label>

              <div className="budget-input-wrapper">
                <span>₹</span>

                <input
                  id="portfolio-budget"
                  type="number"
                  min="1"
                  step="1000"
                  value={budget}
                  onChange={(event) => {
                    setBudget(event.target.value);
                    setResults(null);
                  }}
                  placeholder="Enter your budget"
                />
              </div>

              <div className="budget-presets">
                {BUDGET_PRESETS.map((preset) => (
                  <button
                    type="button"
                    key={preset}
                    className={
                      Number(budget) === preset
                        ? 'preset-button active'
                        : 'preset-button'
                    }
                    onClick={() => {
                      setBudget(String(preset));
                      setResults(null);
                    }}
                  >
                    ₹{preset.toLocaleString('en-IN')}
                  </button>
                ))}
              </div>

              <div className="budget-info">
                <span>Exchange rate used</span>

                <div className="exchange-rate-controls">
                  <strong>
                    {exchangeRate
                      ? `1 USD = ₹${exchangeRate.toFixed(2)}`
                      : 'Loading...'}
                  </strong>

                  <button
                    type="button"
                    className={`exchange-rate-update ${
                      rateStatus === 'available'
                        ? 'rate-update-available'
                        : rateStatus === 'current'
                          ? 'rate-up-to-date'
                          : ''
                    }`}
                    onClick={updateMarketData}
                    disabled={
                      refreshingMarketData ||
                      calculating ||
                      loadingStocks
                    }
                    title="Check and update the published exchange rate"
                    style={{
                      backgroundColor:
                        rateStatus === 'available'
                          ? '#B42318'
                          : rateStatus === 'current'
                            ? '#26734D'
                            : undefined,
                      borderColor:
                        rateStatus === 'available'
                          ? '#B42318'
                          : rateStatus === 'current'
                            ? '#26734D'
                            : undefined,
                      color:
                        rateStatus === 'available' || rateStatus === 'current'
                          ? '#FFFFFF'
                          : undefined,
                    }}
                  >
                    <RefreshCw
                      size={14}
                      className={
                        refreshingMarketData
                          ? 'loading-spinner'
                          : ''
                      }
                    />

                    {refreshingMarketData
                      ? 'Updating...'
                      : rateStatus === 'available'
                        ? 'Update available'
                        : rateStatus === 'current'
                          ? 'Up to date'
                          : 'Check rate'}
                  </button>
                </div>

                <small className="exchange-rate-status" aria-live="polite">
                  {rateStatus === 'available' && latestExchangeRate
                    ? `New rate detected: ₹${latestExchangeRate.toFixed(2)}. `
                    : rateStatus === 'error'
                      ? 'Unable to check for a newer rate. '
                      : rateStatus === 'current'
                        ? 'No newer rate found. '
                        : 'Checking exchange rate. '}
                  {lastRateCheck
                    ? `Last checked: ${lastRateCheck.toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}`
                    : ''}
                  {' '}Automatic check every 5 minutes.
                </small>
              </div>

              <div className="budget-info">
                <span>Budget in USD</span>

                <strong>
                  {numericBudget > 0 &&
                  Number.isFinite(numericBudget) &&
                  exchangeRate
                    ? formatUSD(numericBudget / exchangeRate)
                    : '$0.00'}
                </strong>
              </div>
            </div>


            {/* STOCK SELECTION */}

            <div className="builder-panel stock-panel">
              <div className="panel-heading">
                <div className="panel-icon">
                  <TrendingUp size={20} />
                </div>

                <div>
                  <h3>Select your stocks</h3>
                  <p>Choose the companies in your portfolio.</p>
                </div>
              </div>

              <div className="stock-selection-list">
                {availableStocks.map((stock) => {
                  const isSelected = selectedStocks.includes(
                    stock.ticker
                  );

                  return (
                    <button
                      type="button"
                      key={stock.ticker}
                      className={
                        isSelected
                          ? 'stock-option selected'
                          : 'stock-option'
                      }
                      onClick={() => toggleStock(stock.ticker)}
                    >
                      <div className="stock-option-info">
                        <span className="stock-ticker">
                          {stock.ticker}
                        </span>

                        <span className="stock-name">
                          {stock.name}
                        </span>
                      </div>

                      <div className="stock-option-right">
                        <span className="stock-price">
                          {formatUSD(stock.price)}
                        </span>

                        <span className="stock-toggle">
                          {isSelected ? (
                            <Minus size={15} />
                          ) : (
                            <Plus size={15} />
                          )}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="selected-stock-count">
                <span>
                  {selectedStocks.length} of{' '}
                  {availableStocks.length} stocks selected
                </span>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedStocks(
                      availableStocks.map((stock) => stock.ticker)
                    );
                    setResults(null);
                  }}
                >
                  Select all
                </button>
              </div>
            </div>
          </div>


          {/* ALLOCATION PREVIEW */}

          <div className="allocation-preview">
            <div className="allocation-preview-heading">
              <div className="panel-icon">
                <PieChart size={20} />
              </div>

              <div>
                <h3>Allocation preview</h3>
                <p>
                  Your budget is divided equally among selected stocks.
                </p>
              </div>
            </div>

            <div className="allocation-preview-content">
              <div>
                <span>Total budget</span>
                <strong>
                  {numericBudget > 0 &&
                  Number.isFinite(numericBudget)
                    ? formatINR(numericBudget)
                    : '₹0.00'}
                </strong>
              </div>

              <ArrowRight
                size={20}
                className="allocation-arrow"
              />

              <div>
                <span>Selected stocks</span>
                <strong>{selectedStocks.length}</strong>
              </div>

              <ArrowRight
                size={20}
                className="allocation-arrow"
              />

              <div>
                <span>Allocation per stock</span>
                <strong>{formatINR(allocation)}</strong>
              </div>
            </div>
          </div>


          {/* ACTION BUTTONS */}

          <div className="builder-actions">
            <button
              type="button"
              className="calculate-button"
              onClick={calculatePortfolio}
              disabled={
                calculating ||
                refreshingMarketData ||
                selectedStocks.length === 0
              }
            >
              {calculating ? (
                <>
                  <LoaderCircle
                    size={18}
                    className="loading-spinner"
                  />
                  Calculating...
                </>
              ) : (
                <>
                  <Calculator size={18} />
                  Calculate portfolio
                  <ArrowRight size={17} />
                </>
              )}
            </button>

            <button
              type="button"
              className="reset-button"
              onClick={resetPortfolio}
              disabled={calculating || refreshingMarketData}
            >
              <RefreshCw size={16} />
              Reset
            </button>
          </div>
        </>
      )}


      {/* RESULTS */}

      {results && (
        <div className="portfolio-results">
          <div className="results-heading">
            <span className="section-eyebrow">
              YOUR PORTFOLIO RESULTS
            </span>

            <h2>Allocation breakdown.</h2>

            <p>
              Here is how your investment is distributed across
              your selected stocks.
            </p>
          </div>


          {/* SUMMARY CARDS */}

          <div className="results-summary-grid">
            <div className="result-summary-card">
              <span>Total budget</span>
              <strong>{formatINR(results.budgetINR)}</strong>
              <small>{formatUSD(results.budgetUSD)}</small>
            </div>

            <div className="result-summary-card">
              <span>Equal allocation per stock</span>
              <strong>{formatINR(results.allocationINR)}</strong>
              <small>{formatUSD(results.allocationUSD)}</small>
            </div>

            <div className="result-summary-card">
              <span>Fractional investment</span>
              <strong>
                {formatINR(results.fractionalInvestedINR)}
              </strong>
              <small>
                {formatUSD(results.fractionalInvestedUSD)}
              </small>
            </div>

            <div className="result-summary-card">
              <span>Whole-share investment</span>
              <strong>
                {formatINR(results.wholeInvestedINR)}
              </strong>
              <small>
                {formatUSD(results.wholeInvestedUSD)}
              </small>
            </div>
          </div>


          {/* ALLOCATION CHART */}

          <AllocationChart
            stocks={results.stockResults}
            allocationPerStock={results.allocationINR}
            totalBudget={results.budgetINR}
          />


          {/* STRATEGY COMPARISON */}

          <div className="comparison-section">
            <div className="results-subheading">
              <span className="section-eyebrow">
                INVESTMENT STRATEGIES
              </span>

              <h3>Fractional vs. whole shares</h3>

              <p>
                Compare investing in partial shares with purchasing
                only complete shares.
              </p>
            </div>

            <div className="comparison-grid">
              <div className="comparison-card">
                <div className="comparison-card-heading">
                  <span>Fractional shares</span>
                  <span className="comparison-tag">
                    Fully allocated
                  </span>
                </div>

                <strong>
                  {formatINR(results.fractionalInvestedINR)}
                </strong>

                <div className="comparison-detail">
                  <span>Amount invested</span>
                  <strong>
                    {formatUSD(results.fractionalInvestedUSD)}
                  </strong>
                </div>

                <div className="comparison-detail">
                  <span>Remaining cash</span>
                  <strong>{formatINR(0)}</strong>
                </div>

                <p>
                  Fractional shares allow the full allocation to be
                  invested, including partial shares.
                </p>
              </div>

              <div className="comparison-card">
                <div className="comparison-card-heading">
                  <span>Whole shares</span>
                  <span className="comparison-tag">
                    Complete shares only
                  </span>
                </div>

                <strong>
                  {formatINR(results.wholeInvestedINR)}
                </strong>

                <div className="comparison-detail">
                  <span>Amount invested</span>
                  <strong>
                    {formatUSD(results.wholeInvestedUSD)}
                  </strong>
                </div>

                <div className="comparison-detail">
                  <span>Remaining cash</span>
                  <strong>
                    {formatINR(results.remainingCashINR)}
                  </strong>
                </div>

                <p>
                  Whole-share investing purchases complete shares
                  and keeps unused money as cash.
                </p>
              </div>
            </div>
          </div>


          {/* DETAILED STOCK TABLE */}

          <div className="results-table-section">
            <div className="results-subheading">
              <span className="section-eyebrow">
                STOCK-WISE BREAKDOWN
              </span>

              <h3>Portfolio details</h3>

              <p>
                Review the allocation and share quantities for
                each selected company.
              </p>
            </div>

            <div className="portfolio-export-actions">
              <button
                type="button"
                className="reset-button"
                onClick={exportPortfolioCSV}
              >
                <Download size={16} />
                Export portfolio CSV
              </button>

              <button
                type="button"
                className="calculate-button"
                onClick={exportPortfolioPDF}
              >
                <FileText size={16} />
                Download PDF report
              </button>
            </div>

            <div className="results-table-wrapper">
              <table className="results-table">
                <thead>
                  <tr>
                    <th>Stock</th>
                    <th>Price (USD)</th>
                    <th>Allocation (INR)</th>
                    <th>Fractional shares</th>
                    <th>Whole shares</th>
                    <th>Whole investment (INR)</th>
                    <th>Remaining cash (INR)</th>
                  </tr>
                </thead>

                <tbody>
                  {results.stockResults.map((stock) => (
                    <tr key={stock.ticker}>
                      <td>
                        <strong>{stock.ticker}</strong>
                        <small>{stock.name}</small>
                      </td>

                      <td>{formatUSD(stock.priceUSD)}</td>

                      <td>{formatINR(stock.allocationINR)}</td>

                      <td>
                        {formatQuantity(stock.fractionalQuantity)}
                      </td>

                      <td>{stock.wholeQuantity}</td>

                      <td>
                        {formatINR(stock.wholeInvestmentINR)}
                      </td>

                      <td>{formatINR(stock.leftoverINR)}</td>
                    </tr>
                  ))}
                </tbody>

                <tfoot>
                  <tr>
                    <td>Total</td>
                    <td>—</td>
                    <td>{formatINR(results.budgetINR)}</td>
                    <td>—</td>
                    <td>{results.totalWholeShares}</td>
                    <td>{formatINR(results.wholeInvestedINR)}</td>
                    <td>{formatINR(results.remainingCashINR)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>


          {/* CALCULATION NOTES */}

          <div className="calculation-note">
            <div className="calculation-note-icon">
              <Calculator size={19} />
            </div>

            <div>
              <strong>Calculation notes</strong>

              <p>
                The portfolio uses an equal-weight allocation:
                total budget divided by the number of selected stocks.
                Fractional quantities are calculated using the full
                allocation. Whole-share quantities are rounded down
                to the nearest complete share.
              </p>

              <p>
                Stock prices and the USD/INR exchange rate are retrieved
                from Yahoo Finance through the backend. Market prices
                and exchange rates can change. This is an educational
                tool, not an investment recommendation.
              </p>

              <p>
                Exchange rate used: 1 USD = ₹
                {exchangeRate?.toFixed(2)}.
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default PortfolioBuilder;
