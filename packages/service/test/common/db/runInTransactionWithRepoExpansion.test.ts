import { afterEach, describe, expect, it, vi } from 'vitest';
import { DbTransactionOutcomeUnknownError } from '@fastgpt/dal/db/errors';
import * as dalTransaction from '@fastgpt/dal/db/transaction';
import type { DbSession, DialectAwareRepoToken } from '@fastgpt/dal/db/types';
import {
  runInTransactionWithRepoExpansion,
  TxRepoDeclarationMismatchError
} from '../../../common/db/runInTransactionWithRepoExpansion';

const createMockRepoToken = (name: string): DialectAwareRepoToken => ({
  name,
  supportsDialect: () => true
});

const createdHandles: Array<ReturnType<typeof dalTransaction.createManagedDbSession>> = [];

const createMockSession = (id: string): DbSession => {
  const handle = dalTransaction.createManagedDbSession({
    dialect: 'mongo',
    datasource: 'main',
    nativeTx: { id }
  });
  createdHandles.push(handle);
  return handle.session;
};

describe('runInTransactionWithRepoExpansion', () => {
  const repoA = createMockRepoToken('RepoA');
  const repoB = createMockRepoToken('RepoB');
  const repoC = createMockRepoToken('RepoC');

  afterEach(() => {
    vi.restoreAllMocks();
    for (const handle of createdHandles.splice(0)) {
      handle.dispose('aborted');
    }
  });

  it('runs once with baseRepos and expanded=false on happy path and forwards timeout options', async () => {
    const mockTx = createMockSession('tx-1');
    const seen: Array<{ options: dalTransaction.RunInTransactionOptions | undefined }> = [];
    vi.spyOn(dalTransaction, 'runInTransaction').mockImplementation(async (fn, options) => {
      seen.push({ options });
      return fn(mockTx);
    });

    const result = await runInTransactionWithRepoExpansion({
      baseRepos: [repoA, repoB],
      extraRepos: [repoC],
      initiallyExpanded: false,
      timeoutScope: 'commit',
      timeoutMs: 12_000,
      run: async ({ tx, expanded }) => {
        expect(tx).toBe(mockTx);
        expect(expanded).toBe(false);
        return 'ok';
      }
    });

    expect(result).toBe('ok');
    expect(seen).toHaveLength(1);
    expect(seen[0]?.options).toEqual({
      repos: [repoA, repoB],
      timeoutScope: 'commit',
      timeoutMs: 12_000
    });
  });

  it('retries once with deduplicated expanded repos when attempt 0 throws TxRepoDeclarationMismatchError', async () => {
    const sessions = [createMockSession('tx-0'), createMockSession('tx-1')];
    let attempt = 0;

    vi.spyOn(dalTransaction, 'runInTransaction').mockImplementation(async (fn) => {
      const tx = sessions[attempt++];
      return fn(tx);
    });

    const callbackContexts: Array<{ sessionId: string; expanded: boolean }> = [];
    const result = await runInTransactionWithRepoExpansion({
      baseRepos: [repoA, repoB, repoA],
      extraRepos: [repoB, repoC, repoC],
      initiallyExpanded: false,
      run: async ({ tx, expanded }) => {
        callbackContexts.push({ sessionId: tx.id, expanded });
        if (!expanded) {
          throw new TxRepoDeclarationMismatchError('missing RepoC');
        }
        return 42;
      }
    });

    expect(result).toBe(42);
    expect(callbackContexts).toEqual([
      { sessionId: sessions[0].id, expanded: false },
      { sessionId: sessions[1].id, expanded: true }
    ]);
    expect(dalTransaction.runInTransaction).toHaveBeenCalledTimes(2);
    expect(vi.mocked(dalTransaction.runInTransaction).mock.calls[0]?.[1]).toEqual({
      repos: [repoA, repoB]
    });
    expect(vi.mocked(dalTransaction.runInTransaction).mock.calls[1]?.[1]).toEqual({
      repos: [repoA, repoB, repoC]
    });
  });

  it('propagates TxRepoDeclarationMismatchError from the second attempt without retrying again', async () => {
    const secondError = new TxRepoDeclarationMismatchError('still missing');
    const spy = vi
      .spyOn(dalTransaction, 'runInTransaction')
      .mockImplementation(async (fn) => fn(createMockSession('tx')));

    await expect(
      runInTransactionWithRepoExpansion({
        baseRepos: [repoA],
        extraRepos: [repoB],
        initiallyExpanded: false,
        run: async ({ expanded }) => {
          throw expanded ? secondError : new TxRepoDeclarationMismatchError('first mismatch');
        }
      })
    ).rejects.toBe(secondError);

    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('propagates non-mismatch errors and DbTransactionOutcomeUnknownError without retrying', async () => {
    const regularError = new Error('validation failed');
    const spy = vi
      .spyOn(dalTransaction, 'runInTransaction')
      .mockImplementation(async (fn) => fn(createMockSession('tx')));

    await expect(
      runInTransactionWithRepoExpansion({
        baseRepos: [repoA],
        extraRepos: [repoB],
        initiallyExpanded: false,
        run: async () => {
          throw regularError;
        }
      })
    ).rejects.toBe(regularError);
    expect(spy).toHaveBeenCalledTimes(1);

    spy.mockClear();
    const unknownError = new DbTransactionOutcomeUnknownError(new Error('network drop'));
    spy.mockRejectedValueOnce(unknownError);

    await expect(
      runInTransactionWithRepoExpansion({
        baseRepos: [repoA],
        extraRepos: [repoB],
        initiallyExpanded: false,
        run: async () => 'unreachable'
      })
    ).rejects.toBe(unknownError);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('runs once with deduplicated expanded repos when initiallyExpanded=true and does not retry on mismatch', async () => {
    const mismatchError = new TxRepoDeclarationMismatchError('unexpected mismatch');
    const spy = vi
      .spyOn(dalTransaction, 'runInTransaction')
      .mockImplementation(async (fn) => fn(createMockSession('tx-expanded')));

    let receivedExpanded: boolean | undefined;
    await expect(
      runInTransactionWithRepoExpansion({
        baseRepos: [repoA, repoB, repoA],
        extraRepos: [repoB, repoC],
        initiallyExpanded: true,
        timeoutScope: 'transaction',
        run: async ({ expanded }) => {
          receivedExpanded = expanded;
          throw mismatchError;
        }
      })
    ).rejects.toBe(mismatchError);

    expect(receivedExpanded).toBe(true);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]?.[1]).toEqual({
      repos: [repoA, repoB, repoC],
      timeoutScope: 'transaction'
    });
  });
});
