function showMobileDebugError(message) {
    if (!document.body) return;
    let box = document.getElementById('mobileDebugErrorBox');
    if (!box) {
        box = document.createElement('div');
        box.id = 'mobileDebugErrorBox';
        box.style.cssText = 'position:fixed;bottom:10px;left:10px;right:10px;z-index:9999;background:#450a0a;color:#fecaca;border:1px solid #f87171;padding:10px 12px;border-radius:12px;font-size:12px;box-shadow:0 10px 25px rgba(0,0,0,0.6);';
        document.body.appendChild(box);
    }
    box.textContent = message;
}

window.addEventListener('error', (event) => {
    showMobileDebugError(`Error: ${event.message} (línea ${event.lineno})`);
});

window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason && event.reason.message ? event.reason.message : String(event.reason || 'Error de promesa');
    console.warn('Aviso de red/promesa:', reason);
});

const STORAGE_KEY = 'finanzas_ahorro_pwa_native_v17';
const QUOTE_BAG_KEY = 'finanzas_quote_shuffle_bag_v150';
const SPY_REF_USD = 723.28;

const AMERICAS_COUNTRIES = [
    { code: 'US', country: 'Estados Unidos', currency: 'USD', rateFromUsd: 1.00 },
    { code: 'CA', country: 'Canadá', currency: 'CAD', rateFromUsd: 1.40 },
    { code: 'MX', country: 'México', currency: 'MXN', rateFromUsd: 20.20 },
    { code: 'GT', country: 'Guatemala', currency: 'GTQ', rateFromUsd: 7.75 },
    { code: 'SV', country: 'El Salvador', currency: 'USD', rateFromUsd: 1.00 },
    { code: 'HN', country: 'Honduras', currency: 'HNL', rateFromUsd: 25.10 },
    { code: 'NI', country: 'Nicaragua', currency: 'NIO', rateFromUsd: 36.80 },
    { code: 'CR', country: 'Costa Rica', currency: 'CRC', rateFromUsd: 512.00 },
    { code: 'PA', country: 'Panamá', currency: 'PAB', rateFromUsd: 1.00 },
    { code: 'CU', country: 'Cuba', currency: 'CUP', rateFromUsd: 24.00 },
    { code: 'DO', country: 'República Dominicana', currency: 'DOP', rateFromUsd: 60.50 },
    { code: 'HT', country: 'Haití', currency: 'HTG', rateFromUsd: 131.50 },
    { code: 'PR', country: 'Puerto Rico', currency: 'USD', rateFromUsd: 1.00 },
    { code: 'CO', country: 'Colombia', currency: 'COP', rateFromUsd: 4350.00 },
    { code: 'VE', country: 'Venezuela', currency: 'VES', rateFromUsd: 49.00 },
    { code: 'EC', country: 'Ecuador', currency: 'USD', rateFromUsd: 1.00 },
    { code: 'PE', country: 'Perú', currency: 'PEN', rateFromUsd: 3.74 },
    { code: 'BR', country: 'Brasil', currency: 'BRL', rateFromUsd: 5.95 },
    { code: 'BO', country: 'Bolivia', currency: 'BOB', rateFromUsd: 6.91 },
    { code: 'PY', country: 'Paraguay', currency: 'PYG', rateFromUsd: 7850.00 },
    { code: 'CL', country: 'Chile', currency: 'CLP', rateFromUsd: 975.00 },
    { code: 'AR', country: 'Argentina', currency: 'ARS', rateFromUsd: 1020.00 },
    { code: 'UY', country: 'Uruguay', currency: 'UYU', rateFromUsd: 43.20 }
];

const liveFxRatesFromUsd = {};
AMERICAS_COUNTRIES.forEach(c => {
    liveFxRatesFromUsd[c.currency] = c.rateFromUsd;
});

async function refreshLiveFxRates() {
    const data = await fetchJsonWithTimeout('https://open.er-api.com/v6/latest/USD', 4500);
    if (data && data.rates && typeof data.rates === 'object') {
        Object.entries(data.rates).forEach(([curr, rate]) => {
            if (Number(rate) > 0) {
                liveFxRatesFromUsd[curr.toUpperCase()] = Number(rate);
            }
        });
        AMERICAS_COUNTRIES.forEach(c => {
            if (liveFxRatesFromUsd[c.currency] > 0) {
                c.rateFromUsd = liveFxRatesFromUsd[c.currency];
            }
        });
        return true;
    }
    return false;
}

function getCurrencyCodeFor(countryCode, currencyMode) {
    if (currencyMode === 'local') {
        const cObj = AMERICAS_COUNTRIES.find(c => c.code === countryCode) || AMERICAS_COUNTRIES[0];
        return cObj.currency || 'USD';
    }
    return 'USD';
}

function getRateFromUsdForCurrency(currCode) {
    if (!currCode || currCode === 'USD') return 1;
    const cObj = AMERICAS_COUNTRIES.find(c => c.currency === currCode);
    return Number(liveFxRatesFromUsd[currCode]) || Number(cObj?.rateFromUsd) || 1;
}

function getActiveCurrencyCode() {
    return getCurrencyCodeFor(state.countryCode, state.currencyMode);
}

function getUsdToActiveCurrencyRate() {
    return getRateFromUsdForCurrency(getActiveCurrencyCode());
}

function convertStoredNativeAmountsBetweenCurrencies(oldCurrencyCode, newCurrencyCode) {
    if (!oldCurrencyCode || !newCurrencyCode || oldCurrencyCode === newCurrencyCode) return;
    const oldRate = getRateFromUsdForCurrency(oldCurrencyCode) || 1;
    const newRate = getRateFromUsdForCurrency(newCurrencyCode) || 1;
    const factor = newRate / oldRate;
    if (!(factor > 0) || Math.abs(factor - 1) < 1e-9) return;

    const scale = (n) => Number(((Number(n) || 0) * factor).toFixed(4));

    state.saldoAnterior = scale(state.saldoAnterior);
    state.salarioFijo = scale(state.salarioFijo);
    state.inversionesMes = scale(state.inversionesMes);

    if (Array.isArray(state.ingresosExtras)) {
        state.ingresosExtras = state.ingresosExtras.map(item => ({
            ...item,
            amount: scale(item.amount)
        }));
    }

    if (Array.isArray(state.gastos)) {
        state.gastos = state.gastos.map(g => ({
            ...g,
            amount: scale(g.amount)
        }));
    }

    if (Array.isArray(state.savingsAccounts)) {
        state.savingsAccounts = state.savingsAccounts.map(acc => ({
            ...acc,
            balancePrev: scale(acc.balancePrev)
        }));
    }

    if (Array.isArray(state.assets)) {
        state.assets = state.assets.map(a => ({
            ...a,
            avgCost: (Number(a.avgCost) || 0) * factor
        }));
    }

    if (Array.isArray(state.metas)) {
        state.metas = state.metas.map(g => ({
            ...g,
            target: scale(g.target)
        }));
    }
}

function formatMoney(nativeVal, decimals = 2) {
    const num = Number(nativeVal) || 0;
    const sign = num < 0 ? '-' : '';
    const abs = Math.abs(num);

    if (abs > 0 && abs < 0.01) {
        const prec = abs < 0.0001 ? 8 : 6;
        return `${sign}$${abs.toFixed(prec)}`;
    }

    if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2).replace(/\.?0+$/, '')}B`;
    if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2).replace(/\.?0+$/, '')}M`;
    if (abs >= 1e5) return `${sign}$${(abs / 1e3).toFixed(1).replace(/\.?0+$/, '')}K`;

    const formatted = new Intl.NumberFormat('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
    }).format(abs);
    return `${sign}$${formatted}`;
}

function formatUnits(val) {
    const num = Number(val) || 0;
    if (num === 0) return '0.00';
    if (Math.abs(num) < 1) return num.toFixed(6).replace(/\.?0+$/, '');
    return num.toFixed(4).replace(/\.?0+$/, '');
}

