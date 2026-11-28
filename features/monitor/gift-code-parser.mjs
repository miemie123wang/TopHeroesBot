const CODE = '[A-Za-z0-9]{6,20}';
const CODE_CONTEXT = /\b(?:gift|redeem|codes?)\b|giftcodes?|\u5151\u6362\u7801|\u514c\u63db\u78bc/i;

export function extractGiftCodes(content) {
  if (!CODE_CONTEXT.test(content)) return [];
  const codes = new Set();
  const add = value => {
    if (value && !/^(?:locked|comingsoon|pending|unreleased)$/i.test(value)) codes.add(value.trim());
  };
  for (const match of content.matchAll(new RegExp('`(' + CODE + ')`', 'g'))) add(match[1]);
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    const plain = trimmed.match(new RegExp('^' + CODE + '$'));
    if (plain) add(plain[0]);
    const numbered = trimmed.match(new RegExp('^(?:[0-9]{1,2}[.:]|[0-9]\\uFE0F?\\u20E3)\\s*(' + CODE + ')(?=\\s|$|\\()'));
    if (numbered) add(numbered[1]);
  }
  return [...codes];
}


export function isRollingAnnouncement(content) {
  return /daily.{0,40}(?:gift|redeem).{0,12}codes?|(?:new|another).{0,40}(?:gift|redeem).{0,12}code.{0,50}(?:every day|daily)/is.test(content);
}
