import { assetUrl } from "./media";
import type { ShopProduct } from "./shop-catalog";
import { products, type Product } from "./data";
import newspaperImg from "@/assets/stationery-newspaper.jpg";
import kraftImg from "@/assets/stationery-kraft.jpg";
import silkImg from "@/assets/stationery-silk.jpg";
import wrappingImg from "@/assets/wrapping-materials.jpg";
import delivery55 from "@/assets/delivery/delivery-55.webp";
import delivery56 from "@/assets/delivery/delivery-56.png";
import delivery57 from "@/assets/delivery/delivery-57.png";
import delivery58 from "@/assets/delivery/delivery-58.png";
import delivery59 from "@/assets/delivery/delivery-59.png";
import delivery60 from "@/assets/delivery/delivery-60.webp";
import momentOnePoster from "@/assets/delivery/flower-moment-one.jpg";
import momentOneVideo from "@/assets/delivery/flower-moment-one.mp4";
import momentTwoPoster from "@/assets/delivery/flower-moment-two.jpg";
import momentTwoVideo from "@/assets/delivery/flower-moment-two.mp4";
import street1 from "@/assets/street-1.jpg";
import street4 from "@/assets/street-4.jpg";

export type FloralSpecs = {
  mainSpecies: string;
  scentProfile: string;
  freshnessDays: string;
  dimensions: string;
  wrappingMaterial: string;
  origin: string;
  dispatchFrom: string;
};

export type GalleryAngle = {
  label: string;
  kind: "image" | "video";
  url: string;
  poster?: string;
};

export type VariantOption = {
  id: string;
  label: string;
  surcharge: number;
};

export type VariantGroup = {
  name: string;
  options: VariantOption[];
};

export type SeedReview = {
  id: string;
  productId: string;
  authorName: string;
  authorAvatar: string;
  rating: number;
  variantSummary: string;
  comment: string;
  media: { kind: "image" | "video"; url: string; poster?: string }[];
  helpfulCount: number;
  createdAt: string;
};

const wrappingAngles: GalleryAngle[] = [
  { label: "Giấy gói thủ công", kind: "image", url: assetUrl(wrappingImg) },
  { label: "Chất liệu giấy báo & kraft", kind: "image", url: assetUrl(kraftImg) },
  { label: "Không gian tiệm phố cổ", kind: "image", url: assetUrl(street4) },
];

export function buildProductGallery(product: Product | ShopProduct): GalleryAngle[] {
  const main = product.image;
  const extra = (product.gallery ?? []).filter((g) => g !== main);
  const angles: GalleryAngle[] = [{ label: "Toàn cảnh bó hoa", kind: "image", url: main }];
  if (product.thumb && product.thumb !== main) {
    angles.push({ label: "Cận cảnh cụm hoa", kind: "image", url: product.thumb });
  }
  extra.forEach((url, idx) => {
    angles.push({ label: `Góc chụp ${idx + 2}`, kind: "image", url });
  });
  if (product.species.includes("Hoa hướng dương")) {
    angles.push({
      label: "Video hoa tại tiệm",
      kind: "video",
      url: assetUrl(momentOneVideo),
      poster: assetUrl(momentOnePoster),
    });
  } else if (product.category === "Hoa bó" || product.category === "Hoa cưới & xe hoa") {
    angles.push({
      label: "Video gói tay buổi sáng",
      kind: "video",
      url: assetUrl(momentTwoVideo),
      poster: assetUrl(momentTwoPoster),
    });
  }
  angles.push(...wrappingAngles);
  return angles;
}

