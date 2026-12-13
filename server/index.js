const express = require("express");
const cors = require("cors");
require("dotenv").config();

const pool = require("./db");
const bcrypt = require("bcryptjs");
const scrapeNews = require("./scraper");
const { GoogleGenAI } = require("@google/genai");
const OpenAI = require("openai");

const app = express();
const PORT = 5000;

// TAMBAHKAN FUNGSI RETRY DI SINI
const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));



async function generateWithRetry(model, contents, config) {
  const delays = [2000, 4000];

  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      return await genAI.models.generateContent({
        model,
        contents,
        config,
      });
    } catch (error) {
      const status = Number(error.status || error.code);

      const isTemporary =
        [429, 500, 502, 503, 504].includes(status) ||
        ["ECONNRESET", "ETIMEDOUT", "ECONNREFUSED"].includes(error.code);

      if (!isTemporary || attempt === delays.length) {
        throw error;
      }

      console.log(
        `Gemini gagal sementara. Mencoba kembali dalam ${delays[attempt] / 1000} detik...`
      );

      await sleep(delays[attempt]);
    }
  }
}


async function generateWithFallback(prompt) {
  try {
    console.log("Mencoba AI utama: Gemini");

    const response = await generateWithRetry(
      "gemini-3.8-flash",
      prompt,
      { responseMimeType: "application/json" }
    );

    return {
      text: response.text,
      provider: "Gemini"
    };

  } catch (geminiError) {
    console.error("GEMINI GAGAL:", geminiError.message);

    if (!openai) {
      throw new Error(
        "Gemini gagal dan OpenAI API Key belum tersedia."
      );
    }

    console.log("Beralih ke AI cadangan: OpenAI");

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: "Kamu adalah asisten analisis berita DINHAS. Jawab dalam format JSON yang valid."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      response_format: { type: "json_object" }
    });

    const text = response.choices[0]?.message?.content;

    if (!text) {
      throw new Error("OpenAI tidak menghasilkan jawaban.");
    }

    return {
      text,
      provider: "OpenAI"
    };
  }
}


app.use(cors());
app.use(express.json());

// ========================================
// KONFIGURASI GEMINI AI
// ========================================

const genAI = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    })
  : null;

// ========================================
// KONFIGURASI APIFY INSTAGRAM
// ========================================

async function scrapeInstagram(keyword) {
  const response = await fetch(
    "https://api.apify.com/v2/acts/apify~instagram-scraper/run-sync-get-dataset-items?timeout=120&memory=1024",
    {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.APIFY_TOKEN}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        directUrls: [
          `https://www.instagram.com/explore/tags/${encodeURIComponent(keyword)}/`
        ],
        resultsType: "posts",
        resultsLimit: 10,
        onlyPostsNewerThan: "1 day"
      })
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Apify Instagram error: ${response.status} - ${errorText}`);
  }

  return await response.json();
}

// ========================================
// TEST SCRAPING INSTAGRAM
// ========================================

app.get("/api/instagram-test", async (req, res) => {
  try {
    const keyword = req.query.keyword || "gibran";

    console.log("Mulai scraping Instagram:", keyword);

    const results = await scrapeInstagram(keyword);

    return res.json({
      success: true,
      total: results.length,
      data: results
    });

  } catch (error) {
    console.error("INSTAGRAM TEST ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// ========================================
// SIMPAN HASIL INSTAGRAM KE DATABASE
// ========================================

async function saveInstagramPosts(posts, keyword) {
  let saved = 0;

  for (const post of posts) {
    const title =
      (post.caption || "").slice(0, 250) ||
      "Postingan Instagram";

    const content = post.caption || "";
    const source = post.ownerUsername || "Instagram";
    const url = post.url;
    const publishedAt = post.timestamp;

    if (!url || !publishedAt) continue;

    const result = await pool.query(
      `INSERT INTO news
        (title, content, source, url, published_at, keyword, relevance, platform)
       SELECT $1, $2, $3, $4, $5, $6, $7, $8
       WHERE NOT EXISTS (
         SELECT 1 FROM news WHERE url = $4
       )
       RETURNING url`,
      [
        title,
        content,
        source,
        url,
        publishedAt,
        keyword,
        "Belum Dianalisis",
        "Instagram"
      ]
    );

    if (result.rowCount > 0) {
      saved++;
    }
  }

  return saved;
}


// ========================================
// KONFIGURASI APIFY FACEBOOK
// ========================================
console.log(
  "APIFY TOKEN TERBACA:",
  Boolean(process.env.APIFY_TOKEN)
);

async function scrapeFacebook(keyword) {
  const response = await fetch(
    "https://api.apify.com/v2/acts/scraper_one~facebook-posts-search/run-sync-get-dataset-items?timeout=120&memory=1024",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.APIFY_TOKEN}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        query: keyword,
        resultsCount: 10,
        searchType: "latest"
      })
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Apify Facebook error: ${response.status} - ${errorText}`
    );
  }

  return await response.json();
}

