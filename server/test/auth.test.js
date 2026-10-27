import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createSessionToken,
  hashPassword,
  hashSessionToken,
  readCookie,
  verifyPassword,
} from '../src/auth.js';

test('password hashes are salted and can be verified', async () => {
  const first = await hashPassword('a secure example password');
  const second = await hashPassword('a secure example password');

  assert.notEqual(first, second);
  assert.equal(await verifyPassword('a secure example password', first), true);
  assert.equal(await verifyPassword('incorrect password', first), false);
});

test('password verification safely rejects malformed hashes', async () => {
  assert.equal(await verifyPassword('password', 'not-a-valid-hash'), false);
  assert.equal(await verifyPassword('password', 'scrypt$salt$abcd'), false);
});

test('session tokens are unpredictable and only stored as hashes', () => {
  const first = createSessionToken();
  const second = createSessionToken();

  assert.equal(first.length, 64);
  assert.notEqual(first, second);
  assert.notEqual(hashSessionToken(first), first);
  assert.equal(hashSessionToken(first), hashSessionToken(first));
});

test('cookie parser returns the requested cookie without confusing names', () => {
  assert.equal(readCookie('other=value; gameshelf_session=abc%20123', 'gameshelf_session'), 'abc 123');
  assert.equal(readCookie('gameshelf_session_extra=nope', 'gameshelf_session'), null);
  assert.equal(readCookie('', 'gameshelf_session'), null);
});
