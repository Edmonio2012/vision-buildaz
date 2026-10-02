const test = require('node:test');
const assert = require('node:assert/strict');
require('reflect-metadata');
const { AiService, validateProposal } = require('../dist/ai/ai.service');
const { AiController, SuggestDto } = require('../dist/ai/ai.controller');
const { SupabaseAdminGuard } = require('../dist/auth/supabase-admin.guard');
const { plainToInstance } = require('class-transformer');
const { validate } = require('class-validator');

const input = { prompt: 'Make this warmer', page: '/', consentToSendToGemini: true, elements: [{ id: 'e1', tag: 'h1', text: 'Hello', appearance: '{}', textEditable: true }] };
const proposal = { summary: 'Warmer copy', changes: [{ id: 'e1', property: 'text', value: 'Welcome home', reason: 'More welcoming' }] };

test('accepts text and safe styling, rejects unknown targets and executable properties', () => {
  assert.deepEqual(validateProposal(proposal, input), proposal);
  for (const change of [
    { id: 'missing', property: 'text', value: 'bad' },
    { id: 'e1', property: 'innerHTML', value: '<script>alert(1)</script>' },
    { id: 'e1', property: 'backgroundColor', value: 'url(https://example.test/track)' },
    { id: 'e1', property: '__proto__', value: 'bad' },
    { id: 'e1', property: 'fontSize', value: '12px;display:none' }
  ]) assert.throws(() => validateProposal({ summary: '', changes: [{ ...change, reason: '' }] }, input));
  assert.throws(() => validateProposal(proposal, { ...input, elements: [{ ...input.elements[0], textEditable: false }] }));
});
test('DTO rejects missing consent, oversized prompts, unknown fields and invalid elements', async () => {
  for (const payload of [{ ...input, consentToSendToGemini: false }, { ...input, prompt: 'x'.repeat(2001) }, { ...input, elements: [] }, { ...input, script: 'unsafe' }]) {
    const errors = await validate(plainToInstance(SuggestDto, payload), { whitelist: true, forbidNonWhitelisted: true });
    assert.ok(errors.length > 0);
  }
});
test('AI controller requires the real Supabase admin guard', async () => {
  assert.ok(Reflect.getMetadata('__guards__', AiController).includes(SupabaseAdminGuard));
  const guard = new SupabaseAdminGuard({});
  await assert.rejects(guard.canActivate({ switchToHttp: () => ({ getRequest: () => ({ header: () => undefined }) }) }), error => error.getStatus() === 401);
});
test('Gemini integration: consent, missing key, structured output, quotas and failure handling (all mocked)', async () => {
  const originalFetch = global.fetch;
  const originalKey = process.env.GEMINI_API_KEY;
  let calls = 0;
  global.fetch = async (_url, options) => {
    calls++;
    assert.equal(options.headers['x-goog-api-key'], 'test-only-not-a-real-key');
    assert.equal(JSON.parse(options.body).generationConfig.responseMimeType, 'application/json');
    return new Response(JSON.stringify({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(proposal) }] } }] }));
  };
  try {
    delete process.env.GEMINI_API_KEY;
    await assert.rejects(new AiService().suggest(input, 'a'), error => error.getStatus() === 503);
    process.env.GEMINI_API_KEY = 'test-only-not-a-real-key';
    await assert.rejects(new AiService().suggest({ ...input, consentToSendToGemini: false }, 'a'), error => error.getStatus() === 400);
    assert.equal(calls, 0);
    const service = new AiService();
    for (let index = 0; index < 8; index++) assert.deepEqual(await service.suggest(input, 'a'), proposal);
    await assert.rejects(service.suggest(input, 'a'), error => error.getStatus() === 429);
    assert.equal(calls, 8);
    global.fetch = async () => new Response('provider-private-detail', { status: 403 });
    await assert.rejects(new AiService().suggest(input, 'b'), error => error.getStatus() === 503 && !error.message.includes('provider-private-detail'));
    global.fetch = async () => { throw new Error('timeout'); };
    await assert.rejects(new AiService().suggest(input, 'c'), error => error.getStatus() === 503);
    global.fetch = async () => new Response(JSON.stringify({ candidates: [{ finishReason: 'MAX_TOKENS' }] }));
    await assert.rejects(new AiService().suggest(input, 'd'), error => error.getStatus() === 502);
  } finally { global.fetch = originalFetch; if (originalKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = originalKey; }
});
