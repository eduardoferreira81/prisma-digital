// Build an ISO date without locale-dependent Excel number format tokens.
export function isoDateFormula(cell) {
  return 'YEAR(' + cell + ')&"-"&RIGHT("0"&MONTH(' + cell + '),2)&"-"&RIGHT("0"&DAY(' + cell + '),2)';
}
