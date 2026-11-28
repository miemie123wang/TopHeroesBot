import { extractGiftCodes } from "./gift-code-parser.mjs";

export const KNOWN_DAILY_MESSAGE_ID = "1574605667296092202";
export const KNOWN_DAILY_CHANNEL_ID = "1343771733173473311";
export const KNOWN_DAILY_EXPIRY = "2026-12-03T00:00:00Z";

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
    completedOn: null, expiresAt: KNOWN_DAILY_EXPIRY
  } };
}


export function restoreDailyAnnouncements(saved = {}) {
  const known = initialDailyAnnouncements()[KNOWN_DAILY_MESSAGE_ID];
  return {
    ...initialDailyAnnouncements(),
    ...saved,
    [KNOWN_DAILY_MESSAGE_ID]: {
      ...known,
      ...(saved[KNOWN_DAILY_MESSAGE_ID] || {}),
      messageId: KNOWN_DAILY_MESSAGE_ID,
      channelId: KNOWN_DAILY_CHANNEL_ID
    }
  };
}

export function shouldCheckAnnouncement(announcement, date = new Date()) {
  return announcement.completedOn !== todayKey(date) &&
    (!announcement.expiresAt || Date.parse(announcement.expiresAt) > date.getTime());
}

export function completeAnnouncementsIfProcessed(state, codesByMessage, date = new Date()) {
  const today = todayKey(date);
  for (const [messageId, codes] of Object.entries(codesByMessage)) {
    const announcement = state.dailyAnnouncements[messageId];
    if (!announcement || announcement.pendingCodes?.length || !codes.some(code => {
      const processedAt = state.processedCodes[code]?.processedAt;
      return processedAt && Number.isFinite(Date.parse(processedAt)) &&
        todayKey(new Date(processedAt)) === today;
    })) continue;
    announcement.completedOn = today;
  }
}

export function findTargetMessage(messages, messageId) {
  return Array.isArray(messages)
    ? messages.find(message => String(message.id) === String(messageId))
    : undefined;
}

// An existing announcement without a snapshot is baselined, never backfilled.
// Fresh announcements are created with observedCodes: [] so their first code is new.
export function scanAnnouncementUpdate(announcement, message) {
  const stamp = message.edited_timestamp || message.timestamp || null;
  if (Array.isArray(announcement.observedCodes) && announcement.lastEditedTimestamp === stamp) {
    return announcement.pendingCodes || [];
  }
  const currentCodes = extractGiftCodes(message.content || "");
  const firstObservation = !Array.isArray(announcement.observedCodes);
  const previous = new Set(announcement.observedCodes || []);
  const added = firstObservation ? [] : currentCodes.filter(code => !previous.has(code));
  announcement.observedCodes = currentCodes;
  announcement.lastEditedTimestamp = stamp;
  announcement.pendingCodes = [...new Set([...(announcement.pendingCodes || []), ...added])];
  return announcement.pendingCodes;
}

export function acknowledgeProcessedCode(state, code) {
  for (const announcement of Object.values(state.dailyAnnouncements)) {
    if (Array.isArray(announcement.pendingCodes)) {
      announcement.pendingCodes = announcement.pendingCodes.filter(item => item !== code);
    }
  }
}
