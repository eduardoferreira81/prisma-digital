// The desktop loads a generated CommonJS bundle of the same audited domain modules
// that the renderer imports as ESM. No runtime require() of ESM.
export {validatePurchaseManifest,activatePurchasing} from '../src/domain/purchase-manifest.mjs';
export {validateQuoteManifest} from '../src/domain/work.mjs';
export {validateAssurance} from '../src/domain/service-assurance-020.mjs';
export {isWorkspaceCurrency,assertCurrencyChange} from '../src/domain/currency-030.mjs';
export {validateAnalyticsSettings} from '../src/domain/analytics-030.mjs';
export {validateReportBuilder} from '../src/domain/report-builder-030.mjs';
export {collectLocalAlerts} from '../src/domain/alerts-030.mjs';
