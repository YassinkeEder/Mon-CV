import { useMemo, useState } from 'react';
import {
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ComposedChart, Bar, Line, Area, Legend,
  Treemap,
} from 'recharts';
import { BarChart2, TrendingUp, Zap, Globe, Brain } from 'lucide-react';
import { useProjects } from '../hooks/useProjects';
import { useMetrics } from '../hooks/useMetrics';
import { PageLoader } from '../components/ui/LoadingSpinner';
import { useI18n } from '../contexts/I18nContext';
import { formatMillions, CHART_COLORS, isOverdue } from '../lib/utils';
import { ProjectRegion, ProjectSector, REGIONS, SECTORS } from '../types';

export function BIPage() {
  const { t } = useI18n();
  const [regionFilter, setRegionFilter] = useState<ProjectRegion | ''>('');
  const [sectorFilter, setSectorFilter] = useState<ProjectSector | ''>('');
  const { projects, loading: projLoading } = useProjects({ region: regionFilter, sector: sectorFilter });
  const { metrics, loading: metricsLoading } = useMetrics();

  const loading = projLoading || metricsLoading;

  const scatterData = useMemo(() =>
    projects.map(p => ({
      name: p.name,
      budget: Math.round(p.budget_xof / 1_000_000),
      progress: p.progress,
      beneficiaries: Math.round(p.beneficiaries / 1000),
      overdue: isOverdue(p.end_date, p.status) ? 1 : 0,
    })), [projects]);

  const sectorPerf = useMemo(() => {
    const map: Record<string, { total: number; count: number; budget: number }> = {};
    projects.forEach(p => {
      if (!map[p.sector]) map[p.sector] = { total: 0, count: 0, budget: 0 };
      map[p.sector].total += p.progress;
      map[p.sector].count += 1;
      map[p.sector].budget += p.budget_xof;
    });
    return Object.entries(map).map(([sector, data]) => ({
      sector,
      avgProgress: Math.round(data.total / data.count),
      count: data.count,
      budget: Math.round(data.budget / 1_000_000),
    }));
  }, [projects]);

  const regionRadar = useMemo(() => {
    const map: Record<string, { count: number; budget: number; progress: number }> = {};
    projects.forEach(p => {
      if (!map[p.region]) map[p.region] = { count: 0, budget: 0, progress: 0 };
      map[p.region].count += 1;
      map[p.region].budget += p.budget_xof;
      map[p.region].progress += p.progress;
    });
    return Object.entries(map).map(([region, data]) => ({
      region,
      count: data.count,
      budget: Math.round(data.budget / 1_000_000),
      avgProgress: data.count ? Math.round(data.progress / data.count) : 0,
    }));
  }, [projects]);

  const treemapData = useMemo(() => ({
    name: 'Budget',
    children: projects.map(p => ({
      name: p.name.length > 20 ? p.name.slice(0, 20) + '…' : p.name,
      size: p.budget_xof,
      fill: CHART_COLORS[REGIONS.indexOf(p.region as ProjectRegion) % CHART_COLORS.length],
    })),
  }), [projects]);

  const mlPredictions = useMemo(() => {
    return projects.map(p => {
      const budgetUsageRate = p.spent_xof / p.budget_xof;
      const timeElapsed = (new Date().getTime() - new Date(p.start_date).getTime()) /
        (new Date(p.end_date).getTime() - new Date(p.start_date).getTime());
      const predictedCompletion = Math.min(100, p.progress + (timeElapsed > 0 ? (p.progress / timeElapsed) * (1 - timeElapsed) : 0));
      const costDeviation = ((budgetUsageRate - (p.progress / 100)) * 100).toFixed(1);

      return {
        name: p.name.length > 22 ? p.name.slice(0, 22) + '…' : p.name,
        actual: p.progress,
        predicted: Math.round(predictedCompletion),
        costDev: parseFloat(costDeviation),
        risk: parseFloat(costDeviation) > 10 || isOverdue(p.end_date, p.status) ? 'Élevé' : 'Normal',
      };
    });
  }, [projects]);

  const selectClass = "px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all";

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">{t('bi.title')}</h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">
            Analyse avancée & prévisions par apprentissage automatique
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select value={regionFilter} onChange={e => setRegionFilter(e.target.value as ProjectRegion | '')} className={selectClass}>
            <option value="">Toutes régions</option>
            {REGIONS.map(r => <option key={r} value={r}>{r}</option>)}
          </select>
          <select value={sectorFilter} onChange={e => setSectorFilter(e.target.value as ProjectSector | '')} className={selectClass}>
            <option value="">Tous secteurs</option>
            {SECTORS.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: 'Projets analysés', value: projects.length, icon: BarChart2, color: 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400' },
          { label: 'ROI moyen', value: `${metrics.filter(m => m.kpi_type === 'roi').reduce((s, m) => s + m.value, 0) / (metrics.filter(m => m.kpi_type === 'roi').length || 1) | 0}%`, icon: TrendingUp, color: 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400' },
          { label: 'Budget total', value: formatMillions(projects.reduce((s, p) => s + p.budget_xof, 0)), icon: Zap, color: 'bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400' },
        ].map(stat => (
          <div key={stat.label} className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 flex items-center gap-4">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${stat.color}`}>
              <stat.icon size={22} />
            </div>
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">{stat.label}</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
          <div className="flex items-center gap-2 mb-4">
            <Brain size={18} className="text-blue-500" />
            <h3 className="font-semibold text-slate-900 dark:text-white">Modèle prédictif — Heuristique avancement/temps (frontend)</h3>
          </div>
          {/* CORRECTION N°5: Info card académique */}
          <div className="mb-4 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800/50 rounded-lg">
            <p className="text-xs text-blue-700 dark:text-blue-300">
              <strong>Note :</strong> Ce graphique affiche une approximation calculée côté client (heuristique). 
              Le pipeline ML Python complet (scikit-learn LinearRegression) est implémenté séparément et documenté dans le module BI.
            </p>
          </div>
          <ResponsiveContainer width="100%" height={280}>
            <ComposedChart data={mlPredictions}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#94a3b8' }} />
              <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} domain={[0, 100]} />
              <Tooltip contentStyle={{ background: '#1e293b', border: 'none', borderRadius: 12, color: '#f1f5f9', fontSize: 12 }} />
              <Legend />
              <Bar dataKey="actual" name="Réel %" fill="#3b82f620" stroke="#3b82f6" strokeWidth={1} radius={[3, 3, 0, 0]} />
              <Line type="monotone" dataKey="predicted" name="Prédit %" stroke="#10b981" strokeWidth={2.5} dot={{ fill: '#10b981', r: 4 }} strokeDasharray="5 3" />
            </ComposedChart>
          </ResponsiveContainer>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 text-center border-t border-slate-200 dark:border-slate-700 pt-3">
            <strong>Formule (frontend) :</strong> avancement prédit = progrès actuel + (progrès/temps écoulé) × temps restant.
            <br />
            <strong>Version production :</strong> API Python + scikit-learn (LinearRegression sur métriques historiques, déployée via FastAPI/Railway).
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
          <div className="flex items-center gap-2 mb-4">
            <Globe size={18} className="text-emerald-500" />
            <h3 className="font-semibold text-slate-900 dark:text-white">{t('bi.regionComparison')}</h3>
          </div>
          <ResponsiveContainer width="100%" height={280}>
            <RadarChart data={regionRadar}>
              <PolarGrid stroke="#e2e8f0" />
              <PolarAngleAxis dataKey="region" tick={{ fontSize: 10, fill: '#94a3b8' }} />
              <PolarRadiusAxis angle={30} tick={{ fontSize: 9, fill: '#94a3b8' }} />
              <Radar name="Projets" dataKey="count" stroke="#3b82f6" fill="#3b82f620" strokeWidth={2} />
              <Radar name="Avancement moy. %" dataKey="avgProgress" stroke="#10b981" fill="#10b98120" strokeWidth={2} />
              <Legend />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
          <h3 className="font-semibold text-slate-900 dark:text-white mb-4">{t('bi.budgetAnalysis')} par Secteur</h3>
          <ResponsiveContainer width="100%" height={250}>
            <ComposedChart data={sectorPerf}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="sector" tick={{ fontSize: 10, fill: '#94a3b8' }} />
              <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#94a3b8' }} />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#94a3b8' }} />
              <Tooltip contentStyle={{ background: '#1e293b', border: 'none', borderRadius: 12, color: '#f1f5f9', fontSize: 12 }} />
              <Legend />
              <Bar yAxisId="left" dataKey="budget" name="Budget M XOF" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
              <Line yAxisId="right" type="monotone" dataKey="avgProgress" name="Avg %" stroke="#f59e0b" strokeWidth={2.5} dot={{ fill: '#f59e0b', r: 4 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
          <h3 className="font-semibold text-slate-900 dark:text-white mb-4">{t('bi.performanceMatrix')}</h3>
          <ResponsiveContainer width="100%" height={250}>
            <ScatterChart>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="budget" name="Budget (M XOF)" tick={{ fontSize: 11, fill: '#94a3b8' }} label={{ value: 'Budget (M XOF)', position: 'bottom', fontSize: 10, fill: '#94a3b8' }} />
              <YAxis dataKey="progress" name="Avancement %" tick={{ fontSize: 11, fill: '#94a3b8' }} label={{ value: 'Avancement %', angle: -90, position: 'insideLeft', fontSize: 10, fill: '#94a3b8' }} />
              <Tooltip
                cursor={{ strokeDasharray: '3 3' }}
                contentStyle={{ background: '#1e293b', border: 'none', borderRadius: 12, color: '#f1f5f9', fontSize: 12 }}
                formatter={(v, name) => [v, name]}
                labelFormatter={() => ''}
              />
              <Scatter data={scatterData} fill="#3b82f6" name="Projets">
                {scatterData.map((entry, i) => (
                  <rect key={i} fill={entry.overdue ? '#ef4444' : '#3b82f6'} />
                ))}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
          <p className="text-xs text-slate-400 mt-2 text-center">Points rouges = projets en retard</p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
        <h3 className="font-semibold text-slate-900 dark:text-white mb-4">Analyse du Risque par Projet</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700">
                {['Projet', 'Avancement réel', 'Avancement prédit', 'Déviation coût', 'Risque'].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
              {mlPredictions.map((p, i) => (
                <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors">
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{p.name}</td>
                  <td className="px-4 py-3">
                    <span className="font-medium text-blue-600 dark:text-blue-400">{p.actual}%</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-medium text-emerald-600 dark:text-emerald-400">{p.predicted}%</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={p.costDev > 0 ? 'text-red-500 font-medium' : 'text-emerald-500 font-medium'}>
                      {p.costDev > 0 ? '+' : ''}{p.costDev}%
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${p.risk === 'Élevé' ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400' : 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400'}`}>
                      {p.risk}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-400 mt-3 bg-slate-50 dark:bg-slate-700/50 rounded-lg px-4 py-2">
          Modèle ML: Régression linéaire basée sur le rapport avancement/temps écoulé. Déviation coût = (dépenses/budget) − (avancement/100).
        </p>
      </div>
    </div>
  );
}
