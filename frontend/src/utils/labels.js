// Nhãn tiếng Việt và màu badge cho các giá trị enum của Contract.
export const CONTENT_STATUS = {
  DRAFT: { label: 'NHÁP', tone: 'gray' },
  READY: { label: 'SẴN SÀNG', tone: 'green' },
  ARCHIVED: { label: 'LƯU TRỮ', tone: 'amber' },
};

export const COMPLIANCE_STATUS = {
  SAFE: { label: 'Chưa phát hiện dấu hiệu rủi ro', tone: 'green' },
  WARNING: { label: 'Cần xem lại', tone: 'amber' },
  ERROR: { label: 'Cảnh báo mức cao', tone: 'red' },
};

export const ALERT_TYPE = {
  LOSS: { label: 'LỖ', tone: 'red' },
  NO_REVENUE: { label: 'CHƯA CÓ DOANH THU', tone: 'gray' },
  LOW_MARGIN: { label: 'BIÊN LN THẤP', tone: 'amber' },
};

export const SEVERITY = {
  ERROR: { label: 'Mức cao', tone: 'red' },
  WARNING: { label: 'Cần xem lại', tone: 'amber' },
};

export const SOURCE = {
  RULE: { label: 'Quy tắc', tone: 'blue' },
  LLM: { label: 'AI', tone: 'purple' },
};

export const USER_STATUS = {
  ACTIVE: { label: 'HOẠT ĐỘNG', tone: 'green' },
  LOCKED: { label: 'BỊ KHÓA', tone: 'red' },
};

export const FIELD_LABEL = {
  title: 'Tiêu đề',
  description: 'Mô tả',
  keywords: 'Từ khóa',
  hashtags: 'Hashtag',
};

export const AI_FEATURE = {
  PRODUCT_RESEARCH: 'Phân tích sản phẩm',
  CONTENT_GENERATION: 'Tạo nội dung',
  COMPLIANCE_CHECK: 'Kiểm tra tuân thủ',
  COMPLIANCE_SUGGEST: 'Gợi ý sửa tuân thủ', // V2.13, #61
  CHATBOT: 'Chatbot', // V2.15, #62
};

export function labelOf(map, key, fallback = '—') {
  return map[key] || { label: key || fallback, tone: 'gray' };
}
