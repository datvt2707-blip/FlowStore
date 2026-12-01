import {
  listAllArticleReviews,
  listArticleMetrics,
  listCmsContents,
  type ArticleReviewRecord,
} from "@/db/store";
import { posts } from "@/lib/data";

export type TinHoaArticle = {
  slug: string;
  title: string;
  date: string;
  tag: string;
  image: string;
  excerpt: string;
  body: string;
  source: "editorial" | "cms";
  viewCount: number;
  avgRating: number;
  reviewCount: number;
  reviews: ArticleReviewRecord[];
};

const STATIC_SLUGS = [
  "mua-cuc-hoa-mi-da-ve-tren-pho",
  "nam-cach-giu-hoa-tuoi-lau-hon-o-nha",
  "xu-huong-bo-hoa-vuon-dai-2026",
];

const STATIC_BODY: Record<string, string> = {
  "mua-cuc-hoa-mi-da-ve-tren-pho":
    "Mỗi độ cuối thu sang đầu đông, gió heo may se lạnh tràn về khắp các con phố cổ Hà Nội cũng là lúc những xe đạp chở đầy cúc họa mi trắng muốt từ vườn Nhật Tân xuống phố.\n\nTại Hương Ly số 17 Ngũ Nhạc, những bó họa mi đầu mùa được chọn từ cành mập, nụ còn hàm tiếu và lá xanh mướt. Thợ hoa thường gói họa mi cùng giấy báo xưa hoặc giấy Kraft mộc buộc dây gai tự nhiên — giữ trọn nét mộc mạc thanh tao của mùa thu Hà Nội.\n\nMẹo giữ cúc họa mi bền tươi 5–7 ngày: tuốt sạch lá phần ngập dưới nước, cắt xéo gốc 45 độ dưới vòi nước chảy, và thay nước mát mỗi buổi sáng sớm.",
  "nam-cach-giu-hoa-tuoi-lau-hon-o-nha":
    "Hoa tươi cắt cành không chỉ đẹp ở dáng bó mà còn ở sức sống bền bỉ trong không gian sống của bạn. Năm nguyên tắc nhỏ từ nghệ nhân Hương Ly dưới đây giúp bình hoa tươi lâu gấp đôi:\n\n1. Rửa sạch bình thủy tinh bằng xà phòng nhẹ để loại bỏ vi khuẩn gây thối gốc.\n2. Cắt chéo gốc cành khoảng 2cm bằng kéo sắc ngay dưới vòi nước sạch để không khí không lọt vào mạch dẫn.\n3. Tuốt bỏ toàn bộ lá nằm dưới mực nước trong bình.\n4. Pha nửa gói dưỡng hoa Chrysal tặng kèm (hoặc 1 thìa đường nhỏ + vài giọt chanh) vào nước cắm.\n5. Đặt bình hoa nơi thoáng mát, tránh ánh nắng gắt trực tiếp, luồng gió điều hòa và tránh xa rổ hoa quả chín.",
  "xu-huong-bo-hoa-vuon-dai-2026":
    "Năm 2026 đánh dấu sự lên ngôi của phong cách 'vườn dại tự nhiên' (Garden Wild Bouquet) — nơi những đoá hoa không còn bị bó chặt theo hình khối cầu đối xứng.\n\nThay vào đó, nghệ nhân để những nhánh thanh liễu, cành tuyết mai, lá bạc khuynh diệp và hoa cát tường đan xen theo cao độ bất đối xứng, tạo cảm giác như vừa bước ra từ khu vườn ngập nắng sớm.\n\nKết hợp cùng bảng màu kem bơ, hồng phấn và xanh rêu dịu mắt, dáng bó vườn dại mang đến hơi thở phóng khoáng, tự nhiên và rất sang trong mọi khung hình kỷ niệm.",
};

export async function getAllTinHoaArticles(): Promise<TinHoaArticle[]> {
  const [cmsItems, metrics, allReviews] = await Promise.all([
    listCmsContents(),
    listArticleMetrics(),
    listAllArticleReviews(),
  ]);

  const metricMap = new Map(metrics.map((m) => [m.slug, m.viewCount]));
  const reviewsBySlug = new Map<string, ArticleReviewRecord[]>();
  for (const r of allReviews) {
    const arr = reviewsBySlug.get(r.articleSlug) ?? [];
    arr.push(r);
    reviewsBySlug.set(r.articleSlug, arr);
  }

  const staticArticles: TinHoaArticle[] = posts.map((p, idx) => {
    const slug = STATIC_SLUGS[idx] || `bai-viet-${idx + 1}`;
    const reviews = reviewsBySlug.get(slug) ?? [];
    const avg =
      reviews.length > 0
        ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10
        : 5;
    return {
      slug,
      title: p.title,
      date: p.date,
      tag: p.tag,
      image: p.image,
      excerpt: p.excerpt,
      body: STATIC_BODY[slug] || p.excerpt,
      source: "editorial",
      viewCount: metricMap.get(slug) ?? 120 + idx * 35,
      avgRating: avg,
      reviewCount: reviews.length,
      reviews,
    };
  });

  const cmsNews: TinHoaArticle[] = cmsItems
    .filter((c) => c.sectionType === "news" && c.isPublished)
    .map((c) => {
      const slug = c.key;
      const reviews = reviewsBySlug.get(slug) ?? [];
      const avg =
        reviews.length > 0
          ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10
          : 5;
      const formattedDate = new Intl.DateTimeFormat("vi-VN", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      }).format(new Date(c.updatedAt));
      return {
        slug,
        title: c.title,
        date: formattedDate,
        tag: "Nhật ký tiệm hoa",
        image: c.imageUrl || posts[0]!.image,
        excerpt: c.subtitle || c.body.slice(0, 140),
        body: c.body,
        source: "cms",
        viewCount: metricMap.get(slug) ?? 45,
        avgRating: avg,
        reviewCount: reviews.length,
        reviews,
      };
    });

  return [...cmsNews, ...staticArticles];
}

export async function getTinHoaArticleBySlug(slug: string): Promise<TinHoaArticle | null> {
  const all = await getAllTinHoaArticles();
  return all.find((a) => a.slug === slug.trim().toLowerCase()) ?? null;
}
