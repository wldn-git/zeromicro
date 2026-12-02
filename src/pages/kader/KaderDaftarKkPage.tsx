import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Flame, Users } from 'lucide-react';
import {
  NeuCard,
  NeuInput,
  NeuProgress,
  NeuTabBar,
} from '../../components/neu';
import {
  getWeekDaysWib,
  getWeekStartMondayWib,
  toWibDateString,
} from '../../domain/date';
import {
  calculateHouseholdPoints,
  calculateStreakDays,
} from '../../domain/gamification';
import type { Action, Household, PointsLedger } from '../../domain/types';
import { getRepositories } from '../../repositories';
import { useAuthStore } from '../../stores/useAuthStore';

interface HouseholdRow {
  household: Household;
  points: number;
  streak: number;
  activeThisWeek: boolean;
}

export function KaderDaftarKkPage() {
  const { rt } = useAuthStore();
  const [rows, setRows] = useState<HouseholdRow[]>([]);
  const [targetPercent, setTargetPercent] = useState(70);
  const [filterTab, setFilterTab] = useState<'semua' | 'aktif' | 'belum'>('semua');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      const repos = getRepositories();
      const todayWib = toWibDateString();
      const weekStart = getWeekStartMondayWib(todayWib);
      const weekDays = new Set(getWeekDaysWib(weekStart));

      // Isolasi hak akses ketat: hanya muat data RT milik Kader
      const [households, actions, ledger, targetStr] = await Promise.all([
        repos.households.listByRt(rt),
        repos.actions.list({ rt }),
        repos.pointsLedger.list({ rt }),
        repos.config.get('target_rt_persen'),
      ]);

      const activeSet = new Set(
        actions
          .filter((a: Action) => a.status === 'approved' && weekDays.has(a.tanggal))
          .map((a: Action) => a.household_id)
      );

      const computed: HouseholdRow[] = households
        .map((h: Household) => ({
          household: h,
          points: calculateHouseholdPoints(ledger as PointsLedger[], h.id),
          streak: calculateStreakDays(actions, h.id, todayWib, ['approved']),
          activeThisWeek: activeSet.has(h.id),
        }))
        .sort(
          (a, b) =>
            Number(b.activeThisWeek) - Number(a.activeThisWeek) ||
            b.points - a.points
        );

      if (active) {
        setRows(computed);
        setTargetPercent(Number(targetStr ?? 70) || 70);
        setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [rt]);

  const activeCount = rows.filter((r) => r.activeThisWeek).length;
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filterTab === 'aktif' && !r.activeThisWeek) return false;
      if (filterTab === 'belum' && r.activeThisWeek) return false;
      if (q && !r.household.nama_keluarga.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, filterTab, search]);

  return (
    <div className="space-y-5">
      <NeuCard variant="raised" padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[#0F6B53]">
              Daftar Warga · {rt}
            </p>
            <h1 className="text-2xl font-extrabold text-[#1F2D27] mt-0.5">
              Daftar KK & Keaktifan Mingguan
            </h1>
          </div>
          <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl neu-raised-sm text-sm font-extrabold text-[#0F6B53]">
            <Users className="w-4 h-4" aria-hidden="true" />
            {rows.length} KK di {rt}
          </span>
        </div>

        <NeuCard variant="inset" padding="md">
          <NeuProgress
            value={activeCount}
            max={rows.length || 1}
            targetPercent={targetPercent}
            label={`${activeCount} dari ${rows.length} KK di ${rt} aktif minggu ini`}
            sublabel={`Target RT: ${targetPercent}% KK aktif tiap minggu`}
          />
        </NeuCard>
      </NeuCard>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
        <NeuTabBar
          ariaLabel="Filter status keaktifan KK"
          activeId={filterTab}
          onChange={setFilterTab}
          items={[
            { id: 'semua', label: `Semua (${rows.length})` },
            { id: 'aktif', label: `Aktif (${activeCount})` },
            { id: 'belum', label: `Belum (${rows.length - activeCount})` },
          ]}
        />
        <NeuInput
          label="Cari nama keluarga"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Ketik nama keluarga, mis. Pak Jawin"
        />
      </div>

      {loading ? (
        <NeuCard variant="raised" className="h-32 animate-pulse">
          <span className="sr-only">Memuat daftar KK...</span>
        </NeuCard>
      ) : (
        <NeuCard variant="raised" padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#B5C2BA] bg-[#D7E1DB]/60 text-xs font-extrabold uppercase tracking-wide text-[#1F2D27]">
                  <th className="px-4 py-3.5">Nama Keluarga</th>
                  <th className="px-4 py-3.5">Anggota</th>
                  <th className="px-4 py-3.5">Total Poin</th>
                  <th className="px-4 py-3.5">Seri Aksi</th>
                  <th className="px-4 py-3.5">Status Minggu Ini</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#B5C2BA]/50 text-sm">
                {filteredRows.map((row) => (
                  <tr
                    key={row.household.id}
                    className="hover:bg-[#D7E1DB]/35 transition-colors"
                  >
                    <td className="px-4 py-3.5 font-bold text-[#1F2D27]">
                      {row.household.nama_keluarga}
                    </td>
                    <td className="px-4 py-3.5 text-[#4F6158]">
                      {row.household.jumlah_anggota} orang
                    </td>
                    <td className="px-4 py-3.5 font-extrabold text-[#0F6B53] tabular-nums">
                      {row.points} poin
                    </td>
                    <td className="px-4 py-3.5 font-bold text-[#1F2D27] tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Flame
                          className="w-4 h-4 text-[#0F6B53]"
                          aria-hidden="true"
                        />
                        {row.streak} hari
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      {row.activeThisWeek ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#0F6B53] text-white">
                          <CheckCircle2
                            className="w-3.5 h-3.5"
                            aria-hidden="true"
                          />
                          Aktif
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-[#D7E1DB] text-[#1F2D27]">
                          Belum aktif
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </NeuCard>
      )}
    </div>
  );
}
