/**
 * The version check's decisions: each refusal beside the same facts one step from passing, so each test is a pair that changes one
 * fact and must disagree.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { callOf, decideVersion, difference, fitting } from './version.mjs';

const ADDED = '### Added\n\n- A new part.';
const BREAKING = '### Breaking\n\n- A name renamed.\n\n### Added\n\n- A new part.';
const FIXED = '### Fixed\n\n- A fix.';

describe('the version check', () => {
  it('the difference decides the call: a removed or changed line is Breaking, added lines alone an addition, none a fix', () => {
    assert.equal(callOf({ removed: 1, added: 3 }), 'breaking');
    assert.equal(callOf({ removed: 0, added: 3 }), 'addition');
    assert.equal(callOf({ removed: 0, added: 0 }), 'fix');
    assert.deepEqual(difference({ 'api.txt': 'a\nb\n', 'hooks.txt': 'x\n' }, { 'api.txt': 'a\nc\n', 'hooks.txt': 'x\ny\n' }), {
      removed: 1,
      added: 2,
    });
  });

  it('under 0.x a Breaking release and an addition are the next minor and a fix the next patch; from 1.0, a major, a minor and a patch', () => {
    assert.equal(fitting('0.4.1', 'breaking'), '0.5.0');
    assert.equal(fitting('0.4.1', 'addition'), '0.5.0');
    assert.equal(fitting('0.4.1', 'fix'), '0.4.2');
    assert.equal(fitting('1.2.3', 'breaking'), '2.0.0');
    assert.equal(fitting('1.2.3', 'addition'), '1.3.0');
    assert.equal(fitting('1.2.3', 'fix'), '1.2.4');
  });

  it('a version still the last release holds nothing; a moved one is held', () => {
    assert.equal(decideVersion({ last: '0.4.1', version: '0.4.1', removed: 3, added: 9, section: null }).ok, true);
    assert.equal(decideVersion({ last: '0.4.1', version: '0.4.2', removed: 3, added: 9, section: null }).ok, false);
  });

  it('a patch version against a difference that calls for a minor is refused, naming the call and the version that fits; the minor passes', () => {
    const refused = decideVersion({ last: '0.4.1', version: '0.4.2', removed: 0, added: 5, section: ADDED });
    assert.equal(refused.ok, false);
    assert.match(refused.refusals.join('\n'), /calls for an addition \(lines added alone\), so the version is 0\.5\.0, not 0\.4\.2/);
    assert.equal(decideVersion({ last: '0.4.1', version: '0.5.0', removed: 0, added: 5, section: ADDED }).ok, true);
  });

  it('a minor with no ### Breaking against a removed line is refused; the same minor with the part passes', () => {
    const refused = decideVersion({ last: '0.4.1', version: '0.5.0', removed: 2, added: 5, section: ADDED });
    assert.equal(refused.ok, false);
    assert.match(refused.refusals.join('\n'), /removes or changes 2 line\(s\), so 0\.5\.0's section needs a ### Breaking part/);
    assert.equal(decideVersion({ last: '0.4.1', version: '0.5.0', removed: 2, added: 5, section: BREAKING }).ok, true);
  });

  it('a Breaking part with no removed line is refused; the same section without it passes', () => {
    const refused = decideVersion({ last: '0.4.1', version: '0.5.0', removed: 0, added: 5, section: BREAKING });
    assert.equal(refused.ok, false);
    assert.match(refused.refusals.join('\n'), /has a ### Breaking part, and the difference removes or changes no line/);
    assert.equal(decideVersion({ last: '0.4.1', version: '0.5.0', removed: 0, added: 5, section: ADDED }).ok, true);
  });

  it('a minor where the difference moves no line is refused as a fix; the patch passes', () => {
    const refused = decideVersion({ last: '0.4.1', version: '0.5.0', removed: 0, added: 0, section: FIXED });
    assert.equal(refused.ok, false);
    assert.match(refused.refusals.join('\n'), /calls for a fix \(no line moved\), so the version is 0\.4\.2, not 0\.5\.0/);
    assert.equal(decideVersion({ last: '0.4.1', version: '0.4.2', removed: 0, added: 0, section: FIXED }).ok, true);
  });

  it('a version with no changelog section is refused; with one it passes', () => {
    assert.match(
      decideVersion({ last: '0.4.1', version: '0.4.2', removed: 0, added: 0, section: null }).refusals.join('\n'),
      /no section for 0\.4\.2/,
    );
    assert.equal(decideVersion({ last: '0.4.1', version: '0.4.2', removed: 0, added: 0, section: FIXED }).ok, true);
  });

  it('a skipped number is refused; from 0.x, 1.0.0 is taken whatever the call', () => {
    assert.equal(decideVersion({ last: '0.4.1', version: '0.6.0', removed: 0, added: 5, section: ADDED }).ok, false);
    assert.equal(decideVersion({ last: '0.4.1', version: '1.0.0', removed: 0, added: 0, section: FIXED }).ok, true);
    assert.equal(decideVersion({ last: '1.4.1', version: '2.0.0', removed: 0, added: 0, section: FIXED }).ok, false);
  });
});
