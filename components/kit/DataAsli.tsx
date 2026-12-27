"use client";

import { useEffect, useRef, useState } from "react";
import { CHAMBERS } from "@/lib/levels";
import { accelErrorGain } from "@/lib/physics";
import { play } from "@/lib/sfx";
import GrafikKecepatan from "./GrafikKecepatan";
import JarakAsli from "./JarakAsli";
import { posisiMobil, sambungKit, type HasilKit } from "./kitSensor";
import Riwayat, {
  bacaRiwayat, PERMUKAAN, simpanRiwayat, type Permukaan, type Rekaman,
} from "./Riwayat";
import Soal from "./Soal";
import TitikBerhenti from "./TitikBerhenti";

// Harus broker yang sama dengan di physioverse_kit.ino.
// Broker publik ini hanya untuk uji coba. Ganti sebelum lomba.
const BROKER = "wss://broker.hivemq.com:8884/mqtt";

// Sama dengan data contoh dari perintah "d" di ESP32.
const CONTOH: HasilKit = {
  no: 0, v1: 0.74, v2: 0.65, a: -0.3475, selang: 0.259,
  jarak: 0.18, selisih: 0, valid: true, kalibrasi: true, demo: true,
};

// Galat 1% di kecepatan sudah jadi 10% di percepatan, batas yang masih mau diterima di uji akurasi.
const GALAT_MAKS = 10;

const rapikan = (id: string) => id.trim().toLowerCase();
const idSah = (id: string) => /^kit-[0-9a-f]{6}$/.test(id);

function idTersimpan() {
  try {
    return localStorage.getItem("idKit") ?? "";
  } catch {
    return "";
  }
}

type Props = {
  /** Dipanggil tiap ada dorongan yang datanya valid, termasuk data contoh. */
  onData: (hasil: HasilKit) => void;
  url?: string;
  /** Akun broker khusus web yang hanya boleh membaca. Nilainya terlihat siapa saja. */
  username?: string;
  password?: string;
  /** Dari tautan di kit. Kalau bentuknya benar, langsung disambungkan. */
  idAwal?: string;
};

