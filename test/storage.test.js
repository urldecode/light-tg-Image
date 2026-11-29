const assert = require('assert');
const { createMockKV, installFetchMock, makeContext, muteConsole } = require('./helpers');

describe('telegram storage', function () {
  let restoreConsole;
  let fetchMock;

  beforeEach(function () {
    restoreConsole = muteConsole();
  });

  afterEach(function () {
    if (fetchMock) {
      fetchMock.restore();
      fetchMock = null;
    }
    restoreConsole();
  });

  it('fails clearly when Telegram configuration is missing', async function () {
    const { onRequestPost } = await import('../functions/upload.js');

    const formData = new FormData();
    formData.append('file', new File(['image-bytes'], 'cat.png', { type: 'image/png' }));

    const res = await onRequestPost(makeContext({
      request: new Request('https://example.com/upload', { method: 'POST', body: formData }),
      env: {},
    }));

    assert.strictEqual(res.status, 500);
    const body = JSON.parse(await res.text());
    assert.ok(body.error.includes('TG_Bot_Token'), body.error);
  });

  it('serves short ids from telegra.ph and long ids from the Bot API', async function () {
    const { onRequest } = await import('../functions/file/[id].js');

    // Long Bot API id (> 33 chars) requires a getFile request first.
    fetchMock = installFetchMock(async (url) => {
      const href = String(url);
      if (href.includes('/getFile')) {
        return new Response(JSON.stringify({ ok: true, result: { file_path: 'documents/cat.png' } }), {
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('bot-api-bytes', {
        headers: { 'Content-Type': 'application/octet-stream' },
      });
    });

    const longId = 'AgACAgEAAxkDAAMDZt1Gzs4W8dQPWiQJxO5YSH5X.png';
    const res = await onRequest(makeContext({
      request: new Request('https://example.com/file/' + longId),
      env: { TG_Bot_Token: 'token', TG_Chat_ID: '-100' },
      params: { id: longId },
    }));

    assert.strictEqual(res.status, 200);
    assert.strictEqual(await res.text(), 'bot-api-bytes');
  });

  it('returns the upstream 404 for unknown files', async function () {
    const { onRequest } = await import('../functions/file/[id].js');

    fetchMock = installFetchMock(async () => new Response('not found', { status: 404 }));

    const res = await onRequest(makeContext({
      request: new Request('https://example.com/file/missing.png'),
      env: {},
      params: { id: 'missing.png' },
    }));

    assert.strictEqual(res.status, 404);
  });
});
