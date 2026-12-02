import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useApp } from '../AppContext';
import { CheckIcon, PlusIcon, TrashIcon } from '../components/Icons';
import PageHeader from '../components/PageHeader';
import type { Family, FamilyMember, FamilyRole, Invite, OperationLog } from '../types';
import { cn, errorMessage, relativeTime } from '../utils';

const ROLE_LABEL: Record<FamilyRole, string> = {
  owner: '拥有者',
  editor: '编辑者',
  viewer: '只读',
};

const ACTION_LABEL: Record<string, string> = {
  'baby.create': '添加了宝宝',
  'baby.update': '更新了宝宝',
  'baby.archive': '归档了宝宝',
  'garment.create': '录入了衣物',
  'garment.update': '修改了衣物',
  'garment.delete': '删除了衣物',
  'outfit.create': '记录了穿搭',
  'outfit.delete': '删除了穿搭',
  'invite.create': '生成了邀请码',
  'member.role': '修改了成员角色',
  'member.remove': '移除了成员',
};

function logExtra(log: OperationLog): string {
  const detail = log.detail ?? {};
  if (log.action === 'member.role' && typeof detail.role === 'string') {
    return `设为${ROLE_LABEL[detail.role as FamilyRole] ?? detail.role}`;
  }
  if (log.action === 'invite.create' && typeof detail.role === 'string') {
    return `角色：${ROLE_LABEL[detail.role as FamilyRole] ?? detail.role}`;
  }
  if (log.action === 'outfit.create' && typeof detail.items === 'number') {
    return `${detail.items} 件单品`;
  }
  if (log.action === 'garment.create' && typeof detail.category === 'string') {
    return String(detail.category);
  }
  return '';
}

