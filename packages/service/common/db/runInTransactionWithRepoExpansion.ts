import { runInTransaction, type RunInTransactionOptions } from '@fastgpt/dal/db/transaction';
import type { DbSession, DialectAwareRepoToken } from '@fastgpt/dal/db/types';

/**
 * 事务外预读快照未覆盖事务内最新状态所需的额外仓储声明时抛出。
 * 外层 {@link runInTransactionWithRepoExpansion} 仅在首轮事务干净回滚后补齐 `extraRepos` 重试一次。
 */
export class TxRepoDeclarationMismatchError extends Error {
  constructor(message = 'Transaction repository declaration mismatch') {
    super(message);
    this.name = 'TxRepoDeclarationMismatchError';
  }
}

export type RunInTransactionWithRepoExpansionOptions<T> = Pick<
  RunInTransactionOptions,
  'timeoutScope' | 'timeoutMs'
> & {
  /** 首轮事务基础仓储集合。 */
  baseRepos: readonly DialectAwareRepoToken[];
  /** 事务内状态并发变化后需追加声明的仓储集合。 */
  extraRepos: readonly DialectAwareRepoToken[];
  /** 若预读快照已确定需要额外仓储，设为 `true` 直接单轮执行且不重试。 */
  initiallyExpanded: boolean;
  /** 事务回调；`expanded` 表示当前轮次是否已补齐 `extraRepos`。 */
  run: (context: { tx: DbSession; expanded: boolean }) => Promise<T>;
};

const dedupeRepos = (repos: readonly DialectAwareRepoToken[]): DialectAwareRepoToken[] => [
  ...new Set(repos)
];

/**
 * 对依赖事务外预读快照动态裁剪 `repos` 的事务执行一次性扩容重试：
 * - `initiallyExpanded` 为 `true` 时直接以去重后的 `[...baseRepos, ...extraRepos]` 执行一次，不重试；
 * - 为 `false` 时首轮使用去重后的 `baseRepos`；仅当首轮抛出 {@link TxRepoDeclarationMismatchError}（事务已回滚）时，
 *   以去重后的 `[...baseRepos, ...extraRepos]` 重试一次；
 * - 其他错误（含 `DbTransactionOutcomeUnknownError`）及第二轮抛出的任何错误均原样上抛。
 */
export const runInTransactionWithRepoExpansion = async <T>({
  baseRepos,
  extraRepos,
  initiallyExpanded,
  timeoutScope,
  timeoutMs,
  run
}: RunInTransactionWithRepoExpansionOptions<T>): Promise<T> => {
  const expandedRepos = dedupeRepos([...baseRepos, ...extraRepos]);
  const txOptions: Pick<RunInTransactionOptions, 'timeoutScope' | 'timeoutMs'> = {
    ...(timeoutScope !== undefined ? { timeoutScope } : {}),
    ...(timeoutMs !== undefined ? { timeoutMs } : {})
  };

  if (initiallyExpanded) {
    return runInTransaction((tx) => run({ tx, expanded: true }), {
      ...txOptions,
      repos: expandedRepos
    });
  }

  try {
    return await runInTransaction((tx) => run({ tx, expanded: false }), {
      ...txOptions,
      repos: dedupeRepos(baseRepos)
    });
  } catch (error) {
    // 仅首轮显式声明不匹配（事务确定已回滚）允许扩容重跑一次；其余异常原样上抛。
    if (!(error instanceof TxRepoDeclarationMismatchError)) {
      throw error;
    }
    return runInTransaction((tx) => run({ tx, expanded: true }), {
      ...txOptions,
      repos: expandedRepos
    });
  }
};
