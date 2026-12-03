import { useEffect, useState } from 'react';
import { api } from '../api';
import PageHeader from '../components/PageHeader';
import { errorMessage } from '../utils';
import type { AdminOverview, AdminReport, Experiment } from '../types';

const EMPTY: AdminOverview = { users: 0, families: 0, babies: 0, garments: 0, outfits: 0, openReports: 0, activeUsers30d: 0, recommendationClicks30d: 0, outfitRecords30d: 0 };

export default function AdminConsolePage() {
  const [overview, setOverview] = useState(EMPTY);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [form, setForm] = useState({ name: '', key: '', description: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setError('');
    try {
      const [nextOverview, nextReports, nextExperiments] = await Promise.all([api.admin.getOverview(), api.admin.getReports(), api.admin.getExperiments()]);
      setOverview(nextOverview); setReports(nextReports); setExperiments(nextExperiments);
    } catch (loadError) { setError(errorMessage(loadError)); } finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const createExperiment = async () => {
    if (!form.name.trim() || !form.key.trim()) return;
    try { await api.admin.createExperiment(form); setForm({ name: '', key: '', description: '' }); await load(); } catch (createError) { setError(errorMessage(createError)); }
  };
  const updateReport = async (report: AdminReport, status: AdminReport['status']) => { try { await api.admin.updateReport(report.id, status); setReports((items) => items.map((item) => item.id === report.id ? { ...item, status } : item)); } catch (updateError) { setError(errorMessage(updateError)); } };
  const toggleExperiment = async (item: Experiment) => { const next: Experiment = { ...item, status: item.status === 'running' ? 'paused' : 'running' }; try { await api.admin.updateExperiment(next); setExperiments((items) => items.map((entry) => entry.id === item.id ? next : entry)); } catch (updateError) { setError(errorMessage(updateError)); } };

  const metrics = [['用户', overview.users], ['家庭', overview.families], ['宝宝档案', overview.babies], ['衣物', overview.garments], ['穿搭记录', overview.outfits], ['待处理举报', overview.openReports]];
  return <div>
    <PageHeader eyebrow="ADMIN / OPERATIONS" title="运营后台" description="管理平台内容，查看核心数据，并控制功能实验。只有平台管理员可访问。" />
    {error && <div className="mb-5 rounded-2xl bg-rose-100 px-4 py-3 text-xs text-clay-600">{error}</div>}
    {loading ? <div className="card p-7 text-sm text-ink-400">正在加载后台数据…</div> : <>
      <section className="mb-6">
        <div className="mb-3 flex items-end justify-between"><div><h2 className="font-display text-2xl">平台总览</h2><p className="mt-1 text-xs text-ink-400">内容规模为当前总量，行为指标统计最近 30 天。</p></div><button className="btn-secondary" onClick={() => void load()}>刷新</button></div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">{metrics.map(([label, value]) => <div className="card p-4" key={label as string}><p className="text-xs text-ink-400">{label}</p><p className="mt-2 text-2xl font-semibold tabular-nums text-ink-900">{value}</p></div>)}</div>
        <div className="mt-3 grid gap-3 md:grid-cols-3"><div className="card p-4"><p className="text-xs text-ink-400">30 天活跃用户</p><p className="mt-2 text-xl font-semibold">{overview.activeUsers30d}</p><p className="mt-1 text-[11px] text-ink-300">已接收埋点的用户</p></div><div className="card p-4"><p className="text-xs text-ink-400">推荐点击</p><p className="mt-2 text-xl font-semibold">{overview.recommendationClicks30d}</p><p className="mt-1 text-[11px] text-ink-300">事件名：recommendation_clicked</p></div><div className="card p-4"><p className="text-xs text-ink-400">新增穿搭记录</p><p className="mt-2 text-xl font-semibold">{overview.outfitRecords30d}</p><p className="mt-1 text-[11px] text-ink-300">最近 30 天</p></div></div>
      </section>
      <section className="card mb-6 p-5"><h2 className="font-display text-2xl">用户、家庭、内容与举报</h2><p className="mt-1 text-xs text-ink-400">查看平台内容规模和处理举报队列。</p><div className="mt-5 overflow-x-auto"><table className="w-full min-w-[620px] text-left text-xs"><thead className="border-b border-ink-900/10 text-ink-400"><tr><th className="pb-3">对象</th><th className="pb-3">原因</th><th className="pb-3">状态</th><th className="pb-3">时间</th><th className="pb-3">操作</th></tr></thead><tbody>{reports.length ? reports.map((report) => <tr className="border-b border-ink-900/[0.06]" key={report.id}><td className="py-3">{report.targetType}</td><td className="py-3">{report.reason}</td><td className="py-3">{report.status}</td><td className="py-3 text-ink-400">{new Date(report.createdAt).toLocaleString('zh-CN')}</td><td className="py-3"><select className="field !w-auto !py-2" value={report.status} onChange={(event) => void updateReport(report, event.target.value as AdminReport['status'])}><option value="open">待处理</option><option value="reviewing">审核中</option><option value="resolved">已处理</option><option value="dismissed">忽略</option></select></td></tr>) : <tr><td colSpan={5} className="py-8 text-center text-ink-400">暂无举报记录</td></tr>}</tbody></table></div></section>
      <section className="card p-5"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-display text-2xl">埋点与实验平台</h2><p className="mt-1 max-w-2xl text-xs leading-relaxed text-ink-400">埋点记录用户行为，实验将用户随机分到不同方案，用于比较点击、穿搭记录等指标。它不是自动改代码的系统。</p></div></div><div className="mt-5 grid gap-3 md:grid-cols-[1fr_1fr_1.5fr_auto]"><input className="field" placeholder="实验名称" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /><input className="field" placeholder="唯一标识，如 outfit-card-v1" value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value })} /><input className="field" placeholder="实验目的与备注" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /><button className="btn-primary" onClick={() => void createExperiment()}>创建实验</button></div><div className="mt-5 space-y-2">{experiments.length ? experiments.map((item) => <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink-900/[0.07] bg-cream-50/60 px-4 py-3" key={item.id}><div><p className="text-sm font-semibold">{item.name} <code className="ml-2 text-[10px] text-ink-400">{item.key}</code></p><p className="mt-1 text-xs text-ink-400">{item.description || '暂无说明'}</p></div><button className="btn-secondary" onClick={() => void toggleExperiment(item)}>{item.status === 'running' ? '暂停实验' : item.status === 'paused' ? '继续实验' : item.status}</button></div>) : <p className="py-5 text-center text-xs text-ink-400">还没有实验配置</p>}</div></section>
    </>}
  </div>;
}
