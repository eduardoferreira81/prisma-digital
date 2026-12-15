import test from 'node:test';
import assert from 'node:assert/strict';
import { isoDateFormula } from './date-formula.mjs';

test('ISO date uses numeric date parts without localized format tokens', () => {
  const date = "'Start Here'!D7";
  assert.equal(isoDateFormula(date),
    `YEAR(${date})&"-"&IF(MONTH(${date})<10,"0","")&MONTH(${date})&"-"&IF(DAY(${date})<10,"0","")&DAY(${date})`);
});