function escapeHTML(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

const TOP_CRYPTOS_CATALOG = [
    { sym: 'PEPE', id: 'pepe', name: 'Pepe (PEPE)', fallbackUsd: 0.0000185 },
    { sym: 'BTC', id: 'bitcoin', name: 'Bitcoin', fallbackUsd: 96500.00 },
    { sym: 'ETH', id: 'ethereum', name: 'Ethereum', fallbackUsd: 3650.00 },
    { sym: 'SOL', id: 'solana', name: 'Solana', fallbackUsd: 225.00 },
    { sym: 'XRP', id: 'ripple', name: 'XRP (Ripple)', fallbackUsd: 2.35 },
    { sym: 'BNB', id: 'binancecoin', name: 'BNB', fallbackUsd: 685.00 },
    { sym: 'DOGE', id: 'dogecoin', name: 'Dogecoin', fallbackUsd: 0.41 },
    { sym: 'ADA', id: 'cardano', name: 'Cardano', fallbackUsd: 1.08 },
    { sym: 'TRX', id: 'tron', name: 'TRON', fallbackUsd: 0.28 },
    { sym: 'AVAX', id: 'avalanche-2', name: 'Avalanche', fallbackUsd: 48.50 },
    { sym: 'SHIB', id: 'shiba-inu', name: 'Shiba Inu', fallbackUsd: 0.0000285 },
    { sym: 'TON', id: 'the-open-network', name: 'Toncoin', fallbackUsd: 6.45 },
    { sym: 'LINK', id: 'chainlink', name: 'Chainlink', fallbackUsd: 24.80 },
    { sym: 'DOT', id: 'polkadot', name: 'Polkadot', fallbackUsd: 9.40 },
    { sym: 'SUI', id: 'sui', name: 'Sui', fallbackUsd: 4.15 },
    { sym: 'XLM', id: 'stellar', name: 'Stellar', fallbackUsd: 0.47 },
    { sym: 'BCH', id: 'bitcoin-cash', name: 'Bitcoin Cash', fallbackUsd: 540.00 },
    { sym: 'LTC', id: 'litecoin', name: 'Litecoin', fallbackUsd: 122.00 },
    { sym: 'NEAR', id: 'near', name: 'NEAR Protocol', fallbackUsd: 7.20 },
    { sym: 'UNI', id: 'uniswap', name: 'Uniswap', fallbackUsd: 15.80 }
];

// ==========================================
// 1. CATÁLOGO LIMPIO DE ACTIVOS REALES (SIN INVENTADOS Y SIN DUPLICADOS)
// ==========================================
const REAL_CATALOG_ENTRIES = [
    // --- S&P 500 Y SECTORIALES REALES ---
    ['AAPL', 'Apple Inc.', 'sp500', 'acciones', 238.50],
    ['MSFT', 'Microsoft Corporation', 'sp500', 'acciones', 432.00],
    ['NVDA', 'NVIDIA Corporation', 'semiconductores', 'acciones', 139.50],
    ['GOOGL', 'Alphabet Inc. (Class A)', 'sp500', 'acciones', 176.40],
    ['GOOG', 'Alphabet Inc. (Class C)', 'sp500', 'acciones', 178.10],
    ['AMZN', 'Amazon.com, Inc.', 'sp500', 'acciones', 214.80],
    ['META', 'Meta Platforms, Inc.', 'sp500', 'acciones', 592.00],
    ['TSLA', 'Tesla, Inc.', 'sp500', 'acciones', 352.00],
    ['BRK.B', 'Berkshire Hathaway Inc. (Class B)', 'sp500', 'acciones', 468.50],
    ['AVGO', 'Broadcom Inc.', 'semiconductores', 'acciones', 178.40],
    ['JPM', 'JPMorgan Chase & Co.', 'sp500', 'acciones', 242.60],
    ['WMT', 'Walmart Inc.', 'sp500', 'acciones', 92.40],
    ['V', 'Visa Inc.', 'sp500', 'acciones', 314.80],
    ['MA', 'Mastercard Incorporated', 'sp500', 'acciones', 524.60],
    ['COST', 'Costco Wholesale Corporation', 'sp500', 'acciones', 942.00],
    ['HD', 'The Home Depot, Inc.', 'sp500', 'acciones', 418.50],
    ['PG', 'The Procter & Gamble Company', 'sp500', 'acciones', 168.40],
    ['KO', 'The Coca-Cola Company', 'sp500', 'acciones', 63.20],
    ['PEP', 'PepsiCo, Inc.', 'sp500', 'acciones', 158.70],
    ['MCD', "McDonald's Corporation", 'sp500', 'acciones', 294.20],
    ['DIS', 'The Walt Disney Company', 'sp500', 'acciones', 112.40],
    ['NFLX', 'Netflix, Inc.', 'sp500', 'acciones', 892.00],
    ['VZ', 'Verizon Communications Inc.', 'sp500', 'acciones', 42.80],
    ['T', 'AT&T Inc.', 'sp500', 'acciones', 22.80],
    ['TMUS', 'T-Mobile US, Inc.', 'sp500', 'acciones', 238.90],
    ['CVX', 'Chevron Corporation', 'sp500', 'acciones', 161.20],
    ['XOM', 'Exxon Mobil Corporation', 'sp500', 'acciones', 118.40],
    ['COP', 'ConocoPhillips', 'sp500', 'acciones', 108.60],
    ['EOG', 'EOG Resources, Inc.', 'sp500', 'acciones', 134.80],
    ['SLB', 'SLB', 'sp500', 'acciones', 43.20],
    ['O', 'Realty Income Corporation', 'sp500', 'acciones', 58.40],
    ['MMM', '3M Company', 'sp500', 'acciones', 134.20],
    ['AOS', 'A. O. Smith Corporation', 'sp500', 'acciones', 74.80],
    ['AES', 'The AES Corporation', 'sp500', 'acciones', 14.60],
    ['AFL', 'Aflac Incorporated', 'sp500', 'acciones', 108.40],
    ['APD', 'Air Products and Chemicals, Inc.', 'sp500', 'acciones', 318.50],
    ['ABNB', 'Airbnb, Inc.', 'sp500', 'acciones', 138.40],
    ['AKAM', 'Akamai Technologies, Inc.', 'sp500', 'acciones', 98.20],
    ['ARE', 'Alexandria Real Estate Equities, Inc.', 'sp500', 'acciones', 102.60],
    ['ALLE', 'Allegion plc', 'sp500', 'acciones', 136.40],
    ['LNT', 'Alliant Energy Corporation', 'sp500', 'acciones', 61.20],
    ['ALL', 'The Allstate Corporation', 'sp500', 'acciones', 196.80],
    ['MO', 'Altria Group, Inc.', 'sp500', 'acciones', 54.60],
    ['AEE', 'Ameren Corporation', 'sp500', 'acciones', 92.40],
    ['AEP', 'American Electric Power Company, Inc.', 'sp500', 'acciones', 98.60],
    ['AIG', 'American International Group, Inc.', 'sp500', 'acciones', 74.20],
    ['AMT', 'American Tower Corporation', 'sp500', 'acciones', 204.80],
    ['AWK', 'American Water Works Company, Inc.', 'sp500', 'acciones', 134.60],
    ['AMP', 'Ameriprise Financial, Inc.', 'sp500', 'acciones', 542.00],
    ['APH', 'Amphenol Corporation', 'sp500', 'acciones', 72.40],
    ['AON', 'Aon plc', 'sp500', 'acciones', 368.00],
    ['APA', 'APA Corporation', 'sp500', 'acciones', 23.40],
    ['APTV', 'Aptiv PLC', 'sp500', 'acciones', 58.90],
    ['ACGL', 'Arch Capital Group Ltd.', 'sp500', 'acciones', 98.40],
    ['ANET', 'Arista Networks, Inc.', 'ia', 'acciones', 112.60],
    ['PLTR', 'Palantir Technologies Inc.', 'ia', 'acciones', 66.40],
    ['SMCI', 'Super Micro Computer, Inc.', 'ia', 'acciones', 42.80],
    ['AJG', 'Arthur J. Gallagher & Co.', 'sp500', 'acciones', 298.00],
    ['AIZ', 'Assurant, Inc.', 'sp500', 'acciones', 212.40],
    ['ATO', 'Atmos Energy Corporation', 'sp500', 'acciones', 142.80],
    ['ADSK', 'Autodesk, Inc.', 'sp500', 'acciones', 298.40],
    ['AZO', 'AutoZone, Inc.', 'sp500', 'acciones', 3240.00],
    ['AVY', 'Avery Dennison Corporation', 'sp500', 'acciones', 198.60],
    ['AXON', 'Axon Enterprise, Inc.', 'sp500', 'acciones', 612.00],
    ['BKR', 'Baker Hughes Company', 'sp500', 'acciones', 41.20],
    ['BALL', 'Ball Corporation', 'sp500', 'acciones', 58.40],
    ['BLK', 'BlackRock, Inc.', 'sp500', 'acciones', 1024.00],
    ['BX', 'Blackstone Inc.', 'sp500', 'acciones', 178.40],
    ['BK', 'The Bank of New York Mellon Corporation', 'sp500', 'acciones', 79.20],
    ['BA', 'The Boeing Company', 'sp500', 'acciones', 154.20],
    ['BKNG', 'Booking Holdings Inc.', 'sp500', 5120.00],
    ['BXP', 'BXP, Inc.', 'sp500', 78.90],
    ['BR', 'Broadridge Financial Solutions, Inc.', 'sp500', 'acciones', 234.00],
    ['BRO', 'Brown & Brown, Inc.', 'sp500', 'acciones', 108.60],
    ['CPAY', 'Corpay, Inc.', 'sp500', 'acciones', 348.00],
    ['CHRW', 'C.H. Robinson Worldwide, Inc.', 'sp500', 'acciones', 106.40],
    ['CDNS', 'Cadence Design Systems, Inc.', 'sp500', 'acciones', 308.00],
    ['CZR', 'Caesars Entertainment, Inc.', 'sp500', 'acciones', 38.40],
    ['CPT', 'Camden Property Trust', 'sp500', 'acciones', 118.20],
    ['CPB', "The Campbell's Company", 'sp500', 'acciones', 44.80],
    ['COF', 'Capital One Financial Corporation', 'sp500', 'acciones', 178.90],
    ['KMX', 'CarMax, Inc.', 'sp500', 'acciones', 82.40],
    ['CCL', 'Carnival Corporation & plc', 'sp500', 'acciones', 25.80],
    ['CARR', 'Carrier Global Corporation', 'sp500', 'acciones', 72.40],
    ['CBRE', 'CBRE Group, Inc.', 'sp500', 'acciones', 136.80],
    ['CDW', 'CDW Corporation', 'sp500', 'acciones', 178.40],
    ['CNP', 'CenterPoint Energy, Inc.', 'sp500', 'acciones', 31.40],
    ['SCHW', 'The Charles Schwab Corporation', 'sp500', 'acciones', 78.40],
    ['CHTR', 'Charter Communications, Inc.', 'sp500', 'acciones', 384.00],
    ['CMG', 'Chipotle Mexican Grill, Inc.', 'sp500', 'acciones', 61.80],
    ['CB', 'Chubb Limited', 'sp500', 'acciones', 284.00],
    ['CHD', 'Church & Dwight Co., Inc.', 'sp500', 'acciones', 106.20],
    ['CINF', 'Cincinnati Financial Corporation', 'sp500', 'acciones', 148.60],
    ['CTAS', 'Cintas Corporation', 'sp500', 'acciones', 214.00],
    ['CFG', 'Citizens Financial Group, Inc.', 'sp500', 'acciones', 46.20],
    ['CLX', 'The Clorox Company', 'sp500', 'acciones', 164.80],
    ['CME', 'CME Group Inc.', 'sp500', 'acciones', 234.60],
    ['CMS', 'CMS Energy Corporation', 'sp500', 'acciones', 68.40],
    ['CTSH', 'Cognizant Technology Solutions Corporation', 'sp500', 'acciones', 78.90],
    ['CL', 'Colgate-Palmolive Company', 'sp500', 'acciones', 94.20],
    ['CMCSA', 'Comcast Corporation', 'sp500', 'acciones', 41.20],
    ['CAG', 'Conagra Brands, Inc.', 'sp500', 'acciones', 28.90],
    ['ED', 'Consolidated Edison, Inc.', 'sp500', 'acciones', 98.40],
    ['STZ', 'Constellation Brands, Inc.', 'sp500', 'acciones', 232.00],
    ['COO', 'The Cooper Companies, Inc.', 'sp500', 'acciones', 102.40],
    ['CPRT', 'Copart, Inc.', 'sp500', 'acciones', 58.60],
    ['GLW', 'Corning Incorporated', 'sp500', 'acciones', 48.20],
    ['CSGP', 'CoStar Group, Inc.', 'sp500', 'acciones', 78.40],
    ['CCI', 'Crown Castle Inc.', 'sp500', 'acciones', 96.80],
    ['CSX', 'CSX Corporation', 'sp500', 'acciones', 34.80],
    ['CMI', 'Cummins Inc.', 'sp500', 'acciones', 364.00],
    ['DRI', 'Darden Restaurants, Inc.', 'sp500', 'acciones', 172.40],
    ['DVA', 'DaVita Inc.', 'sp500', 'acciones', 162.80],
    ['DAY', 'Dayforce, Inc.', 'sp500', 'acciones', 74.20],
    ['DECK', 'Deckers Outdoor Corporation', 'sp500', 'acciones', 198.40],
    ['DAL', 'Delta Air Lines, Inc.', 'sp500', 'acciones', 64.20],
    ['DVN', 'Devon Energy Corporation', 'sp500', 'acciones', 38.90],
    ['FANG', 'Diamondback Energy, Inc.', 'sp500', 'acciones', 176.40],
    ['DLR', 'Digital Realty Trust, Inc.', 'sp500', 'acciones', 184.60],
    ['DG', 'Dollar General Corporation', 'sp500', 'acciones', 78.40],
    ['DLTR', 'Dollar Tree, Inc.', 'sp500', 'acciones', 72.80],
    ['D', 'Dominion Energy, Inc.', 'sp500', 'acciones', 56.40],
    ['DPZ', "Domino's Pizza, Inc.", 'sp500', 'acciones', 442.00],
    ['DOV', 'Dover Corporation', 'sp500', 'acciones', 198.20],
    ['DOW', 'Dow Inc.', 'sp500', 'acciones', 44.60],
    ['DHI', 'D.R. Horton, Inc.', 'sp500', 'acciones', 158.40],
    ['DD', 'DuPont de Nemours, Inc.', 'sp500', 'acciones', 82.60],
    ['EMN', 'Eastman Chemical Company', 'sp500', 'acciones', 98.40],
    ['EBAY', 'eBay Inc.', 'sp500', 'acciones', 64.80],
    ['ECL', 'Ecolab Inc.', 'sp500', 'acciones', 242.00],
    ['EIX', 'Edison International', 'sp500', 'acciones', 82.40],
    ['EA', 'Electronic Arts Inc.', 'sp500', 'acciones', 158.60],
    ['ENPH', 'Enphase Energy, Inc.', 'sp500', 'acciones', 72.40],
    ['ETR', 'Entergy Corporation', 'sp500', 'acciones', 78.90],
    ['EPAM', 'EPAM Systems, Inc.', 'sp500', 'acciones', 242.00],
    ['EQT', 'EQT Corporation', 'sp500', 'acciones', 44.20],
    ['EFX', 'Equifax Inc.', 'sp500', 'acciones', 258.00],
    ['EQIX', 'Equinix, Inc.', 'sp500', 'acciones', 942.00],
    ['EQR', 'Equity Residential', 'sp500', 'acciones', 74.60],
    ['ESS', 'Essex Property Trust, Inc.', 'sp500', 'acciones', 298.40],
    ['EL', 'The Estée Lauder Companies Inc.', 'sp500', 'acciones', 74.20],
    ['ETSY', 'Etsy, Inc.', 'sp500', 'acciones', 56.80],
    ['EG', 'Everest Group, Ltd.', 'sp500', 'acciones', 368.00],
    ['EVRG', 'Evergy, Inc.', 'sp500', 'acciones', 64.20],
    ['ES', 'Eversource Energy', 'sp500', 'acciones', 62.80],
    ['EXC', 'Exelon Corporation', 'sp500', 'acciones', 39.40],
    ['EXPE', 'Expedia Group, Inc.', 'sp500', 'acciones', 178.60],
    ['EXPD', 'Expeditors International of Washington, Inc.', 'sp500', 'acciones', 118.40],
    ['EXR', 'Extra Space Storage Inc.', 'sp500', 'acciones', 158.90],
    ['FFIV', 'F5, Inc.', 'sp500', 'acciones', 248.00],
    ['FDS', 'FactSet Research Systems Inc.', 'sp500', 'acciones', 478.00],
    ['FICO', 'Fair Isaac Corporation', 'sp500', 'acciones', 2180.00],
    ['FAST', 'Fastenal Company', 'sp500', 'acciones', 78.40],
    ['FRT', 'Federal Realty Investment Trust', 'sp500', 'acciones', 112.40],
    ['FDX', 'FedEx Corporation', 'sp500', 'acciones', 284.00],
    ['FIS', 'Fidelity National Information Services, Inc.', 'sp500', 'acciones', 84.60],
    ['FITB', 'Fifth Third Bancorp', 'sp500', 'acciones', 44.80],
    ['FSLR', 'First Solar, Inc.', 'sp500', 'acciones', 196.40],
    ['FE', 'FirstEnergy Corp.', 'sp500', 'acciones', 41.20],
    ['FI', 'Fiserv, Inc.', 'sp500', 'acciones', 212.00],
    ['F', 'Ford Motor Company', 'sp500', 'acciones', 10.60],
    ['FTNT', 'Fortinet, Inc.', 'sp500', 'acciones', 96.40],
    ['FTV', 'Fortive Corporation', 'sp500', 'acciones', 78.20],
    ['FOXA', 'Fox Corporation (Class A)', 'sp500', 'acciones', 46.80],
    ['FOX', 'Fox Corporation (Class B)', 'sp500', 'acciones', 43.20],
    ['BEN', 'Franklin Resources, Inc.', 'sp500', 'acciones', 21.80],
    ['GRMN', 'Garmin Ltd.', 'sp500', 'acciones', 208.40],
    ['IT', 'Gartner, Inc.', 'sp500', 'acciones', 518.00],
    ['GEN', 'Gen Digital Inc.', 'sp500', 'acciones', 29.80],
    ['GNRC', 'Generac Holdings Inc.', 'sp500', 'acciones', 168.40],
    ['GIS', 'General Mills, Inc.', 'sp500', 'acciones', 64.80],
    ['GM', 'General Motors Company', 'sp500', 'acciones', 54.20],
    ['GPC', 'Genuine Parts Company', 'sp500', 'acciones', 124.60],
    ['GPN', 'Global Payments Inc.', 'sp500', 'acciones', 112.80],
    ['GL', 'Globe Life Inc.', 'sp500', 'acciones', 112.40],
    ['GDDY', 'GoDaddy Inc.', 'sp500', 'acciones', 194.00],
    ['HAL', 'Halliburton Company', 'sp500', 'acciones', 29.80],
    ['HIG', 'The Hartford Financial Services Group, Inc.', 'sp500', 'acciones', 118.60],
    ['HAS', 'Hasbro, Inc.', 'sp500', 'acciones', 64.20],
    ['DOC', 'Healthpeak Properties, Inc.', 'sp500', 'acciones', 21.80],
    ['HSIC', 'Henry Schein, Inc.', 'sp500', 'acciones', 72.40],
    ['HSY', 'The Hershey Company', 'sp500', 'acciones', 176.80],
    ['HPE', 'Hewlett Packard Enterprise Company', 'sp500', 'acciones', 21.40],
    ['HLT', 'Hilton Worldwide Holdings Inc.', 'sp500', 'acciones', 248.00],
    ['HRL', 'Hormel Foods Corporation', 'sp500', 'acciones', 31.80],
    ['HST', 'Host Hotels & Resorts, Inc.', 'sp500', 'acciones', 18.40],
    ['HWM', 'Howmet Aerospace Inc.', 'sp500', 'acciones', 116.40],
    ['HPQ', 'HP Inc.', 'sp500', 'acciones', 36.80],
    ['HUBB', 'Hubbell Incorporated', 'sp500', 'acciones', 428.00],
    ['HUM', 'Humana Inc.', 'sp500', 'acciones', 268.00],
    ['HBAN', 'Huntington Bancshares Incorporated', 'sp500', 'acciones', 16.80],
    ['HII', 'Huntington Ingalls Industries, Inc.', 'sp500', 'acciones', 198.40],
    ['IEX', 'IDEX Corporation', 'sp500', 'acciones', 218.00],
    ['IR', 'Ingersoll Rand Inc.', 'sp500', 'acciones', 102.40],
    ['ICE', 'Intercontinental Exchange, Inc.', 'sp500', 'acciones', 158.40],
    ['IFF', 'International Flavors & Fragrances Inc.', 'sp500', 'acciones', 88.60],
    ['IP', 'International Paper Company', 'sp500', 'acciones', 54.20],
    ['IPG', 'The Interpublic Group of Companies, Inc.', 'sp500', 'acciones', 29.40],
    ['IVZ', 'Invesco Ltd.', 'sp500', 'acciones', 18.60],
    ['IRM', 'Iron Mountain Incorporated', 'sp500', 'acciones', 124.80],
    ['JBHT', 'J.B. Hunt Transport Services, Inc.', 'sp500', 'acciones', 184.20],
    ['JBL', 'Jabil Inc.', 'sp500', 'acciones', 136.40],
    ['JKHY', 'Jack Henry & Associates, Inc.', 'sp500', 'acciones', 182.00],
    ['J', 'Jacobs Solutions Inc.', 'sp500', 'acciones', 138.60],
    ['JCI', 'Johnson Controls International plc', 'sp500', 'acciones', 78.90],
    ['JNPR', 'Juniper Networks, Inc.', 'sp500', 'acciones', 39.80],
    ['K', 'Kellanova', 'sp500', 'acciones', 81.20],
    ['KVUE', 'Kenvue Inc.', 'sp500', 'acciones', 23.40],
    ['KDP', 'Keurig Dr Pepper Inc.', 'sp500', 'acciones', 32.60],
    ['KEY', 'KeyCorp', 'sp500', 'acciones', 18.40],
    ['KMB', 'Kimberly-Clark Corporation', 'sp500', 'acciones', 136.80],
    ['KIM', 'Kimco Realty Corporation', 'sp500', 'acciones', 24.60],
    ['KMI', 'Kinder Morgan, Inc.', 'sp500', 'acciones', 27.40],
    ['KKR', 'KKR & Co. Inc.', 'sp500', 'acciones', 148.60],
    ['KHC', 'The Kraft Heinz Company', 'sp500', 'acciones', 31.40],
    ['KR', 'The Kroger Co.', 'sp500', 'acciones', 61.20],
    ['LHX', 'L3Harris Technologies, Inc.', 'sp500', 'acciones', 248.00],
    ['LH', 'Labcorp Holdings Inc.', 'sp500', 'acciones', 236.40],
    ['LW', 'Lamb Weston Holdings, Inc.', 'sp500', 'acciones', 74.60],
    ['LVS', 'Las Vegas Sands Corp.', 'sp500', 'acciones', 52.40],
    ['LDOS', 'Leidos Holdings, Inc.', 'sp500', 'acciones', 168.40],
    ['LEN', 'Lennar Corporation', 'sp500', 'acciones', 168.90],
    ['LII', 'Lennox International Inc.', 'sp500', 'acciones', 624.00],
    ['LIN', 'Linde plc', 'sp500', 'acciones', 458.20],
    ['LYV', 'Live Nation Entertainment, Inc.', 'sp500', 'acciones', 132.40],
    ['LKQ', 'LKQ Corporation', 'sp500', 'acciones', 38.60],
    ['LMT', 'Lockheed Martin Corporation', 'sp500', 'acciones', 524.80],
    ['L', 'Loews Corporation', 'sp500', 'acciones', 84.20],
    ['LOW', "Lowe's Companies, Inc.", 'sp500', 'acciones', 268.40],
    ['LULU', 'Lululemon Athletica Inc.', 'sp500', 'acciones', 334.00],
    ['LYB', 'LyondellBasell Industries N.V.', 'sp500', 'acciones', 84.60],
    ['MTB', 'M&T Bank Corporation', 'sp500', 'acciones', 208.40],
    ['MPC', 'Marathon Petroleum Corporation', 'sp500', 'acciones', 158.90],
    ['MKTX', 'MarketAxess Holdings Inc.', 'sp500', 'acciones', 242.00],
    ['MAR', 'Marriott International, Inc.', 'sp500', 'acciones', 284.00],
    ['MMC', 'Marsh & McLennan Companies, Inc.', 'sp500', 'acciones', 224.60],
    ['MLM', 'Martin Marietta Materials, Inc.', 'sp500', 'acciones', 584.00],
    ['MAS', 'Masco Corporation', 'sp500', 'acciones', 78.90],
    ['MTCH', 'Match Group, Inc.', 'sp500', 'acciones', 34.20],
    ['MKC', 'McCormick & Company, Incorporated', 'sp500', 'acciones', 76.80],
    ['MET', 'MetLife, Inc.', 'sp500', 'acciones', 84.60],
    ['MGM', 'MGM Resorts International', 'sp500', 'acciones', 38.40],
    ['MAA', 'Mid-America Apartment Communities, Inc.', 'sp500', 'acciones', 158.40],
    ['MHK', 'Mohawk Industries, Inc.', 'sp500', 'acciones', 128.40],
    ['MOH', 'Molina Healthcare, Inc.', 'sp500', 'acciones', 308.00],
    ['TAP', 'Molson Coors Beverage Company', 'sp500', 'acciones', 58.90],
    ['MDLZ', 'Mondelez International, Inc.', 'sp500', 'acciones', 62.40],
    ['MNST', 'Monster Beverage Corporation', 'sp500', 'acciones', 54.80],
    ['MCO', "Moody's Corporation", 'sp500', 'acciones', 478.00],
    ['MS', 'Morgan Stanley', 'sp500', 'acciones', 128.90],
    ['MSI', 'Motorola Solutions, Inc.', 'sp500', 'acciones', 478.00],
    ['MSCI', 'MSCI Inc.', 'sp500', 'acciones', 608.00],
    ['NDAQ', 'Nasdaq, Inc.', 'sp500', 'acciones', 78.40],
    ['NTAP', 'NetApp, Inc.', 'sp500', 'acciones', 124.60],
    ['NWL', 'Newell Brands Inc.', 'sp500', 'acciones', 9.80],
    ['NWSA', 'News Corporation (Class A)', 'sp500', 'acciones', 29.40],
    ['NWS', 'News Corporation (Class B)', 'sp500', 'acciones', 31.20],
    ['NEE', 'NextEra Energy, Inc.', 'sp500', 'acciones', 76.40],
    ['NKE', 'NIKE, Inc.', 'sp500', 'acciones', 78.40],
    ['NI', 'NiSource Inc.', 'sp500', 'acciones', 36.80],
    ['NDSN', 'Nordson Corporation', 'sp500', 'acciones', 248.00],
    ['NSC', 'Norfolk Southern Corporation', 'sp500', 'acciones', 264.00],
    ['NTRS', 'Northern Trust Corporation', 'sp500', 'acciones', 102.40],
    ['NOC', 'Northrop Grumman Corporation', 'sp500', 'acciones', 492.40],
    ['NCLH', 'Norwegian Cruise Line Holdings Ltd.', 'sp500', 'acciones', 26.80],
    ['NRG', 'NRG Energy, Inc.', 'sp500', 'acciones', 96.40],
    ['NVR', 'NVR, Inc.', 'sp500', 'acciones', 8840.00],
    ['ORLY', "O'Reilly Automotive, Inc.", 'sp500', 'acciones', 1210.00],
    ['OXY', 'Occidental Petroleum Corporation', 'sp500', 'acciones', 51.80],
    ['ODFL', 'Old Dominion Freight Line, Inc.', 'sp500', 'acciones', 214.00],
    ['OMC', 'Omnicom Group Inc.', 'sp500', 'acciones', 98.40],
    ['OKE', 'ONEOK, Inc.', 'sp500', 'acciones', 98.40],
    ['OTIS', 'Otis Worldwide Corporation', 'sp500', 'acciones', 98.60],
    ['PCAR', 'PACCAR Inc', 'sp500', 'acciones', 112.40],
    ['PKG', 'Packaging Corporation of America', 'sp500', 'acciones', 234.00],
    ['PANW', 'Palo Alto Networks, Inc.', 'sp500', 'acciones', 184.60],
    ['PARA', 'Paramount Global', 'sp500', 'acciones', 11.40],
    ['PAYX', 'Paychex, Inc.', 'sp500', 'acciones', 142.60],
    ['PAYC', 'Paycom Software, Inc.', 'sp500', 'acciones', 218.00],
    ['PYPL', 'PayPal Holdings, Inc.', 'sp500', 'acciones', 88.40],
    ['PENN', 'PENN Entertainment, Inc.', 'sp500', 'acciones', 21.60],
    ['PNR', 'Pentair plc', 'sp500', 'acciones', 102.40],
    ['PCG', 'PG&E Corporation', 'sp500', 'acciones', 20.80],
    ['PM', 'Philip Morris International Inc.', 'sp500', 'acciones', 128.40],
    ['PSX', 'Phillips 66', 'sp500', 'acciones', 132.40],
    ['PNW', 'Pinnacle West Capital Corporation', 'sp500', 'acciones', 88.90],
    ['PNC', 'The PNC Financial Services Group, Inc.', 'sp500', 'acciones', 204.00],
    ['POOL', 'Pool Corporation', 'sp500', 'acciones', 364.00],
    ['PPG', 'PPG Industries, Inc.', 'sp500', 'acciones', 124.80],
    ['PPL', 'PPL Corporation', 'sp500', 'acciones', 32.80],
    ['PFG', 'Principal Financial Group, Inc.', 'sp500', 'acciones', 84.20],
    ['PGR', 'The Progressive Corporation', 'sp500', 'acciones', 254.00],
    ['PLD', 'Prologis, Inc.', 'sp500', 'acciones', 112.80],
    ['PRU', 'Prudential Financial, Inc.', 'sp500', 'acciones', 128.40],
    ['PEG', 'Public Service Enterprise Group Incorporated', 'sp500', 'acciones', 92.60],
    ['PTC', 'PTC Inc.', 'sp500', 'acciones', 194.00],
    ['PSA', 'Public Storage', 'sp500', 'acciones', 318.00],
    ['PHM', 'PulteGroup, Inc.', 'sp500', 'acciones', 132.40],
    ['PWR', 'Quanta Services, Inc.', 'sp500', 'acciones', 318.00],
    ['DGX', 'Quest Diagnostics Incorporated', 'sp500', 'acciones', 158.60],
    ['RL', 'Ralph Lauren Corporation', 'sp500', 'acciones', 228.00],
    ['RJF', 'Raymond James Financial, Inc.', 'sp500', 'acciones', 164.00],
    ['RTX', 'RTX Corporation', 'sp500', 'acciones', 118.60],
    ['REG', 'Regency Centers Corporation', 'sp500', 'acciones', 72.80],
    ['RF', 'Regions Financial Corporation', 'sp500', 'acciones', 25.40],
    ['RSG', 'Republic Services, Inc.', 'sp500', 'acciones', 214.00],
    ['RVTY', 'Revvity, Inc.', 'sp500', 'acciones', 118.60],
    ['ROL', 'Rollins, Inc.', 'sp500', 'acciones', 48.90],
    ['ROP', 'Roper Technologies, Inc.', 'sp500', 'acciones', 542.00],
    ['ROST', 'Ross Stores, Inc.', 'sp500', 'acciones', 148.60],
    ['RCL', 'Royal Caribbean Cruises Ltd.', 'sp500', 'acciones', 238.00],
    ['SPGI', 'S&P Global Inc.', 'sp500', 'acciones', 492.00],
    ['CRM', 'Salesforce, Inc.', 'sp500', 'acciones', 334.50],
    ['SBAC', 'SBA Communications Corporation', 'sp500', 'acciones', 218.00],
    ['STX', 'Seagate Technology Holdings plc', 'sp500', 'acciones', 98.40],
    ['SRE', 'Sempra', 'sp500', 'acciones', 88.60],
    ['NOW', 'ServiceNow, Inc.', 'sp500', 'acciones', 1045.00],
    ['SHW', 'The Sherwin-Williams Company', 'sp500', 'acciones', 368.40],
    ['SPG', 'Simon Property Group, Inc.', 'sp500', 'acciones', 174.00],
    ['SJM', 'The J. M. Smucker Company', 'sp500', 'acciones', 114.60],
    ['SW', 'Smurfit Westrock plc', 'sp500', 'acciones', 52.10],
    ['SNA', 'Snap-on Incorporated', 'sp500', 'acciones', 342.00],
    ['SOLV', 'Solventum Corporation', 'sp500', 'acciones', 74.20],
    ['SO', 'The Southern Company', 'sp500', 'acciones', 88.60],
    ['LUV', 'Southwest Airlines Co.', 'sp500', 'acciones', 32.40],
    ['SWK', 'Stanley Black & Decker, Inc.', 'sp500', 'acciones', 92.80],
    ['SBUX', 'Starbucks Corporation', 'sp500', 'acciones', 98.60],
    ['STT', 'State Street Corporation', 'sp500', 'acciones', 98.40],
    ['STE', 'STERIS plc', 'sp500', 'acciones', 224.00],
    ['SYF', 'Synchrony Financial', 'sp500', 'acciones', 64.20],
    ['SNPS', 'Synopsys, Inc.', 'sp500', 'acciones', 548.00],
    ['SYY', 'Sysco Corporation', 'sp500', 'acciones', 78.90],
    ['TROW', 'T. Rowe Price Group, Inc.', 'sp500', 'acciones', 116.40],
    ['TTWO', 'Take-Two Interactive Software, Inc.', 'sp500', 'acciones', 184.00],
    ['TPR', 'Tapestry, Inc.', 'sp500', 'acciones', 62.40],
    ['TRGP', 'Targa Resources Corp.', 'sp500', 'acciones', 182.50],
    ['TGT', 'Target Corporation', 'sp500', 'acciones', 134.20],
    ['TEL', 'TE Connectivity plc', 'sp500', 'acciones', 148.60],
    ['TDY', 'Teledyne Technologies Incorporated', 'sp500', 'acciones', 468.00],
    ['TFX', 'Teleflex Incorporated', 'sp500', 'acciones', 204.00],
    ['TXT', 'Textron Inc.', 'sp500', 'acciones', 86.40],
    ['TJX', 'The TJX Companies, Inc.', 'sp500', 'acciones', 122.40],
    ['TSCO', 'Tractor Supply Company', 'sp500', 'acciones', 54.80],
    ['TT', 'Trane Technologies plc', 'sp500', 'acciones', 384.00],
    ['TDG', 'TransDigm Group Incorporated', 'sp500', 'acciones', 1340.00],
    ['TRV', 'The Travelers Companies, Inc.', 'sp500', 'acciones', 254.00],
    ['TFC', 'Truist Financial Corporation', 'sp500', 'acciones', 44.80],
    ['TYL', 'Tyler Technologies, Inc.', 'sp500', 'acciones', 618.00],
    ['USB', 'U.S. Bancorp', 'sp500', 'acciones', 49.60],
    ['UBER', 'Uber Technologies, Inc.', 'sp500', 'acciones', 74.20],
    ['UDR', 'UDR, Inc.', 'sp500', 'acciones', 44.60],
    ['ULTA', 'Ulta Beauty, Inc.', 'sp500', 'acciones', 418.00],
    ['UNP', 'Union Pacific Corporation', 'sp500', 'acciones', 238.40],
    ['UAL', 'United Airlines Holdings, Inc.', 'sp500', 'acciones', 96.40],
    ['UPS', 'United Parcel Service, Inc.', 'sp500', 'acciones', 132.80],
    ['URI', 'United Rentals, Inc.', 'sp500', 'acciones', 824.00],
    ['UHS', 'Universal Health Services, Inc.', 'sp500', 'acciones', 198.40],
    ['VLO', 'Valero Energy Corporation', 'sp500', 'acciones', 142.30],
    ['VTR', 'Ventas, Inc.', 'sp500', 'acciones', 62.80],
    ['VRSN', 'VeriSign, Inc.', 'sp500', 'acciones', 196.40],
    ['VRSK', 'Verisk Analytics, Inc.', 'sp500', 'acciones', 284.00],
    ['VTRS', 'Viatris Inc.', 'sp500', 'acciones', 12.40],
    ['VICI', 'VICI Properties Inc.', 'sp500', 'acciones', 31.80],
    ['VST', 'Vistra Corp.', 'sp500', 'acciones', 148.60],
    ['VMC', 'Vulcan Materials Company', 'sp500', 'acciones', 274.00],
    ['WRB', 'W. R. Berkley Corporation', 'sp500', 'acciones', 61.40],
    ['GWW', 'W. W. Grainger, Inc.', 'sp500', 'acciones', 1140.00],
    ['WAB', 'Westinghouse Air Brake Technologies Corporation', 'sp500', 'acciones', 196.00],
    ['WBA', 'Walgreens Boots Alliance, Inc.', 'sp500', 'acciones', 9.20],
    ['WM', 'Waste Management, Inc.', 'sp500', 'acciones', 222.00],
    ['WEC', 'WEC Energy Group, Inc.', 'sp500', 'acciones', 98.40],
    ['WFC', 'Wells Fargo & Company', 'sp500', 'acciones', 71.40],
    ['WELL', 'Welltower Inc.', 'sp500', 'acciones', 132.60],
    ['WST', 'West Pharmaceutical Services, Inc.', 'sp500', 'acciones', 324.00],
    ['WDC', 'Western Digital Corporation', 'sp500', 'acciones', 66.80],
    ['WY', 'Weyerhaeuser Company', 'sp500', 'acciones', 31.40],
    ['WMB', 'The Williams Companies, Inc.', 'sp500', 'acciones', 54.60],
    ['WTW', 'Willis Towers Watson Public Limited Company', 'sp500', 'acciones', 314.00],
    ['WDAY', 'Workday, Inc.', 'sp500', 'acciones', 268.00],
    ['WYNN', 'Wynn Resorts, Limited', 'sp500', 'acciones', 94.60],
    ['XEL', 'Xcel Energy Inc.', 'sp500', 'acciones', 68.40],
    ['XYL', 'Xylem Inc.', 'sp500', 'acciones', 124.80],
    ['YUM', 'Yum! Brands, Inc.', 'sp500', 'acciones', 136.40],

    // --- MEDICINA (REALES) ---
    ['LLY', 'Eli Lilly and Company', 'medicina', 'acciones', 815.00],
    ['JNJ', 'Johnson & Johnson', 'medicina', 'acciones', 156.40],
    ['ABBV', 'AbbVie Inc.', 'medicina', 'acciones', 188.50],
    ['MRK', 'Merck & Co., Inc.', 'medicina', 'acciones', 106.20],
    ['UNH', 'UnitedHealth Group Incorporated', 'medicina', 'acciones', 598.40],
    ['PFE', 'Pfizer Inc.', 'medicina', 'acciones', 26.80],
    ['TMO', 'Thermo Fisher Scientific Inc.', 'medicina', 'acciones', 545.00],
    ['ABT', 'Abbott Laboratories', 'medicina', 'acciones', 118.90],
    ['AMGN', 'Amgen Inc.', 'medicina', 'acciones', 292.40],
    ['GILD', 'Gilead Sciences, Inc.', 'medicina', 'acciones', 92.30],
    ['VRTX', 'Vertex Pharmaceuticals Incorporated', 'medicina', 'acciones', 468.00],
    ['REGN', 'Regeneron Pharmaceuticals, Inc.', 'medicina', 'acciones', 812.00],
    ['BMY', 'Bristol-Myers Squibb Company', 'medicina', 'acciones', 56.40],
    ['MDT', 'Medtronic plc', 'medicina', 'acciones', 88.70],
    ['SYK', 'Stryker Corporation', 'medicina', 'acciones', 368.20],
    ['BSX', 'Boston Scientific Corporation', 'medicina', 'acciones', 89.50],
    ['BDX', 'Becton, Dickinson and Company', 'medicina', 'acciones', 238.10],
    ['MRNA', 'Moderna, Inc.', 'medicina', 'acciones', 46.80],
    ['BIIB', 'Biogen Inc.', 'medicina', 'acciones', 158.40],
    ['ILMN', 'Illumina, Inc.', 'medicina', 'acciones', 142.30],
    ['INCY', 'Incyte Corporation', 'medicina', 'acciones', 71.20],
    ['HCA', 'HCA Healthcare, Inc.', 'medicina', 'acciones', 342.50],
    ['CI', 'The Cigna Group', 'medicina', 'acciones', 324.80],
    ['ELV', 'Elevance Health, Inc.', 'medicina', 'acciones', 418.20],
    ['CVS', 'CVS Health Corporation', 'medicina', 'acciones', 54.90],
    ['MCK', 'McKesson Corporation', 'medicina', 'acciones', 612.00],
    ['COR', 'Cencora, Inc.', 'medicina', 'acciones', 248.40],
    ['CAH', 'Cardinal Health, Inc.', 'medicina', 'acciones', 118.20],
    ['DHR', 'Danaher Corporation', 'medicina', 'acciones', 232.60],
    ['EW', 'Edwards Lifesciences Corporation', 'medicina', 'acciones', 72.40],
    ['IDXX', 'IDEXX Laboratories, Inc.', 'medicina', 'acciones', 418.90],
    ['RMD', 'ResMed Inc.', 'medicina', 'acciones', 238.40],
    ['AZN', 'AstraZeneca PLC', 'medicina', 'acciones', 74.20],
    ['NVO', 'Novo Nordisk A/S', 'medicina', 'acciones', 106.80],
    ['SNY', 'Sanofi', 'medicina', 'acciones', 52.40],
    ['GSK', 'GSK plc', 'medicina', 'acciones', 38.90],
    ['TAK', 'Takeda Pharmaceutical Company Limited', 'medicina', 'acciones', 13.60],
    ['ALNY', 'Alnylam Pharmaceuticals, Inc.', 'medicina', 'acciones', 268.00],
    ['EXAS', 'Exact Sciences Corporation', 'medicina', 'acciones', 62.40],
    ['DXCM', 'DexCom, Inc.', 'medicina', 'acciones', 78.90],
    ['PODD', 'Insulet Corporation', 'medicina', 'acciones', 248.00],
    ['ALGN', 'Align Technology, Inc.', 'medicina', 'acciones', 218.50],
    ['ZBH', 'Zimmer Biomet Holdings, Inc.', 'medicina', 'acciones', 108.40],
    ['HOLX', 'Hologic, Inc.', 'medicina', 'acciones', 79.20],
    ['MTD', 'Mettler-Toledo International Inc.', 'medicina', 'acciones', 1285.00],
    ['WAT', 'Waters Corporation', 'medicina', 'acciones', 364.00],
    ['A', 'Agilent Technologies, Inc.', 'medicina', 'acciones', 136.80],
    ['IQV', 'IQVIA Holdings Inc.', 'medicina', 'acciones', 208.40],
    ['CRL', 'Charles River Laboratories International, Inc.', 'medicina', 'acciones', 196.20],
    ['TECH', 'Bio-Techne Corporation', 'medicina', 'acciones', 74.60],
    ['NBIX', 'Neurocrine Biosciences, Inc.', 'medicina', 'acciones', 124.80],
    ['ARGX', 'argenx SE', 'medicina', 'acciones', 586.00],

    // --- AGRICULTURA (REALES) ---
    ['DE', 'Deere & Company', 'agricultura', 'acciones', 448.60],
    ['ADM', 'Archer-Daniels-Midland Company', 'agricultura', 'acciones', 54.80],
    ['BG', 'Bunge Global SA', 'agricultura', 'acciones', 88.15],
    ['CF', 'CF Industries Holdings, Inc.', 'agricultura', 'acciones', 89.40],
    ['MOS', 'The Mosaic Company', 'agricultura', 'acciones', 26.80],
    ['CTVA', 'Corteva, Inc.', 'agricultura', 'acciones', 59.20],
    ['TSN', 'Tyson Foods, Inc.', 'agricultura', 'acciones', 61.40],
    ['ZTS', 'Zoetis Inc.', 'agricultura', 'acciones', 176.80],
    ['ELAN', 'Elanco Animal Health Incorporated', 'agricultura', 'acciones', 14.20],
    ['TTC', 'The Toro Company', 'agricultura', 'acciones', 84.50],
    ['AGCO', 'AGCO Corporation', 'agricultura', 'acciones', 98.30],
    ['DAR', 'Darling Ingredients Inc.', 'agricultura', 'acciones', 39.60],
    ['NTR', 'Nutrien Ltd.', 'agricultura', 'acciones', 49.80],
    ['FMC', 'FMC Corporation', 'agricultura', 'acciones', 58.20],
    ['AGRO', 'Adecoagro S.A.', 'agricultura', 'acciones', 10.40],
    ['CRESY', 'Cresud S.A.C.I.F. y A.', 'agricultura', 'acciones', 11.20],
    ['SMG', 'The Scotts Miracle-Gro Company', 'agricultura', 'acciones', 74.80],
    ['FDP', 'Fresh Del Monte Produce Inc.', 'agricultura', 'acciones', 31.40],
    ['CVGW', 'Calavo Growers, Inc.', 'agricultura', 'acciones', 28.60],
    ['CALM', 'Cal-Maine Foods, Inc.', 'agricultura', 'acciones', 86.40],
    ['ANDE', 'The Andersons, Inc.', 'agricultura', 'acciones', 48.90],
    ['INGR', 'Ingredion Incorporated', 'agricultura', 'acciones', 138.20],
    ['SEB', 'Seaboard Corporation', 'agricultura', 'acciones', 2980.00],
    ['LND', 'BrasilAgro', 'agricultura', 'acciones', 4.80],
    ['ICL', 'ICL Group Ltd', 'agricultura', 'acciones', 5.20],
    ['PPC', "Pilgrim's Pride Corporation", 'agricultura', 'acciones', 46.80],
    ['SUZ', 'Suzano S.A.', 'agricultura', 'acciones', 10.60],

    // --- ROBÓTICA (REALES) ---
    ['ISRG', 'Intuitive Surgical, Inc.', 'robotica', 'acciones', 524.00],
    ['SYM', 'Symbotic Inc.', 'robotica', 'acciones', 28.90],
    ['TER', 'Teradyne, Inc.', 'robotica', 'acciones', 124.50],
    ['ROK', 'Rockwell Automation, Inc.', 'robotica', 'acciones', 284.60],
    ['HON', 'Honeywell International Inc.', 'robotica', 'acciones', 226.40],
    ['ZBRA', 'Zebra Technologies Corporation', 'robotica', 'acciones', 384.20],
    ['IRBT', 'iRobot Corporation', 'robotica', 'acciones', 9.40],
    ['PATH', 'UiPath Inc.', 'robotica', 'acciones', 13.80],
    ['RR', 'Richtech Robotics Inc.', 'robotica', 'acciones', 2.45],
    ['SERV', 'Serve Robotics Inc.', 'robotica', 'acciones', 11.60],
    ['AVAV', 'AeroVironment, Inc.', 'robotica', 'acciones', 194.00],
    ['KTOS', 'Kratos Defense & Security Solutions, Inc.', 'robotica', 'acciones', 26.80],
    ['MKSI', 'MKS Instruments, Inc.', 'robotica', 'acciones', 112.40],
    ['NOVT', 'Novanta Inc.', 'robotica', 'acciones', 164.00],
    ['BRKR', 'Bruker Corporation', 'robotica', 'acciones', 58.90],
    ['EMR', 'Emerson Electric Co.', 'robotica', 'acciones', 124.80],
    ['ITW', 'Illinois Tool Works Inc.', 'robotica', 'acciones', 268.40],
    ['PH', 'Parker-Hannifin Corporation', 'robotica', 'acciones', 668.00],
    ['ETN', 'Eaton Corporation plc', 'robotica', 'acciones', 348.00],
    ['AME', 'AMETEK, Inc.', 'robotica', 'acciones', 184.60],
    ['KEYS', 'Keysight Technologies, Inc.', 'robotica', 'acciones', 162.40],
    ['TRMB', 'Trimble Inc.', 'robotica', 'acciones', 68.90],

    // --- SEMICONDUCTORES (REALES) ---
    ['AMD', 'Advanced Micro Devices, Inc.', 'semiconductores', 'acciones', 142.80],
    ['INTC', 'Intel Corporation', 'semiconductores', 'acciones', 24.50],
    ['QCOM', 'QUALCOMM Incorporated', 'semiconductores', 'acciones', 164.20],
    ['TXN', 'Texas Instruments Incorporated', 'semiconductores', 'acciones', 198.40],
    ['MU', 'Micron Technology, Inc.', 'semiconductores', 'acciones', 102.60],
    ['AMAT', 'Applied Materials, Inc.', 'semiconductores', 'acciones', 184.20],
    ['LRCX', 'Lam Research Corporation', 'semiconductores', 'acciones', 78.90],
    ['KLAC', 'KLA Corporation', 'semiconductores', 'acciones', 684.00],
    ['MRVL', 'Marvell Technology, Inc.', 'semiconductores', 'acciones', 94.60],
    ['ADI', 'Analog Devices, Inc.', 'semiconductores', 'acciones', 218.50],
    ['NXPI', 'NXP Semiconductors N.V.', 'semiconductores', 'acciones', 224.80],
    ['ON', 'ON Semiconductor Corporation', 'semiconductores', 'acciones', 68.40],
    ['MPWR', 'Monolithic Power Systems, Inc.', 'semiconductores', 'acciones', 642.00],
    ['SWKS', 'Skyworks Solutions, Inc.', 'semiconductores', 'acciones', 89.20],
    ['MCHP', 'Microchip Technology Incorporated', 'semiconductores', 'acciones', 62.30],
    ['ASML', 'ASML Holding N.V.', 'semiconductores', 'acciones', 715.00],
    ['TSM', 'Taiwan Semiconductor Manufacturing Company', 'semiconductores', 'acciones', 192.40],
    ['GFS', 'GlobalFoundries Inc.', 'semiconductores', 'acciones', 42.80],
    ['UMC', 'United Microelectronics Corporation', 'semiconductores', 'acciones', 6.90],
    ['WOLF', 'Wolfspeed, Inc.', 'semiconductores', 'acciones', 8.40],
    ['COHR', 'Coherent Corp.', 'semiconductores', 'acciones', 98.60],
    ['ENTG', 'Entegris, Inc.', 'semiconductores', 'acciones', 108.40],
    ['ACLS', 'Axcelis Technologies, Inc.', 'semiconductores', 'acciones', 82.50],
    ['ONTO', 'Onto Innovation Inc.', 'semiconductores', 'acciones', 184.20],
    ['CAMT', 'Camtek Ltd.', 'semiconductores', 'acciones', 84.90],
    ['LSCC', 'Lattice Semiconductor Corporation', 'semiconductores', 'acciones', 54.60],
    ['SYNA', 'Synaptics Incorporated', 'semiconductores', 'acciones', 78.40],
    ['CRUS', 'Cirrus Logic, Inc.', 'semiconductores', 'acciones', 96.80],
    ['SLAB', 'Silicon Laboratories Inc.', 'semiconductores', 'acciones', 118.40],
    ['RMBS', 'Rambus Inc.', 'semiconductores', 'acciones', 52.30],
    ['AOSL', 'Alpha and Omega Semiconductor Limited', 'semiconductores', 'acciones', 28.40],
    ['DIOD', 'Diodes Incorporated', 'semiconductores', 'acciones', 64.20],
    ['ALGM', 'Allegro MicroSystems, Inc.', 'semiconductores', 'acciones', 24.80],
    ['OLED', 'Universal Display Corporation', 'semiconductores', 'acciones', 168.50],
    ['CEVA', 'CEVA, Inc.', 'semiconductores', 'acciones', 28.90],
    ['STM', 'STMicroelectronics N.V.', 'semiconductores', 'acciones', 26.40],

    // --- MINERALES (REALES) ---
    ['BHP', 'BHP Group Limited', 'minerales', 'acciones', 54.80],
    ['RIO', 'Rio Tinto Group', 'minerales', 'acciones', 66.40],
    ['VALE', 'Vale S.A.', 'minerales', 'acciones', 10.60],
    ['SCCO', 'Southern Copper Corporation', 'minerales', 'acciones', 106.80],
    ['GOLD', 'Barrick Gold Corporation', 'minerales', 'acciones', 17.40],
    ['AEM', 'Agnico Eagle Mines Limited', 'minerales', 'acciones', 86.20],
    ['KGC', 'Kinross Gold Corporation', 'minerales', 'acciones', 10.40],
    ['AG', 'First Majestic Silver Corp.', 'minerales', 'acciones', 6.20],
    ['PAAS', 'Pan American Silver Corp.', 'minerales', 'acciones', 21.80],
    ['HL', 'Hecla Mining Company', 'minerales', 'acciones', 6.40],
    ['CDE', 'Coeur Mining, Inc.', 'minerales', 'acciones', 6.10],
    ['ALB', 'Albemarle Corporation', 'minerales', 'acciones', 98.40],
    ['SQM', 'Sociedad Química y Minera de Chile S.A.', 'minerales', 'acciones', 42.60],
    ['MP', 'MP Materials Corp.', 'minerales', 'acciones', 17.80],
    ['LAC', 'Lithium Americas Corp.', 'minerales', 'acciones', 3.45],
    ['CCJ', 'Cameco Corporation', 'minerales', 'acciones', 56.80],
    ['UEC', 'Uranium Energy Corp.', 'minerales', 'acciones', 7.80],
    ['CLF', 'Cleveland-Cliffs Inc.', 'minerales', 'acciones', 12.40],
    ['NUE', 'Nucor Corporation', 'minerales', 'acciones', 142.60],
    ['STLD', 'Steel Dynamics, Inc.', 'minerales', 'acciones', 132.40],
    ['FCX', 'Freeport-McMoRan Inc.', 'minerales', 'acciones', 42.80],
    ['NEM', 'Newmont Corporation', 'minerales', 'acciones', 43.20],

    // --- ETFs REALES POR SECTOR ---
    ['SPY', 'SPDR S&P 500 ETF Trust', 'sp500', 'etf', 608.00],
    ['VOO', 'Vanguard S&P 500 ETF', 'sp500', 'etf', 558.00],
    ['IVV', 'iShares Core S&P 500 ETF', 'sp500', 'etf', 609.00],
    ['SPLG', 'SPDR Portfolio S&P 500 ETF', 'sp500', 'etf', 71.50],
    ['MOO', 'VanEck Agribusiness ETF', 'agricultura', 'etf', 73.40],
    ['DBA', 'Invesco DB Agriculture Fund', 'agricultura', 'etf', 26.80],
    ['VEGI', 'iShares MSCI Global Agriculture Producers ETF', 'agricultura', 'etf', 41.20],
    ['FTXG', 'First Trust Nasdaq Food & Beverage ETF', 'agricultura', 'etf', 28.40],
    ['XLV', 'Health Care Select Sector SPDR Fund', 'medicina', 'etf', 147.20],
    ['IBB', 'iShares Biotechnology ETF', 'medicina', 'etf', 141.80],
    ['XBI', 'SPDR S&P Biotech ETF', 'medicina', 'etf', 98.40],
    ['VHT', 'Vanguard Health Care ETF', 'medicina', 'etf', 268.40],
    ['IHI', 'iShares U.S. Medical Devices ETF', 'medicina', 'etf', 59.80],
    ['ARKG', 'ARK Genomic Revolution ETF', 'medicina', 'etf', 27.40],
    ['BOTZ', 'Global X Robotics & Artificial Intelligence ETF', 'robotica', 'etf', 34.80],
    ['ROBO', 'ROBO Global Robotics and Automation Index ETF', 'robotica', 'etf', 62.40],
    ['IRBO', 'iShares Robotics and Artificial Intelligence ETF', 'robotica', 'etf', 46.90],
    ['ROBT', 'First Trust Nasdaq Artificial Intelligence and Robotics ETF', 'robotica', 'etf', 48.40],
    ['SMH', 'VanEck Semiconductor ETF', 'semiconductores', 'etf', 248.60],
    ['SOXX', 'iShares Semiconductor ETF', 'semiconductores', 'etf', 236.50],
    ['XSD', 'SPDR S&P Semiconductor ETF', 'semiconductores', 'etf', 238.40],
    ['SOXL', 'Direxion Daily Semiconductor Bull 3X Shares', 'semiconductores', 'etf', 34.80],
    ['XME', 'SPDR S&P Metals and Mining ETF', 'minerales', 'etf', 64.20],
    ['PICK', 'iShares MSCI Global Metals & Mining Producers ETF', 'minerales', 'etf', 41.80],
    ['GDX', 'VanEck Gold Miners ETF', 'minerales', 'etf', 38.40],
    ['GDXJ', 'VanEck Junior Gold Miners ETF', 'minerales', 'etf', 46.20],
    ['SIL', 'Global X Silver Miners ETF', 'minerales', 'etf', 34.60],
    ['COPX', 'Global X Copper Miners ETF', 'minerales', 'etf', 44.90],
    ['LIT', 'Global X Lithium & Battery Tech ETF', 'minerales', 'etf', 42.10],
    ['REMX', 'VanEck Rare Earth and Strategic Metals ETF', 'minerales', 'etf', 48.60],

    // --- EMPRESAS MEXICANAS (BMV - TICKERS REALES .MX) ---
    ['WALMEX.MX', 'Walmart de México, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 3.15],
    ['FEMSAUBD.MX', 'Fomento Económico Mexicano, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 9.40],
    ['GFNORTEO.MX', 'Grupo Financiero Banorte, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 7.65],
    ['AMXL.MX', 'América Móvil, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 0.82],
    ['CEMEXCPO.MX', 'CEMEX, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 0.62],
    ['BIMBOA.MX', 'Grupo Bimbo, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 3.10],
    ['ASURB.MX', 'Grupo Aeroportuario del Sureste (BMV)', 'bmv_mx', 'acciones', 28.40],
    ['GAPB.MX', 'Grupo Aeroportuario del Pacífico (BMV)', 'bmv_mx', 'acciones', 18.90],
    ['OMAB.MX', 'Grupo Aeroportuario del Centro Norte (BMV)', 'bmv_mx', 'acciones', 9.80],
    ['AC.MX', 'Arca Continental, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 9.60],
    ['GRUMAB.MX', 'Gruma, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 18.20],
    ['KIMBERA.MX', 'Kimberly-Clark de México, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 1.75],
    ['CHDRAUIB.MX', 'Grupo Comercial Chedraui, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 6.80],
    ['LIVEPOL1.MX', 'El Puerto de Liverpool, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 5.90],
    ['CUERVO.MX', 'Becle, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 1.45],
    ['GCARSOA1.MX', 'Grupo Carso, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 6.70],
    ['PE&OLES.MX', 'Industrias Peñoles, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 15.80],
    ['GMEXICOB.MX', 'Grupo México, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 5.60],
    ['ALFAA.MX', 'Alfa, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 0.72],
    ['ORBIA.MX', 'Orbia Advance Corporation, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 1.05],
    ['ALSEA.MX', 'Alsea, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 2.25],
    ['TLEVISACPO.MX', 'Grupo Televisa, S.A.B. (BMV)', 'bmv_mx', 'acciones', 0.42],
    ['BBAJIOO.MX', 'Banco del Bajío, S.A. (BMV)', 'bmv_mx', 'acciones', 2.45],
    ['GENTERA.MX', 'Gentera, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 1.48],
    ['MEGACPO.MX', 'Megacable Holdings, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 2.15],
    ['LABB.MX', 'Genomma Lab Internacional, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 1.25],
    ['VOLARA.MX', 'Controladora Vuela / Volaris (BMV)', 'bmv_mx', 'acciones', 0.78],
    ['TRAXIONA.MX', 'Grupo Traxión, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 1.12],
    ['VESTA.MX', 'Corporación Inmobiliaria Vesta (BMV)', 'bmv_mx', 'acciones', 2.85],
    ['FUNO11.MX', 'Fibra Uno Administración (BMV)', 'bmv_mx', 'acciones', 1.42],
    ['FMTY14.MX', 'Fibra Monterrey (BMV)', 'bmv_mx', 'acciones', 0.65],
    ['DANHOS13.MX', 'Concentradora Fibra Danhos (BMV)', 'bmv_mx', 'acciones', 1.18],
    ['FRAGUAB.MX', 'Corporativo Fragua (BMV)', 'bmv_mx', 'acciones', 26.40],
    ['RA.MX', 'Regional, S.A.B. de C.V. / Banregio (BMV)', 'bmv_mx', 'acciones', 7.80],
    ['PINFRA.MX', 'Promotora y Operadora de Infraestructura (BMV)', 'bmv_mx', 'acciones', 10.40],
    ['AGUA.MX', 'Grupo Rotoplas, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 1.10],
    ['BOLSA.MX', 'Bolsa Mexicana de Valores, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 1.85],
    ['ACTINVRB.MX', 'Corporación Actinver, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 0.92],
    ['GFINBURO.MX', 'Grupo Financiero Inbursa, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 2.35],
    ['SORIANAB.MX', 'Organización Soriana, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 1.55],
    ['LAMOSA.MX', 'Grupo Lamosa, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 5.20],
    ['CMOCTEZ.MX', 'Corporación Moctezuma, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 4.10],
    ['GCC.MX', 'Grupo Cementos de Chihuahua, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 9.45],
    ['NEMAKA.MX', 'Nemak, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 0.16],
    ['KUOB.MX', 'Grupo KUO, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 2.30],
    ['DINEB.MX', 'DINE, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 0.88],
    ['GPH1.MX', 'Grupo Palacio de Hierro, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 16.50],
    ['BACHOCOB.MX', 'Industrias Bachoco, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 4.40],
    ['BAFAR.MX', 'Grupo Bafar, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 4.90],
    ['HERDEZ.MX', 'Grupo Herdez, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 2.75],
    ['MFRISCOA1.MX', 'Minera Frisco, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 0.24],
    ['AUTLANB.MX', 'Compañía Minera Autlán, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 0.58],
    ['ICHB.MX', 'Industrias CH, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 8.90],
    ['SIMECB.MX', 'Grupo Simec, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 11.40],
    ['CYDSASA.MX', 'Cydsa, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 0.96],
    ['VITROA.MX', 'Vitro, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 0.64],
    ['ARAB.MX', 'Consorcio ARA, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 0.19],
    ['VINTE.MX', 'Vinte Viviendas Integrales, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 1.65],
    ['GIGANTE.MX', 'Grupo Gigante, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 1.42],
    ['GSANBOB1.MX', 'Grupo Sanborns, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 1.38],
    ['VALUEGFO.MX', 'Value Grupo Financiero, S.A.B. de C.V. (BMV)', 'bmv_mx', 'acciones', 4.80],

    // --- LATINOAMÉRICA (TICKERS REALES EN BOLSA / ADRs) ---
    ['NU', 'Nu Holdings Ltd. (Brasil / LatAm)', 'latam', 'acciones', 14.80],
    ['MELI', 'MercadoLibre, Inc. (LatAm)', 'latam', 'acciones', 2080.00],
    ['PBR', 'Petróleo Brasileiro S.A. - Petrobras (Brasil)', 'latam', 'acciones', 13.90],
    ['ITUB', 'Itaú Unibanco Holding S.A. (Brasil)', 'latam', 'acciones', 5.80],
    ['BBD', 'Banco Bradesco S.A. (Brasil)', 'latam', 'acciones', 2.40],
    ['ABEV', 'Ambev S.A. (Brasil)', 'latam', 'acciones', 2.15],
    ['ERJ', 'Embraer S.A. (Brasil)', 'latam', 'acciones', 38.40],
    ['BSAC', 'Banco Santander-Chile (Chile)', 'latam', 'acciones', 23.60],
    ['CHILE', 'Banco de Chile (Chile)', 'latam', 'acciones', 26.40],
    ['EC', 'Ecopetrol S.A. (Colombia)', 'latam', 'acciones', 8.90],
    ['BAP', 'Credicorp Ltd. (Perú)', 'latam', 'acciones', 184.00],
    ['VIST', 'Vista Energy, S.A.B. de C.V. (Argentina / LatAm)', 'latam', 'acciones', 50.20],
    ['YPF', 'YPF Sociedad Anónima (Argentina)', 'latam', 'acciones', 38.60],
    ['GGAL', 'Grupo Financiero Galicia S.A. (Argentina)', 'latam', 'acciones', 64.20],
    ['PAM', 'Pampa Energía S.A. (Argentina)', 'latam', 'acciones', 82.40],
    ['SUPV', 'Grupo Supervielle S.A. (Argentina)', 'latam', 'acciones', 12.60],
    ['LOMA', 'Loma Negra Compañía Industrial Argentina (Argentina)', 'latam', 'acciones', 10.40],
    ['TEO', 'Telecom Argentina S.A. (Argentina)', 'latam', 'acciones', 11.80],
    ['CIB', 'Bancolombia S.A. (Colombia)', 'latam', 'acciones', 36.20],
    ['DESP', 'Despegar.com, Corp. (LatAm)', 'latam', 'acciones', 19.40],
    ['GLOB', 'Globant S.A. (LatAm)', 'latam', 'acciones', 224.00],
    ['STNE', 'StoneCo Ltd. (Brasil)', 'latam', 'acciones', 10.80],
    ['PAGS', 'PagSeguro Digital Ltd. (Brasil)', 'latam', 'acciones', 7.90],
    ['XP', 'XP Inc. (Brasil)', 'latam', 'acciones', 15.60],
    ['EBR', 'Centrais Elétricas Brasileiras - Eletrobras (Brasil)', 'latam', 'acciones', 6.80],
    ['GGB', 'Gerdau S.A. (Brasil)', 'latam', 'acciones', 3.40],
    ['SID', 'Companhia Siderúrgica Nacional (Brasil)', 'latam', 'acciones', 1.85],
    ['KOF', 'Coca-Cola FEMSA, S.A.B. de C.V. (LatAm)', 'latam', 'acciones', 116.70],
    ['FMX', 'Fomento Económico Mexicano ADR (LatAm)', 'latam', 'acciones', 129.00],
    ['PAC', 'Grupo Aeroportuario del Pacífico ADR (LatAm)', 'latam', 'acciones', 230.80],
    ['ASR', 'Grupo Aeroportuario del Sureste ADR (LatAm)', 'latam', 'acciones', 267.50],
    ['TBBB', 'BBB Foods Inc. / Tiendas 3B (México / LatAm)', 'latam', 'acciones', 67.35],
    ['VLRS', 'Controladora Vuela / Volaris ADR (LatAm)', 'latam', 'acciones', 7.95],
    ['LTM', 'LATAM Airlines Group S.A. (Chile / LatAm)', 'latam', 'acciones', 32.10],
    ['DLO', 'dLocal Limited (Uruguay / LatAm)', 'latam', 'acciones', 11.40]
];

function buildUniqueRealCatalog(existingAssets = []) {
    const existingBySymbol = new Map();
    for (const item of existingAssets) {
        if (item && item.symbol) {
            existingBySymbol.set(String(item.symbol).trim().toUpperCase(), item);
        }
    }

    const seen = new Set();
    const result = [];

    for (const [rawSym, name, category, assetClass, fallbackUsd] of REAL_CATALOG_ENTRIES) {
        const symbol = String(rawSym || '').trim().toUpperCase();
        // Bloquea cualquier símbolo sintético o con guion bajo
        if (!symbol || symbol.includes('_') || seen.has(symbol)) continue;
        seen.add(symbol);

        const prev = existingBySymbol.get(symbol);
        const price = Number(prev?.usdPrice ?? fallbackUsd) || 0;

        result.push({
            symbol,
            ticker: symbol,
            name,
            kind: 'stock',
            category,
            assetClass,
            quantity: Number(prev?.quantity) || 0,
            avgCost: Number(prev?.avgCost) || 0,
            usdPrice: price,
            priceVerified: Boolean(prev?.priceVerified)
        });
    }

    return result;
}

const pwaDiscoveredCoinIds = {};
const pwaUsdPriceCache = { SPY: SPY_REF_USD };

TOP_CRYPTOS_CATALOG.forEach(c => {
    pwaDiscoveredCoinIds[c.sym] = c.id;
    pwaUsdPriceCache[c.sym] = c.fallbackUsd;
    pwaUsdPriceCache[`${c.sym}USD`] = c.fallbackUsd;
});

REAL_CATALOG_ENTRIES.forEach(([sym, , , , fallbackUsd]) => {
    if (!pwaUsdPriceCache[sym]) pwaUsdPriceCache[sym] = fallbackUsd;
});

function inferAssetClass(asset) {
    if (!asset) return 'acciones';
    if (asset.assetClass === 'crypto' || asset.kind === 'crypto' || asset.category === 'crypto') return 'crypto';
    if (asset.assetClass === 'etf') return 'etf';
    return 'acciones';
}

function buildFullDefaultAssets(existingAssets = []) {
    const existingMap = new Map();
    for (const item of existingAssets) {
        if (item && item.symbol) {
            existingMap.set(String(item.symbol).trim().toUpperCase(), item);
        }
    }

    const list = buildUniqueRealCatalog(existingAssets);
    const seen = new Set(list.map(a => a.symbol));

    TOP_CRYPTOS_CATALOG.forEach(c => {
        const fullSym = `${c.sym}USD`;
        if (seen.has(fullSym)) return;
        seen.add(fullSym);
        const prev = existingMap.get(fullSym) || existingMap.get(c.sym);
        list.push({
            symbol: fullSym,
            ticker: c.sym,
            name: c.name,
            kind: 'crypto',
            category: 'crypto',
            assetClass: 'crypto',
            quantity: Number(prev?.quantity) || 0,
            avgCost: Number(prev?.avgCost) || 0,
            usdPrice: Number(prev?.usdPrice) || c.fallbackUsd,
            priceVerified: Boolean(prev?.priceVerified)
        });
    });

    existingMap.forEach((extra, sym) => {
        if (!seen.has(sym) && !sym.includes('_')) {
            seen.add(sym);
            list.unshift({
                ...extra,
                symbol: sym,
                ticker: extra.ticker || sym,
                assetClass: inferAssetClass(extra),
                quantity: Number(extra.quantity) || 0,
                avgCost: Number(extra.avgCost) || 0,
                usdPrice: Number(extra.usdPrice) || Number(extra.currentPrice) || 0,
                priceVerified: Boolean(extra.priceVerified)
            });
        }
    });

    return list;
}

// ==========================================
// 2. MOTOR EN VIVO SELECTIVO (PAUSA LOS NO VISIBLES)
// ==========================================
const SelectiveLivePriceEngine = (() => {
    let visibleSymbols = new Set();
    let focusedSymbol = null;
    let pollTimer = null;
    let isTickRunning = false;
    let latestGetAssetsFn = null;
    let latestOnPriceUpdated = null;
    const lastFetchedAt = new Map();
    const POLL_INTERVAL_MS = 15000; // 15s por ciclo
    const MIN_SYMBOL_AGE_MS = 25000; // 25s entre consultas del mismo ticker

    function getActiveTargetSymbols(allAssets = []) {
        const targets = new Set();

        // 1) Activos que el usuario tiene en su portafolio
        for (const a of allAssets) {
            if (a && Number(a.quantity) > 0 && a.symbol) {
                targets.add(String(a.symbol).trim().toUpperCase());
            }
        }

        // 2) Activos actualmente visibles en la lista / página / filtro
        for (const sym of visibleSymbols) {
            targets.add(String(sym).trim().toUpperCase());
        }

        // 3) Activo buscado o abierto específicamente por el usuario
        if (focusedSymbol) {
            targets.add(String(focusedSymbol).trim().toUpperCase());
        }

        return Array.from(targets);
    }

    async function fetchSingleQuote(symbol) {
        const cleanSym = String(symbol || '').trim().toUpperCase();
        const cryptoMatch = TOP_CRYPTOS_CATALOG.find(c => `${c.sym}USD` === cleanSym || c.sym === cleanSym);
        if (cryptoMatch) {
            const binanceData = await fetchJsonWithTimeout(`https://api.binance.com/api/v3/ticker/price?symbol=${cryptoMatch.sym}USDT`, 3500);
            if (binanceData && Number(binanceData.price) > 0) {
                return Number(binanceData.price);
            }
            const cgData = await fetchJsonWithTimeout(`https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(cryptoMatch.id)}&vs_currencies=usd`, 3500);
            const cgPrice = Number(cgData?.[cryptoMatch.id]?.usd);
            if (Number.isFinite(cgPrice) && cgPrice > 0) {
                return cgPrice;
            }
        }

        const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(cleanSym)}?range=1d&interval=1m`;
        const data = await fetchProxiedJson(url, 3800);
        const meta = data?.chart?.result?.[0]?.meta;
        const price = Number(meta?.regularMarketPrice ?? meta?.previousClose);
        return Number.isFinite(price) && price > 0 ? price : null;
    }

    async function runCycle(getAssetsFn, onPriceUpdated) {
        if (isTickRunning) return;
        isTickRunning = true;

        try {
            const assetsSource = typeof getAssetsFn === 'function' ? getAssetsFn : latestGetAssetsFn;
            const updateHandler = typeof onPriceUpdated === 'function' ? onPriceUpdated : latestOnPriceUpdated;
            const allAssets = typeof assetsSource === 'function' ? assetsSource() : [];
            const activeSymbols = getActiveTargetSymbols(allAssets);
            const now = Date.now();

            // Los que NO están en activeSymbols quedan en pausa (no se consultan)
            const dueSymbols = activeSymbols.filter(sym => {
                const prevTime = lastFetchedAt.get(sym) || 0;
                return now - prevTime >= MIN_SYMBOL_AGE_MS;
            });

            // Procesar en lotes pequeños de 6 para evitar rate limits
            for (let i = 0; i < dueSymbols.length; i += 6) {
                const batch = dueSymbols.slice(i, i + 6);
                await Promise.allSettled(batch.map(async (sym) => {
                    lastFetchedAt.set(sym, Date.now());
                    const livePrice = await fetchSingleQuote(sym);
                    if (livePrice !== null && typeof updateHandler === 'function') {
                        updateHandler(sym, livePrice);
                    }
                }));
            }
        } finally {
            isTickRunning = false;
        }
    }

    function setVisibleList(symbols = []) {
        visibleSymbols = new Set(
            (Array.isArray(symbols) ? symbols : [])
                .map(s => String(s || '').trim().toUpperCase())
                .filter(Boolean)
        );
    }

    function setFocusedSearchSymbol(symbol = null) {
        focusedSymbol = symbol ? String(symbol).trim().toUpperCase() : null;
    }

    function start(getAssetsFn, onPriceUpdated) {
        stop();
        if (typeof getAssetsFn === 'function') latestGetAssetsFn = getAssetsFn;
        if (typeof onPriceUpdated === 'function') latestOnPriceUpdated = onPriceUpdated;
        runCycle(latestGetAssetsFn, latestOnPriceUpdated);
        pollTimer = setInterval(() => {
            if (!document.hidden) {
                runCycle(latestGetAssetsFn, latestOnPriceUpdated);
            }
        }, POLL_INTERVAL_MS);
    }

    function stop() {
        if (pollTimer) {
            clearInterval(pollTimer);
            pollTimer = null;
        }
    }

    return {
        setVisibleList,
        setFocusedSearchSymbol,
        runNow: (getAssetsFn, onPriceUpdated) => runCycle(getAssetsFn, onPriceUpdated),
        start,
        stop
    };
})();

function handleSelectivePriceUpdate(sym, newPrice) {
    const cleanSym = String(sym || '').trim().toUpperCase();
    const target = state.assets.find(a => String(a.symbol || '').trim().toUpperCase() === cleanSym);
    if (!target || !(Number(newPrice) > 0)) return;

    target.usdPrice = Number(newPrice);
    target.priceVerified = true;
    pwaUsdPriceCache[cleanSym] = Number(newPrice);

    state.lastMarketSync = new Date().toLocaleTimeString('es-ES', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });

    saveState();
    refreshComputedPanelsOnly();
    recalculateTradePreview();
}

// Al renderizar la lista visible (página actual o filtro):
function onRenderVisibleAssets(visibleAssets, allAssets, searchQuery = '') {
    SelectiveLivePriceEngine.setVisibleList((visibleAssets || []).map(a => a.symbol));

    // Si el usuario buscó un ticker exacto del catálogo que no estaba en la lista inicial,
    // enfócalo para actualizar solo ese además de los visibles y los de su portafolio
    const cleanQuery = String(searchQuery || '').trim().toUpperCase();
    const matched = cleanQuery
        ? (allAssets || []).find(a => a.symbol === cleanQuery || a.symbol.startsWith(cleanQuery))
        : null;

    SelectiveLivePriceEngine.setFocusedSearchSymbol(matched ? matched.symbol : null);
    SelectiveLivePriceEngine.runNow(() => allAssets, (sym, newPrice) => {
        const target = (allAssets || []).find(a => a.symbol === sym);
        if (target) {
            target.usdPrice = newPrice;
            target.priceVerified = true;
        }
        handleSelectivePriceUpdate(sym, newPrice);
    });
}

function getAssetLiveNativePrice(asset) {
    if (!asset) return 0;
    const symUpper = String(asset.symbol || '').toUpperCase();
    const usd = Number(asset.usdPrice) || Number(pwaUsdPriceCache[symUpper]) || Number(pwaUsdPriceCache[asset.ticker]) || 0;
    return usd * getUsdToActiveCurrencyRate();
}

function getAssetNativePrice(asset) {
    return getAssetLiveNativePrice(asset);
}

function getDefaultSavingsAccounts() {
    return [
        {
            id: 'ahorro-1',
            name: 'Ahorro 1',
            salaryPct: 10.0,
            annualPct: 5.0,
            balancePrev: 0.00,
            isDefault: true
        }
    ];
}

function getDefaultState() {
    return {
        regionConfigured: false,
        countryCode: 'US',
        currencyMode: 'usd',
        saldoAnterior: 0.00,
        salarioFijo: 0.00,
        ingresosExtras: [],
        gastos: [],
        inversionesMes: 0.00,
        historialInversionesMes: [],
        savingsAccounts: getDefaultSavingsAccounts(),
        lastManualSavingsMonth: null,
        assets: buildFullDefaultAssets(),
        metas: [],
        lastMarketSync: null
    };
}

let state = getDefaultState();
let tradeSide = 'sell';
let tradeUnitMode = 'usd';
let tradeFeeOpen = false;
let marketSyncActive = true;
let marketSyncTimer = null;
let assetCategoryFilter = 'all';
let isSavingAddedFunds = false;
let goalFormExpanded = false;

let feeModes = {
    funds: 'amount',
    trade: 'amount',
    withdraw: 'amount'
};

let stagedPortfolioItems = [];
let importInputMode = 'usd';
let fundsInputMode = 'usd';

let goalDraftRows = [
    { topGroup: 'efectivo', subAssetSymbol: '', percentage: 100 }
];

function safeRenderIcons() {
    try {
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            window.lucide.createIcons();
        }
    } catch (e) {
        console.warn('Lucide icons no disponibles:', e);
    }
}

function loadState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY)
            || localStorage.getItem('finanzas_ahorro_pwa_native_v16')
            || localStorage.getItem('finanzas_ahorro_pwa_native_v15')
            || localStorage.getItem('finanzas_ahorro_pwa_native_v14')
            || localStorage.getItem('finanzas_ahorro_pwa_native_v13')
            || localStorage.getItem('finanzas_ahorro_pwa_native_v12')
            || localStorage.getItem('finanzas_ahorro_pwa_native_v11')
            || localStorage.getItem('finanzas_ahorro_pwa_native_v10')
            || localStorage.getItem('finanzas_ahorro_pwa_native_v9')
            || localStorage.getItem('finanzas_ahorro_pwa_native_v8');
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                const mergedAssets = buildFullDefaultAssets(Array.isArray(parsed.assets) ? parsed.assets : []);
                const validSavings = Array.isArray(parsed.savingsAccounts) && parsed.savingsAccounts.length > 0
                    ? parsed.savingsAccounts
                    : getDefaultSavingsAccounts();

                state = {
                    ...getDefaultState(),
                    ...parsed,
                    lastManualSavingsMonth: parsed.lastManualSavingsMonth || null,
                    ingresosExtras: Array.isArray(parsed.ingresosExtras) ? parsed.ingresosExtras : [],
                    gastos: Array.isArray(parsed.gastos) ? parsed.gastos : [],
                    historialInversionesMes: Array.isArray(parsed.historialInversionesMes) ? parsed.historialInversionesMes : [],
                    savingsAccounts: validSavings,
                    assets: mergedAssets,
                    metas: Array.isArray(parsed.metas) ? parsed.metas : []
                };
            }
        }
    } catch (e) {
        console.warn('Error leyendo localStorage:', e);
    }
}

function saveState() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        const dot = document.getElementById('saveDot');
        const txt = document.getElementById('saveText');
        if (dot) dot.className = 'w-2 h-2 rounded-full bg-emerald-400';
        if (txt) txt.textContent = 'Guardado';
    } catch (e) {
        console.warn('Error guardando localStorage:', e);
    }
}

// ==========================================
// COMISIONES EDITABLES POR MEDIO / MÉTODO
// ==========================================
function isEditableCommissionSelected(context) {
    if (context === 'withdraw') {
        const ch = (document.getElementById('withdrawChannelSelect')?.value || '').toLowerCase();
        return ch === 'editable' || ch === 'comision_editable' || ch === 'custom';
    }
    if (context === 'trade') {
        const m = (document.getElementById('tradeMethodSelect')?.value || '').toLowerCase();
        return m === 'editable' || m === 'comision_editable' || m === 'custom';
    }
    const m = (document.getElementById('fundsMethodSelect')?.value || '').toLowerCase();
    return m === 'editable' || m === 'comision_editable' || m === 'custom';
}

function toggleEditableCommissionContainer(context) {
    const isEditable = isEditableCommissionSelected(context);
    const containerIds = {
        funds: ['fundsCustomFeeBox', 'fundsCustomFeeContainer', 'fundsEditableFeeBox'],
        trade: ['tradeCustomFeeBox', 'tradeCustomFeeContainer', 'tradeEditableFeeBox'],
        withdraw: ['withdrawCustomFeeBox', 'withdrawCustomFeeContainer', 'withdrawEditableFeeBox']
    };
    const ids = containerIds[context] || [];
    ids.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.classList.toggle('hidden', !isEditable);
            el.style.display = isEditable ? '' : 'none';
        }
    });

    const inputMap = {
        funds: 'fundsCustomFeeInput',
        trade: 'tradeCustomFeeInput',
        withdraw: 'withdrawCustomFeeInput'
    };
    const inp = document.getElementById(inputMap[context]);
    if (inp) {
        const parentBox = inp.closest('[data-editable-fee-box]') || inp.parentElement?.parentElement;
        if (parentBox && !ids.includes(parentBox.id)) {
            parentBox.classList.toggle('hidden', !isEditable);
            parentBox.style.display = isEditable ? '' : 'none';
        }
    }
}

function setCustomFeeMode(context, mode) {
    feeModes[context] = mode === 'percent' ? 'percent' : 'amount';

    const mapBtns = {
        funds: ['btnFundsFeeModeAmt', 'btnFundsFeeModePct', 'fundsCustomFeeInput'],
        trade: ['btnTradeFeeModeAmt', 'btnTradeFeeModePct', 'tradeCustomFeeInput'],
        withdraw: ['btnWdFeeModeAmt', 'btnWdFeeModePct', 'withdrawCustomFeeInput']
    };

    const cfg = mapBtns[context];
    if (!cfg) return;
    const amtBtn = document.getElementById(cfg[0]);
    const pctBtn = document.getElementById(cfg[1]);
    const inp = document.getElementById(cfg[2]);

    const activeClass = context === 'withdraw'
        ? 'px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/25 text-amber-300 cursor-pointer'
        : 'px-2 py-0.5 rounded text-[10px] font-bold bg-sky-500/25 text-sky-300 cursor-pointer';
    const inactiveClass = 'px-2 py-0.5 rounded text-[10px] font-bold text-slate-400 hover:text-white cursor-pointer';

    if (amtBtn && pctBtn) {
        if (feeModes[context] === 'amount') {
            amtBtn.className = activeClass;
            pctBtn.className = inactiveClass;
        } else {
            pctBtn.className = activeClass;
            amtBtn.className = inactiveClass;
        }
    }

    if (inp) {
        inp.placeholder = feeModes[context] === 'percent' ? '% comisión (ej. 0.5)' : 'Monto comisión ($)';
    }

    if (context === 'funds') {
        updateFundsModalPreview();
    } else {
        recalculateTradePreview();
    }
}

function getDefaultFeeValueForContext(context, grossNative) {
    if (context === 'withdraw') {
        const channelId = document.getElementById('withdrawChannelSelect')?.value || 'bancaria';
        return calculateWithdrawChannelCommission(grossNative, channelId);
    }
    if (context === 'trade') {
        const brokerId = document.getElementById('tradeBrokerPreset')?.value || 'hapi';
        const methodId = document.getElementById('tradeMethodSelect')?.value || 'tarjeta';
        return calculateBrokerMethodFee(grossNative, brokerId, methodId, 'sell');
    }
    const brokerId = document.getElementById('fundsBrokerSelect')?.value || 'hapi';
    const methodId = document.getElementById('fundsMethodSelect')?.value || 'tarjeta';
    return calculateBrokerMethodFee(grossNative, brokerId, methodId, 'buy');
}

function syncFeeInputToDefault(context, grossNative) {
    const inputMap = {
        funds: 'fundsCustomFeeInput',
        trade: 'tradeCustomFeeInput',
        withdraw: 'withdrawCustomFeeInput'
    };
    const inp = document.getElementById(inputMap[context]);
    if (!inp) return;

    const defaultFeeNative = getDefaultFeeValueForContext(context, grossNative);
    if (feeModes[context] === 'percent') {
        const pct = grossNative > 0 ? (defaultFeeNative / grossNative) * 100 : 0;
        inp.value = pct > 0 ? Number(pct.toFixed(4)).toString() : '0';
    } else {
        inp.value = defaultFeeNative > 0 ? Number(defaultFeeNative.toFixed(2)).toString() : '0';
    }
}

function computeEffectiveFeeNative(context, grossNative) {
    if (!(grossNative > 0)) return 0;

    if (!isEditableCommissionSelected(context)) {
        return getDefaultFeeValueForContext(context, grossNative);
    }

    const inputMap = {
        funds: 'fundsCustomFeeInput',
        trade: 'tradeCustomFeeInput',
        withdraw: 'withdrawCustomFeeInput'
    };
    const inp = document.getElementById(inputMap[context]);
    const rawVal = inp ? parseFloat(inp.value) : NaN;

    if (!isNaN(rawVal) && rawVal >= 0) {
        if (feeModes[context] === 'percent') {
            return grossNative * (rawVal / 100);
        }
        return rawVal;
    }

    return getDefaultFeeValueForContext(context, grossNative);
}

// ==========================================
// EDITAR / BORRAR POSICIONES CON FONDOS
// ==========================================
function openEditHoldingModal(symbol) {
    const asset = state.assets.find(a => a.symbol === symbol);
    if (!asset) return;

    document.getElementById('editHoldingSymbol').value = asset.symbol;
    document.getElementById('editHoldingTitle').textContent = `${asset.symbol} — ${asset.name}`;
    document.getElementById('editHoldingQtyInput').value = Number(asset.quantity) || 0;
    document.getElementById('editHoldingAvgCostInput').value = Number(asset.avgCost) || 0;

    const m = document.getElementById('editHoldingModal');
    m.classList.remove('hidden');
    m.classList.add('flex');
    safeRenderIcons();
}

function closeEditHoldingModal() {
    const m = document.getElementById('editHoldingModal');
    m.classList.add('hidden');
    m.classList.remove('flex');
}

function saveEditedHolding() {
    const sym = document.getElementById('editHoldingSymbol').value;
    const asset = state.assets.find(a => a.symbol === sym);
    if (!asset) return;

    const qty = Math.max(0, parseFloat(document.getElementById('editHoldingQtyInput').value) || 0);
    const avgCost = Math.max(0, parseFloat(document.getElementById('editHoldingAvgCostInput').value) || 0);

    asset.quantity = qty;
    asset.avgCost = qty > 0 ? avgCost : 0;

    saveState();
    renderAll();
    recalculateTradePreview();
    closeEditHoldingModal();
    showTradeStatus(qty > 0
        ? `Posición de ${asset.symbol} actualizada: ${formatUnits(qty)} ${asset.ticker}.`
        : `Posición de ${asset.symbol} borrada (cantidad en 0).`);
}

function clearHoldingPosition(symbol, event) {
    if (event) event.stopPropagation();
    const asset = state.assets.find(a => a.symbol === symbol);
    if (!asset) return;

    asset.quantity = 0;
    asset.avgCost = 0;

    saveState();
    renderAll();
    recalculateTradePreview();
    showTradeStatus(`Posición de ${asset.symbol} borrada.`);
}

function clearHoldingFromModal() {
    const sym = document.getElementById('editHoldingSymbol').value;
    clearHoldingPosition(sym);
    closeEditHoldingModal();
}

// ==========================================
// AHORRO MENSUAL MANUAL POR MES ACTUAL
// ==========================================
function getCurrentMonthKeyAndName() {
    const now = new Date();
    const year = now.getFullYear();
    const monthIdx = now.getMonth();
    const monthKey = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
    const rawMonthName = now.toLocaleDateString('es-ES', { month: 'long' });
    const monthName = rawMonthName.charAt(0).toUpperCase() + rawMonthName.slice(1);
    return { monthKey, monthName };
}

function updateManualSavingsButtonLabel() {
    const lbl = document.getElementById('btnAddMonthlySavingsLabel');
    if (!lbl) return;
    const { monthName } = getCurrentMonthKeyAndName();
    lbl.textContent = `Agregar ahorro de ${monthName.toLowerCase()}`;
}

function applyMonthlySavingsForCurrentMonth() {
    const { monthKey, monthName } = getCurrentMonthKeyAndName();
    const sav = computeSavingsSummary();

    if (sav.totalMonthlyContribution <= 0) {
        alert(`El aporte mensual calculado es ${formatMoney(0)}. Configura tu salario fijo o el % sobre ingreso en tus cuentas de ahorro.`);
        return;
    }

    if (state.lastManualSavingsMonth === monthKey) {
        const ok = confirm(`Ya registraste el ahorro manual de ${monthName}. ¿Deseas agregarlo nuevamente por ${formatMoney(sav.totalMonthlyContribution)}?`);
        if (!ok) return;
    }

    state.savingsAccounts = sav.accounts.map(acc => ({
        id: acc.id,
        name: acc.name,
        salaryPct: acc.salaryPct,
        annualPct: acc.annualPct,
        balancePrev: Number((acc.balancePrev + acc.monthlyContrib).toFixed(2)),
        isDefault: Boolean(acc.isDefault)
    }));

    state.lastManualSavingsMonth = monthKey;
    saveState();
    renderAll();
}

// ==========================================
// PAÍS Y MONEDA
// ==========================================
function openRegionCurrencyModal() {
    const sel = document.getElementById('countrySelectInput');
    sel.innerHTML = '';
    AMERICAS_COUNTRIES.forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.code;
        opt.textContent = `${c.country} (${c.currency})`;
        sel.appendChild(opt);
    });
    sel.value = state.countryCode || 'US';
    document.getElementById('currencyDisplayModeSelect').value = state.currencyMode || 'usd';
    onCountryOrCurrencySelectChange();

    const m = document.getElementById('regionCurrencyModal');
    m.classList.remove('hidden');
    m.classList.add('flex');
    safeRenderIcons();
}

function closeRegionCurrencyModal() {
    const m = document.getElementById('regionCurrencyModal');
    m.classList.add('hidden');
    m.classList.remove('flex');
}

function onCountryOrCurrencySelectChange() {
    const code = document.getElementById('countrySelectInput').value;
    const mode = document.getElementById('currencyDisplayModeSelect').value;
    const cObj = AMERICAS_COUNTRIES.find(c => c.code === code) || AMERICAS_COUNTRIES[0];
    const activeCode = mode === 'local' ? cObj.currency : 'USD';
    const rate = Number(liveFxRatesFromUsd[activeCode]) || Number(cObj.rateFromUsd) || 1;

    document.getElementById('previewLocalCurrencyCode').textContent = `${activeCode} (100% nativo en toda la web)`;
    document.getElementById('previewUsdEquivalent').textContent = activeCode === 'USD'
        ? '1 USD = $1.00 USD'
        : `1 USD = $${rate.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} ${activeCode}`;
}

async function applyRegionCurrencySelection() {
    await refreshLiveFxRates();

    const prevCurrencyCode = getActiveCurrencyCode();
    const nextCountryCode = document.getElementById('countrySelectInput').value || 'US';
    const nextCurrencyMode = document.getElementById('currencyDisplayModeSelect').value || 'local';
    const nextCurrencyCode = getCurrencyCodeFor(nextCountryCode, nextCurrencyMode);

    state.countryCode = nextCountryCode;
    state.currencyMode = nextCurrencyMode;
    state.regionConfigured = true;

    convertStoredNativeAmountsBetweenCurrencies(prevCurrencyCode, nextCurrencyCode);

    saveState();
    renderAll();
    closeRegionCurrencyModal();
    refreshMarketPrices(false);
}

function updateRegionCurrencyHeaderLabel() {
    const cObj = AMERICAS_COUNTRIES.find(c => c.code === state.countryCode) || AMERICAS_COUNTRIES[0];
    const activeCode = getActiveCurrencyCode();
    const lbl = document.getElementById('headerRegionCurrencyLabel');
    if (lbl) {
        lbl.textContent = state.currencyMode === 'local' ? `${cObj.code} · ${activeCode}` : 'USD';
    }
    document.querySelectorAll('.active-currency-code').forEach(el => {
        el.textContent = activeCode;
    });
}

// ==========================================
// CÁLCULOS DE AHORRO Y BALANCES
// ==========================================
function computeSavingsSummary() {
    const salarioFijo = Number(state.salarioFijo) || 0;
    const accounts = Array.isArray(state.savingsAccounts) && state.savingsAccounts.length > 0
        ? state.savingsAccounts
        : getDefaultSavingsAccounts();

    let totalMonthlyContribution = 0;
    let totalMonthlyPct = 0;
    let totalPrevBalance = 0;
    let totalCurrentSavings = 0;
    let weightedAprNumerator = 0;

    const detailedAccounts = accounts.map((acc, index) => {
        const salaryPct = Math.max(0, Number(acc.salaryPct) || 0);
        const annualPct = Math.max(0, Number(acc.annualPct) || 0);
        const balancePrev = Math.max(0, Number(acc.balancePrev) || 0);
        const monthlyContrib = salarioFijo * (salaryPct / 100);
        const currentTotal = balancePrev + monthlyContrib;

        totalMonthlyContribution += monthlyContrib;
        totalMonthlyPct += salaryPct;
        totalPrevBalance += balancePrev;
        totalCurrentSavings += currentTotal;
        weightedAprNumerator += (currentTotal > 0 ? currentTotal : 1) * annualPct;

        return {
            ...acc,
            displayIndex: index + 1,
            salaryPct,
            annualPct,
            balancePrev,
            monthlyContrib,
            currentTotal
        };
    });

    const weightDenom = detailedAccounts.reduce((s, a) => s + (a.currentTotal > 0 ? a.currentTotal : 1), 0);
    const weightedApr = weightDenom > 0 ? (weightedAprNumerator / weightDenom) : 0;

    return {
        accounts: detailedAccounts,
        totalMonthlyPct,
        totalMonthlyContribution,
        totalPrevBalance,
        totalCurrentSavings,
        weightedApr
    };
}

function addSavingsAccount() {
    const nextNum = state.savingsAccounts.length + 1;
    state.savingsAccounts.push({
        id: 'ahorro-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
        name: `Ahorro ${nextNum}`,
        salaryPct: 5.0,
        annualPct: 6.0,
        balancePrev: 0.00,
        isDefault: false
    });
    saveState();
    renderAll();
}

function updateSavingsCardSummariesInPlace() {
    const sav = computeSavingsSummary();
    sav.accounts.forEach(acc => {
        const card = document.querySelector(`[data-savings-card-id="${acc.id}"]`);
        if (!card) return;
        const annualRateDec = acc.annualPct / 100;
        const yr1Cap = acc.balancePrev + (acc.monthlyContrib * 12);
        const yr1Total = yr1Cap * (1 + annualRateDec);

        const contribEl = card.querySelector('.sav-card-contrib');
        const yr1El = card.querySelector('.sav-card-yr1');
        const totalEl = card.querySelector('.sav-card-total');
        const pctLblEl = card.querySelector('.sav-card-pct-lbl');
        const aprLblEl = card.querySelector('.sav-card-apr-lbl');

        if (pctLblEl) pctLblEl.textContent = String(acc.salaryPct);
        if (aprLblEl) aprLblEl.textContent = String(acc.annualPct);
        if (contribEl) contribEl.textContent = formatMoney(acc.monthlyContrib);
        if (yr1El) yr1El.textContent = formatMoney(yr1Total);
        if (totalEl) totalEl.textContent = formatMoney(acc.currentTotal);
    });
}

function updateSavingsAccountField(id, field, rawValue) {
    const acc = state.savingsAccounts.find(a => a.id === id);
    if (!acc) return;

    if (field === 'name') {
        acc.name = String(rawValue || '');
    } else if (field === 'salaryPct') {
        if (rawValue === '') {
            acc.salaryPct = 0;
        } else {
            const num = parseFloat(rawValue);
            acc.salaryPct = isNaN(num) || num < 0 ? 0 : Math.min(100, num);
        }
    } else if (field === 'annualPct') {
        if (rawValue === '') {
            acc.annualPct = 0;
        } else {
            const num = parseFloat(rawValue);
            acc.annualPct = isNaN(num) || num < 0 ? 0 : Math.min(200, num);
        }
    } else if (field === 'balancePrev') {
        if (rawValue === '') {
            acc.balancePrev = 0;
        } else {
            const num = parseFloat(rawValue);
            acc.balancePrev = isNaN(num) || num < 0 ? 0 : num;
        }
    }

    saveState();
    refreshComputedPanelsOnly();
    updateSavingsCardSummariesInPlace();
}

function deleteSavingsAccount(id) {
    const idx = state.savingsAccounts.findIndex(a => a.id === id);
    if (idx <= 0) return;
    state.savingsAccounts.splice(idx, 1);
    saveState();
    renderAll();
}

function withdrawFromSavings() {
    const amt = parseFloat(document.getElementById('ahorroWithdrawAmountInput').value) || 0;
    if (!(amt > 0)) return;

    const sav = computeSavingsSummary();
    if (amt > sav.totalCurrentSavings + 1e-6) return;

    let remaining = amt;

    for (let i = state.savingsAccounts.length - 1; i >= 0 && remaining > 0; i--) {
        const acc = state.savingsAccounts[i];
        const prev = Math.max(0, Number(acc.balancePrev) || 0);
        const take = Math.min(prev, remaining);
        acc.balancePrev = Number((prev - take).toFixed(2));
        remaining = Number((remaining - take).toFixed(2));
    }

    if (remaining > 0) {
        state.ingresosExtras.push({
            id: 'savwd-' + Date.now(),
            name: 'Retiro Líquido de Ahorro',
            amount: Number(remaining.toFixed(2))
        });
    }

    document.getElementById('ahorroWithdrawAmountInput').value = '';
    saveState();
    renderAll();
}

function renderSavingsAccountsPanel() {
    const container = document.getElementById('savingsAccountsList');
    if (!container) return;

    const sav = computeSavingsSummary();
    const activeCode = getActiveCurrencyCode();
    container.innerHTML = '';

    sav.accounts.forEach((acc, idx) => {
        const isPrimary = idx === 0;
        const annualRateDec = acc.annualPct / 100;
        const yr1Cap = acc.balancePrev + (acc.monthlyContrib * 12);
        const yr1Total = yr1Cap * (1 + annualRateDec);

        const card = document.createElement('div');
        card.setAttribute('data-savings-card-id', acc.id);
        card.className = `p-4 rounded-2xl border space-y-3.5 ${
            isPrimary
                ? 'bg-slate-950/95 border-amber-500/45 shadow-lg shadow-amber-950/20'
                : 'bg-slate-950/85 border-slate-800'
        }`;

        card.innerHTML = `
            <div class="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
                <div class="flex items-center gap-2 min-w-0 flex-1">
                    <span class="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider shrink-0 ${
                        isPrimary
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/35'
                            : 'bg-slate-800 text-slate-300'
                    }">
                        ${isPrimary ? 'Predeterminado' : `#${idx + 1}`}
                    </span>
                    <input
                        type="text"
                        value="${escapeHTML(acc.name)}"
                        oninput="updateSavingsAccountField('${acc.id}', 'name', this.value)"
                        aria-label="Nombre del ahorro"
                        class="w-full bg-slate-900/90 border border-slate-700/80 rounded-lg px-2.5 py-1 text-sm font-bold text-white focus:outline-none focus:border-amber-400"
                    >
                </div>
                ${!isPrimary ? `
                    <button type="button" onclick="deleteSavingsAccount('${acc.id}')" title="Eliminar ahorro" class="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition cursor-pointer shrink-0">
                        <i data-lucide="trash-2" class="w-4 h-4"></i>
                    </button>
                ` : ''}
            </div>

            <div class="grid grid-cols-3 gap-2.5">
                <div>
                    <label class="block text-[11px] font-semibold text-slate-400 mb-1">% Sobre Ingreso</label>
                    <div class="relative">
                        <input
                            type="number"
                            inputmode="decimal"
                            step="0.5"
                            min="0"
                            max="100"
                            value="${acc.salaryPct}"
                            oninput="updateSavingsAccountField('${acc.id}', 'salaryPct', this.value)"
                            class="w-full bg-slate-900 border border-slate-700 rounded-lg pl-2.5 pr-6 py-1.5 text-xs sm:text-sm font-bold text-amber-300 focus:outline-none focus:border-amber-400"
                        >
                        <span class="absolute right-2 top-1.5 text-xs font-bold text-amber-400">%</span>
                    </div>
                </div>

                <div>
                    <label class="block text-[11px] font-semibold text-slate-400 mb-1">% Retorno Anual</label>
                    <div class="relative">
                        <input
                            type="number"
                            inputmode="decimal"
                            step="0.1"
                            min="0"
                            max="200"
                            value="${acc.annualPct}"
                            oninput="updateSavingsAccountField('${acc.id}', 'annualPct', this.value)"
                            class="w-full bg-slate-900 border border-slate-700 rounded-lg pl-2.5 pr-6 py-1.5 text-xs sm:text-sm font-bold text-emerald-300 focus:outline-none focus:border-emerald-400"
                        >
                        <span class="absolute right-2 top-1.5 text-xs font-bold text-emerald-400">%</span>
                    </div>
                </div>

                <div>
                    <label class="block text-[11px] font-semibold text-slate-400 mb-1">Saldo Previo ($)</label>
                    <input
                        type="number"
                        inputmode="decimal"
                        step="0.01"
                        min="0"
                        value="${acc.balancePrev}"
                        oninput="updateSavingsAccountField('${acc.id}', 'balancePrev', this.value)"
                        class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-bold text-white focus:outline-none focus:border-amber-400"
                    >
                </div>
            </div>

            <div class="bg-slate-900/80 rounded-xl p-3 border border-slate-800/90 flex items-center justify-between gap-2 text-xs">
                <div>
                    <span class="text-slate-400 block">Aporte mes (<span class="sav-card-pct-lbl">${acc.salaryPct}</span>%): <strong class="sav-card-contrib text-amber-300">${formatMoney(acc.monthlyContrib)}</strong></span>
                    <span class="text-slate-400 block mt-0.5">Proyección 1 año (<span class="sav-card-apr-lbl">${acc.annualPct}</span>%): <strong class="sav-card-yr1 text-emerald-400">${formatMoney(yr1Total)}</strong></span>
                </div>
                <div class="text-right">
                    <span class="text-[10px] uppercase text-slate-400 block">Saldo Actual (${activeCode})</span>
                    <span class="sav-card-total text-base font-extrabold text-amber-400">${formatMoney(acc.currentTotal)}</span>
                </div>
            </div>
        `;
        container.appendChild(card);
    });

    safeRenderIcons();
}

function computeBalances() {
    const salarioFijo = Number(state.salarioFijo) || 0;
    const extrasIncome = state.ingresosExtras.reduce((acc, item) => acc + (Number(item.amount) || 0), 0);
    const totalIncome = salarioFijo + extrasIncome;

    const sav = computeSavingsSummary();
    const fixedExpenses = state.gastos
        .filter(g => g.type === 'Fijo')
        .reduce((acc, g) => acc + (Number(g.amount) || 0), 0);
    const variableExpenses = state.gastos
        .filter(g => g.type !== 'Fijo')
        .reduce((acc, g) => acc + (Number(g.amount) || 0), 0);
    const totalExpenses = fixedExpenses + variableExpenses;

    const inversionesMes = Number(state.inversionesMes) || 0;

    const monthBalance = totalIncome - sav.totalMonthlyContribution - inversionesMes - totalExpenses;
    const efectivoDisponible = monthBalance;

    let portfolioTotal = 0;
    let portfolioCost = 0;
    let activeHoldingsCount = 0;

    state.assets.forEach(a => {
        const q = Number(a.quantity) || 0;
        const p = getAssetLiveNativePrice(a);
        const c = Number(a.avgCost) || 0;
        if (q > 0) {
            activeHoldingsCount += 1;
            const val = q * p;
            portfolioTotal += val;
            const effectiveCostBasis = c > 0 ? (q * c) : val;
            portfolioCost += effectiveCostBasis;
        }
    });

    return {
        salarioFijo,
        extrasIncome,
        totalIncome,
        ahorroMonthlyPct: sav.totalMonthlyPct,
        weightedApr: sav.weightedApr,
        ahorroMonthly: sav.totalMonthlyContribution,
        ahorroPrev: sav.totalPrevBalance,
        ahorroTotal: sav.totalCurrentSavings,
        fixedExpenses,
        variableExpenses,
        totalExpenses,
        inversionesMes,
        monthBalance,
        efectivoDisponible,
        portfolioTotal,
        portfolioCost,
        activeHoldingsCount
    };
}

function setRealPortfolioCostBasis(totalRealCostNative) {
    const cost = Math.max(0, Number(totalRealCostNative) || 0);
    const held = state.assets.filter(a => (Number(a.quantity) || 0) > 0);
    const totalQty = held.reduce((s, a) => s + (Number(a.quantity) || 0), 0);
    if (!held.length || !(totalQty > 0)) return;

    const totalCurrentVal = held.reduce((s, a) => s + ((Number(a.quantity) || 0) * getAssetLiveNativePrice(a)), 0);
    held.forEach(a => {
        const q = Number(a.quantity) || 0;
        const val = q * getAssetLiveNativePrice(a);
        const share = totalCurrentVal > 0 ? (val / totalCurrentVal) : (q / totalQty);
        const allocatedCost = cost * share;
        a.avgCost = q > 0 ? (allocatedCost / q) : 0;
    });

    saveState();
    renderAll();
}

// ==========================================
// 150 FRASES MOTIVACIONALES SIN REPETICIÓN CONSECUTIVA
// ==========================================
const MOTIVATIONAL_QUOTES = [
    { text: "Si Dios hubiera sabido que no lo ibas a lograr, no hubiera puesto los sueños que están en ti.", author: "— Fe, Propósito & Superación" },
    { text: "La disciplina financiera no es privarte hoy, es comprar tu libertad mañana.", author: "— Finanzas & Superación" },
    { text: "Cada peso o dólar que apartas con propósito es un voto hacia tu independencia.", author: "— Disciplina y Visión" },
    { text: "El éxito financiero se construye en silencio, mes a mes, sin rendirse ante la prisa.", author: "— Libertad Financiera" },
    { text: "Quien domina sus gastos y cultiva su ahorro toma el control de su propio destino.", author: "— Hábito & Éxito" },
    { text: "La constancia supera a la suerte cuando inviertes en activos y conocimiento.", author: "— Paciencia Estratégica" },
    { text: "Una mente paciente y un presupuesto ordenado convierten metas pequeñas en grandes logros.", author: "— Crecimiento Sostenido" },
    { text: "No necesitas empezar con miles; necesitas empezar hoy y repetir el hábito con constancia.", author: "— Acción Diaria" },
    { text: "El interés compuesto premia a quienes sostienen su plan cuando el ruido intenta distraer.", author: "— Visión de Largo Plazo" },
    { text: "Tu tranquilidad financiera nace de gastar por debajo de lo que generas y sostenerlo en el tiempo.", author: "— Orden Financiero" },
    { text: "Cada decisión prudente de hoy le quita peso a las preocupaciones de mañana.", author: "— Serena Determinación" },
    { text: "Invertir con calma y revisar tus números sin emoción te separa de la mayoría.", author: "— Templanza Inversora" },
    { text: "La paciencia es el puente entre una buena meta y un resultado que permanece.", author: "— Paciencia & Visión" },
    { text: "Tus sueños son semillas; el trabajo diario y el ahorro constante son el agua que las hace crecer.", author: "— Siembra y Cosecha" },
    { text: "No midas tu avance por un solo día; mídelo por la firmeza de tu rutina cada mes.", author: "— Constancia Real" },
    { text: "El fruto de la perseverancia llega cuando decides seguir avanzando aunque nadie esté aplaudiendo.", author: "— Fruto de la Perseverancia" },
    { text: "La paz en tu hogar empieza cuando tus cuentas tienen orden y tus metas tienen dirección.", author: "— Claridad Financiera" },
    { text: "Cada vez que eliges invertir en tu futuro en lugar de gastar por impulso, ganas estatura.", author: "— Autocontrol" },
    { text: "Los grandes cambios financieros comienzan con pequeños ajustes repetidos con fidelidad.", author: "— Paso a Paso" },
    { text: "Dios no pone anhelos imposibles en un corazón dispuesto a trabajar con honradez y paciencia.", author: "— Propósito & Fe" },
    { text: "La tormenta pasa, pero los hábitos firmes construidos en calma te sostienen en pie.", author: "— Resiliencia" },
    { text: "Aprende a esperar el tiempo justo; la cosecha madura no se apura a la fuerza.", author: "— Tiempo & Paciencia" },
    { text: "Tu futuro financiero te agradecerá cada renuncia consciente hecha con amor y visión.", author: "— Visión Familiar" },
    { text: "No tengas prisa por parecer rico; ten firmeza para ser libre.", author: "— Libertad Real" },
    { text: "El esfuerzo callado de hoy es el testimonio visible de mañana.", author: "— Superación Personal" },
    { text: "Cada meta cumplida fue primero una decisión de no rendirse en los días difíciles.", author: "— Perseverancia" },
    { text: "Ordena tu dinero con sabiduría y verás cómo abre caminos donde antes había estrechez.", author: "— Sabiduría Práctica" },
    { text: "La perseverancia convierte las caídas temporales en escalones de aprendizaje.", author: "— Carácter Fuerte" },
    { text: "Lo que hoy parece un aporte pequeño, mañana será base sólida de tu tranquilidad.", author: "— Compuesto Constante" },
    { text: "Cree en el proceso tanto como en el resultado; ambos forman tu carácter.", author: "— Proceso & Meta" },
    { text: "Nunca subestimes el poder de un mes bien administrado.", author: "— Enfoque Mensual" },
    { text: "La verdadera riqueza empieza por la paz mental de vivir dentro de tus posibilidades.", author: "— Equilibrio" },
    { text: "Si el camino se siente largo, recuerda por qué empezaste y da un paso más.", author: "— Determinación" },
    { text: "El dinero es un buen servidor cuando tiene reglas claras y un mal amo cuando no tiene rumbo.", author: "— Dirección Financiera" },
    { text: "Tu perseverancia hoy escribe una historia distinta para los tuyos mañana.", author: "— Legado" },
    { text: "La paciencia no es lentitud; es inteligencia aplicada al tiempo.", author: "— Sabiduría" },
    { text: "Cada desafío superado te hace más capaz para sostener bendiciones más grandes.", author: "— Crecimiento" },
    { text: "No compares tu capítulo uno con el capítulo veinte de otra persona.", author: "— Tu Propio Ritmo" },
    { text: "Cuando alineas tu trabajo, tu ahorro y tu fe, nada detiene tu avance.", author: "— Alineación" },
    { text: "La constancia diaria vence al talento intermitente.", author: "— Hábito Ganador" },
    { text: "Ahorrar es decirte a ti mismo que tu mañana importa tanto como tu hoy.", author: "— Amor Propio y Visión" },
    { text: "Las raíces crecen bajo tierra antes de que se vea el árbol; así es tu progreso.", author: "— Crecimiento Oculto" },
    { text: "No te desanimes si el avance es gradual; lo que crece despacio suele durar más.", author: "— Solidez" },
    { text: "La fe te da esperanza y la disciplina te da los pies para caminarla.", author: "— Fe y Acción" },
    { text: "Cada deuda pagada y cada meta alcanzada es una victoria de tu constancia.", author: "— Victoria Silenciosa" },
    { text: "Sé fiel en lo poco y estarás preparado para administrar lo mucho.", author: "— Fidelidad" },
    { text: "El mercado sube y baja, pero tu plan disciplinado es tu ancla.", author: "— Serenidad" },
    { text: "No busques atajos frágiles; construye cimientos que resistan el viento.", author: "— Cimientos" },
    { text: "La perseverancia es la llave que abre puertas cuando el entusiasmo inicial ya pasó.", author: "— Persistencia" },
    { text: "Hoy es un buen día para cuidar tu presupuesto y honrar tus sueños.", author: "— Nuevo Comienzo" },
    { text: "La superación no ocurre por accidente; se elige cada mañana.", author: "— Elección Diaria" },
    { text: "Tu esfuerzo tiene sentido aunque hoy solo veas los primeros brotes.", author: "— Esperanza Activa" },
    { text: "El control emocional frente a tus finanzas es una de tus mayores ventajas.", author: "— Dominio Propio" },
    { text: "Haz de la paciencia tu aliada y del orden tu costumbre.", author: "— Hábitos de Vida" },
    { text: "Los sueños grandes exigen paciencia grande y corazón agradecido.", author: "— Gratitud y Meta" },
    { text: "Cada dólar o peso guardado con intención es libertad acumulada.", author: "— Reserva de Libertad" },
    { text: "No importa cuántas veces hayas empezado de cero; lo importante es no detenerte.", author: "— Segunda Oportunidad" },
    { text: "El fruto de persistir en silencio siempre sabe mejor.", author: "— Recompensa" },
    { text: "Planificar tu mes es proteger tu paz futura.", author: "— Previsión" },
    { text: "Tu visión es más fuerte que cualquier excusa temporal.", author: "— Convencimiento" },
    { text: "La madurez financiera se nota cuando sabes esperar y sabes decir no.", author: "— Madurez" },
    { text: "Lo que hoy siembras con sacrificio, mañana lo disfrutarás con gratitud.", author: "— Cosecha" },
    { text: "Mantén la cabeza fría, el corazón firme y la mirada en el horizonte.", author: "— Enfoque" },
    { text: "Ningún esfuerzo honesto y constante cae en saco roto.", author: "— Trabajo Honesto" },
    { text: "La paciencia convierte la presión de hoy en estabilidad de mañana.", author: "— Estabilidad" },
    { text: "Revisa tus metas, ajusta el rumbo y sigue adelante sin culpa.", author: "— Mejora Continua" },
    { text: "Dios puso en ti capacidad y sueños; tu parte es perseverar con integridad.", author: "— Integridad y Sueños" },
    { text: "La verdadera libertad financiera es tener opciones sin perder la paz.", author: "— Paz y Libertad" },
    { text: "Cada mes cerrado con conciencia es un peldaño más arriba.", author: "— Escalón a Escalón" },
    { text: "La constancia transforma lo difícil en familiar y lo lejano en cercano.", author: "— Progreso" },
    { text: "No te apresures a gastar lo que tanto costó ganar; dale propósito.", author: "— Propósito del Dinero" },
    { text: "La perseverancia es negarse a rendirse justo antes de ver el cambio.", author: "— Resistencia" },
    { text: "Construye hoy el respaldo que tu yo del futuro necesitará.", author: "— Respaldo" },
    { text: "La calma al decidir vale más que la prisa al comprar.", author: "— Prudencia" },
    { text: "Cada día trae una oportunidad de administrar mejor lo que tienes.", author: "— Mayordomía" },
    { text: "Tus límites de hoy pueden ser el trampolín de tu superación mañana.", author: "— Transformación" },
    { text: "La disciplina es hacer lo necesario aunque no tengas ganas en el momento.", author: "— Disciplina" },
    { text: "Un plan sencillo ejecutado todos los meses supera a un plan perfecto abandonado.", author: "— Ejecución" },
    { text: "La paciencia te enseña a confiar en el tiempo y a trabajar sin desespero.", author: "— Confianza" },
    { text: "Honra tu trabajo administrando bien cada ingreso que llega a tus manos.", author: "— Valor del Esfuerzo" },
    { text: "El progreso lento sigue siendo progreso real.", author: "— Avance Seguro" },
    { text: "No dejes que el cansancio de hoy borre la promesa de tu mañana.", author: "— Promesa" },
    { text: "El orden en tus números trae claridad a tus decisiones.", author: "— Claridad" },
    { text: "Perseverar es creer en lo que estás construyendo incluso en días grises.", author: "— Firmeza" },
    { text: "Cada meta clara reduce el ruido y multiplica tu enfoque.", author: "— Dirección" },
    { text: "Aprende de cada error financiero y conviértelo en regla de oro.", author: "— Aprendizaje" },
    { text: "La superación financiera es un maratón, no una carrera de cien metros.", author: "— Fondo y Resistencia" },
    { text: "Cuando cuidas los detalles pequeños, los resultados grandes llegan solos.", author: "— Precisión" },
    { text: "Tu paciencia hoy es la prueba de que crees en tu futuro.", author: "— Creer en el Futuro" },
    { text: "No te rindas por ir despacio; ríndete solo si dejas de avanzar.", author: "— Seguir Avanzando" },
    { text: "La serenidad financiera se construye antes de que llegue la emergencia.", author: "— Prevención" },
    { text: "Cada aporte a tu ahorro o inversión es una semilla de tranquilidad.", author: "— Semilla" },
    { text: "Sé paciente con el crecimiento y exigente con tu disciplina.", author: "— Equilibrio Sabio" },
    { text: "El éxito que permanece es el que se levanta sobre paciencia y verdad.", author: "— Solidez Moral" },
    { text: "Aunque hoy el avance parezca poco, sigue sumando ladrillo a ladrillo.", author: "— Construcción" },
    { text: "La fe renueva tus fuerzas y la constancia asegura tus pasos.", author: "— Fuerza Interior" },
    { text: "No cambies tu paz de largo plazo por un gusto pasajero.", author: "— Prioridades" },
    { text: "La perseverancia es el arte de volver a intentarlo con más sabiduría.", author: "— Sabiduría Viva" },
    { text: "Tu futuro se diseña con las decisiones que tomas cuando nadie te observa.", author: "— Carácter" },
    { text: "Cada paso firme te acerca a una vida más libre y ordenada.", author: "— Horizonte" },
    { text: "La paciencia no es resignación; es espera activa con trabajo.", author: "— Espera Activa" },
    { text: "Administra con gratitud lo que tienes hoy mientras construyes lo que sueñas.", author: "— Gratitud y Visión" },
    { text: "La constancia convierte una idea en realidad palpable.", author: "— Realización" },
    { text: "No subestimes lo que puedes lograr en tres o cinco años de disciplina.", author: "— Visión Multi-Año" },
    { text: "La superación comienza cuando dejas de culpar al entorno y tomas las riendas.", author: "— Responsabilidad" },
    { text: "Cada mes es un lienzo nuevo para aplicar mejores hábitos.", author: "— Renovación" },
    { text: "El fruto de la paciencia siempre recompensa a quien no suelta el arado.", author: "— Constancia Fiel" },
    { text: "Tu esfuerzo diario es una inversión directa en tu dignidad y libertad.", author: "— Dignidad y Libertad" },
    { text: "Mantén viva la llama de tus sueños con los pies bien puestos en el plan.", author: "— Realismo y Sueño" },
    { text: "La calma frente a la incertidumbre es señal de un corazón entrenado.", author: "— Fortaleza" },
    { text: "Lo que hoy parece pesado, mañana será parte de tu historia de superación.", author: "— Testimonio" },
    { text: "Sé constante en tus aportes y paciente con los tiempos de maduración.", author: "— Maduración" },
    { text: "Un presupuesto claro es libertad disfrazada de orden.", author: "— Libertad Ordenada" },
    { text: "No te detengas ante los obstáculos; aprende a sortearlos con paciencia.", author: "— Ingenio y Calma" },
    { text: "Cada meta alcanzada confirma que valió la pena esperar.", author: "— Confirmación" },
    { text: "La perseverancia es la fuerza que sostiene tus sueños cuando sopla el viento.", author: "— Sostén" },
    { text: "Invierte con paciencia, gasta con conciencia y vive con paz.", author: "— Regla de Oro" },
    { text: "Tus sueños tienen propósito; no los abandones a mitad del camino.", author: "— Propósito" },
    { text: "La disciplina financiera es amor práctico por tu futuro y tu familia.", author: "— Compromiso" },
    { text: "Cada día de constancia suma puntos a tu libertad de mañana.", author: "— Suma Diaria" },
    { text: "No apresures los procesos; honra cada etapa de tu crecimiento.", author: "— Etapas" },
    { text: "La paciencia convierte la ansiedad en estrategia.", author: "— Estrategia" },
    { text: "Sigue sembrando buenos hábitos; la cosecha llega en su estación.", author: "— Su Estación" },
    { text: "La superación personal exige constancia cuando el ánimo fluctúa.", author: "— Estabilidad Emocional" },
    { text: "Cada peso o dólar bien gestionado es un paso hacia tu tranquilidad.", author: "— Gestión Consciente" },
    { text: "La perseverancia es la distancia entre soñar y lograr.", author: "— Logro" },
    { text: "Mantén la fe, la paciencia y la disciplina: el fruto vendrá.", author: "— Esperanza Firme" },
    { text: "Ordena hoy tus finanzas para caminar mañana con frente en alto.", author: "— Tranquilidad" },
    { text: "El progreso constante vence cualquier duda momentánea.", author: "— Certeza" },
    { text: "No te canses de hacer lo correcto aunque los resultados tarden en verse.", author: "— Rectitud" },
    { text: "La paciencia es sabiduría en movimiento.", author: "— Sabiduría en Acción" },
    { text: "Cada decisión sabia de hoy multiplica tus opciones de mañana.", author: "— Multiplicación" },
    { text: "Tu perseverancia es el mejor capital que puedes aportar a tu vida.", author: "— Capital Humano" },
    { text: "Cree en tu capacidad de aprender, crecer y levantar tu casa con orden.", author: "— Edificación" },
    { text: "El tiempo y la constancia hacen maravillas con metas modestas pero firmes.", author: "— Firmeza" },
    { text: "No te rindas; lo mejor de tu historia financiera aún está por escribirse.", author: "— Por Venir" },
    { text: "La paciencia te mantiene firme cuando otros se desesperan.", author: "— Templanza" },
    { text: "Cada mes que avanzas con disciplina es un triunfo personal.", author: "— Triunfo" },
    { text: "Tus sueños son válidos y alcanzables cuando los respaldas con constancia.", author: "— Respaldo Real" },
    { text: "Cultiva la paciencia hoy para disfrutar la cosecha sin afán mañana.", author: "— Plenitud" },
    { text: "La perseverancia transforma los comienzos humildes en historias firmes.", author: "— Origen y Destino" },
    { text: "Sé paciente contigo mismo mientras aprendes a dominar tus finanzas.", author: "— Compasión y Orden" },
    { text: "El hábito constante es el arquitecto silencioso de tu libertad.", author: "— Arquitecto" },
    { text: "Nunca dejes de creer y nunca dejes de trabajar por lo que anhelas.", author: "— Fe y Esfuerzo" },
    { text: "La paz financiera se construye con decisiones pequeñas y repetidas.", author: "— Rutina Sana" },
    { text: "Cada meta cumplida te recuerda de qué estás hecho.", author: "— Identidad" },
    { text: "La perseverancia no promete facilidad, pero sí garantiza crecimiento.", author: "— Crecimiento Seguro" },
    { text: "Con paciencia, orden y fe, cada paso tiene sentido.", author: "— Sentido y Rumbo" },
    { text: "Si Dios hubiera sabido que no lo ibas a lograr, no hubiera puesto los sueños que están en ti.", author: "— Fe, Propósito & Superación" }
];

let currentDisplayedQuote = MOTIVATIONAL_QUOTES[0];

function shuffleIndices(length, excludeIndex = -1) {
    const arr = [];
    for (let i = 0; i < length; i++) {
        if (i !== excludeIndex) arr.push(i);
    }
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
    }
    return arr;
}

function loadQuoteBagState() {
    try {
        const raw = localStorage.getItem(QUOTE_BAG_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && Array.isArray(parsed.queue)) {
                return {
                    queue: parsed.queue.filter(n => typeof n === 'number' && n >= 0 && n < MOTIVATIONAL_QUOTES.length),
                    lastIndex: typeof parsed.lastIndex === 'number' ? parsed.lastIndex : -1
                };
            }
        }
    } catch (_) {}
    return { queue: [], lastIndex: -1 };
}

function saveQuoteBagState(bagState) {
    try {
        localStorage.setItem(QUOTE_BAG_KEY, JSON.stringify(bagState));
    } catch (_) {}
}

function pickNextNonRepeatingQuote() {
    const bag = loadQuoteBagState();
    if (!bag.queue.length) {
        bag.queue = shuffleIndices(MOTIVATIONAL_QUOTES.length, bag.lastIndex);
    }
    const nextIdx = bag.queue.shift();
    if (typeof nextIdx !== 'number') {
        return MOTIVATIONAL_QUOTES[0];
    }
    bag.lastIndex = nextIdx;
    if (!bag.queue.length) {
        bag.queue = shuffleIndices(MOTIVATIONAL_QUOTES.length, bag.lastIndex);
    }
    saveQuoteBagState(bag);
    return MOTIVATIONAL_QUOTES[nextIdx];
}

function renderQuote() {
    const textEl = document.getElementById('dailyQuoteText');
    const authorEl = document.getElementById('dailyQuoteAuthor');
    if (textEl) textEl.textContent = `"${currentDisplayedQuote.text}"`;
    if (authorEl) authorEl.textContent = currentDisplayedQuote.author;
}

function nextQuote() {
    currentDisplayedQuote = pickNextNonRepeatingQuote();
    renderQuote();
}

function initHeaderAndQuote() {
    const now = new Date();
    const labelEl = document.getElementById('currentDateLabel');
    if (labelEl) {
        try {
            labelEl.textContent = now.toLocaleDateString('es-ES', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
        } catch (_) {
            labelEl.textContent = now.toISOString().slice(0, 10);
        }
    }
    currentDisplayedQuote = pickNextNonRepeatingQuote();
    renderQuote();
}

function switchTab(tabName, shouldScroll = false) {
    const tabs = ['ingresos', 'gastos', 'inversiones', 'ahorro', 'metas'];
    const activeColors = {
        ingresos: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
        gastos: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
        inversiones: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
        ahorro: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
        metas: 'bg-violet-500/15 text-violet-300 border-violet-500/35'
    };

    tabs.forEach(t => {
        const panel = document.getElementById(`panel-${t}`);
        const btn = document.getElementById(`tab-${t}`);
        const isActive = t === tabName;
        if (panel) panel.classList.toggle('hidden', !isActive);

        if (btn) {
            const baseClasses = t === 'metas'
                ? 'col-span-2 sm:col-span-1 flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer border'
                : 'flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer border';

            if (isActive) {
                btn.className = `${baseClasses} ${activeColors[t]}`;
            } else {
                btn.className = `${baseClasses} text-slate-400 hover:text-white border-transparent`;
            }
        }
    });

    if (tabName === 'metas') {
        syncGoalFormDrawerUI();
        renderGoalDraftRows();
        renderGoalsList();
    }

    safeRenderIcons();

    if (shouldScroll) {
        const targetPanel = document.getElementById(`panel-${tabName}`) || document.getElementById('mainNavBar');
        if (targetPanel) {
            requestAnimationFrame(() => {
                targetPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
        }
    }
}

// ==========================================
// BROKERS Y COMISIONES DE RETIRO POR VÍA
// ==========================================
const BROKER_PROFILES = [
    { id: 'sin_comision', name: 'Sin comisión', buyPct: 0.00, buyFixedUsd: 0.00, sellPct: 0.00, sellFixedUsd: 0.00, withdrawPct: 0.00, withdrawFixedUsd: 0.00 },
    { id: 'hapi', name: 'Hapi', buyPct: 0.00, buyFixedUsd: 0.10, sellPct: 0.00206, sellFixedUsd: 0.10, withdrawPct: 0.00, withdrawFixedUsd: 5.99 },
    { id: 'gbm', name: 'GBM+', buyPct: 0.25, buyFixedUsd: 0.00, sellPct: 0.250206, sellFixedUsd: 0.00, withdrawPct: 0.00, withdrawFixedUsd: 0.00 },
    { id: 'bursanet', name: 'Bursanet', buyPct: 0.25, buyFixedUsd: 0.00, sellPct: 0.250206, sellFixedUsd: 0.00, withdrawPct: 0.00, withdrawFixedUsd: 0.00 },
    { id: 'fintual', name: 'Fintual', buyPct: 0.00, buyFixedUsd: 0.00, sellPct: 0.00206, sellFixedUsd: 0.00, withdrawPct: 0.00, withdrawFixedUsd: 0.00 },
    { id: 'charles_schwab', name: 'Charles Schwab', buyPct: 0.00, buyFixedUsd: 0.00, sellPct: 0.00206, sellFixedUsd: 0.00, withdrawPct: 0.00, withdrawFixedUsd: 0.00 },
    { id: 'fidelity', name: 'Fidelity', buyPct: 0.00, buyFixedUsd: 0.00, sellPct: 0.00206, sellFixedUsd: 0.00, withdrawPct: 0.00, withdrawFixedUsd: 0.00 },
    { id: 'robinhood', name: 'Robinhood', buyPct: 0.00, buyFixedUsd: 0.00, sellPct: 0.00206, sellFixedUsd: 0.00, withdrawPct: 0.00, withdrawFixedUsd: 0.00 },
    { id: 'ibkr', name: 'Interactive Brokers', buyPct: 0.05, buyFixedUsd: 0.35, sellPct: 0.050206, sellFixedUsd: 0.35, withdrawPct: 0.00, withdrawFixedUsd: 0.00 },
    { id: 'binance', name: 'Binance', buyPct: 0.10, buyFixedUsd: 0.00, sellPct: 0.10, sellFixedUsd: 0.00, withdrawPct: 0.00, withdrawFixedUsd: 0.00 },
    { id: 'bitso', name: 'Bitso', buyPct: 0.65, buyFixedUsd: 0.00, sellPct: 0.65, sellFixedUsd: 0.00, withdrawPct: 0.00, withdrawFixedUsd: 0.00 },
    { id: 'coinbase', name: 'Coinbase', buyPct: 0.60, buyFixedUsd: 0.00, sellPct: 0.60, sellFixedUsd: 0.00, withdrawPct: 0.00, withdrawFixedUsd: 0.00 },
    { id: 'kraken', name: 'Kraken', buyPct: 0.26, buyFixedUsd: 0.00, sellPct: 0.26, sellFixedUsd: 0.00, withdrawPct: 0.00, withdrawFixedUsd: 0.00 }
];

const BROKER_PAYMENT_METHODS = [
    { id: 'tarjeta', label: 'Tarjeta' },
    { id: 'transferencia', label: 'Transferencia' },
    { id: 'airtm', label: 'Airtm' },
    { id: 'bac', label: 'BAC' },
    { id: 'comision_editable', label: 'Comisión editable' }
];

const WITHDRAW_CHANNEL_INFO = {
    bancaria: { label: 'Bancaria', hint: 'Fija $5.00 + 0.5%' },
    airtm: { label: 'Airtm', hint: 'Mín. $2.99 o 1.0%' },
    swift: { label: 'SWIFT', hint: 'Fija $25.00 + 0.25%' },
    transferencia: { label: 'Transferencia', hint: 'Fija $1.50 + 0.2%' },
    comision_editable: { label: 'Comisión editable', hint: 'Define tu comisión manualmente' }
};

function ensureEditableOptionInSelect(selectId) {
    const sel = document.getElementById(selectId);
    if (!sel) return;
    const exists = Array.from(sel.options).some(o =>
        ['comision_editable', 'editable'].includes(String(o.value || '').toLowerCase())
    );
    if (!exists) {
        const opt = document.createElement('option');
        opt.value = 'comision_editable';
        opt.textContent = 'Comisión editable';
        sel.appendChild(opt);
    }
}

function calculateWithdrawChannelCommission(grossNative, channelId) {
    if (!(grossNative > 0)) return 0;
    const fxRate = getUsdToActiveCurrencyRate();
    switch ((channelId || '').toLowerCase()) {
        case 'bancaria':
            return (5.00 * fxRate) + (grossNative * 0.005);
        case 'airtm':
            return Math.max(2.99 * fxRate, grossNative * 0.01);
        case 'swift':
            return (25.00 * fxRate) + (grossNative * 0.0025);
        case 'transferencia':
            return (1.50 * fxRate) + (grossNative * 0.002);
        case 'comision_editable':
        case 'editable':
        default:
            return 0;
    }
}

function populateWithdrawAssetSelect() {
    const sel = document.getElementById('withdrawAssetSelect');
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = '';

    const cashOpt = document.createElement('option');
    cashOpt.value = '__CASH__';
    cashOpt.textContent = 'Efectivo Disponible';
    sel.appendChild(cashOpt);

    state.assets.forEach(a => {
        if ((Number(a.quantity) || 0) > 0 || a.symbol === prev) {
            const opt = document.createElement('option');
            opt.value = a.symbol;
            opt.textContent = `${a.symbol} — ${a.name} (${formatUnits(a.quantity)} ${a.ticker})`;
            sel.appendChild(opt);
        }
    });

    if (prev && Array.from(sel.options).some(o => o.value === prev)) {
        sel.value = prev;
    } else {
        sel.value = '__CASH__';
    }
}

function populateBrokerSelect(preferredId = 'hapi') {
    const tradeSel = document.getElementById('tradeBrokerPreset');
    const fundsSel = document.getElementById('fundsBrokerSelect');

    [tradeSel, fundsSel].forEach(sel => {
        if (!sel) return;
        const prev = sel.value || preferredId;
        sel.innerHTML = '';
        BROKER_PROFILES.forEach(b => {
            const opt = document.createElement('option');
            opt.value = b.id;
            opt.textContent = b.name;
            sel.appendChild(opt);
        });
        sel.value = BROKER_PROFILES.some(b => b.id === prev) ? prev : 'hapi';
    });

    populateMethodSelect('tradeMethodSelect', 'tarjeta');
    populateMethodSelect('fundsMethodSelect', 'tarjeta');
}

function populateMethodSelect(selectId, defaultMethod = 'tarjeta') {
    const sel = document.getElementById(selectId);
    if (!sel) return;
    const prev = sel.value || defaultMethod;
    sel.innerHTML = '';
    BROKER_PAYMENT_METHODS.forEach(m => {
        const opt = document.createElement('option');
        opt.value = m.id;
        opt.textContent = m.label;
        sel.appendChild(opt);
    });
    sel.value = BROKER_PAYMENT_METHODS.some(m => m.id === prev) ? prev : defaultMethod;
    toggleEditableCommissionContainer(selectId === 'fundsMethodSelect' ? 'funds' : 'trade');
}

function onBrokerSelectionChange(context) {
    toggleEditableCommissionContainer(context);
    if (context === 'funds') {
        const rawAmt = parseFloat(document.getElementById('fundsAmountInput')?.value) || 0;
        const buyPrice = parseFloat(document.getElementById('fundsBuyPriceInput')?.value) || 0;
        const gross = fundsInputMode === 'usd' ? rawAmt : rawAmt * buyPrice;
        syncFeeInputToDefault('funds', gross);
        updateFundsModalPreview();
    } else {
        const rawVal = parseFloat(document.getElementById('tradeInputAmount')?.value) || 0;
        const asset = getActiveTradeAsset();
        const price = getEffectiveSellPriceNative(asset);
        const gross = tradeUnitMode === 'usd' ? rawVal : rawVal * price;
        syncFeeInputToDefault('trade', gross);
        recalculateTradePreview();
    }
}

function onMethodSelectionChange(contextOrValue) {
    if (contextOrValue === 'funds' || contextOrValue === 'trade') {
        onBrokerSelectionChange(contextOrValue);
        return;
    }
    toggleEditableCommissionContainer('funds');
    toggleEditableCommissionContainer('trade');
    onBrokerSelectionChange('funds');
    onBrokerSelectionChange('trade');
}

function onWithdrawChannelChange() {
    ensureEditableOptionInSelect('withdrawChannelSelect');
    toggleEditableCommissionContainer('withdraw');
    const gross = Math.max(0, parseFloat(document.getElementById('tradeInputAmount')?.value) || 0);
    syncFeeInputToDefault('withdraw', gross);
    recalculateTradePreview();
}

window.onWithdrawChannelChange = onWithdrawChannelChange;
window.onMethodSelectionChange = onMethodSelectionChange;
window.onBrokerSelectionChange = onBrokerSelectionChange;

function calculateBrokerMethodFee(grossNative, brokerId, methodId, side = 'buy') {
    if (!(grossNative > 0)) return 0;
    if (brokerId === 'sin_comision') return 0;
    const mKey = String(methodId || '').toLowerCase();
    if (mKey === 'comision_editable' || mKey === 'editable') return 0;

    const fxRate = getUsdToActiveCurrencyRate();
    const profile = BROKER_PROFILES.find(b => b.id === brokerId) || BROKER_PROFILES[1];

    if (side === 'withdraw') {
        const wPct = Number(profile.withdrawPct) || 0;
        const wFixedNative = (Number(profile.withdrawFixedUsd) || 0) * fxRate;
        let methodExtra = 0;
        if (mKey === 'transferencia') {
            methodExtra = (brokerId === 'hapi' ? 20.00 : 10.00) * fxRate;
        } else if (mKey === 'airtm') {
            methodExtra = Math.max(4.99 * fxRate, grossNative * 0.01);
        } else if (mKey === 'tarjeta') {
            methodExtra = grossNative * 0.005;
        }
        return (grossNative * (wPct / 100)) + wFixedNative + methodExtra;
    }

    if (side === 'sell') {
        const sPct = Number(profile.sellPct) || 0;
        const sFixedNative = (Number(profile.sellFixedUsd) || 0) * fxRate;
        let methodExtra = 0;
        if (mKey === 'tarjeta') {
            methodExtra = grossNative * 0.005;
        } else if (mKey === 'airtm') {
            methodExtra = Math.max(2.99 * fxRate, grossNative * 0.0065);
        } else if (mKey === 'transferencia') {
            methodExtra = 1.50 * fxRate;
        }
        return (grossNative * (sPct / 100)) + sFixedNative + methodExtra;
    }

    const bPct = Number(profile.buyPct) || 0;
    const bFixedNative = (Number(profile.buyFixedUsd) || 0) * fxRate;
    let methodExtra = 0;
    if (mKey === 'tarjeta') {
        methodExtra = grossNative <= (80 * fxRate) ? (2.99 * fxRate) : grossNative * 0.0385;
    } else if (mKey === 'airtm') {
        methodExtra = Math.max(2.99 * fxRate, grossNative * 0.0065);
    }
    return (grossNative * (bPct / 100)) + bFixedNative + methodExtra;
}

// ==========================================
// AGREGAR FONDOS & IMPORTAR PORTAFOLIO
// ==========================================
function openAddFundsModal() {
    const fb = document.getElementById('fundsModalFeedback');
    if (fb) fb.classList.add('hidden');

    isSavingAddedFunds = false;
    const saveBtn = document.getElementById('btnSaveAddedFunds');
    if (saveBtn) saveBtn.disabled = false;

    fundsInputMode = 'usd';
    setFundsInputMode('usd');
    const currentSelected = document.getElementById('tradeAssetSelect')?.value || 'SPY';
    populateAssetSelectElement('fundsAssetSelect', currentSelected);
    populateBrokerSelect('hapi');

    document.getElementById('fundsSearchInput').value = '';
    document.getElementById('fundsSearchResults').classList.add('hidden');
    document.getElementById('fundsAmountInput').value = '';
    document.getElementById('fundsBuyPriceInput').value = '';
    const feeInp = document.getElementById('fundsCustomFeeInput');
    if (feeInp) feeInp.value = '';

    toggleEditableCommissionContainer('funds');
    onFundsAssetSelectChange(document.getElementById('fundsAssetSelect').value);

    const m = document.getElementById('addFundsModal');
    m.classList.remove('hidden');
    m.classList.add('flex');
    safeRenderIcons();
}

function closeAddFundsModal() {
    isSavingAddedFunds = false;
    const saveBtn = document.getElementById('btnSaveAddedFunds');
    if (saveBtn) saveBtn.disabled = false;

    const m = document.getElementById('addFundsModal');
    m.classList.add('hidden');
    m.classList.remove('flex');
}

function setFundsInputMode(mode) {
    fundsInputMode = mode;
    const btnUsd = document.getElementById('btnFundsModeUsd');
    const btnUnits = document.getElementById('btnFundsModeUnits');
    const lbl = document.getElementById('fundsAmountLabel');
    const calcLbl = document.getElementById('fundsCalculatedLabel');

    if (mode === 'usd') {
        btnUsd.className = 'text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/35 cursor-pointer';
        btnUnits.className = 'text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 cursor-pointer';
        lbl.textContent = `Monto (${getActiveCurrencyCode()})`;
        calcLbl.textContent = 'Unidades / Monedas a agregar:';
    } else {
        btnUnits.className = 'text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/35 cursor-pointer';
        btnUsd.className = 'text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 cursor-pointer';
        lbl.textContent = 'Monedas / Acciones';
        calcLbl.textContent = `Monto total de compra (${getActiveCurrencyCode()}):`;
    }
    updateFundsModalPreview();
}

function buildCustomTickerCandidate(rawQuery) {
    const cleanSym = String(rawQuery || '').trim().toUpperCase().replace(/[^A-Z0-9.\-]/g, '');
    if (!cleanSym || cleanSym.includes('_')) return null;
    return {
        symbol: cleanSym,
        ticker: cleanSym,
        name: `${cleanSym} (Ticker en vivo)`,
        kind: 'stock',
        category: 'sp500',
        assetClass: 'acciones',
        usdPrice: 0,
        isCustomCandidate: true
    };
}

async function resolveLiveExternalTickerCandidate(rawQuery) {
    const cleanSym = String(rawQuery || '').trim().toUpperCase().replace(/[^A-Z0-9.\-]/g, '');
    if (!cleanSym || cleanSym.includes('_')) return null;

    const existing = state.assets.find(a =>
        a.symbol.toUpperCase() === cleanSym || a.ticker.toUpperCase() === cleanSym
    );
    if (existing) {
        await fetchExactMarketPrice(existing);
        return {
            symbol: existing.symbol,
            ticker: existing.ticker,
            name: existing.name,
            kind: existing.kind,
            category: existing.category,
            assetClass: inferAssetClass(existing),
            usdPrice: Number(existing.usdPrice) || 0
        };
    }

    try {
        const ySearch = await fetchProxiedJson(
            `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(cleanSym)}&quotesCount=5&newsCount=0`,
            3800
        );
        const quotes = Array.isArray(ySearch?.quotes) ? ySearch.quotes : [];
        const match = quotes.find(q =>
            q && q.symbol && !String(q.symbol).includes('_') && ['EQUITY', 'ETF', 'CRYPTOCURRENCY', 'INDEX', 'MUTUALFUND'].includes(q.quoteType)
        );
        if (match) {
            const sym = String(match.symbol).toUpperCase();
            const isCrypto = match.quoteType === 'CRYPTOCURRENCY';
            const isEtf = match.quoteType === 'ETF';
            const tempAsset = {
                symbol: sym,
                ticker: isCrypto ? normalizeCryptoBaseSymbol(sym) : sym,
                name: match.longname || match.shortname || sym,
                kind: isCrypto ? 'crypto' : 'stock',
                category: isCrypto ? 'crypto' : (isEtf ? 'sp500' : 'sp500'),
                assetClass: isCrypto ? 'crypto' : (isEtf ? 'etf' : 'acciones'),
                usdPrice: 0
            };
            await fetchExactMarketPrice(tempAsset);
            return tempAsset;
        }
    } catch (_) {}

    const directStockAsset = {
        symbol: cleanSym,
        ticker: cleanSym,
        name: `${cleanSym} (Cotización en vivo)`,
        kind: 'stock',
        category: 'sp500',
        assetClass: 'acciones',
        usdPrice: 0
    };
    const foundStock = await fetchExactMarketPrice(directStockAsset);
    if (foundStock && Number(directStockAsset.usdPrice) > 0) {
        return directStockAsset;
    }

    const cryptoCand = await resolveDynamicCoinGeckoId(cleanSym);
    if (cryptoCand && Number(cryptoCand.usdPrice) > 0) {
        return cryptoCand;
    }

    return directStockAsset;
}

let fundsSearchDebounce = null;
function onFundsSearchInput() {
    const q = document.getElementById('fundsSearchInput').value.trim();
    const resBox = document.getElementById('fundsSearchResults');
    if (!q) {
        resBox.classList.add('hidden');
        resBox.innerHTML = '';
        return;
    }

    clearTimeout(fundsSearchDebounce);
    fundsSearchDebounce = setTimeout(async () => {
        const candidates = await searchRealCandidates(q);
        const currentQ = document.getElementById('fundsSearchInput').value.trim();
        if (currentQ !== q) return;

        let listToRender = candidates;
        if (listToRender.length === 0) {
            const liveCand = await resolveLiveExternalTickerCandidate(q);
            listToRender = liveCand ? [liveCand] : [buildCustomTickerCandidate(q)].filter(Boolean);
        }

        resBox.innerHTML = '';
        listToRender.forEach(cand => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-900 transition cursor-pointer';
            const liveNative = (Number(cand.usdPrice) || 0) * getUsdToActiveCurrencyRate();
            btn.innerHTML = `
                <div class="min-w-0">
                    <span class="text-xs font-extrabold text-white">${escapeHTML(cand.symbol)}</span>
                    <span class="text-xs text-slate-300 ml-1.5 truncate">${escapeHTML(cand.name)}</span>
                </div>
                <span class="text-[11px] font-bold text-emerald-400 shrink-0">${liveNative > 0 ? formatMoney(liveNative, liveNative < 10 ? 4 : 2) : '+ En vivo'}</span>
            `;
            btn.onclick = async () => {
                const added = await ensureAssetInCatalog(cand);
                populateAssetSelectElement('fundsAssetSelect', added.symbol);
                await onFundsAssetSelectChange(added.symbol);
                resBox.classList.add('hidden');
                document.getElementById('fundsSearchInput').value = `${added.symbol} — ${added.name}`;
            };
            resBox.appendChild(btn);
        });
        resBox.classList.remove('hidden');
    }, 200);
}

async function onFundsAssetSelectChange(symbol) {
    const asset = state.assets.find(a => a.symbol === symbol);
    if (!asset) return;

    await fetchExactMarketPrice(asset);
    const nativePrice = getAssetLiveNativePrice(asset);
    document.getElementById('fundsMarketPriceDisplay').textContent = nativePrice > 0 ? formatMoney(nativePrice, nativePrice < 10 ? 4 : 2) : '$0.00';
    if (nativePrice > 0) {
        const dec = nativePrice < 0.01 ? 8 : (nativePrice < 10 ? 4 : 2);
        document.getElementById('fundsBuyPriceInput').value = nativePrice.toFixed(dec);
    } else {
        document.getElementById('fundsBuyPriceInput').value = '';
    }
    updateFundsModalPreview();
}

function updateFundsModalPreview() {
    const sym = document.getElementById('fundsAssetSelect').value;
    const asset = state.assets.find(a => a.symbol === sym);
    const rawAmt = parseFloat(document.getElementById('fundsAmountInput').value) || 0;
    const buyPrice = parseFloat(document.getElementById('fundsBuyPriceInput').value) || 0;

    const outEl = document.getElementById('fundsCalculatedValue');
    const feeEl = document.getElementById('fundsFeeDisplay');
    if (!outEl || !feeEl) return;

    if (rawAmt <= 0 || buyPrice <= 0) {
        outEl.textContent = fundsInputMode === 'usd' ? `0.00 ${asset?.ticker || ''}` : '$0.00';
        feeEl.textContent = formatMoney(0);
        return;
    }

    let grossNative = 0;
    if (fundsInputMode === 'usd') {
        grossNative = rawAmt;
        const units = rawAmt / buyPrice;
        outEl.textContent = `${formatUnits(units)} ${asset?.ticker || sym}`;
    } else {
        grossNative = rawAmt * buyPrice;
        outEl.textContent = formatMoney(grossNative);
    }

    const feeNative = computeEffectiveFeeNative('funds', grossNative);
    feeEl.textContent = formatMoney(feeNative);
}

async function saveAddedFundsToAsset() {
    if (isSavingAddedFunds) return;
    isSavingAddedFunds = true;
    const saveBtn = document.getElementById('btnSaveAddedFunds');
    if (saveBtn) saveBtn.disabled = true;

    try {
        const fb = document.getElementById('fundsModalFeedback');
        const sym = document.getElementById('fundsAssetSelect').value;
        const asset = state.assets.find(a => a.symbol === sym);
        if (!asset) return;

        const rawAmt = parseFloat(document.getElementById('fundsAmountInput').value) || 0;
        let buyPrice = parseFloat(document.getElementById('fundsBuyPriceInput').value) || 0;
        if (!(buyPrice > 0)) {
            await fetchExactMarketPrice(asset);
            buyPrice = getAssetLiveNativePrice(asset);
        }

        const brokerId = document.getElementById('fundsBrokerSelect')?.value || 'hapi';
        const methodId = document.getElementById('fundsMethodSelect')?.value || 'tarjeta';
        const brokerObj = BROKER_PROFILES.find(b => b.id === brokerId);
        const methodObj = BROKER_PAYMENT_METHODS.find(m => m.id === methodId);

        if (rawAmt <= 0 || buyPrice <= 0) {
            if (fb) {
                fb.textContent = 'Ingresa un monto/cantidad válido o espera la cotización en vivo.';
                fb.classList.remove('hidden');
            }
            return;
        }

        let addedUnits = 0;
        let grossNative = 0;
        if (fundsInputMode === 'usd') {
            grossNative = rawAmt;
            addedUnits = rawAmt / buyPrice;
        } else {
            addedUnits = rawAmt;
            grossNative = rawAmt * buyPrice;
        }

        const feeNative = Number(computeEffectiveFeeNative('funds', grossNative).toFixed(2));

        await fetchExactMarketPrice(asset);
        const fx = getUsdToActiveCurrencyRate() || 1;
        if (!(Number(asset.usdPrice) > 0)) {
            asset.usdPrice = buyPrice / fx;
        }

        const prevQty = Number(asset.quantity) || 0;
        const prevAvg = Number(asset.avgCost) || 0;
        const nextQty = prevQty + addedUnits;

        asset.avgCost = nextQty > 0 ? ((prevQty * prevAvg) + grossNative) / nextQty : buyPrice;
        asset.quantity = nextQty;
        asset.priceVerified = true;

        state.inversionesMes = Number(((Number(state.inversionesMes) || 0) + grossNative).toFixed(2));

        if (feeNative > 0) {
            const feeModeTag = feeModes.funds === 'percent' ? '%' : '$';
            state.gastos.push({
                id: 'fee-' + Date.now(),
                name: `Comisión Compra ${asset.symbol} (${brokerObj?.name || 'Broker'} - ${methodObj?.label || methodId} [${feeModeTag}])`,
                amount: feeNative,
                type: 'Variable'
            });
        }

        state.historialInversionesMes.push({
            id: 'tr-' + Date.now(),
            side: 'Compra',
            symbol: asset.symbol,
            units: addedUnits,
            grossNative,
            feeNative
        });

        saveState();
        renderAll();
        pickAssetToTrade(asset.symbol);
        closeAddFundsModal();
        showTradeStatus(`Fondos acumulados en ${asset.symbol}: +${formatUnits(addedUnits)} ${asset.ticker}${feeNative > 0 ? ` · Comisión compra ${formatMoney(feeNative)} sumada a Gastos` : ''}.`);
    } finally {
        isSavingAddedFunds = false;
        if (saveBtn) saveBtn.disabled = false;
    }
}

function openImportPortfolioModal() {
    const fb = document.getElementById('bulkPortfolioFeedback');
    if (fb) fb.classList.add('hidden');

    stagedPortfolioItems = [];
    importInputMode = 'usd';

    populateAssetSelectElement('importAssetSelect', 'SPY');
    document.getElementById('importSearchInput').value = '';
    document.getElementById('importSearchResults').classList.add('hidden');
    document.getElementById('importAmountInput').value = '';
    document.getElementById('importAvgCostInput').value = '';

    renderStagedImportList();
    expandImportAssetForm();
    onImportAssetSelectChange(document.getElementById('importAssetSelect').value);

    const m = document.getElementById('importPortfolioModal');
    if (m) {
        m.classList.remove('hidden');
        m.classList.add('flex');
    }
    safeRenderIcons();
}

function closeImportPortfolioModal() {
    const m = document.getElementById('importPortfolioModal');
    if (m) {
        m.classList.add('hidden');
        m.classList.remove('flex');
    }
}

function expandImportAssetForm() {
    const panel = document.getElementById('importAssetFormPanel');
    const addAnotherBtn = document.getElementById('btnShowImportForm');
    if (panel) panel.classList.remove('hidden');
    if (addAnotherBtn) addAnotherBtn.classList.add('hidden');
    document.getElementById('importSearchInput').value = '';
    document.getElementById('importSearchResults').classList.add('hidden');
    document.getElementById('importAmountInput').value = '';
    document.getElementById('importAvgCostInput').value = '';
    updateImportFormPreview();
    safeRenderIcons();
}

function collapseImportAssetForm() {
    const panel = document.getElementById('importAssetFormPanel');
    const addAnotherBtn = document.getElementById('btnShowImportForm');
    if (panel) panel.classList.add('hidden');
    if (addAnotherBtn) addAnotherBtn.classList.remove('hidden');
    safeRenderIcons();
}

function setImportInputMode(mode) {
    importInputMode = mode;
    const btnUsd = document.getElementById('btnImportModeUsd');
    const btnUnits = document.getElementById('btnImportModeUnits');
    const lbl = document.getElementById('importAmountLabel');

    if (mode === 'usd') {
        btnUsd.className = 'text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/35 cursor-pointer';
        btnUnits.className = 'text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 cursor-pointer';
        lbl.textContent = `Monto Invertido (${getActiveCurrencyCode()})`;
    } else {
        btnUnits.className = 'text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/35 cursor-pointer';
        btnUsd.className = 'text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 cursor-pointer';
        lbl.textContent = 'Cantidad (Acciones/Monedas)';
    }
    updateImportFormPreview();
}

let importSearchDebounce = null;
function onImportSearchInput() {
    const q = document.getElementById('importSearchInput').value.trim();
    const resBox = document.getElementById('importSearchResults');
    if (!q) {
        resBox.classList.add('hidden');
        resBox.innerHTML = '';
        return;
    }

    clearTimeout(importSearchDebounce);
    importSearchDebounce = setTimeout(async () => {
        const candidates = await searchRealCandidates(q);
        const currentQ = document.getElementById('importSearchInput').value.trim();
        if (currentQ !== q) return;

        let listToRender = candidates;
        if (listToRender.length === 0) {
            const liveCand = await resolveLiveExternalTickerCandidate(q);
            listToRender = liveCand ? [liveCand] : [buildCustomTickerCandidate(q)].filter(Boolean);
        }

        resBox.innerHTML = '';
        listToRender.forEach(cand => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-800 transition cursor-pointer';
            const liveNative = (Number(cand.usdPrice) || 0) * getUsdToActiveCurrencyRate();
            btn.innerHTML = `
                <div class="min-w-0">
                    <span class="text-xs font-extrabold text-white">${escapeHTML(cand.symbol)}</span>
                    <span class="text-xs text-slate-300 ml-1.5 truncate">${escapeHTML(cand.name)}</span>
                </div>
                <span class="text-[11px] font-bold text-emerald-400 shrink-0">${liveNative > 0 ? formatMoney(liveNative, liveNative < 10 ? 4 : 2) : '+ En vivo'}</span>
            `;
            btn.onclick = async () => {
                const added = await ensureAssetInCatalog(cand);
                populateAssetSelectElement('importAssetSelect', added.symbol);
                await onImportAssetSelectChange(added.symbol);
                resBox.classList.add('hidden');
                document.getElementById('importSearchInput').value = `${added.symbol} — ${added.name}`;
            };
            resBox.appendChild(btn);
        });
        resBox.classList.remove('hidden');
    }, 200);
}

async function onImportAssetSelectChange(symbol) {
    const asset = state.assets.find(a => a.symbol === symbol);
    if (!asset) return;

    document.getElementById('importSelectedAssetBadge').textContent = `${asset.symbol}`;
    await fetchExactMarketPrice(asset);
    const nativePrice = getAssetLiveNativePrice(asset);
    document.getElementById('importLivePriceTag').textContent = nativePrice > 0 ? formatMoney(nativePrice, nativePrice < 10 ? 4 : 2) : '$0.00';
    if (!document.getElementById('importAvgCostInput').value && nativePrice > 0) {
        const dec = nativePrice < 0.01 ? 8 : (nativePrice < 10 ? 4 : 2);
        document.getElementById('importAvgCostInput').placeholder = nativePrice.toFixed(dec);
    }
    updateImportFormPreview();
}

function updateImportFormPreview() {
    const sym = document.getElementById('importAssetSelect').value;
    const asset = state.assets.find(a => a.symbol === sym);
    const livePrice = getAssetLiveNativePrice(asset);
    const rawAmt = parseFloat(document.getElementById('importAmountInput').value) || 0;
    const customPrice = parseFloat(document.getElementById('importAvgCostInput').value);
    const unitPrice = (!isNaN(customPrice) && customPrice > 0) ? customPrice : livePrice;

    const summaryTag = document.getElementById('importCalcSummaryTag');
    if (!summaryTag) return;

    if (rawAmt <= 0 || unitPrice <= 0) {
        summaryTag.textContent = importInputMode === 'usd' ? '0.00 unid.' : '$0.00';
        return;
    }

    if (importInputMode === 'usd') {
        const units = rawAmt / unitPrice;
        summaryTag.textContent = `${formatUnits(units)} ${asset?.ticker || sym}`;
    } else {
        const val = rawAmt * unitPrice;
        summaryTag.textContent = formatMoney(val);
    }
}

function saveStagedImportAsset() {
    const fb = document.getElementById('bulkPortfolioFeedback');
    const sym = document.getElementById('importAssetSelect').value;
    const asset = state.assets.find(a => a.symbol === sym);
    if (!asset) return;

    const livePrice = getAssetLiveNativePrice(asset);
    const rawAmt = parseFloat(document.getElementById('importAmountInput').value) || 0;
    const customPrice = parseFloat(document.getElementById('importAvgCostInput').value);
    const unitCost = (!isNaN(customPrice) && customPrice > 0) ? customPrice : livePrice;

    if (rawAmt <= 0 || unitCost <= 0) {
        if (fb) {
            fb.textContent = 'Ingresa un monto/cantidad mayor a 0 y su precio de compra.';
            fb.className = 'text-xs font-semibold text-rose-400';
            fb.classList.remove('hidden');
        }
        return;
    }

    let units = 0;
    let totalNative = 0;
    if (importInputMode === 'usd') {
        totalNative = rawAmt;
        units = rawAmt / unitCost;
    } else {
        units = rawAmt;
        totalNative = rawAmt * unitCost;
    }

    const existingIdx = stagedPortfolioItems.findIndex(item => item.symbol === asset.symbol);
    if (existingIdx >= 0) {
        const prev = stagedPortfolioItems[existingIdx];
        const newQty = prev.quantity + units;
        const newTotalCost = (prev.quantity * prev.avgCost) + totalNative;
        stagedPortfolioItems[existingIdx] = {
            ...prev,
            quantity: newQty,
            avgCost: newQty > 0 ? newTotalCost / newQty : unitCost,
            totalNative: newTotalCost
        };
    } else {
        stagedPortfolioItems.push({
            symbol: asset.symbol,
            ticker: asset.ticker || asset.symbol,
            name: asset.name,
            kind: asset.kind,
            quantity: units,
            avgCost: unitCost,
            totalNative
        });
    }

    if (fb) fb.classList.add('hidden');
    renderStagedImportList();
    collapseImportAssetForm();
}

function removeStagedImportAsset(symbol) {
    stagedPortfolioItems = stagedPortfolioItems.filter(i => i.symbol !== symbol);
    renderStagedImportList();
    if (stagedPortfolioItems.length === 0) {
        expandImportAssetForm();
    }
}

function renderStagedImportList() {
    const listEl = document.getElementById('importStagingList');
    if (!listEl) return;

    if (stagedPortfolioItems.length === 0) {
        listEl.innerHTML = `<p class="text-xs text-slate-500 py-1">Completa el formulario abajo y pulsa "Guardar Activo".</p>`;
        return;
    }

    listEl.innerHTML = '';
    stagedPortfolioItems.forEach(item => {
        const row = document.createElement('div');
        row.className = 'flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-emerald-500/35';
        row.innerHTML = `
            <div class="min-w-0">
                <span class="text-xs font-extrabold text-white">${escapeHTML(item.symbol)}</span>
                <span class="text-[11px] text-slate-400 ml-1.5">${formatUnits(item.quantity)} ${escapeHTML(item.ticker)}</span>
            </div>
            <div class="flex items-center gap-2.5 shrink-0">
                <span class="text-xs font-extrabold text-emerald-400">${formatMoney(item.totalNative)}</span>
                <button type="button" onclick="removeStagedImportAsset('${escapeHTML(item.symbol)}')" title="Quitar" class="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 cursor-pointer">
                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                </button>
            </div>
        `;
        listEl.appendChild(row);
    });
    safeRenderIcons();
}

async function commitStagedPortfolio() {
    const fb = document.getElementById('bulkPortfolioFeedback');
    const replaceExisting = Boolean(document.getElementById('bulkPortfolioReplaceExisting')?.checked);

    const pendingAmt = parseFloat(document.getElementById('importAmountInput')?.value) || 0;
    const formVisible = !document.getElementById('importAssetFormPanel')?.classList.contains('hidden');
    if (formVisible && pendingAmt > 0) {
        saveStagedImportAsset();
    }

    if (!stagedPortfolioItems.length) {
        if (fb) {
            fb.textContent = 'Agrega al menos un activo y pulsa "Guardar Activo" antes de confirmar.';
            fb.className = 'text-xs font-semibold text-rose-400';
            fb.classList.remove('hidden');
        }
        return;
    }

    for (const item of stagedPortfolioItems) {
        let asset = state.assets.find(a => a.symbol === item.symbol);
        if (!asset) {
            const fx = getUsdToActiveCurrencyRate() || 1;
            asset = {
                symbol: item.symbol,
                ticker: item.ticker,
                name: item.name,
                kind: item.kind || 'stock',
                category: item.kind === 'crypto' ? 'crypto' : 'sp500',
                assetClass: item.kind === 'crypto' ? 'crypto' : 'acciones',
                quantity: 0,
                avgCost: 0,
                usdPrice: item.avgCost / fx,
                priceVerified: true
            };
            state.assets.unshift(asset);
        }

        await fetchExactMarketPrice(asset);
        if (!(Number(asset.usdPrice) > 0)) {
            const fx = getUsdToActiveCurrencyRate() || 1;
            asset.usdPrice = item.avgCost / fx;
            asset.priceVerified = true;
        }

        const prevQty = replaceExisting ? 0 : (Number(asset.quantity) || 0);
        const prevAvg = replaceExisting ? 0 : (Number(asset.avgCost) || 0);
        const nextQty = prevQty + item.quantity;

        if (nextQty > 0) {
            asset.avgCost = ((prevQty * prevAvg) + (item.quantity * item.avgCost)) / nextQty;
        }
        asset.quantity = nextQty;
    }

    state.lastMarketSync = new Date().toLocaleTimeString('es-ES', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });
    saveState();
    renderAll();

    const count = stagedPortfolioItems.length;
    stagedPortfolioItems = [];
    closeImportPortfolioModal();
    showTradeStatus(`Portafolio importado: ${count} activo(s) actualizado(s) sin afectar la liquidez del mes.`);
}

function populateAssetSelectElement(selectId, preferredSymbol = 'SPY') {
    const sel = document.getElementById(selectId);
    if (!sel) return;
    sel.innerHTML = '';
    const subset = [];
    const seen = new Set();

    state.assets.forEach(a => {
        if ((Number(a.quantity) || 0) > 0 || a.symbol === preferredSymbol) {
            if (!seen.has(a.symbol)) {
                seen.add(a.symbol);
                subset.push(a);
            }
        }
    });

    state.assets.forEach(a => {
        if (!seen.has(a.symbol)) {
            seen.add(a.symbol);
            subset.push(a);
        }
    });

    subset.forEach(a => {
        const opt = document.createElement('option');
        opt.value = a.symbol;
        opt.textContent = `${a.symbol} — ${a.name}`;
        sel.appendChild(opt);
    });
    sel.value = subset.some(a => a.symbol === preferredSymbol) ? preferredSymbol : (subset[0]?.symbol || '');
}

async function ensureAssetInCatalog(candidate) {
    if (!candidate || !candidate.symbol || String(candidate.symbol).includes('_')) return null;
    let existing = state.assets.find(a => a.symbol.toUpperCase() === candidate.symbol.toUpperCase());
    if (existing) {
        await fetchExactMarketPrice(existing);
        return existing;
    }

    const newAsset = {
        symbol: candidate.symbol,
        ticker: candidate.ticker || candidate.symbol.replace(/(-USD|USD)$/i, ''),
        name: candidate.name || candidate.symbol,
        kind: candidate.kind || 'stock',
        category: candidate.category || (candidate.kind === 'crypto' ? 'crypto' : 'sp500'),
        assetClass: candidate.kind === 'crypto' ? 'crypto' : (candidate.assetClass || 'acciones'),
        quantity: 0,
        avgCost: 0,
        usdPrice: Number(candidate.usdPrice) || 0,
        priceVerified: false
    };

    await fetchExactMarketPrice(newAsset);
    state.assets.unshift(newAsset);
    saveState();
    return newAsset;
}

// ==========================================
// INGRESOS Y GASTOS
// ==========================================
function openEditSalaryModal() {
    document.getElementById('modalSalaryInput').value = state.salarioFijo || '';
    const m = document.getElementById('editSalaryModal');
    m.classList.remove('hidden');
    m.classList.add('flex');
}

function closeEditSalaryModal() {
    const m = document.getElementById('editSalaryModal');
    m.classList.add('hidden');
    m.classList.remove('flex');
}

function saveEditedSalary() {
    const val = parseFloat(document.getElementById('modalSalaryInput').value);
    if (!isNaN(val) && val >= 0) {
        state.salarioFijo = val;
        saveState();
        renderAll();
    }
    closeEditSalaryModal();
}

function addExtraIncome(e) {
    e.preventDefault();
    const nameEl = document.getElementById('extraIncomeName');
    const amtEl = document.getElementById('extraIncomeAmount');
    const name = nameEl.value.trim();
    const amount = parseFloat(amtEl.value);
    if (!name || isNaN(amount) || amount <= 0) return;

    state.ingresosExtras.push({
        id: 'inc-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        name,
        amount
    });
    nameEl.value = '';
    amtEl.value = '';
    saveState();
    renderAll();
}

function deleteExtraIncome(id) {
    state.ingresosExtras = state.ingresosExtras.filter(i => i.id !== id);
    saveState();
    renderAll();
}

function addExpense(e) {
    e.preventDefault();
    const nameEl = document.getElementById('newExpenseName');
    const amtEl = document.getElementById('newExpenseAmount');
    const typeEl = document.getElementById('newExpenseType');
    const name = nameEl.value.trim();
    const amount = parseFloat(amtEl.value);
    if (!name || isNaN(amount) || amount <= 0) return;

    state.gastos.push({
        id: 'exp-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        name,
        amount,
        type: typeEl.value
    });

    nameEl.value = '';
    amtEl.value = '';
    saveState();
    renderAll();
}

function openEditExpenseModal(id) {
    const item = state.gastos.find(g => g.id === id);
    if (!item) return;
    document.getElementById('editExpenseId').value = item.id;
    document.getElementById('editExpenseNameInput').value = item.name;
    document.getElementById('editExpenseAmountInput').value = item.amount;
    document.getElementById('editExpenseTypeInput').value = item.type || 'Fijo';

    const m = document.getElementById('editExpenseModal');
    m.classList.remove('hidden');
    m.classList.add('flex');
}

function closeEditExpenseModal() {
    const m = document.getElementById('editExpenseModal');
    m.classList.add('hidden');
    m.classList.remove('flex');
}

function saveEditedExpense() {
    const id = document.getElementById('editExpenseId').value;
    const name = document.getElementById('editExpenseNameInput').value.trim();
    const amount = parseFloat(document.getElementById('editExpenseAmountInput').value);
    const type = document.getElementById('editExpenseTypeInput').value;

    const item = state.gastos.find(g => g.id === id);
    if (item && name && !isNaN(amount) && amount >= 0) {
        item.name = name;
        item.amount = amount;
        item.type = type;
        saveState();
        renderAll();
    }
    closeEditExpenseModal();
}

function deleteExpense(id) {
    state.gastos = state.gastos.filter(g => g.id !== id);
    saveState();
    renderAll();
}

// ==========================================
// MERCADO EN VIVO (CON RESPALDOS PROXY CORS)
// ==========================================
function normalizeCryptoBaseSymbol(symbol) {
    return String(symbol || '').trim().toUpperCase().replace(/(-USD|USD|USDT)$/i, '');
}

async function fetchJsonWithTimeout(url, timeoutMs = 4500) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
        const res = await fetch(url, { signal: ctrl.signal });
        clearTimeout(timer);
        if (!res.ok) return null;
        return await res.json();
    } catch (_) {
        clearTimeout(timer);
        return null;
    }
}

async function fetchTextWithTimeout(url, timeoutMs = 4500) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
        const res = await fetch(url, { signal: ctrl.signal });
        clearTimeout(timer);
        if (!res.ok) return null;
        return await res.text();
    } catch (_) {
        clearTimeout(timer);
        return null;
    }
}

async function fetchProxiedJson(targetUrl, timeoutMs = 4500) {
    const direct = await fetchJsonWithTimeout(targetUrl, timeoutMs);
    if (direct) return direct;

    const aoData = await fetchJsonWithTimeout(
        `https://api.allorigins.win/get?url=${encodeURIComponent(targetUrl)}`,
        timeoutMs
    );
    if (aoData && typeof aoData.contents === 'string') {
        try {
            return JSON.parse(aoData.contents);
        } catch (_) {}
    }
    return null;
}

async function fetchProxiedText(targetUrl, timeoutMs = 4500) {
    const direct = await fetchTextWithTimeout(targetUrl, timeoutMs);
    if (direct) return direct;

    const aoData = await fetchJsonWithTimeout(
        `https://api.allorigins.win/get?url=${encodeURIComponent(targetUrl)}`,
        timeoutMs
    );
    if (aoData && typeof aoData.contents === 'string') {
        return aoData.contents;
    }
    return null;
}

async function resolveDynamicCoinGeckoId(queryText) {
    const q = String(queryText || '').trim();
    if (!q) return null;
    const base = normalizeCryptoBaseSymbol(q);

    const knownStockOrEtf = state.assets.some(a =>
        a.kind === 'stock' && (a.symbol.toUpperCase() === q.toUpperCase() || a.ticker.toUpperCase() === q.toUpperCase())
    );
    if (knownStockOrEtf) return null;

    const searchData = await fetchJsonWithTimeout(
        `https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(q)}`,
        3500
    );
    const coins = Array.isArray(searchData?.coins) ? searchData.coins : [];
    if (!coins.length) return null;

    const exactMatch = coins.find(c =>
        String(c.symbol || '').toUpperCase() === base ||
        String(c.name || '').toLowerCase() === q.toLowerCase()
    ) || coins[0];
    if (!exactMatch?.id) return null;

    const sym = String(exactMatch.symbol || base).toUpperCase();
    pwaDiscoveredCoinIds[sym] = exactMatch.id;

    const priceData = await fetchJsonWithTimeout(
        `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(exactMatch.id)}&vs_currencies=usd`,
        3500
    );
    const liveUsd = Number(priceData?.[exactMatch.id]?.usd);
    if (liveUsd > 0) {
        pwaUsdPriceCache[sym] = liveUsd;
        pwaUsdPriceCache[`${sym}USD`] = liveUsd;
    }

    return {
        symbol: `${sym}USD`,
        ticker: sym,
        name: `${exactMatch.name || sym} (${sym})`,
        kind: 'crypto',
        category: 'crypto',
        assetClass: 'crypto',
        usdPrice: liveUsd > 0 ? liveUsd : 0
    };
}

async function searchRealCandidates(rawQuery) {
    const q = String(rawQuery || '').trim();
    if (!q) return [];

    const results = [];
    const seen = new Set();

    function pushCandidate(cand) {
        if (!cand || !cand.symbol || String(cand.symbol).includes('_') || seen.has(cand.symbol)) return;
        seen.add(cand.symbol);
        results.push(cand);
    }

    const qLower = q.toLowerCase();

    const matchingStocksOrEtfs = state.assets
        .filter(a => a.kind === 'stock' && (
            a.symbol.toLowerCase().includes(qLower) ||
            a.ticker.toLowerCase().includes(qLower) ||
            a.name.toLowerCase().includes(qLower)
        ))
        .sort((a, b) => {
            const aExact = a.ticker.toLowerCase() === qLower || a.symbol.toLowerCase() === qLower ? 0 : 1;
            const bExact = b.ticker.toLowerCase() === qLower || b.symbol.toLowerCase() === qLower ? 0 : 1;
            return aExact - bExact;
        });

    matchingStocksOrEtfs.forEach(a => {
        pushCandidate({
            symbol: a.symbol,
            ticker: a.ticker,
            name: a.name,
            kind: a.kind,
            category: a.category,
            assetClass: inferAssetClass(a),
            usdPrice: a.usdPrice
        });
    });

    try {
        const yData = await fetchProxiedJson(
            `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=6&newsCount=0`,
            3500
        );
        const quotes = Array.isArray(yData?.quotes) ? yData.quotes : [];
        quotes
            .filter(item => item && item.symbol && !String(item.symbol).includes('_') && ['EQUITY', 'ETF', 'CRYPTOCURRENCY'].includes(item.quoteType))
            .forEach(item => {
                const rawSym = String(item.symbol).toUpperCase();
                const displayName = item.longname || item.shortname || rawSym;
                const isCrypto = item.quoteType === 'CRYPTOCURRENCY';
                const isEtf = item.quoteType === 'ETF';

                pushCandidate({
                    symbol: rawSym,
                    ticker: isCrypto ? normalizeCryptoBaseSymbol(rawSym) : rawSym,
                    name: displayName,
                    kind: isCrypto ? 'crypto' : 'stock',
                    category: isCrypto ? 'crypto' : (isEtf ? 'sp500' : 'sp500'),
                    assetClass: isCrypto ? 'crypto' : (isEtf ? 'etf' : 'acciones')
                });
            });
    } catch (_) {}

    state.assets
        .filter(a => a.kind === 'crypto' && (
            a.symbol.toLowerCase().includes(qLower) ||
            a.ticker.toLowerCase().includes(qLower) ||
            a.name.toLowerCase().includes(qLower)
        ))
        .forEach(a => {
            pushCandidate({
                symbol: a.symbol,
                ticker: a.ticker,
                name: a.name,
                kind: a.kind,
                category: a.category,
                assetClass: 'crypto',
                usdPrice: a.usdPrice
            });
        });

    if (results.length < 3) {
        const dynamicCrypto = await resolveDynamicCoinGeckoId(q);
        if (dynamicCrypto) {
            pushCandidate(dynamicCrypto);
        }
    }

    return results.slice(0, 8);
}

async function fetchBatchedCoinGeckoMarkets(assetsList) {
    const idSet = new Set(TOP_CRYPTOS_CATALOG.map(c => c.id));
    assetsList.forEach(a => {
        if (a.kind === 'crypto' || a.category === 'crypto') {
            const base = normalizeCryptoBaseSymbol(a.symbol);
            const knownId = pwaDiscoveredCoinIds[base];
            if (knownId) idSet.add(knownId);
        }
    });

    const idsParam = Array.from(idSet).filter(Boolean).join(',');
    if (!idsParam) return false;

    const url = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${encodeURIComponent(idsParam)}&per_page=100&page=1&sparkline=false`;
    const data = await fetchJsonWithTimeout(url, 5500);
    if (!Array.isArray(data) || data.length === 0) return false;

    let anyUpdated = false;
    data.forEach(coin => {
        const baseSym = String(coin.symbol || '').toUpperCase();
        const priceUsd = Number(coin.current_price);
        if (baseSym && priceUsd > 0) {
            pwaDiscoveredCoinIds[baseSym] = coin.id;
            pwaUsdPriceCache[baseSym] = priceUsd;
            pwaUsdPriceCache[`${baseSym}USD`] = priceUsd;
            anyUpdated = true;
        }
    });

    assetsList.forEach(a => {
        if (a.kind === 'crypto' || a.category === 'crypto') {
            const base = normalizeCryptoBaseSymbol(a.symbol);
            const updatedUsd = Number(pwaUsdPriceCache[`${base}USD`] || pwaUsdPriceCache[base]);
            if (updatedUsd > 0) {
                a.usdPrice = updatedUsd;
                a.priceVerified = true;
            }
        }
    });

    return anyUpdated;
}

async function fetchExactMarketPrice(asset) {
    if (!asset || !asset.symbol) return false;
    const symUpper = String(asset.symbol).trim().toUpperCase();
    const base = normalizeCryptoBaseSymbol(symUpper);

    if (asset.kind === 'crypto' || asset.category === 'crypto') {
        const binanceData = await fetchJsonWithTimeout(`https://api.binance.com/api/v3/ticker/price?symbol=${base}USDT`, 3500);
        if (binanceData && Number(binanceData.price) > 0) {
            const p = Number(binanceData.price);
            asset.usdPrice = p;
            asset.priceVerified = true;
            pwaUsdPriceCache[symUpper] = p;
            pwaUsdPriceCache[base] = p;
            return true;
        }

        let cgId = pwaDiscoveredCoinIds[base];
        if (!cgId) {
            const resolved = await resolveDynamicCoinGeckoId(base);
            cgId = pwaDiscoveredCoinIds[base];
            if (resolved && Number(resolved.usdPrice) > 0) {
                asset.usdPrice = Number(resolved.usdPrice);
                asset.priceVerified = true;
                return true;
            }
        }

        if (cgId) {
            const cgData = await fetchJsonWithTimeout(`https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(cgId)}&vs_currencies=usd`, 4000);
            if (cgData && cgData[cgId] && Number(cgData[cgId].usd) > 0) {
                const p = Number(cgData[cgId].usd);
                asset.usdPrice = p;
                asset.priceVerified = true;
                pwaUsdPriceCache[symUpper] = p;
                pwaUsdPriceCache[base] = p;
                return true;
            }
        }

        const cached = Number(pwaUsdPriceCache[symUpper] || pwaUsdPriceCache[base]);
        if (cached > 0) {
            asset.usdPrice = cached;
            asset.priceVerified = true;
            return true;
        }
        return false;
    }

    const yahooHosts = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com'];
    for (const host of yahooHosts) {
        const yData = await fetchProxiedJson(
            `https://${host}/v8/finance/chart/${encodeURIComponent(symUpper)}?range=1d&interval=1m`,
            3800
        );
        const price = Number(yData?.chart?.result?.[0]?.meta?.regularMarketPrice);
        if (price > 0) {
            asset.usdPrice = price;
            asset.priceVerified = true;
            pwaUsdPriceCache[symUpper] = price;
            return true;
        }
    }

    const stooqTicker = symUpper.includes('.') ? symUpper.toLowerCase() : `${symUpper.toLowerCase()}.us`;
    const stooqCsv = await fetchProxiedText(`https://stooq.com/q/l/?s=${encodeURIComponent(stooqTicker)}&f=sd2t2ohlcv&h&e=csv`, 3800);
    if (stooqCsv) {
        const lines = stooqCsv.trim().split('\n');
        if (lines.length >= 2) {
            const cols = lines[1].split(',');
            const closePrice = parseFloat(cols[6]);
            if (!isNaN(closePrice) && closePrice > 0) {
                asset.usdPrice = closePrice;
                asset.priceVerified = true;
                pwaUsdPriceCache[symUpper] = closePrice;
                return true;
            }
        }
    }

    const cached = Number(pwaUsdPriceCache[symUpper]);
    if (cached > 0) {
        asset.usdPrice = cached;
        asset.priceVerified = true;
        return true;
    }
    return false;
}

function updateMarketSyncBadge(statusText, isLive = true) {
    const label = document.getElementById('marketSyncLabel');
    const dot = document.getElementById('marketSyncDot');
    const syncInfo = document.getElementById('marketLastSyncText');
    if (label) label.textContent = statusText;
    if (dot) {
        dot.className = isLive
            ? 'w-2 h-2 rounded-full bg-emerald-400 animate-pulse'
            : 'w-2 h-2 rounded-full bg-amber-400';
    }
    if (syncInfo) {
        const curCode = getActiveCurrencyCode();
        const fxRate = getUsdToActiveCurrencyRate();
        const fxText = curCode === 'USD'
            ? 'Moneda: USD'
            : `Moneda: ${curCode} (1 USD = ${fxRate.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} ${curCode})`;
        syncInfo.textContent = state.lastMarketSync
            ? `${fxText} • Última sync: ${state.lastMarketSync} • Motor selectivo en vivo (visibles, portafolio y búsqueda).`
            : `${fxText} • Motor selectivo en vivo • Visibles, portafolio y búsqueda.`;
    }
}

async function refreshMarketPrices(showFeedback = false) {
    const icon = document.getElementById('iconRefreshMarket');
    if (icon) icon.classList.add('animate-spin');
    updateMarketSyncBadge('Sincronizando...', true);

    await refreshLiveFxRates();

    try {
        await fetchBatchedCoinGeckoMarkets(state.assets);
        await SelectiveLivePriceEngine.runNow(() => state.assets, handleSelectivePriceUpdate);

        state.lastMarketSync = new Date().toLocaleTimeString('es-ES', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });
        saveState();
        refreshComputedPanelsOnly();
        recalculateTradePreview();
        updateMarketSyncBadge(marketSyncActive ? 'Selectivo 15s' : 'Pausado', marketSyncActive);
    } catch (_) {
        updateMarketSyncBadge('Reintentando...', false);
    } finally {
        if (icon) icon.classList.remove('animate-spin');
        if (showFeedback) {
            const selSym = document.getElementById('tradeAssetSelect')?.value;
            if (selSym) pickAssetToTrade(selSym);
        }
    }
}

function startMarketAutoSync() {
    stopMarketAutoSync();
    if (!marketSyncActive) return;
    SelectiveLivePriceEngine.start(() => state.assets, handleSelectivePriceUpdate);
    marketSyncTimer = setInterval(() => {
        if (marketSyncActive && !document.hidden) {
            refreshLiveFxRates().catch(() => {});
        }
    }, 30000);
}

function stopMarketAutoSync() {
    SelectiveLivePriceEngine.stop();
    if (marketSyncTimer) {
        clearInterval(marketSyncTimer);
        marketSyncTimer = null;
    }
}

function toggleMarketAutoSync() {
    marketSyncActive = !marketSyncActive;
    const btn = document.getElementById('btnToggleSync');
    if (btn) btn.textContent = marketSyncActive ? 'Pausar' : 'Reanudar';
    updateMarketSyncBadge(marketSyncActive ? 'Selectivo 15s' : 'Pausado', marketSyncActive);
    if (marketSyncActive) {
        refreshMarketPrices(false);
        startMarketAutoSync();
    } else {
        stopMarketAutoSync();
    }
}

// ==========================================
// TRADING (BUSCADOR POR NOMBRE/ACRÓNIMO, VENDER Y RETIRAR)
// ==========================================
let tradeSearchDebounce = null;

function ensureTradeSearchInputMounted() {
    const assetRow = document.getElementById('tradeAssetRow');
    const selectEl = document.getElementById('tradeAssetSelect');
    if (!assetRow || !selectEl) return null;

    let searchInput = document.getElementById('tradeAssetSearchInput');
    let resultsBox = document.getElementById('tradeAssetSearchResults');

    if (!searchInput) {
        searchInput = document.createElement('input');
        searchInput.type = 'text';
        searchInput.id = 'tradeAssetSearchInput';
        searchInput.autocomplete = 'off';
        searchInput.placeholder = 'Escribe nombre completo o acrónimo (ej. SPY, Chevron, XRP)...';
        searchInput.className = 'w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-white placeholder-slate-500 focus:outline-none focus:border-rose-400';

        searchInput.addEventListener('input', onTradeAssetSearchInput);
        searchInput.addEventListener('focus', () => {
            if (searchInput.value.trim()) onTradeAssetSearchInput();
        });

        assetRow.insertBefore(searchInput, selectEl);
    }

    if (!resultsBox) {
        resultsBox = document.createElement('div');
        resultsBox.id = 'tradeAssetSearchResults';
        resultsBox.className = 'hidden mt-1.5 max-h-52 overflow-y-auto rounded-xl bg-slate-950 border border-slate-700 divide-y divide-slate-800/80 shadow-xl';
        searchInput.insertAdjacentElement('afterend', resultsBox);
    }

    selectEl.classList.add('hidden');
    return { searchInput, resultsBox };
}

function syncTradeSearchInputWithSelectedAsset(symbol) {
    const mounted = ensureTradeSearchInputMounted();
    if (!mounted) return;
    const asset = state.assets.find(a => a.symbol === symbol);
    if (asset && document.activeElement !== mounted.searchInput) {
        mounted.searchInput.value = `${asset.ticker || asset.symbol} — ${asset.name}`;
    }
}

function onTradeAssetSearchInput() {
    const mounted = ensureTradeSearchInputMounted();
    if (!mounted) return;

    const { searchInput, resultsBox } = mounted;
    const rawQuery = searchInput.value.trim();

    if (!rawQuery) {
        SelectiveLivePriceEngine.setFocusedSearchSymbol(null);
        resultsBox.classList.add('hidden');
        resultsBox.innerHTML = '';
        return;
    }

    clearTimeout(tradeSearchDebounce);
    tradeSearchDebounce = setTimeout(async () => {
        const currentQuery = searchInput.value.trim();
        if (currentQuery !== rawQuery) return;

        const qLower = rawQuery.toLowerCase();

        const localMatches = state.assets
            .filter(a =>
                a.symbol.toLowerCase().includes(qLower) ||
                a.ticker.toLowerCase().includes(qLower) ||
                a.name.toLowerCase().includes(qLower)
            )
            .sort((a, b) => {
                const aHasQty = (Number(a.quantity) || 0) > 0 ? 0 : 1;
                const bHasQty = (Number(b.quantity) || 0) > 0 ? 0 : 1;
                if (aHasQty !== bHasQty) return aHasQty - bHasQty;

                const aExact = (a.ticker.toLowerCase() === qLower || a.symbol.toLowerCase() === qLower) ? 0 : 1;
                const bExact = (b.ticker.toLowerCase() === qLower || b.symbol.toLowerCase() === qLower) ? 0 : 1;
                return aExact - bExact;
            })
            .slice(0, 8);

        let candidates = localMatches.map(a => ({
            symbol: a.symbol,
            ticker: a.ticker,
            name: a.name,
            kind: a.kind,
            category: a.category,
            assetClass: inferAssetClass(a),
            usdPrice: a.usdPrice,
            qty: Number(a.quantity) || 0
        }));

        if (candidates.length === 0) {
            const remote = await searchRealCandidates(rawQuery);
            if (remote.length > 0) {
                candidates = remote.map(r => ({ ...r, qty: 0 }));
            } else {
                const liveCand = await resolveLiveExternalTickerCandidate(rawQuery);
                if (liveCand) candidates = [{ ...liveCand, qty: 0 }];
            }
        }

        if (candidates[0]?.symbol) {
            SelectiveLivePriceEngine.setFocusedSearchSymbol(candidates[0].symbol);
            SelectiveLivePriceEngine.runNow(() => state.assets, handleSelectivePriceUpdate);
        }

        resultsBox.innerHTML = '';
        if (candidates.length === 0) {
            resultsBox.innerHTML = `<div class="px-3 py-2.5 text-xs text-slate-400">No se encontró ningún activo para "${escapeHTML(rawQuery)}".</div>`;
            resultsBox.classList.remove('hidden');
            return;
        }

        candidates.forEach(cand => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-900 transition cursor-pointer';

            const liveNative = (Number(cand.usdPrice) || 0) * getUsdToActiveCurrencyRate();
            const qtyBadge = cand.qty > 0
                ? `<span class="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-bold">${formatUnits(cand.qty)} ${escapeHTML(cand.ticker || cand.symbol)}</span>`
                : '';

            btn.innerHTML = `
                <div class="min-w-0">
                    <span class="text-xs font-extrabold text-white">${escapeHTML(cand.ticker || cand.symbol)}</span>
                    ${qtyBadge}
                    <span class="text-xs text-slate-300 ml-1.5 truncate">${escapeHTML(cand.name)}</span>
                </div>
                <span class="text-[11px] font-bold text-sky-300 shrink-0">${liveNative > 0 ? formatMoney(liveNative, liveNative < 10 ? 4 : 2) : 'En vivo'}</span>
            `;

            btn.onclick = async () => {
                const added = await ensureAssetInCatalog(cand);
                if (!added) return;
                populateAssetSelectElement('tradeAssetSelect', added.symbol);
                searchInput.value = `${added.ticker || added.symbol} — ${added.name}`;
                resultsBox.classList.add('hidden');
                pickAssetToTrade(added.symbol);
            };

            resultsBox.appendChild(btn);
        });

        resultsBox.classList.remove('hidden');
    }, 180);
}

function getActiveTradeAsset() {
    const sym = document.getElementById('tradeAssetSelect').value;
    return state.assets.find(a => a.symbol === sym) || state.assets[0];
}

function getEffectiveSellPriceNative(asset) {
    const livePrice = getAssetLiveNativePrice(asset);
    const customInput = document.getElementById('tradeCustomPriceInput');
    const customVal = customInput ? parseFloat(customInput.value) : NaN;
    if (!isNaN(customVal) && customVal > 0) {
        return customVal;
    }
    return livePrice;
}

function resetTradePriceToLive() {
    const asset = getActiveTradeAsset();
    const livePrice = getAssetLiveNativePrice(asset);
    const inp = document.getElementById('tradeCustomPriceInput');
    if (inp) {
        inp.value = '';
        inp.placeholder = livePrice > 0 ? livePrice.toFixed(livePrice < 10 ? 4 : 2) : 'Precio en vivo';
    }
    recalculateTradePreview();
}

function setTradeSide(side) {
    tradeSide = side;
    const btnSell = document.getElementById('btnTradeSell');
    const btnWd = document.getElementById('btnTradeWithdraw');
    const title = document.getElementById('tradeCardTitle');
    const assetRow = document.getElementById('tradeAssetRow');
    const wdAssetRow = document.getElementById('withdrawAssetRow');
    const customPriceRow = document.getElementById('tradeCustomPriceRow');
    const metricsBox = document.getElementById('tradeAssetMetricsBox');
    const wdChannelBox = document.getElementById('withdrawChannelBox');
    const commissionAcc = document.getElementById('tradeCommissionAccordion');
    const netLabel = document.getElementById('tradeNetLabel');
    const submitBtn = document.getElementById('btnSubmitTrade');
    const unitBtns = document.getElementById('btnModeUsd').parentElement;

    const isWithdraw = side === 'withdraw';

    if (isWithdraw) {
        btnWd.className = 'px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-600 text-white transition cursor-pointer';
        btnSell.className = 'px-3 py-1.5 rounded-lg text-xs font-bold text-slate-400 hover:text-white transition cursor-pointer';
        title.textContent = 'Retirar Fondos';
        assetRow.classList.add('hidden');
        wdAssetRow.classList.remove('hidden');
        customPriceRow.classList.add('hidden');
        metricsBox.classList.add('hidden');
        wdChannelBox.classList.remove('hidden');
        commissionAcc.classList.add('hidden');
        unitBtns.classList.add('hidden');
        setTradeUnitMode('usd');
        populateWithdrawAssetSelect();
        ensureEditableOptionInSelect('withdrawChannelSelect');
        const chId = document.getElementById('withdrawChannelSelect')?.value || 'bancaria';
        if (WITHDRAW_CHANNEL_INFO[chId]) {
            document.getElementById('withdrawChannelRateHint').textContent = WITHDRAW_CHANNEL_INFO[chId].hint;
        }
        toggleEditableCommissionContainer('withdraw');
        netLabel.textContent = 'Fondos líquidos a recibir';
        submitBtn.className = 'w-full py-3 px-4 rounded-xl bg-amber-600 hover:bg-amber-500 active:scale-[0.99] text-white font-bold text-sm transition cursor-pointer';
        submitBtn.textContent = 'Confirmar Retiro';
    } else {
        btnSell.className = 'px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 text-white transition cursor-pointer';
        btnWd.className = 'px-3 py-1.5 rounded-lg text-xs font-bold text-slate-400 hover:text-white transition cursor-pointer';
        title.textContent = 'Vender Activo';
        assetRow.classList.remove('hidden');
        ensureTradeSearchInputMounted();
        syncTradeSearchInputWithSelectedAsset(document.getElementById('tradeAssetSelect')?.value || 'SPY');
        wdAssetRow.classList.add('hidden');
        customPriceRow.classList.remove('hidden');
        metricsBox.classList.remove('hidden');
        wdChannelBox.classList.add('hidden');
        commissionAcc.classList.remove('hidden');
        unitBtns.classList.remove('hidden');
        toggleEditableCommissionContainer('trade');
        netLabel.textContent = 'Fondos líquidos a recibir';
        submitBtn.className = 'w-full py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-[0.99] text-white font-bold text-sm transition cursor-pointer';
        submitBtn.textContent = 'Confirmar Venta';
    }

    const grossInit = parseFloat(document.getElementById('tradeInputAmount')?.value) || 0;
    syncFeeInputToDefault(isWithdraw ? 'withdraw' : 'trade', grossInit);
    recalculateTradePreview();
}

function toggleTradeCommissionPanel() {
    tradeFeeOpen = !tradeFeeOpen;
    const body = document.getElementById('tradeFeeDropdownBody');
    const chev = document.getElementById('tradeFeeChevron');
    if (body) body.classList.toggle('hidden', !tradeFeeOpen);
    if (chev) chev.style.transform = tradeFeeOpen ? 'rotate(180deg)' : 'rotate(0deg)';
    toggleEditableCommissionContainer('trade');
}

function setTradeUnitMode(mode) {
    tradeUnitMode = mode;
    const btnUsd = document.getElementById('btnModeUsd');
    const btnUnits = document.getElementById('btnModeUnits');
    const symEl = document.getElementById('tradeInputSymbol');
    const lblEl = document.getElementById('tradeAmountLabel');
    const curCode = getActiveCurrencyCode();

    if (mode === 'usd') {
        btnUsd.className = 'text-[11px] font-bold px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/30 cursor-pointer';
        btnUnits.className = 'text-[11px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-400 cursor-pointer';
        symEl.textContent = '$';
        lblEl.textContent = `Monto (${curCode})`;
    } else {
        btnUnits.className = 'text-[11px] font-bold px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/30 cursor-pointer';
        btnUsd.className = 'text-[11px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-400 cursor-pointer';
        symEl.textContent = '#';
        lblEl.textContent = 'Unidades';
    }
    recalculateTradePreview();
}

function setTradeMax() {
    const bal = computeBalances();
    const inputEl = document.getElementById('tradeInputAmount');

    if (tradeSide === 'withdraw') {
        const wdSym = document.getElementById('withdrawAssetSelect')?.value || '__CASH__';
        if (wdSym === '__CASH__') {
            inputEl.value = Math.max(0, bal.efectivoDisponible).toFixed(2);
        } else {
            const wAsset = state.assets.find(a => a.symbol === wdSym);
            const p = getAssetLiveNativePrice(wAsset);
            inputEl.value = Math.max(0, (Number(wAsset?.quantity) || 0) * p).toFixed(2);
        }
        syncFeeInputToDefault('withdraw', parseFloat(inputEl.value) || 0);
        recalculateTradePreview();
        return;
    }

    const asset = getActiveTradeAsset();
    if (!asset) return;
    const qty = Number(asset.quantity) || 0;
    const price = getEffectiveSellPriceNative(asset);
    if (tradeUnitMode === 'usd') {
        inputEl.value = (qty * price).toFixed(2);
        syncFeeInputToDefault('trade', parseFloat(inputEl.value) || 0);
    } else {
        inputEl.value = qty > 0 ? qty.toString() : '0';
        syncFeeInputToDefault('trade', qty * price);
    }
    recalculateTradePreview();
}

function pickAssetToTrade(symbol) {
    const asset = state.assets.find(a => a.symbol === symbol);
    if (!asset) return;

    SelectiveLivePriceEngine.setFocusedSearchSymbol(asset.symbol);

    const sel = document.getElementById('tradeAssetSelect');
    if (sel) {
        if (!Array.from(sel.options).some(o => o.value === symbol)) {
            populateAssetSelectElement('tradeAssetSelect', symbol);
        } else if (sel.value !== symbol) {
            sel.value = symbol;
        }
    }

    syncTradeSearchInputWithSelectedAsset(symbol);

    const customPriceInp = document.getElementById('tradeCustomPriceInput');
    if (customPriceInp) {
        customPriceInp.value = '';
    }
    if (tradeSide !== 'sell') {
        setTradeSide('sell');
    }
    recalculateTradePreview();
    fetchExactMarketPrice(asset).then(() => {
        if (document.getElementById('tradeAssetSelect')?.value === symbol) {
            recalculateTradePreview();
        }
    });
}

function recalculateTradePreview() {
    const bal = computeBalances();
    const cashEl = document.getElementById('tradeAvailableCash');
    if (cashEl) {
        cashEl.textContent = formatMoney(bal.efectivoDisponible);
        cashEl.className = bal.efectivoDisponible >= 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold';
    }

    const rawVal = parseFloat(document.getElementById('tradeInputAmount')?.value) || 0;

    if (tradeSide === 'withdraw') {
        toggleEditableCommissionContainer('withdraw');
        const channelId = document.getElementById('withdrawChannelSelect')?.value || 'bancaria';
        const hintEl = document.getElementById('withdrawChannelRateHint');
        if (hintEl && WITHDRAW_CHANNEL_INFO[channelId]) {
            hintEl.textContent = WITHDRAW_CHANNEL_INFO[channelId].hint;
        }
        const gross = Math.max(0, rawVal);
        const fee = computeEffectiveFeeNative('withdraw', gross);
        const net = Math.max(0, gross - fee);

        const wdFeeDisp = document.getElementById('withdrawCommissionDisplay');
        if (wdFeeDisp) wdFeeDisp.textContent = formatMoney(fee);
        document.getElementById('tradeNetTotal').textContent = formatMoney(net);
        return;
    }

    toggleEditableCommissionContainer('trade');
    const asset = getActiveTradeAsset();
    if (!asset) return;

    const livePrice = getAssetLiveNativePrice(asset);
    const price = getEffectiveSellPriceNative(asset);
    const qtyHeld = Number(asset.quantity) || 0;

    const refHint = document.getElementById('tradeLiveRefHint');
    if (refHint) {
        refHint.textContent = livePrice > 0
            ? `Referencia en vivo: ${formatMoney(livePrice, livePrice < 10 ? 4 : 2)} (si dejas vacío o 0, usa este valor)`
            : 'Referencia en vivo: $0.00 (escribe el precio de venta si aún no carga)';
    }

    let gross = 0;
    let units = 0;

    if (tradeUnitMode === 'usd') {
        gross = Math.max(0, rawVal);
        units = price > 0 ? gross / price : 0;
        document.getElementById('tradeEstSecondaryLabel').textContent = 'Unidades estimadas:';
        document.getElementById('tradeEstSecondaryVal').textContent = `${formatUnits(units)} ${asset.ticker}`;
    } else {
        units = Math.max(0, rawVal);
        gross = units * price;
        document.getElementById('tradeEstSecondaryLabel').textContent = `Monto estimado (${getActiveCurrencyCode()}):`;
        document.getElementById('tradeEstSecondaryVal').textContent = formatMoney(gross);
    }

    const fee = computeEffectiveFeeNative('trade', gross);
    const net = Math.max(0, gross - fee);

    document.getElementById('tradeEstPrice').textContent = price > 0 ? formatMoney(price, price < 10 ? 4 : 2) : '$0.00';
    document.getElementById('tradeCurrentPosition').textContent = `${formatUnits(qtyHeld)} ${asset.ticker} (${formatMoney(qtyHeld * livePrice)})`;
    document.getElementById('tradeFeeBadge').textContent = formatMoney(fee);
    document.getElementById('tradeNetTotal').textContent = formatMoney(net);
}

function showTradeStatus(msg, isError = false) {
    const el = document.getElementById('tradeStatusMsg');
    if (!el) return;
    el.textContent = msg;
    el.className = `text-xs font-semibold text-center ${isError ? 'text-rose-400' : 'text-emerald-400'}`;
    el.classList.remove('hidden');
}

function submitTradeOrder() {
    const rawVal = parseFloat(document.getElementById('tradeInputAmount')?.value) || 0;
    if (!(rawVal > 0)) {
        showTradeStatus('Ingresa un monto o cantidad mayor a 0.', true);
        return;
    }

    if (tradeSide === 'withdraw') {
        const wdSymbol = document.getElementById('withdrawAssetSelect')?.value || '__CASH__';
        const channelId = document.getElementById('withdrawChannelSelect')?.value || 'bancaria';
        const channelObj = WITHDRAW_CHANNEL_INFO[channelId] || { label: channelId };
        const gross = rawVal;
        const fee = Number(computeEffectiveFeeNative('withdraw', gross).toFixed(2));
        const net = Math.max(0, gross - fee);

        if (wdSymbol === '__CASH__') {
            const bal = computeBalances();
            if (gross > bal.efectivoDisponible + 1e-6) {
                showTradeStatus(`Liquidez disponible insuficiente (${formatMoney(bal.efectivoDisponible)}).`, true);
                return;
            }
            state.ingresosExtras.push({
                id: 'wd-' + Date.now(),
                name: `Retiro Efectivo (${channelObj.label})`,
                amount: -gross
            });
        } else {
            const wAsset = state.assets.find(a => a.symbol === wdSymbol);
            const livePrice = getAssetLiveNativePrice(wAsset);
            const qtyHeld = Number(wAsset?.quantity) || 0;
            const posVal = qtyHeld * livePrice;
            if (!wAsset || !(livePrice > 0) || gross > posVal + 1e-6) {
                showTradeStatus(`Saldo insuficiente en ${wdSymbol} (${formatMoney(posVal)}).`, true);
                return;
            }
            const unitsToRemove = gross / livePrice;
            wAsset.quantity = Math.max(0, qtyHeld - unitsToRemove);
            if (wAsset.quantity <= 1e-9) {
                wAsset.quantity = 0;
                wAsset.avgCost = 0;
            }
        }

        if (fee > 0) {
            state.gastos.push({
                id: 'wdfee-' + Date.now(),
                name: `Comisión Retiro ${wdSymbol === '__CASH__' ? 'Efectivo' : wdSymbol} (${channelObj.label})`,
                amount: fee,
                type: 'Variable'
            });
        }

        document.getElementById('tradeInputAmount').value = '';
        saveState();
        renderAll();
        recalculateTradePreview();
        showTradeStatus(`Retiro (${channelObj.label}) registrado. Líquido: ${formatMoney(net)}${fee > 0 ? ` · Comisión ${formatMoney(fee)} en Gastos` : ''}.`);
        return;
    }

    const asset = getActiveTradeAsset();
    if (!asset) return;

    const price = getEffectiveSellPriceNative(asset);
    if (!(price > 0)) {
        showTradeStatus('Ingresa o espera un precio de venta válido mayor a 0.', true);
        return;
    }

    const qtyHeld = Number(asset.quantity) || 0;
    let units = 0;
    let gross = 0;

    if (tradeUnitMode === 'usd') {
        gross = rawVal;
        units = gross / price;
    } else {
        units = rawVal;
        gross = units * price;
    }

    if (units > qtyHeld + 1e-8) {
        showTradeStatus(`No tienes suficientes unidades de ${asset.symbol} (disponible: ${formatUnits(qtyHeld)}).`, true);
        return;
    }

    const fee = Number(computeEffectiveFeeNative('trade', gross).toFixed(2));
    const net = Math.max(0, gross - fee);

    asset.quantity = Math.max(0, qtyHeld - units);
    if (asset.quantity <= 1e-9) {
        asset.quantity = 0;
        asset.avgCost = 0;
    }

    state.ingresosExtras.push({
        id: 'sell-' + Date.now(),
        name: `Venta ${asset.symbol} (${formatUnits(units)} ${asset.ticker})`,
        amount: net
    });

    if (fee > 0) {
        const brokerId = document.getElementById('tradeBrokerPreset')?.value || 'hapi';
        const brokerObj = BROKER_PROFILES.find(b => b.id === brokerId);
        state.gastos.push({
            id: 'sellfee-' + Date.now(),
            name: `Comisión Venta ${asset.symbol} (${brokerObj?.name || 'Broker'})`,
            amount: fee,
            type: 'Variable'
        });
    }

    document.getElementById('tradeInputAmount').value = '';
    saveState();
    renderAll();
    recalculateTradePreview();
    showTradeStatus(`Venta de ${formatUnits(units)} ${asset.ticker} ejecutada. Líquido: ${formatMoney(net)}${fee > 0 ? ` · Comisión ${formatMoney(fee)} en Gastos` : ''}.`);
}

// ==========================================
// CATÁLOGO DE ACTIVOS (CON BÚSQUEDA EN VIVO SI NO ESTÁ EN CATÁLOGO)
// ==========================================
function setAssetCategoryFilter(cat) {
    assetCategoryFilter = cat;
    document.querySelectorAll('.cat-pill').forEach(btn => {
        const active = btn.getAttribute('data-cat') === cat;
        btn.className = active
            ? 'cat-pill px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/35 cursor-pointer'
            : 'cat-pill px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-900 text-slate-400 border border-slate-800 hover:text-white cursor-pointer';
    });
    renderAssetsCards();
}

let catalogSearchTimeout = null;
let liveExternalCatalogResults = [];

function onCatalogSearchInput() {
    const q = (document.getElementById('assetSearchInput')?.value || '').trim();
    renderAssetsCards();

    clearTimeout(catalogSearchTimeout);
    if (!q) {
        liveExternalCatalogResults = [];
        SelectiveLivePriceEngine.setFocusedSearchSymbol(null);
        return;
    }

    catalogSearchTimeout = setTimeout(async () => {
        const currentQ = (document.getElementById('assetSearchInput')?.value || '').trim();
        if (currentQ !== q) return;

        const cands = await searchRealCandidates(q);
        let combined = cands;
        if (combined.length === 0) {
            const liveCand = await resolveLiveExternalTickerCandidate(q);
            combined = liveCand ? [liveCand] : [buildCustomTickerCandidate(q)].filter(Boolean);
        }

        const externalItems = combined
            .filter(c => !state.assets.some(a => a.symbol.toUpperCase() === c.symbol.toUpperCase()));

        await Promise.allSettled(externalItems.map(item => fetchExactMarketPrice(item)));

        liveExternalCatalogResults = externalItems.map(c => ({
            symbol: c.symbol,
            ticker: c.ticker || c.symbol,
            name: c.name || c.symbol,
            kind: c.kind || 'stock',
            category: c.category || 'sp500',
            assetClass: c.assetClass || 'acciones',
            quantity: 0,
            avgCost: 0,
            usdPrice: Number(c.usdPrice) || 0,
            priceVerified: Number(c.usdPrice) > 0,
            isExternalResult: true
        }));

        renderAssetsCards();
    }, 220);
}

async function addExternalAssetFromCatalog(symbol) {
    const cand = liveExternalCatalogResults.find(x => x.symbol === symbol);
    if (!cand) return;
    await ensureAssetInCatalog(cand);
    liveExternalCatalogResults = liveExternalCatalogResults.filter(x => x.symbol !== symbol);
    renderAll();
    pickAssetToTrade(symbol);
}

function renderAssetsCards() {
    const container = document.getElementById('assetsCardsContainer');
    const countLbl = document.getElementById('marketCatalogCountLabel');
    if (!container) return;

    const rawQ = (document.getElementById('assetSearchInput')?.value || '').trim();
    const q = rawQ.toLowerCase();
    const selectedSym = document.getElementById('tradeAssetSelect')?.value || '';

    const filtered = state.assets.filter(a => {
        const qty = Number(a.quantity) || 0;
        if (assetCategoryFilter === 'holdings' && !(qty > 0)) return false;
        if (!['all', 'holdings'].includes(assetCategoryFilter)) {
            if (a.category !== assetCategoryFilter) return false;
        }
        if (!q) return true;
        return (
            a.symbol.toLowerCase().includes(q) ||
            a.ticker.toLowerCase().includes(q) ||
            a.name.toLowerCase().includes(q) ||
            String(a.category || '').toLowerCase().includes(q)
        );
    });

    const externalToShow = q && !['holdings'].includes(assetCategoryFilter)
        ? liveExternalCatalogResults
        : [];

    const totalDisplayed = filtered.length + externalToShow.length;

    if (countLbl) {
        const activeCode = getActiveCurrencyCode();
        countLbl.textContent = q
            ? `Mostrando ${totalDisplayed} resultados para "${q}" (${activeCode})`
            : `Mostrando ${filtered.length} de ${state.assets.length} activos (S&P 500, Sectores, BMV, LatAm y Cripto)`;
    }

    container.innerHTML = '';

    if (totalDisplayed === 0) {
        container.innerHTML = `<p class="text-xs text-slate-500 text-center py-6">No hay activos que coincidan con el filtro.</p>`;
        onRenderVisibleAssets([], state.assets, rawQ);
        return;
    }

    filtered.forEach(a => {
        const qty = Number(a.quantity) || 0;
        const price = getAssetLiveNativePrice(a);
        const val = qty * price;
        const isSelected = a.symbol === selectedSym;

        const row = document.createElement('div');
        row.onclick = () => pickAssetToTrade(a.symbol);
        row.className = `p-3 rounded-xl border transition cursor-pointer flex items-center justify-between gap-2 ${
            isSelected
                ? 'bg-sky-500/10 border-sky-500/45'
                : 'bg-slate-950/85 border-slate-800/90 hover:border-slate-700'
        }`;

        row.innerHTML = `
            <div class="min-w-0">
                <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="text-xs sm:text-sm font-extrabold text-white">${escapeHTML(a.symbol)}</span>
                    <span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-semibold uppercase">${escapeHTML(a.category || a.kind)}</span>
                    ${qty > 0 ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-bold">${formatUnits(qty)} ${escapeHTML(a.ticker)}</span>` : ''}
                </div>
                <p class="text-xs text-slate-400 truncate mt-0.5">${escapeHTML(a.name)}</p>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
                <div class="text-right mr-1">
                    <div class="text-xs sm:text-sm font-extrabold text-sky-300">${price > 0 ? formatMoney(price, price < 10 ? 4 : 2) : '$0.00'}</div>
                    ${qty > 0 ? `<div class="text-[11px] font-bold text-emerald-400">${formatMoney(val)}</div>` : `<div class="text-[10px] text-slate-500">Sin posición</div>`}
                </div>
                ${qty > 0 ? `
                    <button type="button" onclick="event.stopPropagation(); openEditHoldingModal('${escapeHTML(a.symbol)}')" title="Editar cantidad o precio promedio" class="p-1.5 rounded-lg bg-slate-800 hover:bg-sky-500/20 text-slate-300 hover:text-sky-300 transition cursor-pointer">
                        <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                    </button>
                    <button type="button" onclick="clearHoldingPosition('${escapeHTML(a.symbol)}', event)" title="Borrar posición" class="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition cursor-pointer">
                        <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                    </button>
                ` : ''}
            </div>
        `;
        container.appendChild(row);
    });

    externalToShow.forEach(ext => {
        const extNativePrice = getAssetLiveNativePrice(ext);
        const row = document.createElement('div');
        row.className = 'p-3 rounded-xl border border-emerald-500/35 bg-emerald-950/20 flex items-center justify-between gap-2';
        row.innerHTML = `
            <div class="min-w-0">
                <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="text-xs sm:text-sm font-extrabold text-emerald-300">${escapeHTML(ext.symbol)}</span>
                    <span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-200 font-semibold uppercase">En vivo</span>
                </div>
                <p class="text-xs text-slate-300 truncate mt-0.5">${escapeHTML(ext.name)}</p>
            </div>
            <div class="flex items-center gap-2 shrink-0">
                <span class="text-xs sm:text-sm font-extrabold text-sky-300">${extNativePrice > 0 ? formatMoney(extNativePrice, extNativePrice < 10 ? 4 : 2) : 'Buscando...'}</span>
                <button type="button" onclick="addExternalAssetFromCatalog('${escapeHTML(ext.symbol)}')" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer">
                    Agregar
                </button>
            </div>
        `;
        container.appendChild(row);
    });

    safeRenderIcons();
    onRenderVisibleAssets(filtered.slice(0, 25), state.assets, rawQ);
}

// ==========================================
// SIMULADOR DE PORTAFOLIO Y PROYECCIÓN DE AHORRO
// ==========================================
function setSimRate(rate) {
    const inp = document.getElementById('simAnnualRate');
    if (inp) {
        inp.value = rate;
        renderPortfolioSimulator();
    }
}

function renderPortfolioSimulator() {
    const tbody = document.getElementById('portfolioSimTableBody');
    if (!tbody) return;

    const bal = computeBalances();
    const startVal = bal.portfolioTotal;
    const monthlyContrib = Math.max(0, parseFloat(document.getElementById('simMonthlyContrib')?.value) || 0);
    const annualRate = Math.max(0, parseFloat(document.getElementById('simAnnualRate')?.value) || 0) / 100;
    const monthlyRate = annualRate / 12;

    const horizons = [
        { label: '1 Año', months: 12 },
        { label: '3 Años', months: 36 },
        { label: '5 Años', months: 60 },
        { label: '10 Años', months: 120 }
    ];

    tbody.innerHTML = '';
    horizons.forEach(h => {
        let futureVal = startVal;
        for (let m = 0; m < h.months; m++) {
            futureVal = (futureVal + monthlyContrib) * (1 + monthlyRate);
        }
        const totalCapital = startVal + (monthlyContrib * h.months);
        const estGain = futureVal - totalCapital;

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td class="py-2.5 px-3 font-bold text-white">${h.label}</td>
            <td class="py-2.5 px-3 text-slate-300">${formatMoney(totalCapital)}</td>
            <td class="py-2.5 px-3 font-semibold text-emerald-400">+${formatMoney(estGain)}</td>
            <td class="py-2.5 px-3 text-right font-extrabold text-sky-400">${formatMoney(futureVal)}</td>
        `;
        tbody.appendChild(tr);
    });
}

function renderSavingsProjection() {
    const tbody = document.getElementById('ahorroProjectionTable');
    if (!tbody) return;

    const sav = computeSavingsSummary();
    const startBal = sav.totalCurrentSavings;
    const monthlyContrib = sav.totalMonthlyContribution;
    const annualRate = sav.weightedApr / 100;
    const monthlyRate = annualRate / 12;

    const badgeApr = document.getElementById('ahorroAvgAprBadge');
    if (badgeApr) badgeApr.textContent = `${sav.weightedApr.toFixed(1)}% Anual Prom.`;

    const yr1El = document.getElementById('ahorroYear1Badge');
    let yr1Proj = startBal;
    for (let m = 0; m < 12; m++) {
        yr1Proj = (yr1Proj + monthlyContrib) * (1 + monthlyRate);
    }
    if (yr1El) yr1El.textContent = `1 Año: ${formatMoney(yr1Proj)}`;

    const horizons = [
        { label: '6 Meses', months: 6 },
        { label: '1 Año', months: 12 },
        { label: '3 Años', months: 36 },
        { label: '5 Años', months: 60 }
    ];

    tbody.innerHTML = '';
    horizons.forEach(h => {
        let futureVal = startBal;
        for (let m = 0; m < h.months; m++) {
            futureVal = (futureVal + monthlyContrib) * (1 + monthlyRate);
        }
        const totalCap = startBal + (monthlyContrib * h.months);
        const yieldEst = futureVal - totalCap;

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td class="py-2.5 px-3 font-bold text-white">${h.label}</td>
            <td class="py-2.5 px-3 text-slate-300">${formatMoney(totalCap)}</td>
            <td class="py-2.5 px-3 font-semibold text-emerald-400">+${formatMoney(yieldEst)}</td>
            <td class="py-2.5 px-3 text-right font-extrabold text-amber-400">${formatMoney(futureVal)}</td>
        `;
        tbody.appendChild(tr);
    });
}

// ==========================================
// METAS FINANCIERAS
// ==========================================
function syncGoalFormDrawerUI() {
    const drawer = document.getElementById('goalCreatorDrawer');
    const label = document.getElementById('labelToggleGoalForm');
    if (!drawer) return;

    if (goalFormExpanded) {
        drawer.classList.remove('hidden');
        if (label) label.textContent = 'Ocultar Formulario';
    } else {
        drawer.classList.add('hidden');
        if (label) label.textContent = 'Agregar Meta';
    }
    safeRenderIcons();
}

function toggleGoalFormPanel() {
    goalFormExpanded = !goalFormExpanded;
    if (goalFormExpanded && (!Array.isArray(goalDraftRows) || goalDraftRows.length === 0)) {
        goalDraftRows = [{ topGroup: 'efectivo', subAssetSymbol: '', percentage: 100 }];
    }
    syncGoalFormDrawerUI();
    if (goalFormExpanded) {
        renderGoalDraftRows();
    }
}

function collapseGoalFormPanel() {
    goalFormExpanded = false;
    syncGoalFormDrawerUI();
}

function getHeldAssetsForGoals() {
    return state.assets.filter(a => (Number(a.quantity) || 0) > 0);
}

function getGoalSourceValue(row) {
    const bal = computeBalances();
    const sav = computeSavingsSummary();

    if (row.topGroup === 'efectivo') {
        return Math.max(0, bal.efectivoDisponible);
    }
    if (row.topGroup === 'ahorro') {
        return Math.max(0, sav.totalCurrentSavings);
    }
    if (row.topGroup === 'inversiones_total') {
        return Math.max(0, bal.portfolioTotal);
    }
    if (row.topGroup === 'activo') {
        const held = getHeldAssetsForGoals();
        const chosen = held.find(a => a.symbol === row.subAssetSymbol) || held[0];
        if (!chosen) return 0;
        return Math.max(0, (Number(chosen.quantity) || 0) * getAssetLiveNativePrice(chosen));
    }
    return 0;
}

function rebalanceDraftPercentagesTo100(changedIndex = -1) {
    if (!Array.isArray(goalDraftRows) || goalDraftRows.length === 0) return;
    if (goalDraftRows.length === 1) {
        goalDraftRows[0].percentage = 100;
        return;
    }

    if (changedIndex >= 0 && changedIndex < goalDraftRows.length) {
        const clamped = Math.max(0, Math.min(100, Number(goalDraftRows[changedIndex].percentage) || 0));
        goalDraftRows[changedIndex].percentage = clamped;
        const remainder = Math.max(0, 100 - clamped);
        const otherIndices = goalDraftRows.map((_, idx) => idx).filter(idx => idx !== changedIndex);
        const baseShare = Math.floor(remainder / otherIndices.length);
        let leftover = remainder - (baseShare * otherIndices.length);

        otherIndices.forEach(idx => {
            const extra = leftover > 0 ? 1 : 0;
            if (leftover > 0) leftover -= 1;
            goalDraftRows[idx].percentage = baseShare + extra;
        });
        return;
    }

    const count = goalDraftRows.length;
    const base = Math.floor(100 / count);
    let rem = 100 - (base * count);
    goalDraftRows.forEach(r => {
        const add = rem > 0 ? 1 : 0;
        if (rem > 0) rem -= 1;
        r.percentage = base + add;
    });
}

function addGoalDraftRow() {
    const held = getHeldAssetsForGoals();
    goalDraftRows.push({
        topGroup: held.length > 0 ? 'activo' : 'ahorro',
        subAssetSymbol: held[0]?.symbol || '',
        percentage: 0
    });
    rebalanceDraftPercentagesTo100(-1);
    renderGoalDraftRows();
}

function removeGoalDraftRow(index) {
    if (goalDraftRows.length <= 1) return;
    goalDraftRows.splice(index, 1);
    rebalanceDraftPercentagesTo100(-1);
    renderGoalDraftRows();
}

function onGoalDraftGroupChange(index, newGroup) {
    const row = goalDraftRows[index];
    if (!row) return;
    row.topGroup = newGroup;
    if (newGroup === 'activo') {
        const held = getHeldAssetsForGoals();
        row.subAssetSymbol = held[0]?.symbol || '';
    } else {
        row.subAssetSymbol = '';
    }
    renderGoalDraftRows();
}

function onGoalDraftSubAssetChange(index, newSymbol) {
    const row = goalDraftRows[index];
    if (!row) return;
    row.subAssetSymbol = newSymbol;
    renderGoalDraftRows();
}

function onGoalDraftPctInput(index, rawVal) {
    const row = goalDraftRows[index];
    if (!row) return;
    row.percentage = parseFloat(rawVal) || 0;
    rebalanceDraftPercentagesTo100(index);
    renderGoalDraftRows(index);
}

function computeGoalCurrentAllocated(goal) {
    const rows = Array.isArray(goal.sources) ? goal.sources : [];
    return rows.reduce((sum, r) => {
        const pct = Math.max(0, Number(r.percentage) || 0) / 100;
        return sum + (getGoalSourceValue(r) * pct);
    }, 0);
}

function describeGoalSourceRow(row) {
    const pct = Math.round(Number(row.percentage) || 0);
    if (row.topGroup === 'efectivo') return `Efectivo (${pct}%)`;
    if (row.topGroup === 'ahorro') return `Ahorros (${pct}%)`;
    if (row.topGroup === 'inversiones_total') return `Inversiones (${pct}%)`;
    if (row.topGroup === 'activo') return `${row.subAssetSymbol || 'Activo'} (${pct}%)`;
    return `Fuente (${pct}%)`;
}

function renderGoalDraftRows(preserveFocusIndex = -1) {
    const container = document.getElementById('goalDraftRowsContainer');
    const badge = document.getElementById('goalAllocationSumBadge');
    if (!container) return;

    const heldAssets = getHeldAssetsForGoals();
    const totalPct = goalDraftRows.reduce((s, r) => s + (Number(r.percentage) || 0), 0);

    if (badge) {
        const isExact100 = Math.abs(totalPct - 100) < 0.01;
        badge.textContent = `Suma: ${Math.round(totalPct)}%`;
        badge.className = isExact100
            ? 'px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
            : 'px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30';
    }

    container.innerHTML = '';
    goalDraftRows.forEach((row, idx) => {
        const sourceAvail = getGoalSourceValue(row);
        const allocatedVal = sourceAvail * ((Number(row.percentage) || 0) / 100);

        const box = document.createElement('div');
        box.className = 'p-3 rounded-xl bg-slate-950/90 border border-slate-800 space-y-2.5';

        const subSelectHtml = row.topGroup === 'activo'
            ? (heldAssets.length > 0
                ? `<select onchange="onGoalDraftSubAssetChange(${idx}, this.value)" class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-xs font-bold text-sky-300 focus:outline-none focus:border-violet-400">
                    ${heldAssets.map(a => `<option value="${escapeHTML(a.symbol)}" ${row.subAssetSymbol === a.symbol ? 'selected' : ''}>${escapeHTML(a.symbol)} — ${escapeHTML(a.name)} (${formatMoney((Number(a.quantity) || 0) * getAssetLiveNativePrice(a))})</option>`).join('')}
                   </select>`
                : `<p class="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg px-2.5 py-2">No tienes activos con saldo actualmente.</p>`)
            : '';

        box.innerHTML = `
            <div class="grid grid-cols-12 gap-2 items-center">
                <div class="col-span-7 sm:col-span-8">
                    <select onchange="onGoalDraftGroupChange(${idx}, this.value)" class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-xs font-bold text-white focus:outline-none focus:border-violet-400">
                        <option value="efectivo" ${row.topGroup === 'efectivo' ? 'selected' : ''}>Efectivo Disponible</option>
                        <option value="ahorro" ${row.topGroup === 'ahorro' ? 'selected' : ''}>Ahorros</option>
                        <option value="inversiones_total" ${row.topGroup === 'inversiones_total' ? 'selected' : ''}>Inversiones (Todo el Portafolio)</option>
                        <option value="activo" ${row.topGroup === 'activo' ? 'selected' : ''}>Activos (Con Saldo)</option>
                    </select>
                </div>
                <div class="col-span-3 sm:col-span-3 relative">
                    <input
                        type="number"
                        data-draft-pct-idx="${idx}"
                        step="1"
                        min="0"
                        max="100"
                        value="${row.percentage}"
                        oninput="onGoalDraftPctInput(${idx}, this.value)"
                        class="w-full bg-slate-900 border border-slate-700 rounded-lg pl-2.5 pr-6 py-2 text-xs font-extrabold text-violet-300 focus:outline-none focus:border-violet-400"
                    >
                    <span class="absolute right-2 top-2 text-xs font-bold text-violet-400">%</span>
                </div>
                <div class="col-span-2 sm:col-span-1 flex justify-end">
                    ${goalDraftRows.length > 1
                        ? `<button type="button" onclick="removeGoalDraftRow(${idx})" title="Quitar fuente" class="p-2 rounded-lg bg-slate-900 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 cursor-pointer">
                            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                           </button>`
                        : `<span class="text-[10px] font-bold text-slate-500 px-1">100%</span>`}
                </div>
            </div>
            ${subSelectHtml}
            <div class="flex items-center justify-between text-[11px] text-slate-400 pt-0.5">
                <span>Disponible en fuente: <strong class="text-slate-200">${formatMoney(sourceAvail)}</strong></span>
                <span>Aporte a meta: <strong class="text-violet-300">${formatMoney(allocatedVal)}</strong></span>
            </div>
        `;
        container.appendChild(box);
    });

    safeRenderIcons();

    if (preserveFocusIndex >= 0) {
        const targetInp = container.querySelector(`input[data-draft-pct-idx="${preserveFocusIndex}"]`);
        if (targetInp && document.activeElement !== targetInp) {
            targetInp.focus();
        }
    }
}

function addGoal(e) {
    e.preventDefault();
    const nameEl = document.getElementById('goalNameInput');
    const targetEl = document.getElementById('goalTargetInput');
    const name = nameEl.value.trim();
    const target = parseFloat(targetEl.value);
    if (!name || isNaN(target) || target <= 0) return;

    rebalanceDraftPercentagesTo100(-1);
    const sourcesCopy = goalDraftRows.map(r => ({
        topGroup: r.topGroup,
        subAssetSymbol: r.subAssetSymbol || '',
        percentage: Number(r.percentage) || 0
    }));

    state.metas.push({
        id: 'goal-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        name,
        target,
        sources: sourcesCopy
    });

    nameEl.value = '';
    targetEl.value = '';
    goalDraftRows = [{ topGroup: 'efectivo', subAssetSymbol: '', percentage: 100 }];
    collapseGoalFormPanel();
    saveState();
    renderGoalsList();
    refreshComputedPanelsOnly();
}

function deleteGoal(id) {
    state.metas = state.metas.filter(g => g.id !== id);
    saveState();
    renderGoalsList();
    refreshComputedPanelsOnly();
}

function renderGoalsList() {
    const listEl = document.getElementById('goalsListContainer');
    if (!listEl) return;

    if (!state.metas.length) {
        listEl.innerHTML = `<p class="text-xs text-slate-500 text-center py-6">Aún no has creado metas financieras. Pulsa "Agregar Meta" para comenzar.</p>`;
        return;
    }

    listEl.innerHTML = '';
    state.metas.forEach(g => {
        const current = computeGoalCurrentAllocated(g);
        const target = Math.max(0.01, Number(g.target) || 1);
        const pct = Math.min(100, Math.max(0, (current / target) * 100));
        const remaining = Math.max(0, target - current);
        const sourcesText = Array.isArray(g.sources) && g.sources.length > 0
            ? g.sources.map(describeGoalSourceRow).join(' • ')
            : 'Efectivo (100%)';

        const card = document.createElement('div');
        card.className = 'p-4 rounded-2xl bg-slate-950/90 border border-slate-800 space-y-2.5';
        card.innerHTML = `
            <div class="flex items-start justify-between gap-2">
                <div>
                    <h4 class="text-sm font-extrabold text-white">${escapeHTML(g.name)}</h4>
                    <p class="text-[11px] text-violet-300/90 mt-0.5">${escapeHTML(sourcesText)}</p>
                </div>
                <button type="button" onclick="deleteGoal('${g.id}')" title="Eliminar meta" class="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition cursor-pointer">
                    <i data-lucide="trash-2" class="w-4 h-4"></i>
                </button>
            </div>
            <div class="flex items-center justify-between text-xs">
                <span class="text-slate-300 font-semibold">${formatMoney(current)} <span class="text-slate-500">/ ${formatMoney(target)}</span></span>
                <span class="font-extrabold text-violet-300">${pct.toFixed(1)}%</span>
            </div>
            <div class="w-full h-2.5 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
                <div class="h-full bg-gradient-to-r from-violet-500 to-emerald-400 transition-all duration-300" style="width: ${pct}%"></div>
            </div>
            <div class="flex items-center justify-between text-[11px] text-slate-400">
                <span>${pct >= 100 ? '¡Meta alcanzada!' : `Faltan ${formatMoney(remaining)}`}</span>
                <span>Objetivo: ${formatMoney(target)}</span>
            </div>
        `;
        listEl.appendChild(card);
    });
    safeRenderIcons();
}

// ==========================================
// RENDERIZADO GENERAL DE LISTAS Y PANELES
// ==========================================
function renderExtraIncomeList() {
    const listEl = document.getElementById('extraIncomeList');
    if (!listEl) return;

    if (!state.ingresosExtras.length) {
        listEl.innerHTML = `<p class="text-xs text-slate-500 text-center py-4">Sin ingresos extras o movimientos registrados este mes.</p>`;
        return;
    }

    listEl.innerHTML = '';
    state.ingresosExtras.forEach(item => {
        const amt = Number(item.amount) || 0;
        const isPos = amt >= 0;
        const row = document.createElement('div');
        row.className = 'flex items-center justify-between p-3 rounded-xl bg-slate-950/80 border border-slate-800/80';
        row.innerHTML = `
            <div class="min-w-0">
                <p class="text-xs sm:text-sm font-semibold text-white truncate">${escapeHTML(item.name)}</p>
                <span class="text-[10px] uppercase font-bold ${isPos ? 'text-emerald-400' : 'text-rose-400'}">${isPos ? 'Ingreso / Abono' : 'Retiro / Ajuste'}</span>
            </div>
            <div class="flex items-center gap-2.5 shrink-0">
                <span class="text-xs sm:text-sm font-extrabold ${isPos ? 'text-emerald-400' : 'text-rose-400'}">${isPos ? '+' : ''}${formatMoney(amt)}</span>
                <button type="button" onclick="deleteExtraIncome('${item.id}')" class="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition cursor-pointer">
                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                </button>
            </div>
        `;
        listEl.appendChild(row);
    });
    safeRenderIcons();
}

function renderExpensesList() {
    const listEl = document.getElementById('expensesListContainer');
    const filterVal = document.getElementById('expenseFilterType')?.value || 'ALL';
    if (!listEl) return;

    const items = state.gastos.filter(g => filterVal === 'ALL' || g.type === filterVal);
    if (!items.length) {
        listEl.innerHTML = `<p class="text-xs text-slate-500 text-center py-6">No hay gastos registrados en esta categoría.</p>`;
        return;
    }

    listEl.innerHTML = '';
    items.forEach(g => {
        const isFixed = g.type === 'Fijo';
        const row = document.createElement('div');
        row.className = 'flex items-center justify-between p-3 rounded-xl bg-slate-950/80 border border-slate-800/80 gap-2';
        row.innerHTML = `
            <div class="min-w-0">
                <p class="text-xs sm:text-sm font-semibold text-white truncate">${escapeHTML(g.name)}</p>
                <span class="inline-block mt-0.5 text-[10px] font-bold px-2 py-0.5 rounded ${isFixed ? 'bg-amber-500/15 text-amber-300' : 'bg-rose-500/15 text-rose-300'}">${escapeHTML(g.type || 'Variable')}</span>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
                <span class="text-xs sm:text-sm font-extrabold text-rose-400 mr-1">-${formatMoney(g.amount)}</span>
                <button type="button" onclick="openEditExpenseModal('${g.id}')" title="Editar gasto" class="p-1.5 rounded-lg bg-slate-900 hover:bg-sky-500/20 text-slate-400 hover:text-sky-300 transition cursor-pointer">
                    <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                </button>
                <button type="button" onclick="deleteExpense('${g.id}')" title="Eliminar gasto" class="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition cursor-pointer">
                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                </button>
            </div>
        `;
        listEl.appendChild(row);
    });
    safeRenderIcons();
}

function refreshComputedPanelsOnly() {
    updateRegionCurrencyHeaderLabel();
    updateManualSavingsButtonLabel();

    const bal = computeBalances();
    const sav = computeSavingsSummary();

    const setEl = (id, text, className = null) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.textContent = text;
        if (className) el.className = className;
    };

    setEl('kpiTotalIncome', formatMoney(bal.totalIncome));
    setEl('kpiIncomeBreakdown', `Salario: ${formatMoney(bal.salarioFijo)} • Extras: ${formatMoney(bal.extrasIncome)}`);

    setEl('kpiTotalExpenses', formatMoney(bal.totalExpenses));
    setEl('kpiExpensesBreakdown', `Fijos: ${formatMoney(bal.fixedExpenses)} • Variables: ${formatMoney(bal.variableExpenses)}`);

    setEl('kpiPortfolioTotal', formatMoney(bal.portfolioTotal));
    setEl('kpiPortfolioBreakdown', `Invertido mes: ${formatMoney(bal.inversionesMes)} • Activos: ${bal.activeHoldingsCount}`);

    setEl('kpiAhorroTotal', formatMoney(bal.ahorroTotal));
    setEl('kpiAhorroBreakdown', `Aporte mes (${sav.totalMonthlyPct.toFixed(1)}%): ${formatMoney(bal.ahorroMonthly)} • ${sav.weightedApr.toFixed(1)}% APR`);

    setEl('kpiMonthBalance', formatMoney(bal.monthBalance), `text-xl sm:text-2xl font-extrabold mt-1 ${bal.monthBalance >= 0 ? 'text-emerald-400' : 'text-rose-400'}`);
    setEl('kpiEfectivoDisponible', formatMoney(bal.efectivoDisponible), `text-sm font-extrabold ${bal.efectivoDisponible >= 0 ? 'text-emerald-400' : 'text-rose-400'}`);

    setEl('salaryDisplayValue', formatMoney(bal.salarioFijo));
    setEl('salarySubBreakdown', `Extras netos: ${formatMoney(bal.extrasIncome)} • Total ingresos: ${formatMoney(bal.totalIncome)}`);
    setEl('ingresosTotalBadge', `Total: ${formatMoney(bal.totalIncome)}`);

    setEl('gastosFijosTotalBadge', formatMoney(bal.fixedExpenses));
    setEl('gastosVariablesTotalBadge', formatMoney(bal.variableExpenses));
    setEl('gastosTotalBadge', `Total: ${formatMoney(bal.totalExpenses)}`);

    const gainNative = bal.portfolioTotal - bal.portfolioCost;
    const gainPct = bal.portfolioCost > 0 ? (gainNative / bal.portfolioCost) * 100 : 0;
    setEl('invPortfolioValue', formatMoney(bal.portfolioTotal));
    setEl('invCostBasis', formatMoney(bal.portfolioCost));
    const gainEl = document.getElementById('invUnrealizedGain');
    if (gainEl) {
        const sign = gainNative >= 0 ? '+' : '';
        gainEl.textContent = `${sign}${formatMoney(gainNative)} (${sign}${gainPct.toFixed(2)}%)`;
        gainEl.className = `text-sm font-extrabold ${gainNative >= 0 ? 'text-emerald-400' : 'text-rose-400'}`;
    }

    const costInp = document.getElementById('portfolioCostBasisInput');
    if (costInp && document.activeElement !== costInp) {
        costInp.value = bal.portfolioCost > 0 ? bal.portfolioCost.toFixed(2) : '';
    }

    setEl('ahorroSaldoTotalBadge', formatMoney(sav.totalCurrentSavings));
    setEl('ahorroMonthlyContribText', formatMoney(sav.totalMonthlyContribution));
    setEl('ahorroPrevBalanceText', formatMoney(sav.totalPrevBalance));
    setEl('ahorroCurrentTotalText', formatMoney(sav.totalCurrentSavings));

    renderAssetsCards();
    renderPortfolioSimulator();
    renderSavingsProjection();
    renderGoalsList();
    updateMarketSyncBadge(marketSyncActive ? 'Selectivo 15s' : 'Pausado', marketSyncActive);
}

function renderAll() {
    renderExtraIncomeList();
    renderExpensesList();
    renderSavingsAccountsPanel();
    refreshComputedPanelsOnly();
    recalculateTradePreview();
    safeRenderIcons();
}

// ==========================================
// INICIALIZACIÓN
// ==========================================
document.addEventListener('DOMContentLoaded', async () => {
    loadState();
    initHeaderAndQuote();
    populateBrokerSelect('hapi');
    populateWithdrawAssetSelect();
    ensureEditableOptionInSelect('withdrawChannelSelect');
    ensureTradeSearchInputMounted();

    const currentTradeSym = document.getElementById('tradeAssetSelect')?.value || 'SPY';
    populateAssetSelectElement('tradeAssetSelect', currentTradeSym);
    syncTradeSearchInputWithSelectedAsset(document.getElementById('tradeAssetSelect')?.value || 'SPY');

    setTradeSide(tradeSide);
    setTradeUnitMode(tradeUnitMode);
    toggleEditableCommissionContainer('funds');
    toggleEditableCommissionContainer('trade');
    toggleEditableCommissionContainer('withdraw');
    switchTab('ingresos', false);
    renderAll();

    if (!state.regionConfigured) {
        openRegionCurrencyModal();
    }

    refreshLiveFxRates().then(() => {
        refreshComputedPanelsOnly();
        recalculateTradePreview();
    });

    await refreshMarketPrices(false);
    startMarketAutoSync();

    document.addEventListener('visibilitychange', () => {
        if (!document.hidden && marketSyncActive) {
            SelectiveLivePriceEngine.runNow(() => state.assets, handleSelectivePriceUpdate);
        }
    });
});
