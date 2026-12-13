
import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import { useNavigate } from "react-router-dom";
import {
  FileText,
  Settings,
  CheckSquare,
  Download,
  Loader,
  CheckCircle,
  BarChart2,
  Newspaper,
  Lightbulb,
  BookOpen,
} from "lucide-react";

const NAVY = "#0D1B2E";
const GOLD = "#C9A53E";

const genSteps = [
  "Mengambil hasil analisis",
  "Memasukkan ringkasan",
  "Memasukkan insight",
  "Membuat visualisasi",
  "Menyusun slide",
  "Menerapkan template",
  "PowerPoint selesai",
];

interface Article {
  id?: number;
  judul?: string;
  title?: string;
  sumber?: string;
  source?: string;
  tanggal?: string;
  published_at?: string;
  relevansi?: string;
  sentimen?: string;
  topik?: string;
  url?: string;
}

interface InsightData {
  keyInsight?: string;
  totalMentions?: number;
  virality?: {
    reach?: number | null;
    interactions?: number | null;
    note?: string;
  };
  insights?: { judul: string; isi: string }[];
  developments?: { date: string; event: string }[];
  mainFindings?: string[];
  attentionPoints?: string[];
}

function getDate(article: Article) {
  return article.tanggal || article.published_at || "";
}

