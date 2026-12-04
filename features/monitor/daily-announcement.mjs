import { extractGiftCodes, messageText } from "./gift-code-parser.mjs";

export const KNOWN_DAILY_MESSAGE_ID = "1574605667296092202";
export const KNOWN_DAILY_CHANNEL_ID = "1343771733173473311";
export const KNOWN_DAILY_EXPIRY = "2026-12-03T00:00:00Z";
export const CELEBRATION_MESSAGE_ID = "1577144065558974476";
export const CELEBRATION_CHANNEL_ID = "1343771733173473311";
export const CELEBRATION_EXPIRY = "2026-12-16T00:00:00Z";

export function todayKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(date);
  const part = type => parts.find(item => item.type === type).value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function initialDailyAnnouncements() {
  return { [KNOWN_DAILY_MESSAGE_ID]: {
    messageId: KNOWN_DAILY_MESSAGE_ID, channelId: KNOWN_DAILY_CHANNEL_ID,
    completedOn: null, lastReadCode: null, expiresAt: KNOWN_DAILY_EXPIRY
  }, [CELEBRATION_MESSAGE_ID]: {
    messageId: CELEBRATION_MESSAGE_ID, channelId: CELEBRATION_CHANNEL_ID,
    completedOn: null, lastReadCode: null, expiresAt: CELEBRATION_EXPIRY,
    baselinePending: true
  } };
}

export function restoreDailyAnnouncements(saved = {}) {
  const restored = { ...initialDailyAnnouncements(), ...saved };
  for (const [messageId, value] of Object.entries(restored)) {
    const announcement = { ...value };
    if (!announcement.lastReadCode && Array.isArray(announcement.observedCodes)) {
      announcement.lastReadCode = announcement.observedCodes.at(-1) || null;
    }
    delete announcement.observedCodes;
    delete announcement.pendingCodes;
    delete announcement.lastEditedTimestamp;
    restored[messageId] = announcement;
  }
  restored[KNOWN_DAILY_MESSAGE_ID] = {
    ...initialDailyAnnouncements()[KNOWN_DAILY_MESSAGE_ID],
    ...restored[KNOWN_DAILY_MESSAGE_ID],
    messageId: KNOWN_DAILY_MESSAGE_ID,
    channelId: KNOWN_DAILY_CHANNEL_ID
  };
  restored[CELEBRATION_MESSAGE_ID] = {
    ...initialDailyAnnouncements()[CELEBRATION_MESSAGE_ID],
    ...restored[CELEBRATION_MESSAGE_ID],
    messageId: CELEBRATION_MESSAGE_ID,
    channelId: CELEBRATION_CHANNEL_ID
  };
  return restored;
}

export function baselineAnnouncement(announcement, message, date = new Date()) {
  const codes = extractGiftCodes(messageText(message));
  if (!codes.length) return false;
  announcement.lastReadCode = codes.at(-1);
  announcement.completedOn = todayKey(date);
  announcement.baselinePending = false;
  return true;
}

export function shouldCheckAnnouncement(announcement, date = new Date()) {
  return announcement.completedOn !== todayKey(date) &&
    (!announcement.expiresAt || Date.parse(announcement.expiresAt) > date.getTime());
}

export function findTargetMessage(messages, messageId) {
  return Array.isArray(messages)
    ? messages.find(message => String(message.id) === String(messageId))
    : undefined;
}

export function latestDailyCode(announcement, message, date = new Date()) {
  const stamp = message.edited_timestamp || message.timestamp;
  if (!stamp || !Number.isFinite(Date.parse(stamp)) ||
      todayKey(new Date(stamp)) !== todayKey(date)) return null;
  const code = extractGiftCodes(messageText(message)).at(-1) || null;
  return code && code !== announcement.lastReadCode ? code : null;
}

export function markDailyCodeRead(state, codesByMessage, code, date = new Date()) {
  for (const [messageId, codes] of Object.entries(codesByMessage)) {
    if (!codes.includes(code) || !state.dailyAnnouncements[messageId]) continue;
    state.dailyAnnouncements[messageId].lastReadCode = code;
    state.dailyAnnouncements[messageId].completedOn = todayKey(date);
  }
}

export function notePreviouslyProcessedCode(announcement, code, processedAt, date = new Date()) {
  announcement.lastReadCode = code;
  if (processedAt && Number.isFinite(Date.parse(processedAt)) &&
      todayKey(new Date(processedAt)) === todayKey(date)) {
    announcement.completedOn = todayKey(date);
  }
}
