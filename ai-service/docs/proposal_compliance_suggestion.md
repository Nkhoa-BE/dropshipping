# Đề xuất: câu sửa cho cảnh báo Compliance `POST /compliance/suggest`

Người đề xuất: Duy (AI Service). Người quyết định: Khoa (Contract).
Quyết định 05/12/2026 (Khoa): **cách A**, endpoint riêng, Backend chờ 60 giây, chỉ gọi khi người dùng bấm "Gợi ý sửa". `/compliance/check` giữ nguyên.
Trạng thái phía AI Service: đã làm xong, đã kiểm thử (37 ca bằng Gemini giả, 12 lượt Gemini thật), endpoint đang chạy, dùng cùng khóa `X-Internal-Api-Key`.

## Tóm tắt cách chạy
1. AI Service kiểm tra nội dung **giống hệt** `/compliance/check` (cùng code, cùng bộ luật trong request).
2. Mỗi cảnh báo được quy về một **mục cần sửa**: cả tiêu đề, cả một từ khóa/hashtag, hoặc **riêng câu chứa đoạn vi phạm** trong mô tả. Các cảnh báo cùng một câu gộp chung một mục.
3. Bỏ các mục có cảnh báo **hàng cấm hoặc hàng giả** (xem mục 2.1), rồi gửi các mục còn lại cho Gemini trong **một lần gọi**.
4. **Kiểm lại từng câu sửa bằng chính bộ luật trong request.** Câu sửa còn vi phạm, rỗng ở tiêu đề, dài bất thường, mất dấu tiếng Việt hoặc trùng từ khóa đã có thì bị loại và gửi lại thêm một vòng.
5. Trả về đúng response của `/compliance/check`, mỗi cảnh báo có thêm khóa `suggestion`.

## 1. Request
**Giống hệt `/compliance/check`** (mục C.3): `contentId`, `title`, `description`, `keywords`, `hashtags`, `rules`. Không cần gửi danh sách cảnh báo.

Lý do:
- AI Service cần bộ luật để **kiểm lại câu sửa**, nếu không sẽ có lúc gợi ý một câu vẫn vi phạm.
- AI Service tự tính lại cảnh báo nên vị trí luôn khớp với văn bản đang gửi. Nếu gửi cảnh báo cũ đã lưu thì có thể lệch khi người dùng đã sửa nội dung hoặc Admin đã đổi luật.
- Backend dùng lại được đúng code dựng request của `/compliance/check`.

Lưu ý: `warningDetails` của `/suggest` được tính với bộ luật **tại thời điểm gọi**. Nếu Admin đổi luật sau lần kiểm tra trước, danh sách có thể khác lần kiểm tra đã lưu. Giao diện nên hiển thị theo response của `/suggest`.

## 2. Khóa `suggestion` trong mỗi cảnh báo
Response giống `/compliance/check` (`contentId`, `status`, `warningDetails`). **Mọi phần tử `warningDetails` đều có thêm khóa `suggestion`**: là một đối tượng khi sửa được, `null` khi không sửa được.

```json
"suggestion": { "text": "Nhắn tin qua Shopee Chat để được hỗ trợ đặt hàng!", "start": 24, "end": 61 }
```

| Trường | Ý nghĩa |
|---|---|
| `text` | Đoạn thay thế. Chuỗi rỗng `""` nghĩa là **nên xóa** đoạn đó (không bao giờ rỗng ở `title`) |
| `start`, `end` | Đoạn cần thay trong **văn bản gốc của trường đó** (với `keywords`/`hashtags` là phần tử thứ `itemIndex`). 0-based, `end` không bao gồm, đơn vị code point: cùng quy ước với `start`/`end` của cảnh báo (C.3) |

**Thay đoạn nào (khác với đoạn khớp `matched`):**

| Trường | Đoạn được thay (`start`..`end`) |
|---|---|
| `title` | Cả tiêu đề |
| `description` | Riêng câu chứa đoạn vi phạm. Câu kết thúc ở `.`, `!`, `?` đứng trước khoảng trắng hoặc cuối văn bản, hoặc ở xuống dòng. Dấu chấm giữa link (`shop.vn`) hay số (`0912.345.678`) không tính là hết câu |
| `keywords`, `hashtags` | Cả phần tử. `text = ""` nghĩa là nên xóa phần tử này |