export function buildVariantGroups(product: Product | ShopProduct): VariantGroup[] {
  const groups: VariantGroup[] = [];
  if (product.variants?.length) {
    groups.push({
      name: "Quy cách cành Ly",
      options: product.variants,
    });
  }
  if (product.category === "Hoa bó") {
    groups.push({
      name: "Kích thước bó",
      options: [
        { id: "size-tieu-chuan", label: "Tiêu chuẩn (vừa tay ôm)", surcharge: 0 },
        { id: "size-dai", label: "Đại sang trọng (tăng 50% hoa)", surcharge: 250000 },
      ],
    });
    groups.push({
      name: "Giấy gói thủ công",
      options: [
        { id: "wrap-bao-xua", label: "Giấy báo xưa Hà Nội", surcharge: 0 },
        { id: "wrap-kraft", label: "Giấy Kraft mộc dây gai", surcharge: 0 },
        { id: "wrap-lua", label: "Lụa tơ tằm & ruy-băng", surcharge: 45000 },
      ],
    });
  } else if (product.category === "Lẵng & giỏ hoa") {
    groups.push({
      name: "Kích thước lẵng",
      options: [
        { id: "size-tieu-chuan", label: "Tiêu chuẩn", surcharge: 0 },
        { id: "size-vip", label: "Đại tiệc sang trọng", surcharge: 350000 },
      ],
    });
  } else if (product.category === "Hoa cưới & xe hoa") {
    groups.push({
      name: "Phụ kiện đi kèm",
      options: [
        { id: "bride-silk", label: "Kèm ruy-băng lụa dài", surcharge: 0 },
        { id: "bride-set", label: "Kèm 01 hoa cài áo chú rể", surcharge: 120000 },
      ],
    });
  }
  return groups;
}

export function buildFloralSpecs(product: Product | ShopProduct): FloralSpecs {
  const isDried = product.category === "Hoa khô";
  const isAccessory = product.category === "Nến & phụ kiện";
  const isStem = product.category === "Hoa cành lẻ";

  let scent = "Thoang thoảng thanh khiết";
  if (product.species.includes("Hoa ly") || product.species.includes("Hoa hồng")) {
    scent = "Hương thơm ngát quyến rũ, lưu hương tự nhiên";
  } else if (isAccessory) {
    scent = "Tinh dầu thảo mộc, nhài và gỗ trầm ấm áp";
  } else if (isDried) {
    scent = "Mộc mạc thảo mộc khô, giữ nguyên hương đồng nội";
  }

  return {
    mainSpecies: product.species.length ? product.species.join(" · ") : product.category,
    scentProfile: scent,
    freshnessDays: isDried
      ? "6 – 12 tháng (tránh ẩm)"
      : isAccessory
        ? "Sử dụng lâu dài"
        : isStem
          ? "4 – 7 ngày tùy đợt hoa"
          : "3 – 5 ngày tươi rạng rỡ",
    dimensions: isStem
      ? "Cành dài 55 – 70 cm"
      : product.category === "Lẵng & giỏ hoa"
        ? "Cao 55 – 85 cm × Rộng 45 cm"
        : isAccessory
          ? "Hộp / Bình thủ công tiêu chuẩn"
          : "Cao 45 – 55 cm × Ngang 32 – 38 cm",
    wrappingMaterial: isAccessory
      ? "Hộp giấy kraft & rơm gỗ lót"
      : "Giấy báo xưa / Giấy Kraft mộc / Lụa tơ tằm buộc dây gai",
    origin: product.id.includes("tulip")
      ? "Nhập khẩu Hà Lan & vườn Đà Lạt"
      : "Vườn Đà Lạt, Mê Linh & Nhật Tân (Hà Nội)",
    dispatchFrom: "17 phố Ngũ Nhạc, Vĩnh Hưng, Hoàng Mai, Hà Nội",
  };
}

