import { toTitleText } from '@/utils/markdownToTxt';

const DECLARED_TITLE_PATTERN = /^\s*(?:topic\s+name|title|话题命名|話題命名)\s*[:：](.*)/i;

/**
 * Reads a title explicitly declared on the first line of a user message:
 * `Topic name: ...`, `Title: ...`, `话题命名：...`, or `話題命名：...`.
 * The returned title keeps its internal spacing and is never taken from a later line.
 */
export const parseDeclaredTopicTitle = (message?: string): string | undefined => {
  if (!message) return;

  const [firstLine] = message.split(/[\r\n\u2028\u2029]/, 1);
  return DECLARED_TITLE_PATTERN.exec(firstLine)?.[1].trim() || undefined;
};

/** Server-generated placeholders use a 50-character preview and an ellipsis. */
export const resolveTopicPreview = (message: string): string => {
  const declared = parseDeclaredTopicTitle(message);
  if (declared) return declared;

  const text = toTitleText(message);
  return text.slice(0, 50) + (text.length > 50 ? '...' : '');
};