Không thay đúng đoạn khớp vì bỏ riêng "0912 345 678" sẽ để lại câu cụt ("Gọi hotline để đặt hàng!"). Cũng không viết lại cả trường, để giữ nguyên các câu không lỗi.

**Độ dài tối đa của `text`** (ký tự; đặt ở `COMPLIANCE_SUGGESTION_MAX_CHARS` trong `src/config.py`):

| `title` | `description` (một câu) | `keywords`, `hashtags` (một phần tử) |
|---|---|---|
| 255 | 1000 | 100 |

Ngoài ra `text` không dài quá 2 lần đoạn gốc (đoạn gốc ngắn hơn 40 ký tự thì tính như 40). Câu sửa vượt giới hạn thì bị loại, không bị cắt.

**Không gợi ý được thì `suggestion = null`, vẫn giữ khóa.** Cách này giống quy ước "cùng `null`" của `matched`/`start`/`end` ở C.3, và DTO phía Backend chỉ cần một kiểu. `null` xảy ra khi mục đó thuộc hàng cấm hoặc hàng giả (mục 2.1), khi sau 2 vòng câu sửa vẫn không đạt, hoặc Gemini bỏ sót mục đó.

**Nhiều cảnh báo cùng một câu dùng chung một `suggestion`** (cùng `text`, `start`, `end`). Khi áp dụng, Frontend gộp theo (`field`, `itemIndex`, `start`, `end`) để chỉ thay một lần. Áp nhiều câu sửa trong cùng một trường thì thay **từ vị trí lớn đến nhỏ** để vị trí không lệch. Các đoạn không chồng nhau (AI Service đã gộp câu chồng nhau).

### 2.1 Hàng cấm và hàng giả: không gợi ý sửa (thêm 09/12/2026)
Cảnh báo có `ruleCode` bắt đầu bằng `BANNED-` hoặc `COUNTERFEIT-` (**cả ERROR lẫn WARNING**) không được gợi ý. Vi phạm nằm ở sản phẩm, không ở câu chữ: khi đo thử, "Dao bấm du lịch mini" bị đổi thành "Dụng cụ du lịch mini" và "hàng fake" bị xóa, tức là giúp người bán lách kiểm duyệt.

- **Cả mục** chứa cảnh báo đó bị bỏ qua, nên cảnh báo khác trong cùng câu (ví dụ "tốt nhất" cùng câu với "hàng fake") cũng `null`.
- Mục khác trong cùng nội dung vẫn được gợi ý bình thường.
- Nếu mọi mục đều bị bỏ qua: trả 200, mọi `suggestion = null`, không gọi Gemini.
- Quy ước cho Admin: quy tắc hàng cấm hoặc hàng giả thêm mới phải đặt `ruleCode` bắt đầu bằng một trong hai tiền tố trên (cùng quy ước đang dùng để chặn sản phẩm cấm ở Content).

## 3. Ví dụ JSON
### 3.1 Có cảnh báo và có câu sửa
Câu sửa là nguyên văn Gemini trả trong lượt đo ngày 05/12/2026 (`gemini-3.5-flash-lite`). Vị trí do chính code tính. Số điện thoại và link là giả.

