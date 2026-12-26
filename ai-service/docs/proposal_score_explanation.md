# Đề xuất: thêm giải thích điểm vào `/research/score` (Contract C.1)

Người đề xuất: Duy (AI Service). Người quyết định: Khoa (Contract).
Trạng thái phía AI Service: đã làm xong và đã kiểm thử, **đang tắt** bằng công tắc `RESEARCH_INCLUDE_EXPLANATION` trong `ai-service/src/config.py`. Khi tắt, response giữ nguyên đúng 4 khóa như C.1 hiện tại.

## Mục đích
Hiện tại người dùng chỉ thấy một con số (ví dụ 34,65) mà không biết vì sao. Đề xuất này trả thêm phần chia nhỏ điểm và vài câu giải thích tiếng Việt, để giao diện hiển thị được:
- một thanh ngang 3 màu thể hiện ba phần đóng góp;
- một đoạn văn giải thích ngắn.

## Thay đổi
**Chỉ thêm 2 trường. Không đổi trường cũ, không đổi request, không đổi công thức.**

```json
{
  "productId": 15,
  "competitivenessScore": 36.72,
  "similarProducts": [ "...như cũ..." ],
  "overallScore": 34.65,
  "scoreBreakdown": [
    {"component": "profit",      "label": "lợi nhuận",      "score": 0.486, "weight": 0.1,  "points": 4.86,  "maxPoints": 10.0, "level": "Trung bình"},
    {"component": "demand",      "label": "nhu cầu thị trường", "score": 0.295, "weight": 0.45, "points": 13.27, "maxPoints": 45.0, "level": "Thấp"},
    {"component": "competition", "label": "mức cạnh tranh", "score": 0.367, "weight": 0.45, "points": 16.52, "maxPoints": 45.0, "level": "Trung bình"}
  ],
  "explanations": [
    "Điểm 34,65/100. Phần kéo điểm xuống nhiều nhất là nhu cầu thị trường (được 13,27/45 điểm).",
    "Biên lợi nhuận ở mức trung bình: lãi 48,6% trên giá bán.",
    "Các sản phẩm tương tự trên CJ được người bán đưa lên cửa hàng chậm: trung vị khoảng 2,7 lượt mỗi tháng.",
    "Có một số sản phẩm khá giống trong bộ tham chiếu CJ (độ giống trung bình 0,66 trên thang 0 đến 1).",
    "Gợi ý: có thể kiểm tra thêm nhu cầu thực tế trên các sàn trước khi nhập hàng, hoặc cân nhắc nhóm hàng được quan tâm nhiều hơn."
  ]
}
```

## Quy tắc AI Service cam kết
| Trường | Quy tắc |
|---|---|
| `scoreBreakdown` | Luôn đúng 3 phần tử theo thứ tự `profit`, `demand`, `competition` |
| `component` | Một trong `profit`, `demand`, `competition` |
| `label` | Tên tiếng Việt để hiển thị |
| `score` | 0..1, 3 chữ số lẻ. Với `competition` là 1 − C, nghĩa là càng cao càng ít cạnh tranh, khớp `competitivenessScore / 100` |
| `weight` | Trọng số trong công thức; ba trọng số cộng lại bằng 1 |
| `points` | 0..`maxPoints`, 2 chữ số lẻ. **Ba `points` cộng lại đúng bằng `overallScore`** (đã kiểm thử trên 5.000 trường hợp ngẫu nhiên và 30 lần chấm thật) |
| `maxPoints` | `weight × 100` (10, 45, 45) |
| `level` | `Thấp`, `Trung bình` hoặc `Cao` của chính đại lượng ghi trong `label`. **Với `competition`, `Cao` là bất lợi** (nhiều hàng giống). Giao diện nên tô màu theo `points / maxPoints` thay vì theo chữ `level` |
| `explanations` | 4 đến 6 câu tiếng Việt, câu đầu là câu tóm tắt. Câu gợi ý bắt đầu bằng "Gợi ý:" |

Các câu được ghép từ mẫu, **không gọi Gemini**: không tốn hạn mức, cùng đầu vào luôn ra cùng câu, thời gian xử lý thêm không đáng kể (một lần gọi qua API đo được 0,03 giây).

## Việc phía Backend nếu đồng ý
1. Thêm hai trường vào Contract C.1, theo bảng trên.
2. Lưu hai trường này cùng kết quả chấm (ví dụ cột JSON như `similarProducts`). Không cần tính lại gì.
3. Giao diện: thanh ngang 3 phần và đoạn giải thích. Với sản phẩm chấm từ trước khi có tính năng này (chưa có hai trường), ẩn phần giải thích.
4. Báo lại cho Duy để bật `RESEARCH_INCLUDE_EXPLANATION = True`.

## Lưu ý
- Kho sản phẩm (`catalog_products.json`) không thay đổi.
- Phần giải thích chỉ là tham khảo, dựa trên bộ 140 sản phẩm CJ, không phải doanh số thật. Câu chữ đã viết theo kiểu gợi ý, không khẳng định.
