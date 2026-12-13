
import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import { useNavigate } from "react-router-dom";
import {
  Sparkles,
  RefreshCw,
  Save,
  CheckCircle,
  ChevronRight,
  AlertTriangle,
} from "lucide-react";

const NAVY = "#0D1B2E";
const GOLD = "#C9A53E";

interface InsightCard {
  judul: string;
  isi: string;
}

interface Development {
  date: string;
  event: string;
}

interface InsightData {
  keyInsight: string;
  totalMentions: number;
  insights: InsightCard[];
  developments: Development[];
  mainFindings: string[];
  attentionPoints: string[];
  virality: {
    reach: number | null;
    interactions: number | null;
    note: string;
  };
  sentimentDistribution: {
    positive: number | null;
    neutral: number | null;
    negative: number | null;
  };
  trendConclusions: string[];
}

export default function Insight() {
  const navigate = useNavigate();

  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [saved, setSaved] = useState(false);

  const [insightData, setInsightData] = useState<InsightData | null>(null);

  const [sourceMeta, setSourceMeta] = useState({
    articles: 0,
    keyPoints: 0,
  });

  // MEMBUAT INSIGHT DARI BACKEND GEMINI
  const handleGenerate = async () => {
    setGenerating(true);
    setGenerated(false);

    try {
      // Ambil data dari halaman Perangkuman
      const savedInput = sessionStorage.getItem("dinhas_insight_input");

      if (!savedInput) {
        throw new Error(
          "Data perangkuman tidak ditemukan. Silakan lakukan perangkuman terlebih dahulu."
        );
      }

      const input = JSON.parse(savedInput);

      if (
        !input.articles ||
        input.articles.length === 0 ||
        !input.summary ||
        !input.keyPoints
      ) {
        throw new Error("Data berita atau ringkasan belum lengkap.");
      }

      // Kirim data ke backend
      const response = await fetch("http://localhost:5000/api/insight", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          articles: input.articles,
          summary: input.summary,
          keyPoints: input.keyPoints,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Gagal membentuk insight dari AI."
        );
      }

      // Simpan hasil insight ke state
      setInsightData(result.data);

      // SIMPAN OTOMATIS UNTUK HALAMAN LAPORAN
      sessionStorage.setItem(
        "dinhas_insight_result",
        JSON.stringify(result.data)
      );

      // Simpan jumlah sumber data
      setSourceMeta({
        articles: input.articles.length,
        keyPoints: input.keyPoints.length,
      });

      setGenerated(true);
    } catch (error) {
      console.error("INSIGHT ERROR:", error);

      alert(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat membentuk insight."
      );

      setGenerated(false);
    } finally {
      setGenerating(false);
    }
  };
  // MEMBACA HASIL INSIGHT YANG SUDAH TERSIMPAN
