"""Hàm dùng chung cho văn bản tiếng Việt. File riêng, không import module nào của dịch vụ, để content_validator,
name_translator, compliance_fixer cùng dùng mà không tạo vòng import."""
import unicodedata


def has_vietnamese_marks(text):
    """Có ít nhất một chữ mang dấu (ố, ứ, ẫ, ...) hoặc chữ đ. Tách dấu bằng Unicode NFD nên không sót chữ nào và nhận cả văn
    bản đã ở dạng tách dấu. Thay cho danh sách liệt kê tay CONTENT_DIACRITIC_CHARS trước đây (thiếu 30/67 chữ có dấu)."""
    return any(c in "đĐ" or unicodedata.combining(c) for c in unicodedata.normalize("NFD", text))