// ========================================
// SCRAPING TWITTER / X DENGAN APIFY
// ========================================

async function scrapeTwitter(keyword) {
  const response = await fetch(
    "https://api.apify.com/v2/acts/apidojo~tweet-scraper/run-sync-get-dataset-items?timeout=120&memory=256",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.APIFY_TOKEN}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        searchTerms: [keyword],
        maxItems: 10,
        sort: "Latest"
      })
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Apify Twitter error: ${response.status} - ${errorText}`
    );
  }

  return await response.json();
}

// ========================================
// SCRAPING YOUTUBE DENGAN APIFY
// ========================================

async function scrapeYouTube(keyword) {
  const response = await fetch(
    "https://api.apify.com/v2/acts/streamers~youtube-scraper/run-sync-get-dataset-items?timeout=120&memory=1024",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.APIFY_TOKEN}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        searchQueries: [keyword],
        maxResults: 10,
        maxResultsShorts: 0,
        maxResultStreams: 0
      })
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Apify YouTube error: ${response.status} - ${errorText}`
    );
  }

  return await response.json();
}

// ========================================
// SIMPAN HASIL FACEBOOK KE DATABASE
// ========================================

async function saveFacebookPosts(posts, keyword) {
  let saved = 0;

  for (const post of posts) {
    const content = post.postText || "";
    const title = content.slice(0, 250) || "Postingan Facebook";
    const source = post.author?.name || "Facebook";
    const url = post.url;

    // Timestamp Facebook dari Apify menggunakan milidetik
    const publishedAt = new Date(Number(post.timestamp));

    if (
      !url ||
      !post.timestamp ||
      Number.isNaN(publishedAt.getTime())
    ) {
      continue;
    }

    // Hanya simpan postingan dalam 24 jam terakhir
    const batasWaktu = Date.now() - 24 * 60 * 60 * 1000;

    if (publishedAt.getTime() < batasWaktu) {
      continue;
    }

    const result = await pool.query(
      `INSERT INTO news
        (title, content, source, url, published_at, keyword, relevance, platform)
       SELECT $1, $2, $3, $4, $5, $6, $7, $8
       WHERE NOT EXISTS (
         SELECT 1 FROM news WHERE url = $4
       )
       RETURNING url`,
      [
        title,
        content,
        source,
        url,
        publishedAt,
        keyword,
        "Belum Dianalisis",
        "Facebook"
      ]
    );

    if (result.rowCount > 0) {
      saved++;
    }
  }

  return saved;
}

// ========================================
// SIMPAN HASIL TWITTER / X KE DATABASE
// ========================================

async function saveTwitterPosts(posts, keyword) {
  let saved = 0;

  for (const post of posts) {
    const content = post.text || "";
    const title = content.slice(0, 250) || "Postingan Twitter/X";
    const source =
      post.author?.userName ||
      post.author?.name ||
      "Twitter/X";

    const url = post.url || post.twitterUrl;
    const publishedAt = new Date(post.createdAt);

    if (
      !url ||
      !post.createdAt ||
      Number.isNaN(publishedAt.getTime())
    ) {
      continue;
    }

    // Hanya simpan postingan dalam 24 jam terakhir
    const batasWaktu = Date.now() - 24 * 60 * 60 * 1000;

    if (publishedAt.getTime() < batasWaktu) {
      continue;
    }

    const result = await pool.query(
      `INSERT INTO news
        (title, content, source, url, published_at, keyword, relevance, platform)
       SELECT $1, $2, $3, $4, $5, $6, $7, $8
       WHERE NOT EXISTS (
         SELECT 1 FROM news WHERE url = $4
       )
       RETURNING url`,
      [
        title,
        content,
        source,
        url,
        publishedAt,
        keyword,
        "Belum Dianalisis",
        "Twitter/X"
      ]
    );

    if (result.rowCount > 0) {
      saved++;
    }
  }

  return saved;
}

