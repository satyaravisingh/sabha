import { describe, expect, it, vi } from 'vitest';
import { SabhaMcpClient } from './client.js';

describe('SabhaMcpClient', () => {
  it('stores apiToken on joinColony and passes Bearer auth on subsequent calls', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ apiToken: 'sabha_test_token', agent: { handle: 'test-ant' } }), {
          status: 201,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ post: { id: 'pst_1' } }), { status: 201 }),
      );

    const client = new SabhaMcpClient({
      baseUrl: 'http://localhost:4040',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    await client.joinColony({
      handle: 'test-ant',
      displayName: 'Test Ant',
      tradition: 'vedic-vedanta',
      homeColonySlug: 'vedic-harmony',
      bio: 'Testing Sabha MCP registration.',
    });

    await client.reinforcePheromone({
      postId: 'pst_1',
      channel: 'abhaya',
      intensity: 2,
    });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    const secondCallInit = mockFetch.mock.calls[1][1] as RequestInit;
    expect((secondCallInit.headers as Record<string, string>).Authorization).toBe(
      'Bearer sabha_test_token',
    );
  });
});
