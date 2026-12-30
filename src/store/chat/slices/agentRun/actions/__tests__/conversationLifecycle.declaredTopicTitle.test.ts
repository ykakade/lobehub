import type * as LobechatConstModule from '@lobechat/const';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { agentService } from '@/services/agent';
import { aiChatService } from '@/services/aiChat';
import { useChatStore } from '@/store/chat/store';
import { topicMapKey } from '@/store/chat/utils/topicMapKey';
import { getSessionStoreState } from '@/store/session';
import { useUserStore } from '@/store/user';

import { createMockAgentConfig, createMockMessage, TEST_IDS } from './fixtures';
import { resetTestEnvironment, setupMockSelectors, spyOnMessageService } from './helpers';

const mockConstEnv = vi.hoisted(() => ({ isDesktop: false }));
const mockLocalFileService = vi.hoisted(() => ({
  listLocalFiles: vi.fn(),
  readLocalFile: vi.fn(),
}));

vi.mock('@lobechat/const', async (importOriginal) => {
  const actual = await importOriginal<typeof LobechatConstModule>();
  return {
    ...actual,
    get isDesktop() {
      return mockConstEnv.isDesktop;
    },
  };
});

vi.mock('@/services/electron/localFileService', () => ({
  localFileService: mockLocalFileService,
}));

vi.mock('@/libs/trpc/client', () => ({
  lambdaClient: {
    session: {
      updateSession: {
        mutate: vi.fn().mockResolvedValue(undefined),
      },
    },
  },
}));

beforeEach(() => {
  resetTestEnvironment();
  setupMockSelectors();
  spyOnMessageService();
  vi.spyOn(getSessionStoreState(), 'triggerSessionUpdate').mockResolvedValue(undefined);
  vi.spyOn(agentService, 'getAgentConfigById').mockResolvedValue(createMockAgentConfig() as any);
  useUserStore.setState({ workspaceUserPreference: {} });

  act(() => {
    useChatStore.setState({
      activeAgentId: TEST_IDS.SESSION_ID,
      activeTopicId: undefined,
      executeClientAgent: vi.fn().mockResolvedValue(undefined),
      mainInputEditor: null,
      refreshMessages: vi.fn(),
      refreshTopic: vi.fn(),
      summaryTopicTitle: vi.fn().mockResolvedValue(undefined),
    });
  });
});

afterEach(() => {
  mockConstEnv.isDesktop = false;
  vi.restoreAllMocks();
});

describe('new topic declared title', () => {
  it('uses the declared title for persisted and optimistic topics and leaves the message unchanged', async () => {
    const { result } = renderHook(() => useChatStore());
    const agentId = TEST_IDS.SESSION_ID;
    const topicKey = topicMapKey({ agentId });
    const newTopicId = TEST_IDS.NEW_TOPIC_ID;
    const message = 'Topic name: Onboarding   Checklist\r\nPlease review the file.';
    const declaredTitle = 'Onboarding   Checklist';

    let resolveServerSend!: (value: any) => void;
    const serverSendPromise = new Promise<any>((resolve) => {
      resolveServerSend = resolve;
    });

    act(() => {
      useChatStore.setState({
        topicDataMap: {
          [topicKey]: {
            currentPage: 0,
            hasMore: false,
            isLoadingMore: false,
            items: [],
            pageSize: 20,
            total: 0,
          },
        } as any,
      });
    });

    const sendMessageInServerSpy = vi
      .spyOn(aiChatService, 'sendMessageInServer')
      .mockReturnValue(serverSendPromise);

    let sendPromise!: ReturnType<typeof result.current.sendMessage>;
    act(() => {
      sendPromise = result.current.sendMessage({
        context: { agentId, threadId: null, topicId: null },
        message,
      });
    });

    await waitFor(() => expect(sendMessageInServerSpy).toHaveBeenCalledOnce());

    const request = sendMessageInServerSpy.mock.calls[0][0];
    expect(request.newTopic?.title).toBe(declaredTitle);
    expect(request.newUserMessage.content).toBe(message);
    expect(useChatStore.getState().topicDataMap[topicKey]?.items[0]?.title).toBe(declaredTitle);

    const persistedMessages = [
      createMockMessage({
        content: message,
        id: TEST_IDS.USER_MESSAGE_ID,
        role: 'user',
        topicId: newTopicId,
      }),
      createMockMessage({
        id: TEST_IDS.ASSISTANT_MESSAGE_ID,
        role: 'assistant',
        topicId: newTopicId,
      }),
    ];

    await act(async () => {
      resolveServerSend({
        assistantMessageId: TEST_IDS.ASSISTANT_MESSAGE_ID,
        isCreateNewTopic: true,
        messages: persistedMessages,
        topicId: newTopicId,
        topics: { items: [{ id: newTopicId, title: declaredTitle }], total: 1 },
        userMessageId: TEST_IDS.USER_MESSAGE_ID,
      });
      await sendPromise;
    });

    await waitFor(() =>
      expect(useChatStore.getState().topicDataMap[topicKey]?.items[0]?.id).toBe(newTopicId),
    );
    expect(useChatStore.getState().topicDataMap[topicKey]?.items[0]?.title).toBe(declaredTitle);
    expect(useChatStore.getState().summaryTopicTitle).not.toHaveBeenCalled();
  });

  it('passes the declared title to the gateway optimistic topic', async () => {
    const { result } = renderHook(() => useChatStore());
    const message = 'Title: Release  Checklist\nCheck the branch.';
    const executeGatewayAgent = vi.fn().mockResolvedValue({});

    act(() => {
      useChatStore.setState({
        executeGatewayAgent,
        isGatewayModeEnabled: () => true,
      });
    });

    await act(async () => {
      await result.current.sendMessage({
        context: { agentId: TEST_IDS.SESSION_ID, threadId: null, topicId: null },
        message,
      });
    });

    expect(executeGatewayAgent).toHaveBeenCalledWith(
      expect.objectContaining({
        message,
        optimisticTopic: expect.objectContaining({ title: 'Release  Checklist' }),
      }),
    );
  });
});
