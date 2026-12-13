import { useRef, useState } from "react";
import pptxgen from "pptxgenjs";
import { toPng } from "html-to-image";
import Layout from "../components/Layout";
import { newsData, sentimentData, topicData, summaryText, keyInsights } from "../data/mockData";
import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, LineChart, Line
} from "recharts";
import { ChevronLeft, ChevronRight, Download, ArrowLeft, Layers } from "lucide-react";
import { useNavigate } from "react-router-dom";

const NAVY = "#0D1B2E";
const GOLD = "#C9A53E";

function getReportSections() {
  try {
    const savedData = sessionStorage.getItem("dinhas_insight_input");

    if (!savedData) return null;

    const parsedData = JSON.parse(savedData);

    return parsedData.reportSections || null;
  } catch (error) {
    console.error("Gagal mengambil data laporan:", error);
    return null;
  }
}

const timelineData = [
  { tanggal: "13 Sep", berita: 2 }, { tanggal: "14 Sep", berita: 3 },
  { tanggal: "15 Sep", berita: 5 }, { tanggal: "16 Sep", berita: 8 },
  { tanggal: "17 Sep", berita: 12 }, { tanggal: "18 Sep", berita: 15 },
  { tanggal: "19 Sep", berita: 11 }, { tanggal: "20 Sep", berita: 9 },
  { tanggal: "21 Sep", berita: 7 },
];

const platformData = [
  { platform: "Online", count: 48 }, { platform: "Twitter/X", count: 127 },
  { platform: "Instagram", count: 89 }, { platform: "Facebook", count: 63 },
];

const relevan = newsData.filter(n => n.relevansi === "Relevan");

function SlideContainer({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="w-full rounded-xl overflow-hidden relative flex flex-col"
      style={{
        aspectRatio: "9/16",
        backgroundImage: "url('/images/background.png')",
        backgroundSize: "100% 100%",
        backgroundPosition: "center",
      }}
    >
      <div className="absolute bottom-3 right-4 flex items-center gap-1.5 opacity-30 pointer-events-none">
        <div className="w-3.5 h-3.5 rounded flex items-center justify-center" style={{ backgroundColor: GOLD }}>
          <span className="text-white font-bold" style={{ fontSize: "7px" }}>D</span>
        </div>
        <span className="text-white" style={{ fontFamily: "DM Sans, sans-serif", fontSize: "9px" }}>DINHAS</span>
      </div>
      {children}
    </div>
  );
}

function SlideHeader({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="flex items-center gap-3 px-5 md:px-8 pt-5 md:pt-7 pb-3 md:pb-4">
      <div className="w-1 h-6 md:h-8 rounded-full flex-shrink-0" style={{ backgroundColor: GOLD }} />
      <div>
        <h2 className="text-base md:text-xl font-bold text-white" style={{ fontFamily: "DM Sans, sans-serif" }}>{title}</h2>
        {sub && <p className="text-xs mt-0.5" style={{ color: "rgba(255,255,255,0.5)" }}>{sub}</p>}
      </div>
    </div>
  );
}

function SlideThumbnail({ render }: { render: () => React.ReactNode }) {
  return (
    <div
      className="relative w-full overflow-hidden"
      style={{ aspectRatio: "9 / 16", backgroundColor: "#F8FAFC" }}
    >
      <div
        className="absolute top-0 left-0 w-[400%] origin-top-left pointer-events-none"
        style={{ transform: "scale(0.25)" }}
      >
        {render()}
      </div>
    </div>
  );
}

