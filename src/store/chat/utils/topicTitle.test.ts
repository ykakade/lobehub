import { describe, expect, it } from 'vitest';

import { parseDeclaredTopicTitle, resolveTopicPreview } from '@/utils/topicTitle';

import { getDeclaredTopicTitleFromMessages, resolveNewTopicTitle } from './topicTitle';

describe('parseDeclaredTopicTitle', () => {
  it.each([
    ['Topic name: Onboarding Checklist', 'Onboarding Checklist'],
    ['topic name: Onboarding Checklist', 'Onboarding Checklist'],
    ['TOPIC NAME: Onboarding Checklist', 'Onboarding Checklist'],
    ['Title: Onboarding Checklist', 'Onboarding Checklist'],
    ['title: Onboarding Checklist', 'Onboarding Checklist'],
    ['TITLE: Onboarding Checklist', 'Onboarding Checklist'],
    ['话题命名：入职清单', '入职清单'],
    ['話題命名：入職清單', '入職清單'],
    ['Topic name：Onboarding Checklist', 'Onboarding Checklist'],
    ['Title：Onboarding Checklist', 'Onboarding Checklist'],
    ['话题命名: 入职清单', '入职清单'],
    ['話題命名: 入職清單', '入職清單'],
  ])('recognizes %j', (message, expected) => {
    expect(parseDeclaredTopicTitle(message)).toBe(expected);
  });

  it('keeps internal spacing and trims surrounding horizontal space', () => {
    expect(parseDeclaredTopicTitle(' \tTitle:\t  Onboarding   Checklist \t')).toBe(
      'Onboarding   Checklist',
    );
  });

  it('handles CRLF and ignores body lines', () => {
    expect(
      parseDeclaredTopicTitle('Topic name: Onboarding   Checklist\r\nPlease review the file.'),
    ).toBe('Onboarding   Checklist');
  });

  it('does not let an empty value take the next line', () => {
    expect(parseDeclaredTopicTitle('Title:\r\nNext line')).toBeUndefined();
    expect(parseDeclaredTopicTitle('Title:   \nNext line')).toBeUndefined();
    expect(parseDeclaredTopicTitle('话题命名：\n下一行')).toBeUndefined();
  });

  it('ignores later markers, prefixes and unsupported markers', () => {
    expect(parseDeclaredTopicTitle('Please review\nTitle: Late marker')).toBeUndefined();
    expect(parseDeclaredTopicTitle('Hello Title: Not a first-line marker')).toBeUndefined();
    expect(parseDeclaredTopicTitle('Topic: Unsupported marker')).toBeUndefined();
    expect(parseDeclaredTopicTitle('Name: Unsupported marker')).toBeUndefined();
  });

  it('leaves ordinary messages and audio-only content without a title', () => {
    expect(parseDeclaredTopicTitle('Please review the file.')).toBeUndefined();
    expect(parseDeclaredTopicTitle('')).toBeUndefined();
    expect(parseDeclaredTopicTitle()).toBeUndefined();
  });

  it('treats Unicode line separators as line boundaries', () => {
    expect(parseDeclaredTopicTitle('Title: Plan\u2028Body')).toBe('Plan');
    expect(parseDeclaredTopicTitle('Title:\u2029Body')).toBeUndefined();
  });

  it('preserves long declarations while keeping the ordinary server preview limit', () => {
    const title = 'A'.repeat(300);
    expect(resolveTopicPreview('Title: ' + title)).toBe(title);
    expect(resolveTopicPreview(title)).toBe('A'.repeat(50) + '...');
  });
});

describe('getDeclaredTopicTitleFromMessages', () => {
  it('reads only the first user message', () => {
    expect(
      getDeclaredTopicTitleFromMessages([
        { content: 'ordinary prompt', role: 'user' },
        { content: 'Title: Later marker', role: 'user' },
      ]),
    ).toBeUndefined();
    expect(
      getDeclaredTopicTitleFromMessages([
        { content: 'Title: First marker', role: 'user' },
        { content: 'Title: Later marker', role: 'user' },
      ]),
    ).toBe('First marker');
  });
});

describe('resolveNewTopicTitle', () => {
  it('uses a declared title verbatim without slicing', () => {
    const declared = `Title: ${'A'.repeat(100)}  with   spaces`;
    expect(resolveNewTopicTitle(declared)).toBe(`${'A'.repeat(100)}  with   spaces`);
  });

  it('keeps the existing fallback for ordinary messages', () => {
    expect(resolveNewTopicTitle('**Plan** a trip')).toBe('Plan a trip');
    expect(resolveNewTopicTitle('Title:\nNext line')).toBe('Title:\nNext line');
  });
});
