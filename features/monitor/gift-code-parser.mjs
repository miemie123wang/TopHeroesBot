const CODE = '[A-Za-z0-9]{6,20}';
const CODE_CONTEXT = /\b(?:gift|redeem|codes?)\b|giftcodes?|\u5151\u6362\u7801|\u514c\u63db\u78bc/i;

export function messageText(message) {
  const parts = [];
  if (typeof message?.content === "string") parts.push(message.content);
  for (const embed of message?.embeds || []) {
    for (const value of [embed.title, embed.description, embed.author?.name, embed.footer?.text]) {
      if (typeof value === "string") parts.push(value);
    }
    for (const field of embed.fields || []) {
      if (typeof field.name === "string") parts.push(field.name);
      if (typeof field.value === "string") parts.push(field.value);
    }
  }
  return parts.filter(Boolean).join("\n");
}

export function extractGiftCodes(content) {
  if (!CODE_CONTEXT.test(content)) return [];
  const matches = [];
  const add = (value, position) => {
    if (value && !/^(?:locked|comingsoon|pending|unreleased)$/i.test(value) &&
        !/^[A-Z][a-z]+$/.test(value)) {
      matches.push({ code: value.trim(), position });
    }
  };
  for (const match of content.matchAll(new RegExp('`(' + CODE + ')`', 'g'))) {
    add(match[1], match.index);
  }
  for (const line of content.matchAll(/^.*$/gm)) {
    const trimmed = line[0].trim();
    const plain = trimmed.match(new RegExp('^' + CODE + '$'));
    if (plain) add(plain[0], line.index);
    const numbered = trimmed.match(new RegExp('^(?:[0-9]{1,2}[.:]|[0-9]\\uFE0F?\\u20E3)\\s*(' + CODE + ')(?=\\s|$|\\()'));
    if (numbered) add(numbered[1], line.index);
  }
  matches.sort((a, b) => a.position - b.position);
  return [...new Set(matches.map(match => match.code))];
}

export function isRollingAnnouncement(content) {
  const plain = content.replace(/[*_#]/g, "");
  if (/\bdaily\s+(?:[A-Za-z]+\s+){0,4}(?:gift|redeem)\s+codes?\b|\b(?:new|another)\s+(?:gift|redeem)\s+code\b[^\n.]{0,80}\b(?:every day|daily)\b/i.test(plain)) return true;
  const lines = plain.split(/\r?\n/);
  return lines.some((line, index) =>
    /\b(?:gift|redeem)\s+codes\b/i.test(line) &&
    /\bdaily\s+surprises\b|\bconsecutive\s+days\b|\bnew\s+(?:gift|redeem)\s+code\b/i.test(lines.slice(index, index + 3).join(" "))
  );
}
