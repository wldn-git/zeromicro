import type { jsPDF } from 'jspdf';
import type { CoordinatorKpis } from '../domain/advocacy';
import type { Observation, RtWeeklyStat } from '../domain/types';

export interface MusyawarahReportInput {
  rw: string;
  generatedDateWib: string;
  targetPercent: number;
  kpis: CoordinatorKpis;
  rtStats: RtWeeklyStat[];
  observations: Observation[];
  recommendations: [string, string, string];
}

/**
 * Membangun dokumen PDF 1–2 halaman untuk bahan Musyawarah Desa ZeroMikro.
 * Memakai dynamic import('jspdf') agar tidak membebani bundle awal warga.
 */
export async function buildMusyawarahPdfDoc(
  input: MusyawarahReportInput
): Promise<jsPDF> {
  const { jsPDF: JsPDF } = await import('jspdf');
  const doc = new JsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 16;
  const maxTextWidth = pageWidth - margin * 2;
  let y = 18;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > 280) {
      doc.addPage();
      y = 18;
    }
  };

  // Header
  doc.setFillColor(15, 107, 83);
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text('Ringkasan Musyawarah Desa — ZeroMikro', margin, 13);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Gerakan "Kurangi 1 Plastik, Lindungi Generasi dari Mikroplastik" · ${input.rw} · Tanggal ${input.generatedDateWib}`,
    margin,
    21
  );

  y = 38;
  doc.setTextColor(31, 45, 39);

  // 1. Capaian KPI
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('1. Capaian Utama Program', margin, y);
  y += 6;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  const kpiLines = [
    `• KK Aktif Mingguan: ${input.kpis.activeKkTotal} dari ${input.kpis.totalKk} KK`,
    `• Total Aksi Terverifikasi: ${input.kpis.totalApprovedActions} aksi`,
    `• Perkiraan Plastik Sekali Pakai Tertahan: ${input.kpis.estimatedPlasticBagsSaved} buah`,
    `• Jumlah Pengamatan Citizen Science: ${input.kpis.totalObservations} titik`,
  ];
  for (const line of kpiLines) {
    doc.text(line, margin + 2, y);
    y += 5.5;
  }

  // 2. Ketercapaian Target Per RT
  y += 4;
  ensureSpace(40);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(
    `2. Ketercapaian Target Per RT (Target >= ${input.targetPercent}% KK Aktif)`,
    margin,
    y
  );
  y += 6;

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text('RT', margin + 2, y);
  doc.text('KK Aktif', margin + 35, y);
  doc.text('Partisipasi', margin + 70, y);
  doc.text('Total Poin', margin + 105, y);
  doc.text('Status Target', margin + 140, y);
  y += 2;
  doc.line(margin, y, pageWidth - margin, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  for (const stat of input.rtStats) {
    ensureSpace(8);
    doc.text(stat.rt, margin + 2, y);
    doc.text(`${stat.activeKk}/${stat.totalKk} KK`, margin + 35, y);
    doc.text(`${stat.participationPercent}%`, margin + 70, y);
    doc.text(`${stat.totalPoints} poin`, margin + 105, y);
    doc.text(
      stat.targetReached ? 'Tercapai' : 'Perlu Pendampingan',
      margin + 140,
      y
    );
    y += 5.5;
  }

  // 3. Temuan Peta Mikroplastik
  y += 4;
  ensureSpace(35);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('3. Ringkasan Temuan Peta Mikroplastik', margin, y);
  y += 5.5;

  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(180, 35, 24);
  doc.text(
    'Catatan wajib: Hasil indikatif, bukan pengukuran laboratorium.',
    margin + 2,
    y
  );
  y += 5.5;

  doc.setTextColor(31, 45, 39);
  doc.setFont('helvetica', 'normal');
  for (const obs of input.observations.slice(0, 6)) {
    ensureSpace(7);
    const label =
      obs.jenis === 'air_got'
        ? 'Air got'
        : obs.jenis === 'air_hujan'
          ? 'Air hujan'
          : 'Udara PM2.5';
    const detail =
      obs.jenis === 'udara_pm25' && obs.pm25 !== undefined
        ? `PM2.5 ${obs.pm25} ug/m3, ${obs.jumlah_partikel} partikel (${obs.dominasi})`
        : `${obs.jumlah_partikel} partikel terlihat (dominan ${obs.dominasi})`;
    const text = `• ${obs.rt} [${label}] — ${detail} (${obs.tanggal})`;
    const wrapped = doc.splitTextToSize(text, maxTextWidth - 4);
    doc.text(wrapped, margin + 2, y);
    y += wrapped.length * 4.8;
  }

  // 4. 3 Rekomendasi Advokasi Berbasis Data
  y += 4;
  ensureSpace(45);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('4. Rekomendasi Advokasi Berbasis Data', margin, y);
  y += 6;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  input.recommendations.forEach((rec, index) => {
    ensureSpace(14);
    const wrapped = doc.splitTextToSize(
      `${index + 1}. ${rec}`,
      maxTextWidth - 4
    );
    doc.text(wrapped, margin + 2, y);
    y += wrapped.length * 5.2 + 2;
  });

  return doc;
}

export async function downloadMusyawarahPdf(
  input: MusyawarahReportInput
): Promise<string> {
  const doc = await buildMusyawarahPdfDoc(input);
  const filename = `ZeroMikro_Musyawarah_Desa_${input.generatedDateWib}.pdf`;
  doc.save(filename);
  return filename;
}
