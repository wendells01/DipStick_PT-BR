import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { checkFirmware, checkMap, doubleRead, verify } from './installer/safety.mjs';

const FLASH_SIZE = 262144;
const PAGE_SIZE = 2048;
const FIRMWARE_PATH = new URL('../dist/pt/H4.bin', import.meta.url);
const canonicalFirmware = new Uint8Array(await readFile(FIRMWARE_PATH));

const validMap = () => ({
  name: 'Internal Flash',
  segments: [{
    start: 0x08000000,
    end: 0x08040000,
    sectorSize: PAGE_SIZE,
    readable: true,
    writable: true,
    erasable: true,
  }],
});

const makeRead = (bytes) => async () => new Uint8Array(bytes);

test('checkFirmware accepts the canonical Portuguese H4 firmware', async () => {
  await assert.doesNotReject(checkFirmware(canonicalFirmware));
});

test('checkFirmware rejects other or invalid firmware bytes', async () => {
  await assert.rejects(checkFirmware(new Uint8Array([0x00, 0x01, 0x02])));
  await assert.rejects(checkFirmware(new Uint8Array()));
  await assert.rejects(checkFirmware(new ArrayBuffer(8)));
});

test('checkMap accepts the exact expected internal flash map', () => {
  assert.doesNotThrow(() => checkMap(validMap()));
});

test('checkMap rejects a wrong name, geometry, or unsafe permissions', () => {
  const wrongName = validMap();
  wrongName.name = 'External Flash';
  assert.throws(() => checkMap(wrongName));

  const wrongGeometry = validMap();
  wrongGeometry.segments[0].end -= PAGE_SIZE;
  assert.throws(() => checkMap(wrongGeometry));

  for (const permission of ['readable', 'writable', 'erasable']) {
    const unsafe = validMap();
    unsafe.segments[0][permission] = false;
    assert.throws(() => checkMap(unsafe));
  }
});

test('doubleRead returns a valid flash snapshot when reads match', async () => {
  const flash = new Uint8Array(FLASH_SIZE).fill(0xA5);
  const result = await doubleRead(makeRead(flash));
  assert.ok(result instanceof Uint8Array);
  assert.equal(result.length, FLASH_SIZE);
  assert.deepEqual(result, flash);
});

test('doubleRead rejects mismatching snapshots and invalid sizes', async () => {
  let count = 0;
  await assert.rejects(doubleRead(async () => {
    const bytes = new Uint8Array(FLASH_SIZE);
    if (++count === 2) bytes[0] = 1;
    return bytes;
  }));

  await assert.rejects(doubleRead(async () => new Uint8Array(FLASH_SIZE - 1)));
  await assert.rejects(doubleRead(async () => new Uint8Array(FLASH_SIZE + 1)));
});

test('verify accepts firmware replacement with FF page padding and preserved remainder', async () => {
  const before = new Uint8Array(FLASH_SIZE).fill(0x5A);
  const firmware = canonicalFirmware;
  const after = new Uint8Array(before);
  after.fill(0xFF, 0, Math.ceil(firmware.length / PAGE_SIZE) * PAGE_SIZE);
  after.set(firmware, 0);

  await assert.doesNotReject(verify(before, after, firmware));
});

test('verify rejects changed firmware bytes, unpadded page contents, or altered remainder', async () => {
  const before = new Uint8Array(FLASH_SIZE).fill(0x5A);
  const firmware = canonicalFirmware;
  const end = Math.ceil(firmware.length / PAGE_SIZE) * PAGE_SIZE;
  const expectedAfter = new Uint8Array(before);
  expectedAfter.fill(0xFF, 0, end);
  expectedAfter.set(firmware, 0);

  const wrongFirmware = new Uint8Array(expectedAfter);
  wrongFirmware[0] ^= 0xFF;
  await assert.rejects(verify(before, wrongFirmware, firmware));

  const unpadded = new Uint8Array(expectedAfter);
  unpadded[end - 1] = 0;
  await assert.rejects(verify(before, unpadded, firmware));

  const changedRemainder = new Uint8Array(expectedAfter);
  changedRemainder[end] ^= 0xFF;
  await assert.rejects(verify(before, changedRemainder, firmware));

  await assert.rejects(verify(before.subarray(1), expectedAfter, firmware));
  await assert.rejects(verify(before, expectedAfter.subarray(1), firmware));
});

test('protect the entire last page and reject same-size tampering', async()=>{
  const {checkRange}=await import('./installer/safety.mjs')
  checkRange(0x23800)
  assert.throws(()=>checkRange(0x23801))
  const bytes=canonicalFirmware.slice()
  bytes[100]^=1
  await assert.rejects(checkFirmware(bytes))
})

test('Lite Smith requires its own 128 KiB map, digest and 96 KiB application limit',async()=>{
  globalThis.location={search:'?model=H'}
  try {
    const h=await import('./installer/safety.mjs?lite-test')
    const bytes=new Uint8Array(await readFile(new URL('../dist/lite/H.bin',import.meta.url)))
    assert.equal(h.SIZE,131072)
    await h.checkFirmware(bytes)
    await assert.rejects(checkFirmware(bytes))
    await assert.rejects(h.checkFirmware(canonicalFirmware))
    bytes[320]^=1
    await assert.rejects(h.checkFirmware(bytes))
    h.checkRange(98304)
    assert.throws(()=>h.checkRange(98305))
    const map=validMap()
    assert.throws(()=>h.checkMap(map))
    map.segments[0].end=0x08020000
    h.checkMap(map)
    assert.throws(()=>checkMap(map))
    map.segments[0].end=0x08010000
    assert.throws(()=>h.checkMap(map))
  } finally {delete globalThis.location}
})
