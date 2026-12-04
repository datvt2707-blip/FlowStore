import { posts } from "@/lib/data";

export type DefaultTinHoaSeed = {
  id: string;
  key: string;
  title: string;
  subtitle: string;
  date: string;
  tag: string;
  imageUrl: string;
  body: string;
};

export const DEFAULT_TINHOA_SEEDS: DefaultTinHoaSeed[] = [
  {
    id: "cms-news-01",
    key: "mua-cuc-hoa-mi-da-ve-tren-pho",
    title: posts[0]?.title || "Mùa cúc hoạ mi đã về trên phố",
    subtitle:
      posts[0]?.excerpt ||
      "Những xe đạp chở đầy cúc hoạ mi trắng muốt mỗi sáng sớm, gói giấy báo buộc dây thừng mộc.",
    date: posts[0]?.date || "24 tháng 11",
    tag: posts[0]?.tag || "Mùa hoa",
    imageUrl: posts[0]?.image || "",
    body: "Mỗi độ cuối thu sang đầu đông, gió heo may se lạnh tràn về khắp các con phố cổ Hà Nội cũng là lúc những xe đạp chở đầy cúc họa mi trắng muốt từ vườn Nhật Tân xuống phố.\n\nTại Hương Ly số 17 Ngũ Nhạc, những bó họa mi đầu mùa được chọn từ cành mập, nụ còn hàm tiếu và lá xanh mướt. Thợ hoa thường gói họa mi cùng giấy báo xưa hoặc giấy Kraft mộc buộc dây gai tự nhiên — giữ trọn nét mộc mạc thanh tao của mùa thu Hà Nội.\n\nMẹo giữ cúc họa mi bền tươi 5–7 ngày: tuốt sạch lá phần ngập dưới nước, cắt xéo gốc 45 độ dưới vòi nước chảy, và thay nước mát mỗi buổi sáng sớm.",
  },
  {
    id: "cms-news-02",
    key: "nam-cach-giu-hoa-tuoi-lau-hon-o-nha",
    title: posts[1]?.title || "5 cách giữ hoa tươi lâu hơn ở nhà",
    subtitle:
      posts[1]?.excerpt ||
      "Cắt gốc chéo dưới vòi nước, tuốt sạch lá ngập bình và thay nước mỗi sáng sớm.",
    date: posts[1]?.date || "18 tháng 11",
    tag: posts[1]?.tag || "Chăm hoa",
    imageUrl: posts[1]?.image || "",
    body: "Hoa tươi cắt cành không chỉ đẹp ở dáng bó mà còn ở sức sống bền bỉ trong không gian sống của bạn. Năm nguyên tắc nhỏ từ nghệ nhân Hương Ly dưới đây giúp bình hoa tươi lâu gấp đôi:\n\n1. Rửa sạch bình thủy tinh bằng xà phòng nhẹ để loại bỏ vi khuẩn gây thối gốc.\n2. Cắt chéo gốc cành khoảng 2cm bằng kéo sắc ngay dưới vòi nước sạch để không khí không lọt vào mạch dẫn.\n3. Tuốt bỏ toàn bộ lá nằm dưới mực nước trong bình.\n4. Pha nửa gói dưỡng hoa Chrysal tặng kèm (hoặc 1 thìa đường nhỏ + vài giọt chanh) vào nước cắm.\n5. Đặt bình hoa nơi thoáng mát, tránh ánh nắng gắt trực tiếp, luồng gió điều hòa và tránh xa rổ hoa quả chín.",
  },
  {
    id: "cms-news-03",
    key: "xu-huong-bo-hoa-vuon-dai-2026",
    title: posts[2]?.title || "Xu hướng bó hoa ‘vườn dại’ năm 2026",
    subtitle:
      posts[2]?.excerpt ||
      "Không còn dáng bó tròn đều cổ điển — những cành thanh liễu và lá bạc tự do lên ngôi.",
    date: posts[2]?.date || "10 tháng 11",
    tag: posts[2]?.tag || "Xu hướng",
    imageUrl: posts[2]?.image || "",
    body: "Năm 2026 đánh dấu sự lên ngôi của phong cách 'vườn dại tự nhiên' (Garden Wild Bouquet) — nơi những đoá hoa không còn bị bó chặt theo hình khối cầu đối xứng.\n\nThay vào đó, nghệ nhân để những nhánh thanh liễu, cành tuyết mai, lá bạc khuynh diệp và hoa cát tường đan xen theo cao độ bất đối xứng, tạo cảm giác như vừa bước ra từ khu vườn ngập nắng sớm.\n\nKết hợp cùng bảng màu kem bơ, hồng phấn và xanh rêu dịu mắt, dáng bó vườn dại mang đến hơi thở phóng khoáng, tự nhiên và rất sang trong mọi khung hình kỷ niệm.",
  },
];