Request:
```json
{
  "contentId": 10,
  "title": "Nhẫn bạc giảm giá",
  "description": "Nhẫn bạc 925 sáng bóng. Gọi hotline 0912 345 678 để đặt hàng! Xem thêm tại https://shop.vn/nhan ngay.\nHàng có sẵn.",
  "keywords": ["nhẫn bạc", "hàng fake"],
  "hashtags": ["#nhanbac"],
  "rules": [
    { "ruleCode": "CONTACT-INFO-KEYWORD", "ruleType": "KEYWORD", "keywords": ["hotline", "zalo"], "severity": "ERROR", "message": "Nội dung không được chứa số điện thoại, tài khoản mạng xã hội hay đường link dẫn khách ra ngoài sàn.", "fields": ["description"], "exceptions": [] },
    { "ruleCode": "CONTACT-INFO-REGEX", "ruleType": "REGEX", "keywords": ["https?://", "(?<!\\d)(?:\\+84|0)[\\s.\\-]?\\d(?:[\\s.\\-]?\\d){8}(?!\\d)"], "severity": "ERROR", "message": "Nội dung không được chứa số điện thoại, tài khoản mạng xã hội hay đường link dẫn khách ra ngoài sàn.", "fields": ["description"], "exceptions": [] },
    { "ruleCode": "TITLE-PROMO-WORD-KEYWORD-ERROR", "ruleType": "KEYWORD", "keywords": ["giảm giá", "bán chạy"], "severity": "ERROR", "message": "Tiêu đề không được chứa từ khuyến mãi hoặc quảng cáo (giảm giá, bán chạy, miễn phí vận chuyển...). Hãy bỏ các từ này khỏi tiêu đề.", "fields": ["title"], "exceptions": [] },
    { "ruleCode": "COUNTERFEIT-KEYWORD-ERROR", "ruleType": "KEYWORD", "keywords": ["fake", "hàng giả"], "severity": "ERROR", "message": "Không được dùng từ khóa fake hay nhái, và không được rao bán hàng nhái, hàng giả, hàng mô phỏng thương hiệu. Hãy bỏ cụm này và chỉ đăng sản phẩm không mạo danh thương hiệu.", "fields": ["title", "description", "keywords", "hashtags"], "exceptions": [] }
  ]
}
```

Response 200:
```json
{
  "contentId": 10,
  "status": "ERROR",
  "warningDetails": [
    { "field": "title", "itemIndex": null, "message": "Tiêu đề không được chứa từ khuyến mãi hoặc quảng cáo (giảm giá, bán chạy, miễn phí vận chuyển...). Hãy bỏ các từ này khỏi tiêu đề.", "ruleCode": "TITLE-PROMO-WORD-KEYWORD-ERROR", "source": "RULE", "matched": "giảm giá", "start": 9, "end": 17,
      "suggestion": { "text": "Nhẫn bạc thời trang", "start": 0, "end": 17 } },
    { "field": "description", "itemIndex": null, "message": "Nội dung không được chứa số điện thoại, tài khoản mạng xã hội hay đường link dẫn khách ra ngoài sàn.", "ruleCode": "CONTACT-INFO-KEYWORD", "source": "RULE", "matched": "hotline", "start": 28, "end": 35,
      "suggestion": { "text": "Nhắn tin qua Shopee Chat để được hỗ trợ đặt hàng!", "start": 24, "end": 61 } },
    { "field": "description", "itemIndex": null, "message": "Nội dung không được chứa số điện thoại, tài khoản mạng xã hội hay đường link dẫn khách ra ngoài sàn.", "ruleCode": "CONTACT-INFO-REGEX", "source": "RULE", "matched": "0912 345 678", "start": 36, "end": 48,
      "suggestion": { "text": "Nhắn tin qua Shopee Chat để được hỗ trợ đặt hàng!", "start": 24, "end": 61 } },
    { "field": "description", "itemIndex": null, "message": "Nội dung không được chứa số điện thoại, tài khoản mạng xã hội hay đường link dẫn khách ra ngoài sàn.", "ruleCode": "CONTACT-INFO-REGEX", "source": "RULE", "matched": "https://", "start": 75, "end": 83,
      "suggestion": { "text": "", "start": 62, "end": 101 } },
    { "field": "keywords", "itemIndex": 1, "message": "Không được dùng từ khóa fake hay nhái, và không được rao bán hàng nhái, hàng giả, hàng mô phỏng thương hiệu. Hãy bỏ cụm này và chỉ đăng sản phẩm không mạo danh thương hiệu.", "ruleCode": "COUNTERFEIT-KEYWORD-ERROR", "source": "RULE", "matched": "fake", "start": 5, "end": 9,
      "suggestion": null }
  ]
}
```
Cách đọc:
- Cảnh báo 2 và 3 cùng câu "Gọi hotline 0912 345 678 để đặt hàng!" (vị trí 24..61), nên dùng chung một câu sửa.
- Cảnh báo 4 có `text = ""`: nên xóa câu "Xem thêm tại https://shop.vn/nhan ngay." (vị trí 62..101).
- Cảnh báo 5 thuộc hàng giả nên `suggestion = null` (mục 2.1).
- Áp các câu sửa thì mô tả thành "Nhẫn bạc 925 sáng bóng. Nhắn tin qua Shopee Chat để được hỗ trợ đặt hàng! \nHàng có sẵn.". Kiểm tra lại còn đúng cảnh báo 5, nên kết quả vẫn là `ERROR` cho tới khi người bán tự xử lý.

