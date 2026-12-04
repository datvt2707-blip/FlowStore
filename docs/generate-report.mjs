import fs from "node:fs";
import path from "node:path";
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";

const PRIMARY = "1B3B2B"; // Xanh rêu Phố Cổ
const ACCENT = "8C6D2E"; // Vàng đồng nhã nhặn
const LIGHT_BG = "F4F1EA"; // Kem giấy dó nhẹ
const HEADER_TEXT = "FFFFFF";
const BORDER_COLOR = "B8B0A0";
const GUIDE_BG = "FFF9EC";
const GUIDE_BORDER = "C28B28";

const FONT = "Times New Roman";

function p(text, opts = {}) {
  return new Paragraph({
    alignment: opts.align ?? AlignmentType.JUSTIFIED,
    spacing: {
      before: opts.before ?? 80,
      after: opts.after ?? 120,
      line: 312, // 1.3x line spacing
    },
    keepNext: opts.keepNext ?? false,
    children: [
      new TextRun({
        text,
        font: FONT,
        size: opts.size ?? 26, // 13pt
        bold: opts.bold ?? false,
        italics: opts.italic ?? false,
        color: opts.color ?? "1A1A1A",
      }),
    ],
  });
}

function pRuns(runs, opts = {}) {
  return new Paragraph({
    alignment: opts.align ?? AlignmentType.JUSTIFIED,
    spacing: {
      before: opts.before ?? 80,
      after: opts.after ?? 120,
      line: 312,
    },
    children: runs.map(
      (r) =>
        new TextRun({
          text: r.text,
          font: r.font ?? FONT,
          size: r.size ?? 26,
          bold: r.bold ?? false,
          italics: r.italic ?? false,
          color: r.color ?? "1A1A1A",
        }),
    ),
  });
}

function bullet(lead, body) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    bullet: { level: 0 },
    spacing: { before: 40, after: 80, line: 300 },
    children: [
      ...(lead
        ? [new TextRun({ text: `${lead}: `, font: FONT, size: 26, bold: true, color: "1A1A1A" })]
        : []),
      new TextRun({ text: body, font: FONT, size: 26, color: "1A1A1A" }),
    ],
  });
}

function chapterTitle(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    alignment: AlignmentType.CENTER,
    pageBreakBefore: true,
    spacing: { before: 120, after: 240, line: 300 },
    children: [
      new TextRun({
        text: text.toUpperCase(),
        font: FONT,
        size: 32, // 16pt
        bold: true,
        color: PRIMARY,
      }),
    ],
  });
}

function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    keepNext: true,
    spacing: { before: 220, after: 100, line: 300 },
    children: [
      new TextRun({
        text,
        font: FONT,
        size: 28, // 14pt
        bold: true,
        color: PRIMARY,
      }),
    ],
  });
}

function h3(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_3,
    keepNext: true,
    spacing: { before: 160, after: 80, line: 300 },
    children: [
      new TextRun({
        text,
        font: FONT,
        size: 26, // 13pt
        bold: true,
        italics: true,
        color: "2B2B2B",
      }),
    ],
  });
}

function tableTitle(text) {
  return new Paragraph({
    alignment: AlignmentType.LEFT,
    keepNext: true,
    spacing: { before: 160, after: 80 },
    children: [
      new TextRun({
        text,
        font: FONT,
        size: 24, // 12pt
        bold: true,
        italics: true,
        color: PRIMARY,
      }),
    ],
  });
}

function makeTable(headers, rows, colWidthsPct) {
  const totalPct = colWidthsPct.reduce((a, b) => a + b, 0);
  const normalized = colWidthsPct.map((w) => Math.round((w / totalPct) * 100));

  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: headers.map(
      (h, idx) =>
        new TableCell({
          width: { size: normalized[idx], type: WidthType.PERCENTAGE },
          shading: { type: ShadingType.CLEAR, fill: PRIMARY },
          margins: { top: 100, bottom: 100, left: 110, right: 110 },
          borders: {
            top: { style: BorderStyle.SINGLE, size: 6, color: PRIMARY },
            bottom: { style: BorderStyle.SINGLE, size: 6, color: PRIMARY },
            left: { style: BorderStyle.SINGLE, size: 4, color: PRIMARY },
            right: { style: BorderStyle.SINGLE, size: 4, color: PRIMARY },
          },
          children: [
            new Paragraph({
              alignment: AlignmentType.LEFT,
              spacing: { before: 20, after: 20, line: 260 },
              children: [
                new TextRun({
                  text: h,
                  font: FONT,
                  size: 22, // 11pt
                  bold: true,
                  color: HEADER_TEXT,
                }),
              ],
            }),
          ],
        }),
    ),
  });

  const bodyRows = rows.map(
    (row, rIdx) =>
      new TableRow({
        cantSplit: true,
        children: row.map(
          (cell, cIdx) =>
            new TableCell({
              width: { size: normalized[cIdx], type: WidthType.PERCENTAGE },
              shading: rIdx % 2 === 1 ? { type: ShadingType.CLEAR, fill: LIGHT_BG } : undefined,
              margins: { top: 80, bottom: 80, left: 110, right: 110 },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
                bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
                left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
                right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
              },
              children: [
                new Paragraph({
                  alignment: AlignmentType.LEFT,
                  spacing: { before: 20, after: 20, line: 260 },
                  children: [
                    new TextRun({
                      text: String(cell),
                      font: FONT,
                      size: 21, // 10.5pt
                      bold: cIdx === 0 && row.length >= 2 && String(cell).length <= 16,
                      color: "1A1A1A",
                    }),
                  ],
                }),
              ],
            }),
        ),
      }),
  );

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [headerRow, ...bodyRows],
  });
}

function screenshotSlot({ code, caption, source, steps, highlight }) {
  const box = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 100, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: GUIDE_BG },
            margins: { top: 140, bottom: 140, left: 180, right: 180 },
            borders: {
              top: { style: BorderStyle.DASHED, size: 8, color: GUIDE_BORDER },
              bottom: { style: BorderStyle.DASHED, size: 8, color: GUIDE_BORDER },
              left: { style: BorderStyle.DASHED, size: 8, color: GUIDE_BORDER },
              right: { style: BorderStyle.DASHED, size: 8, color: GUIDE_BORDER },
            },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 40, after: 80 },
                children: [
                  new TextRun({
                    text: `[KHUNG DÁN ẢNH MINH HỌA · ${code}]`,
                    font: FONT,
                    size: 24,
                    bold: true,
                    color: ACCENT,
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.LEFT,
                spacing: { before: 40, after: 40, line: 260 },
                children: [
                  new TextRun({ text: "Nguồn lấy ảnh: ", font: FONT, size: 22, bold: true }),
                  new TextRun({ text: source, font: FONT, size: 22, color: "222222" }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.LEFT,
                spacing: { before: 20, after: 40, line: 260 },
                children: [
                  new TextRun({
                    text: "Cách thao tác tạo ảnh: ",
                    font: FONT,
                    size: 22,
                    bold: true,
                  }),
                  new TextRun({ text: steps, font: FONT, size: 22, color: "222222" }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.LEFT,
                spacing: { before: 20, after: 180, line: 260 },
                children: [
                  new TextRun({
                    text: "Điểm cần thấy rõ trong ảnh: ",
                    font: FONT,
                    size: 22,
                    bold: true,
                  }),
                  new TextRun({
                    text: highlight,
                    font: FONT,
                    size: 22,
                    italics: true,
                    color: "333333",
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 120, after: 120 },
                children: [
                  new TextRun({
                    text: "(Đặt con trỏ tại dòng này và nhấn Ctrl + V để dán ảnh chụp, sau đó xóa phần hướng dẫn màu vàng nếu cần)",
                    font: FONT,
                    size: 20,
                    italics: true,
                    color: "777777",
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  return [
    new Paragraph({ spacing: { before: 120, after: 40 }, children: [] }),
    box,
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 80, after: 180 },
      children: [
        new TextRun({
          text: caption,
          font: FONT,
          size: 24,
          bold: true,
          italics: true,
          color: PRIMARY,
        }),
      ],
    }),
  ];
}

function codeBlock(lines) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 100, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: "F5F5F5" },
            margins: { top: 100, bottom: 100, left: 150, right: 150 },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 4, color: "CCCCCC" },
              bottom: { style: BorderStyle.SINGLE, size: 4, color: "CCCCCC" },
              left: { style: BorderStyle.SINGLE, size: 12, color: PRIMARY },
              right: { style: BorderStyle.SINGLE, size: 4, color: "CCCCCC" },
            },
            children: lines.map(
              (line) =>
                new Paragraph({
                  alignment: AlignmentType.LEFT,
                  spacing: { before: 10, after: 10, line: 240 },
                  children: [
                    new TextRun({
                      text: line,
                      font: "Consolas",
                      size: 19,
                      color: "222222",
                    }),
                  ],
                }),
            ),
          }),
        ],
      }),
    ],
  });
}

// =====================================================================
// XÂY DỰNG NỘI DUNG BÁO CÁO ĐỒ ÁN HOÀN CHỈNH
// =====================================================================

const coverPage = [
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 120, after: 40 },
    children: [
      new TextRun({
        text: "TRƯỜNG ĐẠI HỌC KINH DOANH VÀ CÔNG NGHỆ HÀ NỘI",
        font: FONT,
        size: 28,
        bold: true,
        color: PRIMARY,
      }),
    ],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 20, after: 600 },
    children: [
      new TextRun({
        text: "KHOA CÔNG NGHỆ THÔNG TIN",
        font: FONT,
        size: 28,
        bold: true,
        color: ACCENT,
      }),
    ],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 200, after: 80 },
    children: [
      new TextRun({
        text: "BÁO CÁO DỰ ÁN HỌC PHẦN",
        font: FONT,
        size: 36,
        bold: true,
        color: PRIMARY,
      }),
    ],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 40, after: 360 },
    children: [
      new TextRun({
        text: "THƯƠNG MẠI ĐIỆN TỬ",
        font: FONT,
        size: 34,
        bold: true,
        color: PRIMARY,
      }),
    ],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 120, after: 80 },
    children: [
      new TextRun({
        text: "Đề tài: Xây dựng nền tảng thương mại điện tử kinh doanh hoa tươi",
        font: FONT,
        size: 28,
        bold: true,
      }),
    ],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 20, after: 100 },
    children: [
      new TextRun({
        text: "Hương Ly · Tiệm Hoa Phố Cổ",
        font: FONT,
        size: 32,
        bold: true,
        color: PRIMARY,
      }),
    ],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 20, after: 420 },
    children: [
      new TextRun({
        text: "(Next.js 16 · Supabase PostgreSQL · AI Gemini & Zalo/Telegram Bot · Định vị GPS giao hoa thời gian thực)",
        font: FONT,
        size: 22,
        italics: true,
        color: "444444",
      }),
    ],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 60, after: 120 },
    children: [
      new TextRun({
        text: "Sinh viên thực hiện:",
        font: FONT,
        size: 26,
        bold: true,
      }),
    ],
  }),
  ...[
    "Vũ Tiến Đạt (Trưởng nhóm)",
    "Nguyễn Duy Đăng",
    "Nguyễn Xuân Quyết",
    "Dương Đức Tần",
    "Dương Quý Công",
  ].map(
    (name) =>
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 40, after: 40 },
        children: [new TextRun({ text: name, font: FONT, size: 26 })],
      }),
  ),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 320, after: 60 },
    children: [
      new TextRun({
        text: "Giảng viên hướng dẫn: Cô Chu Hồng Hải",
        font: FONT,
        size: 26,
        bold: true,
      }),
    ],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 40, after: 420 },
    children: [
      new TextRun({
        text: "Website triển khai thực tế: https://www.shophuongly.id.vn",
        font: FONT,
        size: 24,
        italics: true,
        color: PRIMARY,
      }),
    ],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 300, after: 40 },
    children: [
      new TextRun({
        text: "HÀ NỘI – 2026",
        font: FONT,
        size: 26,
        bold: true,
        color: PRIMARY,
      }),
    ],
  }),
  new Paragraph({ children: [new PageBreak()] }),
];