const slides = [
{
  label: "Judul Isu",
  render: () => (
    <div
      className="w-full relative overflow-hidden"
      style={{ aspectRatio: "9/16" }}
    >
      <img
        src="/images/cover.png"
        alt="Cover Laporan Patroli Siber"
        className="absolute inset-0 w-full h-full object-cover"
      />

      <div className="absolute left-[10%] top-[49%]">
        <h1
          className="font-bold uppercase text-black text-3xl md:text-5xl"
          style={{ fontFamily: "'Antonio', sans-serif" }}
        >
          {new Date().toLocaleDateString("id-ID", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          }).toUpperCase()}
        </h1>
      </div>
    </div>
  ),
  },
  {
  label: "Analisis",
  render: () => {
    const data = getReportSections();

    return (
      <SlideContainer>
        <div className="pl-10 md:pl-12 pr-5 md:pr-8 pt-19 pb-4">
          <h2
            className="text-white font-bold uppercase"
            style={{
              fontFamily: "'Bebas Neue', sans-serif",
              fontSize: "44px",
              fontWeight: "bold",
              lineHeight: 1,
            }}
          >
            ANALISIS
          </h2>
        </div>

        <div
          className="flex-1 px-5 md:px-8 pt-55 pb-8 overflow-y-auto space-y-3"
          style={{ fontFamily: "Arial", fontSize: "19px", color: "#000000" }}
        >
          {data ? (
            <>
              <section>
                <h3 className="text-black mb-1">
                  ISU YANG BERKEMBANG
                </h3>
                <ol className="list-decimal pl-5 space-y-2 text-black">
                  {(Array.isArray(data.isuBerkembang)
                    ? data.isuBerkembang
                    : data.isuBerkembang?.split("\n").filter(Boolean) || []
                  ).map((item: string, i: number) => (
                    <li key={i}>{item}</li>
                  ))}
                </ol>
              </section>

              <section>
                <h3 className="text-black mb-1">
                  ANALISA
                </h3>
                <ol className="list-decimal pl-5 space-y-2 text-black">
                  {(Array.isArray(data.analisa)
                    ? data.analisa
                    : data.analisa?.split("\n").filter(Boolean) || []
                  ).map((item: string, i: number) => (
                    <li key={i}>{item}</li>
                  ))}
                </ol>
              </section>

              <section>
                <h3 className="font-normal text-black mb-1">
                  LINK PEMBERITAAN
                </h3>
                <ol className="list-decimal pl-4 space-y-1">
                  {(data.sources || []).map((source: any, i: number) => {
                    const url =
                      source.url?.match(/\((https?:\/\/[^)]+)\)/)?.[1] ||
                      source.url;

                    return (
                     <li key={i} className="text-black break-words">
                        {source.judul} — {source.sumber}
                        {url && (
                          <a
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="block underline break-all text-black"
                          >
                            {url}
                          </a>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </section>

              <section>
                <h3 className="text-black mb-1">
                  DAMPAK NASIONAL
                </h3>
                <ol className="list-decimal pl-5 space-y-2 text-black">
                  {(Array.isArray(data.dampakNasional)
                    ? data.dampakNasional
                    : data.dampakNasional?.split("\n").filter(Boolean) || []
                  ).map((item: string, i: number) => (
                    <li key={i}>{item}</li>
                  ))}
                </ol>
              </section>

              <section>
                <h3 className="text-black mb-1">
                  DAMPAK JAWA TENGAH
                </h3>
                <ol className="list-decimal pl-5 space-y-2 text-black">
                  {(Array.isArray(data.dampakJawaTengah)
                    ? data.dampakJawaTengah
                    : data.dampakJawaTengah?.split("\n").filter(Boolean) || []
                  ).map((item: string, i: number) => (
                    <li key={i}>{item}</li>
                  ))}
                </ol>
              </section>

              <section>
                <h3
                  className="text-white mb-2"
                  style={{
                    fontFamily: "'Bebas Neue', sans-serif",
                    fontSize: "40px",
                    fontWeight: "bold",
                  }}
                >
                  KESIMPULAN TREND
                </h3>
                <ol className="list-decimal pl-5 space-y-2 text-black">
                  {(Array.isArray(data.kesimpulan)
                    ? data.kesimpulan
                    : data.kesimpulan?.split("\n").filter(Boolean) || []
                  ).map((item: string, i: number) => (
                    <li key={i}>{item}</li>
                  ))}
                </ol>
              </section>

              <section>
                <h3 className="text-black mb-1">
                  SARAN
                </h3>
                <ol className="list-decimal pl-5 space-y-2 text-black">
                  {(Array.isArray(data.saran)
                    ? data.saran
                    : data.saran?.split("\n").filter(Boolean) || []
                  ).map((item: string, i: number) => (
                    <li key={i}>{item}</li>
                  ))}
                </ol>
              </section>
            </>
          ) : (
            <p className="text-xs text-white opacity-70">
              Belum ada hasil perangkuman. Silakan lakukan perangkuman terlebih dahulu.
            </p>
          )}
        </div>
      </SlideContainer>
    );
  },
},
  
{
  label: "Statistik Berita",
  render: () => {
    let articles: any[] = [];
    let insightResult: any = null;

    try {
      const savedInput = sessionStorage.getItem("dinhas_insight_input");
      const savedInsight = sessionStorage.getItem("dinhas_insight_result");

      if (savedInput) {
        const parsedInput = JSON.parse(savedInput);
        articles = parsedInput.articles || [];
      }

      if (savedInsight) {
        insightResult = JSON.parse(savedInsight);
      }
    } catch (error) {
      console.error("Gagal mengambil data Insight:", error);
    }

    const firstArticle = articles[0];

    const sentimentCount = insightResult?.sentimentDistribution || {
      positive: null,
      neutral: null,
      negative: null,
    };

    const virality = insightResult?.virality;
    const trendConclusions = Array.isArray(insightResult?.trendConclusions)
      ? insightResult.trendConclusions
      : [];

    const developments = Array.isArray(insightResult?.developments)
      ? insightResult.developments
      : [];

    const totalMentions =
      insightResult?.totalMentions ??
      new Set(
        articles
          .filter((article) => article.url)
          .map((article) => article.url)
      ).size;

    const viralStatus =
      totalMentions >= 100
        ? "Tinggi"
        : totalMentions >= 30
          ? "Sedang"
          : "Rendah";

    const platformCounts = articles.reduce(
      (counts: Record<string, number>, article: any) => {
        const platform = article.platform || "Tidak diketahui";
        counts[platform] = (counts[platform] || 0) + 1;
        return counts;
      },
      {}
    );

    return (
      <SlideContainer>
        <div className="px-5 md:px-8 pt-8 pb-3">
          <h2
            className="font-bold text-white mt-6 w-[55%] leading-tight break-words"
            style={{
              fontFamily: "'Bebas Neue', sans-serif",
              fontSize: "22px",
              fontWeight: "bold",
              overflowWrap: "anywhere",
            }}
          >
            {firstArticle?.judul || "Judul isu belum tersedia"}
          </h2>
        </div>

        <div className="flex-1 px-5 md:px-8 pb-8 pt-3 overflow-y-auto space-y-5">

        {/* AREA KOSONG UNTUK STATISTIK */}
        <div className="h-[180px]" />

        
          {/* TINGKAT VIRALITAS */}
          <section>
            <h3
              className="text-black mb-1"
              style={{
                fontFamily: "'Bebas Neue', sans-serif",
                fontSize: "30px",
                fontWeight: "bold",
              }}
            >
              TINGKAT VIRALITAS
            </h3>

            <ul className="list-disc pl-5 text-black text-sm leading-relaxed space-y-1">
              
            <div className="text-black text-sm leading-relaxed space-y-1">
              <p>
                <b>Status Viralitas:</b> {viralStatus}
              </p>

              <p>
                <b>Total Sebutan:</b>{" "}
                {Number(totalMentions).toLocaleString("id-ID")} mentions.
              </p>

              <p>
                <b>Tren Percakapan:</b>{" "}
                {trendConclusions.length > 0
                  ? trendConclusions.join(" ")
                  : developments.length > 0
                    ? developments
                        .map((item: any) => `${item.date}: ${item.event}`)
                        .join(" ")
                    : "Data tren percakapan belum tersedia."}
              </p>

              <p>
                <b>Jangkauan Media:</b>{" "}
                {virality?.reach != null
                  ? Number(virality.reach).toLocaleString("id-ID")
                  : "Data jangkauan belum tersedia."}
              </p>

              <p>
                <b>Distribusi Platform:</b>{" "}
                {Object.entries(platformCounts).length > 0
                  ? Object.entries(platformCounts)
                      .map(([platform, count]) => `${platform}: ${count} berita`)
                      .join(", ")
                  : "Data distribusi platform belum tersedia."}
              </p>
            </div>


            </ul>
          </section>

          {/* SENTIMEN */}
          <section>
            <h3
              className="text-black mb-2"
              style={{
                fontFamily: "'Bebas Neue', sans-serif",
                fontSize: "30px",
                fontWeight: "bold",
              }}
            >
              SENTIMEN
            </h3>

            {sentimentCount.positive != null ||
            sentimentCount.neutral != null ||
            sentimentCount.negative != null ? (
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: "Positif", value: sentimentCount.positive, color: "#22C55E" },
                  { label: "Netral", value: sentimentCount.neutral, color: "#94A3B8" },
                  { label: "Negatif", value: sentimentCount.negative, color: "#EF4444" },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-lg p-3 text-center"
                    style={{ backgroundColor: "rgba(255,255,255,0.08)" }}
                  >
                    <p className="text-xl font-bold" style={{ color: item.color }}>
                      {item.value ?? 0}
                    </p>
                    <p className="text-xs text-black opacity-70">{item.label}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-black opacity-70">
                Data sentimen belum tersedia.
              </p>
            )}
          </section>

          {/* KESIMPULAN TREN */}
          <section>
            <h3
              className="text-black mb-2"
              style={{
                fontFamily: "'Bebas Neue', sans-serif",
                fontSize: "30px",
                fontWeight: "bold",
              }}
            >
              KESIMPULAN TREN
            </h3>

            {trendConclusions.length > 0 ? (
              <ul className="list-disc pl-5 space-y-2 text-xs text-black">
                {trendConclusions.map((item: string, index: number) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-black opacity-70">
                Kesimpulan tren belum tersedia.
              </p>
            )}
          </section>

        </div>
      </SlideContainer>
    );
  },
},
  {
    label: "Penutup",
    render: () => (
      <div
        className="w-full relative overflow-hidden"
        style={{ aspectRatio: "9/16" }}
      >
        <img
          src="/images/lastpage.png"
          alt="Halaman Penutup Laporan"
          className="absolute inset-0 w-full h-full object-cover"
        />

        <div className="absolute left-[22%] top-[49%]">
          <h1
            className="font-bold uppercase text-black text-3xl md:text-5xl"
            style={{ fontFamily: "'Antonio', sans-serif" }}
          >
            {new Date().toLocaleDateString("id-ID", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            }).toUpperCase()}
          </h1>
        </div>
      </div>
    ),
  },
];

export default function LaporanPreview() {
  const navigate = useNavigate();
  const reportSections = getReportSections();

  const [current, setCurrent] = useState(0);
  const [showThumbs, setShowThumbs] = useState(false);

  const [downloading, setDownloading] = useState(false);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);

  const searchKeyword = sessionStorage.getItem("dinhas_search_keyword") || "Laporan";
  const fileName = `DINHAS_Report_${searchKeyword.replace(/[^a-zA-Z0-9_-]/g, "_")}.pptx`;

  const handleDownload = async () => {
  try {
    setDownloading(true);

    const pptx = new pptxgen();
    pptx.defineLayout({
      name: "DINHAS_PORTRAIT",
      width: 7.5,
      height: 13.333,
    });
    pptx.layout = "DINHAS_PORTRAIT";
    pptx.author = "DINHAS";
    pptx.subject = "Laporan Monitoring Berita";
    pptx.title = "Laporan Monitoring Berita";

    await document.fonts.ready;

    for (let i = 0; i < slideRefs.current.length; i++) {
      const element = slideRefs.current[i];

      if (!element) {
        throw new Error(`Slide ${i + 1} belum siap.`);
      }

      const images = Array.from(element.querySelectorAll("img"));
      await Promise.all(
        images.map((img) => img.decode().catch(() => undefined))
      );

      const imageData = await toPng(element, {
        width: 1080,
        height: 1920,
        pixelRatio: 1,
        cacheBust: true,
      });

      const slide = pptx.addSlide();
      slide.addImage({
        data: imageData,
        x: 0,
        y: 0,
        w: 7.5,
        h: 13.333,
      });
    }

    await pptx.writeFile({ fileName });
  } catch (error) {
    console.error("Gagal membuat PowerPoint:", error);
    alert("Gagal mengunduh PowerPoint. Periksa Console untuk detail error.");
  } finally {
    setDownloading(false);
  }
};

  return (
    <Layout
      title="Preview Laporan PowerPoint"
      subtitle={`${fileName} · ${slides.length} Slides`}
    >
      {/* Mobile slide picker */}
      <div className="md:hidden mb-3">
        <button
          onClick={() => setShowThumbs(!showThumbs)}
          className="flex items-center gap-2 text-sm font-medium px-4 py-2 bg-white rounded-xl border"
          style={{ borderColor: "#E2E8F0", color: "#0D1B2E" }}
        >
          <Layers size={14} />
          Slide {current + 1} / {slides.length}: {slides[current].label}
        </button>
        {showThumbs && (
          <div className="bg-white rounded-xl border mt-2 p-3 grid grid-cols-3 sm:grid-cols-5 gap-2" style={{ borderColor: "#E2E8F0" }}>
            {slides.map((slide, i) => (
              <button
                key={i}
                onClick={() => { setCurrent(i); setShowThumbs(false); }}
                className="rounded-lg overflow-hidden border-2 text-left"
                style={{ borderColor: current === i ? GOLD : "#E2E8F0" }}
              >
                <SlideThumbnail render={slide.render} />

                <div className="px-1.5 py-0.5 text-center" style={{ fontSize: "9px", color: current === i ? GOLD : "#64748B" }}>
                  {i + 1}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex gap-4 md:gap-5 -mt-6">
        {/* Desktop thumbnails */}
        <div className="hidden md:block w-44 flex-shrink-0">
          <p className="text-xs font-semibold uppercase tracking-wider mb-3 px-1" style={{ color: "#94A3B8", fontFamily: "JetBrains Mono, monospace" }}>
            Slide Navigator
          </p>
          <div className="space-y-2 overflow-y-auto" style={{ maxHeight: "calc(100vh - 160px)" }}>
            {slides.map((slide, i) => (
              <button
                key={i}
                onClick={() => setCurrent(i)}
                className="w-full text-left rounded-lg overflow-hidden border-2 transition-all"
                style={{ borderColor: current === i ? GOLD : "#E2E8F0" }}
              >
                <SlideThumbnail render={slide.render} />

                <div
                  className="px-2 py-1 text-xs font-medium"
                  style={{ backgroundColor: current === i ? "rgba(201,165,62,0.1)" : "#F8FAFC", color: current === i ? GOLD : "#64748B", fontFamily: "JetBrains Mono, monospace", fontSize: "10px" }}
                >
                  {i + 1} / {slides.length}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Main preview */}
        <div className="flex-1 min-w-0">
          <div className="w-full max-w-[550px] mx-auto">
            {slides[current].render()}
          </div>

          {/* Area khusus untuk ekspor PowerPoint */}
          <div
            style={{
              position: "fixed",
              left: "-12000px",
              top: 0,
              width: "1080px",
              zIndex: -1,
              pointerEvents: "none",
            }}
          >
            {slides.map((slide, index) => (
              <div
                key={index}
                ref={(element) => {
                  slideRefs.current[index] = element;
                }}
                style={{
                  width: "1080px",
                  height: "1920px",
                  overflow: "hidden",
                }}
              >
                {slide.render()}
              </div>
            ))}
          </div>

          {/* Slide nav controls */}
          <div className="flex items-center justify-between flex-wrap gap-3">
            <button
              onClick={() => navigate("/laporan")}
              className="flex items-center gap-2 text-sm px-3 py-2 rounded-lg hover:bg-slate-200 transition-colors"
              style={{ color: "#64748B" }}
            >
              <ArrowLeft size={14} />
              <span className="hidden sm:inline">Kembali ke Laporan</span>
            </button>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setCurrent(Math.max(0, current - 1))}
                disabled={current === 0}
                className="p-2 rounded-lg border hover:bg-slate-50 disabled:opacity-40 transition-colors"
                style={{ borderColor: "#E2E8F0" }}
              >
                <ChevronLeft size={16} style={{ color: "#475569" }} />
              </button>
              <span className="text-sm font-medium" style={{ color: "#475569", fontFamily: "JetBrains Mono, monospace" }}>
                {current + 1} / {slides.length}
              </span>
              <button
                onClick={() => setCurrent(Math.min(slides.length - 1, current + 1))}
                disabled={current === slides.length - 1}
                className="p-2 rounded-lg border hover:bg-slate-50 disabled:opacity-40 transition-colors"
                style={{ borderColor: "#E2E8F0" }}
              >
                <ChevronRight size={16} style={{ color: "#475569" }} />
              </button>
            </div>

            <button
            onClick={handleDownload}
            disabled={downloading}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm font-medium disabled:opacity-60"
            style={{ backgroundColor: NAVY }}
          >
            <Download size={14} />
            {downloading ? "Membuat PowerPoint..." : "Download PowerPoint"}
          </button>
          </div>
        </div>
      </div>
    </Layout>
  );
}