Nếu một cảnh báo không sửa được, nó vẫn có khóa đó với giá trị `null`. Ví dụ dưới đây chỉ minh họa định dạng. Vị trí lấy từ mẫu `mo-ta-dai` trong `data/eval/compliance_suggest_cases.json`; trong các lượt đo thật, câu này đã có câu sửa.
```json
{ "field": "description", "itemIndex": null, "message": "Nội dung có dấu hiệu quảng cáo công dụng chữa bệnh hoặc thay thế thuốc. Hãy bỏ cụm này và chỉ mô tả đặc điểm có thật của sản phẩm.", "ruleCode": "HEALTH-CLAIM-KEYWORD", "source": "RULE", "matched": "chữa khỏi", "start": 91, "end": 100, "suggestion": null }
```

### 3.2 Không có cảnh báo nào
Request như trên, nội dung không vi phạm (ví dụ `"title": "Nhẫn bạc 925"`, `"description": "Nhẫn bạc sáng bóng."`). Response 200, **không gọi Gemini** nên trả ngay:
```json
{ "contentId": 11, "status": "SAFE", "warningDetails": [] }
```

## 4. Lỗi
Cùng khuôn lỗi của AI Service: `{ "error", "message", "ruleCode" }`.

| HTTP | `error` | Khi nào |
|---|---|---|
| 401 | `UNAUTHORIZED` | Thiếu hoặc sai `X-Internal-Api-Key` |
| 422 | `INVALID_INPUT` | Request hoặc quy tắc không hợp lệ: **giống hệt `/compliance/check`**, kèm `ruleCode` của quy tắc lỗi |
| 503 | `LLM_UNAVAILABLE` | Gemini lỗi (hết hạn mức 429, quá tải 503, quá thời gian, thiếu khóa, trả sai cấu trúc) và **chưa có câu sửa nào** |

- **Gemini lỗi thì trả 503, không trả 502.** Cùng mã với `/content/generate`, vì thử lại sau là có ích. Theo A.3, Backend chuyển thành 503 `AI_SERVICE_UNAVAILABLE`.
- **Không có `retryAfter`.** Gemini không cho biết thời gian chờ một cách ổn định. Hạn mức gói miễn phí tính theo phút (15 yêu cầu/phút, dùng chung với Content), nên giao diện có thể ghi "Thử lại sau khoảng 1 phút".
- **Sửa được một phần thì trả 200.** Ví dụ vòng 1 sửa được 3/4 mục, vòng 2 Gemini lỗi: trả 200, ba mục có `suggestion`, mục còn lại `null`. Chỉ trả 503 khi lần gọi cuối lỗi và chưa có câu sửa nào.
- Gemini trả lời đủ nhưng không câu nào đạt (vẫn vi phạm sau 2 vòng): trả 200, mọi `suggestion = null`. Đây không phải lỗi hệ thống.

## 5. Thời gian
Đo ngày 05/12/2026 (`python evaluate_compliance_suggest.py`, kết quả ở `data/eval/results/compliance_suggest_timing.json`). Mỗi model chạy riêng, không chuyển model dự phòng, 3 nội dung mẫu × 2 lần, giãn cách 5 giây.

| Model | Vai trò | Thành công | Nhanh nhất | Trung vị | Chậm nhất |
|---|---|---|---|---|---|
| `gemini-4-hydrogen` | chính | 6/6 | 4,2 giây | 10,3 giây | 29,2 giây |
| `gemini-3.5-flash-lite` | dự phòng | 6/6 | 2,1 giây | 3,4 giây | 7,4 giây |