const frontMatter = [
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 100, after: 200 },
    children: [
      new TextRun({ text: "LỜI CẢM ƠN", font: FONT, size: 32, bold: true, color: PRIMARY }),
    ],
  }),
  p(
    "Trước hết, nhóm chúng em xin gửi lời cảm ơn chân thành tới Ban Giám hiệu Trường Đại học Kinh doanh và Công nghệ Hà Nội cùng các thầy cô Khoa Công nghệ Thông tin đã tạo điều kiện thuận lợi để chúng em được tiếp cận, học tập và vận dụng kiến thức vào dự án thực tế môn học Thương mại điện tử.",
  ),
  p(
    "Đặc biệt, chúng em xin bày tỏ lòng biết ơn sâu sắc tới giảng viên hướng dẫn – Cô Chu Hồng Hải – người đã tận tình giảng dạy, định hướng phương pháp phân tích nghiệp vụ, kiến trúc hệ thống và góp ý sát sao trong suốt quá trình nhóm xây dựng nền tảng Hương Ly · Tiệm Hoa Phố Cổ.",
  ),
  p(
    "Thông qua đồ án này, nhóm đã trực tiếp triển khai trọn vẹn một hệ thống thương mại điện tử hiện đại từ khâu nghiên cứu thị trường, thiết kế 29 bảng cơ sở dữ liệu PostgreSQL, phân quyền 6 vai trò nhân sự, tích hợp xác thực đa kênh Firebase/Email 2FA, thanh toán VietQR động, trợ lý AI đa kênh (Web Gemini – Zalo Bot – Telegram Bot) cho tới theo dõi GPS shipper theo thời gian thực và đưa lên tên miền thật https://www.shophuongly.id.vn.",
  ),
  p(
    "Dù đã nỗ lực tối đa và kiểm thử tự động trên 76 kịch bản kỹ thuật, báo cáo và sản phẩm khó tránh khỏi những điểm có thể hoàn thiện thêm. Nhóm rất mong nhận được những ý kiến đánh giá quý báu từ cô và hội đồng để hệ thống ngày càng chỉn chu hơn.",
  ),
  p("Chúng em xin chân thành cảm ơn!", { align: AlignmentType.RIGHT, bold: true }),

  new Paragraph({ children: [new PageBreak()] }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 100, after: 200 },
    children: [
      new TextRun({
        text: "DANH SÁCH THÀNH VIÊN VÀ PHÂN CÔNG NHIỆM VỤ",
        font: FONT,
        size: 30,
        bold: true,
        color: PRIMARY,
      }),
    ],
  }),
  p(
    "Lưu ý: Cột Mã sinh viên (MSSV) được để sẵn dạng [Điền MSSV] để các thành viên cập nhật chính xác trước khi xuất bản nộp.",
    { italic: true, size: 23, color: "555555" },
  ),
  makeTable(
    ["STT", "Họ và tên", "MSSV", "Vai trò", "Phân công công việc chính", "Tỷ lệ"],
    [
      [
        "1",
        "Vũ Tiến Đạt",
        "[Điền MSSV]",
        "Trưởng nhóm, Kiến trúc sư hệ thống & Lập trình Full-Stack chính",
        "Thiết kế kiến trúc Next.js 16 + Supabase PostgreSQL, phân quyền RBAC 6 vai trò, kịch bản xác thực C2 (Firebase SMS OTP, Email 2FA), AI Gemini Function Calling, Zalo Bot 3 chế độ + Telegram Alert, GPS realtime, triển khai Vercel & tên miền.",
        "30%",
      ],
      [
        "2",
        "Nguyễn Duy Đăng",
        "[Điền MSSV]",
        "Thành viên kỹ thuật (Backend & Thanh toán)",
        "Xây dựng các API đơn hàng 8 bước, adapter thanh toán VietQR/PayOS/VNPAY/MoMo/SePay, đối soát giao dịch, hóa đơn điện tử và dịch vụ email 2 luồng đa nhà cung cấp.",
        "20%",
      ],
      [
        "3",
        "Nguyễn Xuân Quyết",
        "[Điền MSSV]",
        "Thành viên kỹ thuật (CSDL & Kho vận)",
        "Thiết kế schema Drizzle ORM (29 bảng), quản lý lô hoa tươi (floral_batches), hao hụt tồn kho, địa bàn giao hoa (delivery_zones) và giao diện điều phối Shipper.",
        "20%",
      ],
      [
        "4",
        "Dương Đức Tần",
        "[Điền MSSV]",
        "Thành viên Giao diện & Trải nghiệm (UI/UX & SEO)",
        "Xây dựng giao diện Phố Cổ Hà Nội, cửa hàng theo 4 mùa & tầng hương, Từ điển ý nghĩa hoa, thiệp viết tay giấy dó, tối ưu mobile 360px–430px và SEO kỹ thuật.",
        "15%",
      ],
      [
        "5",
        "Dương Quý Công",
        "[Điền MSSV]",
        "Kiểm thử & Hoàn thiện tài liệu",
        "Xây dựng bộ kiểm thử tự động Vitest (76 test cases), kiểm thử hồi quy luồng đặt hàng, phân quyền, bảo mật audit log và tổng hợp hoàn thiện báo cáo dự án.",
        "15%",
      ],
    ],
    [7, 19, 13, 18, 35, 8],
  ),

  new Paragraph({ children: [new PageBreak()] }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 100, after: 140 },
    children: [
      new TextRun({ text: "MỤC LỤC BÁO CÁO", font: FONT, size: 30, bold: true, color: PRIMARY }),
    ],
  }),
  p(
    "Hướng dẫn trong Microsoft Word: Đặt con trỏ vào vùng trống bên dưới → vào tab References → Table of Contents → chọn Automatic Table để Word tự động cập nhật số trang chính xác theo cấu hình máy in của bạn trước khi xuất nộp.",
    { italic: true, size: 22, color: "555555" },
  ),
  makeTable(
    ["Phần / Chương", "Nội dung chính"],
    [
      [
        "Phần mở đầu",
        "Lời cảm ơn; Phân công thành viên; Danh mục thuật ngữ viết tắt; Lý do, Mục tiêu, Phạm vi & Phương pháp thực hiện",
      ],
      [
        "Chương 1",
        "Tổng quan đề tài và Mô hình kinh doanh (Hương Ly · Tiệm Hoa Phố Cổ, B2C, BMC 9 ô, Mô hình doanh thu, 12 Quy tắc nghiệp vụ BR01–BR12)",
      ],
      [
        "Chương 2",
        "Nghiên cứu thị trường và Khách hàng (Đối chiếu 3 đối thủ ngành hoa, 2 Persona, Định vị khác biệt, Hành trình khách hàng, Chiến lược tiếp cận)",
      ],
      [
        "Chương 3",
        "Phân tích hệ thống (6 tác nhân, Use Case tổng quát, 16 Use Case chi tiết, Quy trình 8 bước, Luồng GPS & Handover, Đặc tả UC trọng tâm, Ma trận RBAC 6 vai trò)",
      ],
      [
        "Chương 4",
        "Thiết kế hệ thống (Kiến trúc Next.js 16/Drizzle/Supabase, Triển khai Vercel, 29 bảng PostgreSQL & Quan hệ khóa ngoại, Sơ đồ Tuần tự/Trạng thái, API Route Map, Bảo mật C2 & Dữ liệu cá nhân)",
      ],
      [
        "Chương 5",
        "Xây dựng, Tích hợp nâng cao & Kiểm thử (Stack công nghệ, Hệ sinh thái AI Gemini + Zalo Bot 3 chế độ + Telegram Bot, GPS Realtime Google Maps/Leaflet, Email 2 luồng, Ma trận truy vết, Kết quả 76/76 Test Vitest & Đối chiếu ảnh thật)",
      ],
      [
        "Chương 6",
        "Triển khai Production & Kế hoạch kinh doanh (Cấu hình Production shophuongly.id.vn, Dự toán điểm hòa vốn, Chiến lược SEO On-page/Technical SEO, Đo lường GA4 & Search Console)",
      ],
      [
        "Kết luận",
        "Kết quả đạt được, Điểm nổi bật so với mô hình truyền thống, Hạn chế & Hướng phát triển",
      ],
      [
        "Phụ lục ảnh",
        "Bảng tổng hợp danh mục toàn bộ khung ảnh cần chèn kèm nguồn lấy & thao tác chụp chi tiết",
      ],
    ],
    [22, 78],
  ),

  h2("DANH MỤC TỪ VIẾT TẮT"),
  makeTable(
    ["Từ viết tắt", "Ý nghĩa đầy đủ"],
    [
      [
        "TMĐT / B2C",
        "Thương mại điện tử / Business to Consumer (Bán lẻ trực tiếp tới người tiêu dùng)",
      ],
      ["BMC", "Business Model Canvas – Mô hình khung kinh doanh 9 thành phần"],
      [
        "UC / BR / NFR",
        "Use Case / Business Rule (Quy tắc nghiệp vụ) / Non-Functional Requirement",
      ],
      ["SCR / TC", "Screen (Màn hình giao diện) / Test Case (Kịch bản kiểm thử)"],
      ["RBAC", "Role-Based Access Control – Kiểm soát truy cập theo vai trò nhân sự"],
      ["2FA / OTP", "Two-Factor Authentication (Xác thực 2 lớp) / One-Time Password"],
      ["ERD / PK / FK", "Entity Relationship Diagram / Khóa chính / Khóa ngoại"],
      ["ORM", "Object-Relational Mapping (Dự án sử dụng Drizzle ORM kết hợp node-postgres Pool)"],
      ["VietQR / NAPAS", "Chuẩn mã QR thanh toán liên ngân hàng EMVCo CRC16 tại Việt Nam"],
      ["GPS", "Global Positioning System – Định vị tọa độ giao hàng theo thời gian thực"],
      ["OA / ZNS", "Zalo Official Account / Zalo Notification Service"],
      ["GA4 / SEO", "Google Analytics 4 / Search Engine Optimization"],
      ["CSRF / XSS / SQLi", "Các lỗ hổng bảo mật web phổ biến và cơ chế phòng chống"],
    ],
    [24, 76],
  ),

  new Paragraph({ children: [new PageBreak()] }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 100, after: 180 },
    children: [new TextRun({ text: "MỞ ĐẦU", font: FONT, size: 32, bold: true, color: PRIMARY })],
  }),
  h2("1. Lý do chọn đề tài"),
  p(
    "Trong lĩnh vực bán lẻ hoa tươi, khác biệt lớn nhất so với hàng điện tử hay thời trang nằm ở tính thời vụ, hạn sử dụng ngắn của nguyên liệu (hoa cắt cành dễ héo trong 48–72 giờ), yêu cầu cá nhân hóa cao (lời chúc viết tay trên thiệp, phối màu theo dịp tặng) và áp lực giao hàng đúng khung giờ hỏa tốc. Các website giới thiệu sản phẩm đơn thuần không giải quyết được bài toán kiểm soát tồn kho theo lô hoa, phối hợp giữa thợ cắm hoa – tư vấn – thủ kho – tài xế giao hàng, cũng như nhu cầu theo dõi trực tiếp xem bó hoa của mình đang được cắm hay đang giao tới đâu.",
  ),
  p(
    "Xuất phát từ thực tiễn đó, nhóm lựa chọn đề tài “Xây dựng nền tảng thương mại điện tử kinh doanh hoa tươi – Hương Ly · Tiệm Hoa Phố Cổ”, ứng dụng kiến trúc web full-stack hiện đại kết hợp trí tuệ nhân tạo, tự động hóa đa kênh và định vị giao vận thời gian thực.",
  ),
  h2("2. Mục tiêu đề tài"),
  bullet(
    "Số hóa toàn diện chuỗi giá trị tiệm hoa B2C",
    "Từ trang cửa hàng theo 4 mùa & tầng hương, đặt bó hoa thiết kế riêng, viết thiệp thủ công giấy dó đến thanh toán trực tuyến VietQR/PayOS/VNPAY và hóa đơn điện tử có chữ ký xác thực.",
  ),
  bullet(
    "Phân quyền nhân sự chuyên nghiệp (RBAC 6 vai trò)",
    "Tách biệt rõ quyền hạn và màn hình làm việc cho Chủ sáng lập (super_admin), Quản lý (manager), Tư vấn bán hàng (sales), Thủ kho hoa (warehouse), Shipper (shipper) và Khách hàng (customer).",
  ),
  bullet(
    "Bảo mật xác thực Kịch bản C2",
    "Áp dụng Firebase SMS OTP + Email OTP độc lập có giới hạn tài nguyên theo ngày, chặn tuyệt đối tài khoản nội bộ ở luồng OTP nhanh và bắt buộc xác thực 2 lớp (2FA) cho tài khoản Chủ sáng lập.",
  ),
  bullet(
    "Trợ lý AI & Tự động hóa đa kênh",
    "Tích hợp Gemini AI Function Calling trả về thẻ sản phẩm thật ngay trong khung chat web, kết nối Zalo Bot 3 chế độ có cơ chế bàn giao người thật (Human Handover) và Telegram Bot bắn cảnh báo nội bộ tức thời.",
  ),
  bullet(
    "Theo dõi hành trình giao hoa GPS realtime",
    "Cho phép tài xế phát tọa độ GPS trực tiếp từ thiết bị di động lên máy chủ và hiển thị vị trí di chuyển trên Google Maps / OpenStreetMap tại trang tra cứu của khách hàng.",
  ),
  h2("3. Phạm vi dự án"),
  p(
    "Trong phạm vi: Website bán lẻ hoa tươi, lẵng hoa chúc mừng, hoa cưới/xe hoa, hoa khô và phụ kiện tại khu vực Hà Nội; hỗ trợ đầy đủ tài khoản khách hàng & 6 vai trò quản trị; thanh toán COD, VietQR EMVCo chuẩn NAPAS cùng các adapter PayOS/VNPAY/MoMo/SePay; quản lý lô hoa tươi & hao hụt; theo dõi GPS tài xế; trợ lý Web AI + Zalo Bot + Telegram Bot; nhắc dịp quan trọng qua lịch cronjob và triển khai HTTPS công khai tại https://www.shophuongly.id.vn.",
  ),
  p(
    "Ngoài phạm vi giai đoạn 1: Ứng dụng di động native iOS/Android riêng (hiện đã tối ưu Web Mobile Responsive chuẩn 360px–430px cho khách hàng và Shipper) và kết nối trực tiếp API đơn vị vận chuyển thứ ba do tiệm vận hành đội ngũ giao hoa hỏa tốc nội bộ để bảo toàn chất lượng cánh hoa.",
  ),
  h2("4. Phương pháp thực hiện"),
  bullet(
    "Phân tích nghiệp vụ",
    "Áp dụng mô hình Business Model Canvas (BMC), đối chiếu 3 đối thủ ngành hoa tươi (Dalat Hasfarm, Hoa Yêu Thương, Liti Florist), xây dựng Persona, 12 quy tắc nghiệp vụ (BR01–BR12) và 16 Use Case.",
  ),
  bullet(
    "Thiết kế hệ thống",
    "Mô hình hóa CSDL 29 bảng trên PostgreSQL bằng Drizzle ORM, thiết kế biểu đồ Use Case, Tuần tự, Trạng thái 8 bước và kiến trúc dịch vụ tách lớp.",
  ),
  bullet(
    "Xây dựng & Kiểm thử",
    "Lập trình TypeScript chặt chẽ trên Next.js 16 App Router, kiểm thử tự động 76 kịch bản qua Vitest, kiểm tra tĩnh ESLint và đóng gói build Webpack chạy thật trên Vercel Production.",
  ),
];

const chapter1 = [
  chapterTitle("CHƯƠNG 1. TỔNG QUAN ĐỀ TÀI VÀ MÔ HÌNH KINH DOANH"),
  h2("1.1. Giới thiệu sản phẩm Hương Ly · Tiệm Hoa Phố Cổ"),
  p(
    "Hương Ly · Tiệm Hoa Phố Cổ (địa chỉ tại 17 phố Ngũ Nhạc, Vĩnh Hưng, Hoàng Mai, Hà Nội) là nền tảng thương mại điện tử chuyên biệt cho ngành hoa tươi nghệ thuật. Khác với các trang bán hàng rập khuôn, hệ thống mang bản sắc thị giác Phố Cổ Hà Nội (bảng màu xanh rêu #24402F, giấy dó #EDE4D0, vàng đồng #A9873F, cấu trúc vuông vức không bo tròn công nghiệp), kết hợp giữa chiều sâu văn hóa tặng hoa và quy trình vận hành chuẩn doanh nghiệp.",
  ),
  p(
    "Khách hàng có thể khám phá hoa theo 4 mùa, chọn hoa theo tầng hương (hương nồng nàn, thanh khiết, mộc mạc), tra cứu Từ điển ý nghĩa hoa (/ynghiahoa), tự viết lời chúc lên thiệp giấy dó mô phỏng gấp niêm phong trực quan, đặt bó hoa thiết kế riêng theo ngân sách (/lienhe), thanh toán qua VietQR và theo dõi trực tiếp hành trình Shipper giao hoa theo tọa độ GPS (/tracuu/[code]).",
  ),
  h2("1.2. Loại hình giao dịch"),
  p(
    "Mô hình giao dịch của hệ thống là B2C (Business-to-Consumer) bán lẻ trực tiếp từ cửa hàng tới khách hàng cá nhân và khách hàng doanh nghiệp đặt hoa sự kiện. Toàn bộ tồn kho, định giá, cắm hoa thủ công và điều phối giao hỏa tốc nội bộ đều được vận hành tập trung trên một cơ sở dữ liệu duy nhất.",
  ),
  h2("1.3. Mô hình khung kinh doanh (Business Model Canvas)"),
  tableTitle("Bảng 1.1. Business Model Canvas của Hương Ly · Tiệm Hoa Phố Cổ"),
  makeTable(
    ["Thành phần BMC", "Nội dung triển khai tại Hương Ly"],
    [
      [
        "1. Phân khúc khách hàng",
        "Người trẻ (18–26 tuổi) tặng hoa sinh nhật/hẹn hò cần mẫu tinh tế, gợi ý nhanh theo ngân sách; Dân văn phòng & doanh nghiệp (26–45 tuổi) đặt hoa chúc mừng, khai trương cần hóa đơn chuẩn, giao đúng giờ và theo dõi được lộ trình.",
      ],
      [
        "2. Giá trị cung cấp (Value Proposition)",
        "Hoa cắt sáng sớm từ vườn Đà Lạt & Mê Linh; trải nghiệm chọn hoa theo Tầng hương & Từ điển hoa; Thiệp viết tay giấy dó; Trợ lý AI tư vấn 24/7 theo ngân sách; Giao hoa hỏa tốc nội thành theo dõi GPS trực tiếp; Bảo hành tươi 24h.",
      ],
      [
        "3. Kênh phân phối & truyền thông",
        "Website chính thức https://www.shophuongly.id.vn tối ưu mobile; Trợ lý Zalo & Telegram; Tin hoa (/tinhoa); Nhắc lịch dịp quan trọng qua email tự động; SEO Google Search.",
      ],
      [
        "4. Quan hệ khách hàng",
        "Tài khoản đa phương thức (SMS OTP / Email OTP / Mật khẩu); Hộp thư thông báo khách hàng (/taikhoan); Nhắc dịp kỷ niệm; Bàn giao chat AI sang nhân viên thật tức thời khi cần xử lý khiếu nại.",
      ],
      [
        "5. Dòng doanh thu",
        "Doanh thu bán bó hoa, lẵng chúc mừng, hoa cưới/xe hoa, cành lẻ; Đơn thiết kế riêng theo yêu cầu (Custom Requests); Phụ kiện nến thơm & thiệp thủ công; Phí giao hỏa tốc theo khu vực.",
      ],
      [
        "6. Nguồn lực chính",
        "Đội ngũ nghệ nhân cắm hoa & shipper nội bộ; Nguồn cung vườn hoa Đà Lạt/Nhật Tân; Nền tảng phần mềm Next.js + Supabase; Dữ liệu lô hoa tươi & cấu hình địa bàn giao vận.",
      ],
      [
        "7. Hoạt động chính",
        "Nhập & bảo quản lô hoa lạnh; Thiết kế sản phẩm & cắm đơn theo 8 bước; Điều phối Shipper GPS; Tư vấn AI/Zalo đa kênh; Đối soát thanh toán VietQR & chăm sóc sau bán.",
      ],
      [
        "8. Đối tác chính",
        "Vườn hoa Đà Lạt (Langbiang), Mê Linh/Nhật Tân; Ngân hàng (VietQR/NAPAS, PayOS, VNPAY); Supabase, Vercel, Google Gemini API, Firebase Auth, các cổng Email (Resend, Mailgun, Mailjet, Brevo...).",
      ],
      [
        "9. Cơ cấu chi phí",
        "Giá vốn hoa tươi & tỷ lệ hao hụt tự nhiên (spoilage); Nhân công nghệ nhân & shipper; Bao bì giấy dó/Kraft; Chi phí hạ tầng Cloud, tên miền & phí tin nhắn xác thực vượt ngưỡng miễn phí.",
      ],
    ],
    [28, 72],
  ),

  h2("1.4. Mô hình doanh thu và Kiểm soát tài chính"),
  p(
    "Doanh thu thực nhận của mỗi đơn hàng được máy chủ tính toán độc lập dựa trên công thức: Tổng thanh toán = Tổng tiền hàng (theo đơn giá sản phẩm + phụ phí biến thể lưu tại thời điểm đặt) + Phí giao hàng (theo bảng delivery_zones hoặc miễn phí khi đạt ngưỡng site_settings) − Giảm giá Voucher (vouchers). Hệ thống lưu riêng giá vốn (cost_price) trên từng sản phẩm và giá nhập lô (floral_batches.unit_cost) cùng số lượng hao hụt (spoilage_qty) để tính chính xác biên lợi nhuận gộp thực tế tại mục Báo cáo.",
  ),

  h2("1.5. Hệ thống Quy tắc nghiệp vụ (Business Rules BR01–BR12)"),
  tableTitle("Bảng 1.2. Danh mục 12 quy tắc nghiệp vụ cốt lõi gắn với mã nguồn"),
  makeTable(
    ["Mã", "Quy tắc nghiệp vụ", "Nơi hiện thực trong mã nguồn"],
    [
      [
        "BR01",
        "Snapshot giá & biến thể: Đơn hàng lưu cố định tên, đơn giá và nhãn biến thể tại thời điểm đặt; thay đổi giá về sau không làm sai lệch đơn cũ.",
        "src/db/store.ts (createOrder), bảng order_items",
      ],
      [
        "BR02",
        "Tính toán phía máy chủ: Máy chủ tự tra giá DB, phụ phí biến thể, phí ship theo địa bàn và điều kiện voucher; không tin số tiền gửi từ trình duyệt.",
        "src/app/api/orders/route.ts, src/db/store.ts",
      ],
      [
        "BR03",
        "Điều kiện Voucher: Mã giảm giá chỉ hợp lệ khi isActive = true, trong khoảng startsAt–endsAt, đạt minOrderAmount, còn usageLimit và không vượt quá giảm tối đa maxDiscountAmount.",
        "src/app/api/vouchers/validate/route.ts, store.ts",
      ],
      [
        "BR04",
        "Chống âm kho & giữ tồn: Kiểm tra tồn kho trước khi tạo đơn; cập nhật trừ tồn nguyên tử trong luồng xử lý và ghi nhận nhật ký kho.",
        "src/db/store.ts, inventory_movements",
      ],
      [
        "BR05",
        "Vòng đời đơn 8 trạng thái chuẩn: pending → confirmed → preparing → ready_to_ship → shipping → delivered; hủy (cancelled) hoặc hoàn tiền (refund_requested → refunded) theo quy trình kiểm soát và ghi lịch sử bất biến.",
        "order_status_history, AdminCommerceViews.tsx",
      ],
      [
        "BR06",
        "Khấu hao lô hoa tươi: Quản lý hạn bảo quản từng lô hoa (floral_batches); ghi nhận hao hụt (spoilage) làm giảm remainingQty và ghi log kho.",
        "src/app/api/admin/inventory/route.ts",
      ],
      [
        "BR07",
        "Chính sách Kịch bản C2 cho Đăng nhập: Tab OTP Nhanh CHỈ dành cho Khách hàng; tài khoản nội bộ (role ≠ customer) bị chặn HTTP 403, không trừ quota và buộc đăng nhập tại tab Mật khẩu.",
        "auth-otp.service.ts (checkQuickOtpPolicyForTarget)",
      ],
      [
        "BR08",
        "Xác thực 2 lớp (2FA) Chủ sáng lập: Tài khoản super_admin đăng nhập đúng mật khẩu phải hoàn tất thêm bước nhập mã OTP 6 số gửi về email thông qua challengeToken ký JWT hạn 10 phút.",
        "src/lib/auth.ts, /api/auth/login & verify-2fa",
      ],
      [
        "BR09",
        "Bảo vệ hạn mức OTP ngày: Lưu bộ đếm gửi thực tế vào bảng email_daily_usage (mặc định tối đa 10 SMS/ngày và 100 Email OTP/ngày); hiển thị công khai số lượt còn lại.",
        "src/lib/services/auth-otp.service.ts",
      ],
      [
        "BR10",
        "Phân luồng Email & Failover 2 lớp: Tách biệt hoàn toàn provider gửi email Đơn hàng và email OTP; tự động chuyển nhà cung cấp kế tiếp khi hết hạn mức hoặc lỗi HTTP.",
        "src/lib/services/email.service.ts",
      ],
      [
        "BR11",
        "Human Handover Chatbot thông minh: Khi chủ tiệm nhắn tay trên Zalo (isSelf = true) hoặc gặp từ khóa nhạy cảm, bot tự động chuyển sang MANUAL (tắt 30 phút) và bắn cảnh báo Telegram + Zalo.",
        "zalo-bot.service.ts, contact-notify.service.ts",
      ],
      [
        "BR12",
        "Nhật ký kiểm toán bất biến (Append-Only): Mọi thao tác quản trị ghi vào audit_logs với beforeData/afterData; API chặn tuyệt đối sửa/xóa (HTTP 405 Method Not Allowed).",
        "audit-log.service.ts, /api/admin/audit-logs",
      ],
    ],
    [9, 57, 34],
  ),
];

