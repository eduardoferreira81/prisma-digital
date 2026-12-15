import test from 'node:test';
import assert from 'node:assert/strict';
import { isoDateFormula } from './date-formula.mjs';

test('ISO date uses numeric date parts without localized format tokens', () => {
  assert.equal(isoDateFormula("'Start Here'!D7"),
    'YEAR(\'Start Here\'!D7)&"-"&RIGHT("0"&MONTH(\'Start Here\'!D7),2)&"-"&RIGHT("0"&DAY(\'Start Here\'!D7),2)');
});
