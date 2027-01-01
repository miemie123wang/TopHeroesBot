import assert from 'node:assert/strict';
import { extractGiftCodes, isRollingAnnouncement, messageText } from '../features/monitor/gift-code-parser.mjs';

const firstDay = `Daily Thanksgiving Gift Codes
A new gift code will be released every day from November 24 to November 30.
1. \`GB17484B8A\` (Valid until: 26/11/2026)
2. locked`;
const secondDay = firstDay.replace('2. locked', '2. \`GBC4A8CB851\` (Valid until: 26/11/2026)');
assert.equal(isRollingAnnouncement(firstDay), true);
assert.deepEqual(extractGiftCodes(firstDay), ['GB17484B8A']);
assert.deepEqual(extractGiftCodes(secondDay), ['GB17484B8A', 'GBC4A8CB851']);
assert.deepEqual(extractGiftCodes(secondDay).filter(code => !extractGiftCodes(firstDay).includes(code)), ['GBC4A8CB851']);
const serverCelebration = `## 02 | [1,000-Server Celebration Check-In] Begins!
During the event, log in to the Gold Block website on consecutive days.
**Exclusive Event Gift Codes**
Unlock daily surprises for 7 consecutive days!
1\uFE0F\u20E3 \`GB11E21A6D\` Validity Period: Now- 2/12/2026
2\uFE0F\u20E3 \`GB8A376E536\` Validity Period: Now- 3/12/2026`;
assert.equal(isRollingAnnouncement(serverCelebration), true);
const embeddedCelebration = { content: "", embeds: [{ description: serverCelebration }] };
assert.equal(isRollingAnnouncement(messageText(embeddedCelebration)), true);
assert.deepEqual(extractGiftCodes(messageText(embeddedCelebration)), ['GB11E21A6D', 'GB8A376E536']);
assert.deepEqual(extractGiftCodes(serverCelebration), ['GB11E21A6D', 'GB8A376E536']);
const oneOffWithDailyCheckIn = `## Check In Daily for More Surprises!
Visit the Gold Block Website every day for Check-In Gifts.
## Your Exclusive Gift Code
**Gift Code:** \`GB0AB21B6A\`
**Valid until:** 06/12/2026`;
assert.equal(isRollingAnnouncement(oneOffWithDailyCheckIn), false);
assert.deepEqual(extractGiftCodes(oneOffWithDailyCheckIn), ['GB0AB21B6A']);
assert.deepEqual(extractGiftCodes('No code here: 30/11/2026'), []);
assert.deepEqual(extractGiftCodes('Redeem Code\nTURKEYTIME'), ['TURKEYTIME']);
assert.deepEqual(extractGiftCodes('Daily Gift Codes\n1. FIRST12\n\`SECOND34\`'), ['FIRST12', 'SECOND34']);
assert.deepEqual(extractGiftCodes('Gift codes\nPlease\nCreate\nComplete\nGB98C031A3C8'), ['GB98C031A3C8']);
console.log('gift-code-parser tests passed');
