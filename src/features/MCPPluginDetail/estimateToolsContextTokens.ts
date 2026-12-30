import { countContextTokens } from '@lobechat/context-engine';
import type { PluginTool } from '@lobehub/market-types';

interface ToolDefinition {
  description?: string;
  inputSchema: Record<string, unknown>;
  name: string;
}

const toToolDefinition = (tool: PluginTool | undefined): ToolDefinition | undefined => {
  if (!tool || typeof tool !== 'object') return;

  const { name, description, inputSchema } = tool;

  if (typeof name !== 'string' || !name.trim()) return;
  if (description !== undefined && typeof description !== 'string') return;
  if (!inputSchema || typeof inputSchema !== 'object' || Array.isArray(inputSchema)) return;

  return { description, inputSchema, name };
};

/**
 * Estimate context tokens for every local MCP tool definition.
 *
 * Returns undefined when the definitions are unavailable, empty, incomplete, or
 * do not match the server's tool count, so the detail page can omit a partial
 * estimate instead of showing a misleading total.
 */
export const estimateToolsContextTokens = (
  tools: readonly PluginTool[] | undefined,
  toolsCount?: number,
): number | undefined => {
  if (!Array.isArray(tools) || !tools.length) return;
  if (toolsCount !== undefined && toolsCount !== tools.length) return;

  const definitions: ToolDefinition[] = [];

  for (const tool of tools) {
    const definition = toToolDefinition(tool);
    if (!definition) return;

    definitions.push(definition);
  }

  const tokens = countContextTokens({
    messages: [],
    tools: definitions,
  }).bySource.toolDefinition;

  return tokens > 0 ? tokens : undefined;
};