const chapter2 = [
  chapterTitle("CHƯƠNG 2. NGHIÊN CỨU THỊ TRƯỜNG VÀ KHÁCH HÀNG"),
  h2("2.1. Phân tích đối thủ cạnh tranh trong ngành hoa tươi trực tuyến"),
  p(
    "Nhóm tiến hành khảo sát trực tiếp mô hình vận hành công khai trên website của ba thương hiệu tiêu biểu tại Việt Nam (đối chiếu tháng 11–12/2026) để xác định khoảng trống trải nghiệm mà Hương Ly có thể tạo lợi thế cạnh tranh rõ rệt.",
  ),
  tableTitle("Bảng 2.1. So sánh ba đối thủ tham khảo trên thị trường hoa tươi Việt Nam"),
  makeTable(
    ["Đối thủ", "Điểm mạnh công bố", "Hạn chế / Khoảng trống", "Cơ hội khác biệt hóa của Hương Ly"],
    [
      [
        "Dalat Hasfarm (dalathasfarm.com)",
        "Thương hiệu mạnh về nguồn gốc hoa sạch Đà Lạt, danh mục hoa cắt cành và hoa chậu đa dạng, độ tin cậy cao.",
        "Giao diện mang tính siêu thị công nghiệp; thiếu cá nhân hóa lời chúc thiệp thủ công và tư vấn AI hội thoại.",
        "Giữ chất lượng nguồn Đà Lạt nhưng kể câu chuyện nghệ thuật Phố Cổ, thiệp giấy dó và AI tư vấn chọn hoa theo ngân sách.",
      ],
      [
        "Hoa Yêu Thương (hoayeuthuong.com)",
        "Phủ rộng nhiều tỉnh thành, nhiều mẫu lẵng chúc mừng doanh nghiệp và dịch vụ điện hoa lâu năm.",
        "Giao diện nhiều banner dày đặc; quy trình theo dõi đơn dừng ở trạng thái chữ, khách chưa xem được vị trí người giao.",
        "Bổ sung theo dõi GPS tài xế trực tiếp trên bản đồ Google Maps/OpenStreetMap và bộ lọc theo Tầng hương dễ chọn.",
      ],
      [
        "Liti Florist (litiflorist.com)",
        "Phong cách bó hoa hiện đại, thẩm mỹ cao, tệp khách hàng thành thị sẵn sàng chi trả mức giá trung – cao cấp.",
        "Chủ yếu thiên về đặt qua form/fanpage thủ công; thiếu hệ thống tự động tra cứu đơn qua Zalo Bot & nhắc dịp tự động.",
        "Tự động hóa trọn vẹn từ đặt hoa thiết kế riêng, tra cứu Zalo Bot, cảnh báo Telegram đến nhắc dịp kỷ niệm định kỳ.",
      ],
    ],
    [18, 28, 26, 28],
  ),

  h2("2.2. Chân dung khách hàng mục tiêu (Persona)"),
  tableTitle("Bảng 2.2. Hai nhóm chân dung khách hàng trọng tâm"),
  makeTable(
    [
      "Thuộc tính",
      "Persona 1: Minh Hằng (Người mua tặng dịp lễ)",
      "Persona 2: Hoàng Anh (Nhân sự/Quản lý đặt hoa doanh nghiệp)",
    ],
    [
      [
        "Độ tuổi & Nghề nghiệp",
        "20–27 tuổi, sinh viên năm cuối hoặc nhân viên văn phòng trẻ tại Hà Nội.",
        "28–42 tuổi, trưởng phòng hành chính hoặc chủ doanh nghiệp vừa và nhỏ.",
      ],
      [
        "Hành vi & Thói quen",
        "Thường lướt web trên điện thoại 360px–430px; hay phân vân chưa biết loài hoa nào hợp ý người nhận và vừa túi tiền.",
        "Ít thời gian gọi điện hỏi mẫu; đặt đơn giá trị cao (lẵng khai trương, hoa sự kiện) vào khung giờ gấp.",
      ],
      [
        "Nỗi đau (Pain points)",
        "Sợ chọn sai ý nghĩa hoa, ngại đợi nhân viên rep tin nhắn lâu vào ngày lễ, lo shipper giao muộn giờ.",
        "Khó theo dõi tiến độ cắm & di chuyển của đơn gấp; cần hóa đơn minh bạch và thanh toán VietQR nhanh.",
      ],
      [
        "Tính năng Hương Ly đáp ứng",
        "Chatbot AI gợi ý kèm Product Card thêm giỏ ngay; Từ điển ý nghĩa hoa; Thiệp viết tay giấy dó; Đăng nhập SMS/Email OTP nhanh.",
        "Đặt hoa thiết kế riêng (/lienhe); Thanh toán VietQR quét 1 chạm; Bản đồ GPS Shipper realtime tại /tracuu/[code]; In hóa đơn chuẩn.",
      ],
    ],
    [22, 39, 39],
  ),

  h2("2.3. Định vị thương hiệu & Giá trị cốt lõi"),
  p(
    "Hương Ly · Tiệm Hoa Phố Cổ định vị là “Tiệm hoa nghệ thuật kết hợp công nghệ vận hành minh bạch tại Hà Nội”: giữ trọn nét tinh tế thủ công của từng bó hoa gói giấy dó, đồng thời trao cho khách hàng quyền chủ động tối đa qua AI tư vấn trung thực dữ liệu tồn kho, xác nhận đơn tức thời qua Email/Zalo và theo dõi tọa độ Shipper theo từng phút trên bản đồ.",
  ),

  h2("2.4. Hành trình khách hàng gắn với chức năng thật của hệ thống"),
  tableTitle("Bảng 2.3. Bản đồ hành trình khách hàng (Customer Journey Mapping)"),
  makeTable(
    [
      "Giai đoạn",
      "Điểm chạm",
      "Chức năng & File hệ thống đáp ứng",
      "Giải pháp giảm rủi ro rớt đơn",
    ],
    [
      [
        "1. Nhận biết & Khám phá",
        "Trang chủ 4 mùa, Bộ sưu tập Tầng hương, Từ điển hoa",
        "page.tsx, HomeShowcase.tsx, /ynghiahoa, /tinhoa",
        "Tối ưu ảnh tĩnh nội bộ từ src/assets, tải nhanh, không phụ thuộc CDN ngoài.",
      ],
      [
        "2. Cân nhắc & Tư vấn",
        "Bộ lọc Cửa hàng, Trợ lý AI Web & Zalo Bot",
        "/cuahang, FloatingChatWidget.tsx, chat-assistant.service.ts",
        "AI trả ngay thẻ sản phẩm thật từ DB kèm nút Thêm vào giỏ và báo giá giao theo quận.",
      ],
      [
        "3. Cá nhân hóa & Đặt hàng",
        "Chọn biến thể, Xưởng thiệp giấy dó, Đặt hoa riêng",
        "/sanpham/[slug], HandcraftStudio.tsx, /thanh-toan",
        "Hỗ trợ đăng nhập 1 chạm OTP SMS/Email cho khách; kiểm tra tồn & voucher phía máy chủ.",
      ],
      [
        "4. Thanh toán",
        "COD hoặc quét VietQR động / cổng thanh toán",
        "payment.service.ts, /api/payments/*, trang /thanh-toan",
        "Tạo mã QR EMVCo CRC16 có sẵn số tiền & nội dung HL + mã đơn, tránh nhập sai.",
      ],
      [
        "5. Theo dõi giao nhận",
        "Trang Tra cứu hành trình & Bản đồ GPS Shipper",
        "/tracuu/[code], DeliveryTrackingMap.tsx, LeafletRouteMap.tsx",
        "Tự làm mới 12 giây/lần, hiển thị ghim tiệm 17 Ngũ Nhạc và vị trí Shipper realtime.",
      ],
      [
        "6. Hậu mãi & Quay lại",
        "Đánh giá có ảnh/video, Hộp thư, Nhắc dịp",
        "/taikhoan, /api/reviews, /api/reminders",
        "Nhắc lịch tặng hoa trước ngày kỷ niệm mà khách không cần tạo tài khoản trước.",
      ],
    ],
    [16, 22, 32, 30],
  ),

  h2("2.5. Chiến lược tiếp cận và giữ chân khách hàng"),
  bullet(
    "Thu hút tự nhiên (Organic & Content)",
    "Xây dựng chuyên mục Tin hoa (/tinhoa) và Từ điển hoa (/ynghiahoa) với cấu trúc metadata chuẩn SEO từng bài viết, tăng lượt truy cập từ tìm kiếm ý nghĩa các loài hoa.",
  ),
  bullet(
    "Chuyển đổi nhanh bằng AI hội thoại",
    "Khách hỏi theo dịp (20/10, khai trương, sinh nhật) hoặc ngân sách sẽ nhận ngay sản phẩm phù hợp để bấm mua trong 1 chạm.",
  ),
  bullet(
    "Giữ chân bằng Nhắc dịp & Hộp thư",
    "Khách đăng ký nhắc ngày kỷ niệm ngay tại trang chủ; hệ thống lưu bảng occasion_reminders và tự động gửi email nhắc trước dịp qua cronjob.",
  ),
];

