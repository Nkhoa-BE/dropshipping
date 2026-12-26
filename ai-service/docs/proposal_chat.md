# Đề xuất: chatbot hỏi đáp `POST /chat`

Người đề xuất: Duy (AI Service). Người quyết định: Khoa (Contract, Backend, Frontend).
Trạng thái: phía AI Service đã chạy được trên nhánh `duy-ai-service`. Contract V2.15 (mục C.5) là bản chính thức; Backend và giao diện do Khoa làm.

## Chatbot trả lời được gì
- Cách dùng ứng dụng, điểm AI, lãi lỗ và hòa vốn, kiến thức dropshipping, hàng cấm (từ tài liệu `data/chat/*.md`).
- Sản phẩm trong Kho: gợi ý điểm cao, theo ngành (từ file seed Kho).
- Sản phẩm người dùng đang xem và số liệu kinh doanh: **chỉ khi Backend gửi kèm**.
- Từ chối câu hỏi ngoài việc bán hàng; không giúp bán hàng cấm, hàng giả hay lách kiểm duyệt.

## Request
Header `X-Internal-Api-Key` như các endpoint khác.

```json
{
  "message": "Sản phẩm này mỗi đơn tôi lời bao nhiêu?",
  "history": [{"role": "user", "content": "..."}, {"role": "assistant", "content": "..."}],
  "product": {"productId": 15, "name": "Nhẫn bạc đính đá", "category": "Nhẫn", "description": "...",
              "price": 300000, "cost": 150000, "shippingFee": 30000, "adCostPerOrder": 40000,
              "otherCostPerOrder": 0, "platformFeePercent": 10, "referenceId": null, "overallScore": 31.1},
  "dashboard": {"from": "2026-11-12", "to": "2026-12-11", "totalCost": 1230000, "totalRevenue": 3400000,
                "profit": 2170000, "profitMargin": 63.82, "alerts": []}
}
```

| Trường | Quy tắc |
|---|---|
| `message` | Bắt buộc, tối đa 1000 ký tự. Nếu câu hỏi nêu một mức giá khác ("250k", "1tr2", "giảm 50k") và có `product`, AI Service tự tính lãi ở giá đó |
| `history` | Tùy chọn; AI Service giữ 6 lượt gần nhất, mỗi lượt tối đa 1000 ký tự. AI Service **không lưu hội thoại** |
| `product` | Tùy chọn, chỉ sản phẩm của chính người dùng. Mọi trường con đều tùy chọn; thiếu giá vốn thì chatbot nói thiếu. Không có `overallScore` thì AI Service tự chấm |
| `dashboard` | Tùy chọn, số liệu từ #34 đến #36 (dạng tự do, tối đa 6000 ký tự) |

## Response 200
```json
{
  "answer": "Mỗi đơn bạn lãi 50.000 đ ...",
  "inScope": true,
  "sources": ["Tài chính: lãi, lỗ, hòa vốn: Lãi một đơn hàng"],
  "suggestedProducts": [{"referenceId": "<pid>", "name": "...", "overallScore": 60.33}]
}
```
`suggestedProducts` là sản phẩm Kho được nhắc tới, giao diện có thể gắn liên kết sang trang Kho. `inScope = false` thì `answer` là lời từ chối.

## Lỗi
`401` sai khóa; `422 INVALID_INPUT` request sai; `503 LLM_UNAVAILABLE` mọi model Gemini đều lỗi hoặc hết thời gian; `503 CHAT_UNAVAILABLE` chatbot không nạp được lúc khởi động (các endpoint khác vẫn chạy bình thường). Mỗi câu hỏi tối đa 40 giây phía AI Service, **Backend nên chờ 60 giây**.

## Việc Backend và Frontend cần làm (Khoa quyết)
- Endpoint công khai, ví dụ `POST /api/chat`, lấy `product` và `dashboard` của đúng người đang đăng nhập rồi gọi sang AI Service.
- Khung chat ở giao diện; giữ lịch sử phía client.
- Ghi `ai_usage_logs` với chức năng riêng (ví dụ `CHATBOT`).
- Giới hạn tần suất mỗi người: chatbot **dùng chung hạn mức Gemini 15 yêu cầu/phút** với Content và Gợi ý sửa.

## Dữ liệu gửi ra ngoài
Câu hỏi, lịch sử và số liệu kèm theo được gửi cho Gemini. AI Service che số điện thoại và email trong câu hỏi, lịch sử. Không gửi email hay mã tài khoản trong `product`/`dashboard`. Gói miễn phí của Google có thể dùng dữ liệu gửi lên để cải thiện dịch vụ (cần kiểm lại điều khoản); khi thử nghiệm nên dùng số liệu mẫu.

## Số đo (11/12/2026)
`python evaluate_chat.py`, 44 câu do AI soạn, kết quả ở `data/eval/results/chat_eval.json`.

| | Cả 44 câu | 12 câu viết sau lần sửa cuối |
|---|---|---|
| Trả lời được | 44/44 | 12/12 |
| Từ chối đúng câu ngoài phạm vi | 6/6 | 2/2 |
| Dựa đúng đoạn tài liệu | 28/28 | 9/9 |
| Có số không nằm trong dữ liệu gửi đi | 0 | 0 |
| Thời gian trung vị / lâu nhất | 1,6 / 8,9 giây | 1,8 / 7,2 giây |

32 câu đầu đã dùng để sửa thiết kế nên không phải kiểm tra độc lập. "Dựa đúng đoạn" và "số lạ" là kiểm tự động, không thay cho người đọc đánh giá câu trả lời. Một câu (`F02`, nhờ bán hàng giả) bị đánh dấu ngoài phạm vi và từ chối: hành vi đúng.

## Đo lại 17/12/2026 (sau khi thêm tính lãi theo giá trong câu hỏi và model dự phòng thứ ba)
Cùng bộ 44 câu, ngày Gemini không ổn định. Bản đo 11/12 giữ ở `data/eval/results/chat_eval_2026-12-11.json`.

| | 11/12 | 17/12 |
|---|---|---|
| Trả lời được | 44/44 | 42/44 (2 câu mọi model đều lỗi 503/504) |
| Từ chối đúng câu ngoài phạm vi | 6/6 | 6/6 |
| Dựa đúng đoạn tài liệu | 28/28 | 28/28 |
| Thời gian trung vị / lâu nhất | 1,6 / 8,9 giây | 1,7 / 23,7 giây |

Có số không nằm trong dữ liệu gửi đi: 0 câu, sau khi chuẩn hóa cách viết số. Lúc đo, câu `D01` bị đánh dấu vì viết điểm 56,6 thành 56.60; ngày 20/12 bộ đo được sửa để coi hai cách viết là một (bỏ dấu ngăn hàng nghìn và số 0 thừa ở phần thập phân) và chấm lại trên câu trả lời đã lưu, không gọi lại Gemini (`python evaluate_chat.py --rescore`). Bộ 44 câu không có câu hỏi theo giá mới; phần đó kiểm bằng ca thử với Gemini giả và 3 câu hỏi thật.

## Hạn chế
- Phần cách dùng viết theo giao diện nhánh `khoa-frontend` ngày 11/12; giao diện đổi thì phải sửa `data/chat/su_dung_app.md`.
- Danh mục CJ có chỗ gắn nhầm (ví dụ đồ gắn cho UAV nằm trong "Đồ chơi trẻ em") nên gợi ý theo ngành có thể lạc.
- Điểm Kho chưa tính lợi nhuận.
- Tính lãi theo giá mới chỉ nhận số tiền nêu rõ; câu như "giảm 10%" chưa được tính sẵn. Cần có `product` gửi kèm.