function formatDate(value: string) {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function Laporan() {
  const navigate = useNavigate();

  const [title, setTitle] = useState("Laporan Monitoring");
  const [keyword, setKeyword] = useState("-");
  const [period, setPeriod] = useState("-");
  const [articles, setArticles] = useState<Article[]>([]);
  const [summary, setSummary] = useState("");
  const [insight, setInsight] = useState<InsightData | null>(null);

  const [template, setTemplate] = useState("Formal Institusional");
  const [includeCharts, setIncludeCharts] = useState(true);
  const [includeNews, setIncludeNews] = useState(true);
  const [includeInsight, setIncludeInsight] = useState(true);

  const [generating, setGenerating] = useState(false);
  const [genStep, setGenStep] = useState(-1);
  const [done, setDone] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  // MEMBACA DATA HASIL PENCARIAN, PERANGKUMAN, DAN INSIGHT
  useEffect(() => {
    try {
      const searchRaw = sessionStorage.getItem("dinhas_search_result");
      const inputRaw = sessionStorage.getItem("dinhas_insight_input");
      const insightRaw = sessionStorage.getItem("dinhas_insight_result");

      const searchData = searchRaw ? JSON.parse(searchRaw) : {};
      const inputData = inputRaw ? JSON.parse(inputRaw) : {};
      const insightData = insightRaw ? JSON.parse(insightRaw) : null;

      const searchArticles: Article[] =
        searchData.results || searchData.data?.results || [];

      const selectedArticles: Article[] =
        inputData.articles || [];

      // Gunakan berita yang dipilih untuk perangkuman.
      // Jika belum ada, gunakan hasil pencarian.
      const reportArticles =
        selectedArticles.length > 0
          ? selectedArticles
          : searchArticles;

      setArticles(reportArticles);
      setInsight(insightData);

      const actualKeyword =
        searchData.keyword ||
        searchData.data?.keyword ||
        inputData.keyword ||
        reportArticles[0]?.topik ||
        "Hasil Monitoring";

      setKeyword(actualKeyword);
      setTitle(`Laporan Monitoring ${actualKeyword}`);

      const actualSummary =
        inputData.summary ||
        searchData.data?.summary ||
        searchData.summary ||
        "";

      setSummary(actualSummary);

      const dates = reportArticles
        .map((article) => getDate(article))
        .filter(Boolean)
        .map((date) => new Date(date))
        .filter((date) => !Number.isNaN(date.getTime()))
        .sort((a, b) => a.getTime() - b.getTime());

      if (dates.length > 0) {
        const first = dates[0].toLocaleDateString("id-ID", {
          day: "numeric",
          month: "long",
          year: "numeric",
        });

        const last = dates[dates.length - 1].toLocaleDateString("id-ID", {
          day: "numeric",
          month: "long",
          year: "numeric",
        });

        setPeriod(first === last ? first : `${first} – ${last}`);
      } else {
        setPeriod("Periode tidak tersedia");
      }
    } catch (error) {
      console.error("Gagal membaca data laporan:", error);
    }
  }, []);

  const relevantArticles = articles.filter(
    (article) =>
      article.relevansi?.toLowerCase() === "relevan"
  );

  const relevantCount = relevantArticles.length;

  const totalMentions =
    insight?.totalMentions ??
    new Set(
      articles
        .filter((article) => article.url)
        .map((article) => article.url)
    ).size;

    const sentimentCounts = {
    Positif: 0,
    Netral: 0,
    Negatif: 0,
  };

  articles.forEach((article) => {
    const sentiment = (article.sentimen || "").toLowerCase();

    if (sentiment.includes("positif")) sentimentCounts.Positif++;
    else if (sentiment.includes("negatif")) sentimentCounts.Negatif++;
    else if (sentiment.includes("netral")) sentimentCounts.Netral++;
  });

  const analyzedCount =
    sentimentCounts.Positif +
    sentimentCounts.Netral +
    sentimentCounts.Negatif;

  const sentimentData = [
    {
      name: "Positif",
      value: analyzedCount
        ? Math.round((sentimentCounts.Positif / analyzedCount) * 100)
        : 0,
      color: "#16A34A",
    },
    {
      name: "Netral",
      value: analyzedCount
        ? Math.round((sentimentCounts.Netral / analyzedCount) * 100)
        : 0,
      color: "#94A3B8",
    },
    {
      name: "Negatif",
      value: analyzedCount
        ? Math.round((sentimentCounts.Negatif / analyzedCount) * 100)
        : 0,
      color: "#EF4444",
    },
  ];

  const topicCounts: Record<string, number> = {};

  articles.forEach((article) => {
    const topic = article.topik?.trim();

    if (topic && topic !== "-") {
      topicCounts[topic] = (topicCounts[topic] || 0) + 1;
    }
  });

  const topicData = Object.entries(topicCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  const sources = Array.from(
    new Set(
      articles
        .map((article) => article.sumber || article.source)
        .filter(Boolean)
    )
  );

  const handleGenerate = () => {
    if (articles.length === 0) {
      alert("Belum ada data berita. Silakan lakukan pencarian terlebih dahulu.");
      return;
    }

    setDone(false);
    setGenerating(true);
    setGenStep(0);

    genSteps.forEach((_, index) => {
      setTimeout(() => {
        setGenStep(index);

        if (index === genSteps.length - 1) {
          setTimeout(() => {
            setGenerating(false);
            setDone(true);
          }, 600);
        }
      }, index * 700);
    });
  };

  const sections = [
    { no: 1, title: "Identitas Isu", icon: <BookOpen size={14} style={{ color: GOLD }} /> },
    { no: 2, title: "Ringkasan Informasi", icon: <FileText size={14} style={{ color: GOLD }} /> },
    { no: 3, title: "Jumlah Berita", icon: <Newspaper size={14} style={{ color: GOLD }} /> },
    { no: 4, title: "Analisis Sentimen", icon: <BarChart2 size={14} style={{ color: GOLD }} /> },
    { no: 5, title: "Klasifikasi Topik/Isu", icon: <BarChart2 size={14} style={{ color: GOLD }} /> },
    { no: 6, title: "Perkembangan Isu", icon: <BarChart2 size={14} style={{ color: GOLD }} /> },
    { no: 7, title: "Sumber Media", icon: <Newspaper size={14} style={{ color: GOLD }} /> },
    { no: 8, title: "Berita Relevan", icon: <Newspaper size={14} style={{ color: GOLD }} /> },
    { no: 9, title: "Insight", icon: <Lightbulb size={14} style={{ color: GOLD }} /> },
    { no: 10, title: "Kesimpulan", icon: <BookOpen size={14} style={{ color: GOLD }} /> },
  ];

  return (
    <Layout
      title="Generate Laporan"
      subtitle="Buat laporan monitoring yang komprehensif dan profesional"
    >
      <div className="flex gap-2 mb-4 md:mb-5">
        <button
          className="px-4 py-2 rounded-lg text-sm font-medium text-white"
          style={{ backgroundColor: NAVY }}
        >
          Buat Laporan
        </button>

        <button
          onClick={() => navigate("/laporan/history")}
          className="px-4 py-2 rounded-lg text-sm font-medium hover:bg-slate-100"
          style={{ color: "#64748B" }}
        >
          Riwayat Laporan
        </button>
      </div>

      <div className="md:hidden mb-4">
        <button
          onClick={() => setShowSettings(!showSettings)}
          className="w-full flex items-center gap-2 px-4 py-3 bg-white rounded-xl border text-sm font-medium"
          style={{ borderColor: "#E2E8F0", color: NAVY }}
        >
          <Settings size={14} />
          Report Settings
          <span className="ml-auto">▾</span>
        </button>

        {showSettings && (
          <div className="bg-white rounded-xl border mt-2 p-4 space-y-4">
            <SettingsPanel
              title={title}
              setTitle={setTitle}
              template={template}
              setTemplate={setTemplate}
              includeCharts={includeCharts}
              setIncludeCharts={setIncludeCharts}
              includeNews={includeNews}
              setIncludeNews={setIncludeNews}
              includeInsight={includeInsight}
              setIncludeInsight={setIncludeInsight}
            />
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5">
        <div className="md:col-span-2 space-y-4">
          <div
            className="bg-white rounded-xl border overflow-hidden"
            style={{ borderColor: "#E2E8F0" }}
          >
            <div className="p-4 md:p-6" style={{ backgroundColor: NAVY }}>
              <div className="flex items-center gap-2 mb-3">
                <div
                  className="w-6 h-6 rounded flex items-center justify-center"
                  style={{ backgroundColor: GOLD }}
                >
                  <span className="text-white text-xs font-bold">D</span>
                </div>

                <span className="text-white text-sm font-bold">DINHAS</span>

                <span
                  className="text-xs ml-auto hidden sm:block"
                  style={{ color: "rgba(255,255,255,0.5)" }}
                >
                  Digital Intelligence News & Analysis System
                </span>
              </div>

              <h2 className="text-sm md:text-lg font-bold text-white leading-tight mb-2">
                {title}
              </h2>

              <div
                className="flex flex-wrap gap-x-4 gap-y-1 text-xs"
                style={{ color: "rgba(255,255,255,0.6)" }}
              >
                <span>Periode: {period}</span>
                <span>Total: {articles.length} berita</span>
                <span>Relevan: {relevantCount} berita</span>
              </div>
            </div>

            <div className="p-4 md:p-5 space-y-4 md:space-y-5">
              {sections.map((section) => (
                <div
                  key={section.no}
                  className="border-l-2 pl-4"
                  style={{ borderColor: "#E2E8F0" }}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span
                      className="text-xs font-bold"
                      style={{
                        color: "#94A3B8",
                        fontFamily: "JetBrains Mono, monospace",
                      }}
                    >
                      {String(section.no).padStart(2, "0")}
                    </span>

                    {section.icon}

                    <h4 className="font-semibold text-sm" style={{ color: NAVY }}>
                      {section.title}
                    </h4>
                  </div>

                  {section.no === 1 && (
                    <div className="text-xs space-y-1" style={{ color: "#64748B" }}>
                      <p>
                        <b style={{ color: NAVY }}>Keyword:</b> {keyword}
                      </p>
                      <p>
                        <b style={{ color: NAVY }}>Periode Monitoring:</b> {period}
                      </p>
                    </div>
                  )}

                  {section.no === 2 && (
                    <p className="text-xs leading-relaxed" style={{ color: "#64748B" }}>
                      {summary || "Ringkasan belum tersedia. Silakan lakukan perangkuman berita terlebih dahulu."}
                    </p>
                  )}

                  {section.no === 3 && (
                    <div className="flex flex-wrap gap-6 text-xs">
                      <span>
                        <b style={{ color: NAVY }}>{totalMentions}</b>{" "}
                        <span style={{ color: "#64748B" }}>total mentions</span>
                      </span>
                      <span>
                        <b style={{ color: "#1D4ED8" }}>{relevantCount}</b>{" "}
                        <span style={{ color: "#64748B" }}>berita relevan</span>
                      </span>
                    </div>
                  )}

                  {section.no === 4 && (
                    <div className="flex flex-wrap gap-3 text-xs">
                      {sentimentData.map((item) => (
                        <div key={item.name} className="flex items-center gap-1.5">
                          <div
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                          <span style={{ color: "#64748B" }}>
                            {item.name}:{" "}
                            <b style={{ color: NAVY }}>
                              {analyzedCount ? `${item.value}%` : "Belum dianalisis"}
                            </b>
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {section.no === 5 && (
                    <div className="flex flex-wrap gap-1.5 text-xs">
                      {topicData.length > 0 ? (
                        topicData.map(([topic, count]) => (
                          <span
                            key={topic}
                            className="px-2 py-0.5 rounded-full"
                            style={{ backgroundColor: "#F1F5F9", color: "#475569" }}
                          >
                            {topic} ({count})
                          </span>
                        ))
                      ) : (
                        <span style={{ color: "#64748B" }}>
                          Data klasifikasi topik belum tersedia.
                        </span>
                      )}
                    </div>
                  )}

                  {section.no === 6 && (
                    <div className="space-y-2 text-xs" style={{ color: "#64748B" }}>
                      {insight?.developments?.length ? (
                        insight.developments.map((item, index) => (
                          <p key={index}>
                            <b>{item.date}:</b> {item.event}
                          </p>
                        ))
                      ) : (
                        <p>Perkembangan isu belum tersedia. Bentuk insight terlebih dahulu.</p>
                      )}
                    </div>
                  )}

                  {section.no === 7 && (
                    <p className="text-xs" style={{ color: "#64748B" }}>
                      {sources.length > 0
                        ? sources.join(", ")
                        : "Informasi sumber media belum tersedia."}
                    </p>
                  )}

                  {section.no === 8 && (
                    <div className="text-xs space-y-2" style={{ color: "#64748B" }}>
                      <p>{relevantCount} berita relevan ditemukan.</p>

                      {includeNews && relevantArticles.slice(0, 5).map((article, index) => (
                        <p key={article.id ?? index}>
                          {index + 1}. {article.judul || article.title || "Judul berita tidak tersedia"}
                          {" — "}
                          {article.sumber || article.source || "Sumber tidak diketahui"}
                        </p>
                      ))}
                    </div>
                  )}

                  {section.no === 9 && (
                    <p className="text-xs leading-relaxed" style={{ color: "#64748B" }}>
                      {includeInsight
                        ? insight?.keyInsight || "Insight belum tersedia. Silakan bentuk insight terlebih dahulu."
                        : "Bagian insight tidak disertakan dalam laporan."}
                    </p>
                  )}

                  {section.no === 10 && (
                    <div className="text-xs space-y-1" style={{ color: "#64748B" }}>
                      {includeInsight && insight?.mainFindings?.length ? (
                        insight.mainFindings.map((finding, index) => (
                          <p key={index}>• {finding}</p>
                        ))
                      ) : (
                        <p>
                          Kesimpulan belum tersedia dari hasil insight.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="hidden md:space-y-4 md:block">
          <div
            className="bg-white rounded-xl border p-5"
            style={{ borderColor: "#E2E8F0" }}
          >
            <div className="flex items-center gap-2 mb-4">
              <Settings size={15} style={{ color: NAVY }} />
              <h3 className="font-semibold text-sm" style={{ color: NAVY }}>
                Report Settings
              </h3>
            </div>

            <SettingsPanel
              title={title}
              setTitle={setTitle}
              template={template}
              setTemplate={setTemplate}
              includeCharts={includeCharts}
              setIncludeCharts={setIncludeCharts}
              includeNews={includeNews}
              setIncludeNews={setIncludeNews}
              includeInsight={includeInsight}
              setIncludeInsight={setIncludeInsight}
            />
          </div>

          <GeneratePanel
            generating={generating}
            done={done}
            genStep={genStep}
            title={title}
            onGenerate={handleGenerate}
            navigate={navigate}
          />
        </div>
      </div>

      <div className="md:hidden mt-4">
        <GeneratePanel
          generating={generating}
          done={done}
          genStep={genStep}
          title={title}
          onGenerate={handleGenerate}
          navigate={navigate}
        />
      </div>
    </Layout>
  );
}

function SettingsPanel({
  title,
  setTitle,
  template,
  setTemplate,
  includeCharts,
  setIncludeCharts,
  includeNews,
  setIncludeNews,
  includeInsight,
  setIncludeInsight,
}: any) {
  const inputStyle = {
    borderColor: "#E2E8F0",
    backgroundColor: "#F8FAFC",
    color: NAVY,
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-medium mb-1.5" style={{ color: "#475569" }}>
          Judul Laporan
        </label>
        <textarea
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          rows={3}
          className="w-full px-3 py-2 text-xs rounded-lg border outline-none resize-none"
          style={inputStyle}
        />
      </div>

      <div>
        <label className="block text-xs font-medium mb-1.5" style={{ color: "#475569" }}>
          Template
        </label>
        <select
          value={template}
          onChange={(e) => setTemplate(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-lg border outline-none"
          style={inputStyle}
        >
          {["Formal Institusional", "Modern Profesional", "Akademik"].map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </div>

      <div className="space-y-3">
        <p className="text-xs font-medium" style={{ color: "#475569" }}>
          Konten Laporan
        </p>

        {[
          { label: "Include Charts & Visualisasi", state: includeCharts, set: setIncludeCharts },
          { label: "Include Berita Relevan", state: includeNews, set: setIncludeNews },
          { label: "Include Insight", state: includeInsight, set: setIncludeInsight },
        ].map((item) => (
          <label key={item.label} className="flex items-center gap-3 cursor-pointer">
            <div
              className="w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0"
              style={{
                borderColor: item.state ? GOLD : "#CBD5E0",
                backgroundColor: item.state ? GOLD : "transparent",
              }}
              onClick={() => item.set(!item.state)}
            >
              {item.state && <CheckSquare size={10} className="text-white" />}
            </div>
            <span className="text-xs" style={{ color: "#475569" }}>
              {item.label}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}

function GeneratePanel({
  generating,
  done,
  genStep,
  title,
  onGenerate,
  navigate,
}: any) {
  if (!generating && !done) {
    return (
      <button
        onClick={onGenerate}
        className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl text-white font-semibold text-sm hover:opacity-90"
        style={{ backgroundColor: NAVY }}
      >
        <Download size={16} />
        Generate PowerPoint
      </button>
    );
  }

  const safeFileName = String(title || "Laporan_DINHAS")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "_");

  return (
    <div className="bg-white rounded-xl border p-4 md:p-5" style={{ borderColor: "#E2E8F0" }}>
      <h4 className="font-semibold text-sm mb-4" style={{ color: NAVY }}>
        {done ? "Pembuatan Selesai" : "Membuat Laporan…"}
      </h4>

      <div className="space-y-2.5">
        {genSteps.map((step: string, index: number) => {
          const isDone = index < genStep || (index === genStep && done);
          const isActive = index === genStep && !done;

          return (
            <div key={index} className="flex items-center gap-2.5">
              <div
                className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0"
                style={{
                  backgroundColor: isDone
                    ? "#DCFCE7"
                    : isActive
                    ? "rgba(201,165,62,0.1)"
                    : "#F1F5F9",
                }}
              >
                {isDone ? (
                  <CheckCircle size={10} style={{ color: "#16A34A" }} />
                ) : isActive ? (
                  <Loader size={10} className="animate-spin" style={{ color: GOLD }} />
                ) : null}
              </div>

              <span
                className="text-xs"
                style={{ color: isDone ? "#16A34A" : isActive ? GOLD : "#94A3B8" }}
              >
                {isDone ? "✓ " : ""}
                {step}
              </span>
            </div>
          );
        })}
      </div>

      {done && (
        <div className="mt-4 pt-4 border-t" style={{ borderColor: "#F1F5F9" }}>
          <div
            className="p-3 md:p-4 rounded-xl border flex items-center gap-3"
            style={{ borderColor: "#E2E8F0", backgroundColor: "#F8FAFC" }}
          >
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: "rgba(201,165,62,0.15)" }}
            >
              <FileText size={20} style={{ color: GOLD }} />
            </div>

            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold truncate" style={{ color: NAVY }}>
                {safeFileName}.pptx
              </p>
              <p className="text-xs" style={{ color: "#94A3B8" }}>
                Laporan monitoring DINHAS
              </p>
            </div>
          </div>

          <div className="flex gap-2 mt-3">
            <button
              onClick={() => navigate("/laporan/preview")}
              className="flex-1 py-2 rounded-lg border text-xs font-medium hover:bg-slate-50"
              style={{ borderColor: "#E2E8F0", color: "#475569" }}
            >
              Lihat Preview
            </button>

            <button
              disabled
              title="Fitur ekspor file PowerPoint belum dihubungkan"
              className="flex-1 py-2 rounded-lg text-white text-xs font-medium flex items-center justify-center gap-1.5 opacity-50 cursor-not-allowed"
              style={{ backgroundColor: NAVY }}
            >
              <Download size={12} />
              Download
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