const chapter3 = [
  chapterTitle("CHƯƠNG 3. PHÂN TÍCH HỆ THỐNG"),
  h2("3.1. Xác định các Tác nhân (Actors)"),
  tableTitle("Bảng 3.1. Danh sách tác nhân của hệ thống Hương Ly"),
  makeTable(
    ["Tác nhân", "Phân loại", "Vai trò & Quyền hạn chính"],
    [
      [
        "Khách vãng lai (Guest)",
        "Người dùng ngoài",
        "Duyệt hoa, xem từ điển hoa, thử thiệp giấy dó, dùng Chatbot AI, gửi đặt hoa riêng/liên hệ, đăng ký nhắc dịp, tra cứu đơn theo mã.",
      ],
      [
        "Khách hàng thành viên (Customer)",
        "Người dùng đăng ký",
        "Đăng nhập bằng SMS OTP, Email OTP hoặc mật khẩu; quản lý sổ địa chỉ, yêu thích, đơn hàng, hộp thư thông báo và gửi đánh giá.",
      ],
      [
        "Chủ sáng lập (Super Admin)",
        "Nhân sự cấp cao",
        "Toàn quyền cả 19 module quản trị, thay đổi phân quyền RBAC nhân sự; bắt buộc đăng nhập qua Mật khẩu + 2FA Email OTP.",
      ],
      [
        "Quản trị / Quản lý / Sales / Thủ kho",
        "Nhân sự nội bộ",
        "Đăng nhập bắt buộc bằng Mật khẩu tại tab riêng; truy cập đúng tập module được cấp quyền (Đơn hàng, Kho lô hoa, CRM, CMS, Phiên chat...).",
      ],
      [
        "Tài xế giao hoa (Shipper)",
        "Nhân sự giao vận",
        "Nhận chuyến giao, cập nhật trạng thái shipping/delivered, báo sự cố giao hàng và bật phát tọa độ GPS trực tiếp.",
      ],
      [
        "Hệ thống ngoài (External Systems)",
        "Dịch vụ tích hợp",
        "Firebase Auth (SMS OTP), Google Gemini API, Cổng Email (Resend/Mailgun/Mailjet/Brevo), Telegram & Zalo Bot, Google Maps / OpenStreetMap, VietQR/PayOS/VNPAY.",
      ],
    ],
    [24, 20, 56],
  ),

  h2("3.2. Biểu đồ Use Case tổng quát"),
  p(
    "Hệ thống bao gồm 16 Use Case chính (UC01–UC16), phân chia rõ thành nhóm nghiệp vụ Khách hàng (UC01–UC09), nhóm Vận hành & Giao nhận (UC10–UC12) và nhóm Quản trị hệ thống – AI – Báo cáo (UC13–UC16).",
  ),
  ...screenshotSlot({
    code: "Hình 3.1",
    caption: "Hình 3.1. Biểu đồ Use Case tổng quát hệ thống Thương mại điện tử Hương Ly",
    source:
      "Tự vẽ bằng Draw.io (diagrams.net) hoặc PlantUML dựa trên Bảng 3.1 và Bảng 3.2 trong báo cáo.",
    steps:
      "Tạo sơ đồ 6 tác nhân bên trái/phải (Khách vãng lai, Khách hàng, Super Admin, Nhân sự nội bộ, Shipper, Hệ thống ngoài) nối tới 16 hình elip Use Case UC01–UC16 nằm trong khung ranh giới Hệ thống Hương Ly.",
    highlight:
      "Thấy rõ liên kết <<include>> 2FA Email OTP cho Super Admin ở UC01 và tương tác của Shipper tại UC12 (Phát GPS & cập nhật giao vận).",
  }),

  h2("3.3. Danh sách 16 Use Case tổng thể"),
  tableTitle("Bảng 3.2. Danh sách Use Case và trạng thái hoàn thiện trong mã nguồn"),
  makeTable(
    ["Mã", "Tên Use Case", "Tác nhân chính", "Trạng thái trong mã nguồn"],
    [
      [
        "UC01",
        "Đăng ký, Đăng nhập đa kênh (SMS/Email OTP, Mật khẩu + 2FA)",
        "Khách, Nhân sự, Super Admin",
        "Đã hoàn thiện + Kiểm thử (C2)",
      ],
      [
        "UC02",
        "Khám phá cửa hàng 4 mùa, Tầng hương, Từ điển hoa & Tin hoa",
        "Khách vãng lai, Khách hàng",
        "Đã hoàn thiện + Kiểm thử",
      ],
      [
        "UC03",
        "Tương tác thiệp viết tay giấy dó & Chọn biến thể vào giỏ",
        "Khách vãng lai, Khách hàng",
        "Đã hoàn thiện + Kiểm thử",
      ],
      [
        "UC04",
        "Đặt hàng hỏa tốc (Checkout, địa bàn giao hoa, snapshot giá)",
        "Khách hàng, Khách vãng lai",
        "Đã hoàn thiện",
      ],
      ["UC05", "Kiểm tra và áp dụng mã giảm giá (Voucher)", "Khách hàng", "Đã hoàn thiện"],
      [
        "UC06",
        "Thanh toán VietQR động & Adapter đa cổng (PayOS/VNPAY/MoMo)",
        "Khách hàng, Cổng thanh toán",
        "Đã hoàn thiện + Kiểm thử",
      ],
      [
        "UC07",
        "Tra cứu đơn hàng & Theo dõi GPS Shipper trên bản đồ realtime",
        "Khách hàng, Hệ thống bản đồ",
        "Đã hoàn thiện + Kiểm thử",
      ],
      [
        "UC08",
        "Gửi yêu cầu bó hoa thiết kế riêng, Liên hệ & Đăng ký nhắc dịp",
        "Khách hàng, Zalo/Telegram Bot",
        "Đã hoàn thiện + Kiểm thử",
      ],
      [
        "UC09",
        "Trò chuyện với Trợ lý AI Gemini & Thêm sản phẩm từ thẻ chat",
        "Khách hàng, Gemini API",
        "Đã hoàn thiện + Kiểm thử",
      ],
      [
        "UC10",
        "Đánh giá sản phẩm có ảnh/video & Quản lý tài khoản/địa chỉ",
        "Khách hàng",
        "Đã hoàn thiện",
      ],
      [
        "UC11",
        "Xử lý quy trình đơn hàng 8 bước & In hóa đơn có chữ ký số",
        "Admin, Manager, Sales",
        "Đã hoàn thiện + Kiểm thử",
      ],
      [
        "UC12",
        "Điều phối giao nhận & Phát GPS Shipper trực tiếp",
        "Shipper, Manager",
        "Đã hoàn thiện + Kiểm thử",
      ],
      [
        "UC13",
        "Quản lý kho lô hoa tươi (floral_batches) & Ghi nhận hao hụt",
        "Warehouse, Manager, Admin",
        "Đã hoàn thiện",
      ],
      [
        "UC14",
        "Quản lý phiên chat Zalo/Web AI & Bàn giao người thật (Handover)",
        "Sales, Manager, Zalo Bot",
        "Đã hoàn thiện + Kiểm thử",
      ],
      [
        "UC15",
        "Quản lý CMS, Voucher, Địa bàn giao hàng & Đánh giá",
        "Admin, Manager, Sales",
        "Đã hoàn thiện + Kiểm thử",
      ],
      [
        "UC16",
        "Phân quyền RBAC 6 vai trò, Báo cáo doanh thu & Audit Log bất biến",
        "Super Admin, Admin",
        "Đã hoàn thiện + Kiểm thử",
      ],
    ],
    [8, 37, 25, 30],
  ),

  h2("3.4. Các quy trình nghiệp vụ trọng tâm"),
  h3("3.4.1. Quy trình Xác thực Kịch bản C2 và Bảo vệ tài khoản nội bộ"),
  p(
    "1) Người dùng mở trang /dangnhap (mặc định hiển thị tab OTP Nhanh dành cho Khách hàng, kèm số lượt còn lại trong ngày: X/10 SMS và X/100 Email). 2) Khi người dùng nhập SĐT, Email hoặc tên đăng nhập ở tab OTP Nhanh, API /api/auth/otp/send kiểm tra ngay trong PostgreSQL xem chuỗi đó có khớp tài khoản nhân sự/admin (role ≠ customer) hay không. 3) Nếu khớp nhân sự, hệ thống lập tức từ chối bằng HTTP 403, không trừ quota OTP, không gửi SMS/Email và hiện cảnh báo chính sách bảo mật yêu cầu chuyển sang tab Mật khẩu (chỉ phản hồi lại đúng chuỗi người dùng vừa nhập để tránh lộ thông tin nội bộ). 4) Ở tab Mật khẩu, nhân viên đăng nhập 1 bước, riêng tài khoản super_admin được chuyển sang bước 2 nhập mã OTP 6 số gửi qua kênh Email OTP để hoàn tất xác thực 2 lớp.",
  ),
  h3("3.4.2. Quy trình Đặt hàng – Thanh toán VietQR – Vận hành 8 bước – Theo dõi GPS"),
  p(
    "Khách hàng thêm hoa vào giỏ, chọn Tỉnh/Quận/Phường từ bảng delivery_zones để máy chủ tính phí ship chính xác, tạo đơn hàng trạng thái pending và nhận mã VietQR động. Song song đó, hệ thống bắn cảnh báo tức thời về Telegram Bot và Zalo Chủ tiệm. Thợ hoa nhận đơn (confirmed → preparing → ready_to_ship), bàn giao cho Shipper. Shipper đăng nhập bảng điều phối, bấm “Đang đi giao” (shipping) và bật “Phát GPS trực tiếp”; tọa độ lat/lng từ thiết bị di động được gửi định kỳ lên /api/shipper/location, giúp khách hàng mở /tracuu/[orderCode] thấy ngay vị trí Shipper di chuyển trên bản đồ (tự làm mới mỗi 12 giây).",
  ),
  h3("3.4.3. Quy trình Chatbot đa kênh (Web AI – Zalo Bot 3 chế độ – Telegram – Handover)"),
  p(
    "Trên Web, khách trò chuyện với AI Gemini; AI gọi tool search_products tra trực tiếp tồn kho và giá thật rồi trả kèm Product Card để khách bấm mua ngay. Trên Zalo, webhook /api/zalo/webhook tiếp nhận tin nhắn theo chế độ ACTIVE_ZALO_MODE (cach_1 Zalo Bot Creator / cach_2 OpenClaw-zca-js / cach_3 Zalo OA). Nếu phát hiện từ khóa nhạy cảm (“đổi trả”, “héo”, “khiếu nại”, “gặp nhân viên”) hoặc chủ tiệm tự trả lời tay (isSelf = true) hay gõ /pause, phiên chat trong bảng chat_sessions chuyển sang MANUAL (tắt bot 30 phút) và bắn ngay thông báo kèm ngữ cảnh 6 câu gần nhất về Telegram & Zalo 0964851720 để người thật tiếp quản.",
  ),
  ...screenshotSlot({
    code: "Hình 3.2",
    caption:
      "Hình 3.2. Biểu đồ hoạt động (Activity Diagram) luồng Đặt hàng, Thanh toán VietQR và Theo dõi GPS",
    source:
      "Tự vẽ bằng Draw.io theo 3 làn bơi (Khách hàng – Hệ thống Next.js/PostgreSQL – Shipper & Cổng thông báo Telegram/Zalo).",
    steps:
      "Vẽ các bước từ Giỏ hàng → Kiểm tra tồn & Voucher trên Server → Tạo đơn & VietQR → Bắn alert Telegram/Zalo → Shipper bật GPS → Khách hàng xem bản đồ realtime.",
    highlight:
      "Thể hiện rõ điểm rẽ nhánh kiểm tra tồn kho ở server và vòng lặp polling cập nhật tọa độ GPS.",
  }),

  h2("3.5. Đặc tả các Use Case trọng tâm"),
  tableTitle("Bảng 3.3. Đặc tả UC01 – Đăng nhập đa kênh Kịch bản C2 & 2FA Super Admin"),
  makeTable(
    ["Mục", "Nội dung đặc tả"],
    [
      ["Mã & Tên", "UC01 – Đăng nhập đa kênh (SMS OTP, Email OTP, Mật khẩu & 2FA Super Admin)"],
      [
        "Tác nhân",
        "Khách hàng, Nhân sự nội bộ (5 vai trò), Chủ sáng lập (Super Admin), Firebase Auth",
      ],
      [
        "Tiền điều kiện",
        "Người dùng truy cập /dangnhap; bộ đếm email_daily_usage được khởi tạo cho ngày hiện tại.",
      ],
      [
        "Hậu điều kiện",
        "Phiên đăng nhập được cấp cookie HttpOnly hl_session (JWT HMAC-SHA256) và ghi nhận lastLoginAt.",
      ],
      [
        "Luồng chính",
        "1. Khách chọn SMS OTP hoặc Email OTP tại tab OTP Nhanh -> Firebase hoặc Email Service xác thực -> Cấp phiên.\n2. Nhân sự chuyển sang tab Mật khẩu -> Nhập tài khoản/mật khẩu -> Vào trang làm việc theo RBAC.\n3. Super Admin nhập đúng mật khẩu -> Server trả challengeToken (10 phút) & gửi OTP 6 số về email -> Super Admin xác thực bước 2 tại /api/auth/login/verify-2fa -> Cấp phiên.",
      ],
      [
        "Luồng ngoại lệ",
        "• Nhập định danh nhân sự/admin ở tab OTP Nhanh -> Trả HTTP 403 cảnh báo chính sách, không trừ quota ngày.\n• Vượt ngưỡng 10 SMS/ngày hoặc 100 Email OTP/ngày -> Thông báo hết lượt và gợi ý chuyển kênh.",
      ],
      [
        "Quy tắc & Màn hình",
        "BR07, BR08, BR09 | Màn hình /dangnhap | API: /api/auth/otp/send, /api/auth/otp/verify, /api/auth/login, /api/auth/login/verify-2fa",
      ],
    ],
    [22, 78],
  ),

  tableTitle("Bảng 3.4. Đặc tả UC07 & UC12 – Điều phối Shipper & Theo dõi GPS thời gian thực"),
  makeTable(
    ["Mục", "Nội dung đặc tả"],
    [
      ["Mã & Tên", "UC07 & UC12 – Phát tọa độ GPS từ Shipper và Theo dõi bản đồ giao hoa realtime"],
      ["Tác nhân", "Shipper (Nhân viên giao hàng), Khách hàng, Google Maps / OpenStreetMap"],
      [
        "Tiền điều kiện",
        "Đơn hàng tồn tại trong bảng orders; tài khoản phát GPS phải có quyền shipping (shipper/manager/admin).",
      ],
      [
        "Hậu điều kiện",
        "Tọa độ shipperLat, shipperLng và mốc shipperLocationUpdatedAt được cập nhật liên tục trên DB và bản đồ khách.",
      ],
      [
        "Luồng chính",
        "1. Shipper đăng nhập /admin (chế độ Giao vận tối giản cho di động) -> Bấm 'Đang đi giao' và 'Bật chia sẻ GPS trực tiếp'.\n2. Trình duyệt kích hoạt navigator.geolocation.watchPosition -> Gửi tọa độ về POST /api/shipper/location.\n3. Khách hàng mở /tracuu/[orderCode] -> Giao diện tự động gọi GET /api/orders/track mỗi 12 giây.\n4. Component DeliveryTrackingMap hiển thị điểm xuất phát 17 Ngũ Nhạc, ghim Shipper, đường nối và nút Mở Google Maps.",
      ],
      [
        "Luồng ngoại lệ",
        "• Chưa có hoặc hết hạn NEXT_PUBLIC_GOOGLE_MAPS_API_KEY -> Hệ thống tự động fallback mượt sang bản đồ OpenStreetMap (Leaflet) không gây lỗi trắng màn hình.",
      ],
      [
        "Quy tắc & File code",
        "BR05 | src/app/api/shipper/location/route.ts, src/components/shop/DeliveryTrackingMap.tsx, LeafletRouteMap.tsx",
      ],
    ],
    [22, 78],
  ),

  tableTitle("Bảng 3.5. Đặc tả UC09 & UC14 – Trợ lý AI Gemini, Zalo Bot 3 chế độ & Telegram Alert"),
  makeTable(
    ["Mục", "Nội dung đặc tả"],
    [
      [
        "Mã & Tên",
        "UC09 & UC14 – Tư vấn AI đa kênh, Zalo Bot 3 chế độ, Telegram Bot & Human Handover",
      ],
      ["Tác nhân", "Khách hàng, Chủ tiệm / Sales, Google Gemini API, Zalo Bot, Telegram Bot"],
      [
        "Luồng chính",
        "1. Trên Web: Khách nhắn tại FloatingChatWidget -> POST /api/chat -> Gemini (gemini-3.5-flash-lite) gọi tool search_products / check_order_status / calculate_shipping -> Trả lời kèm Product Card (tối đa 4 thẻ bấm thêm giỏ trực tiếp).\n2. Khi có đơn mới / đặt riêng / khiếu nại: contact-notify.service.ts bắn song song về Telegram Bot API và Zalo Chủ tiệm.\n3. Trên Zalo: /api/zalo/webhook chạy tự động tra đơn HL..., địa chỉ, giờ mở cửa; hỗ trợ lệnh /pause, /resume và tự tắt bot 30 phút khi chủ tiệm nhắn tay.",
      ],
      [
        "Luồng ngoại lệ",
        "• Mất kết nối hoặc chưa cấu hình GEMINI_API_KEY -> Hệ thống chuyển sang chế độ catalog_advisor vẫn lọc đúng sản phẩm thật từ PostgreSQL để trả thẻ sản phẩm, tuyệt đối không bịa số liệu.",
      ],
      [
        "Quy tắc & File code",
        "BR11 | chat-assistant.service.ts, zalo-bot.service.ts, contact-notify.service.ts, FloatingChatWidget.tsx",
      ],
    ],
    [22, 78],
  ),

  h2("3.6. Ma trận phân quyền vai trò × chức năng (RBAC Matrix)"),
  p(
    "Phân quyền được kiểm soát chặt chẽ tại tầng Server API thông qua module src/lib/rbac.ts trên 19 khóa module quản trị, kết hợp kiểm tra phiên cookie JWT tại mọi route /api/admin/* và /api/shipper/*.",
  ),
  tableTitle("Bảng 3.6. Ma trận phân quyền 7 vai trò tại Hương Ly"),
  makeTable(
    [
      "Module / Chức năng",
      "Customer",
      "Shipper",
      "Warehouse",
      "Sales",
      "Manager",
      "Admin",
      "Super Admin",
    ],
    [
      ["Mua sắm, Giỏ hàng, Tra cứu GPS", "Có", "Có", "Có", "Có", "Có", "Có", "Có"],
      [
        "Đăng nhập OTP Nhanh (SMS/Email)",
        "Có",
        "Chặn 403",
        "Chặn 403",
        "Chặn 403",
        "Chặn 403",
        "Chặn 403",
        "Chặn 403",
      ],
      [
        "Đăng nhập Mật khẩu + 2FA Email",
        "1 bước",
        "1 bước",
        "1 bước",
        "1 bước",
        "1 bước",
        "1 bước",
        "Bắt buộc 2FA",
      ],
      ["Dashboard Tổng quan & Thông báo", "Không", "Có", "Có", "Có", "Có", "Có", "Có"],
      [
        "Đơn hàng 8 bước & Hóa đơn",
        "Đơn của mình",
        "Xem/Cập nhật giao",
        "Không",
        "Có",
        "Có",
        "Có",
        "Có",
      ],
      [
        "Điều phối Giao vận & Phát GPS",
        "Không",
        "Phát GPS & Giao",
        "Không",
        "Không",
        "Có",
        "Có",
        "Có",
      ],
      ["Sản phẩm & Danh mục", "Chỉ xem", "Không", "Có", "Sản phẩm", "Có", "Có", "Có"],
      [
        "Kho hoa & Lô hoa tươi (Batches)",
        "Không",
        "Không",
        "Toàn quyền",
        "Không",
        "Có",
        "Có",
        "Có",
      ],
      ["Khách hàng, Voucher, Chat Handover", "Không", "Không", "Không", "Có", "Có", "Có", "Có"],
      ["Thanh toán, Đối soát, CMS, Báo cáo", "Không", "Không", "Không", "Không", "Có", "Có", "Có"],
      [
        "Nhật ký Audit Log & Cấu hình hệ thống",
        "Không",
        "Không",
        "Không",
        "Không",
        "Không",
        "Có",
        "Có",
      ],
      [
        "Chỉnh sửa phân quyền Nhân sự RBAC",
        "Không",
        "Không",
        "Không",
        "Không",
        "Không",
        "Chỉ xem",
        "Toàn quyền",
      ],
    ],
    [28, 10, 10, 10, 10, 10, 10, 12],
  ),
];

