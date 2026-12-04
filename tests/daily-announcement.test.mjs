import assert from 'node:assert/strict';
import {
  KNOWN_DAILY_MESSAGE_ID, KNOWN_DAILY_CHANNEL_ID, CELEBRATION_MESSAGE_ID, CELEBRATION_CHANNEL_ID, initialDailyAnnouncements,
  restoreDailyAnnouncements, shouldCheckAnnouncement, findTargetMessage,
  latestDailyCode, markDailyCodeRead, notePreviouslyProcessedCode, baselineAnnouncement
} from '../features/monitor/daily-announcement.mjs';

const today = new Date('2026-11-28T15:00:00Z');
const tomorrow = new Date('2026-11-29T15:00:00Z');
const saved = restoreDailyAnnouncements({
  [KNOWN_DAILY_MESSAGE_ID]: { channelId: null, observedCodes: ['OLDCODE1', 'GB783F4166'] }
});
assert.equal(saved[KNOWN_DAILY_MESSAGE_ID].channelId, KNOWN_DAILY_CHANNEL_ID);
assert.equal(saved[KNOWN_DAILY_MESSAGE_ID].lastReadCode, 'GB783F4166');
assert.equal('observedCodes' in saved[KNOWN_DAILY_MESSAGE_ID], false);

const celebration = initialDailyAnnouncements()[CELEBRATION_MESSAGE_ID];
assert.equal(celebration.channelId, CELEBRATION_CHANNEL_ID);
assert.equal(celebration.baselinePending, true);
assert.equal(baselineAnnouncement(celebration, { content: 'Gift Codes: `OLDCODE1` `OLDCODE2`' }, today), true);
assert.equal(celebration.lastReadCode, 'OLDCODE2');
assert.equal(celebration.baselinePending, false);
assert.equal(shouldCheckAnnouncement(celebration, today), false);
assert.equal(restoreDailyAnnouncements({ [CELEBRATION_MESSAGE_ID]: celebration })[CELEBRATION_MESSAGE_ID].baselinePending, false);

const state = { dailyAnnouncements: initialDailyAnnouncements(), processedCodes: {} };
const known = state.dailyAnnouncements[KNOWN_DAILY_MESSAGE_ID];
known.lastReadCode = 'GB783F4166';
const yesterdayEdit = {
  timestamp: '2026-11-23T00:00:00Z', edited_timestamp: '2026-11-28T02:05:57Z',
  content: 'Daily Gift Codes\n\`GB17484B8A\`\n\`GB783F4166\`'
};
assert.equal(latestDailyCode(known, yesterdayEdit, today), null);
const todayEdit = { ...yesterdayEdit, edited_timestamp: '2026-11-28T15:01:00Z',
  content: yesterdayEdit.content + '\n\`NEWCODE2\`' };
assert.equal(latestDailyCode(known, todayEdit, today), 'NEWCODE2');
assert.equal(latestDailyCode(known, { ...todayEdit, content: '', embeds: [{ description: todayEdit.content }] }, today), 'NEWCODE2');
markDailyCodeRead(state, { [KNOWN_DAILY_MESSAGE_ID]: ['NEWCODE2'] }, 'NEWCODE2', today);
assert.equal(known.lastReadCode, 'NEWCODE2');
assert.equal(shouldCheckAnnouncement(known, today), false);
assert.equal(shouldCheckAnnouncement(known, tomorrow), true);
assert.equal(latestDailyCode(known, todayEdit, tomorrow), null);

const other = { messageId: 'other', channelId: 'second', lastReadCode: null, completedOn: null };
state.dailyAnnouncements.other = other;
notePreviouslyProcessedCode(other, 'ALREADY1', '2026-11-28T15:02:00Z', today);
assert.equal(other.lastReadCode, 'ALREADY1');
assert.equal(shouldCheckAnnouncement(other, today), false);
assert.equal(findTargetMessage([{ id: 'neighbor' }, { id: KNOWN_DAILY_MESSAGE_ID }], KNOWN_DAILY_MESSAGE_ID)?.id, KNOWN_DAILY_MESSAGE_ID);
console.log('daily-announcement tests passed');