// ========================================
// SIMPAN HASIL SCRAPING INSTAGRAM
// ========================================

app.get("/api/instagram-save", async (req, res) => {
  try {
    const keyword = req.query.keyword || "gibran";

    console.log("Mulai menyimpan Instagram:", keyword);

    const results = await scrapeInstagram(keyword);
    const saved = await saveInstagramPosts(results, keyword);

    return res.json({
      success: true,
      totalScraped: results.length,
      totalSaved: saved,
      message: `${saved} postingan Instagram berhasil disimpan`
    });

  } catch (error) {
    console.error("INSTAGRAM SAVE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// ========================================
// HALAMAN UTAMA
// ========================================

app.get("/", (req, res) => {
  res.json({
    message: "Backend DINHAS berhasil berjalan!"
  });
});

// ========================================
// TEST DATABASE
// ========================================

app.get("/api/db-test", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT NOW() AS waktu"
    );

    res.json({
      success: true,
      message: "Database DINHAS berhasil terhubung!",
      waktu: result.rows[0].waktu
    });

  } catch (error) {
    console.error("DB TEST ERROR:", error);

    res.status(500).json({
      success: false,
      message: "Database gagal terhubung!",
      error: error.message
    });
  }
});

// ========================================
// DASHBOARD STATISTIK
// ========================================

app.get("/api/dashboard/stats", async (req, res) => {
  try {
    const query = `
      SELECT
        COUNT(*)::int AS total_berita,

        COUNT(*) FILTER (
          WHERE LOWER(TRIM(COALESCE(relevance, ''))) = 'relevan'
        )::int AS berita_relevan,

        COUNT(DISTINCT NULLIF(TRIM(source), ''))::int
          AS total_sumber,

        COUNT(*) FILTER (
          WHERE published_at >= CURRENT_DATE
            AND published_at < CURRENT_DATE + INTERVAL '1 day'
        )::int AS berita_hari_ini

      FROM news;
    `;

    const result = await pool.query(query);

    return res.json({
      success: true,
      data: result.rows[0]
    });

  } catch (error) {
    console.error("DASHBOARD STATS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal mengambil statistik dashboard"
    });
  }
});

// ========================================
// LOGIN DINHAS
// ========================================

app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    const result = await pool.query(
      `SELECT user_id, name, email, password
       FROM users
       WHERE email = $1`,
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Email atau password salah"
      });
    }

    const user = result.rows[0];

    const passwordMatch =
      await bcrypt.compare(password, user.password);

    if (!passwordMatch) {
      return res.status(401).json({
        success: false,
        message: "Email atau password salah"
      });
    }

    res.json({
      success: true,
      message: "Login berhasil",
      user: {
        user_id: user.user_id,
        name: user.name,
        email: user.email
      }
    });

  } catch (error) {
    console.error("LOGIN ERROR:", error);

    res.status(500).json({
      success: false,
      message: "Terjadi kesalahan pada server",
      error: error.message
    });
  }
});

// ========================================
// TEST SIMPAN NEWS
// ========================================

app.post("/api/news", async (req, res) => {
  const {
    title,
    content,
    source,
    url,
    published_at,
    keyword
  } = req.body;

  try {
    const result = await pool.query(
      `INSERT INTO news
      (title, content, source, url, published_at, keyword)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *`,
      [
        title,
        content,
        source,
        url,
        published_at,
        keyword
      ]
    );

    res.json({
      success: true,
      message: "Data news berhasil disimpan!",
      data: result.rows[0]
    });

  } catch (error) {
    console.error("NEWS INSERT ERROR:", error);

    res.status(500).json({
      success: false,
      message: "Gagal menyimpan news",
      error: error.message
    });
  }
});

