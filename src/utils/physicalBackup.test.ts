import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialSeedTournaments } from '../data/seedData';
import { decodePhysicalBackup, encodePhysicalBackup, mergePhysicalBackup } from './physicalBackup';

test('round trips physical records without dropping fixtures and results', () => {
  const seeded = createInitialSeedTournaments();
  assert.deepEqual(decodePhysicalBackup(encodePhysicalBackup(seeded)), JSON.parse(JSON.stringify(seeded)));
});

test('restoration preserves newer local records and adds missing records only once', () => {
  const [original] = createInitialSeedTournaments();
  const local = { ...original, title: 'Güncel kayıt' };
  const other = { ...original, id: 'backup-only' };
  assert.deepEqual(mergePhysicalBackup([local], [original, other, other]), [local, other]);
});

test('rejects invalid version, broken fixture arrays, duplicate IDs and dangling match references', () => {
  const encoded = encodePhysicalBackup(createInitialSeedTournaments());
  const mutated = (change: (p: ReturnType<typeof JSON.parse>) => void) => {
    const input = JSON.parse(encoded);
    change(input);
    return JSON.stringify(input);
  };
  for(const raw of [
    '{', mutated(p => p.version=2),
  ]) assert.throws(() => decodePhysicalBackup(raw), /geçerli/);
  assert.throws(() => decodePhysicalBackup(mutated(p => p.tournaments[0].rounds[0].matches=null)), /geçerli/);
  assert.throws(() => decodePhysicalBackup(mutated(p => p.tournaments.push(p.tournaments[0]))), /geçerli/);
  assert.throws(() => decodePhysicalBackup(mutated(p => p.tournaments[0].rounds[0].matches[0].nextMatchId='not-found')), /geçerli/);
});
