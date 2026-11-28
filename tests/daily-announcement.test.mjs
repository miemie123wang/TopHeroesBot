import assert from 'node:assert/strict';
import { KNOWN_DAILY_MESSAGE_ID, initialDailyAnnouncements, shouldCheckAnnouncement, completeAnnouncementsIfProcessed, findTargetMessage } from '../features/monitor/daily-announcement.mjs';

const today = new Date('2026-11-28T15:00:00Z');
const tomorrow = new Date('2026-11-29T15:00:00Z');
const state = { dailyAnnouncements: initialDailyAnnouncements(), processedCodes: {} };
state.dailyAnnouncements.other = { messageId: 'other', channelId: 'second', completedOn: null };
assert.equal(shouldCheckAnnouncement(state.dailyAnnouncements[KNOWN_DAILY_MESSAGE_ID], today), true);
assert.equal(shouldCheckAnnouncement(state.dailyAnnouncements.other, today), true);
completeAnnouncementsIfProcessed(state, { [KNOWN_DAILY_MESSAGE_ID]: ['GB17484B8A'], other: ['OTHER1'] }, today);
assert.equal(shouldCheckAnnouncement(state.dailyAnnouncements[KNOWN_DAILY_MESSAGE_ID], today), true);
state.processedCodes.GB17484B8A = { processedAt: '2026-11-28T15:01:00Z' };
completeAnnouncementsIfProcessed(state, { [KNOWN_DAILY_MESSAGE_ID]: ['GB17484B8A'], other: ['OTHER1'] }, today);
assert.equal(shouldCheckAnnouncement(state.dailyAnnouncements[KNOWN_DAILY_MESSAGE_ID], today), false);
assert.equal(shouldCheckAnnouncement(state.dailyAnnouncements.other, today), true);
assert.equal(shouldCheckAnnouncement(state.dailyAnnouncements[KNOWN_DAILY_MESSAGE_ID], tomorrow), true);
assert.equal(findTargetMessage([{ id: 'neighbor' }, { id: KNOWN_DAILY_MESSAGE_ID }], KNOWN_DAILY_MESSAGE_ID)?.id, KNOWN_DAILY_MESSAGE_ID);
assert.equal(findTargetMessage([{ id: 'neighbor' }], KNOWN_DAILY_MESSAGE_ID), undefined);
console.log('daily-announcement tests passed');