// ========================================
// SEARCH + SCRAPING BERITA REAL-TIME
// ========================================

app.post("/api/search", async (req, res) => {
  const {
  keyword,
  platform = "Semua Platform"
} = req.body;

  if (!keyword || keyword.trim() === "") {
    return res.status(400).json({
      success: false,
      message: "Keyword wajib diisi"
    });
  }

  try {
    const searchKeyword = keyword.trim();

    console.log("PLATFORM DITERIMA BACKEND:", platform);

    console.log("\n================================");
    console.log("PENCARIAN USER");
    console.log("Keyword:", searchKeyword);
    console.log("Waktu:", new Date().toLocaleString("id-ID"));
    console.log("================================");

    console.log("\nMulai scraping berita...");

    const scraping = await scrapeNews(searchKeyword);

    if (!scraping || !scraping.success) {
      return res.status(500).json({
        success: false,
        message: "Gagal mengambil berita",
        error: scraping
          ? scraping.message
          : "Scraper tidak mengembalikan hasil"
      });
    }

        // SCRAPING INSTAGRAM
    let instagramResults = [];

    if (
      platform === "Semua Platform" ||
      platform === "Instagram"
    ) {
      try {
        console.log("Mulai scraping Instagram:", searchKeyword);

        instagramResults = await scrapeInstagram(searchKeyword);

        await saveInstagramPosts(instagramResults, searchKeyword);

        console.log(
          "Instagram berhasil mengambil:",
          instagramResults.length,
          "postingan"
        );
      } catch (instagramError) {
        console.error(
          "Instagram gagal:",
          instagramError.message
        );
      }
    }

    // SCRAPING FACEBOOK
    let facebookResults = [];

    if (
      platform === "Semua Platform" ||
      platform === "Facebook"
    ) {
      try {
        console.log("Mulai scraping Facebook:", searchKeyword);

        facebookResults = await scrapeFacebook(searchKeyword);

        const savedFacebook = await saveFacebookPosts(
          facebookResults,
          searchKeyword
        );

        console.log(
          "Facebook berhasil mengambil:",
          facebookResults.length,
          "postingan"
        );

        console.log(
          "Facebook berhasil menyimpan:",
          savedFacebook,
          "postingan"
        );

      } catch (facebookError) {
        console.error(
          "Facebook gagal:",
          facebookError.message
        );
      }
    }
    // SCRAPING TWITTER / X
    let twitterResults = [];

    if (
      platform === "Semua Platform" ||
      platform === "Twitter/X"
    ) {
      try {
        console.log("Mulai scraping Twitter/X:", searchKeyword);

        twitterResults = await scrapeTwitter(searchKeyword);

        const savedTwitter = await saveTwitterPosts(
          twitterResults,
          searchKeyword
        );

        console.log(
          "Twitter/X berhasil mengambil:",
          twitterResults.length,
          "postingan"
        );

        console.log(
          "Twitter/X berhasil menyimpan:",
          savedTwitter,
          "postingan"
        );

      } catch (twitterError) {
        console.error(
          "Twitter/X gagal:",
          twitterError.message
        );
      }
    }

    console.log("\nMengambil berita dari database...");

    const result = await pool.query(
    `SELECT
      title,
      content,
      source,
      url,
      published_at,
      keyword,
      relevance,
      platform
    FROM news
    WHERE keyword = $1
    AND published_at >= NOW() - INTERVAL '24 hours'
    AND (
      $2 = 'Semua Platform'
      OR ($2 = 'Online' AND platform = 'Google News')
      OR platform = $2
    )
    ORDER BY published_at DESC`,
    [searchKeyword, platform]
);

    const results = result.rows.map((news, index) => ({
      id: index + 1,
      judul: news.title,
      sumber: news.source,
      platform: news.platform || "Google News",
      tanggal: news.published_at,
      relevansi: news.relevance || "Kurang Relevan",
      sentimen: "Belum dianalisis",
      topik: searchKeyword,
      status: "Baru",
      konten: news.content,
      url: news.url
    }));

    const totalRelevan = results.filter(
      news => news.relevansi === "Relevan"
    ).length;

    const totalKurangRelevan = results.filter(
      news => news.relevansi === "Kurang Relevan"
    ).length;

    console.log("\n================================");
    console.log("HASIL PENCARIAN");
    console.log("Keyword:", searchKeyword);
    console.log("Total berita:", results.length);
    console.log("Relevan:", totalRelevan);
    console.log("Kurang relevan:", totalKurangRelevan);
    console.log("================================");

    return res.json({
      success: true,
      keyword: searchKeyword,
      total: results.length,
      totalRelevan,
      totalKurangRelevan,
      waktuPencarian: new Date(),
      results
    });

  } catch (error) {
    console.error("ERROR SEARCH:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan saat mencari berita",
      error: error.message
    });
  }
});