Cả 12 lượt đều có câu sửa cho mọi cảnh báo (40/40; đo trước khi có quy tắc ở mục 2.1). Một lượt đo riêng trước đó: model chính báo quá tải (503), dịch vụ chuyển sang model dự phòng, tổng cộng 7,1 giây.

**Giới hạn trên phía AI Service:** mọi lần gọi Gemini của một lượt nằm trong ngân sách **50 giây** (`COMPLIANCE_FIX_BUDGET_SECONDS`), gồm cả chuyển model và vòng gửi lại. Mỗi lần gọi tối đa 20 giây, và còn dưới 8 giây thì không bắt đầu lần gọi mới. Phần kiểm tra bằng luật mất dưới 1 giây. **Backend chờ 60 giây là đúng**, dư khoảng 9 giây cho mạng. Đây cũng là con số của `/content/generate`.

## 6. Công tắc
**Không có công tắc.** `COMPLIANCE_INCLUDE_SUGGESTION` chỉ cần cho cách B (gắn vào `/compliance/check`) nên đã bỏ. Endpoint luôn bật. `/compliance/check` không đổi và không gọi Gemini, nên Backend chưa gọi `/suggest` thì không ảnh hưởng gì. Nếu máy chạy demo thiếu khóa Gemini thì `/suggest` trả 503 `LLM_UNAVAILABLE`, còn `/check` vẫn chạy bình thường.

## 7. Gợi ý cho Backend và Frontend (Khoa quyết)
- **Lưu trữ:** `/suggest` không phải một lượt kiểm tra mới. Gợi ý không lưu nó thành `ComplianceCheck`. Sau khi người dùng áp dụng câu sửa và lưu nội dung (#21), chạy lại `/compliance/check` như bình thường.
- **Nhật ký dùng AI:** mỗi lần gọi tốn 1 lần Gemini (2 lần nếu có mục phải gửi lại). Có thể ghi `ai_usage_logs` với chức năng riêng, ví dụ `COMPLIANCE_SUGGEST`.
- **Nút "Áp dụng":** thay `start..end` bằng `text` (xem cách gộp ở mục 2). `text = ""` thì xóa đoạn đó. Với `keywords`/`hashtags` thì xóa cả phần tử.
- **Ghi rõ là gợi ý:** người dùng xem và quyết định, không tự ghi đè.
- **Khi `suggestion = null`:** hiện "Không có gợi ý cho mục này" thay vì để trống. Với `ruleCode` bắt đầu bằng `BANNED-`/`COUNTERFEIT-` có thể ghi rõ hơn: "Hàng cấm hoặc hàng giả: hãy xem lại sản phẩm, không thể sửa bằng câu chữ".

## 8. Hạn chế
- **Kiểm lại chỉ dựa trên bộ luật gửi kèm.** Câu sửa qua được bộ luật vẫn có thể còn ý nhẹ hơn. Ví dụ đo thật: "giúp chữa khỏi mất ngủ" được sửa thành "hỗ trợ giấc ngủ", không còn từ trong luật nhưng vẫn nói về công dụng. Vì vậy chỉ là gợi ý, không phải kết luận pháp lý.
- Gemini có thể bỏ bớt thông tin khi sửa tiêu đề ("Nhẫn bạc tốt nhất giảm giá" thành "Nhẫn bạc").
- Câu sửa xóa một câu có thể để lại khoảng trắng thừa giữa hai câu.
- Tốn hạn mức Gemini dùng chung với Content (15 yêu cầu/phút ở gói miễn phí).

## 9. Kiểm thử phía AI Service
- `try_compliance_fixer.py` (git bỏ qua), 41 ca, Gemini giả: không gợi ý cho hàng cấm/hàng giả, cắt câu, gộp cảnh báo, từng lý do loại câu sửa, gửi lại vòng 2, Gemini lỗi toàn phần (503) hoặc một phần (200), áp câu sửa rồi kiểm lại ra `SAFE`, qua HTTP (200, 503, 422, 401), `/compliance/check` không đổi.
- `evaluate_compliance_suggest.py`: đo thật bằng Gemini (mục 5).
