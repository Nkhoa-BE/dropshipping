// Nội dung và số liệu mẫu của trang giới thiệu (pages/LandingPage.jsx, LandingMock.jsx).
// JS thuần (không JSX) để test được bằng node --test. Chỉ mô tả chức năng ĐANG CÓ; không gọi API.
import { CATALOG_CATEGORIES } from '../api/categories.js';

/** Số sản phẩm trong Kho (Contract V2.12: Kho gồm 132 món, 15 danh mục). Dùng duy nhất ở đây cho thẻ Kho và "Hạng 1/132". */
export const CATALOG_SIZE = 132;
/** 15 danh mục cố định của Kho (Contract F.8, V2.12) — lấy từ api/categories.js, không viết lại. */
export const LANDING_CATEGORIES = CATALOG_CATEGORIES;
/** Số sản phẩm từng danh mục trong file seed của Kho; test đối chiếu với seed và với CATALOG_SIZE. */
export const CATEGORY_COUNTS = {
  'Nhẫn': 7, 'Bông tai': 12, 'Dây chuyền & mặt dây': 14, 'Vòng tay': 10, 'Bộ trang sức': 6,
  'Đồ gia dụng nhà bếp': 8, 'Đồ gia đình': 6, 'Mỹ phẩm và chăm sóc da': 8, 'Thời trang nam': 10, 'Thời trang nữ': 6,
  'Điện tử nhỏ': 10, 'Thể thao và dã ngoại': 7, 'Đồ chơi trẻ em': 9, 'Thú cưng': 10, 'Văn phòng phẩm': 9,
};
/** Dòng thông tin dưới nút ở phần mở đầu (không nêu nguồn dữ liệu, theo góp ý GVHD). Không ghi "N công cụ AI":
 *  kiểm tra tuân thủ và cố vấn tài chính chạy bằng quy tắc, không phải AI. */
export const HERO_FACTS = [`${CATALOG_SIZE} sản phẩm tham khảo`, `${LANDING_CATEGORIES.length} danh mục`, 'Trợ lý AI hỏi đáp', 'Miễn phí'];

/** Thanh trên, theo đúng thứ tự các mục trên trang. */
export const NAV = [
  { id: 'dropshipping', label: 'Dropshipping' },
  { id: 'loi-ich', label: 'Tính năng' },
  { id: 'tro-ly-ai', label: 'Trợ lý AI' },
  { id: 'cach-hoat-dong', label: 'Quy trình' },
  { id: 'hoi-dap', label: 'Hỏi đáp' },
];

/** Tỷ giá quy đổi giá nguồn tham khảo của Kho: backend app.catalog.usd-vnd-rate (CatalogPricing, Contract A.12/F.3). */
export const CATALOG_USD_VND_RATE = 26050;
/** Đúng cách CatalogPricing.toVnd: USD × tỷ giá, làm tròn HALF_UP đến 1.000 ₫. */
export const catalogCostVnd = (usd) => Math.round((Math.round(usd * 100) * CATALOG_USD_VND_RATE) / 100000) * 1000;

/**
 * 4 sản phẩm THẬT trong Kho (chép từ backend/src/main/resources/seed/catalog_products.json, nhánh khoa-backend;
 * không import file backend). Tên rút gọn từ nameVi (≤ 40 ký tự); score = overallScore; rank = 1 + số sản phẩm
 * có điểm cao hơn trong 132 sản phẩm (cùng định nghĩa catalogRank của backend). Xếp theo hạng.
 */
export const SAMPLE_PRODUCTS = [
  { referenceId: '1694567562283470848', name: 'Bóng mát-xa silicon thư giãn cơ lưng, cổ', category: 'Thể thao và dã ngoại',
    score: 57.13, rank: 2, sourceCostUsd: 8.26, cost: 215000,
    imageUrl: 'https://cf.cjdropshipping.com/c2c29c01-8db7-4c73-a67d-30a8aac13d3f.jpg' },
  { referenceId: '1798258849435226112', name: 'Máy rang hạt dẻ cười và đậu phộng', category: 'Đồ gia dụng nhà bếp',
    score: 56.60, rank: 4, sourceCostUsd: 11.21, cost: 292000,
    imageUrl: 'https://cf.cjdropshipping.com/quick/product/0e760462-3574-475b-a792-da3fff9267ac.jpg' },
  { referenceId: '2502151222011620800', name: 'Bát ăn và bát uống nước sứ cho chó mèo', category: 'Thú cưng',
    score: 48.25, rank: 12, sourceCostUsd: 3.01, cost: 78000,
    imageUrl: 'https://oss-cf.cjdropshipping.com/product/2025/02/15/12/49690463-820c-4a13-b165-fbc515d0b217_trans.jpeg' },
  { referenceId: '2609160244531609500', name: 'Nhẫn thông minh đo nhịp tim, oxy máu', category: 'Nhẫn',
    score: 45.67, rank: 21, sourceCostUsd: 11.15, cost: 290000,
    imageUrl: 'https://cf.cjdropshipping.com/quick/product/cab05992-84b7-41f9-b7c3-7f5ff3c3b0bb.jpg' },
];
/** Sản phẩm thẻ #1: thẻ nổi "Điểm AI · Hạng" và khối "Điểm được tính thế nào (ví dụ)" đều lấy theo sản phẩm này. */
export const FEATURED = SAMPLE_PRODUCTS[0];
export const SAMPLE_TOTAL = FEATURED.score;