export function buildCareInstructions(product: Product | ShopProduct): string[] {
  if (product.category === "Hoa khô") {
    return [
      "Đặt hoa khô tại nơi khô ráo, thoáng khí, tránh ánh nắng gay gắt chiếu trực tiếp làm bạc màu cánh.",
      "Tuyệt đối không tưới nước hay đặt gần phòng tắm có độ ẩm cao.",
      "Dùng chổi lông mềm hoặc máy sấy chế độ gió mát nhẹ để thổi bụi định kỳ mỗi tháng.",
    ];
  }
  if (product.category === "Nến & phụ kiện") {
    return [
      "Lần đốt nến đầu tiên nên để sáp tan đều hết bề mặt hũ (khoảng 1.5–2 giờ) để tránh lõm nến.",
      "Cắt bớt bấc còn khoảng 0.5 cm trước mỗi lần thắp để ngọn lửa êm và không có khói.",
      "Với sáp thơm treo tủ, tránh đặt gần nguồn nhiệt hoặc ánh nắng trực tiếp.",
    ];
  }
  return [
    "Cắt vát gốc cành 45° khoảng 1.5–2 cm bằng kéo sắc trước khi cắm vào bình nước sạch.",
    "Pha 01 gói dưỡng hoa Chrysal (tặng kèm từ Hương Ly) vào 500 ml nước mát và thay nước mỗi 1–2 ngày.",
    "Đặt hoa nơi thoáng mát, tránh ánh nắng trực tiếp, luồng gió điều hòa mạnh và tránh xa trái cây chín.",
    "Với giỏ/lẵng cắm xốp: châm thêm 100–150 ml nước mát nhẹ nhàng vào tâm xốp mỗi sáng.",
  ];
}

export const defaultSeedReviews: SeedReview[] = [
  {
    id: "rev-01",
    productId: "bo-hong-do",
    authorName: "Minh Hằng · Hoàn Kiếm",
    authorAvatar: assetUrl(street1),
    rating: 5,
    variantSummary: "Tiêu chuẩn · Giấy Kraft mộc dây gai",
    comment:
      "Bó hồng đỏ Đà Lạt bông to, cánh dày và rất thơm. Giấy kraft buộc dây gai đúng chất phố cổ Hà Nội, thiệp viết tay chữ nắn nót cực kỳ tinh tế. Giao hỏa tốc chưa tới 90 phút đã nhận được.",
    media: [
      { kind: "image", url: assetUrl(delivery56) },
      { kind: "image", url: assetUrl(kraftImg) },
    ],
    helpfulCount: 24,
    createdAt: "2026-11-10T09:30:00Z",
  },
  {
    id: "rev-02",
    productId: "bo-hong-do",
    authorName: "Quốc Bảo · Ba Đình",
    authorAvatar: assetUrl(street4),
    rating: 5,
    variantSummary: "Đại sang trọng · Giấy báo xưa Hà Nội",
    comment:
      "Đặt tặng vợ kỷ niệm 5 năm ngày cưới. Tiệm đóng gói rất chỉn chu, còn kèm gói dưỡng hoa và niêm phong sáp ong HL rất sang. Hoa tươi trọn 5 ngày chưa rụng cánh.",
    media: [
      { kind: "video", url: assetUrl(momentTwoVideo), poster: assetUrl(momentTwoPoster) },
      { kind: "image", url: assetUrl(newspaperImg) },
    ],
    helpfulCount: 18,
    createdAt: "2026-11-06T14:15:00Z",
  },
  {
    id: "rev-03",
    productId: "bo-tulip-toi-gian",
    authorName: "Thảo Nhi · Tây Hồ",
    authorAvatar: assetUrl(delivery60),
    rating: 5,
    variantSummary: "Tiêu chuẩn · Lụa tơ tằm & ruy-băng",
    comment:
      "Tulip nhập Hà Lan cánh mọng, nụ còn chúm chím rất sang. Sáng đặt ở bàn ăn nắng hắt vào đẹp mê mẩn, bạn bè ai tới chơi cũng hỏi tiệm nào gói khéo thế.",
    media: [{ kind: "image", url: assetUrl(delivery60) }],
    helpfulCount: 15,
    createdAt: "2026-11-08T11:20:00Z",
  },
  {
    id: "rev-04",
    productId: "bo-huong-duong",
    authorName: "Gia Huy · Hai Bà Trưng",
    authorAvatar: assetUrl(delivery55),
    rating: 5,
    variantSummary: "Tiêu chuẩn · Giấy Kraft mộc dây gai",
    comment:
      "Mua tặng em gái ngày tốt nghiệp. Bông hướng dương to rực rỡ, phối cúc họa mi nhìn rất trẻ trung mà vẫn giữ nét mộc mạc cổ điển của Hương Ly.",
    media: [
      { kind: "video", url: assetUrl(momentOneVideo), poster: assetUrl(momentOnePoster) },
      { kind: "image", url: assetUrl(delivery55) },
    ],
    helpfulCount: 19,
    createdAt: "2026-11-04T16:40:00Z",
  },
  {
    id: "rev-05",
    productId: "bo-mua-thu",
    authorName: "Lan Phương · Đống Đa",
    authorAvatar: assetUrl(delivery57),
    rating: 5,
    variantSummary: "Tiêu chuẩn · Giấy báo xưa Hà Nội",
    comment:
      "Cả mùa thu Hà Nội gói gọn trong bó cúc họa mi. Cành tươi rói như mới cắt ngoài vườn Nhật Tân sáng nay vậy. Rất đáng tiền!",
    media: [{ kind: "image", url: assetUrl(delivery57) }],
    helpfulCount: 12,
    createdAt: "2026-11-02T08:50:00Z",
  },
  {
    id: "rev-06",
    productId: "chau-lan-ho-diep",
    authorName: "Anh Tuấn · Cầu Giấy",
    authorAvatar: assetUrl(delivery58),
    rating: 5,
    variantSummary: "Tiêu chuẩn",
    comment:
      "Đặt chậu lan hồ điệp biếu sếp dịp tân gia. Chậu gốm men sang trọng, cành lan đều tăm tắp, ship hỏa tốc cẩn thận không gãy một nụ nào.",
    media: [{ kind: "image", url: assetUrl(delivery58) }],
    helpfulCount: 11,
    createdAt: "2026-10-29T10:05:00Z",
  },
  {
    id: "rev-07",
    productId: "bo-ly-kep",
    authorName: "Ngọc Diệp · Long Biên",
    authorAvatar: assetUrl(delivery59),
    rating: 4,
    variantSummary: "Tiêu chuẩn · Lụa tơ tằm & ruy-băng",
    comment:
      "Ly kép hương thơm dịu dàng không bị gắt, cánh dày đẹp. Giao hàng đúng hẹn buổi sáng sớm. Rất ưng thái độ tư vấn của tiệm.",
    media: [{ kind: "image", url: assetUrl(silkImg) }],
    helpfulCount: 9,
    createdAt: "2026-10-25T15:10:00Z",
  },
];