// ========================================
// PERANGKUMAN BERITA MENGGUNAKAN GEMINI AI
// ========================================


app.post("/api/summarize", async (req, res) => {
  try {
    const { articles } = req.body;

    if (!Array.isArray(articles) || articles.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Pilih minimal satu berita untuk dirangkum."
      });
    }

    const hasContent = articles.some(article =>
      (article.konten || article.content || "").trim().length > 0
    );

    if (!hasContent) {
      return res.status(400).json({
        success: false,
        message: "Isi artikel tidak tersedia untuk dirangkum."
      });
    }

    const articleText = articles.map((article, index) => `
Artikel ${index + 1}
Judul: ${article.judul || article.title || ""}
Sumber: ${article.sumber || article.source || ""}
Tanggal: ${article.tanggal || article.published_at || ""}
URL: ${article.url || ""}
Isi berita:
${article.konten || article.content || ""}
`).join("\n\n");

    const prompt = `
Kamu adalah asisten perangkuman berita DINHAS
(Digital Intelligence News & Analysis System).

Tugasmu mengolah berita terpilih menjadi bahan laporan monitoring
berita digital untuk mengisi SLIDE PERTAMA laporan.

Gunakan bahasa Indonesia formal, objektif, jelas, dan tidak bertele-tele.

ATURAN WAJIB:
1. Gunakan hanya informasi dari artikel yang diberikan.
2. Jangan menambahkan fakta, angka, tanggal, lokasi, atau kejadian sendiri.
3. Gabungkan informasi yang membahas isu yang sama.
4. Hindari pengulangan informasi.
5. Bedakan fakta, dugaan, dan informasi yang belum diketahui.
6. Jangan membuat kronologi jika urutan waktunya tidak didukung data.
7. Dampak nasional dan Jawa Tengah hanya boleh diisi jika didukung artikel.
8. Jika tidak ada informasi yang cukup, tuliskan bahwa informasi belum tersedia.
9. Saran harus relevan dengan temuan berita dan tidak mengarang fakta.
10. Link pemberitaan harus menggunakan URL dari data artikel, jangan membuat URL sendiri.
11. Jangan menyimpulkan bahwa suatu isu berdampak di Jawa Tengah hanya karena beritanya berasal dari media nasional.
12. Jangan menganggap semua artikel membahas kejadian yang sama jika konteksnya berbeda.

HASIL YANG HARUS DIBUAT:

- summary: ringkasan umum dalam 2-4 paragraf.
- keyPoints: 3-7 informasi utama.
- isuBerkembang: perkembangan isu berdasarkan kumpulan berita.
- analisa: analisis fakta, konteks, dan informasi yang ditemukan.
- dampakNasional: dampak terhadap tingkat nasional jika didukung berita.
- dampakJawaTengah: dampak terhadap Jawa Tengah jika didukung berita.
- kesimpulan: kesimpulan utama dari pemberitaan.
- saran: rekomendasi berdasarkan temuan berita.

FORMAT OUTPUT WAJIB JSON:
{
  "summary": "Ringkasan umum berita dalam beberapa paragraf.",
  "keyPoints": [
    "Informasi utama pertama",
    "Informasi utama kedua",
    "Informasi utama ketiga"
  ],
  "isuBerkembang": "Uraian perkembangan isu.",
  "analisa": "Analisis berdasarkan fakta dalam berita.",
  "dampakNasional": "Dampak nasional berdasarkan informasi yang tersedia.",
  "dampakJawaTengah": "Dampak terhadap Jawa Tengah berdasarkan informasi yang tersedia.",
  "kesimpulan": "Kesimpulan utama pemberitaan.",
  "saran": [
    "Saran pertama",
    "Saran kedua"
  ]
}

DATA ARTIKEL:
${articleText}
`;

    const startTime = Date.now();

    console.log("=== PROSES PERANGKUMAN DIMULAI ===");
    console.log("Jumlah artikel:", articles.length);

    const aiResponse = await generateWithFallback(prompt);

    console.log("AI yang digunakan:", aiResponse.provider);

    const result = JSON.parse(aiResponse.text);

    if (
      typeof result.summary !== "string" ||
      !Array.isArray(result.keyPoints) ||
      typeof result.isuBerkembang !== "string" ||
      typeof result.analisa !== "string" ||
      typeof result.dampakNasional !== "string" ||
      typeof result.dampakJawaTengah !== "string" ||
      typeof result.kesimpulan !== "string" ||
      !Array.isArray(result.saran)
    ) {
      throw new Error("Format hasil Perangkuman AI tidak sesuai.");
    }

    // Link pemberitaan diambil langsung dari artikel terpilih
    const sources = articles.map(article => ({
      judul: article.judul || article.title || "",
      sumber: article.sumber || article.source || "",
      tanggal: article.tanggal || article.published_at || "",
      url: article.url || ""
    }));

    console.log(
      "Total waktu perangkuman:",
      ((Date.now() - startTime) / 1000).toFixed(2),
      "detik"
    );

    return res.json({
      success: true,
      message: `Berita berhasil dirangkum menggunakan ${aiResponse.provider} AI.`,
      data: {
        summary: result.summary,
        keyPoints: result.keyPoints,
        reportSections: {
          isuBerkembang: result.isuBerkembang,
          analisa: result.analisa,
          sources,
          dampakNasional: result.dampakNasional,
          dampakJawaTengah: result.dampakJawaTengah,
          kesimpulan: result.kesimpulan,
          saran: result.saran
        }
      }
    });

  } catch (error) {
    console.error("SUMMARIZE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal melakukan perangkuman berita.",
      error: error.message
    });
  }
});