const chapter4 = [
  chapterTitle("CHƯƠNG 4. THIẾT KẾ HỆ THỐNG"),
  h2("4.1. Kiến trúc tổng thể hệ thống"),
  p(
    "Hương Ly · Tiệm Hoa Phố Cổ áp dụng kiến trúc Full-Stack hiện đại trên nền tảng Next.js 16 App Router (TypeScript), kết hợp Server Components để tối ưu tốc độ tải trang và SEO, Client Components sử dụng Motion cho trải nghiệm mượt mà, cùng tầng dịch vụ nghiệp vụ tách biệt rõ trong src/lib/services/ và tầng truy xuất dữ liệu Drizzle ORM (node-postgres Pool) kết nối Supabase PostgreSQL.",
  ),
  ...screenshotSlot({
    code: "Hình 4.1",
    caption: "Hình 4.1. Sơ đồ kiến trúc tổng thể các tầng ứng dụng và dịch vụ ngoài",
    source:
      "Tự vẽ bằng Draw.io theo thư mục thực tế src/app, src/lib/services, src/db và các dịch vụ tích hợp.",
    steps:
      "Vẽ 4 khối: Trình duyệt người dùng (Desktop/Mobile) ↔ Next.js 16 App Router (Pages + API Routes) ↔ Services (AuthOTP, Dual-Stream Email, Gemini AI, Zalo Bot, Telegram, Payment VietQR) ↔ Supabase PostgreSQL (29 bảng qua Drizzle ORM).",
    highlight: "Thể hiện rõ luồng Webhook Zalo/Telegram và luồng API GPS Shipper.",
  }),

  tableTitle("Bảng 4.1. Phân tầng kiến trúc mã nguồn chính"),
  makeTable(
    ["Tầng kiến trúc", "Thư mục / Tệp tiêu biểu", "Trách nhiệm chính"],
    [
      [
        "Giao diện & Định tuyến",
        "src/app/**/page.tsx, src/components/shop/, src/components/admin/",
        "Trang cửa hàng 4 mùa, từ điển hoa, giỏ hàng, thanh toán, tra cứu GPS, màn hình đăng nhập C2 và 18 tab quản trị.",
      ],
      [
        "API Gateway nội bộ",
        "src/app/api/** (23 nhóm route)",
        "Xử lý REST JSON cho Auth, Orders, Payments, Shipper GPS, Zalo Webhook, Chat AI, Admin CRUD, Cron Reminders.",
      ],
      [
        "Tầng Dịch vụ (Services)",
        "src/lib/services/*.ts (7 services)",
        "auth-otp, email (6 providers), chat-assistant (Gemini), zalo-bot (3 chế độ), contact-notify (Telegram + Zalo), payment (VietQR/PayOS/VNPAY), audit-log.",
      ],
      [
        "Bảo mật & Phân quyền",
        "src/lib/auth.ts, src/lib/rbac.ts",
        "Ký/xác thực JWT (cookie hl_session + token 2FA 10 phút), băm bcrypt, ma trận RBAC 6 vai trò.",
      ],
      [
        "Truy xuất Dữ liệu",
        "drizzle/schema.ts, src/db/index.ts, src/db/store.ts",
        "Định nghĩa 29 bảng PostgreSQL, kết nối Pool tối ưu Supabase Transaction Pooler (port 6543), xử lý nghiệp vụ nguyên tử.",
      ],
    ],
    [22, 34, 44],
  ),

  h2("4.2. Kiến trúc triển khai (Deployment Architecture)"),
  p(
    "Mã nguồn được quản lý trên GitHub (nhánh main). Mỗi lần đẩy code mới (git push), Vercel tự động chạy quá trình build Next.js (--webpack) và triển khai lên hạ tầng Edge/Serverless toàn cầu gắn tên miền chính https://www.shophuongly.id.vn (chứng chỉ HTTPS/TLS tự động). Cơ sở dữ liệu PostgreSQL chạy trên Supabase, đồng thời GitHub Actions (.github/workflows/daily-reminders.yml) đóng vai trò lịch tự động gọi API nhắc dịp hàng ngày.",
  ),
  ...screenshotSlot({
    code: "Hình 4.2",
    caption: "Hình 4.2. Sơ đồ triển khai hệ thống thực tế trên Vercel – Supabase – GitHub",
    source: "Tự vẽ bằng Draw.io kết hợp thông tin từ docs/PROJECT-CONTEXT.md và .github/workflows.",
    steps:
      "Vẽ luồng Người dùng (HTTPS) → Vercel Production (shophuongly.id.vn) → Supabase PostgreSQL + Các API ngoài (Firebase Auth, Gemini, Email APIs, Telegram, Zalo, Google Maps/OSM).",
    highlight:
      "Làm rõ tính chất không lưu khóa bí mật vào Git mà quản lý qua Vercel Environment Variables.",
  }),

  h2("4.3. Thiết kế Cơ sở dữ liệu (29 bảng PostgreSQL)"),
  h3("4.3.1. Tổng quan phân nhóm 29 bảng trong drizzle/schema.ts"),
  tableTitle("Bảng 4.2. Phân nhóm 29 bảng dữ liệu PostgreSQL thực tế"),
  makeTable(
    ["Nhóm nghiệp vụ", "Số bảng", "Danh sách bảng trong drizzle/schema.ts"],
    [
      [
        "1. Tài khoản, Phân quyền & Xác thực",
        "5",
        "roles, users, otp_challenges, user_addresses, email_daily_usage",
      ],
      [
        "2. Sản phẩm, Biến thể & Kho hoa",
        "6",
        "categories, products, product_variants, user_favorites, floral_batches, inventory_movements",
      ],
      [
        "3. Đơn hàng, Vận chuyển GPS & Thanh toán",
        "6",
        "orders, order_items, order_status_history, vouchers, payment_transactions, delivery_zones",
      ],
      [
        "4. Chăm sóc khách hàng, Đặt riêng & Đánh giá",
        "5",
        "custom_requests, contact_messages, reviews, occasion_reminders, customer_notifications",
      ],
      [
        "5. AI Chatbot, Nội dung & Quản trị hệ thống",
        "7",
        "chat_sessions, cms_contents, article_metrics, article_reviews, admin_notifications, site_settings, audit_logs",
      ],
    ],
    [30, 10, 60],
  ),

  h3("4.3.2. Sơ đồ thực thể quan hệ (ERD)"),
  ...screenshotSlot({
    code: "Hình 4.3",
    caption: "Hình 4.3. Sơ đồ thực thể quan hệ (ERD) 29 bảng PostgreSQL trên Supabase",
    source:
      "Trang quản trị Supabase Dashboard (https://supabase.com/dashboard) → chọn Project của bạn → mục Database → Schema Visualizer.",
    steps:
      "Mở Database → Schema Visualizer, sắp xếp các bảng gọn thành cụm rõ nét, zoom mức đọc được tên bảng và cột PK/FK, ẩn thanh bên rồi chụp màn hình sắc nét (không chụp dính thanh tab trình duyệt cá nhân).",
    highlight:
      "Hiển thị rõ các bảng trung tâm như users, orders, order_items, products, roles, chat_sessions, payment_transactions.",
  }),

  h3("4.3.3. Danh sách các quan hệ khóa ngoại (Foreign Keys) chính"),
  tableTitle("Bảng 4.3. Quan hệ khóa ngoại và quy tắc toàn vẹn dữ liệu trong drizzle/schema.ts"),
  makeTable(
    ["STT", "Bảng cha (1)", "Bảng con (N)", "Lực lượng", "Hành vi ON DELETE", "Ghi chú nghiệp vụ"],
    [
      [
        "1",
        "roles.id",
        "users.role_id",
        "1 – N",
        "NO ACTION",
        "Mỗi tài khoản bắt buộc gắn 1 vai trò trong 7 roles",
      ],
      [
        "2",
        "users.id",
        "user_addresses.user_id",
        "1 – N",
        "CASCADE",
        "Xóa tài khoản thì xóa sổ địa chỉ kèm theo",
      ],
      [
        "3",
        "categories.id",
        "products.category_id",
        "1 – N",
        "NO ACTION",
        "Không cho xóa danh mục đang có sản phẩm",
      ],
      [
        "4",
        "products.id",
        "product_variants.product_id",
        "1 – N",
        "CASCADE",
        "Biến thể kích cỡ/màu sắc/phụ phí phụ thuộc sản phẩm",
      ],
      [
        "5",
        "users.id",
        "user_favorites.user_id",
        "1 – N",
        "CASCADE",
        "Unique index cặp (user_id, product_id) chống trùng",
      ],
      [
        "6",
        "products.id",
        "user_favorites.product_id",
        "1 – N",
        "CASCADE",
        "Danh sách sản phẩm yêu thích của khách",
      ],
      [
        "7",
        "users.id",
        "orders.user_id",
        "1 – N",
        "SET NULL",
        "Cho phép khách vãng lai đặt (userId null) & giữ đơn cũ",
      ],
      [
        "8",
        "orders.id",
        "order_items.order_id",
        "1 – N",
        "CASCADE",
        "Lưu snapshot giá và nhãn biến thể theo đơn",
      ],
      [
        "9",
        "products.id",
        "order_items.product_id",
        "1 – N",
        "NO ACTION",
        "Bảo toàn lịch sử đơn đã từng bán sản phẩm",
      ],
      [
        "10",
        "orders.id",
        "order_status_history.order_id",
        "1 – N",
        "CASCADE",
        "Lưu vết chuyển trạng thái 8 bước & người thao tác",
      ],
      [
        "11",
        "orders.id",
        "payment_transactions.order_id",
        "1 – N",
        "CASCADE",
        "Một đơn có thể có nhiều lần thử thanh toán / đối soát",
      ],
      [
        "12",
        "products.id",
        "reviews.product_id",
        "1 – N",
        "CASCADE",
        "Đánh giá kèm ảnh/video & phản hồi của tiệm",
      ],
      [
        "13",
        "users.id",
        "reviews.user_id",
        "1 – N",
        "SET NULL",
        "Giữ lại đánh giá hợp lệ ngay cả khi ẩn danh tài khoản",
      ],
      [
        "14",
        "users.id",
        "customer_notifications.user_id",
        "1 – N",
        "CASCADE",
        "Hộp thư cập nhật đơn hàng & báo giá của khách",
      ],
    ],
    [7, 18, 22, 11, 14, 28],
  ),

  h3("4.3.4. Chỉ mục tối ưu hiệu năng (Indexes) và Ràng buộc đặc biệt"),
  bullet(
    "Unique Indexes",
    "users.username, users.email, orders.order_code, categories.slug, products.slug, vouchers.code, chat_sessions.external_user_id, email_daily_usage(usage_date, provider), delivery_zones(province, district), occasion_reminders(email, occasion, event_date).",
  ),
  bullet(
    "Indexes truy vấn nhanh",
    "users_phone_idx (tăng tốc kiểm tra nhân sự ở tab OTP Nhanh), products_cat_idx, orders_status_idx, orders_created_idx, audit_logs_module_idx, audit_logs_created_idx.",
  ),
  bullet(
    "Lưu trữ tọa độ GPS",
    "Bảng orders tích hợp trực tiếp shipper_lat (doublePrecision), shipper_lng (doublePrecision) và shipper_location_updated_at (timestamptz) để phục vụ truy vấn vị trí thời gian thực với độ trễ cực thấp.",
  ),

  h2("4.4. Biểu đồ Tuần tự (Sequence Diagram) các luồng trọng yếu"),
  ...screenshotSlot({
    code: "Hình 4.4",
    caption:
      "Hình 4.4. Biểu đồ tuần tự xác thực 2 lớp (2FA) cho Super Admin và chặn nhân sự ở OTP Nhanh",
    source:
      "Tự vẽ bằng Draw.io / Mermaid Sequence dựa trên /api/auth/otp/send, /api/auth/login và /api/auth/login/verify-2fa.",
    steps:
      "Vẽ 2 nhánh alt: Nhánh 1 gửi OTP bị chặn 403 nếu role != customer; Nhánh 2 Super Admin nhập mật khẩu -> nhận challengeToken JWT -> nhập OTP Email -> cấp cookie hl_session.",
    highlight: "Thể hiện rõ việc KHÔNG trừ quota OTP ngày khi chặn tài khoản nhân sự.",
  }),
  ...screenshotSlot({
    code: "Hình 4.5",
    caption:
      "Hình 4.5. Biểu đồ tuần tự cập nhật GPS Shipper realtime và hiển thị trên trang Tra cứu khách hàng",
    source:
      "Tự vẽ bằng Draw.io / Mermaid Sequence dựa trên AdminCommerceViews.tsx, /api/shipper/location và OrderTrackingClient.tsx.",
    steps:
      "Vẽ 3 đối tượng: Thiết bị Shipper → Server Next.js & PostgreSQL → Trình duyệt Khách hàng (/tracuu/[code]) với vòng lặp loop mỗi 12s.",
    highlight: "Thể hiện rõ kiểm tra RBAC role shipping trước khi ghi tọa độ shipper_lat/lng.",
  }),

  h2("4.5. Biểu đồ Trạng thái vòng đời đơn hàng 8 bước"),
  p(
    "Vòng đời đơn hoa tại Hương Ly được thiết kế phản ánh đúng đặc thù tiệm hoa tươi thủ công gồm 8 trạng thái chính (hơn hẳn quy trình bán hàng phổ thông), mọi chuyển đổi đều ghi vào bảng order_status_history kèm thời gian và người thực hiện:",
  ),
  tableTitle("Bảng 4.4. Chuỗi trạng thái đơn hàng 8 bước và trạng thái thanh toán"),
  makeTable(
    ["Mã trạng thái", "Tên hiển thị tiếng Việt", "Vai trò thực hiện & Ý nghĩa nghiệp vụ"],
    [
      [
        "pending",
        "Chờ tiếp nhận",
        "Hệ thống tạo khi khách hoàn tất đặt hàng; bắn alert Telegram & Zalo.",
      ],
      [
        "confirmed",
        "Đã xác nhận đơn",
        "Sales/Manager xác nhận đơn hoặc tự động cập nhật sau đối soát thanh toán.",
      ],
      [
        "preparing",
        "Thợ hoa đang cắm & gói tay",
        "Nghệ nhân tiệm tuyển cành tươi, cắm hoa và viết thiệp giấy dó theo ghi chú.",
      ],
      [
        "ready_to_ship",
        "Đã hoàn thành bó hoa, chờ giao",
        "Bó hoa hoàn tất, chờ bàn giao cho Shipper hỏa tốc.",
      ],
      [
        "shipping",
        "Shipper đang giao hỏa tốc",
        "Shipper nhận hoa, bật chia sẻ GPS trực tiếp lên bản đồ khách hàng.",
      ],
      [
        "delivered",
        "Đã giao hoàn tất",
        "Khách/Người nhận ký nhận hoa; kích hoạt bảo hành tươi 24h & quyền đánh giá.",
      ],
      ["cancelled", "Đã hủy", "Hủy trước khi giao xong theo quy định; hoàn trả tồn kho."],
      [
        "refund_requested / refunded",
        "Yêu cầu / Đã hoàn tiền",
        "Ghi nhận xử lý hoàn tiền và cập nhật payment_status = refunded.",
      ],
    ],
    [22, 28, 50],
  ),
  ...screenshotSlot({
    code: "Hình 4.6",
    caption: "Hình 4.6. Biểu đồ trạng thái vòng đời đơn hoa 8 bước và trạng thái thanh toán",
    source: "Tự vẽ bằng Draw.io dựa trên Bảng 4.4 và src/components/admin/admin-types.ts.",
    steps:
      "Vẽ chuỗi mũi tên pending → confirmed → preparing → ready_to_ship → shipping → delivered và các nhánh cancelled, refund_requested → refunded.",
    highlight:
      "Phân biệt rõ trạng thái vận hành (status) và trạng thái tiền (paymentStatus: unpaid / paid / refund_requested / refunded).",
  }),

  h2("4.6. Bản đồ định tuyến giao diện & Đặc tả API chính"),
  tableTitle("Bảng 4.5. Bản đồ các tuyến đường giao diện (App Router) và màn hình"),
  makeTable(
    ["Mã SCR", "Đường dẫn URL", "Tên màn hình & Tệp mã nguồn chính"],
    [
      ["SCR01", "/", "Trang chủ 4 mùa, Tầng hương, Bộ sưu tập mới, Nhắc dịp (src/app/page.tsx)"],
      [
        "SCR02",
        "/cuahang, /cuahang/[slug]",
        "Cửa hàng tổng hợp, Lọc đa tiêu chí theo loài/màu/giá (ShopCategoryPage.tsx)",
      ],
      [
        "SCR03",
        "/sanpham/[slug]",
        "Chi tiết sản phẩm, Chọn biến thể kích cỡ/giấy gói, Đánh giá (ProductDetailClient.tsx)",
      ],
      ["SCR04", "/ynghiahoa, /tinhoa", "Từ điển ý nghĩa hoa & Tạp chí Tin hoa chuyên sâu"],
      [
        "SCR05",
        "/cauchuyen, /lienhe, /chinh-sach/*",
        "Câu chuyện Phố Cổ, Đặt bó hoa riêng/Liên hệ & Hệ thống trang chính sách",
      ],
      [
        "SCR06",
        "/thanh-toan",
        "Thanh toán giỏ hàng, Chọn địa bàn giao hoa, VietQR động (src/app/thanh-toan/page.tsx)",
      ],
      [
        "SCR07",
        "/tracuu, /tracuu/[code]",
        "Tra cứu hành trình đơn, Bản đồ GPS Shipper realtime & In hóa đơn (OrderTrackingClient.tsx)",
      ],
      [
        "SCR08",
        "/dangnhap, /taikhoan",
        "Đăng nhập C2 (OTP SMS/Email, Mật khẩu, 2FA) & Hồ sơ/Địa chỉ/Hộp thư khách",
      ],
      [
        "SCR09",
        "/admin",
        "Trung tâm quản trị 18 tab & Chế độ tối giản di động cho Shipper (src/app/admin/page.tsx)",
      ],
    ],
    [12, 28, 60],
  ),

  tableTitle("Bảng 4.6. Đặc tả các nhóm API nội bộ trọng yếu (src/app/api/*)"),
  makeTable(
    ["Nhóm Endpoint", "Method", "Chức năng & Xác thực"],
    [
      [
        "/api/auth/otp/status, /send, /verify",
        "GET, POST",
        "Kiểm tra quota 10 SMS & 100 Email OTP/ngày; chặn nhân sự HTTP 403; xác minh Firebase idToken hoặc mã Email OTP.",
      ],
      [
        "/api/auth/login, /login/verify-2fa",
        "POST",
        "Đăng nhập mật khẩu; trả challengeToken 2FA và gửi Email OTP cho super_admin; xác thực bước 2 cấp cookie.",
      ],
      [
        "/api/orders, /api/orders/track",
        "GET, POST",
        "Tạo đơn hàng (tính giá server), tra cứu hành trình + lịch sử 8 bước + tọa độ GPS shipper.",
      ],
      [
        "/api/shipper/location",
        "POST",
        "Nhận tọa độ GPS lat/lng từ tài xế (yêu cầu session role shipping); cập nhật orders.shipperLat/Lng.",
      ],
      [
        "/api/chat",
        "POST",
        "Tiếp nhận hội thoại kèm history 6 lượt, gọi AI Gemini Function Calling, trả reply + mảng products[] Card.",
      ],
      [
        "/api/zalo/webhook, /handover, /zalo-link",
        "GET, POST",
        "Nhận webhook từ Zalo Bot C1/C2/C3, xử lý lệnh /pause /resume, tự tắt bot 30p và lấy cấu hình QR Zalo.",
      ],
      [
        "/api/payments/qr, /webhook",
        "POST",
        "Sinh mã EMVCo VietQR / PayOS / VNPAY động và tiếp nhận đối soát giao dịch.",
      ],
      [
        "/api/reminders, /api/cron/reminders",
        "GET, POST",
        "Đăng ký nhắc dịp không cần đăng nhập; cronjob tự động quét và gửi email nhắc qua Dual-Stream Email.",
      ],
      [
        "/api/admin/*",
        "GET/POST/PATCH/DELETE",
        "14 cụm API quản trị (overview, inventory, shipping, staff, customers, payments, audit-logs, settings...) kiểm tra RBAC từng module.",
      ],
    ],
    [32, 16, 52],
  ),

  h2("4.7. Thiết kế Bảo mật và Tuân thủ dữ liệu cá nhân"),
  tableTitle("Bảng 4.7. Bảng phân tích rủi ro bảo mật và biện pháp đã hiện thực"),
  makeTable(
    ["Rủi ro bảo mật", "Biện pháp phòng vệ trong mã nguồn Hương Ly", "Nơi kiểm chứng"],
    [
      [
        "Lộ phiên / Chiếm quyền Admin",
        "JWT ký HMAC-SHA256 trong cookie HttpOnly; super_admin bắt buộc 2FA Email OTP qua challengeToken 10 phút; nhân sự bị khóa khỏi OTP Nhanh.",
        "src/lib/auth.ts, auth-otp.service.ts",
      ],
      [
        "Leo thang đặc quyền (Privilege Escalation)",
        "Mọi API quản trị gọi requireStaffSession() + canAccessAdminModule(role, module); chỉ super_admin sửa được RBAC.",
        "src/lib/rbac.ts, enterprise-admin.test.ts",
      ],
      [
        "SQL Injection & Gian lận giá",
        "Dùng Drizzle ORM tham số hóa toàn bộ truy vấn; giá bán, phí ship và voucher luôn được tính lại ở Backend.",
        "src/db/store.ts, /api/orders",
      ],
      [
        "Tấn công spam OTP tốn chi phí",
        "Giới hạn cứng 10 SMS/ngày và 100 Email OTP/ngày lưu tại bảng email_daily_usage trên PostgreSQL.",
        "upgrade-features.test.ts",
      ],
      [
        "Sửa/xóa dấu vết gian lận nội bộ",
        "Bảng audit_logs hoạt động theo nguyên tắc bất biến (append-only); phương thức PUT/PATCH/DELETE trả HTTP 405.",
        "/api/admin/audit-logs, enterprise-admin.test.ts",
      ],
      [
        "Lộ bí mật hệ thống & XSS",
        "Tất cả API key nằm hoàn toàn trong biến môi trường server (.env / Vercel Secrets); React tự động escape dữ liệu đầu ra.",
        ".env.example, docs/PROJECT-CONTEXT.md",
      ],
    ],
    [24, 52, 24],
  ),
];

