import { countContextTokens } from '@lobechat/context-engine';
import type { PluginTool } from '@lobehub/market-types';
import { describe, expect, it } from 'vitest';

import { estimateToolsContextTokens } from './estimateToolsContextTokens';

const tools: PluginTool[] = [
  {
    description: 'Search the documentation',
    inputSchema: {
      properties: {
        limit: { type: 'number' },
        query: { type: 'string' },
      },
      required: ['query'],
      type: 'object',
    },
    name: 'search_docs',
  },
  {
    description: 'Read a documentation page',
    inputSchema: {
      properties: {
        id: { type: 'string' },
      },
      required: ['id'],
      type: 'object',
    },
    name: 'read_page',
  },
];

const countDefinitions = (definitions: PluginTool[]) =>
  countContextTokens({
    messages: [],
    tools: definitions,
  }).bySource.toolDefinition;

describe('estimateToolsContextTokens', () => {
  it('sums the existing tool-definition estimate for name, description and inputSchema', () => {
    const expected = countDefinitions(
      tools.map(({ description, inputSchema, name }) => ({ description, inputSchema, name })),
    );

    expect(estimateToolsContextTokens(tools, tools.length)).toBe(expected);
    expect(estimateToolsContextTokens(tools)).toBe(expected);
    expect(expected).toBeGreaterThan(0);
  });

  it('ignores fields outside the local tool definition fields', () => {
    const expected = countDefinitions(tools);
    const withExtraFields = tools.map((tool, index) => ({
      ...tool,
      annotations: { index, note: 'not part of the definition' },
      outputSchema: { type: 'object' },
    }));

    expect(estimateToolsContextTokens(withExtraFields, tools.length)).toBe(expected);
  });

  it('counts tools with a schema and no optional description', () => {
    const definitions = [{ inputSchema: { type: 'object' }, name: 'list' }];

    expect(estimateToolsContextTokens(definitions, 1)).toBe(countDefinitions(definitions));
  });

  it.each([
    ['undefined definitions', undefined, undefined],
    ['empty definitions', [], 0],
    ['tool count mismatch', tools, tools.length + 1],
    ['missing name', [{ description: 'Missing name', inputSchema: {} }], 1],
    ['blank name', [{ description: 'Blank name', inputSchema: {}, name: '  ' }], 1],
    ['missing inputSchema', [{ description: 'Missing schema', name: 'no_schema' }], 1],
    [
      'invalid inputSchema',
      [{ description: 'Invalid schema', inputSchema: 'object', name: 'bad_schema' }],
      1,
    ],
    ['one partial tool among complete tools', [tools[0], { name: 'partial' }], 2],
  ])('returns undefined for %s', (_, input, toolsCount) => {
    expect(
      estimateToolsContextTokens(input as PluginTool[] | undefined, toolsCount as number),
    ).toBeUndefined();
  });
});
