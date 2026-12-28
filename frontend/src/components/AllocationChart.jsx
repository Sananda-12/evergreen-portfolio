
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Sector,
} from 'recharts';

import './AllocationChart.css';

const CHART_COLORS = [
  '#183A32',
  '#315C4C',
  '#82956B',
  '#A3B18A',
  '#C9D5B5',
];

const formatINR = (value) =>
  `₹${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatUSD = (value) =>
  `$${Number(value || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatQuantity = (value) =>
  Number(value || 0).toLocaleString('en-US', {
    maximumFractionDigits: 4,
  });

function AllocationChart({ stocks, allocationPerStock }) {
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [hoveredIndex, setHoveredIndex] = useState(null);

  const selectedStock =
    selectedIndex !== null ? stocks[selectedIndex] : null;

  const hoveredStock =
    hoveredIndex !== null ? stocks[hoveredIndex] : null;

  const chartData = stocks.map((stock) => ({
    name: stock.ticker,
    value: allocationPerStock,
  }));

  const handleStockClick = (index) => {
    setSelectedIndex((current) =>
      current === index ? null : index
    );
  };

  const renderActiveShape = (props) => (
    <Sector
      {...props}
      outerRadius={props.outerRadius + 7}
      cornerRadius={5}
    />
  );

  return (
    <div className="allocation-chart-card">
      <div className="allocation-chart-heading">
        <div>
          <span className="section-eyebrow">
            PORTFOLIO DISTRIBUTION
          </span>

          <h3>Equal allocation.</h3>

          <p>
            {selectedStock
              ? `Viewing ${selectedStock.ticker} portfolio details.`
              : 'Hover over a segment to identify a company. Click to explore its details.'}
          </p>
        </div>

        <AnimatePresence>
          {selectedStock && (
            <motion.button
              type="button"
              className="chart-close-button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedIndex(null)}
            >
              Close details ×
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      <motion.div
        layout
        className={`allocation-interactive-layout ${
          selectedStock ? 'stock-is-selected' : ''
        }`}
        transition={{
          layout: {
            duration: 0.65,
            ease: [0.22, 1, 0.36, 1],
          },
        }}
      >
        <motion.div layout className="allocation-chart-column">
          <motion.div layout className="allocation-chart">
            <div
              className="allocation-chart-rotation"
              onMouseLeave={() => setHoveredIndex(null)}
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius="48%"
                    outerRadius="68%"
                    paddingAngle={3}
                    stroke="none"
                    activeIndex={selectedIndex ?? undefined}
                    activeShape={renderActiveShape}
                    onMouseLeave={() => setHoveredIndex(null)}
                    onClick={(_, index) =>
                      handleStockClick(index)
                    }
                    animationBegin={0}
                    animationDuration={700}
                    animationEasing="ease-out"
                  >
                    {chartData.map((entry, index) => (
                      <Cell
                        key={entry.name}
                        fill={
                          CHART_COLORS[
                            index % CHART_COLORS.length
                          ]
                        }
                        cursor="pointer"
                        onMouseEnter={() =>
                          setHoveredIndex(index)
                        }
                      />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>

            <AnimatePresence mode="wait">
              {hoveredStock && (
                <motion.div
                  key={hoveredStock.ticker}
                  className="allocation-hover-label"
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.85 }}
                  transition={{ duration: 0.2 }}
                >
                  <span>{hoveredStock.ticker}</span>
                  <strong>{hoveredStock.name}</strong>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          <motion.div layout className="chart-allocation-summary">
            {stocks.map((stock, index) => (
              <button
                type="button"
                key={stock.ticker}
                className={`chart-stock-row ${
                  selectedIndex === index ? 'active' : ''
                }`}
                onClick={() => handleStockClick(index)}
              >
                <span
                  className="chart-stock-dot"
                  style={{
                    backgroundColor:
                      CHART_COLORS[index % CHART_COLORS.length],
                  }}
                />

                <span className="chart-stock-ticker">
                  {stock.ticker}
                </span>

                <strong>
                  {formatINR(allocationPerStock)}
                </strong>
              </button>
            ))}
          </motion.div>
        </motion.div>

        <AnimatePresence mode="wait">
          {selectedStock && (
            <motion.div
              key={selectedStock.ticker}
              className="stock-details-column"
              initial={{ opacity: 0, x: 70 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 70 }}
              transition={{
                duration: 0.45,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              <div className="stock-details-content">
                <span className="section-eyebrow">
                  INDIVIDUAL STOCK
                </span>

                <div className="stock-details-title">
                  <div>
                    <h4>{selectedStock.ticker}</h4>
                    <p>{selectedStock.name}</p>
                  </div>

                  <span
                    className="stock-company-dot"
                    style={{
                      backgroundColor:
                        CHART_COLORS[
                          selectedIndex % CHART_COLORS.length
                        ],
                    }}
                  />
                </div>

                <div className="stock-allocation-highlight">
                  <span>Allocated amount</span>

                  <strong>
                    {formatINR(selectedStock.allocationINR)}
                  </strong>

                  <small>
                    {selectedStock.allocationINR > 0
                      ? `${(
                          (selectedStock.allocationINR /
                            (stocks.length * allocationPerStock)) *
                          100
                        ).toFixed(2)}% of total budget`
                      : '0% of total budget'}
                  </small>
                </div>

                <div className="stock-detail-group">
                  <span className="stock-detail-group-title">
                    INVESTMENT BREAKDOWN
                  </span>

                  <div className="stock-detail-row">
                    <span>Stock price</span>
                    <strong>
                      {formatUSD(selectedStock.priceUSD)}
                    </strong>
                  </div>

                  <div className="stock-detail-row">
                    <span>Fractional investment</span>
                    <strong>
                      {formatINR(
                        selectedStock.fractionalInvestmentINR
                      )}
                    </strong>
                  </div>

                  <div className="stock-detail-row">
                    <span>Whole-share investment</span>
                    <strong>
                      {formatINR(selectedStock.wholeInvestmentINR)}
                    </strong>
                  </div>
                </div>

                <div className="stock-detail-group">
                  <span className="stock-detail-group-title">
                    SHARE QUANTITIES
                  </span>

                  <div className="stock-detail-row">
                    <span>Fractional shares</span>
                    <strong>
                      {formatQuantity(
                        selectedStock.fractionalQuantity
                      )}
                    </strong>
                  </div>

                  <div className="stock-detail-row">
                    <span>Whole shares</span>
                    <strong>{selectedStock.wholeQuantity}</strong>
                  </div>
                </div>

                <div className="stock-remaining-card">
                  <span>Remaining cash</span>

                  <strong>
                    {formatINR(selectedStock.leftoverINR)}
                  </strong>

                  <small>
                    Unused amount under the whole-share strategy.
                  </small>
                </div>

                <p className="stock-details-note">
                  These figures use stock prices and the USD/INR
                  exchange rate retrieved through the backend.
                  Market prices and exchange rates can change.
                  This is an educational tool, not an investment
                  recommendation.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

export default AllocationChart;