const chapter5 = [
  chapterTitle("CHƯƠNG 5. XÂY DỰNG, TÍCH HỢP NÂNG CAO VÀ KIỂM THỬ"),
  h2("5.1. Ngăn xếp công nghệ sử dụng (Tech Stack)"),
  tableTitle("Bảng 5.1. Công nghệ sử dụng trong hệ thống Hương Ly"),
  makeTable(
    ["Thành phần", "Công nghệ & Phiên bản", "Vai trò & Ghi chú kỹ thuật"],
    [
      [
        "Framework & Ngôn ngữ",
        "Next.js 16.4 (App Router), React 19, TypeScript 5.8",
        "Hỗ trợ đồng thời SSR/RSC cho SEO và API Routes phía server.",
      ],
      [
        "Giao diện & Chuyển động",
        "Tailwind CSS v4, Radix UI, Lucide Icons, Motion v14",
        "Phong cách Phố Cổ Hà Nội, tối ưu mobile 360px–430px.",
      ],
      [
        "Cơ sở dữ liệu & ORM",
        "PostgreSQL (Supabase), pg Pool, Drizzle ORM",
        "29 bảng quan hệ, tương thích PgBouncer Transaction Pooler.",
      ],
      [
        "Xác thực đa kênh",
        "Firebase Auth v13 (Phone SMS), Jose JWT, Bcryptjs",
        "SMS OTP thật có reCAPTCHA, Email OTP & 2FA Super Admin.",
      ],
      [
        "AI & Đa kênh Bot",
        "@google/genai (Gemini 3.5 Flash Lite), Zalo Bot, Telegram Bot API",
        "Function Calling DB thật + Product Card + Handover 30 phút.",
      ],
      [
        "Bản đồ & Thanh toán",
        "@vis.gl/react-google-maps, Leaflet (OSM), QRCode",
        "Hiển thị GPS realtime kép + EMVCo VietQR chuẩn NAPAS.",
      ],
      [
        "Email 2 luồng",
        "Resend, Brevo, Mailjet, SMTP2GO, Postmark, Mailgun, Nodemailer",
        "Tách riêng luồng Đơn hàng và luồng OTP với Failover 2 lớp.",
      ],
      [
        "Kiểm thử & Chất lượng",
        "Vitest 5.1, Testing Library, ESLint 9, Prettier",
        "76 kịch bản unit/integration tests tự động.",
      ],
    ],
    [22, 34, 44],
  ),

  h2("5.2. Cấu trúc mã nguồn thực tế"),
  codeBlock([
    "huong-ly-hoa-tuoi/",
    "├── drizzle/                   # schema.ts (29 bảng PostgreSQL), migrations/, seed.ts",
    "├── docs/                      # PROJECT-CONTEXT.md, hướng dẫn & script tạo báo cáo",
    "├── public/                    # robots.txt, favicon, tài nguyên tĩnh",
    "├── src/",
    "│   ├── assets/                # Hình ảnh/video hoa thật nhúng trực tiếp phục vụ độc lập",
    "│   ├── app/                   # App Router pages (/, /cuahang, /sanpham, /tracuu, /dangnhap, /admin...)",
    "│   │   └── api/               # 23 nhóm API backend (auth, orders, shipper/location, chat, zalo, admin/*)",
    "│   ├── components/            # shop/ (DeliveryTrackingMap, FloatingChatWidget...) & admin/ (18 tab)",
    "│   ├── db/                    # index.ts (pg Pool), store.ts (nghiệp vụ DB nguyên tử)",
    "│   ├── lib/                   # auth.ts, rbac.ts, firebase-client.ts, data.ts, services/ (7 services)",
    "│   └── test/                  # 7 file kiểm thử Vitest (76 test cases pass 100%)",
    "├── .github/workflows/         # GitHub Actions cronjob nhắc dịp tự động",
    "└── .env.example               # Mẫu biến môi trường (không chứa khóa bí mật)",
  ]),

  h2("5.3. Chi tiết các phân hệ nâng cao tạo nên sự khác biệt"),
  h3("5.3.1. Hệ sinh thái Trợ lý AI Web – Chatbot Zalo 3 chế độ – Telegram Bot"),
  p(
    "Hệ thống tư vấn khách hàng và cảnh báo vận hành của Hương Ly được kết nối xuyên suốt giữa ba nền tảng nhằm đảm bảo không bỏ sót bất kỳ đơn hàng hay phản hồi nào của khách:",
  ),
  bullet(
    "Trợ lý AI Web (src/lib/services/chat-assistant.service.ts)",
    "Hỗ trợ đa engine qua biến ACTIVE_AI_PROVIDER (mặc định Gemini model gemini-3.5-flash-lite). Khi khách hỏi theo loài hoa, dịp tặng hoặc tầm giá, AI tự động gọi 4 Function Calling Tools tra thẳng vào PostgreSQL (tìm sản phẩm, tra đơn hàng, tính phí ship theo quận, hoặc chuyển nhân viên). Kết quả trả về mảng ChatProductCard[] để FloatingChatWidget.tsx dựng ngay thẻ sản phẩm (Ảnh + Tên + Giá + nút Thêm vào giỏ + Xem chi tiết) bên trong khung chat.",
  ),
  bullet(
    "Chatbot Zalo 3 chế độ & Human Handover (src/lib/services/zalo-bot.service.ts)",
    "Cho phép chuyển đổi linh hoạt giữa 3 hạ tầng Zalo qua biến ACTIVE_ZALO_MODE: (1) cach_1 dùng Zalo Bot Creator hỗ trợ xoay vòng 3 bot slot n8n/OpenClaw; (2) cach_2 kết nối nick Zalo cá nhân qua OpenClaw/zca-js Gateway; (3) cach_3 kết nối Zalo Official Account (OA) chính thức. Điểm thông minh nhất là cơ chế Human Handover lưu trạng thái AUTO/MANUAL theo từng khách trong bảng chat_sessions: chỉ cần chủ tiệm nhắn tay từ điện thoại (isSelf = true) hoặc gõ /pause, bot tự động im lặng 30 phút để tránh trả lời đè lên người thật; hoặc khi phát hiện từ khóa nhạy cảm ('đổi trả', 'héo', 'khiếu nại'), bot tự dừng và chuyển tiếp cho chủ tiệm.",
  ),
  bullet(
    "Telegram Bot Cảnh báo song song (src/lib/services/contact-notify.service.ts)",
    "Mỗi khi phát sinh sự kiện quan trọng (có đơn hoa mới, yêu cầu đặt hoa thiết kế riêng, tin nhắn từ /lienhe hoặc ca cần gặp nhân viên từ Chatbot), dịch vụ dispatchContactAlert sử dụng Promise.allSettled bắn thông báo đồng thời tới Telegram Bot (qua TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID) và kênh Zalo của chủ tiệm (0964 851 720), đảm bảo xử lý đơn hỏa tốc trong vài giây.",
  ),

  h3("5.3.2. Theo dõi đơn hàng & Định vị GPS tài xế realtime trên Google Maps / OpenStreetMap"),
  p(
    "Ở phía nội bộ, tài xế (Shipper) đăng nhập /admin sẽ nhận giao diện thẻ cảm ứng tối giản dành cho điện thoại với 2 nút thao tác lớn ('Đang đi giao' / 'Đã giao xong') và nút 'Bật chia sẻ GPS trực tiếp'. Khi kích hoạt, trình duyệt dùng API Geolocation (watchPosition độ chính xác cao) gửi liên tục tọa độ tới POST /api/shipper/location. Ở phía khách hàng, trang /tracuu/[code] tự động làm mới dữ liệu mỗi 12 giây, dùng DeliveryTrackingMap.tsx vẽ cả điểm xuất phát tại 17 Ngũ Nhạc lẫn vị trí tài xế di chuyển theo thời gian thực trên Google Maps (@vis.gl/react-google-maps) hoặc tự động fallback sang OpenStreetMap (LeafletRouteMap.tsx) kèm đường nối lộ trình và liên kết mở chỉ đường Google Maps.",
  ),

  h3("5.3.3. Hệ thống Email 2 luồng độc lập & Failover 2 lớp"),
  p(
    "Để tránh tình trạng gửi quá nhiều email xác nhận đơn làm cạn hạn mức gửi mã OTP đăng nhập (hoặc ngược lại), email.service.ts tách thành 2 biến cấu hình độc lập: ACTIVE_EMAIL_PROVIDER_ORDER_STATUS (dành cho đơn hàng, báo giá, nhắc dịp) và ACTIVE_EMAIL_PROVIDER_OTP_EMAIL (dành riêng cho mã OTP đăng nhập & 2FA Admin). Hệ thống hỗ trợ sẵn 6 nhà cung cấp HTTP API (Resend, Brevo, Mailjet, SMTP2GO, Postmark, Mailgun) cộng thêm SMTP truyền thống, tự động chuyển dự phòng sang nhà cung cấp tiếp theo nếu hết hạn mức ngày hoặc gặp lỗi mạng.",
  ),

  h2("5.4. Ma trận truy vết yêu cầu (Traceability Matrix)"),
  tableTitle("Bảng 5.2. Ma trận truy vết Yêu cầu – Use Case – Bảng CSDL – Mã nguồn – Kiểm thử"),
  makeTable(
    ["REQ", "UC", "Nghiệp vụ chính", "Bảng DB chính", "Vị trí mã nguồn", "Test liên quan"],
    [
      [
        "REQ-01",
        "UC01",
        "Auth C2 (SMS/Email OTP, Chặn nhân sự, 2FA)",
        "users, roles, otp_challenges, email_daily_usage",
        "auth-otp.service.ts, /api/auth/*",
        "enterprise-admin, upgrade-features",
      ],
      [
        "REQ-02",
        "UC02–03",
        "Cửa hàng 4 mùa, Tầng hương, Từ điển, Thiệp",
        "categories, products, product_variants",
        "HomeShowcase.tsx, HandcraftStudio.tsx",
        "shop-catalog, flower-notes, stationery, home-themes",
      ],
      [
        "REQ-03",
        "UC04–05",
        "Giỏ hàng, Đặt đơn, Địa bàn ship, Voucher",
        "orders, order_items, vouchers, delivery_zones",
        "/api/orders, /api/vouchers, store.ts",
        "upgrade-features (shipping zone)",
      ],
      [
        "REQ-04",
        "UC06",
        "VietQR EMVCo đủ BIN NH & Thanh toán đa cổng",
        "payment_transactions",
        "payment.service.ts, /api/payments/*",
        "enterprise-admin, upgrade-features",
      ],
      [
        "REQ-05",
        "UC07, 12",
        "Tra cứu đơn & Phát GPS Shipper realtime",
        "orders (shipperLat/Lng), order_status_history",
        "/api/shipper/location, DeliveryTrackingMap.tsx",
        "upgrade-features (GPS & Leaflet)",
      ],
      [
        "REQ-06",
        "UC08",
        "Đặt hoa riêng, Liên hệ, Nhắc dịp Cronjob",
        "custom_requests, contact_messages, occasion_reminders",
        "/api/reminders, /api/cron/reminders",
        "app-routing, home-themes",
      ],
      [
        "REQ-07",
        "UC09, 14",
        "AI Gemini Product Card, Zalo 3 chế độ, Telegram",
        "chat_sessions, products",
        "chat-assistant, zalo-bot, contact-notify",
        "enterprise-admin, upgrade-features",
      ],
      [
        "REQ-08",
        "UC11, 13",
        "8 bước đơn, Hóa đơn chữ ký số, Kho lô hoa",
        "floral_batches, inventory_movements",
        "InvoiceDocument.tsx, /api/admin/inventory",
        "upgrade-features (chữ ký hóa đơn)",
      ],
      [
        "REQ-09",
        "UC15–16",
        "RBAC 6 vai trò, Email 2 luồng, Audit Log",
        "audit_logs, site_settings, cms_contents",
        "rbac.ts, email.service.ts, audit-log.service.ts",
        "enterprise-admin, upgrade-features",
      ],
    ],
    [10, 10, 26, 20, 18, 16],
  ),

  h2("5.5. Kết quả kiểm thử thực tế (Đã chạy pass 100%)"),
  p(
    "Khác với hình thức chỉ kiểm tra cú pháp lý thuyết, toàn bộ mã nguồn Hương Ly được kiểm thử tự động bằng Vitest, kiểm tra tĩnh ESLint và biên dịch sản phẩm thực tế với kết quả đạt tuyệt đối sau lần cập nhật cuối cùng:",
  ),
  tableTitle("Bảng 5.3. Tổng hợp kết quả kiểm tra kỹ thuật đã thực hiện trên dự án"),
  makeTable(
    ["Hạng mục kiểm tra", "Lệnh thực thi", "Kết quả thực tế", "Phạm vi xác minh"],
    [
      [
        "Kiểm thử tự động (Unit & Integration)",
        "npm test (Vitest)",
        "ĐẠT 7/7 file test · 76/76 test cases PASS (100%)",
        "Kiểm tra thực tế RBAC, OTP C2, 2FA, Email failover, VietQR, GPS Shipper, Zalo Handover, Audit Log, Danh mục, Lịch nhắc.",
      ],
      [
        "Kiểm tra tĩnh & Chuẩn mã nguồn",
        "npm run lint (ESLint + Prettier)",
        "ĐẠT 0 lỗi (0 errors, 0 warnings)",
        "Đảm bảo không còn biến lỗi, lỗi hook React hay sai chuẩn kiểu TypeScript.",
      ],
      [
        "Biên dịch Production",
        "npm run build (next build --webpack)",
        "ĐẠT (Build thành công toàn bộ routes)",
        "Biên dịch sạch toàn bộ trang tĩnh, trang động và API Route lên môi trường sản xuất.",
      ],
      [
        "Kiểm tra Smoke Test HTTP thực tế",
        "GET /, /dangnhap, /api/auth/otp/status, POST /api/chat",
        "ĐẠT toàn bộ HTTP 200 OK",
        "Xác nhận máy chủ đáp ứng trực tiếp trang chủ, giao diện đăng nhập và API trợ lý AI trả thẻ sản phẩm.",
      ],
    ],
    [24, 24, 24, 28],
  ),

  tableTitle("Bảng 5.4. Trích dẫn các kịch bản kiểm thử trọng điểm đã PASS trong Vitest"),
  makeTable(
    ["Mã TC", "Kịch bản kiểm thử", "Kết quả mong đợi", "Kết quả thực tế"],
    [
      [
        "TC-AUTH-01",
        "Nhập thông tin tài khoản nhân sự/super_admin vào tab OTP Nhanh",
        "Từ chối HTTP 403, không trừ quota SMS/Email ngày, yêu cầu chuyển tab Mật khẩu",
        "ĐẠT (Pass Vitest)",
      ],
      [
        "TC-AUTH-02",
        "Super Admin đăng nhập đúng mật khẩu -> kiểm tra cấp challengeToken 2FA",
        "Ký JWT 2FA hợp lệ 10 phút, gửi Email OTP, xác thực đúng mới cấp phiên",
        "ĐẠT (Pass Vitest)",
      ],
      [
        "TC-AUTH-03",
        "Khách hàng dùng Firebase SMS OTP / Sandbox 170603",
        "Trừ đúng 1 lượt trong hạn mức 10 SMS/ngày và cấp phiên đăng nhập",
        "ĐẠT (Pass Vitest)",
      ],
      [
        "TC-MAIL-01",
        "Tách luồng Email Đơn hàng & OTP + Failover Resend -> Brevo",
        "Gửi OTP qua Mailgun không đụng luồng Đơn hàng; Resend lỗi tự nhảy sang Brevo",
        "ĐẠT (Pass Vitest)",
      ],
      [
        "TC-PAY-01",
        "Giải mã ngân hàng VietQR & Sinh mã QR có chữ ký thời hạn 15 phút",
        "TCB -> 970407 Techcombank, VCB -> 970436 Vietcombank, tạo DataURL QR hợp lệ",
        "ĐẠT (Pass Vitest)",
      ],
      [
        "TC-GPS-01",
        "Shipper gửi tọa độ GPS & Tra cứu đơn qua mã vận đơn",
        "Cập nhật shipperLat/Lng lên DB; tự chọn Leaflet khi chưa có Google Maps key",
        "ĐẠT (Pass Vitest)",
      ],
      [
        "TC-BOT-01",
        "Zalo Bot lệnh /pause, /resume, isSelf=true (30p) & từ khóa nhạy cảm",
        "Chuyển MANUAL tắt bot 30 phút và kích hoạt cảnh báo bàn giao nhân viên",
        "ĐẠT (Pass Vitest)",
      ],
      [
        "TC-AI-01",
        "Chatbot Web fallback khi hỏi theo dịp / ngân sách",
        "Trả lời trung thực theo giá DB và đính kèm tối đa 4 Product Card thật",
        "ĐẠT (Pass Vitest)",
      ],
      [
        "TC-SEC-01",
        "Cố gắng gọi sửa/xóa bản ghi nhật ký kiểm toán audit_logs",
        "Từ chối với mã lỗi HTTP 405, đảm bảo tính bất biến append-only",
        "ĐẠT (Pass Vitest)",
      ],
    ],
    [14, 34, 36, 16],
  ),

  h2("5.6. Ảnh chụp màn hình kiểm chứng giao diện thực tế (Desktop & Mobile)"),
  ...screenshotSlot({
    code: "Hình 5.1",
    caption:
      "Hình 5.1. Trang chủ Hương Ly · Tiệm Hoa Phố Cổ & Bộ sưu tập 4 mùa trên trình duyệt thực tế",
    source:
      "Truy cập trực tiếp trang live https://www.shophuongly.id.vn (hoặc http://localhost:3000 khi chạy npm run dev).",
    steps:
      "Mở trang chủ ở chế độ toàn màn hình (1440px) chụp phần đầu Hero Carousel + thanh điều hướng, và kéo xuống phần Hoa Tầng Hương / Nhắc dịp.",
    highlight:
      "Hiển thị rõ tên miền thật có biểu tượng ổ khóa HTTPS https://www.shophuongly.id.vn.",
  }),
  ...screenshotSlot({
    code: "Hình 5.2",
    caption:
      "Hình 5.2. Màn hình Đăng nhập Kịch bản C2: Thông báo chặn nhân sự tại OTP Nhanh & Xác thực 2FA Super Admin",
    source: "Trang https://www.shophuongly.id.vn/dangnhap.",
    steps:
      "Chụp 2 ảnh ghép cạnh nhau: (1) Ở tab OTP Nhanh, nhập username 'admin' hoặc 'quanly' và bấm gửi mã để hiện khung cảnh báo chính sách bảo mật + bộ đếm X/10 SMS; (2) Sang tab Mật khẩu đăng nhập tài khoản 'admin' để hiện bước nhập OTP Email 2FA.",
    highlight: "Chứng minh rõ cơ chế bảo vệ nhân sự và 2FA hoạt động thật trên giao diện.",
  }),
  ...screenshotSlot({
    code: "Hình 5.3",
    caption: "Hình 5.3. Trợ lý AI Gemini gợi ý hoa kèm Thẻ sản phẩm thật ngay trong khung chat",
    source: "Mở nút Trợ lý AI góc dưới bên phải tại https://www.shophuongly.id.vn.",
    steps:
      "Nhắn câu hỏi 'Tư vấn giúp mình bó hoa tặng sinh nhật dưới 900 nghìn' để AI gọi tool trả lời kèm các thẻ sản phẩm có nút '+ Thêm vào giỏ' và 'Xem chi tiết'.",
    highlight: "Thấy rõ ảnh, giá hoa thật từ DB và nút thêm giỏ bấm được ngay.",
  }),
  ...screenshotSlot({
    code: "Hình 5.4",
    caption: "Hình 5.4. Trang Thanh toán VietQR động & Xưởng gói hoa viết thiệp giấy dó",
    source: "Trang https://www.shophuongly.id.vn/thanh-toan (sau khi thêm 1 bó hoa vào giỏ).",
    steps:
      "Chọn Tỉnh/Quận/Phường giao hoa, chọn phương thức chuyển khoản VietQR và bấm tạo đơn để hiện mã QR kèm thông tin ngân hàng + nội dung chuyển khoản HL...",
    highlight: "Hiển thị rõ mã QR thanh toán và bảng tóm tắt đơn tính phí ship đúng khu vực.",
  }),
  ...screenshotSlot({
    code: "Hình 5.5",
    caption:
      "Hình 5.5. Giao diện Giao vận Shipper phát GPS trực tiếp & Bản đồ theo dõi đơn realtime tại /tracuu/[code]",
    source:
      "Mở song song 2 cửa sổ: (Trái) Đăng nhập tài khoản Shipper 'giaohoa' vào /admin tab Giao vận bấm 'Bật chia sẻ GPS trực tiếp'; (Phải) Mở https://www.shophuongly.id.vn/tracuu/[mã_đơn_vừa_tạo].",
    steps:
      "Bấm phát GPS trên màn hình Shipper, đợi 3–12 giây để bản đồ bên trang Tra cứu cập nhật ghim Shipper và đường nối từ 17 Ngũ Nhạc rồi chụp cả 2 màn hình.",
    highlight:
      "Thấy rõ tọa độ GPS, tên Shipper và bản đồ Google Maps / OpenStreetMap hiển thị tuyến đường.",
  }),
  ...screenshotSlot({
    code: "Hình 5.6",
    caption:
      "Hình 5.6. Thông báo đơn hoa mới / Handover bắn đồng thời trên Telegram Bot & Zalo Bot",
    source:
      "Ứng dụng Telegram (nhóm/bot cấu hình TELEGRAM_CHAT_ID) và cửa sổ chat Zalo Bot / tab 'Phiên Chat & Bàn Giao' trong /admin.",
    steps:
      "Đặt 1 đơn hàng thử hoặc gửi lời nhắn tại /lienhe (hoặc nhắn từ khóa 'khiếu nại' trong chat) -> Chụp màn hình tin nhắn bot Telegram gửi về điện thoại/máy tính kèm bảng chat_sessions trong /admin.",
    highlight: "Thấy rõ định dạng tin nhắn 🌸/💐/🚨 từ contact-notify.service.ts.",
  }),
  ...screenshotSlot({
    code: "Hình 5.7",
    caption:
      "Hình 5.7. Kết quả chạy kiểm thử tự động Vitest (76/76 Pass) và Kiểm thử hiển thị Mobile (390px)",
    source:
      "Terminal VS Code chạy lệnh 'npm test' và chế độ DevTools Mobile (iPhone 14 Pro / 390px) của trình duyệt trên shophuongly.id.vn.",
    steps:
      "Chạy lệnh npm test trong Terminal chụp dòng kết quả '7 passed (7) · 76 passed (76)', ghép cùng ảnh giao diện / và /dangnhap ở chiều rộng 390px.",
    highlight:
      "Bằng chứng trực quan chứng minh web không vỡ layout mobile và toàn bộ test đều xanh.",
  }),
];

