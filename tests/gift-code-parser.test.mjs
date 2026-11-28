import assert from 'node:assert/strict';
import { extractGiftCodes, isRollingAnnouncement } from '../features/monitor/gift-code-parser.mjs';

const firstDay = `Daily Thanksgiving Gift Codes
A new gift code will be released every day from November 24 to November 30.
1. \`GB17484B8A\` (Valid until: 26/11/2026)
2. locked`;
const secondDay = firstDay.replace('2. locked', '2. \`GBC4A8CB851\` (Valid until: 26/11/2026)');
assert.equal(isRollingAnnouncement(firstDay), true);
assert.deepEqual(extractGiftCodes(firstDay), ['GB17484B8A']);
assert.deepEqual(extractGiftCodes(secondDay), ['GB17484B8A', 'GBC4A8CB851']);
assert.deepEqual(extractGiftCodes(secondDay).filter(code => !extractGiftCodes(firstDay).includes(code)), ['GBC4A8CB851']);
assert.deepEqual(extractGiftCodes('No code here: 30/11/2026'), []);
assert.deepEqual(extractGiftCodes('Redeem Code\nTURKEYTIME'), ['TURKEYTIME']);
console.log('gift-code-parser tests passed');
