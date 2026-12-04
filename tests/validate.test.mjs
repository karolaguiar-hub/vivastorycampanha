import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateSubmission, CAMPAIGN } from '../server/validate.mjs';

function baseBody(overrides = {}) {
  return {
    campanha: CAMPAIGN,
    titulo: 'A receita da avó',
    genero: 'Drama',
    ep1: 'Ana fecha a confeitaria.',
    ep2: 'Um investidor aparece.',
    ep3: 'Ela recusa e vende na calçada.',
    nome: 'Ana',
    email: 'ana@example.com',
    maior_18: true,
    aceite_regulamento: true,
    ...overrides
  };
}

test('accepts a well-formed submission', () => {
  const result = validateSubmission(baseBody());
  assert.equal(result.ok, true);
  assert.equal(result.value.email, 'ana@example.com');
  assert.equal(result.value.maior_18, true);
});

test('lowercases and trims the email', () => {
  const result = validateSubmission(baseBody({ email: '  Ana@Example.com  ' }));
  assert.equal(result.ok, true);
  assert.equal(result.value.email, 'ana@example.com');
});

test('rejects an unknown campaign', () => {
  const result = validateSubmission(baseBody({ campanha: 'outra-coisa' }));
  assert.equal(result.ok, false);
  assert.equal(result.error, 'unknown_campaign');
});

test('rejects an invalid email', () => {
  const result = validateSubmission(baseBody({ email: 'not-an-email' }));
  assert.equal(result.ok, false);
  assert.equal(result.error, 'invalid_email');
});

test('requires maior_18 to be exactly true', () => {
  const result = validateSubmission(baseBody({ maior_18: false }));
  assert.equal(result.ok, false);
  assert.equal(result.error, 'maior_18_required');
});

test('requires aceite_regulamento to be exactly true', () => {
  const result = validateSubmission(baseBody({ aceite_regulamento: 'sim' }));
  assert.equal(result.ok, false);
  assert.equal(result.error, 'aceite_required');
});

test('requires the three episodes', () => {
  const result = validateSubmission(baseBody({ ep2: '   ' }));
  assert.equal(result.ok, false);
  assert.equal(result.error, 'episodios_required');
});

test('requires a name', () => {
  const result = validateSubmission(baseBody({ nome: '' }));
  assert.equal(result.ok, false);
  assert.equal(result.error, 'nome_required');
});

test('caps oversized fields instead of rejecting them', () => {
  const result = validateSubmission(baseBody({ titulo: 'x'.repeat(5000) }));
  assert.equal(result.ok, true);
  assert.equal(result.value.titulo.length, 200);
});

test('rejects a non-object body', () => {
  const result = validateSubmission(null);
  assert.equal(result.ok, false);
  assert.equal(result.error, 'invalid_body');
});