const chapter6 = [
  chapterTitle("CHƯƠNG 6. TRIỂN KHAI PRODUCTION VÀ KẾ HOẠCH KINH DOANH"),
  h2("6.1. Trạng thái môi trường triển khai thực tế"),
  tableTitle("Bảng 6.1. Danh mục hạ tầng triển khai thực tế của Hương Ly"),
  makeTable(
    ["Hạng mục hạ tầng", "Nền tảng / Giá trị đang dùng", "Trạng thái xác nhận"],
    [
      [
        "Tên miền & HTTPS",
        "https://www.shophuongly.id.vn (và flow-store-coral.vercel.app)",
        "Đã trỏ DNS & cấp chứng chỉ SSL/HTTPS",
      ],
      [
        "Hosting & CI/CD",
        "Vercel Production tự động build khi push nhánh main trên GitHub",
        "Đang hoạt động thực tế",
      ],
      [
        "Cơ sở dữ liệu",
        "Supabase PostgreSQL kết nối qua PgBouncer Pooler (Drizzle ORM)",
        "Đã đẩy schema 29 bảng & seed dữ liệu",
      ],
      [
        "Xác thực SMS & AI",
        "Firebase Auth Web SDK + Google Gemini API (gemini-3.5-flash-lite)",
        "Đã cấu hình biến môi trường Production",
      ],
      [
        "Email & Bot nội bộ",
        "Dual-stream Email APIs + Telegram Bot + Zalo Bot (C1/C2/C3)",
        "Đã cấu hình & sẵn sàng vận hành",
      ],
      [
        "Lịch tự động",
        "GitHub Actions (.github/workflows/daily-reminders.yml)",
        "Tự động kích hoạt theo lịch hàng ngày",
      ],
    ],
    [25, 45, 30],
  ),
  ...screenshotSlot({
    code: "Hình 6.1",
    caption: "Hình 6.1. Bảng điều khiển Vercel Deployments & Biến môi trường Production của dự án",
    source:
      "Trang https://vercel.com -> chọn dự án flow-store -> tab Deployments và tab Settings -> Domains / Environment Variables.",
    steps:
      "Chụp ảnh màn hình trạng thái Deployment 'Ready · Production' gắn tên miền www.shophuongly.id.vn (lưu ý chỉ chụp tên biến môi trường như ảnh bạn đã cấu hình, tuyệt đối không chụp lộ giá trị API key thật).",
    highlight: "Chứng minh dự án được triển khai chuyên nghiệp qua CI/CD GitHub -> Vercel.",
  }),

  h2("6.2. Dự toán chi phí vận hành và Điểm hòa vốn (Break-even Analysis)"),
  p(
    "Do cửa hàng đang trong giai đoạn vận hành thử nghiệm và hoàn thiện kênh phân phối, nhóm xây dựng mô hình dự toán chi phí cố định hàng tháng dựa trên mặt bằng tối ưu công nghệ serverless (Vercel/Supabase gói khởi điểm tiết kiệm chi phí hạ tầng đáng kể):",
  ),
  tableTitle("Bảng 6.2. Bảng dự toán chi phí vận hành tham chiếu theo tháng"),
  makeTable(
    ["Khoản mục chi phí", "Phân loại", "Ước tính tham khảo / Ghi chú"],
    [
      [
        "Mặt bằng cửa hàng & kho bảo quản mát (khu vực Hoàng Mai)",
        "Chi phí cố định",
        "Theo hợp đồng thuê thực tế của cửa hàng",
      ],
      [
        "Tên miền .id.vn, Hạ tầng Vercel/Supabase, Email & API",
        "Chi phí cố định",
        "Tối ưu miễn phí/chi phí thấp nhờ kiến trúc Serverless & giới hạn quota ngày",
      ],
      [
        "Lương cứng nhân sự vận hành & điện nước bảo quản",
        "Chi phí cố định",
        "Theo quy mô ca làm việc cửa hàng",
      ],
      [
        "Giá vốn hoa tươi nhập vườn + giấy gói + hao hụt lô hoa",
        "Chi phí biến đổi",
        "Quản lý trực tiếp trên floral_batches & products.cost_price",
      ],
      [
        "Chi phí giao hỏa tốc nội thành & quảng cáo chuyển đổi",
        "Chi phí biến đổi",
        "Bù đắp một phần qua bảng phí ship delivery_zones",
      ],
    ],
    [40, 20, 40],
  ),
  p(
    "Công thức xác định điểm hòa vốn theo tháng:\nĐiểm hòa vốn (số đơn/tháng) = Tổng chi phí cố định hàng tháng / (Doanh thu trung bình mỗi đơn − Chi phí biến đổi trung bình mỗi đơn).",
    { bold: true },
  ),

  h2("6.3. Tối ưu hóa công cụ tìm kiếm (SEO) và Đo lường truy cập"),
  tableTitle("Bảng 6.3. Đánh giá các yếu tố SEO On-page & Technical SEO đã triển khai"),
  makeTable(
    ["Yếu tố SEO", "Hiện trạng trong mã nguồn Hương Ly", "Tệp nguồn thực tế"],
    [
      [
        "Title & Meta Description động",
        "Cấu hình riêng cho từng trang sản phẩm, danh mục, bài Tin hoa (/tinhoa/[slug]) và tra cứu (/tracuu/[code]).",
        "src/app/layout.tsx, generateMetadata ở các page.tsx",
      ],
      [
        "Thẻ Open Graph & Twitter Card",
        "Có đầy đủ og:title, og:description, og:type và summary_large_image khi chia sẻ link lên Facebook/Zalo.",
        "src/app/layout.tsx",
      ],
      [
        "URL thân thiện ngữ nghĩa",
        "Đường dẫn ngắn gọn tiếng Việt không dấu: /cuahang/[slug], /sanpham/[slug], /ynghiahoa, /tinhoa/[slug].",
        "Cấu trúc thư mục src/app/",
      ],
      [
        "Tệp điều hướng Bot (robots.txt)",
        "Cho phép Googlebot, Bingbot, Twitterbot, facebookexternalhit lập chỉ mục trang công khai.",
        "public/robots.txt",
      ],
      [
        "Tối ưu Responsive & Core Web Vitals",
        "Ảnh nội bộ nén tối ưu qua Next.js Image, hỗ trợ mobile 360px–430px không tràn ngang.",
        "next.config.ts, các component shop/",
      ],
      [
        "Đo lường & Sitemap nâng cao",
        "Khuyến nghị gắn Google Search Console & GA4 ID theo tên miền shophuongly.id.vn và bổ sung src/app/sitemap.ts động.",
        "Kế hoạch đo lường sau khi nghiệm thu",
      ],
    ],
    [26, 48, 26],
  ),
  ...screenshotSlot({
    code: "Hình 6.2",
    caption:
      "Hình 6.2. Kiểm tra SEO / Hiệu năng Lighthouse hoặc Google Search Console cho tên miền shophuongly.id.vn",
    source:
      "Mở https://www.shophuongly.id.vn trên Chrome → nhấn F12 → tab Lighthouse (hoặc truy cập https://pagespeed.web.dev dán link web của bạn).",
    steps:
      "Chạy phân tích Lighthouse cho cả Desktop và Mobile -> Chụp biểu đồ 4 chỉ số Performance, Accessibility, Best Practices, SEO.",
    highlight:
      "Đưa số liệu đo thực tế từ PageSpeed/Lighthouse giúp phần SEO & Hiệu năng có bằng chứng thuyết phục tuyệt đối.",
  }),

  h2("6.4. Kế hoạch tiếp thị số (Digital Marketing Plan)"),
  bullet(
    "Kênh SEO nội dung dài hạn",
    "Khai thác cụm từ khóa ngách như 'ý nghĩa hoa cát tường', 'hoa tươi phố cổ Hà Nội', 'đặt hoa hỏa tốc Hoàng Mai' thông qua chuyên mục /ynghiahoa và /tinhoa.",
  ),
  bullet(
    "Kênh Zalo & Khách hàng thân thiết",
    "Dùng mã QR Zalo Bot tích hợp sẵn ở trang chủ & hóa đơn để kéo khách vào kênh chăm sóc riêng, kích hoạt vòng lặp mua lại qua tính năng nhắc dịp kỷ niệm.",
  ),
  bullet(
    "Quảng cáo chuyển đổi theo mùa vụ",
    "Tập trung ngân sách theo các đỉnh điểm hoa tươi (14/2, 8/3, 20/10, 20/11, Tết Nguyên Đán) đồng bộ với giao diện banner 4 mùa trên trang chủ.",
  ),
];

