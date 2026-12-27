"use client";

import { useState } from "react";
import { play } from "@/lib/sfx";
import { meleset, type Rekaman } from "./Riwayat";
import { prediksiBerhenti } from "./TitikBerhenti";

type Props = {
  hasil: Rekaman;
  /** Prediksinya sudah benar, jadi selisihnya boleh tampil tanpa membocorkan jawaban. */
  terprediksi: boolean;
  /** Dalam meter. */
  onSimpan: (berhenti: number) => void;
};

/** Jarak berhenti yang diukur di meja. Bisa diisi tanpa menjawab soalnya, untuk pengambilan data. */
export default function JarakAsli({ hasil, terprediksi, onSimpan }: Props) {
  const [ketikan, setKetikan] = useState("");
  const [salah, setSalah] = useState(false);
  const s = prediksiBerhenti(hasil);
  const selisih = meleset(hasil);

  function simpan() {
    const cm = Number(ketikan.trim().replace(",", "."));
    // Batas bawahnya menangkap angka yang terketik dalam meter.
    const wajar = cm >= 1 && cm <= 1000;
    setSalah(!wajar);
    if (!wajar) return;
    play("select");
    onSimpan(cm / 100);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        simpan();
      }}
      className="grid gap-3 border-t border-rule pt-5"
    >
      <label className="grid gap-2">
        <span className="tag">Jarak berhenti asli (cm)</span>
        <span className="text-[13px] leading-relaxed text-ash">
          Ukur dari gerbang 2 sampai tengah kartu putih di mobil yang sudah berhenti.
        </span>
        <input
          value={ketikan}
          onChange={(e) => {
            setKetikan(e.target.value);
            setSalah(false);
          }}
          placeholder="misalnya 61.5"
          inputMode="decimal"
          autoComplete="off"
          aria-invalid={salah}
          className="field w-full px-3.5 py-3 font-mono text-[16px] tabular-nums text-starlight placeholder:text-ashdim"
        />
      </label>
      <button type="submit" className="btn w-full">
        Simpan ukuran
      </button>
      <p
        role="status"
        className={`text-[14px] leading-relaxed ${salah ? "text-oxide" : "text-ash"}`}
      >
        {salah
          ? "Isi dalam sentimeter, antara 1 dan 1000."
          : hasil.berhenti !== undefined && (
              <>
                Tersimpan {(hasil.berhenti * 100).toFixed(1)} cm.{" "}
                {s !== null &&
                  selisih !== null &&
                  (terprediksi
                    ? `Prediksinya ${(s * 100).toFixed(1)} cm, meleset ${Math.abs(selisih).toFixed(1)}%.`
                    : "Hitung titik berhentinya untuk melihat selisihnya.")}
              </>
            )}
      </p>
    </form>
  );
}