/**
 * Cách chia điểm của FEATURED thành 3 phần là VÍ DỤ (ghi rõ trên giao diện): trọng số theo Contract
 * (10% Lợi nhuận + 45% Nhu cầu + 45% Ít cạnh tranh); điểm thành phần chọn để phần đóng góp (làm tròn 2 chữ số)
 * cộng đúng bằng điểm tổng (test kiểm tra).
 */
export const SAMPLE_PARTS = [
  { key: 'profit', label: 'Lợi nhuận', weight: 0.10, score: 60.10 },
  { key: 'demand', label: 'Nhu cầu thị trường', weight: 0.45, score: 29.56 },
  { key: 'competition', label: 'Ít cạnh tranh', weight: 0.45, score: 84.04 },
];
export const round2 = (v) => Math.round(v * 100) / 100;
/** Phần đóng góp của từng thành phần, làm tròn 2 chữ số như màn hình Phân tích AI. */
export const contributionOf = (p) => round2(p.score * p.weight);
/** Thẻ nổi "Lãi tháng này" (ví dụ, ghi rõ trên thẻ). */
export const SAMPLE_PROFIT = 2450000;

/**
 * Lưới tính năng (bento 6 cột): span = số cột ở màn rộng. how: phần nào do AI làm, phần nào là quy tắc/công thức.
 * anchor: id của thẻ để chân trang và mục Khó khăn neo tới. Hình minh họa từng thẻ ở LandingPage.jsx (theo key).
 */
export const BENEFITS = [
  { key: 'research', anchor: 'tinh-nang-phan-tich', span: 4, icon: 'chart', title: 'Phân tích sản phẩm',
    text: 'Đánh giá tiềm năng sản phẩm dựa trên lợi nhuận, nhu cầu và mức độ cạnh tranh. Kết quả gồm điểm trên thang 100, thứ hạng và phần giải thích.',
    how: 'AI tìm sản phẩm tương tự, điểm tính theo công thức. Điểm chỉ để tham khảo.' },
  { key: 'content', anchor: 'tinh-nang-noi-dung', span: 2, icon: 'pen', title: 'Tạo nội dung bằng AI',
    text: 'Tạo bản nháp tiêu đề, mô tả, từ khóa và hashtag bằng tiếng Việt.',
    how: 'Gemini tạo bản nháp, bạn chỉnh sửa trước khi dùng.' },
  { key: 'compliance', anchor: 'tinh-nang-tuan-thu', span: 3, icon: 'shield', title: 'Kiểm tra tuân thủ',
    text: 'Phát hiện nội dung có nguy cơ vi phạm, chỉ rõ vị trí và lý do để bạn xem lại trước khi đăng.',
    how: 'Phát hiện bằng bộ quy tắc. Gemini gợi ý câu sửa, bạn quyết định áp dụng.' },
  { key: 'advisor', anchor: 'tinh-nang-co-van', span: 3, icon: 'award', title: 'Cố vấn tài chính',
    text: 'Đề xuất hành động cho từng sản phẩm dựa trên kết quả phân tích và tình hình lãi lỗ.',
    how: 'Phân nhóm theo quy tắc cố định, kèm lý do cho từng đề xuất.' },
  { key: 'catalog', anchor: 'tinh-nang-kho', span: 2, icon: 'store', title: 'Kho sản phẩm',
    text: 'Tham khảo thông tin sản phẩm, giá nguồn và nhà cung cấp trước khi lựa chọn.',
    how: 'Giá nguồn được lưu sẵn để tham khảo, có thể khác giá hiện tại.' },
  { key: 'finance', anchor: 'tinh-nang-tai-chinh', span: 4, icon: 'trendUp', title: 'Theo dõi tài chính',
    text: 'Tổng hợp doanh thu, chi phí và lợi nhuận theo từng sản phẩm, kèm cảnh báo khi sản phẩm đang lỗ hoặc biên lợi nhuận thấp.',
    how: 'Tính từ các khoản doanh thu, chi phí bạn đã ghi.' },
];

/** 4 nhóm đề xuất của Cố vấn tài chính (utils/advisor.js GROUP_ORDER) và điều kiện chính của từng nhóm. */
export const ADVICE = [
  { tone: 'red', name: 'Cắt lỗ sớm', when: 'Đang lỗ, hoặc đã chi mà chưa có doanh thu và điểm thấp' },
  { tone: 'amber', name: 'Đàm phán lại nguồn hàng', when: 'Biên lợi nhuận dưới 20%' },
  { tone: 'blue', name: 'Tối ưu nội dung', when: 'Điểm cao nhưng chưa có doanh thu' },
  { tone: 'green', name: 'Đẩy mạnh', when: 'Điểm cao, biên lợi nhuận từ 20%' },
];