/** Muat dengan `ssr: false`: ID kit dibaca dari localStorage saat render pertama. */
export default function DataAsli({
  onData, url = BROKER, username, password, idAwal = "",
}: Props) {
  const [ketikan, setKetikan] = useState(() => idAwal || idTersimpan());
  const [idKit, setIdKit] = useState(() => (idSah(rapikan(idAwal)) ? rapikan(idAwal) : null));
  const [tersambung, setTersambung] = useState(false);
  const [hasil, setHasil] = useState<Rekaman | null>(null);
  const [riwayat, setRiwayat] = useState(() => (idKit ? bacaRiwayat(idKit) : []));
  // Bertambah tiap dorongan, supaya soalnya mulai dari awal walau angkanya sama.
  const [ke, setKe] = useState(0);
  const [terjawab, setTerjawab] = useState(false);
  const [terprediksi, setTerprediksi] = useState(false);
  // Sengaja tanpa pilihan awal, supaya tidak ada dorongan yang tercatat di permukaan yang salah.
  const [permukaan, setPermukaan] = useState<Permukaan>();

  // Supaya sambungan tidak diulang tiap kali halaman induk dirender.
  const kirim = useRef(onData);
  useEffect(() => {
    kirim.current = onData;
  }, [onData]);
  // Sama, supaya mengganti permukaan tidak memutus sambungan.
  const permukaanKini = useRef(permukaan);
  useEffect(() => {
    permukaanKini.current = permukaan;
  }, [permukaan]);

  function terima(h: HasilKit) {
    // Siapa pun bisa mengirim ke broker publik, jadi gerakan yang mustahil diabaikan.
    if (h.selang <= 0 || posisiMobil(h, h.selang) <= 0) return;
    const rekaman: Rekaman = h.demo ? h : { ...h, permukaan: permukaanKini.current };
    setHasil(rekaman);
    setKe((n) => n + 1);
    setTerjawab(false);
    setTerprediksi(false);
    if (!h.demo) setRiwayat((lama) => [...lama, rekaman]);
    if (h.valid) kirim.current(h);
  }

  useEffect(() => {
    if (!idKit) return;
    const putus = sambungKit({
      url, idKit, username, password, onHasil: terima, onStatus: setTersambung,
    });
    return () => {
      putus();
      setTersambung(false);
    };
  }, [idKit, url, username, password]);

  useEffect(() => {
    if (idKit) simpanRiwayat(idKit, riwayat);
  }, [idKit, riwayat]);

  function catatBerhenti(berhenti: number) {
    if (!hasil) return;
    const baru = { ...hasil, berhenti };
    setHasil(baru);
    setRiwayat((lama) => lama.map((h) => (h === hasil ? baru : h)));
  }

  const galat = hasil ? accelErrorGain(hasil.v1, hasil.v2) : 0;

  const idRapi = rapikan(ketikan);
  const idBenar = idSah(idRapi);

  function sambungkan() {
    if (!idBenar) return;
    play("select");
    try {
      localStorage.setItem("idKit", idRapi);
    } catch {
      // penyimpanan diblokir, ID tinggal diketik lagi lain kali
    }
    setIdKit(idRapi);
    setRiwayat(bacaRiwayat(idRapi));
  }

  return (
    <section
      aria-label="Data asli dari kit LAJU"
      className="grid gap-5 border-b border-rule p-6"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sambungkan();
        }}
        className="grid gap-3"
      >
        <label className="grid gap-2">
          <span className="tag">ID kit</span>
          <input
            value={ketikan}
            onChange={(e) => setKetikan(e.target.value)}
            placeholder="kit-a1b2c3"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            className="field w-full px-3.5 py-3 font-mono text-[16px] text-starlight placeholder:text-ashdim"
          />
        </label>
        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={!idBenar || idRapi === idKit} className="btn grow">
            Sambungkan
          </button>
          <button type="button" onClick={() => terima(CONTOH)} className="btn grow">
            Pakai data contoh
          </button>
        </div>
        <p role="status" className="text-[13px] leading-relaxed text-ash">
          {idRapi !== "" && !idBenar
            ? "ID kit diawali kit- lalu 6 karakter, isinya angka 0-9 atau huruf a-f."
            : !idKit
              ? "Ketik ID kit yang muncul di Serial Monitor. Belum punya alatnya? Pakai data contoh."
              : tersambung
                ? `Tersambung ke ${idKit}. Dorong mobilnya!`
                : `Menunggu ${idKit}. Pastikan kit menyala dan WiFi-nya tersambung.`}
        </p>
      </form>

      {idKit && (
        <div className="grid gap-2">
          <p id="permukaan" className="tag">Permukaan</p>
          <div role="group" aria-labelledby="permukaan" className="hud grid grid-cols-3 gap-1 p-1">
            {PERMUKAAN.map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={permukaan === p}
                onClick={() => {
                  play("move");
                  setPermukaan(p);
                }}
                className={`rounded-md py-2.5 text-[13px] transition-colors duration-500 ease-settle ${
                  permukaan === p ? "bg-graphite-hi" : "text-ash hover:text-starlight"
                }`}
                style={permukaan === p ? { color: CHAMBERS.kinetics.tint } : undefined}
              >
                {p}
              </button>
            ))}
          </div>
          <p className="text-[12px] leading-relaxed text-ash">
            {permukaan
              ? "Dicatat untuk dorongan berikutnya."
              : "Pilih sebelum mendorong, supaya tercatat di CSV."}
          </p>
        </div>
      )}

      {hasil && !hasil.valid && (
        <p role="alert" className="border-l border-oxide pl-4 text-[14px] leading-relaxed text-oxide">
          Datanya belum konsisten (selisih {hasil.selisih.toFixed(1)}%). Ulangi dorongannya.
        </p>
      )}

      {hasil?.valid && (
        <div key={ke} className="grid gap-4 border-t border-rule pt-5">
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`chip ${hasil.demo ? "[--tint:var(--color-champagne)]" : "[--tint:var(--color-quantum)]"}`}
            >
              {hasil.demo ? "Data contoh" : `Dorongan ke-${hasil.no}`}
              {hasil.permukaan && ` · ${hasil.permukaan}`}
            </span>
            {!hasil.demo && !hasil.kalibrasi && (
              <span className="text-[12px] text-oxide">Kit belum dikalibrasi</span>
            )}
          </div>

          <dl className="grid grid-cols-3 gap-3">
            <Bacaan nama="v₁" nilai={hasil.v1} satuan="m/s" />
            <Bacaan nama="v₂" nilai={hasil.v2} satuan="m/s" />
            <Bacaan nama="t" nilai={hasil.selang} satuan="s" />
          </dl>

          {!hasil.demo && galat > GALAT_MAKS && (
            <p role="alert" className="border-l border-oxide pl-4 text-[14px] leading-relaxed text-oxide">
              v₁ dan v₂ terlalu mirip
              {Number.isFinite(galat) &&
                `: galat 1% di kecepatan jadi sekitar ${galat.toFixed(0)}% di percepatan`}
              . Coba dorong lebih pelan.
            </p>
          )}

          <Soal
            tanya="Berapa percepatannya (m/s²)?"
            contoh="boleh minus, misalnya -1.2"
            kunci={hasil.a}
            batasMin={0.02}
            benar={`Benar! a = (v₂ − v₁) / t = ${hasil.a.toFixed(3)} m/s².`}
            petunjuk="Belum tepat. Pakai a = (v₂ − v₁) / t, dan perhatikan tanda minusnya."
            langkah={[
              `v₂ − v₁ = ${hasil.v2.toFixed(3)} − ${hasil.v1.toFixed(3)} = ${(hasil.v2 - hasil.v1).toFixed(3)} m/s`,
              `a = (v₂ − v₁) / t = ${(hasil.v2 - hasil.v1).toFixed(3)} / ${hasil.selang.toFixed(3)} = ?`,
            ]}
            onBenar={() => setTerjawab(true)}
          />

          {terjawab && (
            <>
              <GrafikKecepatan hasil={hasil} />
              <TitikBerhenti hasil={hasil} onBenar={() => setTerprediksi(true)} />
            </>
          )}

          {riwayat.includes(hasil) && (
            <JarakAsli hasil={hasil} terprediksi={terprediksi} onSimpan={catatBerhenti} />
          )}
        </div>
      )}

      {riwayat.length > 0 && <Riwayat riwayat={riwayat} onHapus={() => setRiwayat([])} />}
    </section>
  );
}

function Bacaan({ nama, nilai, satuan }: { nama: string; nilai: number; satuan: string }) {
  return (
    <div className="grid gap-1">
      <dt className="font-mono text-[12px] text-ash">{nama}</dt>
      <dd className="font-mono text-[16px] tabular-nums text-champagne">
        {nilai.toFixed(3)} <span className="text-[12px] text-ash">{satuan}</span>
      </dd>
    </div>
  );
}