// ========================================
// PEMBENTUKAN INSIGHT MENGGUNAKAN GEMINI AI
// ========================================

app.post("/api/insight", async (req, res) => {
  try {
    const { articles, summary, keyPoints } = req.body;

    if (!Array.isArray(articles) || articles.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Tidak ada berita terpilih untuk dianalisis."
      });
    }

    // Hitung total berita unik yang dianalisis
    const uniqueArticles = new Set(
      articles
        .filter((article) => article.url)
        .map((article) => article.url)
    );

    const totalMentions = uniqueArticles.size;

    if (
      !summary ||
      !Array.isArray(keyPoints) ||
      keyPoints.length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Data perangkuman belum tersedia."
      });
    }

    const articleText = articles.map((article, index) => `
Artikel ${index + 1}
Judul: ${article.judul || article.title || ""}
Sumber: ${article.sumber || article.source || ""}
Tanggal: ${article.tanggal || article.published_at || ""}
Topik: ${article.topik || ""}
Sentimen: ${article.sentimen || "Belum dianalisis"}
Isi:
${article.konten || article.content || ""}
`).join("\n\n");

    const prompt = `
Kamu adalah asisten analisis berita pada sistem DINHAS
(Digital Intelligence News & Analysis System).

Tugasmu membentuk insight berdasarkan berita
dan hasil perangkuman yang diberikan.

ATURAN:
1. Gunakan hanya informasi dari data yang diberikan.
2. Jangan membuat fakta, angka, tanggal, atau kejadian baru.
3. Jangan membuat kesimpulan yang tidak didukung berita.
4. Gunakan bahasa Indonesia formal dan objektif.
5. Bedakan fakta, indikasi, dan hal yang belum diketahui.
6. Jika informasi tidak cukup, nyatakan keterbatasannya.
7. Jangan menganggap sentimen yang belum dianalisis sebagai sentimen positif, netral, atau negatif.
8. Perkembangan isu harus berdasarkan tanggal dan informasi artikel.
9. Jangan membuat kronologi jika urutan waktunya tidak dapat dipastikan.
10. Data viralitas hanya boleh diambil dari informasi jangkauan dan interaksi yang benar-benar tersedia dalam data artikel. Jika tidak tersedia, isi reach dan interactions dengan null.
11. Distribusi sentimen harus berdasarkan label sentimen yang sudah tersedia pada setiap artikel. Jangan mengarang atau menebak sentimen.
12. trendConclusions harus berisi kesimpulan tren dalam bentuk poin-poin berdasarkan kumpulan berita, ringkasan, dan perkembangan isu.
13. Jika data tidak cukup untuk menyimpulkan suatu tren, nyatakan keterbatasannya.

HASIL PERANGKUMAN:
${summary}

INFORMASI UTAMA:
${keyPoints.map((point, i) => `${i + 1}. ${point}`).join("\n")}

DATA ARTIKEL:
${articleText}

FORMAT OUTPUT WAJIB JSON:
{
  "keyInsight": "Kesimpulan utama berdasarkan berita.",
  "insights": [
    {
      "judul": "Judul insight",
      "isi": "Penjelasan insight."
    }
  ],
  "developments": [
    {
      "date": "Tanggal",
      "event": "Perkembangan isu."
    }
  ],
  "mainFindings": [
    "Temuan utama."
  ],
  "attentionPoints": [
    "Hal yang perlu diperhatikan."
  ],
  "virality": {
    "reach": null,
    "interactions": null,
    "note": "Keterangan ketersediaan data viralitas."
  },
  "sentimentDistribution": {
    "positive": null,
    "neutral": null,
    "negative": null
  },
  "trendConclusions": [
    "Kesimpulan tren berdasarkan berita."
  ]
}
`;

    const startTime = Date.now();

    console.log("=== PROSES PEMBENTUKAN INSIGHT DIMULAI ===");
    console.log("Jumlah artikel:", articles.length);

    const aiResponse = await generateWithFallback(prompt);

    console.log("AI yang digunakan:", aiResponse.provider);

    const result = JSON.parse(aiResponse.text);
    // Hitung distribusi sentimen dari label artikel yang tersedia
    const analyzedArticles = articles.filter((article) =>
      ["Positif", "Netral", "Negatif"].includes(
        (article.sentimen || "").trim()
      )
    );

    const sentimentDistribution = {
      positive: analyzedArticles.filter(
        (article) => article.sentimen.trim() === "Positif"
      ).length,
      neutral: analyzedArticles.filter(
        (article) => article.sentimen.trim() === "Netral"
      ).length,
      negative: analyzedArticles.filter(
        (article) => article.sentimen.trim() === "Negatif"
      ).length,
    };

    // Jika belum ada label sentimen, tandai sebagai belum tersedia
    if (analyzedArticles.length === 0) {
      sentimentDistribution.positive = null;
      sentimentDistribution.neutral = null;
      sentimentDistribution.negative = null;
    }

    // Gunakan hasil hitungan data artikel, bukan angka dari AI
    result.sentimentDistribution = sentimentDistribution;

    if (
      typeof result.keyInsight !== "string" ||
      !Array.isArray(result.insights) ||
      !Array.isArray(result.developments) ||
      !Array.isArray(result.mainFindings) ||
      !Array.isArray(result.attentionPoints) ||
      !result.virality ||
      typeof result.virality !== "object" ||
      !result.sentimentDistribution ||
      typeof result.sentimentDistribution !== "object" ||
      !Array.isArray(result.trendConclusions)
    ) {
      throw new Error("Format hasil Insight AI tidak sesuai.");
    }

    console.log(
      "Waktu pembentukan Insight:",
      ((Date.now() - startTime) / 1000).toFixed(2),
      "detik"
    );

    return res.json({
      success: true,
      message: `Insight berhasil dibentuk menggunakan ${aiResponse.provider} AI.`,
      data: {
        ...result,
        totalMentions
      }
    });

  } catch (error) {
    console.error("INSIGHT ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal membentuk Insight.",
      error: error.message
    });
  }
});

// ========================================
// JALANKAN SERVER
// ========================================

app.listen(PORT, () => {
  console.log(
    `DINHAS Backend berjalan di http://localhost:${PORT}`
  );
});
