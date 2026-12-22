import express from 'express';
import request from 'supertest';
import { createLogger, getLogger } from '../../src/config/logger';
import { handleError } from '../../src/middleware/errors';
import { requestLogger } from '../../src/middleware/requestLogger';

function captureLogs() {
  const lines: string[] = [];
  const logger = createLogger('info', { write: line => { lines.push(line); } });
  return { logger, lines };
}

it('filters debug events and removes sensitive structured fields', () => {
  const { logger, lines } = captureLogs();
  logger.debug('Hidden debug event');
  logger.info({
    event: 'example',
    password: 'private-password',
    user: { passwordHash: 'private-hash' },
    data: { accessToken: 'private-access', refreshToken: 'private-refresh' },
    req: { headers: { authorization: 'private-token' }, body: { name: 'private-body' } },
    err: new Error('private-exception'),
  }, 'Example');
  expect(lines).toHaveLength(1);
  expect(lines[0]).not.toContain('private-');
  expect(JSON.parse(lines[0]).event).toBe('example');
});

it('correlates concurrent HTTP and service events without logging raw inputs', async () => {
  const { logger, lines } = captureLogs();
  const app = express();
  app.use(requestLogger(logger));
  app.post('/example/:id', async (req, res) => {
    if (req.get('authorization') !== 'Bearer private-token') {
      res.sendStatus(401);
      return;
    }
    await Promise.resolve();
    getLogger().info({ event: 'example.saved' }, 'Saved');
    res.sendStatus(201);
  });
  const responses = await Promise.all([1, 2].map(index =>
    request(app).post('/example/private-' + index + '?secret=private-query')
      .set('Authorization', 'Bearer private-token').send({ password: 'private-password' }).expect(201)));
  const events = lines.map(line => JSON.parse(line));
  expect(lines.join('')).not.toContain('private-');
  expect(events).toHaveLength(4);
  for (const response of responses) {
    const related = events.filter(entry => entry.reqId === response.headers['x-request-id']);
    expect(related.map(entry => entry.event)).toEqual(['example.saved', 'http.request']);
    expect(related[1]).toMatchObject({ status: 201, method: 'POST', route: '/example/:id' });
  }
});

it('records server failures without exposing exception messages or query values', async () => {
  const { logger, lines } = captureLogs();
  const app = express();
  app.use(requestLogger(logger));
  app.get('/failure', () => { throw new TypeError('private-details'); });
  app.use(handleError);
  await request(app).get('/failure?token=private-token').expect(500);
  expect(lines.join('')).not.toContain('private-');
  expect(JSON.parse(lines[0])).toMatchObject({ level: 50, event: 'http.failure', cause: 'type_error' });
});