export default function FamilyPage() {
  const { user, family, notify, logout } = useApp();
  const [familyInfo, setFamilyInfo] = useState<Family | null>(family);
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [logs, setLogs] = useState<OperationLog[]>([]);
  const [invite, setInvite] = useState<Invite | null>(null);
  const [inviteRole, setInviteRole] = useState<'editor' | 'viewer'>('editor');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [data, logData] = await Promise.all([api.family.get(), api.family.logs(30)]);
      setFamilyInfo(data.family);
      setMembers(data.members);
      setInvite(data.invites?.[0] ?? null);
      setLogs(logData);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const createInvite = async () => {
    setCreating(true);
    try {
      const result = await api.family.createInvite(inviteRole);
      setInvite(result);
      notify('邀请码已生成，7 天内有效');
      await load();
    } catch (requestError) {
      notify(errorMessage(requestError), 'error');
    } finally {
      setCreating(false);
    }
  };

  const copyInvite = async () => {
    if (!invite) return;
    try {
      await navigator.clipboard.writeText(invite.code);
      notify('邀请码已复制');
    } catch {
      notify('复制失败，请手动选中邀请码', 'error');
    }
  };

  const changeRole = async (member: FamilyMember, role: 'editor' | 'viewer') => {
    try {
      await api.family.updateMemberRole(member.userId, role);
      notify(`${member.name} 已设为${ROLE_LABEL[role]}`);
      await load();
    } catch (requestError) {
      notify(errorMessage(requestError), 'error');
    }
  };

  const removeMember = async (member: FamilyMember) => {
    if (!window.confirm(`确定要把 ${member.name} 移出家庭吗？TA 将无法再查看宝宝衣物。`)) return;
    try {
      await api.family.removeMember(member.userId);
      notify(`${member.name} 已移出家庭`);
      await load();
    } catch (requestError) {
      notify(errorMessage(requestError), 'error');
    }
  };

  const isOwner = familyInfo?.role === 'owner';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="FAMILY"
        title="家庭"
        description="一个家庭共享一个衣橱。所有成员都能看到大宝和二宝的衣物，谁带娃都不用手忙脚乱。"
        actions={
          <button type="button" className="btn-ghost" onClick={() => void logout()}>
            退出登录
          </button>
        }
      />

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-100 px-4 py-3 text-sm text-clay-600">
          {error}
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-cream-100 text-xl">🏠</span>
                <div>
                  <h2 className="font-display text-[24px] leading-tight">{familyInfo?.name ?? '我的家庭'}</h2>
                  <p className="text-[10.5px] text-ink-300">
                    {members.length} 位成员 · 你是{familyInfo ? ROLE_LABEL[familyInfo.role] : '成员'}
                  </p>
                </div>
              </div>
            </div>
            <span className="tag">{user?.email}</span>
          </div>

          <div className="mt-5 space-y-2">
            {loading ? (
              Array.from({ length: 2 }).map((_, index) => (
                <div key={index} className="skeleton h-16 rounded-2xl" />
              ))
            ) : (
              members.map((member) => {
                const self = member.userId === user?.id;
                return (
                  <div
                    key={member.userId}
                    className="flex flex-wrap items-center gap-3 rounded-2xl border border-ink-900/[0.05] bg-cream-50/70 px-3.5 py-3"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-cream-100 text-xl">
                      {member.avatar}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[12.5px] font-semibold text-ink-900">
                        {member.name}
                        {self && <span className="ml-1.5 text-[9px] font-normal text-ink-300">（你）</span>}
                      </p>
                      <p className="truncate text-[10px] text-ink-300">{member.email}</p>
                    </div>
                    {isOwner && !self && member.role !== 'owner' ? (
                      <select
                        className="field w-auto !px-2.5 !py-1.5 text-[10.5px]"
                        value={member.role}
                        onChange={(event) => void changeRole(member, event.target.value as 'editor' | 'viewer')}
                        aria-label={`修改 ${member.name} 的角色`}
                      >
                        <option value="editor">编辑者</option>
                        <option value="viewer">只读</option>
                      </select>
                    ) : (
                      <span
                        className={cn(
                          'badge',
                          member.role === 'owner' ? 'p0' : member.role === 'editor' ? 'p1' : 'todo',
                        )}
                      >
                        {ROLE_LABEL[member.role]}
                      </span>
                    )}
                    {isOwner && !self && member.role !== 'owner' && (
                      <button
                        type="button"
                        onClick={() => void removeMember(member)}
                        className="btn-icon hover:bg-rose-100 hover:text-clay-600"
                        aria-label={`移除 ${member.name}`}
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="mt-5 rounded-2xl bg-sky-100/60 px-4 py-3 text-[10.5px] leading-relaxed text-ink-500">
            🐘 所有家庭成员都可以查看大宝和二宝的衣物。编辑者可以录入和修改，只读成员只能查看。
          </div>
        </section>

        <section className="card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-[13px] font-semibold">邀请家人</h2>
              <p className="mt-0.5 text-[10.5px] text-ink-300">生成邀请码，家人注册时填写即可加入。</p>
            </div>
            <span className="text-2xl">💌</span>
          </div>

          {isOwner ? (
            <>
              <div className="mt-4 flex items-center gap-2">
                <select
                  className="field w-auto !py-2 text-xs"
                  value={inviteRole}
                  onChange={(event) => setInviteRole(event.target.value as 'editor' | 'viewer')}
                  aria-label="邀请角色"
                >
                  <option value="editor">编辑者</option>
                  <option value="viewer">只读</option>
                </select>
                <button type="button" className="btn-primary flex-1" onClick={() => void createInvite()} disabled={creating}>
                  <PlusIcon className="h-4 w-4" />
                  {creating ? '生成中…' : '生成邀请码'}
                </button>
              </div>

              {invite ? (
                <div className="mt-4 rounded-2xl border border-clay-200 bg-clay-100/70 p-4 text-center">
                  <p className="text-[9.5px] uppercase tracking-[0.18em] text-clay-600">INVITE CODE</p>
                  <button
                    type="button"
                    onClick={() => void copyInvite()}
                    className="mt-2 font-display text-[32px] tracking-[0.18em] text-ink-900"
                  >
                    {invite.code}
                  </button>
                  <p className="mt-1 text-[10px] text-ink-500">点击复制 · 7 天内有效 · 最多 10 次</p>
                  <div className="mt-3 flex items-center justify-center gap-1.5 text-[10px] text-sage-700">
                    <CheckIcon className="h-3.5 w-3.5" />
                    已生成，把邀请码发给家人即可
                  </div>
                </div>
              ) : (
                <div className="mt-4 rounded-2xl border border-dashed border-ink-900/15 bg-cream-50/60 px-4 py-8 text-center text-[11px] leading-relaxed text-ink-300">
                  还没有生成邀请码。
                  <br />
                  点击上方按钮，邀请爸爸妈妈或爷爷奶奶。
                </div>
              )}
            </>
          ) : (
            <div className="mt-4 rounded-2xl bg-cream-100 px-4 py-5 text-[11px] leading-relaxed text-ink-500">
              只有家庭拥有者可以生成邀请码。需要邀请家人时，找拥有者要一个邀请码。
            </div>
          )}

          <div className="mt-5 border-t border-ink-900/[0.06] pt-4">
            <p className="text-[10px] leading-relaxed text-ink-300">
              家庭是数据边界：所有宝宝、衣物和穿搭记录都只在这个家庭内可见。
            </p>
          </div>
        </section>
      </div>

      <section className="card p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[13px] font-semibold">操作日志</h2>
            <p className="mt-0.5 text-[10.5px] text-ink-300">谁录入、谁修改、谁删除，家庭协作更安心。</p>
          </div>
          <button
            type="button"
            className="btn-ghost !px-3 !py-2 text-xs"
            onClick={() => void load()}
            disabled={loading}
          >
            刷新
          </button>
        </div>

        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="skeleton h-14 rounded-2xl" />
            ))}
          </div>
        ) : logs.length === 0 ? (
          <p className="rounded-2xl bg-cream-100 px-4 py-4 text-[11px] leading-relaxed text-ink-500">
            还没有操作记录。录入衣物、记录穿搭或邀请家人后，这里会自动留下痕迹。
          </p>
        ) : (
          <div className="divide-y divide-ink-900/[0.05]">
            {logs.map((log) => {
              const extra = logExtra(log);
              return (
                <div key={log.id} className="flex gap-3 py-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cream-100 text-[11px] font-semibold text-ink-500">
                    {log.actorName.slice(0, 1) || '🐘'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11.5px] leading-relaxed text-ink-700">
                      <span className="font-semibold text-ink-900">{log.actorName || '家人'}</span>
                      <span className="mx-1.5 text-ink-500">{ACTION_LABEL[log.action] ?? log.action}</span>
                      {log.targetName && <span className="font-medium text-ink-900">「{log.targetName}」</span>}
                    </p>
                    <p className="mt-0.5 text-[9.5px] text-ink-300">
                      {relativeTime(log.createdAt)}
                      {extra ? ` · ${extra}` : ''}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
