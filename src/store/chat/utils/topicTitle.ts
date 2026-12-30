import { resolveAssistantGroupFinalContent } from '@lobechat/conversation-flow';
import type { UIChatMessage } from '@lobechat/types';

import { toTitleText } from '@/utils/markdownToTxt';
import { parseDeclaredTopicTitle } from '@/utils/topicTitle';

export const getDeclaredTopicTitleFromMessages = (
  messages: Pick<UIChatMessage, 'content' | 'role'>[],
): string | undefined => {
  const firstUserMessage = messages.find((message) => message.role === 'user');
  return parseDeclaredTopicTitle(firstUserMessage?.content);
};

/** Optimistic and fallback title for a new topic, preferring an explicitly declared title. */
export const resolveNewTopicTitle = (message: string): string =>
  parseDeclaredTopicTitle(message) ?? toTitleText(message).slice(0, 80);

export const isAudioOnlyFirstUserMessage = (messages: UIChatMessage[]) => {
  const firstUserMessage = messages.find((message) => message.role === 'user');

  return Boolean(
    firstUserMessage && !firstUserMessage.content?.trim() && firstUserMessage.audioList?.length,
  );
};

export const normalizeTopicTitleMessages = (messages: UIChatMessage[]) =>
  messages.map((message) => {
    if (message.role !== 'assistantGroup' && message.role !== 'supervisor') return message;

    const content = resolveAssistantGroupFinalContent(message);
    return content ? { ...message, content, role: 'assistant' as const } : message;
  });

export const hasCompletedAssistantText = (messages: UIChatMessage[]) =>
  messages.some((message) => {
    if (
      message.role !== 'assistant' &&
      message.role !== 'assistantGroup' &&
      message.role !== 'supervisor'
    )
      return false;

    return !!resolveAssistantGroupFinalContent(message);
  });
