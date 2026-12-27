"use client";

import { useState } from "react";
import type { HasilKit } from "./kitSensor";
import { prediksiBerhenti } from "./TitikBerhenti";

export const PERMUKAAN = ["Meja", "Kain", "Papan miring"] as const;
export type Permukaan = (typeof PERMUKAAN)[number];

/** Satu dorongan beserta catatan pemain. Rekaman lama belum punya catatannya. */
export type Rekaman = HasilKit & {
  permukaan?: Permukaan;
  berhenti?: number; // meter dari gerbang 2, diukur pemain
};

const KOLOM = [
  "no", "v1", "v2", "a", "selang", "jarak", "selisih", "valid", "kalibrasi",
  "permukaan", "berhenti", "dt1", "dt2",
] as const;

/** Persen prediksi titik berhenti meleset dari ukurannya. Positif kalau prediksinya kejauhan. */
export function meleset(h: Rekaman): number | null {
  const s = prediksiBerhenti(h);
  return s === null || h.berhenti === undefined ? null : (s / h.berhenti - 1) * 100;
}

const kunci = (idKit: string) => `riwayatKit:${idKit}`;

export function bacaRiwayat(idKit: string): Rekaman[] {
  try {
    const isi: unknown = JSON.parse(localStorage.getItem(kunci(idKit)) ?? "[]");
    return Array.isArray(isi) ? isi : [];
  } catch {
    return [];
  }
}

export function simpanRiwayat(idKit: string, riwayat: Rekaman[]) {
  try {
    localStorage.setItem(kunci(idKit), JSON.stringify(riwayat));
  } catch {
    // penyimpanan diblokir atau penuh, riwayatnya tetap ada sampai halaman ditutup
  }
}

function unduhCsv(riwayat: Rekaman[]) {
  const baris = riwayat.map((h) => [...KOLOM.map((k) => h[k]), meleset(h)?.toFixed(2)].join(","));
  const isi = [[...KOLOM, "meleset"].join(","), ...baris].join("\n");
  const alamat = URL.createObjectURL(new Blob([isi], { type: "text/csv" }));
  const tautan = document.createElement("a");
  tautan.href = alamat;
  tautan.download = "data-laju.csv";
  tautan.click();
  setTimeout(() => URL.revokeObjectURL(alamat), 1000);
}

export default function Riwayat({
  riwayat,
  onHapus,
}: {
  riwayat: Rekaman[];
  onHapus: () => void;
}) {
  const [yakin, setYakin] = useState(false);

  return (
    <div className="grid gap-3 border-t border-rule pt-5">
      <p className="text-[13px] text-ash">
        {riwayat.length} dorongan terekam, {riwayat.filter((h) => h.valid).length} valid.
      </p>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => unduhCsv(riwayat)} className="btn grow">
          Unduh CSV
        </button>
        <button
          type="button"
          onClick={() => (yakin ? onHapus() : setYakin(true))}
          onBlur={() => setYakin(false)}
          className="btn grow [--tint:var(--color-oxide)]"
        >
          {yakin ? "Yakin hapus?" : "Hapus"}
        </button>
      </div>
    </div>
  );
}
