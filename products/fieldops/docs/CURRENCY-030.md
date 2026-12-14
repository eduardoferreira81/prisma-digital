# Operational currency and historical amounts
A workspace uses exactly one operational currency. In **Settings & backup → Edit workspace**, select the currency before adding financial records. A workspace with financial values, including a stored zero or reusable quote with saved rates, cannot change currency. Contacts by themselves do not lock the selection. Default and historical 0.1/0.2 workspaces use USD. Loading a backup preserves its original currency and denomination; it cannot replace a populated workspace in another currency. This avoids reinterpreting historical amounts under a different unit. There is no exchange-rate service, automatic conversion, multi-currency balance, or tax advice.

Supported minor-unit scales:
- 0 places: CLP, JPY, KRW.
- 2 places: AUD, BRL, CAD, CHF, EUR, GBP, USD.
- 3 places: BHD, JOD, KWD, OMR, TND.

All stored values are integer minor units. Existing code properties ending in `Cents` retain their schema names for compatibility; the workspace ISO currency sets their scale. Example: `1234` is ¥1,234 in JPY, $12.34 in USD, or KWD 1.234 in KWD. Entry uses a period, without grouping separators or scientific notation, and rejects excess decimal precision. Negative inputs are also subject to the applicable operation's validation, for example a selling price cannot be negative. Percentages and tax basis points are dimensionless and unchanged.

Line price and cost = `round_half_up(integer minor-unit price × quantity_thousandths / 1000)` for the nonnegative quote values. Tax rounds half-up to a minor unit after applying the configured basis-point rate to the apportioned taxable amount. This is an operational model, not jurisdiction-aware tax treatment. As an independently checked edge case, one minor unit × 0.500 rounds to 1, and 50% of that taxable amount rounds to 1, for a total of 2 minor units; the displays are ¥2, R$0.02, and KWD 0.002 in the corresponding workspaces.

Report/PDF headings identify workspace currency. Monetary CSV values are integer minor units; non-USD columns identify their code in the heading and non-USD catalog exports include a `Currency` column. A non-USD catalog import must supply a matching currency in rows with monetary values; mismatched currencies are rejected without posting. Historical USD catalog files with legacy cents headers and no code remain supported.
