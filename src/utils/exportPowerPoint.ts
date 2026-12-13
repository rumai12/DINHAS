
import pptxgen from "pptxgenjs";

async function loadImage(path: string): Promise<string> {
  const response = await fetch(path);

  if (!response.ok) {
    throw new Error(`Gagal memuat gambar: ${path}`);
  }

  const blob = await response.blob();

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function toList(value: any): string[] {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value === "string") {
    return value.split("\n").map((item) => item.trim()).filter(Boolean);
  }
  return [];
}

export async function exportPowerPoint(
  slideElements: (HTMLDivElement | null)[],
  fileName: string
) {
  const pptx = new pptxgen();

  const slideWidth = 7.5;
  const slideHeight = 13.333;

  pptx.defineLayout({
    name: "DINHAS_PORTRAIT",
    width: slideWidth,
    height: slideHeight,
  });

  pptx.layout = "DINHAS_PORTRAIT";
  pptx.author = "DINHAS";
  pptx.subject = "Laporan Monitoring Berita";
  pptx.title = "Laporan Monitoring Berita";

  const dateText = new Date()
    .toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    })
    .toUpperCase();

  // SLIDE 1 - JUDUL ISU
  const slide = pptx.addSlide();
  const coverImage = await loadImage("/images/cover.png");

  slide.addImage({
    data: coverImage,
    x: 0,
    y: 0,
    w: slideWidth,
    h: slideHeight,
  });

  slide.addText(dateText, {
    x: 0.75,
    y: 6.45,
    w: 5.8,
    h: 0.65,
    fontFace: "Antonio",
    fontSize: 26,
    bold: true,
    color: "000000",
    margin: 0,
    breakLine: false,
    fit: "shrink",
  });

  // SLIDE 2 - ANALISIS
  const analysisData = (() => {
    try {
      const savedData = sessionStorage.getItem("dinhas_insight_input");
      if (!savedData) return null;

      return JSON.parse(savedData).reportSections || null;
    } catch (error) {
      console.error("Gagal mengambil data analisis:", error);
      return null;
    }
  })();

  const analysisSlide = pptx.addSlide();
  const backgroundImage = await loadImage("/images/background.png");

  analysisSlide.addImage({
    data: backgroundImage,
    x: 0,
    y: 0,
    w: slideWidth,
    h: slideHeight,
  });

  const addSection = (
    title: string,
    items: string[],
    y: number,
    options: { titleColor?: string; titleSize?: number; fontSize?: number } = {}
  ) => {
    const titleSize = options.titleSize ?? 15;
    const fontSize = options.fontSize ?? 10.5;
    const titleColor = options.titleColor ?? "000000";

    analysisSlide.addText(title, {
      x: 0.55,
      y,
      w: 6.4,
      h: 0.28,
      fontFace: "Arial",
      fontSize: titleSize,
      bold: true,
      color: titleColor,
      margin: 0,
      breakLine: false,
      fit: "shrink",
    });

    const text = items.length
      ? items.map((item, index) => `${index + 1}. ${item}`).join("\n")
      : "Data belum tersedia.";

    analysisSlide.addText(text, {
      x: 0.7,
      y: y + 0.32,
      w: 6.25,
      h: Math.max(0.35, items.length * 0.34),
      fontFace: "Arial",
      fontSize,
      color: "000000",
      margin: 0,
      breakLine: false,
      valign: "top",
      paraSpaceAfter: 5,
      fit: "shrink",
    });
  };

  analysisSlide.addText("ANALISIS", {
    x: 0.7,
    y: 0.35,
    w: 6.2,
    h: 0.65,
    fontFace: "Bebas Neue",
    fontSize: 32,
    bold: true,
    color: "FFFFFF",
    margin: 0,
    fit: "shrink",
  });

  let analysisY = 2.0;

  if (analysisData) {
    const sections = [
      ["ISU YANG BERKEMBANG", toList(analysisData.isuBerkembang)],
      ["ANALISA", toList(analysisData.analisa)],
      [
        "LINK PEMBERITAAN",
        (analysisData.sources || []).map((source: any) => {
          const url =
            source.url?.match(/\((https?:\/\/[^)]+)\)/)?.[1] ||
            source.url ||
            "";

          return `${source.judul || ""} — ${source.sumber || ""}${url ? `\n${url}` : ""}`;
        }),
      ],
      ["DAMPAK NASIONAL", toList(analysisData.dampakNasional)],
      ["DAMPAK JAWA TENGAH", toList(analysisData.dampakJawaTengah)],
      ["KESIMPULAN TREND", toList(analysisData.kesimpulan)],
      ["SARAN", toList(analysisData.saran)],
    ];

    sections.forEach(([title, items]) => {
      const list = items as string[];
      const sectionTitle = title as string;

      addSection(
        sectionTitle,
        list,
        analysisY,
      );

      const estimatedLines = list.reduce(
        (total, item) => total + Math.max(1, Math.ceil(item.length / 75)),
        0
      );

      analysisY += 0.65 + estimatedLines * 0.19 + 0.18;
    });
  } else {
    analysisSlide.addText(
      "Belum ada hasil perangkuman. Silakan lakukan perangkuman terlebih dahulu.",
      {
        x: 0.7,
        y: 2,
        w: 6.1,
        h: 0.6,
        fontFace: "Arial",
        fontSize: 11,
        color: "FFFFFF",
        margin: 0,
        fit: "shrink",
      }
    );
  }


  // SLIDE 3 - STATISTIK BERITA
  const statisticsInput = (() => {
    try {
      const savedInput = sessionStorage.getItem("dinhas_insight_input");
      return savedInput ? JSON.parse(savedInput) : {};
    } catch (error) {
      console.error("Gagal mengambil data statistik:", error);
      return {};
    }
  })();

  const insightResult = (() => {
    try {
      const savedInsight = sessionStorage.getItem("dinhas_insight_result");
      return savedInsight ? JSON.parse(savedInsight) : {};
    } catch (error) {
      console.error("Gagal mengambil hasil insight:", error);
      return {};
    }
  })();

  const articles = statisticsInput.articles || [];
  const firstArticle = articles[0];

  const totalMentions =
    insightResult.totalMentions ??
    new Set(articles.filter((item: any) => item.url).map((item: any) => item.url)).size;

  const viralStatus =
    totalMentions >= 100 ? "Tinggi" :
    totalMentions >= 30 ? "Sedang" : "Rendah";

  const platformCounts = articles.reduce(
    (counts: Record<string, number>, article: any) => {
      const platform = article.platform || "Tidak diketahui";
      counts[platform] = (counts[platform] || 0) + 1;
      return counts;
    },
    {}
  );

  const sentiment = insightResult.sentimentDistribution || {};
  const trendConclusions = Array.isArray(insightResult.trendConclusions)
    ? insightResult.trendConclusions
    : [];

  const developments = Array.isArray(insightResult.developments)
    ? insightResult.developments
    : [];

  const trendText = trendConclusions.length > 0
    ? trendConclusions.join(" ")
    : developments.length > 0
      ? developments.map((item: any) => `${item.date}: ${item.event}`).join(" ")
      : "Data tren percakapan belum tersedia.";

  const statisticsSlide = pptx.addSlide();

  statisticsSlide.addImage({
    data: backgroundImage,
    x: 0,
    y: 0,
    w: slideWidth,
    h: slideHeight,
  });

  // JUDUL ISU
  statisticsSlide.addText(
    firstArticle?.judul || "Judul isu belum tersedia",
    {
      x: 0.55,
      y: 0.45,
      w: 4.1,
      h: 0.65,
      fontFace: "Bebas Neue",
      fontSize: 17,
      bold: true,
      color: "FFFFFF",
      margin: 0,
      fit: "shrink",
      valign: "middle",
    }
  );

  // AREA KOSONG UNTUK STATISTIK
  // Dibiarkan kosong mengikuti desain preview.

  // TINGKAT VIRALITAS
  statisticsSlide.addText("TINGKAT VIRALITAS", {
    x: 0.55,
    y: 2.15,
    w: 6.3,
    h: 0.4,
    fontFace: "Bebas Neue",
    fontSize: 22,
    bold: true,
    color: "000000",
    margin: 0,
  });

  const viralText = [
    `Status Viralitas: ${viralStatus}`,
    `Total Sebutan: ${Number(totalMentions).toLocaleString("id-ID")} mentions.`,
    `Tren Percakapan: ${trendText}`,
    `Jangkauan Media: ${
      insightResult.virality?.reach != null
        ? Number(insightResult.virality.reach).toLocaleString("id-ID")
        : "Data jangkauan belum tersedia."
    }`,
    `Distribusi Platform: ${
      Object.entries(platformCounts).length > 0
        ? Object.entries(platformCounts)
            .map(([platform, count]) => `${platform}: ${count} berita`)
            .join(", ")
        : "Data distribusi platform belum tersedia."
    }`,
  ];

  statisticsSlide.addText(
    viralText.map((item) => `• ${item}`).join("\n"),
    {
      x: 0.7,
      y: 2.55,
      w: 6.15,
      h: 2.5,
      fontFace: "Arial",
      fontSize: 9.5,
      color: "000000",
      margin: 0,
      breakLine: false,
      valign: "top",
      paraSpaceAfter: 5,
      fit: "shrink",
    }
  );

    // SENTIMEN
    const positive = Number(sentiment.positive) || 0;
    const negative = Number(sentiment.negative) || 0;
    const neutral = Number(sentiment.neutral) || 0;

    const totalSentiment = positive + negative + neutral;

    const formatPercentage = (value: number) => {
        if (totalSentiment === 0) return "0,00";

        return ((value / totalSentiment) * 100).toLocaleString("id-ID", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
        });
    };

    statisticsSlide.addText("SENTIMEN", {
        x: 0.55,
        y: 5.25,
        w: 6.3,
        h: 0.4,
        fontFace: "Bebas Neue",
        fontSize: 22,
        bold: true,
        color: "000000",
        margin: 0,
    });

    const sentimentText = [
        `• Sentimen positif: ${positive.toLocaleString("id-ID")} mentions (${formatPercentage(positive)}%).`,
        `• Sentimen negatif: ${negative.toLocaleString("id-ID")} mentions (${formatPercentage(negative)}%).`,
        `• Sentimen netral: ${neutral.toLocaleString("id-ID")} mentions (${formatPercentage(neutral)}%).`,
    ].join("\n");

    statisticsSlide.addText(sentimentText, {
        x: 0.7,
        y: 5.75,
        w: 6.15,
        h: 1.2,
        fontFace: "Arial",
        fontSize: 10,
        color: "000000",
        margin: 0,
        valign: "top",
        paraSpaceAfter: 8,
        fit: "shrink",
    });


  // KESIMPULAN TREN
  statisticsSlide.addText("KESIMPULAN TREN", {
    x: 0.55,
    y: 6.85,
    w: 6.3,
    h: 0.4,
    fontFace: "Bebas Neue",
    fontSize: 22,
    bold: true,
    color: "000000",
    margin: 0,
  });

  const conclusionText = trendConclusions.length > 0
    ? trendConclusions.map((item: string) => `• ${item}`).join("\n")
    : "Kesimpulan tren belum tersedia.";

  statisticsSlide.addText(conclusionText, {
    x: 0.7,
    y: 7.3,
    w: 6.15,
    h: 2.3,
    fontFace: "Arial",
    fontSize: 9.5,
    color: "000000",
    margin: 0,
    valign: "top",
    paraSpaceAfter: 5,
    fit: "shrink",
  });


  // SLIDE 4 - PENUTUP
  const closingSlide = pptx.addSlide();
  const closingImage = await loadImage("/images/lastpage.png");

  closingSlide.addImage({
    data: closingImage,
    x: 0,
    y: 0,
    w: slideWidth,
    h: slideHeight,
  });

  closingSlide.addText(dateText, {
    x: 1.65,
    y: 6.45,
    w: 5.1,
    h: 0.65,
    fontFace: "Antonio",
    fontSize: 26,
    bold: true,
    color: "000000",
    margin: 0,
    fit: "shrink",
  });

  await pptx.writeFile({ fileName });
}
