import test from 'node:test';
import assert from 'node:assert/strict';
import { crc32, zipStore } from '../src/zip.mjs';

test('crc32 matches known vectors', () => {
  const enc = new TextEncoder();
  assert.equal(crc32(enc.encode('123456789')), 0xCBF43926);
  assert.equal(crc32(new Uint8Array(0)), 0);
});

test('zipStore writes a valid store-method ZIP with central directory', () => {
  const enc = new TextEncoder();
  const files = [
    { name: 'hello.txt', data: enc.encode('hello AgentReceipt') },
    { name: 'binary.bin', data: new Uint8Array([0, 1, 2, 3, 250, 251, 252, 253]) }
  ];
  const zip = zipStore(files);
  const dv = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  assert.equal(dv.getUint32(0, true), 0x04034b50, 'local file header signature');
  assert.equal(dv.getUint32(zip.length - 22, true), 0x06054b50, 'EOCD signature');
  assert.equal(dv.getUint16(zip.length - 12, true), 2, 'two entries');
  const names = []; let pos = 0;
  for (let i = 0; i < 2; i++) {
    assert.equal(dv.getUint32(pos, true), 0x04034b50);
    const size = dv.getUint32(pos + 18, true); const nlen = dv.getUint16(pos + 26, true); const xlen = dv.getUint16(pos + 28, true);
    names.push(new TextDecoder().decode(zip.slice(pos + 30, pos + 30 + nlen)));
    pos += 30 + nlen + xlen + size;
  }
  assert.deepEqual(names, ['hello.txt', 'binary.bin']);
  assert.equal(dv.getUint32(pos, true), 0x02014b50, 'central directory starts after data');
});
