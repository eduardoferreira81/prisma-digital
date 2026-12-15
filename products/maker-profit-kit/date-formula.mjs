// Build an ISO date without locale-dependent Excel number format tokens.
// Concatenate padding outside numeric function arguments.
export function isoDateFormula(cell) {
  const month = 'MONTH(' + cell + ')', day = 'DAY(' + cell + ')';
  const pad = part => 'IF(' + part + '<10,"0","")&' + part;
  return 'YEAR(' + cell + ')&"-"&' + pad(month) + '&"-"&' + pad(day);
}