useEffect(() => {
  const savedInsight = sessionStorage.getItem("dinhas_insight_result");
  const savedInput = sessionStorage.getItem("dinhas_insight_input");

  if (savedInsight) {
    try {
      const parsedInsight = JSON.parse(savedInsight);
      setInsightData(parsedInsight);
      setGenerated(true);

      if (savedInput) {
        const parsedInput = JSON.parse(savedInput);

        setSourceMeta({
          articles: parsedInput.articles?.length || 0,
          keyPoints: parsedInput.keyPoints?.length || 0,
        });
      }

      return;
    } catch (error) {
      console.error("Gagal membaca hasil Insight:", error);
    }
  }

  handleGenerate();
}, []);

  const handleSave = () => {
    if (!insightData) {
      alert("Belum ada insight yang dapat disimpan.");
      return;
    }

    sessionStorage.setItem(
      "dinhas_insight_result",
      JSON.stringify(insightData)
    );

    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <Layout
      title="Pembentukan Wawasan"
      subtitle="Wawasan dihasilkan dari analisis, ringkasan, dan perkembangan isu"
    >
      {/* GENERATION SOURCE */}
      <div
        className="bg-white rounded-xl p-4 md:p-5 border mb-4 md:mb-5"
        style={{ borderColor: "#E2E8F0" }}
      >
        <p
          className="text-xs font-medium uppercase tracking-wider mb-3"
          style={{
            color: "#94A3B8",
            fontFamily: "JetBrains Mono, monospace",
          }}
        >
          Insight Dihasilkan Dari
        </p>

        <div className="flex items-center gap-3 overflow-x-auto pb-1">
          {[
            {
              label: "Hasil Analisis",
              sub: `${sourceMeta.articles} berita terpilih`,
              color: "#DBEAFE",
              textColor: "#1D4ED8",
            },
            {
              label: "Ringkasan Informasi",
              sub: `${sourceMeta.keyPoints} poin utama`,
              color: "rgba(201,165,62,0.12)",
              textColor: GOLD,
            },
            {
              label: "Perkembangan Isu",
              sub: `${insightData?.developments?.length || 0} milestone`,
              color: "#DCFCE7",
              textColor: "#16A34A",
            },
          ].map((item, i) => (
            <div
              key={i}
              className="flex items-center gap-2 flex-shrink-0"
            >
              <div
                className="px-3 py-2 rounded-lg"
                style={{ backgroundColor: item.color }}
              >
                <p
                  className="text-xs font-semibold whitespace-nowrap"
                  style={{ color: item.textColor }}
                >
                  {item.label}
                </p>

                <p
                  className="text-xs mt-0.5 whitespace-nowrap"
                  style={{ color: item.textColor, opacity: 0.7 }}
                >
                  {item.sub}
                </p>
              </div>

              {i < 2 && (
                <ChevronRight
                  size={14}
                  style={{ color: "#CBD5E0" }}
                  className="flex-shrink-0"
                />
              )}
            </div>
          ))}

          <ChevronRight
            size={14}
            style={{ color: "#CBD5E0" }}
            className="flex-shrink-0"
          />

          <div
            className="px-3 py-2 rounded-lg flex items-center gap-2 flex-shrink-0"
            style={{ backgroundColor: "rgba(201,165,62,0.15)" }}
          >
            <Sparkles size={14} style={{ color: GOLD }} />
            <p
              className="text-xs font-semibold"
              style={{ color: GOLD }}
            >
              AI Insight
            </p>
          </div>
        </div>
      </div>

      {/* LOADING */}
      {generating && (
        <div
          className="bg-white rounded-xl p-8 border mb-4 flex flex-col items-center gap-4"
          style={{ borderColor: "#E2E8F0" }}
        >
          <div
            className="w-12 h-12 rounded-full border-2 border-t-transparent animate-spin"
            style={{
              borderColor: `${GOLD}40`,
              borderTopColor: GOLD,
            }}
          />

          <p
            className="text-sm font-medium"
            style={{ color: "#64748B" }}
          >
            AI sedang membentuk insight…
          </p>

          <p className="text-xs" style={{ color: "#94A3B8" }}>
            Menganalisis berita dan ringkasan informasi
          </p>
        </div>
      )}

      {/* HASIL INSIGHT */}
      {generated && !generating && insightData && (
        <>
          {/* KEY INSIGHT */}
          <div
            className="rounded-xl p-4 md:p-5 border mb-4 md:mb-5"
            style={{
              backgroundColor: NAVY,
              borderColor: NAVY,
            }}
          >
            <div className="flex items-center gap-2 mb-3">
              <Sparkles size={16} style={{ color: GOLD }} />

              <p
                className="text-xs font-semibold uppercase tracking-wider"
                style={{
                  color: GOLD,
                  fontFamily: "JetBrains Mono, monospace",
                }}
              >
                Wawasan Utama
              </p>
            </div>

            <p
              className="text-sm md:text-base leading-relaxed text-white"
              style={{ fontFamily: "DM Sans, sans-serif" }}
            >
              {insightData.keyInsight}
            </p>
          </div>

          {/* INSIGHT CARDS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4 mb-4 md:mb-5">
            {insightData.insights.slice(0, 3).map((insight, i) => (
              <div
                key={i}
                className="bg-white rounded-xl p-4 border"
                style={{ borderColor: "#E2E8F0" }}
              >
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xl">💡</span>

                  <h4
                    className="font-semibold text-sm"
                    style={{
                      color: NAVY,
                      fontFamily: "DM Sans, sans-serif",
                    }}
                  >
                    {insight.judul}
                  </h4>
                </div>

                <p
                  className="text-sm leading-relaxed"
                  style={{ color: "#475569" }}
                >
                  {insight.isi}
                </p>
              </div>
            ))}
          </div>

          {/* SECOND ROW */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4 mb-4 md:mb-5">
            {insightData.insights.slice(3).map((insight, i) => (
              <div
                key={i}
                className="bg-white rounded-xl p-4 border"
                style={{ borderColor: "#E2E8F0" }}
              >
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xl">💡</span>

                  <h4
                    className="font-semibold text-sm"
                    style={{
                      color: NAVY,
                      fontFamily: "DM Sans, sans-serif",
                    }}
                  >
                    {insight.judul}
                  </h4>
                </div>

                <p
                  className="text-sm leading-relaxed"
                  style={{ color: "#475569" }}
                >
                  {insight.isi}
                </p>
              </div>
            ))}

            {/* PERKEMBANGAN ISU */}
            <div
              className="bg-white rounded-xl p-4 border"
              style={{ borderColor: "#E2E8F0" }}
            >
              <h4
                className="font-semibold text-sm mb-3"
                style={{
                  color: NAVY,
                  fontFamily: "DM Sans, sans-serif",
                }}
              >
                Perkembangan Isu (Kronologis)
              </h4>

              <div className="space-y-3">
                {insightData.developments.map((d, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <span
                      className="text-xs font-bold px-2 py-1 rounded flex-shrink-0"
                      style={{
                        backgroundColor: "rgba(201,165,62,0.1)",
                        color: GOLD,
                        fontFamily: "JetBrains Mono, monospace",
                      }}
                    >
                      {d.date}
                    </span>

                    <p
                      className="text-xs leading-snug"
                      style={{ color: "#475569" }}
                    >
                      {d.event}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* TEMUAN DAN INDIKASI */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4 mb-4 md:mb-5">
            {/* TEMUAN UTAMA */}
            <div
              className="bg-white rounded-xl p-4 border"
              style={{ borderColor: "#E2E8F0" }}
            >
              <h4
                className="font-semibold text-sm mb-3"
                style={{
                  color: NAVY,
                  fontFamily: "DM Sans, sans-serif",
                }}
              >
                Temuan Utama
              </h4>

              <ul className="space-y-2.5">
                {insightData.mainFindings.map((f, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2.5"
                  >
                    <div
                      className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0"
                      style={{ backgroundColor: GOLD }}
                    />

                    <p
                      className="text-sm leading-snug"
                      style={{ color: "#475569" }}
                    >
                      {f}
                    </p>
                  </li>
                ))}
              </ul>
            </div>

            {/* INDIKASI PERHATIAN */}
            <div
              className="bg-white rounded-xl p-4 border"
              style={{ borderColor: "#E2E8F0" }}
            >
              <div className="flex items-center gap-2 mb-3">
                <AlertTriangle
                  size={14}
                  style={{ color: "#EAB308" }}
                />

                <h4
                  className="font-semibold text-sm"
                  style={{
                    color: NAVY,
                    fontFamily: "DM Sans, sans-serif",
                  }}
                >
                  Indikasi Perhatian
                </h4>
              </div>

              <ul className="space-y-2.5">
                {insightData.attentionPoints.map((p, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2.5"
                  >
                    <div
                      className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0"
                      style={{ backgroundColor: "#EAB308" }}
                    />

                    <p
                      className="text-sm leading-snug"
                      style={{ color: "#475569" }}
                    >
                      {p}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          
          {/* STATISTIK BERITA */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4 mb-4 md:mb-5">

           
          {/* TINGKAT VIRALITAS */}
          <div
            className="bg-white rounded-xl p-4 border"
            style={{ borderColor: "#E2E8F0" }}
          >
            <h4 className="font-semibold text-sm mb-3" style={{ color: NAVY }}>
              Tingkat Viralitas
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* TOTAL MENTIONS */}
              <div className="rounded-lg p-3" style={{ backgroundColor: "#F1F5F9" }}>
                <p className="text-xs mb-1" style={{ color: "#64748B" }}>
                  Total Mentions
                </p>
                <p className="text-lg font-bold" style={{ color: NAVY }}>
                  {(insightData.totalMentions ?? 0).toLocaleString("id-ID")}
                </p>
              </div>

              {/* JANGKAUAN */}
              <div className="rounded-lg p-3" style={{ backgroundColor: "#F1F5F9" }}>
                <p className="text-xs mb-1" style={{ color: "#64748B" }}>
                  Jangkauan
                </p>
                <p className="text-base md:text-lg font-bold break-words" style={{ color: NAVY }}>
                  {insightData.virality?.reach != null
                    ? insightData.virality.reach.toLocaleString("id-ID")
                    : "Belum tersedia"}
                </p>
              </div>

              {/* INTERAKSI */}
              <div className="rounded-lg p-3" style={{ backgroundColor: "#F1F5F9" }}>
                <p className="text-xs mb-1" style={{ color: "#64748B" }}>
                  Interaksi
                </p>
                <p className="text-base md:text-lg font-bold break-words" style={{ color: NAVY }}>
                  {insightData.virality?.interactions != null
                    ? insightData.virality.interactions.toLocaleString("id-ID")
                    : "Belum tersedia"}
                </p>
              </div>
            </div>

            <p className="text-xs mt-3" style={{ color: "#64748B" }}>
              {insightData.virality?.note || "Data jangkauan dan interaksi belum tersedia."}
            </p>
          </div>


            {/* SENTIMEN */}
            <div
              className="bg-white rounded-xl p-4 border"
              style={{ borderColor: "#E2E8F0" }}
            >
              <h4 className="font-semibold text-sm mb-3" style={{ color: NAVY }}>
                Distribusi Sentimen
              </h4>

              {[
                {
                  label: "Positif",
                  value: insightData.sentimentDistribution?.positive,
                  color: "#16A34A",
                },
                {
                  label: "Netral",
                  value: insightData.sentimentDistribution?.neutral,
                  color: "#64748B",
                },
                {
                  label: "Negatif",
                  value: insightData.sentimentDistribution?.negative,
                  color: "#DC2626",
                },
              ].map((item) => (
                <div key={item.label} className="flex justify-between items-center mb-3">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-sm" style={{ color: "#475569" }}>
                      {item.label}
                    </span>
                  </div>

                  <span className="text-sm font-semibold" style={{ color: NAVY }}>
                    {item.value != null ? `${item.value} berita` : "Belum tersedia"}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* KESIMPULAN TREN */}
          <div
            className="bg-white rounded-xl p-4 border mb-4 md:mb-5"
            style={{ borderColor: "#E2E8F0" }}
          >
            <h4 className="font-semibold text-sm mb-3" style={{ color: NAVY }}>
              Kesimpulan Tren
            </h4>

            {insightData.trendConclusions?.length > 0 ? (
              <ul className="space-y-2.5">
                {insightData.trendConclusions.map((conclusion, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <div
                      className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0"
                      style={{ backgroundColor: GOLD }}
                    />
                    <p className="text-sm leading-snug" style={{ color: "#475569" }}>
                      {conclusion}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm" style={{ color: "#94A3B8" }}>
                Kesimpulan tren belum tersedia.
              </p>
            )}
          </div>
        </>
      )}

      {/* ACTIONS */}
      <div className="flex flex-wrap gap-2 md:gap-3">
        <button
          onClick={handleGenerate}
          disabled={generating}
          className="flex items-center gap-2 px-3 md:px-4 py-2.5 rounded-lg border text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
          style={{
            borderColor: "#E2E8F0",
            color: "#475569",
          }}
        >
          <RefreshCw size={14} />
          <span className="hidden sm:inline">Regenerate</span> Insight
        </button>

        <button
          onClick={handleSave}
          disabled={!generated || !insightData}
          className="flex items-center gap-2 px-3 md:px-4 py-2.5 rounded-lg text-white text-sm font-medium disabled:opacity-50"
          style={{
            backgroundColor: saved ? "#16A34A" : NAVY,
          }}
        >
          {saved ? (
            <CheckCircle size={14} />
          ) : (
            <Save size={14} />
          )}

          {saved ? "Tersimpan!" : "Simpan Insight"}
        </button>

        <button
          onClick={() => navigate("/laporan")}
          disabled={!generated || !insightData}
          className="ml-auto px-4 md:px-5 py-2.5 rounded-lg text-white text-sm font-semibold disabled:opacity-50"
          style={{ backgroundColor: GOLD }}
        >
          Generate Laporan →
        </button>
      </div>
    </Layout>
  );
}