export function getReviewsForProduct(productId: string, dbReviews: SeedReview[]): SeedReview[] {
  const exact = dbReviews.filter((r) => r.productId === productId);
  if (exact.length > 0) return exact;
  // Provide authentic boutique reviews for products that don't have custom reviews yet
  const hash = productId.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const baseProduct = products.find((p) => p.id === productId);
  const samplePhotos = [delivery55, delivery56, delivery57, delivery58, delivery59, delivery60];
  const photoUrl = assetUrl(samplePhotos[hash % samplePhotos.length]!);
  return [
    {
      id: `auto-rev-${productId}-1`,
      productId,
      authorName: "Thu Trang · Phố Cổ",
      authorAvatar: assetUrl(street4),
      rating: 5,
      variantSummary:
        baseProduct?.category === "Hoa bó" ? "Tiêu chuẩn · Giấy Kraft mộc" : "Tuyển chọn sáng nay",
      comment:
        "Hoa tươi rói, cắt cành gọn gàng và gói rất có gu phố cổ. Tiệm chu đáo tặng kèm thiệp giấy dó viết tay và gói dưỡng hoa.",
      media: [{ kind: "image", url: photoUrl }],
      helpfulCount: 14,
      createdAt: "2026-11-05T10:15:00Z",
    },
    {
      id: `auto-rev-${productId}-2`,
      productId,
      authorName: "Đức Anh · Hai Bà Trưng",
      authorAvatar: assetUrl(street1),
      rating: 5,
      variantSummary: "Giao hỏa tốc nội thành 2h",
      comment:
        "Đặt buổi sáng mà chưa đầy 2 tiếng đã giao tới nơi. Hoa nở đều đẹp, hương thơm dễ chịu và giữ tươi được rất lâu.",
      media: [{ kind: "video", url: assetUrl(momentTwoVideo), poster: assetUrl(momentTwoPoster) }],
      helpfulCount: 8,
      createdAt: "2026-10-28T16:20:00Z",
    },
  ];
}