const conclusionAndRefs = [
  chapterTitle("KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN"),
  h2("1. Kết quả đạt được"),
  p(
    "Nhóm đã xây dựng hoàn chỉnh và triển khai thực tế nền tảng thương mại điện tử Hương Ly · Tiệm Hoa Phố Cổ trên kiến trúc Next.js 16, React 19, TypeScript, Drizzle ORM và Supabase PostgreSQL gồm 29 bảng dữ liệu. Toàn bộ các phân hệ cốt lõi lẫn nâng cao đều hoạt động đồng bộ: cửa hàng 4 mùa & tầng hương, thiệp giấy dó, đặt bó hoa riêng, giỏ hàng & thanh toán VietQR đủ BIN ngân hàng, xác thực Kịch bản C2 an toàn tuyệt đối cho 6 vai trò nhân sự (có Firebase SMS OTP & 2FA Super Admin), hệ thống Email 2 luồng dự phòng 6 nhà cung cấp, Chatbot Gemini trả thẻ sản phẩm thật, Zalo Bot 3 chế độ có Handover, Telegram Bot cảnh báo song song và bản đồ GPS Shipper theo thời gian thực.",
  ),
  p(
    "Dự án đã vượt qua toàn bộ 76/76 kịch bản kiểm thử tự động (Vitest), đạt 0 lỗi ESLint/TypeScript, biên dịch thành công và đang chạy trực tuyến tại https://www.shophuongly.id.vn.",
  ),
  h2("2. Hạn chế còn tồn tại"),
  bullet(
    "Kích hoạt xác thực tên miền gửi Email thương hiệu",
    "Một số nhà cung cấp email gửi tên miền riêng (no-reply@shophuongly.id.vn) cần hoàn tất cấu hình bản ghi DNS (SPF/DKIM) trên tài khoản thật để gửi nhắc dịp tự động hàng loạt.",
  ),
  bullet(
    "Đo lường Search Console dài hạn",
    "Website mới triển khai chính thức nên cần thêm thời gian thu thập dữ liệu lượt nhấp/hiển thị tự nhiên từ Google Search Console.",
  ),
  h2("3. Hướng phát triển tiếp theo"),
  bullet(
    "Hoàn thiện tự động hóa lịch nhắc dịp",
    "Bật chạy ổn định cronjob GitHub Actions gửi email cá nhân hóa kèm mã voucher ưu đãi trước 3 ngày cho từng khách hàng đăng ký.",
  ),
  bullet(
    "Bổ sung sitemap.xml động & Schema JSON-LD Product",
    "Tự động sinh sitemap.xml từ toàn bộ sản phẩm và bài viết Tin hoa trong Supabase giúp Google lập chỉ mục nhanh hơn.",
  ),
  bullet(
    "Mở rộng ứng dụng cho Shipper",
    "Đóng gói giao diện Giao vận thành Progressive Web App (PWA) cho phép Shipper cài đặt trực tiếp lên màn hình chính điện thoại để phát GPS nền ổn định hơn.",
  ),

  new Paragraph({ children: [new PageBreak()] }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 100, after: 200 },
    children: [
      new TextRun({ text: "TÀI LIỆU THAM KHẢO", font: FONT, size: 32, bold: true, color: PRIMARY }),
    ],
  }),
  p(
    "1. Trường Đại học Kinh doanh và Công nghệ Hà Nội (HUBT), Khoa Công nghệ Thông tin. Tài liệu hướng dẫn thực hiện dự án học phần Thương mại điện tử (2026).",
  ),
  p(
    "2. Nhóm dự án Hương Ly · Tiệm Hoa Phố Cổ. Mã nguồn hệ thống Next.js 16 & tài liệu kiến trúc docs/PROJECT-CONTEXT.md, drizzle/schema.ts, roadmap.md (2026).",
  ),
  p(
    "3. Vercel & Next.js Documentation. Next.js 16 App Router, Server Components & Production Deployment. https://nextjs.org/docs.",
  ),
  p(
    "4. Drizzle ORM & Supabase PostgreSQL Documentation. Schema Design & Node-Postgres Pooler. https://orm.drizzle.team.",
  ),
  p(
    "5. Firebase Authentication Documentation. Phone Number Sign-In for Web & RecaptchaVerifier. https://firebase.google.com/docs/auth.",
  ),
  p(
    "6. Google AI for Developers. Gemini API & Function Calling with @google/genai SDK. https://ai.google.dev.",
  ),
  p("7. Ngân hàng Nhà nước / NAPAS. Tiêu chuẩn kỹ thuật mã VietQR (EMVCo Merchant-Presented QR)."),
  p(
    "8. Dalat Hasfarm, Hoa Yêu Thương, Liti Florist. Thông tin tham khảo danh mục sản phẩm và dịch vụ điện hoa (truy cập năm 2026).",
  ),

  new Paragraph({ children: [new PageBreak()] }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 100, after: 160 },
    children: [
      new TextRun({
        text: "PHỤ LỤC: CHECKLIST TỔNG HỢP 17 HÌNH MINH HỌA CẦN CHÈN VÀO BÁO CÁO",
        font: FONT,
        size: 28,
        bold: true,
        color: PRIMARY,
      }),
    ],
  }),
  p(
    "Để bạn không bỏ sót bất kỳ hình minh họa nào trước khi nộp bản cuối, bảng dưới đây liệt kê toàn bộ các vị trí [KHUNG DÁN ẢNH MINH HỌA] đã chừa sẵn trong báo cáo kèm đúng nơi lấy ảnh:",
    { italic: true },
  ),
  makeTable(
    ["STT", "Mã Hình", "Tên hình minh họa", "Nguồn lấy / Công cụ thực hiện"],
    [
      [
        "1",
        "Hình 3.1",
        "Biểu đồ Use Case tổng quát (16 UC)",
        "Draw.io / diagrams.net dựa theo Bảng 3.2",
      ],
      [
        "2",
        "Hình 3.2",
        "Biểu đồ hoạt động Đặt hàng – VietQR – GPS",
        "Draw.io / diagrams.net theo luồng 3 làn",
      ],
      ["3", "Hình 4.1", "Kiến trúc tổng thể Next.js / Services / DB", "Draw.io theo Bảng 4.1"],
      ["4", "Hình 4.2", "Sơ đồ triển khai Vercel – Supabase – GitHub", "Draw.io theo mục 4.2"],
      [
        "5",
        "Hình 4.3",
        "Sơ đồ ERD 29 bảng PostgreSQL",
        "Supabase Dashboard → Database → Schema Visualizer",
      ],
      [
        "6",
        "Hình 4.4",
        "Biểu đồ tuần tự Auth C2 & 2FA Super Admin",
        "Draw.io / Mermaid Sequence theo /api/auth/*",
      ],
      [
        "7",
        "Hình 4.5",
        "Biểu đồ tuần tự Shipper GPS & /tracuu",
        "Draw.io / Mermaid Sequence theo /api/shipper/location",
      ],
      ["8", "Hình 4.6", "Biểu đồ trạng thái vòng đời đơn 8 bước", "Draw.io theo Bảng 4.4"],
      [
        "9",
        "Hình 5.1",
        "Ảnh chụp Trang chủ live https://www.shophuongly.id.vn",
        "Trình duyệt mở trực tiếp site Production",
      ],
      [
        "10",
        "Hình 5.2",
        "Màn hình Đăng nhập C2 (chặn nhân sự 403 & 2FA)",
        "Trang /dangnhap trên shophuongly.id.vn",
      ],
      [
        "11",
        "Hình 5.3",
        "Chatbot AI Gemini trả Product Card thêm giỏ",
        "FloatingChatWidget trên shophuongly.id.vn",
      ],
      [
        "12",
        "Hình 5.4",
        "Trang Thanh toán VietQR động & Địa bàn ship",
        "Trang /thanh-toan trên shophuongly.id.vn",
      ],
      [
        "13",
        "Hình 5.5",
        "Màn hình Shipper phát GPS & Bản đồ /tracuu/[code]",
        "Mở song song /admin (tài khoản giaohoa) + /tracuu/[code]",
      ],
      [
        "14",
        "Hình 5.6",
        "Cảnh báo Telegram Bot & Zalo Bot / Handover",
        "App Telegram + tab Phiên chat & Bàn giao trong /admin",
      ],
      [
        "15",
        "Hình 5.7",
        "Kết quả chạy npm test (76/76) & Mobile 390px",
        "Terminal VS Code + Chrome DevTools Responsive 390px",
      ],
      [
        "16",
        "Hình 6.1",
        "Dashboard Vercel Deployments & Domains",
        "https://vercel.com → flow-store → Deployments",
      ],
      [
        "17",
        "Hình 6.2",
        "Đo lường SEO / Performance Lighthouse",
        "Chrome F12 Lighthouse hoặc pagespeed.web.dev",
      ],
    ],
    [6, 12, 38, 44],
  ),
];

const doc = new Document({
  creator: "Vũ Tiến Đạt - Hương Ly Tiệm Hoa Phố Cổ",
  title: "Báo cáo dự án học phần Thương mại điện tử - Hương Ly Tiệm Hoa Phố Cổ",
  description: "Báo cáo đồ án Thương mại điện tử HUBT 2026",
  styles: {
    default: {
      document: {
        run: {
          font: FONT,
          size: 26,
          color: "1A1A1A",
        },
      },
    },
  },
  sections: [
    {
      properties: {
        page: {
          margin: {
            top: 1134, // 2cm
            bottom: 1134,
            left: 1701, // 3cm chuẩn báo cáo Việt Nam
            right: 1134, // 2cm
          },
          pageNumbers: {
            start: 1,
          },
        },
      },
      headers: {
        default: new Header({
          children: [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              children: [
                new TextRun({
                  text: "Hương Ly · Tiệm Hoa Phố Cổ — Báo cáo dự án học phần Thương mại điện tử (HUBT 2026)",
                  font: FONT,
                  size: 18,
                  italics: true,
                  color: "666666",
                }),
              ],
            }),
          ],
        }),
      },
      footers: {
        default: new Footer({
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({ text: "Trang ", font: FONT, size: 20, color: "555555" }),
                new TextRun({
                  children: [PageNumber.CURRENT],
                  font: FONT,
                  size: 20,
                  color: "555555",
                }),
                new TextRun({ text: " / ", font: FONT, size: 20, color: "555555" }),
                new TextRun({
                  children: [PageNumber.TOTAL_PAGES],
                  font: FONT,
                  size: 20,
                  color: "555555",
                }),
              ],
            }),
          ],
        }),
      },
      children: [
        ...coverPage,
        ...frontMatter,
        ...chapter1,
        ...chapter2,
        ...chapter3,
        ...chapter4,
        ...chapter5,
        ...chapter6,
        ...conclusionAndRefs,
      ],
    },
  ],
});

const outPath = path.resolve(process.cwd(), "BAO_CAO_DU_AN_SHOP_HOA_HUONG_LY.docx");
const buffer = await Packer.toBuffer(doc);
fs.writeFileSync(outPath, buffer);
console.log(`Generated ${outPath} (${buffer.byteLength} bytes)`);