/** Quy trình 5 bước của một sản phẩm (utils/productSteps.js FLOW). */
export const PROCESS = [
  { icon: 'truck', title: 'Nguồn hàng', text: 'Gắn nhà cung cấp và chọn giá vốn.' },
  { icon: 'chart', title: 'Phân tích sản phẩm', text: 'Xem điểm tiềm năng và sản phẩm tương tự.' },
  { icon: 'pen', title: 'Tạo nội dung', text: 'Tạo bản nháp bằng AI rồi chỉnh sửa.' },
  { icon: 'shield', title: 'Kiểm tra tuân thủ', text: 'Xem cảnh báo và chọn bản sẵn sàng đăng.' },
  { icon: 'wallet', title: 'Theo dõi tài chính', text: 'Ghi doanh thu, chi phí và xem lãi lỗ.' },
];

export const MODEL_STEPS = [
  { art: 'list', text: 'Người bán đăng sản phẩm' },
  { art: 'order', text: 'Khách đặt hàng và thanh toán cho người bán' },
  { art: 'supplier', text: 'Người bán đặt hàng với nhà cung cấp' },
  { art: 'ship', text: 'Nhà cung cấp giao hàng cho khách' },
];
/** Khó khăn của người bán và tính năng hỗ trợ tương ứng (neo tới thẻ ở mục Tính năng). */
export const CHALLENGES = [
  { text: 'Khó đánh giá sản phẩm nào có tiềm năng', feature: 'research' },
  { text: 'Mất nhiều thời gian viết nội dung', feature: 'content' },
  { text: 'Nội dung dễ vướng quy định quảng cáo và chính sách sàn', feature: 'compliance' },
  { text: 'Khó theo dõi lãi lỗ của từng sản phẩm', feature: 'finance' },
];

/** Chủ đề Trợ lý AI trả lời được (ai-service/prompts/chat_system.txt), mỗi chủ đề một câu hỏi mẫu. */
export const ASSISTANT_TOPICS = [
  { icon: 'receipt', title: 'Chi phí và lãi của sản phẩm', ask: 'Sản phẩm này mỗi đơn lời bao nhiêu?' },
  { icon: 'chart', title: 'Tình hình kinh doanh', ask: 'Shop tôi đang lời hay lỗ?' },
  { icon: 'sparkle', title: 'Điểm phân tích', ask: 'Điểm AI được tính thế nào?' },
  { icon: 'help', title: 'Cách sử dụng hệ thống', ask: 'Làm sao để chọn sản phẩm trong Kho?' },
];
/** Số liệu VÍ DỤ của hội thoại minh họa (ghi rõ trên giao diện); test kiểm các phép tính. */
export const SAMPLE_CHAT = { price: 300000, cost: 180000, revenue: 4500000, expense: 3060000 };

/** Chân trang, cột "Tính năng": neo tới thẻ tương ứng trong mục Tính năng. */
export const FOOTER_FEATURES = [
  { href: '#tinh-nang-kho', label: 'Kho sản phẩm' },
  { href: '#tinh-nang-phan-tich', label: 'Phân tích sản phẩm' },
  { href: '#tinh-nang-noi-dung', label: 'Tạo nội dung bằng AI' },
  { href: '#tinh-nang-tuan-thu', label: 'Kiểm tra tuân thủ' },
  { href: '#tinh-nang-co-van', label: 'Cố vấn tài chính' },
  { href: '#tinh-nang-tai-chinh', label: 'Theo dõi tài chính' },
];
/** Chân trang, cột "Hỗ trợ": neo trong trang (href) hoặc trang khác (to). */
export const FOOTER_SUPPORT = [
  { href: '#dropshipping', label: 'Dropshipping là gì?' },
  { href: '#cach-hoat-dong', label: 'Quy trình quản lý sản phẩm' },
  { href: '#tro-ly-ai', label: 'Trợ lý AI' },
  { href: '#hoi-dap', label: 'Câu hỏi thường gặp' },
  { to: '/login', label: 'Đăng nhập' },
];

/**
 * Cột "Liên hệ" ở chân trang. Điền thông tin thật; KHÔNG điền số liệu bịa.
 * Trường để trống thì ẩn dòng đó; cả 3 trường trống thì ẩn luôn cột.
 */
export const SITE_CONTACT = {
  email: '',
  hotline: '',
  hours: '',
};

/** Các dòng của cột Liên hệ (chỉ trường có giá trị). Email → mailto:, hotline → tel: (bỏ khoảng trắng, dấu chấm, gạch). */
export function contactItems(c = SITE_CONTACT) {
  const v = (k) => (c[k] || '').trim();
  return [
    v('email') && { key: 'email', label: v('email'), href: `mailto:${v('email')}` },
    v('hotline') && { key: 'hotline', label: `Hotline: ${v('hotline')}`, href: `tel:${v('hotline').replace(/[^\d+]/g, '')}` },
    v('hours') && { key: 'hours', label: `Giờ hỗ trợ: ${v('hours')}` },
  ].filter(Boolean);
}
