// Nội dung và số liệu mẫu của trang giới thiệu (pages/LandingPage.jsx, LandingMock.jsx).
// JS thuần (không JSX) để test được bằng node --test. Chỉ mô tả chức năng ĐANG CÓ; không gọi API.
import { CATALOG_CATEGORIES } from '../api/categories.js';

/** Số sản phẩm trong Kho (Contract V2.12: Kho gồm 132 món, 15 danh mục). Dùng duy nhất ở đây cho thẻ Kho và "Hạng 1/132". */
export const CATALOG_SIZE = 132;
/** 15 danh mục cố định của Kho (Contract F.8, V2.12) — lấy từ api/categories.js, không viết lại. */
export const LANDING_CATEGORIES = CATALOG_CATEGORIES;
/** Dòng số liệu dưới nút ở phần mở đầu (không nêu nguồn dữ liệu, theo góp ý GVHD). */
export const HERO_FACTS = ['Kho sản phẩm có sẵn giá nguồn tham khảo', `${LANDING_CATEGORIES.length} danh mục`, '3 công cụ AI', 'Miễn phí'];

export const NAV = [
  { id: 'loi-ich', label: 'Lợi ích' },
  { id: 'cach-hoat-dong', label: 'Cách hoạt động' },
  { id: 'dropshipping', label: 'Dropshipping' },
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
 * Lưới lợi ích (bento): góc nhìn người bán nhỏ, mỗi thẻ vài gạch đầu dòng ngắn. size: lg (4 cột) | sm (2 cột) | wide (6 cột).
 * anchor: id của thẻ để chân trang (cột Tính năng) neo tới.
 */
export const BENEFITS = [
  { key: 'research', anchor: 'tinh-nang-phan-tich', size: 'lg', icon: 'chart', title: 'Phân tích sản phẩm bằng AI',
    text: 'Biết nên ưu tiên bán sản phẩm nào, nhờ điểm tiềm năng 0–100 và thứ hạng trong các sản phẩm của bạn.',
    bullets: ['Điểm giải thích bằng tiếng Việt', 'Xem điểm đến từ đâu: lợi nhuận, nhu cầu, cạnh tranh', 'So với các sản phẩm tương tự'] },
  { key: 'content', anchor: 'tinh-nang-noi-dung', size: 'sm', icon: 'pen', title: 'Viết nội dung bán hàng',
    text: 'Có sẵn tiêu đề, mô tả, từ khóa, hashtag tiếng Việt để đăng bán.',
    bullets: ['Đọc lại và sửa bản nháp', 'Sao chép để đăng'] },
  { key: 'compliance', anchor: 'tinh-nang-tuan-thu', size: 'sm', icon: 'shield', title: 'Kiểm tra tuân thủ trước khi đăng',
    text: 'Giảm rủi ro nội dung vi phạm quy định quảng cáo và chính sách sàn.',
    bullets: ['Chỉ đúng chỗ vi phạm', 'Ghi mức độ và lý do'] },
  { key: 'advisor', anchor: 'tinh-nang-co-van', size: 'sm', icon: 'sparkle', title: 'Cố vấn tài chính',
    text: 'Gợi ý việc nên làm với từng sản phẩm, dựa trên điểm AI và lãi lỗ.',
    bullets: ['Cắt lỗ, đàm phán nguồn hàng', 'Tối ưu nội dung, đẩy mạnh'] },
  { key: 'catalog', anchor: 'tinh-nang-kho', size: 'sm', icon: 'store', title: `Kho ${CATALOG_SIZE} sản phẩm chọn bán ngay`,
    text: 'Bắt đầu nhanh từ Kho sản phẩm có sẵn giá nguồn tham khảo và nhà cung cấp.',
    bullets: [`${LANDING_CATEGORIES.length} danh mục, tên tiếng Việt`, 'Bấm “Chọn bán” là có trong danh sách'] },
  { key: 'finance', anchor: 'tinh-nang-tai-chinh', size: 'wide', icon: 'trendUp', title: 'Theo dõi lãi lỗ theo tuần',
    text: 'Biết sản phẩm nào đang lãi, sản phẩm nào đang lỗ.',
    bullets: ['Ghi chi phí, doanh thu', 'Lợi nhuận và biên lợi nhuận', 'Cảnh báo sản phẩm đang lỗ'] },
];

/** Bắt đầu trong 3 bước: mỗi bước "Bạn cần làm → Bạn nhận được" (dùng đúng nhãn nút trong ứng dụng). */
export const START_STEPS = [
  { title: 'Đăng ký tài khoản', input: 'Chỉ cần email và mật khẩu.', output: 'Tài khoản người bán, dùng được tất cả chức năng.' },
  { title: 'Chọn sản phẩm từ Kho hoặc tự thêm sản phẩm',
    input: 'Duyệt kho theo danh mục, xem giá nguồn tham khảo và giá gợi ý, bấm “Chọn bán”; sản phẩm của riêng bạn thì tự nhập tên và giá bán.',
    output: 'Sản phẩm vào danh sách của bạn; sản phẩm từ Kho đã gắn sẵn nhà cung cấp, kèm điểm tham khảo.' },
  { title: 'Đi qua 5 bước cho mỗi sản phẩm',
    input: 'Nguồn hàng, phân tích AI, nội dung, tuân thủ, tài chính, theo thứ tự hoặc quay lại sửa bất cứ lúc nào.',
    output: 'Điểm AI kèm giải thích, nội dung đăng bán, cảnh báo vi phạm và lãi lỗ của sản phẩm.' },
];

/** 5 bước cho mỗi sản phẩm (giữ nguyên nội dung bản trước). */
export const FEATURES = [
  { icon: 'truck', title: 'Nguồn hàng', input: 'Thêm nhà cung cấp và giá nguồn, bấm “Áp dụng làm giá vốn” cho giá bạn chọn.',
    output: 'Giá vốn để tính lợi nhuận, so được giá giữa các nguồn.' },
  { icon: 'chart', title: 'Phân tích AI', input: 'Nhập giá bán và chọn giá vốn từ nhà cung cấp, rồi bấm “Phân tích bằng AI”.',
    output: 'Điểm tiềm năng 0–100, thứ hạng trong các sản phẩm của bạn và các sản phẩm tương tự để so sánh.' },
  { icon: 'pen', title: 'Nội dung AI', input: 'Bấm “Tạo nội dung bằng AI”, đọc lại và sửa bản nháp.',
    output: 'Tiêu đề, mô tả, từ khóa, hashtag tiếng Việt, sao chép để đăng bán.' },
  { icon: 'shield', title: 'Kiểm tra tuân thủ', input: 'Bấm “Kiểm tra tuân thủ” cho bản nội dung, sửa theo cảnh báo.',
    output: 'Cảnh báo đúng vị trí vi phạm, mức độ và căn cứ; bản đạt thì bấm “Đánh dấu sẵn sàng”.' },
  { icon: 'wallet', title: 'Tài chính', input: 'Ghi các khoản chi phí và doanh thu của sản phẩm.',
    output: 'Lợi nhuận, biên lợi nhuận, cảnh báo sản phẩm đang lỗ.' },
];

export const MODEL_STEPS = [
  { art: 'list', text: 'Người bán đăng sản phẩm' },
  { art: 'order', text: 'Khách đặt hàng và thanh toán cho người bán' },
  { art: 'supplier', text: 'Người bán đặt hàng với nhà cung cấp' },
  { art: 'ship', text: 'Nhà cung cấp giao hàng cho khách' },
];
export const PROS = ['Không cần vốn nhập kho', 'Bắt đầu nhanh', 'Dễ thử nhiều sản phẩm'];
export const CONS = [
  'Khó biết sản phẩm nào tiềm năng',
  'Tốn thời gian viết nội dung',
  'Dễ vi phạm quy định quảng cáo, chính sách sàn',
  'Khó theo dõi lãi lỗ',
];

/** Chân trang, cột "Tính năng": neo tới thẻ tương ứng trong mục Lợi ích. */
export const FOOTER_FEATURES = [
  { href: '#tinh-nang-kho', label: 'Kho sản phẩm' },
  { href: '#tinh-nang-phan-tich', label: 'Phân tích sản phẩm bằng AI' },
  { href: '#tinh-nang-noi-dung', label: 'Viết nội dung bán hàng' },
  { href: '#tinh-nang-tuan-thu', label: 'Kiểm tra tuân thủ' },
  { href: '#tinh-nang-co-van', label: 'Cố vấn tài chính' },
];
/** Chân trang, cột "Hỗ trợ": neo trong trang (href) hoặc trang khác (to). */
export const FOOTER_SUPPORT = [
  { href: '#cach-hoat-dong', label: 'Cách hoạt động' },
  { href: '#dropshipping', label: 'Dropshipping là gì?' },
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
